// End-to-end checks against the production build. Usage: npm run build && npm run test:e2e
// Env: OUT=<dir> keeps downloaded artefacts (default: a temp dir). CHROMIUM_PATH overrides the browser binary.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { unzipSync } from 'fflate';

const OUT = process.env.OUT ?? fs.mkdtempSync(path.join(os.tmpdir(), 'mockup-e2e-'));
fs.mkdirSync(OUT, { recursive: true });
let failures = 0;
const ok = (cond, msg) => { console.log(`${cond ? '✓' : '✗'} ${msg}`); if (!cond) failures++; };

const server = await preview({ root: process.cwd(), preview: { port: 4199, strictPort: true } });
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const ctx = await browser.newContext({ acceptDownloads: true, viewport: { width: 1500, height: 1000 } });
const page = await ctx.newPage();
const problems = [];
page.on('pageerror', (e) => problems.push(e.message));
page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));

const pngSize = (buf) => ({ w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) });
async function save(download, name) {
  const p = path.join(OUT, name);
  await download.saveAs(p);
  return p;
}
/** Fraction of sampled pixels that differ from the top-left pixel: >0 means something was drawn. */
const inkRatio = (sel) => page.$eval(sel, (c) => {
  const x = c.getContext('2d');
  const d = x.getImageData(0, 0, c.width, c.height).data;
  let diff = 0, n = 0;
  for (let i = 0; i < d.length; i += 4 * 37) { n++; if (Math.abs(d[i] - d[0]) + Math.abs(d[i + 1] - d[1]) + Math.abs(d[i + 2] - d[2]) > 40) diff++; }
  return diff / n;
});

