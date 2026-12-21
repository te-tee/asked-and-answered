import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true, defaultViewport: { width: 1280, height: 900 } });
const p = await b.newPage();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const tour = async (hash, n) => {
  await p.goto('' + (process.env.A11Y_URL ?? 'http://localhost:8765/') + '?notour=1&theme=light' + hash, { waitUntil: 'networkidle0' }); await sleep(2500);
  const seen = []; let noRing = [];
  for (let i = 0; i < n; i++) {
    await p.keyboard.press('Tab'); await sleep(60);
    const f = await p.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return null; const cs = getComputedStyle(e); const ring = (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || (cs.boxShadow && cs.boxShadow !== 'none'); return { tag: e.tagName.toLowerCase(), cls: (e.getAttribute('class') || '').toString().slice(0, 40), name: (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 40), ring }; });
    if (!f) continue; seen.push(f); if (!f.ring) noRing.push(f);
  }
  console.log(`== ${hash || 'desk'}: ${seen.length} stops, ${noRing.length} without a visible focus ring`);
  for (const f of noRing.slice(0, 12)) console.log('   ', JSON.stringify(f));
};
await tour('', 60); await tour('#FOI-63', 40); await tour('#portal', 20); await tour('#rovo', 25);
// map: keyboard opens a lane
await p.goto('' + (process.env.A11Y_URL ?? 'http://localhost:8765/') + '?notour=1&theme=light', { waitUntil: 'networkidle0' }); await sleep(2500);
await p.evaluate(() => [...document.querySelectorAll('[role=tab]')].find((e) => e.textContent.startsWith('Repeat map'))?.click()); await sleep(3000);
// the map opens on the city; the lanes are on Timeline
await p.evaluate(() => [...document.querySelectorAll('button')].find((e) => e.textContent.trim() === 'Timeline')?.click()); await sleep(6000);
await p.evaluate(() => document.querySelector('.map-lane').focus()); await p.keyboard.press('Enter'); await sleep(800);
console.log('map Enter opens detail:', await p.evaluate(() => !!document.querySelector('.map-detail')));
// reduced motion
await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
await p.goto('' + (process.env.A11Y_URL ?? 'http://localhost:8765/') + '?notour=1&theme=light', { waitUntil: 'networkidle0' }); await sleep(1500);
const anim = await p.evaluate(() => [...document.querySelectorAll('*')].filter((e) => { const cs = getComputedStyle(e); return (cs.animationName !== 'none' && parseFloat(cs.animationDuration) > 0.05) || parseFloat(cs.transitionDuration) > 0.3; }).map((e) => e.className.toString().slice(0, 40)).slice(0, 10));
console.log('reduced motion, still animating:', anim);
await b.close();
