// Stand-in for @forge/llm in the judge sandbox. There is no model in the browser, so the replies are simulated: written
// out for the demo's own requests, and a simple word-overlap guess for anything else. The app's real code still does
// the rest (prompts, parsing, the fact check on rewrites, caching), and every reply is labelled as simulated.

import { inOfficialWords } from '../../src/engine/secondlook.js';

const MODEL = 'sandbox-simulated';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const field = (block, name) => (block.match(new RegExp(`^${name}: (.*)$`, 'm')) ?? [])[1] ?? '';
const section = (text, tag) => (text.match(new RegExp(`<${tag}>\\n([\\s\\S]*?)\\n</${tag}>`)) ?? [])[1] ?? '';

// What Claude says about the demo's own pairs, written out once.
const CANNED = [
  {
    when: (n, e) => /consultan/i.test(n.title) && /contracts/i.test(n.title) && /contracts signed in 2025/i.test(e.title),
    out: {
      asks: ['Consultancy contracts signed in 2025', 'Supplier for each contract', 'What each contract is for', 'Start and end dates', 'Value of each contract'],
      covered: [0, 1, 2, 3, 4],
      verdict: 'same',
      reason: 'The earlier answer lists all 14 contracts signed in 2025 with supplier, purpose, dates and value. Two day rates were withheld then and would be again.',
    },
  },
  {
    when: (n, e) => /pothole/i.test(n.title) && /pothole/i.test(e.title),
    out: {
      asks: ['Pothole damage claims received in 2025', 'How many claims were paid', 'Total paid out'],
      covered: [0, 1, 2],
      verdict: 'same',
      reason: 'All three are in the earlier answer, for the whole of 2025. It has been released twice and never published.',
    },
  },
  {
    when: (n, e) => /parking/i.test(n.title) && /parking/i.test(e.title) && /street/i.test(e.title),
    out: {
      asks: ['Parking fines (PCNs) issued in 2025', 'Streets with the most fines'],
      covered: [0, 1],
      verdict: 'same',
      reason: 'The published answer has every 2025 penalty charge notice broken down by street, which covers both questions.',
    },
  },
  {
    when: (n) => /business rates/i.test(n.title) && /credit/i.test(n.title),
    out: {
      asks: ['Business rates accounts in credit', 'Company name for each', 'Amount owed back'],
      covered: [0, 1, 2],
      verdict: 'same',
      reason: 'The quarterly credit balances list has company names and amounts. Point to the latest one on the disclosure log.',
    },
  },
  {
    when: (n, e) => /parking fines issued in 2024/i.test(n.title) && /2024/.test(e.title),
    out: {
      asks: ['Parking fines (PCNs) issued in 2024', 'Income they brought in'],
      covered: [0, 1],
      verdict: 'same',
      reason: 'The earlier answer has the number of 2024 penalty charge notices and the income from them.',
    },
  },
  {
    when: (n, e) => /fly-tipping/i.test(n.title) && /2025/.test(n.title) && /so far/i.test(e.title),
    out: {
      asks: ['Fly-tipping incidents reported in 2025', 'Broken down by ward'],
      covered: [0, 1],
      verdict: 'same',
      reason: 'Both are in the earlier answer, but its figures stop at September 2025. Add October to December before sending.',
    },
  },
  {
    when: (n) => /chatgpt|copilot|generative/i.test(n.title),
    out: {
      asks: ['Whether the council uses ChatGPT or Copilot', 'Policy on their use', 'Number of licences', 'What the licences cost'],
      covered: [0, 1, 2, 3],
      verdict: 'same',
      reason: 'The earlier answer covers the Copilot pilot, the 120 licences, their £36,000 cost and the AI use policy, and says ChatGPT is blocked.',
    },
  },
  {
    when: (n, e) => /funeral|cremat|nobody to bury/i.test(n.title) && /funeral/i.test(e.title),
    out: {
      asks: ['Latest list of public health funerals', 'Names and dates of death'],
      covered: [0, 1],
      verdict: 'same',
      reason: 'The published list has names and dates of death. Point to it, and check it has been updated since the last funeral.',
    },
  },
  {
    when: (n, e) => /cyber|ransomware/i.test(n.title) && /2020/.test(e.title),
    out: {
      asks: ['Cyber attacks each year, 2021 to 2024', 'Cyber attacks in 2025', 'Whether any ransom was paid', 'What recovery cost'],
      covered: [0, 2],
      verdict: 'partial',
      reason: 'The earlier answer has yearly counts up to 2024 and says no ransom was paid. 2025 is new, and recovery costs were withheld last time.',
    },
  },
];

