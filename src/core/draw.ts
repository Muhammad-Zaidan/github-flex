import type { Img, RenderCtx } from './types';
import { alpha, clamp, ease, mix, mulberry32, readableOn } from './util';

export function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
}

/** Fill the whole canvas with the theme background (gradient + seeded decoration). */
export function drawBackground(rc: RenderCtx, seedOffset = 0) {
  const { ctx, W, H, u, palette: p, theme } = rc;
  const rnd = mulberry32(rc.seed * 131 + seedOffset * 977 + 7);
  const ang = rnd() * Math.PI;
  const cx = W / 2;
  const cy = H / 2;
  const len = Math.hypot(W, H) / 2;
  const g = ctx.createLinearGradient(cx - Math.cos(ang) * len, cy - Math.sin(ang) * len, cx + Math.cos(ang) * len, cy + Math.sin(ang) * len);
  g.addColorStop(0, p.bg1);
  g.addColorStop(1, p.bg2);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  if (theme.bgStyle === 'mesh') {
    const cols = [p.accent, p.accent2, p.bg3, p.accent];
    for (let i = 0; i < 4; i++) {
      const x = rnd() * W;
      const y = rnd() * H;
      const r = (0.45 + rnd() * 0.5) * Math.max(W, H);
      const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, alpha(cols[i], theme.dark ? 0.45 : 0.55));
      rg.addColorStop(1, alpha(cols[i], 0));
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, W, H);
    }
  } else if (theme.bgStyle === 'grid') {
    const step = 64 * u;
    ctx.strokeStyle = alpha(p.text, 0.07);
    ctx.lineWidth = Math.max(1, u);
    ctx.beginPath();
    const ox = rnd() * step;
    const oy = rnd() * step;
    for (let x = -ox; x < W; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
    for (let y = -oy; y < H; y += step) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
    ctx.stroke();
    const rg = ctx.createRadialGradient(W * (0.2 + rnd() * 0.6), H * rnd(), 0, W / 2, H / 2, Math.max(W, H) * 0.7);
    rg.addColorStop(0, alpha(p.accent, 0.35));
    rg.addColorStop(1, alpha(p.accent, 0));
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, H);
  } else if (theme.bgStyle === 'dots') {
    const step = 36 * u;
    ctx.fillStyle = alpha(p.text, 0.1);
    for (let y = step / 2; y < H; y += step) {
      for (let x = step / 2; x < W; x += step) {
        ctx.beginPath();
        ctx.arc(x, y, 1.6 * u, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const rg = ctx.createRadialGradient(W * rnd(), H * rnd(), 0, W / 2, H / 2, Math.max(W, H) * 0.8);
    rg.addColorStop(0, alpha(p.accent2, 0.3));
    rg.addColorStop(1, alpha(p.accent2, 0));
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, H);
  }
  // soft vignette
  const vg = ctx.createRadialGradient(cx, cy, Math.min(W, H) * 0.35, cx, cy, Math.hypot(W, H) * 0.62);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, `rgba(0,0,0,${theme.dark ? 0.35 : 0.08})`);
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
}

