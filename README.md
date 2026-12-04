# Mockup Studio

Turn plain website screenshots into polished **mockup images** and **showcase videos** — for articles, portfolios and social media. Free, open source (MIT), and everything runs **in your browser**: your screenshots are never uploaded, and no AI is involved.

## Features

**Mockups (static)**
- Upload 1–3 screenshots (drop, click, or paste with Ctrl+V); optional mobile screenshots and logo
- One theme → **7 different styles** at once: hero browser, laptop + phone, stacked windows, perspective tilt, phone trio, spotlight bleed, frosted card
- 6 themes (Aurora, Sunset, Mint, Mono, Paper, Ocean) + custom accent / background / text colors, shuffle the background
- **Any output size** — presets (1:1, 4:5, 9:16, 16:9, link preview, banner) or custom width × height; layouts adapt to portrait, square and landscape
- Download a single image (PNG, JPG or WebP; 1× or 2× for retina) or all styles as a ZIP; copy any style to the clipboard

**Video (5 templates, not AI)**
- Scroll showcase · Zoom & pan · Device parade · Kinetic type · Floating cards
- Edit headline, subtitle, button text, URL, brand name, logo, screenshots and colors
- Animated intro, main scene and a logo/CTA outro; 5–20 s, 24/30/60 fps, any size up to 3840 px
- Zoom template: click the window preview to choose the two focus points; save any frame as a PNG (handy for thumbnails); Space plays/pauses
- Rendered frame by frame (deterministic) with WebCodecs → **MP4 (H.264)** or WebM; falls back to real-time recording on browsers without WebCodecs

UI languages: English and Bahasa Indonesia.

## Develop

```bash
npm install
npm run dev        # http://localhost:5173
npm run typecheck
npm test           # unit tests (vitest)
npm run build      # outputs to dist/
npm run test:e2e   # end-to-end (needs a build, Chromium and ffprobe)
```

Stack: React 18 + Vite + TypeScript. Rendering is plain Canvas 2D; video uses `mp4-muxer` / `webm-muxer`.

## How it works

```
src/core/      canvas helpers, devices (browser / laptop / phone), themes, text layout, sample screenshots
src/layouts/   static mockup styles   (StaticLayout: draw(rc))
src/video/     video templates        (VideoTemplate: draw(rc) at time rc.t) + exporter
src/ui/        React UI,  src/i18n/  translations
```

A style or template is a pure function that draws onto a canvas for a given size (and time, for video). The same function paints the live preview and the final export, so what you see is what you get.

### Add a theme
Append an entry to `THEMES` in `src/core/themes.ts` (palette, fonts, background style). It appears in the UI automatically.

### Add a static style
Create a `StaticLayout` in `src/layouts/index.ts`, add it to `STATIC_LAYOUTS`, and add a `layout.<name>` string to both languages in `src/i18n/index.tsx`.

### Add a video template
Create a `VideoTemplate` in `src/video/templates.ts` (use `ease`, `prog`, `drawOutro` helpers), add it to `VIDEO_TEMPLATES`, and add a `tpl.<name>` string to both languages. Keep it a pure function of `rc.t` so exports are deterministic.

## Deploy

Pushing to `main` deploys to GitHub Pages via `.github/workflows/deploy.yml`
(one-time: **Settings → Pages → Source: GitHub Actions**). The build uses relative asset paths, so it also works on Vercel/Netlify or any static host.

## License

[MIT](LICENSE)
