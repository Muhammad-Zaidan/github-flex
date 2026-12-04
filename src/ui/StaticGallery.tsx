import { zipSync } from 'fflate';
import { useState } from 'react';
import { downloadBlob, slug } from '../core/assets';
import { canvasToBlob, makeRc, previewSize, sizedCanvas, type Scene } from '../core/render';
import { STATIC_LAYOUTS, renderStatic } from '../layouts';
import { useT, type Key } from '../i18n';
import type { Size } from '../state';
import { CanvasView } from './CanvasView';

interface Props {
  scene: Scene;
  size: Size;
  fontsReady: boolean;
}

export function StaticGallery({ scene, size, fontsReady }: Props) {
  const { t } = useT();
  const [busy, setBusy] = useState(false);
  const pv = previewSize(size.w, size.h, 560);
  const sceneKey = [scene.content, scene.themeId, scene.overrides, scene.assets, scene.seed, fontsReady];

  async function renderFull(i: number) {
    const c = sizedCanvas(size.w, size.h);
    renderStatic(STATIC_LAYOUTS[i], makeRc(c, scene));
    return canvasToBlob(c);
  }

  async function downloadOne(i: number) {
    setBusy(true);
    try {
      downloadBlob(await renderFull(i), `${slug(scene.content.brand)}-${STATIC_LAYOUTS[i].id}-${size.w}x${size.h}.png`);
    } finally { setBusy(false); }
  }

  async function downloadAll() {
    setBusy(true);
    try {
      const files: Record<string, Uint8Array> = {};
      for (let i = 0; i < STATIC_LAYOUTS.length; i++) {
        const blob = await renderFull(i);
        files[`${slug(scene.content.brand)}-${STATIC_LAYOUTS[i].id}-${size.w}x${size.h}.png`] = new Uint8Array(await blob.arrayBuffer());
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
        <button type="button" className="btn primary" data-testid="download-all" disabled={busy} onClick={() => void downloadAll()}>
          {busy ? t('static.working') : `⬇ ${t('static.downloadAll')}`}
        </button>
      </div>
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
                ⬇ {t('static.download')}
              </button>
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