export function drawGlow(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string, a = 0.5) {
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  g.addColorStop(0, alpha(color, a));
  g.addColorStop(1, alpha(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
}

/**
 * Draw `img` into a screen rect.
 * mode 'width': scale to the rect width, `scroll` (0..1) pans through the full height (page screenshot).
 * mode 'cover': scale to cover the rect, cropped around the top-centre (used for phone fallback).
 */
export function drawScreen(
  ctx: CanvasRenderingContext2D,
  img: Img,
  x: number,
  y: number,
  w: number,
  h: number,
  o: { scroll?: number; mode?: 'width' | 'cover'; bg?: string } = {},
) {
  let mode = o.mode ?? 'width';
  // A short/wide image would leave an empty strip under it: crop the sides to fill instead.
  if (mode === 'width' && (img.height * w) / img.width < h) mode = 'cover';
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = o.bg ?? '#ffffff';
  ctx.fillRect(x, y, w, h);
  if (mode === 'cover') {
    const s = Math.max(w / img.width, h / img.height);
    const sw = w / s;
    const sh = h / s;
    const sx = (img.width - sw) / 2;
    const sy = clamp(o.scroll ?? 0) * Math.max(0, img.height - sh);
    ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  } else {
    const s = w / img.width;
    const srcH = h / s;
    const sy = clamp(o.scroll ?? 0) * Math.max(0, img.height - srcH);
    const drawH = Math.min(srcH, img.height - sy);
    ctx.drawImage(img, 0, sy, img.width, drawH, x, y, w, drawH * s);
  }
  ctx.restore();
}

export function withTransform(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  t: { rotate?: number; skewX?: number; skewY?: number; scale?: number; alpha?: number },
  fn: () => void,
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(t.rotate ?? 0);
  ctx.transform(1, t.skewY ?? 0, t.skewX ?? 0, 1, 0, 0);
  const s = t.scale ?? 1;
  ctx.scale(s, s);
  ctx.translate(-cx, -cy);
  if (t.alpha !== undefined) ctx.globalAlpha *= t.alpha;
  fn();
  ctx.restore();
}

/** Greedy word wrap using the current ctx.font. */
export function wrapText(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    const words = para.split(/\s+/).filter(Boolean);
    if (!words.length) { out.push(''); continue; }
    let line = words[0];
    for (let i = 1; i < words.length; i++) {
      const test = `${line} ${words[i]}`;
      if (ctx.measureText(test).width <= maxW) line = test;
      else { out.push(line); line = words[i]; }
    }
    out.push(line);
  }
  return out;
}

export interface TextLayout {
  height: number;
  /** Draw at (x, y top). `reveal` 0..1 staggers elements in (for video). */
  draw(x: number, y: number, reveal?: number): void;
}

/**
 * Brand mark + title + subtitle + CTA pill as one measurable block.
 * Call `.height` to lay out, `.draw()` to paint.
 */
export function layoutText(rc: RenderCtx, maxW: number, align: 'left' | 'center', scale = 1): TextLayout {
  const { ctx, u, theme, palette: p, content } = rc;
  const maxTitleLines = 3;
  let size = 84 * u * scale;
  let lines: string[] = [];
  const font = (s: number) => `700 ${s}px ${theme.font}`;
  ctx.save();
  for (let i = 0; i < 40; i++) {
    ctx.font = font(size);
    lines = wrapText(ctx, content.title, maxW);
    if ((lines.length <= maxTitleLines && lines.every((l) => ctx.measureText(l).width <= maxW)) || size < 26 * u) break;
    size *= 0.93;
  }
  const lh = size * 1.08;
  const subSize = Math.max(16 * u, Math.min(size * 0.36, 34 * u * scale));
  ctx.font = `400 ${subSize}px ${theme.font}`;
  const subLines = content.subtitle.trim() ? wrapText(ctx, content.subtitle, maxW * 0.95).slice(0, 4) : [];
  const subLH = subSize * 1.45;
  ctx.restore();

  const brandH = 40 * u * scale;
  const gap = 22 * u * scale;
  const ctaH = content.cta.trim() ? subSize * 2.1 : 0;
  const height = brandH + gap + lines.length * lh + (subLines.length ? gap * 0.7 + subLines.length * subLH : 0) + (ctaH ? gap * 1.1 + ctaH : 0);

  return {
    height,
    draw(x, y, reveal = 1) {
      const items = 3 + (ctaH ? 1 : 0);
      const stage = (k: number) => ease.out3(clamp((reveal - k * 0.16) / 0.42));
      const begin = (k: number) => {
        const s = stage(k);
        ctx.save();
        ctx.globalAlpha *= s;
        ctx.translate(0, (1 - s) * 34 * u);
        return s;
      };
      void items;
      const ax = align === 'center' ? x + maxW / 2 : x;
      let cy = y;

      begin(0);
      drawBrand(rc, ax, cy, brandH, align);
      ctx.restore();
      cy += brandH + gap;

      ctx.save();
      ctx.font = font(size);
      ctx.fillStyle = p.text;
      ctx.textAlign = align;
      ctx.textBaseline = 'top';
      lines.forEach((l, i) => {
        const s = ease.out3(clamp((reveal - (0.1 + i * 0.12)) / 0.42));
        ctx.save();
        ctx.globalAlpha *= s;
        ctx.fillText(l, ax, cy + i * lh + (1 - s) * 40 * u);
        ctx.restore();
      });
      ctx.restore();
      cy += lines.length * lh;

      if (subLines.length) {
        cy += gap * 0.7;
        begin(2);
        ctx.font = `400 ${subSize}px ${theme.font}`;
        ctx.fillStyle = p.muted;
        ctx.textAlign = align;
        ctx.textBaseline = 'top';
        subLines.forEach((l, i) => ctx.fillText(l, ax, cy + i * subLH));
        ctx.restore();
        cy += subLines.length * subLH;
      }
      if (ctaH) {
        cy += gap * 1.1;
        begin(3);
        drawPill(rc, ax, cy, ctaH, content.cta, align, subSize);
        ctx.restore();
      }
    },
  };
}

export function drawPill(rc: RenderCtx, x: number, y: number, h: number, label: string, align: 'left' | 'center', fontSize: number) {
  const { ctx, theme, palette: p } = rc;
  ctx.save();
  ctx.font = `600 ${fontSize}px ${theme.font}`;
  const w = ctx.measureText(label).width + h * 1.1;
  const px = align === 'center' ? x - w / 2 : x;
  const g = ctx.createLinearGradient(px, y, px + w, y + h);
  g.addColorStop(0, p.accent);
  g.addColorStop(1, p.accent2);
  ctx.shadowColor = alpha(p.accent, 0.5);
  ctx.shadowBlur = h * 0.7;
  ctx.shadowOffsetY = h * 0.2;
  ctx.fillStyle = g;
  rr(ctx, px, y, w, h, h / 2);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = readableOn(mix(p.accent, p.accent2, 0.5));
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, px + w / 2, y + h / 2 + h * 0.03);
  ctx.restore();
}

