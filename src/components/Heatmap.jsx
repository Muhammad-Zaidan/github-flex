const CELL = 7;
const GAP = 2;
const PITCH = CELL + GAP;

function level(count, max) {
  if (count <= 0) return 0;
  const r = count / max;
  if (r > 0.6) return 4;
  if (r > 0.35) return 3;
  if (r > 0.15) return 2;
  return 1;
}

const dow = (iso) => new Date(`${iso}T00:00:00Z`).getUTCDay();

/** GitHub-style calendar: columns are weeks (Sun→Sat), last column ends today. */
export default function Heatmap({ days, weeks = 53 }) {
  if (!days?.length) return null;
  const take = weeks * 7 - (6 - dow(days.at(-1).date));
  const slice = days.slice(-take);
  // Young accounts have less than a year of data: pad the front with empty days.
  const pad = [];
  for (let i = take - slice.length; i > 0; i--) {
    const d = new Date(`${slice[0].date}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - i);
    pad.push({ date: d.toISOString().slice(0, 10), count: 0 });
  }
  slice.unshift(...pad);
  const firstDow = dow(slice[0].date);
  // 95th percentile as "max" so one outlier day doesn't wash out everything else.
  const sorted = slice.map((d) => d.count).filter(Boolean).sort((a, b) => a - b);
  const max = sorted[Math.floor(sorted.length * 0.95)] || sorted.at(-1) || 1;
  const cols = Math.ceil((slice.length + firstDow) / 7);

  return (
    <svg
      className="heatmap"
      viewBox={`0 0 ${cols * PITCH - GAP} ${7 * PITCH - GAP}`}
      role="img"
      aria-label="Contribution heatmap"
    >
      {slice.map((d, i) => {
        const idx = i + firstDow;
        return (
          <rect
            key={d.date}
            x={Math.floor(idx / 7) * PITCH}
            y={(idx % 7) * PITCH}
            width={CELL}
            height={CELL}
            rx={1.6}
            className={`hm-l${level(d.count, max)}`}
          />
        );
      })}
    </svg>
  );
}
