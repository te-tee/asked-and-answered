#!/usr/bin/env node
// Renders the video's title cards (scenes.html) to MP4 at 30 fps, and the YouTube thumbnail to PNG.
//
//   node scripts/video/render.mjs <out-dir> [intro|outro|thumb ...]
//
// Needs Chrome or Chromium (CHROME=/path/to/chrome, or puppeteer's own) and ffmpeg on the PATH.
import { mkdirSync, rmSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';

const here = dirname(fileURLToPath(import.meta.url));
const out = resolve(process.argv[2] ?? 'video-out');
const which = process.argv.slice(3).length ? process.argv.slice(3) : ['intro', 'outro', 'thumb'];
const FPS = 30;

async function browser() {
  const puppeteer = (await import('puppeteer-core')).default;
  let executablePath = process.env.CHROME;
  let args = [];
  if (!executablePath) {
    try {
      const chromium = (await import('@sparticuz/chromium')).default;
      executablePath = await chromium.executablePath();
      args = chromium.args;
    } catch {
      throw new Error('Set CHROME to the path of Chrome or Chromium');
    }
  }
  return puppeteer.launch({ executablePath, args, headless: true });
}

mkdirSync(out, { recursive: true });
const b = await browser();
const page = await b.newPage();
for (const scene of which) {
  const thumb = scene === 'thumb';
  await page.setViewport(thumb ? { width: 1280, height: 720 } : { width: 1920, height: 1080 });
  await page.goto(`${pathToFileURL(resolve(here, 'scenes.html'))}?scene=${scene}`, { waitUntil: 'networkidle0' });
  await page.evaluate(() => document.fonts.ready);
  if (thumb) {
    await page.screenshot({ path: resolve(out, 'thumbnail.png') });
    console.log('thumbnail.png');
    continue;
  }
  const frames = resolve(out, `${scene}-frames`);
  rmSync(frames, { recursive: true, force: true });
  mkdirSync(frames);
  const duration = await page.evaluate(() => window.DURATION);
  const n = Math.round(duration * FPS);
  for (let i = 0; i < n; i++) {
    await page.evaluate((t) => window.render(t), i / FPS);
    await page.screenshot({ path: resolve(frames, `${String(i).padStart(5, '0')}.png`) });
  }
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', resolve(frames, '%05d.png'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-movflags', '+faststart', resolve(out, `${scene}.mp4`)]);
  rmSync(frames, { recursive: true, force: true });
  console.log(`${scene}.mp4 (${duration} s)`);
}
await b.close();
