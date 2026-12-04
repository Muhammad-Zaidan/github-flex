import { drawBrand, drawBackground, drawGlow, drawPill, layoutText, rr, drawScreen, withTransform } from '../core/draw';
import { browserAspect, drawBrowser, drawLaptop, drawPhone, laptopHeight, phoneShot, phoneWidth } from '../core/devices';
import type { RenderCtx, VideoTemplate } from '../core/types';
import { alpha, clamp, ease, lerp, mix, prog, readableOn } from '../core/util';
import { fit, regions, type Regions } from '../layouts/common';

const ba = (rc: RenderCtx) => browserAspect(rc.assets.shots[0]);
/** Seconds reserved at the end for the logo / call-to-action outro. */
const OUTRO = 1.9;
const mainEnd = (rc: RenderCtx) => rc.dur - OUTRO;

function textAt(rc: RenderCtx, r: Regions, reveal: number, fadeOut = 1) {
  let scale = r.land ? 0.82 : 1;
  let lt = layoutText(rc, r.text.w, r.align, scale);
  for (let i = 0; i < 12 && lt.height > r.text.h; i++) {
    scale *= 0.92;
    lt = layoutText(rc, r.text.w, r.align, scale);
  }
  const y = r.land ? r.text.y + Math.max(0, (r.text.h - lt.height) / 2) : r.text.y;
  rc.ctx.save();
  rc.ctx.globalAlpha *= fadeOut;
  lt.draw(r.text.x, y, reveal);
  rc.ctx.restore();
}

