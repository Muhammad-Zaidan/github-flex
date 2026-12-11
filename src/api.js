const GH = 'https://api.github.com';
const CONTRIB = 'https://github-contributions-api.jogruber.de/v4';
const CACHE_TTL = 10 * 60 * 1000;
const TOKEN_KEY = 'gf:token';

export class FlexError extends Error {
  constructor(message, kind, meta = {}) {
    super(message);
    this.kind = kind;
    this.meta = meta;
  }
}

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token.trim());
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage unavailable */
  }
}

async function gh(path, { optional = false } = {}) {
  const token = getToken();
  const headers = { Accept: 'application/vnd.github+json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(`${GH}${path}`, { headers });
  } catch {
    if (optional) return null;
    throw new FlexError('Network error — check your connection.', 'network');
  }
  if (res.ok) return res.json();
  if (optional) return null;
  if (res.status === 404) throw new FlexError('User not found.', 'notfound');
  if (res.status === 401) throw new FlexError('Your GitHub token is invalid or expired.', 'token');
  if (res.status === 403 || res.status === 429) {
    const reset = Number(res.headers.get('x-ratelimit-reset')) * 1000;
    const mins = reset ? Math.max(1, Math.ceil((reset - Date.now()) / 60000)) : null;
    throw new FlexError('Rate limited by GitHub.', 'ratelimit', { mins });
  }
  throw new FlexError(`GitHub API error (${res.status}).`, 'api');
}

/**
 * Repos: one page covers most people. For prolific accounts (>100 repos), the
 * REST list can't sort by stars, so we merge in the top-100-by-stars from the
 * search API to keep star totals and "top repos" accurate.
 */
async function fetchRepos(login, publicRepos) {
  const list = gh(`/users/${login}/repos?per_page=100&type=owner&sort=pushed`);
  if (publicRepos <= 100) return { repos: await list, partial: false };

  const [recent, top] = await Promise.all([
    list,
    gh(`/search/repositories?q=${encodeURIComponent(`user:${login} fork:false`)}&sort=stars&order=desc&per_page=100`, {
      optional: true,
    }),
  ]);
  const byId = new Map();
  for (const r of [...(top?.items || []), ...recent]) byId.set(r.id, r);
  return { repos: [...byId.values()], partial: true };
}

