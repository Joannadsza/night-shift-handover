import { useEffect, useState } from 'react';
import Heatmap from './components/Heatmap.tsx';
import Incidents from './components/Incidents.tsx';
import Suspects from './components/Suspects.tsx';
import Charts from './components/Charts.tsx';
import Wall from './components/Wall.tsx';
import type { Results } from './types.ts';

export default function App() {
  const [data, setData] = useState<Results | null>(null);
  const [error, setError] = useState('');
  const [site, setSite] = useState<string | null>(null);

  useEffect(() => {
    fetch('/results.json')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then(setData)
      .catch((e: Error) => setError(e.message));
  }, []);

  if (error) return <p className="status" role="alert">Could not load results: {error}</p>;
  if (!data) return <p className="status">Loading last night…</p>;

  const showSite = (id: string) => {
    setSite(id);
    document.getElementById('timeline')?.scrollIntoView({ behavior: 'smooth' });
  };

  const { answers, incidents, suspects } = data;
  const stats = [
    ['Unplanned incidents', answers.unplannedIncidents],
    ['Planned incidents', incidents.filter((i) => i.planned).length],
    ['Sleeping cells', suspects.length],
    ['Traffic, GB', Number(answers.totalTrafficGb).toLocaleString('en-IN')],
    ['Mean PRB', `${answers.meanPrb}%`],
    ['Clean readings', answers.cleanReadings.toLocaleString('en-IN')],
  ];

  return (
    <main>
      <header>
        <h1>Night shift handover</h1>
        <p>What happened across the network in the last 48 hours. Times are in IST.</p>
      </header>
      <dl className="stats">
        {stats.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <Wall data={data} onSelect={showSite} />
      <Charts data={data} />
      <Suspects suspects={suspects} onSelect={setSite} />
      <div id="timeline">
        <Heatmap data={data} site={site} />
      </div>
      <Incidents incidents={incidents} site={site} onSelect={setSite} />
    </main>
  );
}
