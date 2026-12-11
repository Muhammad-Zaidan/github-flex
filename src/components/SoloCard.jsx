import { forwardRef } from 'react';
import CardShell from './CardShell.jsx';
import Avatar from './Avatar.jsx';
import Heatmap from './Heatmap.jsx';
import { langColor } from '../langColors.js';
import { compact, days, duration, full } from '../format.js';

const Stat = ({ label, value }) => (
  <div className="stat">
    <div className="stat-value">{value}</div>
    <div className="stat-label">{label}</div>
  </div>
);

const LAYOUT = {
  story: { hero: true, stats: 6, langs: 5, repos: 3 },
  post: { hero: false, stats: 4, langs: 4, repos: 2 },
  wide: { hero: true, stats: 6, langs: 4, repos: 1 },
};

const SoloCard = forwardRef(function SoloCard({ data, rank, format, theme, t }, ref) {
  const { user, repos, contrib } = data;
  const L = { ...LAYOUT[format] };
  // Without a heatmap the story card has room for more repos.
  if (!contrib && format === 'story') L.repos = 5;

  const allStats = [
    { key: 'contribsYr', value: compact(contrib?.lastYearTotal), show: !!contrib && !L.hero },
    { key: 'stars', value: compact(repos.stars) },
    { key: 'followers', value: compact(user.followers) },
    { key: 'repos', value: compact(user.publicRepos) },
    { key: 'forks', value: compact(repos.forks) },
    { key: 'longestStreak', value: days(contrib?.longest, t), show: !!contrib },
    { key: 'currentStreak', value: days(contrib?.current, t), show: !!contrib },
  ];
  const stats = allStats.filter((s) => s.show !== false).slice(0, L.stats);
  const heroValue = contrib ? contrib.lastYearTotal : repos.stars;

  let blockNote;
  if (contrib && format === 'story') blockNote = t('allTime', { n: compact(contrib.allTime) });
  else if (contrib?.busiestDow != null) blockNote = t('busiest', { d: t('weekdays')[contrib.busiestDow] });
  else if (contrib) blockNote = t('bestStreak', { n: days(contrib.longest, t) });

  return (
    <CardShell
      ref={ref}
      format={format}
      theme={theme}
      kind={contrib ? 'solo' : 'solo no-contrib'}
      footLeft={t('onGithubFor', { t: duration(user.createdAt, t) })}
    >
      <header className="card-head">
        <Avatar src={user.avatar} name={user.name} />
        <div className="who">
          <div className="name">{user.name}</div>
          <div className="login">@{user.login}</div>
        </div>
        <div className="rank">
          <div className="rank-letter">{rank.rank}</div>
          <div className="rank-score">{rank.score}/100</div>
        </div>
      </header>

      <div className="col col-a">
        <div className="title-row">
          <span className="title-pill">{t('titles')[rank.titleKey]}</span>
          <span className="title-tier">{t('tier', { label: t('rankLabels')[rank.rank] })}</span>
        </div>

        {L.hero && (
          <div className="hero">
            <div className="hero-num">{full(heroValue, t)}</div>
            <div className="hero-label">{contrib ? t('heroContrib') : t('heroStars')}</div>
          </div>
        )}

        <div className={`stats n-${stats.length}`}>
          {stats.map((s) => (
            <Stat key={s.key} label={t(s.key)} value={s.value} />
          ))}
        </div>
      </div>

      <div className="col col-b">
        {contrib && (
          <section className="block">
            <div className="block-head">
              <span>{t('contributions')}</span>
              <span className="muted">{blockNote}</span>
            </div>
            <Heatmap days={contrib.days} />
          </section>
        )}

        <section className="block">
          <div className="block-head">
            <span>{t('topLanguages')}</span>
          </div>
          {repos.languages.length ? (
            <>
              <div className="langbar">
                {repos.languages.map((l) => (
                  <span key={l.name} style={{ width: `${l.pct}%`, background: langColor(l.name) }} />
                ))}
              </div>
              <div className="langs">
                {repos.languages.slice(0, L.langs).map((l) => (
                  <span key={l.name} className="lang">
                    <i style={{ background: langColor(l.name) }} />
                    {l.name}
                    <b>{Math.round(l.pct)}%</b>
                  </span>
                ))}
              </div>
            </>
          ) : (
            <div className="empty">{t('noLangs')}</div>
          )}
        </section>

        {L.repos > 0 && (
          <section className="block">
            <div className="block-head">
              <span>{t('topRepos')}</span>
            </div>
            {repos.topRepos.length ? (
              <div className="repos">
                {repos.topRepos.slice(0, L.repos).map((r) => (
                  <div key={r.name} className="repo">
                    <div className="repo-name">{r.name}</div>
                    <div className="repo-meta">
                      {r.language && (
                        <span>
                          <i style={{ background: langColor(r.language) }} />
                          {r.language}
                        </span>
                      )}
                      <span>★ {compact(r.stars)}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty">{t('noRepos')}</div>
            )}
          </section>
        )}
      </div>
    </CardShell>
  );
});

export default SoloCard;
