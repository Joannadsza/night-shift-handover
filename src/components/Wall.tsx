import type { Results } from '../types.ts';

export const LABELS = {
  ok: 'Healthy',
  sleep: 'Sleeping',
  down: 'Unplanned outage',
  planned: 'Planned work',
  silent: 'Stopped reporting',
} as const;

export type Status = keyof typeof LABELS;

export function statusOf(cell: string, data: Results): Status {
  if (data.suspects.some((s) => s.cellId === cell)) return 'sleep';
  const hits = data.incidents.filter((i) =>
    i.cells.some((c) => String(c) === cell || `${i.siteId}-${c}` === cell),
  );
  if (hits.some((i) => !i.planned)) return 'down';
  if (hits.length > 0) return 'planned';
  // no readings at all in the last hour
  return /^\.+$/.test(data.timelines[cell].slice(-12)) ? 'silent' : 'ok';
}

export default function Wall({ data, onSelect }: { data: Results; onSelect: (site: string) => void }) {
  const cells = Object.keys(data.timelines).sort().map((id) => ({ id, status: statusOf(id, data) }));
  const count = (status: Status) => cells.filter((c) => c.status === status).length;

  return (
    <section className="hero">
      <h2>
        {count('ok')} of {cells.length} cells healthy
      </h2>
      <p className="hint">Status over the last 48 hours. Select a square to find its site on the timeline.</p>
      <ul className="legend">
        {(Object.keys(LABELS) as Status[]).map((s) => (
          <li key={s}>
            <i className={s} />
            {LABELS[s]} ({count(s)})
          </li>
        ))}
      </ul>
      <div className="wall">
        {cells.map(({ id, status }) => (
          <button
            key={id}
            className={status}
            title={`${id}: ${LABELS[status]}`}
            aria-label={`${id}: ${LABELS[status]}`}
            onClick={() => onSelect(id.split('-')[0])}
          />
        ))}
      </div>
    </section>
  );
}
