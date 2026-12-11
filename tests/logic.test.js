import { describe, expect, it } from 'vitest';
import { isValidUsername, parseUsername, summarizeContributions, summarizeRepos } from '../src/api.js';
import { computeBattle, computeRank } from '../src/rank.js';
import { compact } from '../src/format.js';

const NOW = new Date('2026-10-30T12:00:00Z');

function day(offset) {
  const d = new Date(NOW);
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}

// counts[0] is today, counts[1] yesterday, …
const raw = (counts, extra = {}) => ({
  total: { 2026: counts.reduce((a, b) => a + b, 0), ...extra },
  contributions: counts.map((count, i) => ({ date: day(-i), count, level: 0 })),
});

describe('summarizeContributions', () => {
  it('returns null without data', () => {
    expect(summarizeContributions(null, NOW)).toBeNull();
    expect(summarizeContributions({ contributions: [] }, NOW)).toBeNull();
  });

  it('counts the current streak even if today is still empty', () => {
    const s = summarizeContributions(raw([0, 2, 3, 1, 0, 5]), NOW);
    expect(s.current).toBe(3);
    expect(s.longest).toBe(3);
  });

  it('current streak includes today when active', () => {
    expect(summarizeContributions(raw([1, 1, 0, 1]), NOW).current).toBe(2);
  });

  it('a gap yesterday ends the current streak', () => {
    expect(summarizeContributions(raw([0, 0, 4, 4]), NOW).current).toBe(0);
  });

  it('ignores future days the API pads the year with', () => {
    const r = raw([1, 1]);
    r.contributions.push({ date: day(1), count: 99 }, { date: day(30), count: 99 });
    const s = summarizeContributions(r, NOW);
    expect(s.lastYearTotal).toBe(2);
    expect(s.days.at(-1).date).toBe(day(0));
  });

  it('sorts unsorted input and de-duplicates dates', () => {
    const r = raw([1, 2, 3]);
    r.contributions.reverse();
    r.contributions.push({ date: day(0), count: 1 });
    const s = summarizeContributions(r, NOW);
    expect(s.days.map((d) => d.date)).toEqual([day(-2), day(-1), day(0)]);
    expect(s.lastYearTotal).toBe(6);
  });

  it('sums only year keys for all-time (not "lastYear")', () => {
    const s = summarizeContributions({ ...raw([5]), total: { 2025: 100, 2026: 5, lastYear: 105 } }, NOW);
    expect(s.allTime).toBe(105);
  });

  it('only counts the last 365 days for the yearly total', () => {
    const s = summarizeContributions(raw(Array(400).fill(1)), NOW);
    expect(s.lastYearTotal).toBe(365);
    expect(s.longest).toBe(400);
    expect(s.days.length).toBe(371);
  });
});

describe('summarizeRepos', () => {
  const repos = [
    { id: 1, name: 'alpha', fork: false, stargazers_count: 10, forks_count: 2, language: 'Go', size: 100 },
    { id: 2, name: 'beta', fork: false, stargazers_count: 50, forks_count: 1, language: 'Rust', size: 10 },
    { id: 3, name: 'forked', fork: true, stargazers_count: 9999, forks_count: 9, language: 'C', size: 1 },
    { id: 4, name: 'Octo', fork: false, stargazers_count: 500, forks_count: 0, language: null, size: 1 },
  ];
  const s = summarizeRepos(repos, 'octo');

  it('excludes forks from stars', () => expect(s.stars).toBe(560));
  it('skips the profile README repo in top repos', () =>
    expect(s.topRepos.map((r) => r.name)).toEqual(['beta', 'alpha']));
  it('language percentages add up to 100', () =>
    expect(s.languages.reduce((a, l) => a + l.pct, 0)).toBeCloseTo(100));
  it('handles no repos', () => {
    expect(summarizeRepos([], 'x')).toMatchObject({ stars: 0, forks: 0, languages: [], topRepos: [] });
  });
});

