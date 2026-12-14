import { formatTime } from '../format.ts';
import type { Suspect } from '../types.ts';

const W = 288;
const H = 70;

function path(values: (number | null)[], max: number): string {
  let pen = 'M';
  return values
    .map((v, i) => {
      if (v === null) {
        pen = 'M'; // leave a gap for missing readings
        return '';
      }
      const point = `${pen}${i},${(H - (v / max) * H).toFixed(1)}`;
      pen = 'L';
      return point;
    })
    .join('');
}

export default function Suspects({ suspects, onSelect }: { suspects: Suspect[]; onSelect: (site: string) => void }) {
  return (
    <section>
      <h2>Sleeping cell suspects</h2>
      <p className="hint">Available, but under 5% of the previous day’s traffic for an hour or more.</p>
      {suspects.length === 0 && <p>No suspects found.</p>}
      <div className="cards">
        {suspects.map((s) => {
          const max = Math.max(1, ...s.today.map(Number), ...s.yesterday.map(Number));
          const day = Math.floor(s.start / 86_400_000) * 86_400_000;
          const x = (t: number) => (t - day) / 300_000;
          return (
            <article key={`${s.cellId}-${s.start}`}>
              <button onClick={() => onSelect(s.cellId.split('-')[0])}>{s.cellId}</button>
              <p>
                {formatTime(s.start)} to {formatTime(s.end)}
                <br />
                <strong>{(s.todayBytes / 1e9).toFixed(3)} GB</strong> against {(s.yesterdayBytes / 1e9).toFixed(2)} GB the day before
              </p>
              <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`Traffic for ${s.cellId}, both days`}>
                <rect x={x(s.start)} width={x(s.end) - x(s.start)} height={H} className="window" />
                <path d={path(s.yesterday, max)} className="before" />
                <path d={path(s.today, max)} className="after" />
              </svg>
              <small>Dashed: day before. Solid: that day. Shaded: asleep.</small>
            </article>
          );
        })}
      </div>
    </section>
  );
}
