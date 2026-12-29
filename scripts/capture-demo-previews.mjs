// Capture short looping previews of the local demos for the demo cards.
//
// Loads each demo in headless Chromium, lets it warm up, grabs a burst of
// frames, and ffmpeg-encodes a webm + mp4 loop plus a poster JPEG into
// public/demos/preview/. Re-runnable: just start the dev server and run this.
//
//   npm run dev            # serves the routes + public/ on :5173
//   node scripts/capture-demo-previews.mjs [baseUrl]
//
// Needs: puppeteer-core (dev dep), a system Chromium, and ffmpeg on PATH.
import puppeteer from 'puppeteer-core';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BASE = process.argv[2] || 'http://localhost:5173';
const CHROME = process.env.CHROME_PATH || '/usr/bin/chromium';
const OUT = new URL('../public/demos/preview/', import.meta.url).pathname;
const W = 640;
const H = 360;
const FPS = 16;
const FRAMES = 48; // ~3s loop at FPS

// A canvas demo warms up fast; the Pyodide demos must load Python first.
const DEMOS = [
  { slug: 'particle-life', path: '/demos/particle-life', warmup: 4000 },
  { slug: 'murmuration', path: '/demos/murmuration.html', warmup: 16000 },
  { slug: 'strange', path: '/demos/strange.html', warmup: 16000 },
  { slug: 'sprout', path: '/demos/sprout.html', warmup: 16000 },
  { slug: 'vitalis', path: '/demos/vitalis.html', warmup: 16000 },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  mkdirSync(OUT, { recursive: true });
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'new',
    args: ['--no-sandbox', '--hide-scrollbars', '--disable-gpu'],
  });
  try {
    for (const demo of DEMOS) {
      const url = BASE + demo.path;
      const dir = mkdtempSync(join(tmpdir(), `demo-${demo.slug}-`));
      process.stdout.write(`\n[${demo.slug}] ${url}\n`);
      const page = await browser.newPage();
      await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
      try {
        await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 });
      } catch {
        await page.goto(url, { waitUntil: 'load', timeout: 60000 });
      }
      process.stdout.write(`  warming up ${demo.warmup}ms…\n`);
      await sleep(demo.warmup);
      process.stdout.write(`  capturing ${FRAMES} frames`);
      for (let i = 0; i < FRAMES; i++) {
        await page.screenshot({ path: join(dir, `f${String(i).padStart(3, '0')}.png`) });
        if (i % 8 === 0) process.stdout.write('.');
      }
      process.stdout.write('\n');
      await page.close();

      const input = join(dir, 'f%03d.png');
      const webm = join(OUT, `${demo.slug}.webm`);
      const mp4 = join(OUT, `${demo.slug}.mp4`);
      const poster = join(OUT, `${demo.slug}.jpg`);
      // webm (VP9)
      execFileSync('ffmpeg', ['-y', '-framerate', String(FPS), '-i', input,
        '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '36', '-pix_fmt', 'yuv420p', '-an', webm],
        { stdio: 'ignore' });
      // mp4 (H.264)
      execFileSync('ffmpeg', ['-y', '-framerate', String(FPS), '-i', input,
        '-c:v', 'libx264', '-crf', '26', '-preset', 'veryslow', '-pix_fmt', 'yuv420p',
        '-movflags', '+faststart', '-an', mp4], { stdio: 'ignore' });
      // poster from a middle frame
      copyFileSync(join(dir, `f${String(Math.floor(FRAMES / 2)).padStart(3, '0')}.png`), join(dir, 'poster.png'));
      execFileSync('ffmpeg', ['-y', '-i', join(dir, 'poster.png'), '-q:v', '4', poster], { stdio: 'ignore' });
      rmSync(dir, { recursive: true, force: true });
      process.stdout.write(`  wrote ${demo.slug}.webm / .mp4 / .jpg\n`);
    }
  } finally {
    await browser.close();
  }
  process.stdout.write('\nDone.\n');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
