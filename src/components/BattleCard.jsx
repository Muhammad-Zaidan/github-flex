import { forwardRef } from 'react';
import CardShell from './CardShell.jsx';
import Avatar from './Avatar.jsx';
import Heatmap from './Heatmap.jsx';
import { compact, days } from '../format.js';

const Player = ({ p, side, winner }) => (
  <div className={`player side-${side} ${winner === side ? 'is-winner' : ''}`}>
    <div className="player-avatar">
      <Avatar src={p.data.user.avatar} name={p.data.user.name} />
      {winner === side && <span className="crown">👑</span>}
    </div>
    <div className="player-name">{p.data.user.name}</div>
    <div className="player-login">@{p.data.user.login}</div>
    <div className="player-rank">
      <b>{p.rank.rank}</b>
      <span>{p.rank.score}</span>
    </div>
  </div>
);

const BattleCard = forwardRef(function BattleCard({ a, b, battle, format, theme, t }, ref) {
  const players = [a, b];
  const fmtVal = (row, v) => (row.unit === 'day' ? days(v, t) : compact(v));
  const verdict =
    battle.winner == null
      ? t('verdictDraw', { a: battle.points[0], b: battle.points[1] })
      : t('verdictWin', {
          u: players[battle.winner].data.user.login,
          a: Math.max(...battle.points),
          b: Math.min(...battle.points),
        });
  const showHeatmaps = format === 'story' && a.data.contrib && b.data.contrib;
  const date = new Date().toLocaleDateString(t.lang === 'id' ? 'id-ID' : 'en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  return (
    <CardShell ref={ref} format={format} theme={theme} kind="battle" footLeft={date}>
      <div className="col col-a">
        <div className="versus">
          <Player p={a} side={0} winner={battle.winner} />
          <div className="vs-badge">{t('vs')}</div>
          <Player p={b} side={1} winner={battle.winner} />
        </div>
        <div className={`verdict ${battle.winner == null ? 'is-draw' : `win-${battle.winner}`}`}>
          {battle.winner == null ? '🤝' : '🏆'} {verdict}
        </div>
      </div>

      <div className="col col-b">
        <div className="rows">
          {battle.rows.map((row) => {
            const [va, vb] = row.values;
            const total = (va || 0) + (vb || 0);
            const pa = total ? ((va || 0) / total) * 100 : 50;
            return (
              <div key={row.key} className="row">
                <div className="row-top">
                  <span className={`row-val ${row.winner === 0 ? 'win' : ''}`}>{fmtVal(row, va)}</span>
                  <span className="row-label">{t(row.key)}</span>
                  <span className={`row-val right ${row.winner === 1 ? 'win' : ''}`}>{fmtVal(row, vb)}</span>
                </div>
                <div className="row-bar">
                  <span className="bar-a" style={{ width: `${pa}%` }} />
                  <span className="bar-b" style={{ width: `${100 - pa}%` }} />
                </div>
              </div>
            );
          })}
        </div>

        {showHeatmaps && (
          <div className="duo-heat">
            {players.map((p, i) => (
              <section key={i} className={`block side-${i}`}>
                <div className="block-head">
                  <span>@{p.data.user.login}</span>
                  <span className="muted">{compact(p.data.contrib.lastYearTotal)}</span>
                </div>
                <Heatmap days={p.data.contrib.days} />
              </section>
            ))}
          </div>
        )}
      </div>
    </CardShell>
  );
});

export default BattleCard;
