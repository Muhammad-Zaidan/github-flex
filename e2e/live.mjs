// Live smoke test against the real GitHub + contributions APIs.
// Usage: node e2e/live.mjs <baseUrl> <outDir>   (GH_TOKEN optional, used to avoid CI rate limits)
import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = process.argv[2] || 'http://localhost:4173/';
const OUT = process.argv[3] || 'e2e-out';
const TOKEN = process.env.GH_TOKEN || '';
fs.mkdirSync(OUT, { recursive: true });

const SOLO = [
  ['torvalds', 'story'],
  ['sindresorhus', 'post'], // 1000+ repos → partial note
  ['vercel', 'story'], // organization
  ['octocat', 'wide'],
  ['Muhammad-Zaidan', 'story'],
];
const BATTLES = [['torvalds', 'gaearon', 'story'], ['yyx990803', 'Rich-Harris', 'wide']];

const summary = { cases: [], errors: [], failures: [] };
const fail = (msg) => {
  summary.failures.push(msg);
  console.log('FAIL', msg);
};
const pngSize = (file) => {
  const b = fs.readFileSync(file);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), bytes: b.length };
};
const EXPECT = { story: [1080, 1920], post: [1080, 1350], wide: [1600, 900] };

async function page(browser, { token = TOKEN, viewport = { width: 1280, height: 1100 }, locale = 'en-US' } = {}) {
  const ctx = await browser.newContext({ viewport, locale, acceptDownloads: true });
  if (token) await ctx.addInitScript((t) => localStorage.setItem('gf:token', t), token);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => summary.errors.push(`pageerror: ${e.message}`));
  p.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) summary.errors.push(`console: ${m.text()}`);
  });
  return p;
}

async function capture(p, name, format) {
  await p.waitForTimeout(700);
  await p.locator('.card').screenshot({ path: `${OUT}/${name}-view.png` });
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 30000 }), p.click('.actions .primary')]);
  const file = `${OUT}/${name}-export.png`;
  await dl.saveAs(file);
  const size = pngSize(file);
  const [ew, eh] = EXPECT[format];
  if (size.w !== ew || size.h !== eh) fail(`${name}: export ${size.w}x${size.h}, expected ${ew}x${eh}`);
  if (size.bytes < 30000) fail(`${name}: export suspiciously small (${size.bytes} bytes)`);
  return size;
}

async function cardInfo(p) {
  return p.evaluate(() => {
    const q = (s) => document.querySelector(s)?.textContent?.trim() ?? null;
    const imgs = [...document.querySelectorAll('.card img')].map((i) => ({
      inlined: i.src.startsWith('data:'),
      loaded: i.complete && i.naturalWidth > 0,
    }));
    return {
      rank: q('.rank-letter'),
      score: q('.rank-score'),
      title: q('.title-pill'),
      hero: q('.hero-num'),
      stats: [...document.querySelectorAll('.stat')].map((s) => s.innerText.replace(/\n/g, ' ')),
      heatmapCells: document.querySelectorAll('.card .heatmap rect').length,
      litCells: document.querySelectorAll('.card .heatmap rect:not(.hm-l0)').length,
      langs: [...document.querySelectorAll('.lang')].map((l) => l.innerText.replace(/\n/g, ' ')),
      repos: [...document.querySelectorAll('.repo-name')].map((r) => r.textContent),
      verdict: q('.verdict'),
      rows: [...document.querySelectorAll('.row-top')].map((r) => r.innerText.replace(/\n/g, ' | ')),
      notes: [...document.querySelectorAll('.note')].map((n) => n.textContent),
      error: q('.error'),
      avatars: imgs,
      fallbackAvatars: document.querySelectorAll('.card .avatar-fallback').length,
    };
  });
}

const browser = await chromium.launch();

for (const [u, format] of SOLO) {
  const p = await page(browser);
  await p.goto(`${BASE}?u=${u}&f=${format}`);
  await p.waitForSelector('.card, .error', { timeout: 45000 });
  const info = await cardInfo(p);
  const c = { kind: 'solo', u, format, ...info };
  if (info.error) fail(`${u}: error shown: ${info.error}`);
  else {
    c.export = await capture(p, `solo-${u}-${format}`, format);
    if (info.avatars.some((a) => !a.loaded)) fail(`${u}: avatar not loaded`);
    if (info.avatars.some((a) => !a.inlined)) fail(`${u}: avatar not inlined (CORS?)`);
    if (u !== 'vercel' && !info.heatmapCells) fail(`${u}: no heatmap (contributions API?)`);
    if (u === 'vercel' && !info.notes.some((n) => /Organi/.test(n))) fail('vercel: org note missing');
    if (u === 'sindresorhus' && !info.notes.some((n) => /repos/.test(n))) fail('sindresorhus: partial note missing');
  }
  summary.cases.push(c);
  console.log(JSON.stringify(c));
  await p.context().close();
}

for (const [a, b, format] of BATTLES) {
  const p = await page(browser);
  await p.goto(`${BASE}?u=${a}&vs=${b}&f=${format}`);
  await p.waitForSelector('.card-battle, .error', { timeout: 45000 });
  const info = await cardInfo(p);
  const c = { kind: 'battle', u: `${a} vs ${b}`, format, ...info };
  if (info.error) fail(`${a} vs ${b}: ${info.error}`);
  else c.export = await capture(p, `battle-${a}-${b}-${format}`, format);
  summary.cases.push(c);
  console.log(JSON.stringify(c));
  await p.context().close();
}

// Not-found + Indonesian mobile, unauthenticated (exercises the no-token path).
{
  const p = await page(browser, { token: '', viewport: { width: 390, height: 844 }, locale: 'id-ID' });
  await p.goto(BASE);
  await p.fill('.field input', 'this-user-should-not-exist-gf-404');
  await p.press('.field input', 'Enter');
  await p.waitForSelector('.error', { timeout: 30000 });
  const err = await p.textContent('.error');
  summary.cases.push({ kind: 'notfound', error: err });
  if (!/nggak ketemu|Kena batas/.test(err)) fail(`notfound: unexpected message "${err}"`);
  await p.fill('.field input', 'torvalds');
  await p.press('.field input', 'Enter');
  await p.waitForSelector('.card, .error', { timeout: 45000 });
  await p.waitForTimeout(700);
  await p.screenshot({ path: `${OUT}/mobile-id-torvalds.png`, fullPage: true });
  const sw = await p.evaluate(() => document.documentElement.scrollWidth);
  summary.cases.push({ kind: 'mobile', scrollWidth: sw, error: await p.locator('.error').textContent().catch(() => null) });
  if (sw > 390) fail(`mobile: horizontal overflow ${sw}px`);
  await p.context().close();
}

await browser.close();
if (summary.errors.length) fail(`JS errors: ${summary.errors.join(' || ')}`);
fs.writeFileSync(`${OUT}/summary.json`, JSON.stringify(summary, null, 2));
console.log(`\n${summary.failures.length ? 'FAILED' : 'PASSED'}: ${summary.cases.length} cases, ${summary.failures.length} failures`);
process.exit(summary.failures.length ? 1 : 0);
