import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { toBlob } from 'html-to-image';
import SoloCard from './components/SoloCard.jsx';
import BattleCard from './components/BattleCard.jsx';
import { FlexError, getToken, isValidUsername, loadFlex, parseUsername, setToken } from './api.js';
import { computeBattle, computeRank } from './rank.js';
import { detectLang, LANGS, makeT } from './i18n.js';

const FORMATS = [
  { id: 'story', label: 'Story', ratio: '9:16', w: 540, h: 960, out: 1080 },
  { id: 'post', label: 'Post', ratio: '4:5', w: 540, h: 675, out: 1080 },
  { id: 'wide', label: 'Wide', ratio: '16:9', w: 800, h: 450, out: 1600 },
];
const THEMES = ['aurora', 'ember', 'mint', 'mono'];
const SUGGEST_SOLO = ['torvalds', 'gaearon', 'sindresorhus'];
const SUGGEST_BATTLE = [
  ['torvalds', 'gaearon'],
  ['yyx990803', 'Rich-Harris'],
];

function readParams() {
  const p = new URLSearchParams(location.search);
  return {
    u: p.get('u') || '',
    vs: p.get('vs') || '',
    format: FORMATS.some((f) => f.id === p.get('f')) ? p.get('f') : 'story',
    theme: THEMES.includes(p.get('t')) ? p.get('t') : 'aurora',
  };
}

