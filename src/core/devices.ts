import { drawScreen, rr } from './draw';
import type { Img, RenderCtx } from './types';
import { alpha, clamp, mix } from './util';

function softShadow(rc: RenderCtx, x: number, y: number, w: number, h: number, r: number, strength = 0.5) {
  const { ctx, u } = rc;
  ctx.save();
  ctx.shadowColor = `rgba(0,0,0,${strength})`;
  ctx.shadowBlur = 70 * u;
  ctx.shadowOffsetY = 34 * u;
  ctx.fillStyle = '#000';
  rr(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.restore();
}

export interface BrowserOpts {
  scroll?: number;
  url?: string;
}

/** Browser window. (x, y, w, h) is the whole window including the title bar. */
export function drawBrowser(rc: RenderCtx, x: number, y: number, w: number, h: number, shot: Img, o: BrowserOpts = {}) {
  const { ctx, theme, palette: p, u } = rc;
  const dark = theme.dark;
  const bar = Math.min(w * 0.065, h * 0.13, 64 * u);
  const radius = Math.min(w, h) * 0.035;
  const barCol = dark ? '#1c1c26' : '#f1f2f6';
  const border = dark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.1)';

  softShadow(rc, x, y, w, h, radius);
  ctx.save();
  rr(ctx, x, y, w, h, radius);
  ctx.clip();
  ctx.fillStyle = barCol;
  ctx.fillRect(x, y, w, bar);
  drawScreen(ctx, shot, x, y + bar, w, h - bar, { scroll: o.scroll });
  // traffic lights
  const dot = bar * 0.17;
  ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(x + bar * 0.5 + i * dot * 2.7, y + bar / 2, dot, 0, Math.PI * 2);
    ctx.fill();
  });
  // URL pill
  const url = (o.url ?? rc.content.url).replace(/^https?:\/\//, '');
  if (url) {
    const pw = Math.min(w * 0.46, w - bar * 3.4 * 2);
    const ph = bar * 0.56;
    const px = x + w / 2 - pw / 2;
    ctx.fillStyle = dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)';
    rr(ctx, px, y + (bar - ph) / 2, pw, ph, ph / 2);
    ctx.fill();
    ctx.fillStyle = dark ? 'rgba(255,255,255,0.65)' : 'rgba(0,0,0,0.55)';
    ctx.font = `400 ${ph * 0.5}px ${theme.mono}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let label = url;
    while (label.length > 4 && ctx.measureText(label).width > pw - ph) label = label.slice(0, -2);
    if (label !== url) label += '…';
    ctx.fillText(label, x + w / 2, y + bar / 2 + ph * 0.03);
  }
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = border;
  ctx.lineWidth = Math.max(1, u * 1.5);
  rr(ctx, x, y, w, h, radius);
  ctx.stroke();
  ctx.restore();
  void p;
}

/** Height of a laptop of width `w`. */
export const laptopHeight = (w: number) => w * 0.675 + w * 0.03;

export function drawLaptop(rc: RenderCtx, x: number, y: number, w: number, shot: Img, o: { scroll?: number } = {}) {
  const { ctx, u } = rc;
  const b = w * 0.02;
  const sw = w - 2 * b;
  const sh = sw * 0.625;
  const lidH = sh + 2 * b + w * 0.012;
  const lidR = w * 0.025;
  const baseH = w * 0.03;

  softShadow(rc, x, y, w, lidH + baseH, lidR, 0.45);
  // lid
  ctx.save();
  const lg = ctx.createLinearGradient(x, y, x, y + lidH);
  lg.addColorStop(0, '#2a2b33');
  lg.addColorStop(1, '#16161b');
  ctx.fillStyle = lg;
  rr(ctx, x, y, w, lidH, lidR);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = Math.max(1, u * 1.5);
  ctx.stroke();
  ctx.restore();
  // screen
  ctx.save();
  rr(ctx, x + b, y + b + w * 0.006, sw, sh, w * 0.008);
  ctx.clip();
  drawScreen(ctx, shot, x + b, y + b + w * 0.006, sw, sh, { scroll: o.scroll });
  ctx.restore();
  // camera dot
  ctx.fillStyle = '#0a0a0d';
  ctx.beginPath();
  ctx.arc(x + w / 2, y + b * 0.62, Math.max(1.5, w * 0.004), 0, Math.PI * 2);
  ctx.fill();
  // base
  const bx = x - w * 0.055;
  const bw = w * 1.11;
  const by = y + lidH;
  const bg = ctx.createLinearGradient(bx, by, bx, by + baseH);
  bg.addColorStop(0, '#d4d6dc');
  bg.addColorStop(1, '#9a9ca6');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, baseH, [0, 0, baseH, baseH]);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.roundRect(x + w / 2 - w * 0.07, by, w * 0.14, baseH * 0.45, [0, 0, baseH * 0.4, baseH * 0.4]);
  ctx.fill();
}

export const phoneWidth = (h: number) => h * 0.485;

/** Phone with its top-left at (x, y) and total height h. */
export function drawPhone(rc: RenderCtx, x: number, y: number, h: number, shot: Img, o: { scroll?: number; mobile?: boolean } = {}) {
  const { ctx, u } = rc;
  const w = phoneWidth(h);
  const b = h * 0.017;
  const r = h * 0.085;

  softShadow(rc, x, y, w, h, r, 0.5);
  ctx.save();
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, '#34353d');
  g.addColorStop(0.5, '#18181d');
  g.addColorStop(1, '#2b2c33');
  ctx.fillStyle = g;
  rr(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = Math.max(1, u * 1.5);
  ctx.stroke();
  // side buttons
  ctx.fillStyle = '#26262c';
  rr(ctx, x - w * 0.012, y + h * 0.2, w * 0.012, h * 0.06, 2);
  ctx.fill();
  rr(ctx, x - w * 0.012, y + h * 0.29, w * 0.012, h * 0.09, 2);
  ctx.fill();
  rr(ctx, x + w, y + h * 0.26, w * 0.012, h * 0.12, 2);
  ctx.fill();
  // screen
  rr(ctx, x + b, y + b, w - 2 * b, h - 2 * b, r - b);
  ctx.clip();
  drawScreen(ctx, shot, x + b, y + b, w - 2 * b, h - 2 * b, { scroll: o.scroll, mode: o.mobile ? 'width' : 'cover' });
  ctx.restore();
  // dynamic island
  ctx.fillStyle = '#050507';
  rr(ctx, x + w / 2 - w * 0.17, y + b + h * 0.012, w * 0.34, h * 0.026, h * 0.013);
  ctx.fill();
  void alpha;
  void mix;
}

/** Pick the phone screenshot for index i: a dedicated mobile shot if any, else a crop of a desktop shot. */
export function phoneShot(rc: RenderCtx, i: number): { img: Img; mobile: boolean } {
  const { mobile, shots } = rc.assets;
  if (mobile.length) return { img: mobile[i % mobile.length], mobile: true };
  return { img: shots[i % shots.length], mobile: false };
}

/**
 * Window width / height that suits a screenshot: typical 16:10 shots give ~1.45,
 * wide shots get a wider window, tall page captures keep the default (they scroll).
 */
export function browserAspect(img: Img) {
  const body = img.width / img.height;
  return clamp(1 / (1 / body + 0.065), 1.45, 2.4);
}