try {
  await page.goto('http://localhost:4199/');
  await page.waitForSelector('[data-testid=card-hero] canvas');
  await page.waitForTimeout(800);

  // 1. gallery
  const layouts = ['hero', 'laptop-phone', 'stack', 'tilt', 'phones', 'bleed', 'card'];
  ok((await page.locator('[data-testid^=card-]').count()) === 7, '7 mockup styles rendered');
  for (const id of layouts) ok((await inkRatio(`[data-testid=card-${id}] canvas`)) > 0.05, `layout "${id}" is not blank`);

  // 2. upload a custom screenshot + logo
  const shotPath = path.join(OUT, 'my-shot.png');
  const logoPath = path.join(OUT, 'my-logo.png');
  const mk = (w, h, fill) => page.evaluate(([w, h, fill]) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); x.fillStyle = fill; x.fillRect(0, 0, w, h);
    x.fillStyle = '#fff'; x.fillRect(w * 0.1, h * 0.1, w * 0.8, h * 0.1);
    return c.toDataURL('image/png').split(',')[1];
  }, [w, h, fill]);
  fs.writeFileSync(shotPath, Buffer.from(await mk(1440, 900, '#d11149'), 'base64'));
  fs.writeFileSync(logoPath, Buffer.from(await mk(300, 100, '#1a8fe3'), 'base64'));
  await page.setInputFiles('[data-testid=shots-input]', shotPath);
  await page.setInputFiles('[data-testid=logo-input]', logoPath);
  await page.waitForTimeout(600);
  ok((await page.locator('.badge').count()) === 0, 'sample screenshots replaced by upload');
  const px = await page.$eval('[data-testid=card-hero] canvas', (c) => {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let red = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 180 && d[i + 1] < 60 && d[i + 2] < 120) red++;
    return red;
  });
  ok(px > 500, 'uploaded screenshot is visible in the mockup');

  // 3. text edit + theme + custom size
  await page.fill('#f-title', 'Hello Mockups');
  await page.click('[data-testid=theme-mint]');
  await page.selectOption('#f-preset', 'og');
  await page.waitForTimeout(500);
  const dim = await page.$eval('[data-testid=card-hero] canvas', (c) => c.width / c.height);
  ok(Math.abs(dim - 1200 / 630) < 0.02, 'size preset changes the aspect ratio (1200×630)');
  await page.fill('#f-w', '1000');
  await page.fill('#f-h', '700');
  await page.waitForTimeout(400);

  // 4. PNG download is full resolution
  const [dl1] = await Promise.all([page.waitForEvent('download'), page.click('[data-testid=dl-hero]')]);
  const png = await save(dl1, 'hero.png');
  const sz = pngSize(fs.readFileSync(png));
  ok(sz.w === 1000 && sz.h === 700, `PNG export is exactly 1000×700 (got ${sz.w}×${sz.h})`);

  // 4b. JPG at 2x scale
  await page.selectOption('[data-testid=img-format]', 'jpg');
  await page.selectOption('[data-testid=img-scale]', '2');
  const [dlj] = await Promise.all([page.waitForEvent('download'), page.click('[data-testid=dl-hero]')]);
  const jpg = await save(dlj, 'hero2x.jpg');
  const head = fs.readFileSync(jpg).subarray(0, 2);
  const jinfo = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height', '-of', 'json', jpg]).toString()).streams[0];
  ok(head[0] === 0xff && head[1] === 0xd8 && jinfo.width === 2000 && jinfo.height === 1400, `JPG export at 2× is a real JPEG 2000×1400 (got ${jinfo.width}×${jinfo.height})`);
  await page.selectOption('[data-testid=img-format]', 'png');
  await page.selectOption('[data-testid=img-scale]', '1');

  // 5. ZIP of every style
  const [dl2] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.click('[data-testid=download-all]')]);
  const zipPath = await save(dl2, 'all.zip');
  const entries = Object.keys(unzipSync(new Uint8Array(fs.readFileSync(zipPath))));
  ok(entries.length === 7 && entries.every((n) => n.endsWith('.png')), `ZIP has 7 PNGs (${entries.length})`);

  // 6. language switch
  await page.click('[data-testid=lang-id]');
  ok(/Unduh/.test(await page.textContent('[data-testid=download-all]')), 'UI switches to Indonesian');
  await page.click('[data-testid=lang-en]');

  // 7. video: every template previews and exports a valid file
  await page.click('[data-testid=tab-video]');
  await page.waitForSelector('[data-testid=export]');
  await page.fill('#f-w', '540');
  await page.fill('#f-h', '540');
  const tpls = ['scroll', 'zoom', 'devices', 'kinetic', 'float'];
  ok((await page.locator('[data-testid^=tpl-]').count()) === 5, '5 video templates available');
  await page.selectOption('#f-fps', '24');
  await page.$eval('#f-dur', (el) => { const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(el, '5'); el.dispatchEvent(new Event('input', { bubbles: true })); });
  for (const id of tpls) {
    await page.click(`[data-testid=tpl-${id}]`);
    await page.click('[data-testid=play]'); // pause
    await page.waitForTimeout(150);
    ok((await inkRatio('.vframe canvas')) > 0.05, `video template "${id}" preview draws`);
    if ((await page.textContent('[data-testid=play]')).includes('Play') === false) await page.click('[data-testid=play]');
    await page.click('[data-testid=export]');
    await page.waitForSelector('[data-testid=export-result]', { timeout: 120000 });
    const err = await page.locator('[data-testid=export-error]').count();
    ok(err === 0, `"${id}" exported without error`);
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-testid=video-download]')]);
    const vp = await save(dl, `${id}${path.extname(dl.suggestedFilename())}`);
    const info = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=codec_name,width,height,nb_read_frames:format=duration', '-of', 'json', vp]).toString());
    const s = info.streams[0];
    ok(s.width === 540 && s.height === 540, `${id}: ${s.codec_name} ${s.width}×${s.height}`);
    ok(Math.abs(parseFloat(info.format.duration) - 5) < 0.3, `${id}: duration ≈ 5s (${(+info.format.duration).toFixed(2)})`);
    ok(+s.nb_read_frames >= 118 && +s.nb_read_frames <= 122, `${id}: ~120 frames (${s.nb_read_frames})`);
  }
  // 7b. save current video frame
  const [dlf] = await Promise.all([page.waitForEvent('download'), page.click('[data-testid=save-frame]')]);
  const fpng = await save(dlf, 'frame.png');
  const fs_ = pngSize(fs.readFileSync(fpng));
  ok(fs_.w === 540 && fs_.h === 540, 'save-frame exports a full-size PNG');

  // 8. zoom focus picker moves the nearest point and persists
  await page.click('[data-testid=tpl-zoom]');
  const pick = page.locator('.zoompick');
  await pick.waitFor();
  const before = await page.evaluate(() => JSON.parse(localStorage.getItem('mockup-studio:settings:v1')).zoomPoints);
  const box = await pick.boundingBox();
  await page.mouse.click(box.x + box.width * 0.85, box.y + box.height * 0.8);
  await page.waitForTimeout(200);
  const after = await page.evaluate(() => JSON.parse(localStorage.getItem('mockup-studio:settings:v1')).zoomPoints);
  ok(JSON.stringify(before) !== JSON.stringify(after) && after[1].x > before[1].x, 'zoom picker moves the nearest focus point');

  // 9. uploads survive a reload (IndexedDB)
  await page.waitForTimeout(1200); // persistence is debounced
  await page.reload();
  await page.waitForSelector('.thumb');
  ok((await page.locator('.thumb').count()) >= 2 && (await page.locator('.badge').count()) === 0, 'uploaded screenshot + logo restored after reload');

  ok(problems.length === 0, `no console errors${problems.length ? ': ' + problems.slice(0, 3).join(' | ') : ''}`);
} catch (e) {
  failures++;
  console.error('✗ test crashed:', e);
} finally {
  await browser.close();
  await server.close();
}
console.log(`\nartefacts: ${OUT}`);
process.exit(failures ? 1 : 0);
