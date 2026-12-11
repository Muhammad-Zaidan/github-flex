export function compact(n) {
  if (n == null || Number.isNaN(n)) return '—';
  const abs = Math.abs(n);
  if (abs < 1000) return String(n);
  if (abs < 1e6) {
    const k = n / 1000;
    // 999_950 would round to "1000k"; bump to M instead.
    if (Math.abs(k) >= 999.95) return `${(n / 1e6).toFixed(1).replace(/\.0$/, '')}M`;
    return `${k.toFixed(abs < 1e4 ? 1 : 0).replace(/\.0$/, '')}k`;
  }
  return `${(n / 1e6).toFixed(1).replace(/\.0$/, '')}M`;
}

export function duration(iso, t, now = Date.now()) {
  const y = (now - new Date(iso)) / (365.25 * 864e5);
  if (y < 1) return `${Math.max(1, Math.round(y * 12))}${t('monthUnit')}`;
  return `${y.toFixed(y < 10 ? 1 : 0).replace(/\.0$/, '')}${t('yearUnit')}`;
}

export const days = (n, t) => (n == null ? '—' : `${n}${t('dayUnit')}`);

/** Exact number with locale separators — "1,953" / "1.953". Falls back to compact past a million. */
export const full = (n, t) =>
  n == null ? '—' : n >= 1e6 ? compact(n) : n.toLocaleString(t.lang === 'id' ? 'id-ID' : 'en-US');
