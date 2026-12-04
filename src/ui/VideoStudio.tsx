import { useEffect, useMemo, useRef, useState } from 'react';
import { downloadBlob, slug } from '../core/assets';
import { canvasToBlob } from '../core/render';
import { drawBackground } from '../core/draw';
import { browserAspect, drawBrowser } from '../core/devices';
import { makeRc, previewSize, sizedCanvas, type Scene } from '../core/render';
import { even } from '../core/util';
import { useT, type Key } from '../i18n';
import type { Settings } from '../state';
import { VIDEO_TEMPLATES, renderFrame } from '../video/templates';
import { exportVideo, supportsWebCodecs, type ExportResult } from '../video/export';
import { CanvasView } from './CanvasView';
import { Section } from './Controls';

interface Props {
  scene: Scene;
  settings: Settings;
  onSettings: (patch: Partial<Settings>) => void;
  fontsReady: boolean;
}

export function VideoControls({ settings, onSettings, scene }: Pick<Props, 'settings' | 'onSettings'> & { scene?: Scene }) {
  const { t } = useT();
  return (
    <Section title={t('video.template')}>
      <div className="tpls" role="radiogroup">
        {VIDEO_TEMPLATES.map((tp) => (
          <button
            key={tp.id}
            type="button"
            role="radio"
            aria-checked={tp.id === settings.templateId}
            data-testid={`tpl-${tp.id}`}
            className={`chip ${tp.id === settings.templateId ? 'on' : ''}`}
            onClick={() => onSettings({ templateId: tp.id })}
          >
            {t(`tpl.${tp.name}` as Key)}
          </button>
        ))}
      </div>
      <div className="row2">
        <div className="field">
          <label htmlFor="f-dur">{t('video.duration')}: {settings.duration}{t('video.seconds')}</label>
          <input id="f-dur" type="range" min={5} max={20} step={1} value={settings.duration} onChange={(e) => onSettings({ duration: +e.target.value })} />
        </div>
        <div className="field">
          <label htmlFor="f-fps">{t('video.fps')}</label>
          <select id="f-fps" value={settings.fps} onChange={(e) => onSettings({ fps: +e.target.value })}>
            <option value={24}>24 fps</option>
            <option value={30}>30 fps</option>
            <option value={60}>60 fps</option>
          </select>
        </div>
      </div>
      {settings.templateId === 'zoom' && scene && (
        <ZoomPicker scene={scene} points={settings.zoomPoints} onChange={(zoomPoints) => onSettings({ zoomPoints })} />
      )}
      <div className="field">
        <label htmlFor="f-fmt">{t('video.format')}</label>
        <select id="f-fmt" value={settings.format} onChange={(e) => onSettings({ format: e.target.value as Settings['format'] })}>
          <option value="auto">{t('video.formatAuto')}</option>
          <option value="mp4">MP4 (H.264)</option>
          <option value="webm">WebM (VP9)</option>
        </select>
      </div>
    </Section>
  );
}

