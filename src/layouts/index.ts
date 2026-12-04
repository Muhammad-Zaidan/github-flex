import { drawBackground, drawGlow, rr, drawScreen, withTransform } from '../core/draw';
import { browserAspect, drawBrowser, drawLaptop, drawPhone, laptopHeight, phoneShot, phoneWidth } from '../core/devices';
import type { RenderCtx, StaticLayout } from '../core/types';
import { drawTextRegion, fit, regions } from './common';

/** Window aspect (w / h) adapted to the main screenshot. */
const ba = (rc: RenderCtx) => browserAspect(rc.assets.shots[0]);

const hero: StaticLayout = {
  id: 'hero', name: 'hero',
  draw(rc) {
    const { ctx, palette: p, assets } = rc;
    drawBackground(rc, 0);
    const r = regions(rc);
    const s = fit(ba(rc), 1, r.art.w * 0.98, r.art.h * 0.98);
    const w = ba(rc) * s;
    const h = s;
    const x = r.art.x + (r.art.w - w) / 2;
    const y = r.art.y + (r.art.h - h) / 2;
    drawGlow(ctx, x + w / 2, y + h / 2, Math.max(w, h) * 0.8, p.accent, 0.35);
    drawBrowser(rc, x, y, w, h, assets.shots[0]);
    drawTextRegion(rc, r);
  },
};

const laptopPhone: StaticLayout = {
  id: 'laptop-phone', name: 'laptopPhone',
  draw(rc) {
    const { ctx, palette: p, assets } = rc;
    drawBackground(rc, 1);
    const r = regions(rc);
    // group is ~1.04 * L wide and ~0.74 * L tall
    const L = Math.min(r.art.w / 1.06, r.art.h / 0.74);
    const lh = laptopHeight(L);
    const ph = L * 0.6;
    const gx = r.art.x + (r.art.w - L * 1.04) / 2;
    const gy = r.art.y + (r.art.h - (lh + ph * 0.1)) / 2;
    drawGlow(ctx, gx + L / 2, gy + lh / 2, L * 0.8, p.accent2, 0.3);
    drawLaptop(rc, gx, gy, L, assets.shots[0]);
    const ps = phoneShot(rc, 0);
    drawPhone(rc, gx + L * 0.74, gy + lh - ph * 0.9, ph, ps.img, { mobile: ps.mobile });
    drawTextRegion(rc, r);
  },
};

const stack: StaticLayout = {
  id: 'stack', name: 'stack',
  draw(rc) {
    const { ctx, palette: p, assets } = rc;
    drawBackground(rc, 2);
    const r = regions(rc);
    const w = Math.min(r.art.w * 0.74, r.art.h * ba(rc) * 0.78);
    const h = w / ba(rc);
    const cx = r.art.x + r.art.w / 2;
    const cy = r.art.y + r.art.h / 2;
    drawGlow(ctx, cx, cy, Math.max(r.art.w, r.art.h) * 0.6, p.accent, 0.3);
    const n = assets.shots.length;
    const spread = Math.min(r.art.w * 0.14, h * 0.4);
    const items = [
      { dx: -spread, dy: -h * 0.16, rot: -0.1, i: 1, sc: 0.9, sroll: 0.5 },
      { dx: spread, dy: h * 0.16, rot: 0.1, i: 2, sc: 0.9, sroll: 0.9 },
      { dx: 0, dy: 0, rot: 0, i: 0, sc: 1, sroll: 0 },
    ];
    for (const it of items) {
      const img = assets.shots[it.i % n];
      const scroll = n === 1 ? it.sroll : 0;
      withTransform(ctx, cx + it.dx, cy + it.dy, { rotate: it.rot, scale: it.sc }, () =>
        drawBrowser(rc, cx + it.dx - w / 2, cy + it.dy - h / 2, w, h, img, { scroll }),
      );
    }
    drawTextRegion(rc, r);
  },
};

const tilt: StaticLayout = {
  id: 'tilt', name: 'tilt',
  draw(rc) {
    const { ctx, W, H, palette: p, assets } = rc;
    drawBackground(rc, 3);
    const r = regions(rc);
    const w = Math.max(r.art.w * 1.05, Math.min(W * 0.95, r.art.h * ba(rc)));
    const h = w / ba(rc);
    const cx = r.art.x + r.art.w / 2 + (r.land ? W * 0.04 : 0);
    const cy = r.art.y + r.art.h / 2 + (r.land ? 0 : H * 0.03);
    drawGlow(ctx, cx, cy, w * 0.7, p.accent2, 0.35);
    const n = assets.shots.length;
    const tf = { rotate: -0.2, skewX: 0.12, skewY: 0 };
    withTransform(ctx, cx, cy, { ...tf, alpha: 0.55 }, () =>
      drawBrowser(rc, cx - w / 2 + w * 0.09, cy - h / 2 - h * 0.1, w, h, assets.shots[1 % n], { scroll: n === 1 ? 0.55 : 0 }),
    );
    withTransform(ctx, cx, cy, tf, () => drawBrowser(rc, cx - w / 2, cy - h / 2 + h * 0.06, w, h, assets.shots[0]));
    drawTextRegion(rc, r);
  },
};

