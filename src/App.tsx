import { useCallback, useEffect, useMemo, useState } from 'react';
import { loadImageFile } from './core/assets';
import { loadBlobs, saveBlobs } from './core/store';
import { ensureFonts, type Scene } from './core/render';
import { sampleDesktop, sampleMobile } from './core/sample';
import type { Img } from './core/types';
import { DICTS, I18nCtx, detectLang, type Key, type Lang } from './i18n';
import { DEFAULTS, useSettings, type Settings } from './state';
import { ImageList, SizePanel, TextPanel, ThemePanel, type Slot } from './ui/Controls';
import { StaticGallery } from './ui/StaticGallery';
import { VideoControls, VideoStudio } from './ui/VideoStudio';

type Tab = 'mockup' | 'video';

export default function App() {
  const [lang, setLang] = useState<Lang>(detectLang);
  const [tab, setTab] = useState<Tab>('mockup');
  const [settings, setSettings] = useSettings();
  const [fontsReady, setFontsReady] = useState(false);
  const [shots, setShots] = useState<Slot[]>([]);
  const [mobile, setMobile] = useState<Img[]>([]);
  const [logo, setLogo] = useState<Img | null>(null);

  const t = useCallback((k: Key) => DICTS[lang][k] ?? DICTS.en[k], [lang]);
  const i18n = useMemo(() => ({ lang, t }), [lang, t]);
  const patch = (p: Partial<Settings>) => setSettings((s) => ({ ...s, ...p }));

  useEffect(() => { localStorage.setItem('mockup-studio:lang', lang); document.documentElement.lang = lang; }, [lang]);

  // Fonts first (canvas can't lazy-load them), then sample screenshots.
  const [restored, setRestored] = useState(false);
  useEffect(() => {
    void (async () => {
      await ensureFonts();
      // Restore the previous session's uploads (kept in IndexedDB, never leaves the device).
      const decode = (bs: Blob[]) => Promise.all(bs.map((b) => loadImageFile(b).catch(() => null))).then((l) => l.filter((x): x is Img => !!x));
      const [s, m, l] = await Promise.all([loadBlobs('shots'), loadBlobs('mobile'), loadBlobs('logo')]);
      const [ds, dm, dl] = await Promise.all([decode(s), decode(m), decode(l)]);
      setShots(ds.length ? ds.map((img) => ({ img, sample: false })) : samples());
      setMobile(dm);
      setLogo(dl[0] ?? null);
      setRestored(true);
      setFontsReady(true);
    })();
  }, []);

  // Persist uploads (debounced); skipped until restore finished so we never overwrite with empty state.
  useEffect(() => {
    if (!restored) return;
    const id = setTimeout(() => {
      const toBlobs = (imgs: Img[]) => Promise.all(imgs.map((c) => new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej()), 'image/png'))));
      void toBlobs(shots.filter((s) => !s.sample).map((s) => s.img)).then((b) => saveBlobs('shots', b)).catch(() => undefined);
      void toBlobs(mobile).then((b) => saveBlobs('mobile', b)).catch(() => undefined);
      void toBlobs(logo ? [logo] : []).then((b) => saveBlobs('logo', b)).catch(() => undefined);
    }, 600);
    return () => clearTimeout(id);
  }, [restored, shots, mobile, logo]);

  const addShots = useCallback((imgs: Img[]) => {
    setShots((prev) => [...prev.filter((s) => !s.sample), ...imgs.map((img) => ({ img, sample: false }))].slice(0, 3));
  }, []);
  const removeShot = (i: number) =>
    setShots((prev) => {
      const next = prev.filter((_, j) => j !== i);
      return next.some((s) => !s.sample) ? next : samples();
    });

  // Paste screenshots straight from the clipboard.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const files = Array.from(e.clipboardData?.files ?? []).filter((f) => f.type.startsWith('image/'));
      if (!files.length) return;
      void Promise.all(files.map((f) => loadImageFile(f))).then(addShots);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [addShots]);

  const hasReal = shots.some((s) => !s.sample);
  const assets = useMemo(
    () => ({
      shots: shots.map((s) => s.img),
      mobile: mobile.length ? mobile : hasReal ? [] : mobileSamples(),
      logo,
    }),
    [shots, mobile, logo, hasReal],
  );
  const scene: Scene = useMemo(
    () => ({ content: settings.content, themeId: settings.themeId, overrides: settings.overrides, assets, seed: settings.seed, zoomPoints: settings.zoomPoints }),
    [settings.content, settings.themeId, settings.overrides, settings.seed, settings.zoomPoints, assets],
  );
  const ready = fontsReady && assets.shots.length > 0;

  return (
    <I18nCtx.Provider value={i18n}>
      <div className="app">
        <header className="top">
          <div className="brandmark">
            <span className="logo">◧</span>
            <div>
              <h1>{t('app.name')}</h1>
              <p>{t('app.tagline')}</p>
            </div>
          </div>
          <div className="top-actions">
            <div className="seg" role="tablist">
              {(['mockup', 'video'] as Tab[]).map((k) => (
                <button key={k} role="tab" aria-selected={tab === k} data-testid={`tab-${k}`} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
                  {t(`tab.${k}` as Key)}
                </button>
              ))}
            </div>
            <div className="seg" aria-label="language">
              {(['en', 'id'] as Lang[]).map((l) => (
                <button key={l} data-testid={`lang-${l}`} className={lang === l ? 'on' : ''} onClick={() => setLang(l)}>{l.toUpperCase()}</button>
              ))}
            </div>
          </div>
        </header>

        <div className="layout">
          <aside className="side">
            <div className="panel">
              <h3>{t('assets.title')}</h3>
              <ImageList label={t('assets.shots')} hint={t('assets.shotsHint')} slots={shots} max={3} testId="shots" onAdd={addShots} onRemove={removeShot} />
              <ImageList
                label={t('assets.mobile')}
                hint={t('assets.mobileHint')}
                slots={mobile.map((img) => ({ img, sample: false }))}
                max={3}
                testId="mobile"
                onAdd={(imgs) => setMobile((m) => [...m, ...imgs].slice(0, 3))}
                onRemove={(i) => setMobile((m) => m.filter((_, j) => j !== i))}
              />
              <ImageList
                label={t('assets.logo')}
                hint={t('assets.logoHint')}
                slots={logo ? [{ img: logo, sample: false }] : []}
                max={1}
                testId="logo"
                accept="image/png,image/svg+xml,image/jpeg,image/webp"
                onAdd={(imgs) => setLogo(imgs[0] ?? null)}
                onRemove={() => setLogo(null)}
              />
            </div>
            {tab === 'video' && <VideoControls settings={settings} onSettings={patch} scene={ready ? scene : undefined} />}
            <TextPanel content={settings.content} onChange={(content) => patch({ content })} />
            <ThemePanel
              themeId={settings.themeId}
              overrides={settings.overrides}
              onTheme={(themeId) => patch({ themeId })}
              onOverrides={(overrides) => patch({ overrides })}
              onShuffle={() => patch({ seed: settings.seed + 1 })}
            />
            {tab === 'mockup' ? (
              <SizePanel size={settings.staticSize} onChange={(staticSize) => patch({ staticSize })} />
            ) : (
              <SizePanel size={settings.videoSize} max={3840} onChange={(videoSize) => patch({ videoSize })} />
            )}
            <button type="button" className="btn ghost reset" onClick={() => patch({ content: DEFAULTS.content })}>↺ Reset text</button>
          </aside>

          <main className="main">
            {!ready ? (
              <p className="hint">{t('common.loading')}</p>
            ) : tab === 'mockup' ? (
              <StaticGallery scene={scene} size={settings.staticSize} fontsReady={fontsReady} settings={settings} onSettings={patch} />
            ) : (
              <VideoStudio scene={scene} settings={settings} onSettings={patch} fontsReady={fontsReady} />
            )}
          </main>
        </div>
        <footer>{t('footer.text')}</footer>
      </div>
    </I18nCtx.Provider>
  );
}

let sampleCache: Slot[] | null = null;
function samples(): Slot[] {
  sampleCache ??= [0, 1, 2].map((v) => ({ img: sampleDesktop(v), sample: true }));
  return sampleCache;
}
let mobileCache: Img[] | null = null;
function mobileSamples(): Img[] {
  mobileCache ??= [0, 1, 2].map((v) => sampleMobile(v));
  return mobileCache;
}