/** Logo image, or a wordmark fallback (accent square + brand text). Returns the drawn width. */
export function drawBrand(rc: RenderCtx, x: number, y: number, h: number, align: 'left' | 'center' | 'right', onlyMeasure = false) {
  const { ctx, theme, palette: p, content, assets } = rc;
  let w: number;
  if (assets.logo) {
    const s = h / assets.logo.height;
    w = Math.min(assets.logo.width * s, h * 5);
    const x0 = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
    if (!onlyMeasure) ctx.drawImage(assets.logo, x0, y, w, assets.logo.height * (w / assets.logo.width));
    return w;
  }
  const label = content.brand || ' ';
  ctx.save();
  ctx.font = `700 ${h * 0.62}px ${theme.font}`;
  const tw = ctx.measureText(label).width;
  w = h + h * 0.3 + tw;
  const x0 = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  if (!onlyMeasure) {
    const g = ctx.createLinearGradient(x0, y, x0 + h, y + h);
    g.addColorStop(0, p.accent);
    g.addColorStop(1, p.accent2);
    ctx.fillStyle = g;
    rr(ctx, x0, y, h, h, h * 0.3);
    ctx.fill();
    ctx.fillStyle = readableOn(mix(p.accent, p.accent2, 0.5));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 ${h * 0.55}px ${theme.font}`;
    ctx.fillText((content.brand.trim()[0] ?? '•').toUpperCase(), x0 + h / 2, y + h / 2 + h * 0.03);
    ctx.font = `700 ${h * 0.62}px ${theme.font}`;
    ctx.fillStyle = p.text;
    ctx.textAlign = 'left';
    ctx.fillText(label, x0 + h * 1.3, y + h / 2 + h * 0.03);
  }
  ctx.restore();
  return w;
}