const phones: StaticLayout = {
  id: 'phones', name: 'phones',
  draw(rc) {
    const { ctx, palette: p } = rc;
    drawBackground(rc, 4);
    const r = regions(rc);
    // three phones: total width ≈ phoneW * (1 + 2 * 0.86 * 1.08 ...) ; fit to region
    const centerH = Math.min(r.art.h * 0.96, (r.art.w / 2.55) / 0.485);
    const cw = phoneWidth(centerH);
    const sideH = centerH * 0.84;
    const cx = r.art.x + r.art.w / 2;
    const cy = r.art.y + r.art.h / 2;
    drawGlow(ctx, cx, cy, centerH * 0.8, p.accent, 0.35);
    const gap = cw * 1.04;
    const draw = (i: number, x: number, y: number, h: number, scroll: number) => {
      const ps = phoneShot(rc, i);
      drawPhone(rc, x, y, h, ps.img, { mobile: ps.mobile, scroll });
    };
    draw(1, cx - gap - phoneWidth(sideH) / 2, cy - sideH / 2 + centerH * 0.06, sideH, 0.45);
    draw(2, cx + gap - phoneWidth(sideH) / 2, cy - sideH / 2 + centerH * 0.06, sideH, 0.8);
    draw(0, cx - cw / 2, cy - centerH / 2 - centerH * 0.02, centerH, 0);
    drawTextRegion(rc, r);
  },
};

const bleed: StaticLayout = {
  id: 'bleed', name: 'bleed',
  draw(rc) {
    const { ctx, W, H, u, palette: p, assets } = rc;
    drawBackground(rc, 5);
    const r = regions(rc);
    const land = r.land;
    const w = land ? W * 0.74 : W * 1.02;
    const h = w / ba(rc);
    const x = land ? W * 0.38 : W * 0.14;
    const y = land ? H * 0.2 : H * 0.42;
    drawGlow(ctx, x + w * 0.4, y + h * 0.4, w * 0.7, p.accent, 0.4);
    withTransform(ctx, x + w / 2, y + h / 2, { rotate: -0.045 }, () => drawBrowser(rc, x, y, w, h, assets.shots[0]));
    // text overlaps the artwork, so always left-aligned at the top
    const left: typeof r = { ...r, align: 'left', text: { x: r.pad * 1.2, y: r.pad * 1.1, w: land ? W * 0.34 : W - r.pad * 2.4, h: land ? H - r.pad * 2 : H * 0.34 }, land };
    drawTextRegion(rc, left);
    void u;
  },
};

const card: StaticLayout = {
  id: 'card', name: 'card',
  draw(rc) {
    const { ctx, u, palette: p, theme, assets } = rc;
    drawBackground(rc, 6);
    const r = regions(rc);
    const shot = assets.shots[0];
    const sa = shot.width / shot.height;
    const aspect = sa >= 1.15 ? Math.min(sa, 2.2) : r.land ? 1.35 : 1.15;
    const s = fit(aspect, 1, r.art.w * 0.94, r.art.h * 0.94);
    const w = aspect * s;
    const h = s;
    const x = r.art.x + (r.art.w - w) / 2;
    const y = r.art.y + (r.art.h - h) / 2;
    drawGlow(ctx, x + w / 2, y + h / 2, Math.max(w, h) * 0.75, p.accent2, 0.3);
    // frosted frame
    const pad = 18 * u;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.4)';
    ctx.shadowBlur = 70 * u;
    ctx.shadowOffsetY = 30 * u;
    ctx.fillStyle = theme.dark ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.7)';
    rr(ctx, x - pad, y - pad, w + pad * 2, h + pad * 2, 40 * u);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = theme.dark ? 'rgba(255,255,255,0.25)' : 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2 * u;
    ctx.stroke();
    rr(ctx, x, y, w, h, 24 * u);
    ctx.clip();
    drawScreen(ctx, shot, x, y, w, h);
    ctx.restore();
    drawTextRegion(rc, r);
  },
};

export const STATIC_LAYOUTS: StaticLayout[] = [hero, laptopPhone, stack, tilt, phones, bleed, card];

export function renderStatic(layout: StaticLayout, rc: RenderCtx) {
  rc.ctx.save();
  layout.draw(rc);
  rc.ctx.restore();
}
