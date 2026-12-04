import type { Palette, Theme } from './types';

const SANS = `"Inter Variable", Inter, system-ui, -apple-system, "Segoe UI", sans-serif`;
const DISPLAY = `"Space Grotesk Variable", "Inter Variable", system-ui, sans-serif`;
const MONO = `"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace`;

/** Add a theme by appending an entry here — the UI picks it up automatically. */
export const THEMES: Theme[] = [
  {
    id: 'aurora', name: 'Aurora', dark: true, bgStyle: 'mesh', font: DISPLAY, mono: MONO,
    palette: { bg1: '#0b0b18', bg2: '#16102e', bg3: '#0e3a4a', accent: '#8b5cf6', accent2: '#22d3ee', text: '#ffffff', muted: '#b4b4cc' },
  },
  {
    id: 'sunset', name: 'Sunset', dark: true, bgStyle: 'mesh', font: DISPLAY, mono: MONO,
    palette: { bg1: '#1a0b14', bg2: '#2b1020', bg3: '#5a1d12', accent: '#fb7185', accent2: '#fbbf24', text: '#fff7ed', muted: '#e5c3b8' },
  },
  {
    id: 'mint', name: 'Mint', dark: false, bgStyle: 'mesh', font: SANS, mono: MONO,
    palette: { bg1: '#ecfdf5', bg2: '#d1fae5', bg3: '#a7f3d0', accent: '#059669', accent2: '#0ea5e9', text: '#052e22', muted: '#3f6b5c' },
  },
  {
    id: 'mono', name: 'Mono', dark: true, bgStyle: 'grid', font: SANS, mono: MONO,
    palette: { bg1: '#09090b', bg2: '#18181b', bg3: '#27272a', accent: '#fafafa', accent2: '#a1a1aa', text: '#fafafa', muted: '#a1a1aa' },
  },
  {
    id: 'paper', name: 'Paper', dark: false, bgStyle: 'dots', font: DISPLAY, mono: MONO,
    palette: { bg1: '#faf7f2', bg2: '#f1ebe0', bg3: '#fde68a', accent: '#ea580c', accent2: '#db2777', text: '#1c1917', muted: '#78716c' },
  },
  {
    id: 'ocean', name: 'Ocean', dark: true, bgStyle: 'grid', font: DISPLAY, mono: MONO,
    palette: { bg1: '#04111f', bg2: '#082a4d', bg3: '#0b5394', accent: '#38bdf8', accent2: '#818cf8', text: '#f0f9ff', muted: '#9bbbd6' },
  },
];

export const themeById = (id: string) => THEMES.find((t) => t.id === id) ?? THEMES[0];

export type PaletteOverrides = Partial<Pick<Palette, 'bg1' | 'bg2' | 'accent' | 'accent2' | 'text'>>;

/** Theme palette with the user's colour overrides applied; `muted` follows `text`. */
export function resolvePalette(theme: Theme, o: PaletteOverrides): Palette {
  const p = { ...theme.palette, ...o };
  if (o.text) p.muted = `${o.text}b3`.length === 9 ? `${o.text}b3` : o.text;
  return p;
}

export const FONT_FAMILIES = ['Inter Variable', 'Space Grotesk Variable', 'JetBrains Mono'];
