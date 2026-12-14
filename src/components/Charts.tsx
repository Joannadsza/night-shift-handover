import { formatTime, minutes } from '../format.ts';
import type { Results } from '../types.ts';
import { LABELS, statusOf, type Status } from './Wall.tsx';

const COLOURS: Record<Status, string> = {
  ok: '#3ddc84', sleep: '#c792ff', down: '#ff6b6b', planned: '#ffc857', silent: '#53645c',
};
const STEP = 300_000;

function Area({ values, colour, label, start }: { values: number[]; colour: string; label: string; start: number }) {
  const max = Math.max(1, ...values);
  const line = values.map((v, i) => `${i},${(100 - (v / max) * 95).toFixed(1)}`).join(' ');
  const last = values.length - 1;
  return (
    <>
      <p className="hint">Peak: {Math.round(max)}</p>
      <svg className="area" viewBox={`0 0 ${last} 100`} preserveAspectRatio="none" role="img" aria-label={label}>
        <polygon points={`0,100 ${line} ${last},100`} fill={colour} opacity="0.2" />
        <polyline points={line} fill="none" stroke={colour} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      </svg>
      <p className="axis">
        <small>{formatTime(start)}</small>
        <small>{formatTime(start + last * STEP)}</small>
      </p>
    </>
  );
}

export default function Charts({ data }: { data: Results }) {
  const ids = Object.keys(data.timelines);
  const rows = Object.values(data.timelines);
  const slots = Array.from({ length: rows[0]?.length ?? 0 }, (_, x) => rows.map((r) => r[x]));
  const load = slots.map((states) => {
    const seen = states.filter((s) => s >= '0' && s <= '9');
    return seen.reduce((sum, s) => sum + Number(s) * 10 + 5, 0) / (seen.length || 1);
  });
  const down = slots.map((states) => states.filter((s) => s === 'x').length);

  const statuses = ids.map((id) => statusOf(id, data));
  let offset = 0;
  const slices = (Object.keys(LABELS) as Status[]).map((s) => {
    const count = statuses.filter((v) => v === s).length;
    const share = (count / ids.length) * 100;
    const slice = { s, count, share, offset };
    offset += share;
    return slice;
  });

  const longest = data.incidents
    .map((i) => ({ ...i, length: minutes(i.start, i.end) }))
    .sort((a, b) => b.length - a.length)
    .slice(0, 6);

  return (
    <div className="charts">
      <section>
        <h2>Average cell load, %</h2>
        <Area values={load} colour="#3ddc84" label="Average load over time" start={data.start} />
        <small>Estimated from 10% load bands.</small>
      </section>
      <section>
        <h2>Cells down over time</h2>
        <Area values={down} colour="#ff6b6b" label="Number of cells down over time" start={data.start} />
      </section>
      <section>
        <h2>Cell status</h2>
        <div className="donut">
          <svg viewBox="0 0 42 42" role="img" aria-label="Share of cells by status">
            {slices.map(({ s, share, offset }) => (
              <circle key={s} cx="21" cy="21" r="15.915" fill="none" stroke={COLOURS[s]} strokeWidth="6"
                strokeDasharray={`${share} ${100 - share}`} strokeDashoffset={25 - offset} />
            ))}
          </svg>
          <ul>
            {slices.map(({ s, count }) => (
              <li key={s}><i style={{ background: COLOURS[s] }} />{LABELS[s]}: <strong>{count}</strong></li>
            ))}
          </ul>
        </div>
      </section>
      <section>
        <h2>Longest incidents</h2>
        {longest.map((i) => (
          <div className="bar" key={`${i.siteId}-${i.start}`}>
            <span>{i.siteId}</span>
            <b style={{ width: `${(i.length / longest[0].length) * 60}%`, background: COLOURS[i.planned ? 'planned' : 'down'] }} />
            <small>{i.length} min</small>
          </div>
        ))}
        <small>Red: unplanned. Yellow: planned.</small>
      </section>
    </div>
  );
}