async function fetchContributions(login) {
  try {
    const res = await fetch(`${CONTRIB}/${encodeURIComponent(login)}`);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

/** Inline the avatar as a data URL so PNG export never depends on a cross-origin fetch. */
async function inlineAvatar(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(fr.result);
      fr.onerror = reject;
      fr.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

const isoDay = (d) => d.toISOString().slice(0, 10);

export function summarizeContributions(raw, now = new Date()) {
  if (!raw?.contributions?.length) return null;
  const today = isoDay(now);
  // De-duplicate by date (defensive) and drop future days the API pads the year with.
  const map = new Map();
  for (const d of raw.contributions) if (d?.date && d.date <= today) map.set(d.date, d.count || 0);
  const days = [...map.entries()]
    .sort((a, b) => (a[0] < b[0] ? -1 : 1))
    .map(([date, count]) => ({ date, count }));
  if (!days.length) return null;

  let longest = 0;
  let run = 0;
  for (const d of days) {
    run = d.count > 0 ? run + 1 : 0;
    if (run > longest) longest = run;
  }

  // Current streak: an empty "today" doesn't break it — the day isn't over yet.
  let current = 0;
  let i = days.length - 1;
  if (days[i].date === today && days[i].count === 0) i--;
  for (; i >= 0 && days[i].count > 0; i--) current++;

  const year = days.slice(-365);
  const lastYearTotal = year.reduce((s, d) => s + d.count, 0);
  const allTime = Object.entries(raw.total || {})
    .filter(([k]) => /^\d{4}$/.test(k))
    .reduce((s, [, n]) => s + (n || 0), 0);

  const best = year.reduce((m, d) => (d.count > m.count ? d : m), { count: 0, date: null });
  const activeDays = year.filter((d) => d.count > 0).length;

  const dow = Array(7).fill(0);
  for (const d of year) dow[new Date(`${d.date}T00:00:00Z`).getUTCDay()] += d.count;
  const busiest = dow.indexOf(Math.max(...dow));

  return {
    days: days.slice(-371), // enough for 53 heatmap columns
    lastYearTotal,
    allTime: Math.max(allTime, lastYearTotal),
    longest,
    current,
    best,
    activeDays,
    busiestDow: lastYearTotal ? busiest : null, // 0 = Sunday
  };
}

export function summarizeRepos(repos, login) {
  const own = repos.filter((r) => !r.fork);
  const stars = own.reduce((s, r) => s + (r.stargazers_count || 0), 0);
  const forks = own.reduce((s, r) => s + (r.forks_count || 0), 0);

  const langScore = {};
  for (const r of own) {
    if (!r.language) continue;
    // Count repos, nudged by size (log) so big projects matter a bit more.
    langScore[r.language] = (langScore[r.language] || 0) + 1 + Math.log10(1 + (r.size || 0)) / 2;
  }
  const langTotal = Object.values(langScore).reduce((s, n) => s + n, 0) || 1;
  const languages = Object.entries(langScore)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, n]) => ({ name, pct: (n / langTotal) * 100 }));

  const topRepos = own
    .filter((r) => r.name.toLowerCase() !== login.toLowerCase()) // skip the profile README repo
    .sort((a, b) => b.stargazers_count - a.stargazers_count || b.forks_count - a.forks_count)
    .slice(0, 5)
    .map((r) => ({
      name: r.name,
      stars: r.stargazers_count,
      forks: r.forks_count,
      language: r.language,
    }));

  return { stars, forks, ownCount: own.length, languageCount: Object.keys(langScore).length, languages, topRepos };
}

const inflight = new Map();

export function loadFlex(username) {
  const key = username.toLowerCase();
  if (!inflight.has(key)) {
    inflight.set(
      key,
      load(username).finally(() => inflight.delete(key)),
    );
  }
  return inflight.get(key);
}

async function load(username) {
  const cacheKey = `flex:v2:${username.toLowerCase()}`;
  try {
    const cached = JSON.parse(sessionStorage.getItem(cacheKey) || 'null');
    if (cached && Date.now() - cached.at < CACHE_TTL) return cached.data;
  } catch {
    /* storage unavailable */
  }

  const user = await gh(`/users/${encodeURIComponent(username)}`);
  const isOrg = user.type === 'Organization';
  const avatarUrl = `${user.avatar_url}${user.avatar_url.includes('?') ? '&' : '?'}s=240`;
  const [{ repos, partial }, contribRaw, avatarData] = await Promise.all([
    fetchRepos(user.login, user.public_repos),
    isOrg ? null : fetchContributions(user.login),
    inlineAvatar(avatarUrl),
  ]);

  const data = {
    user: {
      login: user.login,
      name: user.name || user.login,
      avatar: avatarData || avatarUrl,
      followers: user.followers,
      publicRepos: user.public_repos,
      createdAt: user.created_at,
      isOrg,
    },
    repos: { ...summarizeRepos(repos, user.login), partial },
    contrib: summarizeContributions(contribRaw),
  };

  try {
    sessionStorage.setItem(cacheKey, JSON.stringify({ at: Date.now(), data }));
  } catch {
    /* storage full or unavailable */
  }
  return data;
}

export function parseUsername(input) {
  return input
    .trim()
    .replace(/^@/, '')
    .replace(/^(https?:\/\/)?(www\.)?github\.com\//i, '')
    .split(/[/?#]/)[0];
}

export const isValidUsername = (u) => /^[a-z\d](?:[a-z\d-]{0,38})$/i.test(u);
