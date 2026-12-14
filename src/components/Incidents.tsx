import { useState } from 'react';
import { formatTime, minutes } from '../format.ts';
import type { ReportedIncident } from '../types.ts';

const FILTERS = ['unplanned', 'planned', 'all'] as const;

interface Props {
  incidents: ReportedIncident[];
  site: string | null;
  onSelect: (site: string) => void;
}

export default function Incidents({ incidents, site, onSelect }: Props) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('unplanned');
  const shown = incidents.filter((i) => filter === 'all' || i.planned === (filter === 'planned'));

  return (
    <section>
      <h2>Incidents</h2>
      <div className="filters">
        {FILTERS.map((f) => (
          <button key={f} aria-pressed={f === filter} onClick={() => setFilter(f)}>{f}</button>
        ))}
      </div>
      {shown.length === 0 ? (
        <p>No {filter} incidents.</p>
      ) : (
        <div className="scroll">
          <table>
            <thead>
              <tr><th>Site</th><th>Start</th><th>Minutes</th><th>Cells</th><th>Type</th></tr>
            </thead>
            <tbody>
              {shown.map((i) => (
                <tr key={`${i.siteId}-${i.start}`} className={i.siteId === site ? 'selected' : ''}>
                  <td><button onClick={() => onSelect(i.siteId)}>{i.siteId}</button></td>
                  <td>{formatTime(i.start)}</td>
                  <td>{minutes(i.start, i.end)}</td>
                  <td>{i.cells.join(', ')}</td>
                  <td>{i.planned ? 'Planned' : 'Unplanned'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