// The stage mounts only after data loads, so track the element itself (callback ref).
function useFitScale(el, width) {
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setScale(Math.min(1, e.contentRect.width / width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [el, width]);
  return scale;
}

async function loadOne(raw) {
  const u = parseUsername(raw);
  if (!isValidUsername(u)) throw new FlexError('invalid', 'invalid', { u: raw.trim() });
  try {
    const data = await loadFlex(u);
    return { data, rank: computeRank(data) };
  } catch (e) {
    if (e instanceof FlexError) e.meta.u = u;
    throw e;
  }
}

function errorText(err, t) {
  if (!(err instanceof FlexError)) return t('apiError');
  const { u, mins } = err.meta || {};
  switch (err.kind) {
    case 'invalid':
      return t('invalidUser', { u });
    case 'notfound':
      return t('notfound', { u });
    case 'ratelimit':
      return t('ratelimit', { mins: mins ? t('ratelimitMins', { m: mins }) : '' });
    case 'token':
      return t('tokenInvalid');
    case 'network':
      return t('network');
    case 'same':
      return t('sameUser');
    default:
      return t('apiError');
  }
}

export default function App() {
  const initial = useMemo(readParams, []);
  const [lang, setLang] = useState(detectLang);
  const t = useMemo(() => makeT(lang), [lang]);
  const [mode, setMode] = useState(initial.vs ? 'battle' : 'solo');
  const [inputA, setInputA] = useState(initial.u);
  const [inputB, setInputB] = useState(initial.vs);
  const [format, setFormat] = useState(initial.format);
  const [theme, setTheme] = useState(initial.theme);
  const [state, setState] = useState({ status: 'idle' });
  const [busy, setBusy] = useState(null);
  const [toast, setToast] = useState('');
  const [token, setTokenState] = useState(getToken);
  const [tokenDraft, setTokenDraft] = useState('');
  const [stageEl, setStageEl] = useState(null);

  const cardRef = useRef(null);
  const toastTimer = useRef(null);
  const reqId = useRef(0);
  const lastReq = useRef(null);
  const fmt = FORMATS.find((f) => f.id === format);
  const scale = useFitScale(stageEl, fmt.w);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem('gf:lang', lang);
    } catch {
      /* storage unavailable */
    }
  }, [lang]);

  const flash = (msg) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 2400);
  };

  const run = useCallback(async (m, a, b) => {
    const id = ++reqId.current;
    lastReq.current = [m, a, b];
    setState({ status: 'loading', mode: m });
    try {
      let result;
      if (m === 'solo') {
        const one = await loadOne(a);
        result = { mode: m, ...one };
        setInputA(one.data.user.login);
      } else {
        if (parseUsername(a).toLowerCase() === parseUsername(b).toLowerCase()) {
          throw new FlexError('same', 'same');
        }
        const [pa, pb] = await Promise.all([loadOne(a), loadOne(b)]);
        result = { mode: m, a: pa, b: pb, battle: computeBattle(pa, pb) };
        setInputA(pa.data.user.login);
        setInputB(pb.data.user.login);
      }
      if (id === reqId.current) setState({ status: 'done', ...result });
    } catch (err) {
      if (id === reqId.current) setState({ status: 'error', err });
    }
  }, []);

  useEffect(() => {
    if (initial.u && initial.vs) run('battle', initial.u, initial.vs);
    else if (initial.u) run('solo', initial.u);
  }, [initial, run]);

  const done = state.status === 'done' && state.mode === mode;

  // Keep the URL shareable: ?u=a[&vs=b]&f=story&t=aurora
  useEffect(() => {
    if (state.status !== 'done') return;
    const p =
      state.mode === 'solo'
        ? new URLSearchParams({ u: state.data.user.login, f: format, t: theme })
        : new URLSearchParams({ u: state.a.data.user.login, vs: state.b.data.user.login, f: format, t: theme });
    history.replaceState(null, '', `?${p}`);
  }, [state, format, theme]);

  const switchMode = (m) => {
    if (m === mode) return;
    reqId.current++; // drop any lookup still in flight for the other mode
    setMode(m);
    setState({ status: 'idle' });
    history.replaceState(null, '', location.pathname);
  };

  const submit = (e) => {
    e.preventDefault();
    if (mode === 'solo' ? !inputA.trim() : !inputA.trim() || !inputB.trim()) return;
    run(mode, inputA, inputB);
  };

  const renderBlob = async () => {
    await document.fonts.ready;
    const opts = {
      pixelRatio: fmt.out / fmt.w,
      cacheBust: true,
      width: fmt.w,
      height: fmt.h,
      // Full-bleed export: rounded corners would leave transparent pixels on socials.
      style: { borderRadius: '0' },
    };
    // First pass warms up image/font embedding (Safari quirk); the second is the real one.
    await toBlob(cardRef.current, opts);
    const blob = await toBlob(cardRef.current, opts);
    if (!blob) throw new Error('empty render');
    return blob;
  };

  const slug = () =>
    state.mode === 'solo' ? state.data.user.login : `${state.a.data.user.login}-vs-${state.b.data.user.login}`;
  const fileName = () => `github-flex-${slug()}-${format}.png`;

  const shareText = () => {
    if (state.mode === 'solo') {
      return t('shareText', { rank: state.rank.rank, title: t('titles')[state.rank.titleKey] });
    }
    const { battle, a, b } = state;
    const verdict =
      battle.winner == null ? t('draw') : `@${(battle.winner === 0 ? a : b).data.user.login} ${t('wins')}`;
    return t('battleShareText', { a: a.data.user.login, b: b.data.user.login, verdict });
  };

  const download = async () => {
    setBusy('download');
    try {
      const blob = await renderBlob();
      const url = URL.createObjectURL(blob);
      const link = Object.assign(document.createElement('a'), { href: url, download: fileName() });
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      flash(t('saved'));
    } catch {
      flash(t('renderFail'));
    } finally {
      setBusy(null);
    }
  };

  const share = async () => {
    setBusy('share');
    try {
      const blob = await renderBlob();
      const file = new File([blob], fileName(), { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text: `${shareText()} ${location.href}` });
      } else if (window.ClipboardItem && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        flash(t('imgCopied'));
      } else {
        flash(t('shareUnsupported'));
      }
    } catch (e) {
      if (e?.name !== 'AbortError') flash(t('shareUnsupported'));
    } finally {
      setBusy(null);
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      flash(t('linkCopied'));
    } catch {
      flash(location.href);
    }
  };

  const postToX = () => {
    const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText())}&url=${encodeURIComponent(location.href)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const saveToken = (e) => {
    e.preventDefault();
    if (!tokenDraft.trim()) return;
    setToken(tokenDraft);
    setTokenState(tokenDraft.trim());
    setTokenDraft('');
    flash(t('tokenSaved'));
    // Retry whatever just failed on the rate limit.
    if (state.status === 'error' && lastReq.current) run(...lastReq.current);
  };
  const removeToken = () => {
    setToken('');
    setTokenState('');
    flash(t('tokenRemoved'));
  };

  const loading = state.status === 'loading';
  const errorMsg = state.status === 'error' ? errorText(state.err, t) : '';
  const showTokenPanel = state.status === 'error' && ['ratelimit', 'token'].includes(state.err?.kind);

  const notes = [];
  if (done) {
    const all = state.mode === 'solo' ? [state.data] : [state.a.data, state.b.data];
    for (const d of all) {
      if (d.user.isOrg) notes.push(t('orgNote'));
      else if (!d.contrib) notes.push(t('noContrib'));
      if (d.repos.partial) notes.push(t('partialNote', { n: d.user.publicRepos.toLocaleString() }));
    }
  }

  return (
    <div className="app">
      <div className="bg-orbs" aria-hidden="true">
        <span />
        <span />
      </div>

      <header className="top">
        <a className="logo" href="./" aria-label="GitHub Flex home">
          <span className="brand-mark" /> GitHub <b>Flex</b>
        </a>
        <div className="seg seg-sm" role="group" aria-label={t('langLabel')}>
          {LANGS.map((l) => (
            <button key={l} className={l === lang ? 'on' : ''} aria-pressed={l === lang} onClick={() => setLang(l)}>
              {l.toUpperCase()}
            </button>
          ))}
        </div>
      </header>

      <section className={`hero-search ${done || loading ? 'compact' : ''}`}>
        {!done && !loading && (
          <>
            <h1>
              {t('heroTitle1')} <span className="grad">{t('heroTitle2')}</span>
            </h1>
            <p className="sub">{mode === 'solo' ? t('sub') : t('subBattle')}</p>
          </>
        )}

        <div className="mode-tabs" role="tablist">
          {['solo', 'battle'].map((m) => (
            <button
              key={m}
              role="tab"
              aria-selected={mode === m}
              className={mode === m ? 'on' : ''}
              onClick={() => switchMode(m)}
            >
              {m === 'solo' ? '◆ ' : '⚔ '}
              {t(m)}
            </button>
          ))}
        </div>

        <form className={`search ${mode === 'battle' ? 'search-battle' : ''}`} onSubmit={submit}>
          <label className="field">
            <span className="at">@</span>
            <input
              value={inputA}
              onChange={(e) => setInputA(e.target.value)}
              placeholder={t('placeholder')}
              aria-label={t('placeholder')}
              autoCapitalize="none"
              autoCorrect="off"
              autoComplete="off"
              spellCheck="false"
              enterKeyHint="go"
            />
          </label>
          {mode === 'battle' && (
            <>
              <span className="vs-mini">vs</span>
              <label className="field">
                <span className="at">@</span>
                <input
                  value={inputB}
                  onChange={(e) => setInputB(e.target.value)}
                  placeholder={t('opponent')}
                  aria-label={t('opponent')}
                  autoCapitalize="none"
                  autoCorrect="off"
                  autoComplete="off"
                  spellCheck="false"
                  enterKeyHint="go"
                />
              </label>
            </>
          )}
          <button type="submit" className="go" disabled={loading}>
            {loading ? <span className="spinner" aria-label={t('loading')} /> : mode === 'solo' ? t('flexIt') : t('fight')}
          </button>
        </form>

        {!done && !loading && (
          <div className="try">
            {t('try')}{' '}
            {mode === 'solo'
              ? SUGGEST_SOLO.map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => {
                      setInputA(u);
                      run('solo', u);
                    }}
                  >
                    {u}
                  </button>
                ))
              : SUGGEST_BATTLE.map(([x, y]) => (
                  <button
                    key={x}
                    type="button"
                    onClick={() => {
                      setInputA(x);
                      setInputB(y);
                      run('battle', x, y);
                    }}
                  >
                    {x} vs {y}
                  </button>
                ))}
          </div>
        )}

        {errorMsg && (
          <div className="error" role="alert">
            {errorMsg}
          </div>
        )}
      </section>

      {loading && (
        <div className="loading" aria-live="polite">
          <div className="skeleton" />
          <p>{t('loading')}</p>
        </div>
      )}

      {done && (
        <main className="result">
          <div className="controls">
            <div className="seg" role="group" aria-label={t('format')}>
              {FORMATS.map((f) => (
                <button
                  key={f.id}
                  className={f.id === format ? 'on' : ''}
                  aria-pressed={f.id === format}
                  onClick={() => setFormat(f.id)}
                >
                  {f.label} <small>{f.ratio}</small>
                </button>
              ))}
            </div>
            <div className="swatches" role="group" aria-label={t('theme')}>
              {THEMES.map((th) => (
                <button
                  key={th}
                  className={`swatch sw-${th} ${th === theme ? 'on' : ''}`}
                  onClick={() => setTheme(th)}
                  aria-label={th}
                  aria-pressed={th === theme}
                  title={th}
                />
              ))}
            </div>
          </div>

          <div className="stage" ref={setStageEl}>
            <div
              className="stage-inner"
              key={`${slug()}-${format}`}
              style={{ width: fmt.w * scale, height: fmt.h * scale }}
            >
              <div style={{ transform: `scale(${scale})`, transformOrigin: 'top left', width: fmt.w }}>
                {state.mode === 'solo' ? (
                  <SoloCard ref={cardRef} data={state.data} rank={state.rank} format={format} theme={theme} t={t} />
                ) : (
                  <BattleCard
                    ref={cardRef}
                    a={state.a}
                    b={state.b}
                    battle={state.battle}
                    format={format}
                    theme={theme}
                    t={t}
                  />
                )}
              </div>
            </div>
          </div>

          <div className="actions">
            <button className="primary" onClick={download} disabled={!!busy}>
              {busy === 'download' ? <span className="spinner" /> : <Icon d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19h14" />}
              {t('download')}
            </button>
            <button onClick={share} disabled={!!busy}>
              {busy === 'share' ? <span className="spinner" /> : <Icon d="M12 15V4m0 0L7.5 8.5M12 4l4.5 4.5M6 12v7h12v-7" />}
              {t('share')}
            </button>
            <button onClick={postToX}>
              <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.33l4.37 5.77L17.75 3Zm-1.08 16.2h1.7L7.4 4.7H5.57l11.1 14.5Z"
                />
              </svg>
              {t('post')}
            </button>
            <button onClick={copyLink}>
              <Icon d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1" />
              {t('copyLink')}
            </button>
          </div>

          {[...new Set(notes)].map((n) => (
            <p key={n} className="note">
              {n}
            </p>
          ))}
        </main>
      )}

      <footer className="site-foot">
        <details className="token" open={showTokenPanel || undefined}>
          <summary>{token ? `✓ ${t('tokenActive')}` : t('tokenToggle')}</summary>
          <p>
            {t('tokenHelp')}{' '}
            <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">
              {t('createToken')} ↗
            </a>
          </p>
          {token ? (
            <div className="token-row">
              <code>{`${token.slice(0, 8)}…${token.slice(-4)}`}</code>
              <button type="button" onClick={removeToken}>
                {t('tokenRemove')}
              </button>
            </div>
          ) : (
            <form className="token-row" onSubmit={saveToken}>
              <input
                type="password"
                value={tokenDraft}
                onChange={(e) => setTokenDraft(e.target.value)}
                placeholder="github_pat_… / ghp_…"
                aria-label="GitHub token"
                autoComplete="off"
              />
              <button type="submit">{t('tokenSave')}</button>
            </form>
          )}
        </details>
        <p>
          {t('footer')} ·{' '}
          <a href="https://github.com/Muhammad-Zaidan/github-flex" target="_blank" rel="noreferrer">
            {t('source')}
          </a>
        </p>
      </footer>

      <div className={`toast ${toast ? 'show' : ''}`} role="status" aria-live="polite">
        {toast}
      </div>
    </div>
  );
}

function Icon({ d }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
}
