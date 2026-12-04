/** All assets are normalised to canvases so every renderer can treat them the same. */
export type Img = HTMLCanvasElement;

export interface Palette {
  bg1: string;
  bg2: string;
  bg3: string;
  accent: string;
  accent2: string;
  text: string;
  muted: string;
}

export type BgStyle = 'mesh' | 'grid' | 'dots' | 'plain';

export interface Theme {
  id: string;
  name: string;
  dark: boolean;
  bgStyle: BgStyle;
  /** CSS font stack for headings / body / mono (URL bar). */
  font: string;
  mono: string;
  palette: Palette;
}

export interface Content {
  title: string;
  subtitle: string;
  cta: string;
  url: string;
  brand: string;
}

export interface ZoomPoint { x: number; y: number }

export interface Assets {
  /** Desktop screenshots (1–3). Layouts cycle through them. */
  shots: Img[];
  /** Optional dedicated mobile screenshots. Falls back to cropping desktop shots. */
  mobile: Img[];
  logo: Img | null;
}

export interface RenderCtx {
  ctx: CanvasRenderingContext2D;
  W: number;
  H: number;
  /** Scale unit: 1 at ~1080×1080 so sizes stay proportional at any canvas size. */
  u: number;
  content: Content;
  theme: Theme;
  palette: Palette;
  assets: Assets;
  seed: number;
  /** Zoom template focus points, normalised to the browser window (0..1). */
  zoomPoints: ZoomPoint[];
  /** Video only: current time and total duration in seconds. */
  t: number;
  dur: number;
}

export interface StaticLayout {
  id: string;
  /** i18n key suffix, see src/i18n. */
  name: string;
  draw(rc: RenderCtx): void;
}

export interface VideoTemplate {
  id: string;
  name: string;
  draw(rc: RenderCtx): void;
}
