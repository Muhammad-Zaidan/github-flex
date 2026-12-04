import { useRef, useState, type DragEvent, type ReactNode } from 'react';
import { loadImageFile } from '../core/assets';
import { THEMES, resolvePalette, themeById } from '../core/themes';
import type { Content, Img } from '../core/types';
import { useT, type Key } from '../i18n';
import { MAX_SIZE, MIN_SIZE, SIZE_PRESETS, clampSize, type Size } from '../state';

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="panel">
      <h3>{title}</h3>
      {children}
    </section>
  );
}

/* ───────────── image slots ───────────── */

export interface Slot { img: Img; sample: boolean }

const thumbCache = new WeakMap<Img, string>();
function thumbUrl(img: Img) {
  const hit = thumbCache.get(img);
  if (hit) return hit;
  const c = document.createElement('canvas');
  const s = 120 / Math.max(img.width, img.height);
  c.width = Math.max(1, Math.round(img.width * s));
  c.height = Math.max(1, Math.round(img.height * s));
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  const url = c.toDataURL('image/png');
  thumbCache.set(img, url);
  return url;
}

interface ImageListProps {
  label: string;
  hint: string;
  slots: Slot[];
  max: number;
  onAdd: (imgs: Img[]) => void;
  onRemove: (index: number) => void;
  testId: string;
  accept?: string;
}

