// Walks the sandbox's guided tour end to end, as a judge would: on every step that asks for a press it presses the real
// button the tour lights (or types into the portal), then checks the next card. Fails if a step can't find what it
// points at, or if the card covers more than a sliver of it.
//   node tour.mjs light|dark
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
const theme = process.argv[2] ?? 'light';
const b = await puppeteer.launch({ args: [...chromium.args, '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], executablePath: await chromium.executablePath(), headless: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 900 });
let failed = 0;
p.on('pageerror', (e) => { failed++; console.log('page error', e.message); });
await p.goto(`${process.env.A11Y_URL ?? 'http://localhost:8765/'}?theme=${theme}`, { waitUntil: 'networkidle0' });
await sleep(3000);
await p.evaluate(() => [...document.querySelectorAll('.tour-card button')].find((x) => x.textContent.includes('Start'))?.click());
for (let n = 1; n <= 30; n++) {
  await sleep(2600);
  const s = await p.evaluate(() => {
    const c = document.querySelector('.tour-card');
    if (!c) return null;
    const d = document.querySelector('.tour-dim');
    const hole = d?.classList.contains('tour-dim-hole');
    let covered = 0;
    if (hole) {
      const a = d.getBoundingClientRect();
      const k = c.getBoundingClientRect();
      const w = Math.max(0, Math.min(a.right, k.right) - Math.max(a.left, k.left));
      const h = Math.max(0, Math.min(a.bottom, k.bottom) - Math.max(a.top, k.top));
      covered = Math.round((100 * w * h) / Math.max(1, a.width * a.height));
    }
    return { title: c.querySelector('.tour-title')?.textContent, done: !!c.querySelector('.tour-done'), act: !!c.querySelector('.tour-try'), lost: c.textContent.includes('isn’t on the screen'), hole, covered };
  });
  if (!s) break;
  if (s.title?.startsWith('Nothing answered twice')) { console.log(`${n} end`); break; }
  const bad = s.lost || !s.hole || s.covered > 10;
  if (bad) failed++;
  console.log(`${n} ${s.done ? '[done] ' : ''}${s.title} | lit ${s.hole} | card covers ${s.covered}%${bad ? '  <- FAIL' : ''}`);
  if (s.act && !s.lost) {
    if (s.title === 'Before they even ask') await p.type('.portal input', 'parking fines 2025');
    else await p.evaluate(() => {
      const d = document.querySelector('.tour-dim').getBoundingClientRect();
      const inside = [...document.querySelectorAll('button')].filter((x) => { const r = x.getBoundingClientRect(); return r.width && r.left >= d.left - 1 && r.right <= d.right + 1 && r.top >= d.top - 1 && r.bottom <= d.bottom + 1; });
      const el = inside.find((x) => /Draft all|Ask the teams|Barnet|^Answer|^Draft answer/.test(x.textContent.trim())) ?? document.elementFromPoint(d.left + d.width / 2, d.top + d.height / 2);
      (el?.closest('button') ?? el)?.click();
    });
    continue;
  }
  await p.evaluate(() => [...document.querySelectorAll('.tour-card button')].find((x) => /Next|Finish/.test(x.textContent))?.click());
}
await b.close();
console.log(failed ? `${failed} problem(s)` : 'Tour walked end to end');
process.exit(failed ? 1 : 0);
