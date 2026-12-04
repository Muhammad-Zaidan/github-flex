import { zipSync } from 'fflate';
import { useState } from 'react';
import { downloadBlob, slug } from '../core/assets';
import { canvasToBlob, makeRc, previewSize, sizedCanvas, type Scene } from '../core/render';
import { STATIC_LAYOUTS, renderStatic } from '../layouts';
import { useT, type Key } from '../i18n';
import { MAX_EXPORT_SIDE, type Settings, type Size } from '../state';
import { CanvasView } from './CanvasView';

interface Props {
  scene: Scene;
  size: Size;
  fontsReady: boolean;
  settings: Settings;
  onSettings: (p: Partial<Settings>) => void;
}

const MIME = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' } as const;

export function StaticGallery({ scene, size, fontsReady, settings, onSettings }: Props) {
  const { t } = useT();
  const [busy, setBusy] = useState(false);
  const pv = previewSize(size.w, size.h, 560);
  const sceneKey = [scene.content, scene.themeId, scene.overrides, scene.assets, scene.seed, fontsReady];

  const fmt = settings.imageFormat;
  const k = Math.min(settings.scale, MAX_EXPORT_SIDE / Math.max(size.w, size.h));
  const outW = Math.round(size.w * k);
  const outH = Math.round(size.h * k);
  const extOf = (b: Blob) => (b.type === 'image/jpeg' ? 'jpg' : b.type === 'image/webp' ? 'webp' : 'png');
  const fileName = (id: string, b: Blob) => `${slug(scene.content.brand)}-${id}-${outW}x${outH}.${extOf(b)}`;
  const [copied, setCopied] = useState<string>('');

  async function renderFull(i: number, type: string = MIME[fmt]) {
    const c = sizedCanvas(outW, outH);
    renderStatic(STATIC_LAYOUTS[i], makeRc(c, scene));
    return canvasToBlob(c, type, 0.93);
  }

  async function copyOne(i: number) {
    try {
      const blob = await renderFull(i, 'image/png'); // clipboard only reliably accepts PNG
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      setCopied(t('static.copied'));
    } catch {
      setCopied(t('static.copyFail'));
    }
    setTimeout(() => setCopied(''), 2000);
  }

  async function downloadOne(i: number) {
    setBusy(true);
    try {
      const blob = await renderFull(i);
      downloadBlob(blob, fileName(STATIC_LAYOUTS[i].id, blob));
    } finally { setBusy(false); }
  }

  async function downloadAll() {
    setBusy(true);
    try {
      const files: Record<string, Uint8Array> = {};
      for (let i = 0; i < STATIC_LAYOUTS.length; i++) {
        const blob = await renderFull(i);
        files[fileName(STATIC_LAYOUTS[i].id, blob)] = new Uint8Array(await blob.arrayBuffer());
        await new Promise((r) => setTimeout(r, 0));
      }
      const zip = zipSync(files, { level: 0 });
      downloadBlob(new Blob([zip], { type: 'application/zip' }), `${slug(scene.content.brand)}-mockups.zip`);
    } finally { setBusy(false); }
  }

  return (
    <div>
      <div className="toolbar">
        <p className="hint">{t('static.hint')}</p>
        <div className="exportopts">
          <label>{t('static.format')}
            <select aria-label={t('static.format')} data-testid="img-format" value={fmt} onChange={(e) => onSettings({ imageFormat: e.target.value as Settings['imageFormat'] })}>
              <option value="png">PNG</option>
              <option value="jpg">JPG</option>
              <option value="webp">WebP</option>
            </select>
          </label>
          <label>{t('static.scale')}
            <select aria-label={t('static.scale')} data-testid="img-scale" value={settings.scale} onChange={(e) => onSettings({ scale: +e.target.value as 1 | 2 })}>
              <option value={1}>1× ({size.w}×{size.h})</option>
              <option value={2}>2×</option>
            </select>
          </label>
        </div>
        <button type="button" className="btn primary" data-testid="download-all" disabled={busy} onClick={() => void downloadAll()}>
          {busy ? t('static.working') : `⬇ ${t('static.downloadAll')}`}
        </button>
      </div>
      {copied && <p className="toast" role="status">{copied}</p>}
      <div className="gallery" data-testid="gallery">
        {STATIC_LAYOUTS.map((layout, i) => (
          <figure className="card" key={layout.id} data-testid={`card-${layout.id}`}>
            <div className="frame" style={{ aspectRatio: `${size.w} / ${size.h}` }}>
              <CanvasView
                w={pv.w}
                h={pv.h}
                deps={sceneKey}
                canvasRef={() => undefined}
                draw={(c) => renderStatic(layout, makeRc(c, scene))}
                className="preview"
              />
            </div>
            <figcaption>
              <span>{t(`layout.${layout.name}` as Key)}</span>
              <button type="button" className="btn small" data-testid={`dl-${layout.id}`} disabled={busy} onClick={() => void downloadOne(i)}>
                ⬇ {fmt.toUpperCase()}
              </button>
              <button type="button" className="btn small" data-testid={`copy-${layout.id}`} disabled={busy} title={t('static.copy')} onClick={() => void copyOne(i)}>
                ⧉
              </button>
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