export function ImageList({ label, hint, slots, max, onAdd, onRemove, testId, accept = 'image/*' }: ImageListProps) {
  const { t } = useT();
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [err, setErr] = useState('');

  async function handle(files: FileList | File[] | null) {
    if (!files) return;
    setErr('');
    const list = Array.from(files).filter((f) => f.type.startsWith('image/')).slice(0, max);
    try {
      onAdd(await Promise.all(list.map((f) => loadImageFile(f, f.type.includes('svg') ? 2048 : 4096))));
    } catch (e) {
      setErr(String((e as Error).message ?? e));
    }
  }
  const drop = (e: DragEvent) => { e.preventDefault(); setOver(false); void handle(e.dataTransfer.files); };

  return (
    <div className="field">
      <label>{label}</label>
      <div
        className={`drop ${over ? 'over' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={drop}
      >
        <div className="thumbs">
          {slots.map((s, i) => (
            <div className="thumb" key={i}>
              <img src={thumbUrl(s.img)} alt="" />
              {s.sample && <span className="badge">{t('assets.sample')}</span>}
              <button type="button" className="x" title={t('assets.remove')} aria-label={t('assets.remove')} onClick={() => onRemove(i)}>×</button>
            </div>
          ))}
          {slots.filter((s) => !s.sample).length < max && (
            <button type="button" className="add" data-testid={`${testId}-add`} onClick={() => input.current?.click()}>
              + {t('assets.add')}
            </button>
          )}
        </div>
        <input
          ref={input}
          type="file"
          accept={accept}
          multiple={max > 1}
          hidden
          data-testid={`${testId}-input`}
          onChange={(e) => { void handle(e.target.files); e.target.value = ''; }}
        />
      </div>
      <small>{hint}</small>
      {err && <small className="err">{err}</small>}
    </div>
  );
}

/* ───────────── text ───────────── */

export function TextPanel({ content, onChange }: { content: Content; onChange: (c: Content) => void }) {
  const { t } = useT();
  const set = (k: keyof Content) => (e: { target: { value: string } }) => onChange({ ...content, [k]: e.target.value });
  return (
    <Section title={t('text.title')}>
      <div className="field">
        <label htmlFor="f-title">{t('text.headline')}</label>
        <textarea id="f-title" rows={2} value={content.title} onChange={set('title')} />
      </div>
      <div className="field">
        <label htmlFor="f-sub">{t('text.subtitle')}</label>
        <textarea id="f-sub" rows={2} value={content.subtitle} onChange={set('subtitle')} />
      </div>
      <div className="row2">
        <div className="field">
          <label htmlFor="f-cta">{t('text.cta')}</label>
          <input id="f-cta" value={content.cta} onChange={set('cta')} />
        </div>
        <div className="field">
          <label htmlFor="f-brand">{t('text.brand')}</label>
          <input id="f-brand" value={content.brand} onChange={set('brand')} />
        </div>
      </div>
      <div className="field">
        <label htmlFor="f-url">{t('text.url')}</label>
        <input id="f-url" value={content.url} onChange={set('url')} />
      </div>
    </Section>
  );
}

/* ───────────── theme / colours ───────────── */

import type { PaletteOverrides } from '../core/themes';

const COLOR_KEYS: { k: keyof PaletteOverrides; label: Key }[] = [
  { k: 'accent', label: 'theme.accent' },
  { k: 'accent2', label: 'theme.accent2' },
  { k: 'bg1', label: 'theme.bg1' },
  { k: 'bg2', label: 'theme.bg2' },
  { k: 'text', label: 'theme.text' },
];

export function ThemePanel(props: {
  themeId: string;
  overrides: PaletteOverrides;
  onTheme: (id: string) => void;
  onOverrides: (o: PaletteOverrides) => void;
  onShuffle: () => void;
}) {
  const { t } = useT();
  const theme = themeById(props.themeId);
  const pal = resolvePalette(theme, props.overrides);
  return (
    <Section title={t('theme.title')}>
      <div className="swatches" role="radiogroup" aria-label={t('theme.theme')}>
        {THEMES.map((th) => (
          <button
            key={th.id}
            type="button"
            role="radio"
            aria-checked={th.id === props.themeId}
            data-testid={`theme-${th.id}`}
            className={`swatch ${th.id === props.themeId ? 'on' : ''}`}
            style={{ background: `linear-gradient(135deg, ${th.palette.bg1}, ${th.palette.bg2})` }}
            onClick={() => { props.onTheme(th.id); props.onOverrides({}); }}
          >
            <i style={{ background: `linear-gradient(135deg, ${th.palette.accent}, ${th.palette.accent2})` }} />
            <span style={{ color: th.palette.text }}>{th.name}</span>
          </button>
        ))}
      </div>
      <div className="colors">
        {COLOR_KEYS.map(({ k, label }) => (
          <label key={k} className="color">
            <input
              type="color"
              data-testid={`color-${k}`}
              value={(pal[k] as string).slice(0, 7)}
              onChange={(e) => props.onOverrides({ ...props.overrides, [k]: e.target.value })}
            />
            <span>{t(label)}</span>
          </label>
        ))}
      </div>
      <div className="btnrow">
        <button type="button" className="btn ghost" onClick={() => props.onOverrides({})}>{t('theme.reset')}</button>
        <button type="button" className="btn ghost" data-testid="shuffle" onClick={props.onShuffle}>⟳ {t('theme.shuffle')}</button>
      </div>
    </Section>
  );
}

/* ───────────── size ───────────── */

export function SizePanel({ size, onChange, max = MAX_SIZE }: { size: Size; onChange: (s: Size) => void; max?: number }) {
  const { t } = useT();
  const preset = SIZE_PRESETS.find((p) => p.w === size.w && p.h === size.h)?.id ?? 'custom';
  return (
    <Section title={t('size.title')}>
      <div className="field">
        <label htmlFor="f-preset">{t('size.preset')}</label>
        <select
          id="f-preset"
          value={preset}
          onChange={(e) => {
            const p = SIZE_PRESETS.find((x) => x.id === e.target.value);
            if (p) onChange({ w: Math.min(p.w, max), h: Math.min(p.h, max) });
          }}
        >
          {SIZE_PRESETS.map((p) => (
            <option key={p.id} value={p.id}>{t(`preset.${p.id}` as Key)} — {p.w}×{p.h}</option>
          ))}
          <option value="custom">{t('size.custom')}</option>
        </select>
      </div>
      <div className="row3">
        <div className="field">
          <label htmlFor="f-w">{t('size.width')}</label>
          <input id="f-w" type="number" min={MIN_SIZE} max={max} value={size.w} onChange={(e) => onChange({ ...size, w: clampSize(+e.target.value, max) })} />
        </div>
        <button type="button" className="btn ghost swap" title={t('size.swap')} aria-label={t('size.swap')} onClick={() => onChange({ w: size.h, h: size.w })}>⇄</button>
        <div className="field">
          <label htmlFor="f-h">{t('size.height')}</label>
          <input id="f-h" type="number" min={MIN_SIZE} max={max} value={size.h} onChange={(e) => onChange({ ...size, h: clampSize(+e.target.value, max) })} />
        </div>
      </div>
    </Section>
  );
}
