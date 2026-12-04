import { useEffect, useState } from 'react';
import type { Content, ZoomPoint } from './core/types';
import type { PaletteOverrides } from './core/themes';

export interface Size { w: number; h: number }

export const SIZE_PRESETS: { id: string; w: number; h: number }[] = [
  { id: 'square', w: 1080, h: 1080 },
  { id: 'portrait', w: 1080, h: 1350 },
  { id: 'story', w: 1080, h: 1920 },
  { id: 'landscape', w: 1920, h: 1080 },
  { id: 'og', w: 1200, h: 630 },
  { id: 'banner', w: 1500, h: 500 },
];

export const MIN_SIZE = 200;
export const MAX_SIZE = 4096;

export interface Settings {
  content: Content;
  themeId: string;
  overrides: PaletteOverrides;
  seed: number;
  staticSize: Size;
  videoSize: Size;
  duration: number;
  fps: number;
  templateId: string;
  format: 'auto' | 'mp4' | 'webm';
  zoomPoints: ZoomPoint[];
  imageFormat: 'png' | 'jpg' | 'webp';
  scale: 1 | 2;
}

export const DEFAULTS: Settings = {
  content: {
    title: 'Your product, beautifully showcased',
    subtitle: 'Turn plain screenshots into polished visuals in seconds.',
    cta: 'Try it free',
    url: 'https://yourproject.dev',
    brand: 'Lumen',
  },
  themeId: 'aurora',
  overrides: {},
  seed: 1,
  staticSize: { w: 1080, h: 1350 },
  videoSize: { w: 1080, h: 1080 },
  duration: 8,
  fps: 30,
  templateId: 'scroll',
  format: 'auto',
  zoomPoints: [{ x: 0.3, y: 0.3 }, { x: 0.7, y: 0.6 }],
  imageFormat: 'png',
  scale: 1,
};

/** Browsers refuse canvases much beyond this; clamp so exports never silently fail. */
export const MAX_EXPORT_SIDE = 8192;

const KEY = 'mockup-studio:settings:v1';

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...DEFAULTS, ...JSON.parse(raw), content: { ...DEFAULTS.content, ...JSON.parse(raw).content } };
  } catch { /* ignore corrupt storage */ }
  return DEFAULTS;
}

export function useSettings() {
  const [s, setS] = useState<Settings>(loadSettings);
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage may be unavailable */ }
  }, [s]);
  return [s, setS] as const;
}

export const clampSize = (n: number, max = MAX_SIZE) => Math.min(max, Math.max(MIN_SIZE, Math.round(n) || MIN_SIZE));