describe('usernames', () => {
  it.each([
    ['@torvalds', 'torvalds'],
    ['  gaearon ', 'gaearon'],
    ['https://github.com/sindresorhus', 'sindresorhus'],
    ['github.com/yyx990803/vue?tab=repos', 'yyx990803'],
    ['https://www.github.com/Rich-Harris/', 'Rich-Harris'],
  ])('parses %s', (input, out) => expect(parseUsername(input)).toBe(out));

  it('validates', () => {
    expect(isValidUsername('a')).toBe(true);
    expect(isValidUsername('octo-cat')).toBe(true);
    expect(isValidUsername(parseUsername('bad user!'))).toBe(false);
    expect(isValidUsername('-nope')).toBe(false);
    expect(isValidUsername('x'.repeat(40))).toBe(false);
    expect(isValidUsername('')).toBe(false);
  });
});

const player = (o = {}) => ({
  user: { login: 'x', followers: 10, publicRepos: 10, createdAt: '2020-01-01T00:00:00Z', isOrg: false, ...o.user },
  repos: { stars: 10, forks: 1, ownCount: 10, languageCount: 2, languages: [], topRepos: [], ...o.repos },
  contrib: o.contrib === null ? null : { lastYearTotal: 300, longest: 10, current: 1, ...o.contrib },
});

describe('computeRank', () => {
  it('is monotonic in activity', () => {
    const low = computeRank(player({ contrib: { lastYearTotal: 10 } }), NOW);
    const high = computeRank(player({ contrib: { lastYearTotal: 3000 }, repos: { stars: 5000 } }), NOW);
    expect(high.score).toBeGreaterThan(low.score);
  });

  it('a brand-new empty account is rank C', () => {
    const r = computeRank(
      player({
        user: { followers: 0, publicRepos: 0, createdAt: day(-10) },
        repos: { stars: 0, forks: 0, ownCount: 0 },
        contrib: { lastYearTotal: 0, longest: 0 },
      }),
      NOW,
    );
    expect(r.rank).toBe('C');
    expect(r.titleKey).toBe('rising');
  });

  it('a superstar is S+', () => {
    const r = computeRank(
      player({
        user: { followers: 200000, createdAt: '2011-01-01T00:00:00Z' },
        repos: { stars: 200000, ownCount: 100 },
        contrib: { lastYearTotal: 4000, longest: 200 },
      }),
      NOW,
    );
    expect(r.rank).toBe('S+');
    expect(r.score).toBeLessThanOrEqual(100);
  });

  it('does not punish missing contribution data', () => {
    const withZero = computeRank(player({ contrib: { lastYearTotal: 0, longest: 0 } }), NOW);
    const without = computeRank(player({ contrib: null }), NOW);
    expect(without.score).toBeGreaterThan(withZero.score);
  });

  it('orgs get the org title', () =>
    expect(computeRank(player({ user: { isOrg: true }, contrib: null }), NOW).titleKey).toBe('org'));
});

describe('computeBattle', () => {
  const wrap = (d) => ({ data: d, rank: computeRank(d, NOW) });

  it('picks the winner by categories won', () => {
    const r = computeBattle(wrap(player({ repos: { stars: 1000 }, user: { followers: 999 } })), wrap(player()));
    expect(r.winner).toBe(0);
    expect(r.points[0]).toBeGreaterThan(r.points[1]);
  });

  it('identical players draw', () => {
    const r = computeBattle(wrap(player()), wrap(player()));
    expect(r.winner).toBeNull();
    expect(r.points).toEqual([0, 0]);
  });

  it('skips categories where one side has no data', () => {
    const r = computeBattle(wrap(player({ contrib: null })), wrap(player()));
    expect(r.rows.find((x) => x.key === 'contribsYr').winner).toBeNull();
  });
});

describe('compact', () => {
  it.each([
    [0, '0'],
    [999, '999'],
    [1000, '1k'],
    [1234, '1.2k'],
    [12345, '12k'],
    [999_999, '1M'],
    [1_250_000, '1.3M'],
    [null, '—'],
  ])('%s → %s', (n, out) => expect(compact(n)).toBe(out));
});

describe('langColor', async () => {
  const { langColor } = await import('../src/langColors.js');
  it('keeps bright official colors', () => expect(langColor('JavaScript')).toBe('#f1e05a'));
  it('lightens colors that would vanish on a dark card', () => {
    expect(langColor('C')).not.toBe('#555555');
    expect(langColor('Lua')).not.toBe('#000080');
  });
  it('has a fallback', () => expect(langColor('Brainfuck-2000')).toMatch(/^#[0-9a-f]{6}$/i));
});