// The second look's search words, for a few everyday phrasings the app's own table doesn't know.
const TERMS = [
  [/cremat|buried by the council|nobody to bury/i, 'public health funerals'],
  [/car (?:wheel|tyre|suspension)|burst tyre/i, 'pothole compensation claims'],
];

const STOP = new Set('the a an of and or to in on for by from with any all each how many much what which did does do is are was were be been this that these those please provide tell me send copy copies list number council councils your you i would like know information request'.split(' '));
// A few words people use for the same thing, so the guess isn't thrown by "PCNs" against "parking fines".
const SAME = { pcn: ['parking', 'fine', 'penalty'], penalty: ['fine'], fine: ['penalty'], ticket: ['fine', 'penalty'], flytipping: ['fly', 'tipping'], rubbish: ['waste'], bin: ['waste'], staff: ['employee'], employee: ['staff'], spend: ['cost'], cost: ['spend'] };
const stem = (w) => (w.length > 4 && w.endsWith('ies') ? `${w.slice(0, -3)}y` : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);
const words = (s) => (s.toLowerCase().replace(/fly-tipping/g, 'flytipping').match(/[a-z0-9/]+/g) ?? []).filter((w) => w.length > 2 && !STOP.has(w)).map(stem);
const widen = (list) => list.flatMap((w) => [w, ...(SAME[w] ?? [])]);

function guess(n, e) {
  const parts = n.text
    .split(/(?<=[?.])\s+|,\s*(?:and\s+)?(?=(?:how|what|whether|which|did|its|the|broken|split)\b)/i)
    .map((s) => s.replace(/^(please (provide|send|tell me)|can you tell me|i would like to know|could you)\s*/i, '').replace(/[?.]$/, '').trim())
    .filter((s) => s.length > 6)
    .slice(0, 4);
  const asks = (parts.length ? parts : [n.title]).map((s) => {
    const w = s.split(/\s+/);
    const t = w.slice(0, 11).join(' ');
    return t.charAt(0).toUpperCase() + t.slice(1);
  });
  const known = new Set(widen(words(`${e.title} ${e.text} ${e.answer}`)));
  const covered = asks.map((a, i) => [i, words(inOfficialWords(a).text)]).filter(([, w]) => w.length && w.filter((x) => known.has(x)).length / w.length >= 0.5).map(([i]) => i);
  const verdict = covered.length === asks.length ? 'same' : covered.length ? 'partial' : 'different';
  const reason =
    verdict === 'same'
      ? `The earlier answer on "${e.title}" appears to cover each part of this request.`
      : verdict === 'partial'
        ? `The earlier answer covers ${covered.length} of ${asks.length} parts; the rest needs new information.`
        : `The earlier answer is about "${e.title}", which does not answer this request.`;
  return { asks, covered, verdict, reason };
}

