// Every way through the guided tour that a judge might take, not only the happy one: Skip on every step without
// pressing anything, Back from the end to the start, each chapter from the welcome card, Close and reopen, a reload
// mid-tour, and the check page, where no tour opens. Each step must find and light what it points at. Also checks
// that a reply sent from the panel shows in the request's activity without a reload.
//   node tour-paths.mjs
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
const URL = process.env.A11Y_URL ?? 'http://localhost:8765/';
const b = await puppeteer.launch({ args: [...chromium.args, '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], executablePath: await chromium.executablePath(), headless: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const fail = (why) => { failed++; console.log(`  FAIL ${why}`); };

async function page(hash = '', search = '') {
  const p = await b.newPage();
  await p.setViewport({ width: 1440, height: 900 });
  p.on('pageerror', (e) => fail(`page error ${e.message}`));
  await p.goto(`${URL}${search}${hash}`, { waitUntil: 'networkidle0' });
  await sleep(3000);
  return p;
}
const card = (p) => p.evaluate(() => {
  const c = document.querySelector('.tour-card');
  if (!c) return null;
  const n = c.querySelector('.tour-count')?.textContent ?? '';
  return { title: c.querySelector('.tour-title')?.textContent, n, act: !!c.querySelector('.tour-try'), lost: c.textContent.includes('isn’t on the screen'), lit: !!document.querySelector('.tour-dim-hole') };
});
const press = (p, re) => p.evaluate((src) => { const re = new RegExp(src); const x = [...document.querySelectorAll('.tour-card button')].find((e) => re.test(e.textContent.trim())); x?.click(); return !!x; }, re.source);
// a step has settled when it lights its target or says it can't (the tour waits up to 6 s)
async function settle(p) {
  for (let t = 0; t < 40; t++) {
    const s = await card(p);
    if (!s || s.lit || s.lost || !s.n) return s;
    await sleep(250);
  }
  return card(p);
}
const check = (s, label) => {
  if (!s) return fail(`${label}: no tour card`);
  const bad = s.lost || !s.lit;
  console.log(`  ${s.n} ${s.title}${bad ? '  <- not lit' : ''}`);
  if (bad) fail(`${label}: "${s.title}" didn't find what it points at`);
};

console.log('1. Skip every step without pressing anything');
{
  const p = await page();
  await press(p, /^Start/);
  for (let k = 0; k < 12; k++) {
    await sleep(600);
    const s = await settle(p);
    if (!s || s.title?.startsWith('Nothing answered twice')) break;
    check(s, 'skip');
    await press(p, /^(Skip|Next|Finish)$/);
  }
  await p.close();
}

console.log('2. Back from the last step to the first');
{
  const p = await page();
  await press(p, /^Start/);
  for (let k = 0; k < 7; k++) { await sleep(600); await settle(p); await press(p, /^(Skip|Next)$/); }
  for (let k = 0; k < 8; k++) {
    await sleep(600);
    const s = await settle(p);
    check(s, 'back');
    if (s?.n.startsWith('1 /')) break;
    await press(p, /^Back$/);
  }
  await p.close();
}

console.log('3. Each chapter from the welcome card');
{
  const p = await page();
  const names = await p.evaluate(() => [...document.querySelectorAll('.tour-chapters button')].map((x) => x.textContent));
  for (let c = 0; c < names.length; c++) {
    await p.evaluate((c) => document.querySelectorAll('.tour-chapters button')[c].click(), c);
    await sleep(600);
    check(await settle(p), `chapter ${c + 1}`);
    await p.keyboard.press('Escape');
    await sleep(300);
    await p.evaluate(() => [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Tour')?.click());
    await sleep(500);
  }
  await p.close();
}

console.log('4. Close mid-tour, reopen, and reload mid-tour');
{
  const p = await page();
  await press(p, /^Start/);
  await sleep(600); await settle(p);
  await p.evaluate(() => document.querySelector('.tour-card [aria-label="Close the tour"]').click());
  await sleep(400);
  if (await card(p)) fail('the tour stayed after Close');
  if (await p.evaluate(() => document.documentElement.classList.contains('touring'))) fail('the page kept its tour spacing after Close');
  await p.evaluate(() => [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Tour')?.click());
  await sleep(500);
  const w = await card(p);
  if (!w?.title?.startsWith('See Asked')) fail('reopening did not show the welcome card');
  await press(p, /^Start/); await sleep(600); await settle(p); await press(p, /^(Skip|Next)$/); await sleep(600); await settle(p);
  await p.reload({ waitUntil: 'networkidle0' }); await sleep(3000);
  const r = await card(p);
  if (!r?.title?.startsWith('See Asked')) fail('after a reload the tour did not start from its welcome card');
  else console.log('  closed, reopened and reloaded cleanly');
  await p.close();
}

console.log('5. No tour on the check page');
{
  const p = await page('#verify');
  if (await card(p)) fail('the tour opened on #verify');
  else console.log('  #verify opened without the tour');
  await p.close();
  // reached from the panel's "check it independently" link mid-tour
  const q = await page('#FOI-5');
  await q.evaluate(() => [...document.querySelectorAll('button')].find((x) => x.textContent.trim().startsWith('Publish to disclosure log'))?.click()); await sleep(1500);
  await q.evaluate(() => [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Publish')?.click()); await sleep(2500);
  await q.evaluate(() => [...document.querySelectorAll('a')].find((x) => x.textContent.includes('check it independently'))?.click()); await sleep(1500);
  const where = await q.evaluate(() => document.querySelector('h1')?.textContent);
  if (where !== 'Check a published answer') fail(`the panel link went to "${where}"`);
  else if (await card(q)) fail('the tour stayed open on the check page');
  else console.log('  the panel link opened the check page and the tour closed');
  await q.close();
}

console.log('6. A reply sent from the panel shows in the activity at once');
{
  const p = await page('#FOI-61', '?notour=1');
  await p.evaluate(() => [...document.querySelectorAll('.verdict button')].find((x) => x.textContent.trim().startsWith('Draft answer'))?.click()); await sleep(1500);
  const before = await p.evaluate(() => document.querySelectorAll('.sb-activity > li').length);
  // Send runs the privacy check first: take its suggested removals, then send
  for (let k = 0; k < 4; k++) {
    const pressed = await p.evaluate(() => { const x = [...document.querySelectorAll('.draft button')].find((e) => /^(Remove \d+ and continue|Send to requester|Send now)$/.test(e.textContent.trim()) && !e.disabled); x?.click(); return x?.textContent.trim(); });
    await sleep(2000);
    if (!pressed || (await p.evaluate(() => document.body.innerText.includes('Sent and recorded')))) break;
  }
  const after = await p.evaluate(() => ({ n: document.querySelectorAll('.sb-activity > li').length, text: document.body.innerText.includes('Sent and recorded') }));
  // in Jira the comment only shows once the app asks the issue view to reload; the sandbox counts those asks
  const reloads = await p.evaluate(() => window.__viewRefreshes ?? 0);
  if (!reloads) fail('Send did not ask the issue view to reload, so Jira would not show the reply until a manual refresh');
  if (after.n <= before) fail(`the activity still shows ${after.n} items after Send`);
  else console.log(`  activity went from ${before} to ${after.n} items${after.text ? ', with "Sent and recorded"' : ''}`);
  await p.close();
}

await b.close();
console.log(failed ? `${failed} problem(s)` : 'Every tour path walked cleanly');
process.exit(failed ? 1 : 0);