export function VideoStudio({ scene, settings, fontsReady }: Props) {
  const { t } = useT();
  const tpl = VIDEO_TEMPLATES.find((x) => x.id === settings.templateId) ?? VIDEO_TEMPLATES[0];
  const { duration, fps } = settings;
  const size = { w: even(settings.videoSize.w), h: even(settings.videoSize.h) };
  const pv = previewSize(size.w, size.h, 560);

  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [progress, setProgress] = useState<number | null>(null);
  const [result, setResult] = useState<{ url: string; res: ExportResult; name: string } | null>(null);
  const [error, setError] = useState('');
  const abort = useRef<AbortController | null>(null);
  const timeRef = useRef(0);

  // playback clock
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      timeRef.current = (timeRef.current + dt) % duration;
      setTime(timeRef.current);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing, duration]);

  // Space toggles playback (unless typing in a field).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.code !== 'Space' || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(el.tagName)) return;
      e.preventDefault();
      setPlaying((p) => !p);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  async function saveFrame() {
    const c = sizedCanvas(size.w, size.h);
    renderFrame(tpl, makeRc(c, scene, timeRef.current, duration));
    downloadBlob(await canvasToBlob(c), `${slug(scene.content.brand)}-${tpl.id}-frame.png`);
  }

  useEffect(() => () => { if (result) URL.revokeObjectURL(result.url); }, [result]);

  const sceneKey = useMemo(
    () => [scene.content, scene.themeId, scene.overrides, scene.assets, scene.seed, fontsReady, tpl.id, duration, time],
    [scene, fontsReady, tpl.id, duration, time],
  );

  async function onExport() {
    setError('');
    setResult(null);
    const ac = new AbortController();
    abort.current = ac;
    setProgress(0);
    try {
      const canvas = sizedCanvas(size.w, size.h);
      const res = await exportVideo({
        canvas,
        duration,
        fps,
        format: settings.format,
        signal: ac.signal,
        onProgress: setProgress,
        drawFrame: (tt) => renderFrame(tpl, makeRc(canvas, scene, tt, duration)),
      });
      const name = `${slug(scene.content.brand)}-${tpl.id}-${size.w}x${size.h}.${res.ext}`;
      setResult({ url: URL.createObjectURL(res.blob), res, name });
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError(String((e as Error).message ?? e));
    } finally {
      setProgress(null);
      abort.current = null;
    }
  }

  const big = size.w * size.h > 2_100_000;
  return (
    <div className="video">
      <div className="toolbar">
        <p className="hint">{t('video.hint')}</p>
      </div>
      <div className="vwrap">
        <div className="frame vframe" style={{ aspectRatio: `${size.w} / ${size.h}`, width: `min(100%, calc(70vh * ${size.w / size.h}))` }}>
          <CanvasView
            w={pv.w}
            h={pv.h}
            deps={sceneKey}
            draw={(c) => renderFrame(tpl, makeRc(c, scene, timeRef.current, duration))}
            className="preview"
          />
        </div>
        <div className="transport">
          <button type="button" className="btn" data-testid="play" onClick={() => setPlaying((p) => !p)}>
            {playing ? `❚❚ ${t('video.pause')}` : `▶ ${t('video.play')}`}
          </button>
          <input
            type="range"
            aria-label="timeline"
            data-testid="scrub"
            min={0}
            max={duration}
            step={0.01}
            value={time}
            onChange={(e) => { setPlaying(false); timeRef.current = +e.target.value; setTime(+e.target.value); }}
          />
          <span className="time">{time.toFixed(1)} / {duration}s</span>
        </div>
        <div className="exportbar">
          {progress === null ? (
            <button type="button" className="btn primary" data-testid="export" onClick={() => void onExport()}>
              🎬 {t('video.export')} · {size.w}×{size.h}
            </button>
          ) : (
            <>
              <div className="progress" role="progressbar" aria-valuenow={Math.round(progress * 100)}>
                <div style={{ width: `${progress * 100}%` }} />
              </div>
              <span className="time">{t('video.exporting')} {Math.round(progress * 100)}%</span>
              <button type="button" className="btn ghost" onClick={() => abort.current?.abort()}>{t('video.cancel')}</button>
            </>
          )}
        </div>
        <button type="button" className="btn ghost small saveframe" data-testid="save-frame" onClick={() => void saveFrame()}>
          🖼 {t('video.saveFrame')}
        </button>
        {big && <small>{t('video.large')}</small>}
        {!supportsWebCodecs() && <small className="err">{t('video.fallback')}</small>}
        {error && <small className="err" data-testid="export-error">{t('video.error')}: {error}</small>}
        {result && (
          <div className="result" data-testid="export-result">
            <p>✅ {t('video.done')} <em>({result.res.ext.toUpperCase()}, {(result.res.blob.size / 1e6).toFixed(1)} MB)</em></p>
            <video src={result.url} controls loop playsInline data-testid="result-video" />
            <button type="button" className="btn primary" data-testid="video-download" onClick={() => downloadBlob(result.res.blob, result.name)}>
              ⬇ {t('video.download')} {result.name}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

const PICK_W = 320;
const PAD = 14;

/** Click on the window preview to move the nearest of the two zoom focus points. */
function ZoomPicker({ scene, points, onChange }: { scene: Scene; points: Settings['zoomPoints']; onChange: (p: Settings['zoomPoints']) => void }) {
  const { t } = useT();
  const ar = browserAspect(scene.assets.shots[0]);
  const winW = PICK_W - PAD * 2;
  const winH = winW / ar;
  const H = Math.round(winH + PAD * 2);

  function click(e: React.MouseEvent<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * PICK_W;
    const py = ((e.clientY - r.top) / r.height) * H;
    const x = Math.min(1, Math.max(0, (px - PAD) / winW));
    const y = Math.min(1, Math.max(0, (py - PAD) / winH));
    const d = points.map((p) => Math.hypot(p.x - x, p.y - y));
    const i = d[0] <= d[1] ? 0 : 1;
    onChange(points.map((p, j) => (j === i ? { x, y } : p)));
  }

  return (
    <div className="field">
      <label>{t('video.zoomPoints')}</label>
      <CanvasView
        w={PICK_W}
        h={H}
        deps={[scene.assets, scene.themeId, scene.overrides, points]}
        className="zoompick"
        onClick={click}
        draw={(c) => {
          const rc = makeRc(c, scene);
          drawBackground(rc, 0);
          drawBrowser(rc, PAD, PAD, winW, winH, scene.assets.shots[0]);
          const { ctx } = rc;
          points.forEach((p, i) => {
            const cx = PAD + p.x * winW;
            const cy = PAD + p.y * winH;
            ctx.beginPath();
            ctx.arc(cx, cy, 12, 0, Math.PI * 2);
            ctx.fillStyle = rc.palette.accent;
            ctx.fill();
            ctx.lineWidth = 3;
            ctx.strokeStyle = '#fff';
            ctx.stroke();
            ctx.fillStyle = '#fff';
            ctx.font = '700 13px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(String(i + 1), cx, cy + 1);
          });
        }}
      />
    </div>
  );
}