// Plain-English rewrites of the draft letter's set phrases. Every fact stays as it was.
const PLAIN = [
  [/Thank you for your request of (.+?) for: "(.+?)"\. Our reference is (\S+?)\./, 'Thank you for writing to us on $1 about "$2". Our reference for it is $3.'],
  [/We answered the same request on (.+?) \(our reference (\S+?)\)\. The information we released then is below\./, 'Someone asked us exactly this on $1, so you can have the same answer we gave then (our reference $2). Here it is.'],
  [/We answered the same request on (.+?) \(our reference (\S+?)\)\. The information we released then, which covers (.+?), is below\./, 'Someone asked us this on $1 (our reference $2). The answer we gave then covers $3, and here it is.'],
  [/We withheld the information then, and our position is the same now\./, 'We held this information back then, and we still need to now.'],
  [/^Attached:$/m, "You'll find these attached:"],
  [/As before, some information is withheld under (.+?)\.$/m, 'As last time, we have had to hold back some of the information, under $1.'],
  [/You can ask us for an internal review of this response\. If you are still unhappy after that, you can complain to the Information Commissioner’s Office\./, "If you're not happy with this reply, you can ask us to look at it again (an internal review). If you're still not happy after that, you can complain to the Information Commissioner’s Office."],
  [/The information you asked for( for .+?)? is already published (in our disclosure log|in our FOIA reading room):/, 'Good news: what you asked for$1 is already published $2, here:'],
  [/Because it is already available to you, we are not providing it again under this request \((.+?)\)\. It was published on (.+?)\./, "As it's already available to you, we won't send it again under this request ($1). We published it on $2."],
];

function polish(letter) {
  return PLAIN.reduce((s, [re, to]) => s.replace(re, to), letter);
}

// Names the AI would pick out: first name plus surname, for common first names, not the requester.
const FIRST = new Set('priya james john mary sarah david michael emma olivia sophie daniel thomas laura anna peter paul mark jane rachel chris tom lucy kate amy ben sam alex jess hannah leah rosa kofi lena nate fatima marcus yusuf'.split(' '));
function personal(text, requester) {
  const who = requester.toLowerCase();
  const items = [];
  for (const m of text.matchAll(/\b([A-Z][a-z]+) ([A-Z][a-z'’-]+)\b/g)) {
    if (!FIRST.has(m[1].toLowerCase()) || who.includes(m[2].toLowerCase())) continue;
    if (items.some((i) => i.text === m[0])) continue;
    items.push({ text: m[0], kind: 'name', why: 'A member of staff named in the answer' });
  }
  return { items };
}

export async function list() {
  return { models: [{ model: MODEL, status: 'active', class: 'sonnet' }] };
}

export async function chat(prompt) {
  const system = prompt.messages.find((m) => m.role === 'system')?.content?.[0]?.text ?? '';
  const user = prompt.messages.find((m) => m.role === 'user')?.content?.[0]?.text ?? '';
  let text;
  if (system.includes('<requester>')) {
    await wait(700);
    text = JSON.stringify(personal(section(user, 'text'), (user.match(/<requester>(.*?)<\/requester>/) ?? [])[1] ?? ''));
  } else if (system.includes('second judge')) {
    // Check the proof with Claude: a rough stand-in from shared title words; the page says these numbers mean nothing
    await wait(150);
    const words = (b) => new Set((field(section(user, b), 'Title') ?? '').toLowerCase().match(/[a-z]{4,}/g) ?? []);
    const a = words('new');
    const shared = [...words('earlier')].filter((w) => a.has(w)).length;
    const verdict = shared >= 2 ? 'same' : shared === 1 ? 'partial' : 'different';
    text = JSON.stringify({ verdict, reason: 'Simulated in the sandbox from shared title words.' });
  } else if (system.includes('official terms')) {
    await wait(700);
    text = JSON.stringify({ terms: TERMS.filter(([re]) => re.test(section(user, 'new'))).map(([, t]) => t) });
  } else if (system.includes('<letter>')) {
    await wait(1400);
    text = polish(section(user, 'letter'));
  } else {
    await wait(900);
    const nb = section(user, 'new');
    const eb = section(user, 'earlier');
    const n = { title: field(nb, 'Title'), text: field(nb, 'Request') };
    const e = { title: field(eb, 'Title'), text: field(eb, 'Request'), answer: field(eb, 'Answer given') };
    text = JSON.stringify(CANNED.find((c) => c.when(n, e))?.out ?? guess(n, e));
  }
  return { choices: [{ finish_reason: 'stop', message: { role: 'assistant', content: [{ type: 'text', text }] } }], usage: { input_tokens: 0, output_tokens: 0, total_tokens: 0 } };
}

export const stream = async () => {
  throw new Error('Streaming is not simulated in the sandbox');
};
