// Exponential CDF: maps an unbounded stat to 0..1 with `median` landing at 0.5.
const cdf = (x, median) => 1 - Math.pow(2, -Math.max(0, x) / median);
const yearsOn = (iso, now = Date.now()) => (now - new Date(iso)) / (365.25 * 864e5);

export const TIERS = [
  { min: 92, rank: 'S+' },
  { min: 82, rank: 'S' },
  { min: 70, rank: 'A+' },
  { min: 57, rank: 'A' },
  { min: 43, rank: 'B+' },
  { min: 28, rank: 'B' },
  { min: 0, rank: 'C' },
];

export function computeRank({ user, repos, contrib }, now = Date.now()) {
  const years = yearsOn(user.createdAt, now);
  const parts = [
    { w: 2.5, v: cdf(repos.stars, 60) },
    { w: 1.5, v: cdf(user.followers, 30) },
    { w: 1, v: cdf(repos.ownCount, 15) },
    { w: 0.5, v: cdf(years, 4) },
  ];
  // Without contribution data (orgs, or the API is down) we score on what we have
  // instead of counting it as zero.
  if (contrib) {
    parts.push({ w: 3, v: cdf(contrib.lastYearTotal, 400) }, { w: 1, v: cdf(contrib.longest, 14) });
  }
  const wSum = parts.reduce((s, p) => s + p.w, 0);
  const score = Math.round((parts.reduce((s, p) => s + p.w * p.v, 0) / wSum) * 100);
  const { rank } = TIERS.find((r) => score >= r.min);
  return { score, rank, titleKey: pickTitle({ user, repos, contrib }, years) };
}

function pickTitle({ user, repos, contrib }, years) {
  if (user.isOrg) return 'org';
  const c = contrib || {};
  const candidates = [
    { k: 'streak', s: (c.longest ?? 0) / 30 },
    { k: 'commit', s: (c.lastYearTotal ?? 0) / 1000 },
    { k: 'stars', s: repos.stars / 100 },
    { k: 'crowd', s: user.followers / 100 },
    { k: 'factory', s: repos.ownCount / 40 },
    { k: 'polyglot', s: repos.languageCount >= 6 ? 0.5 + repos.languageCount / 40 : 0 },
    { k: 'og', s: years / 10 },
  ];
  const best = candidates.sort((a, b) => b.s - a.s)[0];
  return best.s >= 0.3 ? best.k : 'rising';
}

/** Head-to-head: each category is a point; overall winner by points, then score. */
export const BATTLE_STATS = [
  { key: 'rankScore', get: (p) => p.rank.score },
  { key: 'contribsYr', get: (p) => p.data.contrib?.lastYearTotal },
  { key: 'stars', get: (p) => p.data.repos.stars },
  { key: 'followers', get: (p) => p.data.user.followers },
  { key: 'repos', get: (p) => p.data.user.publicRepos },
  { key: 'longestStreak', get: (p) => p.data.contrib?.longest, unit: 'day' },
  { key: 'forks', get: (p) => p.data.repos.forks },
];

export function computeBattle(a, b) {
  const rows = BATTLE_STATS.map((s) => {
    const va = s.get(a);
    const vb = s.get(b);
    let winner = null;
    if (va != null && vb != null && va !== vb) winner = va > vb ? 0 : 1;
    return { ...s, values: [va, vb], winner };
  });
  const points = [0, 1].map((side) => rows.filter((r) => r.winner === side).length);
  let winner = null;
  if (points[0] !== points[1]) winner = points[0] > points[1] ? 0 : 1;
  else if (a.rank.score !== b.rank.score) winner = a.rank.score > b.rank.score ? 0 : 1;
  return { rows, points, winner };
}
