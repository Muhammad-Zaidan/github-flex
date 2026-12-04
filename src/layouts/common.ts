import { layoutText } from '../core/draw';
import type { RenderCtx } from '../core/types';

export interface Box { x: number; y: number; w: number; h: number }
export interface Regions {
  land: boolean;
  align: 'left' | 'center';
  text: Box;
  art: Box;
  pad: number;
}

/**
 * Splits the canvas into a text region and an artwork region.
 * Landscape canvases put text on the left; portrait/square put it on top.
 */
export function regions(rc: RenderCtx): Regions {
  const { W, H, u } = rc;
  const pad = 64 * u;
  const land = W / H > 1.25;
  if (land) {
    const tw = W * 0.36;
    return {
      land, align: 'left', pad,
      text: { x: pad * 1.2, y: pad, w: tw - pad, h: H - pad * 2 },
      art: { x: W * 0.4, y: pad, w: W * 0.6 - pad, h: H - pad * 2 },
    };
  }
  const th = H * (W / H > 0.9 ? 0.3 : 0.27);
  return {
    land, align: 'center', pad,
    text: { x: pad, y: pad * 1.1, w: W - pad * 2, h: th },
    art: { x: pad, y: th + pad * 0.9, w: W - pad * 2, h: H - th - pad * 1.9 },
  };
}

/** Draw the text block into the text region (vertically centred in landscape). */
export function drawTextRegion(rc: RenderCtx, r: Regions, reveal = 1) {
  const lt = layoutTextFit(rc, r);
  const y = r.land ? r.text.y + Math.max(0, (r.text.h - lt.height) / 2) : r.text.y;
  lt.draw(r.text.x, y, reveal);
}

function layoutTextFit(rc: RenderCtx, r: Regions) {
  // Shrink the block until it fits the region height.
  let scale = r.land ? 0.82 : 1;
  let lt = layoutText(rc, r.text.w, r.align, scale);
  for (let i = 0; i < 12 && lt.height > r.text.h; i++) {
    scale *= 0.92;
    lt = layoutText(rc, r.text.w, r.align, scale);
  }
  return lt;
}

export const fit = (aw: number, ah: number, bw: number, bh: number) => Math.min(bw / aw, bh / ah);
