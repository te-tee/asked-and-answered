import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { acceptFindings, describe, findPersonal, mergeFindings, redact } from '../src/engine/privacy.js';
import { fakeAtlassian } from './fakeAtlassian.js';
import { runNextStep } from '../src/seed/seed.js';
import { __pinTodayForTests } from '../src/now.js';
import { runAsUser } from '../src/data/http.js';
import { askedBefore } from '../src/desk.js';
import { draftFrom } from '../src/answer.js';
import { publishPreview, publishAnswer } from '../src/publish.js';
import { privacyCheck } from '../src/privacy.js';
import { __setLlmForTests } from '../src/ai.js';

const kinds = (t, o) => findPersonal(t, o).map((f) => `${f.kind}:${f.text}`);

test('patterns find contact details, identifiers and titled names, and leave figures alone', () => {
  const t = 'Call Ms Jane Doe on 07700 900461 or 0161 496 0000, email jane.doe@example.org, at 12 Harbour View Road, Wrenmouth WR1 4QX. NI AB 12 34 56 C, card 4111 1111 1111 1111, sort code 12-34-56 account 12345678, born on 3 March 1961. US: (555) 123-4567, SSN 123-45-6789.';
  assert.deepEqual(kinds(t), [
    'name:Ms Jane Doe',
    'phone:07700 900461',
    'phone:0161 496 0000',
    'email:jane.doe@example.org',
    'address:12 Harbour View Road, Wrenmouth',
    'postcode:WR1 4QX',
    'nino:AB 12 34 56 C',
    'card:4111 1111 1111 1111',
    'bank:sort code 12-34-56 account 12345678',
    'dob:born on 3 March 1961',
    'phone:(555) 123-4567',
    'ssn:123-45-6789',
  ]);
  const clean = 'We spent £1,240,500 in 2023/24 (FOI-12, section 43(2)); 58,930 PCNs; 1234 5678; see https://wren.gov.uk/log/2025 or write to foi@wrenmouth.gov.uk. Reference 2025-03-14.';
  assert.deepEqual(kinds(clean), [], 'amounts, years, references, links, dates and team mailboxes are not personal');
});

test('the requester may be named in their own letter, by full name, email or title and surname', () => {
  const t = 'Dear Ms Okafor, Jess Okafor (jess@echo.example) asked us. Mr Shah handled it.';
  assert.deepEqual(kinds(t, { allow: ['Jess Okafor', 'jess@echo.example'] }), ['name:Mr Shah']);
});

test('AI findings count only if the words are really there, and merge with the patterns', () => {
  const t = 'Queries went to Priya Shah on 07700 900461.';
  const ai = acceptFindings(t, [{ text: 'Priya Shah', kind: 'name', why: 'staff member' }, { text: 'Someone Else', kind: 'name' }, { text: '07700 900461', kind: 'phone' }, { text: 'Jess', kind: 'name' }], { allow: ['Jess Okafor'] });
  assert.deepEqual(ai.map((f) => f.text), ['Priya Shah', '07700 900461']);
  const all = mergeFindings(findPersonal(t), ai);
  assert.deepEqual(all.map((f) => [f.text, f.by ?? 'pattern']), [['Priya Shah', 'ai'], ['07700 900461', 'pattern']]);
  assert.equal(redact(t, all), 'Queries went to [name removed] on [phone number removed].');
  assert.equal(describe(all), '1 name and 1 phone number');
  assert.equal(describe([...all, { label: 'phone number' }, { label: 'email address' }, { label: 'email address' }]), '1 name, 2 phone numbers and 2 email addresses');
});

// Against the demo: FOI-5's answer named the contract manager with a mobile and an email.
let fake;
let hero;
before(async () => {
  fake = fakeAtlassian();
  runAsUser();
  __pinTodayForTests('2026-12-16');
  let st;
  for (let i = 0; i < 400; i++) {
    st = await runNextStep();
    if (st.state.done || st.state.error) break;
  }
  hero = st.state.hero;
});
after(() => {
  __setLlmForTests(null);
  fake.restore();
  __pinTodayForTests(null);
});

test('before sending, the letter drafted from the earlier answer is checked for other people', async () => {
  const src = (await askedBefore(hero.consultants)).matches[0].key;
  const { draft } = await draftFrom(hero.consultants, src);
  __setLlmForTests({ list: async () => { throw new Error('off'); } });
  const plain = await privacyCheck(hero.consultants, { letter: draft.body, summary: draft.release.summary });
  assert.equal(plain.ai, false);
  assert.deepEqual(plain.findings.letter.map((f) => f.kind), ['phone', 'email'], 'without AI, the patterns still catch the contact details');
  assert.ok(!plain.findings.letter.some((f) => /Okafor/.test(f.text)), 'the requester is not flagged in their own letter');
  __setLlmForTests({
    list: async () => ({ models: [{ model: 'claude-sonnet-test', status: 'active', class: 'sonnet' }] }),
    chat: async () => ({ choices: [{ message: { content: [{ type: 'text', text: '{"items":[{"text":"Priya Shah","kind":"name","why":"junior staff member"},{"text":"Jess Okafor","kind":"name","why":"requester"}]}' }] } }] }),
  });
  const withAi = await privacyCheck(hero.consultants, { letter: draft.body });
  assert.equal(withAi.ai, true);
  assert.deepEqual(withAi.findings.letter.map((f) => f.text), ['Priya Shah', '07700 900461', 'priya.shah@wrenmouth.gov.uk']);
});

test('publishing takes personal details out of the page, and the preview says what', async () => {
  __setLlmForTests({ list: async () => { throw new Error('off'); } });
  const src = (await askedBefore(hero.consultants)).matches[0].key;
  const p = await publishPreview(src);
  assert.equal(p.privacy.removed, '1 phone number and 1 email address');
  assert.ok(p.preview.some((l) => l.includes('[phone number removed]')));
  const out = await publishAnswer(src, 'acc-officer', { remove: [{ text: 'Priya Shah', kind: 'name' }, { text: 'not in the text at all', kind: 'name' }] });
  const page = fake.db.pages.get(out.published.pageId) ?? [...fake.db.pages.values()].find((x) => x.title === out.published.title);
  assert.ok(page, 'page created');
  assert.doesNotMatch(page.body, /Priya Shah|07700|priya\.shah/);
  assert.match(page.body, /\[name removed\]/);
  assert.equal(out.published.removed, 3);
});