/** Shared ending: dim the scene, then show logo, brand, CTA and URL. */
export function drawOutro(rc: RenderCtx) {
  const { ctx, W, H, u, t, palette: p, content, theme } = rc;
  const start = mainEnd(rc);
  const k = prog(t, start - 0.25, 0.55);
  if (k <= 0) return;
  ctx.save();
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, p.bg1);
  g.addColorStop(1, p.bg2);
  ctx.globalAlpha = ease.out3(k);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
  drawGlow(ctx, W / 2, H / 2, Math.max(W, H) * 0.5, p.accent, 0.28 * ease.out3(k));

  const stage = (i: number) => ease.outBack(clamp((t - start - 0.15 * i - 0.1) / 0.6));
  const cx = W / 2;
  let y = H / 2 - 110 * u;
  const s0 = stage(0);
  ctx.save();
  ctx.globalAlpha = clamp(s0);
  const logoH = 96 * u;
  ctx.translate(cx, y + logoH / 2);
  ctx.scale(0.7 + 0.3 * s0, 0.7 + 0.3 * s0);
  ctx.translate(-cx, -(y + logoH / 2));
  drawBrand(rc, cx, y, logoH, 'center');
  ctx.restore();
  y += logoH + 44 * u;

  const s1 = clamp(stage(1));
  if (content.cta.trim()) {
    ctx.save();
    ctx.globalAlpha = s1;
    ctx.translate(0, (1 - s1) * 24 * u);
    drawPill(rc, cx, y, 78 * u, content.cta, 'center', 30 * u);
    ctx.restore();
    y += 78 * u + 34 * u;
  }
  const s2 = clamp(stage(2));
  const url = content.url.replace(/^https?:\/\//, '');
  if (url) {
    ctx.save();
    ctx.globalAlpha = s2;
    ctx.fillStyle = p.muted;
    ctx.font = `500 ${26 * u}px ${theme.mono}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(url, cx, y);
    ctx.restore();
  }
}

/* ─────────────────────────────  1. Scroll Showcase  ───────────────────────────── */

const scroll: VideoTemplate = {
  id: 'scroll', name: 'scroll',
  draw(rc) {
    const { ctx, t, H, palette: p, assets } = rc;
    drawBackground(rc, 10);
    const r = regions(rc);
    const enter = ease.out3(prog(t, 0.25, 1.2));
    const end = mainEnd(rc);
    const sc = ease.inOut3(prog(t, 1.7, Math.max(1, end - 1.9)));
    const w = r.art.w * 0.96;
    const h = r.art.h * 0.98;
    const x = r.art.x + (r.art.w - w) / 2;
    const y = r.art.y + (r.art.h - h) / 2 + (1 - enter) * H * 0.3;
    drawGlow(ctx, x + w / 2, y + h / 2, Math.max(w, h) * 0.7, p.accent, 0.3);
    ctx.save();
    ctx.globalAlpha *= enter;
    drawBrowser(rc, x, y, w, h, assets.shots[0], { scroll: sc });
    ctx.restore();
    textAt(rc, r, prog(t, 0.1, 1.3));
    drawOutro(rc);
  },
};

/* ─────────────────────────────  2. Zoom & Pan  ───────────────────────────── */

interface Key { t: number; z: number; fx: number; fy: number }

function camera(keys: Key[], t: number): { z: number; fx: number; fy: number } {
  if (t <= keys[0].t) return keys[0];
  for (let i = 1; i < keys.length; i++) {
    if (t <= keys[i].t) {
      const a = keys[i - 1];
      const b = keys[i];
      const k = ease.inOut3(prog(t, a.t, b.t - a.t));
      return { z: lerp(a.z, b.z, k), fx: lerp(a.fx, b.fx, k), fy: lerp(a.fy, b.fy, k) };
    }
  }
  return keys[keys.length - 1];
}

const zoom: VideoTemplate = {
  id: 'zoom', name: 'zoom',
  draw(rc) {
    const { ctx, W, H, t, palette: p, assets } = rc;
    drawBackground(rc, 11);
    const r = regions(rc);
    const s = fit(ba(rc), 1, r.art.w * 0.98, r.art.h * 0.98);
    const w = ba(rc) * s;
    const h = s;
    const x = r.art.x + (r.art.w - w) / 2;
    const y = r.art.y + (r.art.h - h) / 2;
    const e = mainEnd(rc);
    const span = e - 1.7;
    const at = (f: number) => 1.7 + span * f;
    // focus points are relative to the browser rect
    const pt = (rx: number, ry: number) => ({ fx: x + w * rx, fy: y + h * ry });
    const [a, b] = [rc.zoomPoints[0] ?? { x: 0.3, y: 0.3 }, rc.zoomPoints[1] ?? { x: 0.7, y: 0.6 }];
    const keys: Key[] = [
      { t: 0, z: 1, ...pt(0.5, 0.5) },
      { t: 1.5, z: 1, ...pt(0.5, 0.5) },
      { t: at(0.22), z: 2.1, ...pt(a.x, a.y) },
      { t: at(0.4), z: 2.1, ...pt(a.x, a.y) },
      { t: at(0.62), z: 2.0, ...pt(b.x, b.y) },
      { t: at(0.76), z: 2.0, ...pt(b.x, b.y) },
      { t: at(0.94), z: 1, ...pt(0.5, 0.5) },
      { t: 99, z: 1, ...pt(0.5, 0.5) },
    ];
    const cam = camera(keys, t);
    const enter = ease.out3(prog(t, 0.1, 1.0));
    drawGlow(ctx, x + w / 2, y + h / 2, Math.max(w, h) * 0.8, p.accent2, 0.3);
    ctx.save();
    ctx.globalAlpha *= enter;
    ctx.translate(W / 2, H / 2);
    ctx.scale(cam.z, cam.z);
    ctx.translate(-cam.fx, -cam.fy);
    drawBrowser(rc, x, y, w, h, assets.shots[0], { scroll: 0 });
    ctx.restore();
    textAt(rc, r, prog(t, 0.05, 1.2), 1 - prog(t, 0.9, 0.45));
    drawOutro(rc);
  },
};

/* ─────────────────────────────  3. Device Parade  ───────────────────────────── */

const devices: VideoTemplate = {
  id: 'devices', name: 'devices',
  draw(rc) {
    const { ctx, W, t, palette: p, assets } = rc;
    drawBackground(rc, 12);
    const r = regions(rc);
    const L = Math.min(r.art.w / 1.06, r.art.h / 0.74);
    const lh = laptopHeight(L);
    const ph = L * 0.6;
    const gx = r.art.x + (r.art.w - L * 1.04) / 2;
    const gy = r.art.y + (r.art.h - (lh + ph * 0.1)) / 2;
    drawGlow(ctx, gx + L / 2, gy + lh / 2, L * 0.8, p.accent2, 0.3);
    const lp = ease.out3(prog(t, 0.25, 1.3));
    const pp = ease.outBack(prog(t, 1.3, 0.9));
    const bob = (ph0: number) => Math.sin(t * 1.7 + ph0) * 7 * rc.u;
    const end = mainEnd(rc);
    const lScroll = ease.inOut3(prog(t, 2.0, Math.max(1, end - 2.2)));
    ctx.save();
    ctx.globalAlpha *= clamp(lp * 1.4);
    drawLaptop(rc, gx - (1 - lp) * W * 0.6, gy + bob(0), L, assets.shots[0], { scroll: lScroll });
    ctx.restore();
    const ps = phoneShot(rc, 0);
    ctx.save();
    ctx.globalAlpha *= clamp(pp * 1.5);
    drawPhone(rc, gx + L * 0.74, gy + lh - ph * 0.9 + (1 - pp) * ph * 0.9 + bob(2), ph, ps.img, {
      mobile: ps.mobile,
      scroll: ease.inOut3(prog(t, 2.2, Math.max(1, end - 2.4))),
    });
    ctx.restore();
    textAt(rc, r, prog(t, 0.1, 1.3));
    drawOutro(rc);
    void phoneWidth;
  },
};

/* ─────────────────────────────  4. Kinetic Type  ───────────────────────────── */

const kinetic: VideoTemplate = {
  id: 'kinetic', name: 'kinetic',
  draw(rc) {
    const { ctx, W, H, u, t, palette: p, theme, content, assets } = rc;
    drawBackground(rc, 13);
    // marquee of cards behind the type
    const cols = W / H > 1.2 ? 5 : 3;
    const gap = 26 * u;
    const cw = (W - gap * (cols + 1)) / cols;
    const ch = cw * 0.78;
    const total = (ch + gap) * Math.ceil(H / (ch + gap) + 2);
    const n = assets.shots.length;
    ctx.save();
    ctx.globalAlpha *= 0.9 * ease.out3(prog(t, 0, 0.8));
    for (let c = 0; c < cols; c++) {
      const dir = c % 2 === 0 ? 1 : -1;
      const off = (t * 60 * u * dir + c * 140 * u) % total;
      for (let i = -1; i < Math.ceil(H / (ch + gap)) + 2; i++) {
        let y = i * (ch + gap) + off;
        y = ((y + (ch + gap)) % total) - (ch + gap);
        const x = gap + c * (cw + gap);
        const img = assets.shots[(c + i + 100) % n];
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.35)';
        ctx.shadowBlur = 30 * u;
        ctx.shadowOffsetY = 12 * u;
        ctx.fillStyle = '#fff';
        rr(ctx, x, y, cw, ch, 18 * u);
        ctx.fill();
        ctx.restore();
        ctx.save();
        rr(ctx, x, y, cw, ch, 18 * u);
        ctx.clip();
        drawScreen(ctx, img, x, y, cw, ch, { scroll: ((c * 3 + i + 30) % 7) / 7 });
        ctx.restore();
      }
    }
    ctx.restore();
    // dim for legibility
    ctx.fillStyle = alpha(p.bg1, theme.dark ? 0.72 : 0.78);
    ctx.fillRect(0, 0, W, H);

    // words
    const words = content.title.split(/\s+/).filter(Boolean);
    let size = Math.min(W, H) * 0.13;
    const font = (s: number) => `800 ${s}px ${theme.font}`;
    ctx.font = font(size);
    const maxW = W * 0.86;
    // pack words into lines
    let lines: string[][] = [];
    for (let i = 0; i < 30; i++) {
      ctx.font = font(size);
      lines = [];
      let cur: string[] = [];
      for (const wd of words) {
        const test = [...cur, wd].join(' ');
        if (cur.length && ctx.measureText(test).width > maxW) { lines.push(cur); cur = [wd]; } else cur.push(wd);
      }
      if (cur.length) lines.push(cur);
      if (lines.length * size * 1.1 < H * 0.5 && lines.every((l) => ctx.measureText(l.join(' ')).width <= maxW)) break;
      size *= 0.92;
    }
    const lh = size * 1.1;
    const stagger = clamp(2.4 / Math.max(1, words.length), 0.12, 0.35);
    const blockH = lines.length * lh;
    let y = H / 2 - blockH / 2 - (content.subtitle ? size * 0.35 : 0);
    let idx = 0;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.font = font(size);
    const space = ctx.measureText(' ').width;
    for (const line of lines) {
      const lw = ctx.measureText(line.join(' ')).width;
      let x = (W - lw) / 2;
      for (const wd of line) {
        const k = ease.outBack(prog(t, 0.4 + idx * stagger, 0.55));
        const hl = idx % 3 === 1;
        ctx.save();
        ctx.globalAlpha *= clamp(k * 1.5);
        const ww = ctx.measureText(wd).width;
        ctx.translate(x + ww / 2, y + lh / 2);
        ctx.scale(0.6 + 0.4 * k, 0.6 + 0.4 * k);
        ctx.translate(-(x + ww / 2), -(y + lh / 2) + (1 - clamp(k)) * 30 * u);
        if (hl) {
          const g = ctx.createLinearGradient(x, y, x + ww, y);
          g.addColorStop(0, p.accent);
          g.addColorStop(1, p.accent2);
          ctx.fillStyle = g;
        } else ctx.fillStyle = p.text;
        ctx.fillText(wd, x, y);
        ctx.restore();
        x += ww + space;
        idx++;
      }
      y += lh;
    }
    if (content.subtitle.trim()) {
      const k = ease.out3(prog(t, 0.6 + idx * stagger, 0.6));
      ctx.save();
      ctx.globalAlpha *= k;
      ctx.fillStyle = p.muted;
      ctx.font = `500 ${size * 0.3}px ${theme.font}`;
      ctx.textAlign = 'center';
      ctx.fillText(content.subtitle, W / 2, y + size * 0.25 + (1 - k) * 20 * u, W * 0.9);
      ctx.restore();
    }
    drawOutro(rc);
  },
};

/* ─────────────────────────────  5. Floating Cards  ───────────────────────────── */

const float: VideoTemplate = {
  id: 'float', name: 'float',
  draw(rc) {
    const { ctx, W, t, u, palette: p, assets } = rc;
    drawBackground(rc, 14);
    const r = regions(rc);
    const w = Math.min(r.art.w * 0.74, r.art.h * ba(rc) * 0.78);
    const h = w / ba(rc);
    const cx = r.art.x + r.art.w / 2;
    const cy = r.art.y + r.art.h / 2;
    const drift = Math.sin(t * 0.6) * 14 * u;
    drawGlow(ctx, cx + drift, cy, Math.max(r.art.w, r.art.h) * 0.6, p.accent, 0.3);
    // orbiting accent orbs
    for (let i = 0; i < 4; i++) {
      const a = t * 0.5 + (i * Math.PI) / 2;
      const ox = cx + Math.cos(a) * w * 0.62;
      const oy = cy + Math.sin(a * 1.3) * h * 0.7;
      drawGlow(ctx, ox, oy, 70 * u, i % 2 ? p.accent : p.accent2, 0.55);
    }
    const n = assets.shots.length;
    const spread = Math.min(r.art.w * 0.14, h * 0.4);
    const items = [
      { dx: -spread, dy: -h * 0.16, rot: -0.1, i: 1, sc: 0.9, sroll: 0.5, at: 0.5, ph: 0 },
      { dx: spread, dy: h * 0.16, rot: 0.1, i: 2, sc: 0.9, sroll: 0.9, at: 0.8, ph: 2 },
      { dx: 0, dy: 0, rot: 0, i: 0, sc: 1, sroll: 0, at: 0.2, ph: 4 },
    ];
    const end = mainEnd(rc);
    for (const it of items) {
      const k = ease.outBack(prog(t, it.at, 1.0));
      const open = ease.out3(prog(t, it.at + 0.3, 1.1));
      const bob = Math.sin(t * 1.5 + it.ph) * 9 * u;
      const rot = it.rot * open + Math.sin(t * 0.9 + it.ph) * 0.012;
      const img = assets.shots[it.i % n];
      const scroll = n === 1 ? it.sroll : ease.inOut3(prog(t, 1.8, Math.max(1, end - 2.0))) * 0.6;
      const px = cx + it.dx * open + drift * (it.i === 0 ? 0.5 : 1.2);
      const py = cy + it.dy * open + bob;
      ctx.save();
      ctx.globalAlpha *= clamp(k * 1.6);
      withTransform(ctx, px, py, { rotate: rot, scale: it.sc * (0.6 + 0.4 * k) }, () =>
        drawBrowser(rc, px - w / 2, py - h / 2, w, h, img, { scroll }),
      );
      ctx.restore();
    }
    textAt(rc, r, prog(t, 1.0, 1.3));
    drawOutro(rc);
  },
};

export const VIDEO_TEMPLATES: VideoTemplate[] = [scroll, zoom, devices, kinetic, float];

export function renderFrame(tpl: VideoTemplate, rc: RenderCtx) {
  rc.ctx.save();
  tpl.draw(rc);
  rc.ctx.restore();
}
void mix; void readableOn;
