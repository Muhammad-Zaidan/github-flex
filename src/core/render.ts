import { FONT_FAMILIES, resolvePalette, themeById, type PaletteOverrides } from './themes';
import type { Assets, Content, RenderCtx, ZoomPoint } from './types';

export interface Scene {
  content: Content;
  themeId: string;
  overrides: PaletteOverrides;
  assets: Assets;
  seed: number;
  zoomPoints: ZoomPoint[];
}

export function makeRc(canvas: HTMLCanvasElement, scene: Scene, t = 0, dur = 8): RenderCtx {
  const ctx = canvas.getContext('2d', { alpha: false })!;
  const theme = themeById(scene.themeId);
  const W = canvas.width;
  const H = canvas.height;
  return {
    ctx, W, H,
    u: Math.sqrt(W * H) / 1080,
    content: scene.content,
    theme,
    palette: resolvePalette(theme, scene.overrides),
    assets: scene.assets,
    seed: scene.seed,
    zoomPoints: scene.zoomPoints,
    t, dur,
  };
}

let fontsReady: Promise<void> | null = null;
/** Canvas can't lazy-load webfonts: make sure every face we draw with is loaded first. */
export function ensureFonts(): Promise<void> {
  if (!fontsReady) {
    const loads = FONT_FAMILIES.flatMap((f) => [400, 600, 700, 800].map((w) => document.fonts.load(`${w} 24px "${f}"`)));
    fontsReady = Promise.all(loads).then(() => undefined).catch(() => undefined);
  }
  return fontsReady;
}

export function sizedCanvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = Math.round(w);
  c.height = Math.round(h);
  return c;
}

/** Same aspect, longest side capped at `max` — used for fast previews. */
export function previewSize(w: number, h: number, max: number) {
  const s = Math.min(1, max / Math.max(w, h));
  return { w: Math.max(2, Math.round(w * s)), h: Math.max(2, Math.round(h * s)) };
}

export const canvasToBlob = (c: HTMLCanvasElement, type = 'image/png', q?: number) =>
  new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('toBlob failed'))), type, q));
