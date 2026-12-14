import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { formatTime } from '../format.ts';
import type { Results } from '../types.ts';

const ROW = 2;
const STEP = 300_000;
const shade = (state: string) =>
  state === '.' ? '#3a4352' : state === 'x' ? '#ff6b6b' : `hsl(145 55% ${18 + Number(state) * 5}%)`;

export default function Heatmap({ data, site }: { data: Results; site: string | null }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState('Hover the map to inspect a cell.');
  const cells = useMemo(() => Object.keys(data.timelines).sort(), [data]);
  const slots = data.timelines[cells[0]]?.length ?? 0;

  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    cells.forEach((cell, y) => {
      [...data.timelines[cell]].forEach((state, x) => {
        ctx.fillStyle = shade(state);
        ctx.fillRect(x, y * ROW, 1, ROW);
      });
    });
    ctx.fillStyle = '#c792ff';
    for (const s of data.suspects) {
      ctx.fillRect((s.start - data.start) / STEP, cells.indexOf(s.cellId) * ROW - 1, (s.end - s.start) / STEP, ROW + 2);
    }
    if (site) {
      const first = cells.findIndex((c) => c.startsWith(`${site}-`));
      const count = cells.filter((c) => c.startsWith(`${site}-`)).length;
      ctx.strokeStyle = '#ffd166';
      ctx.strokeRect(0.5, first * ROW - 0.5, slots - 1, count * ROW + 1);
      const box = scroller.current!;
      box.scrollTop = (first / cells.length) * box.scrollHeight - box.clientHeight / 2;
    }
  }, [data, cells, slots, site]);

  const inspect = (e: MouseEvent<HTMLCanvasElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = Math.floor(((e.clientX - box.left) / box.width) * slots);
    const cell = cells[Math.floor(((e.clientY - box.top) / box.height) * cells.length)];
    const state = data.timelines[cell]?.[x];
    if (!state) return;
    const label = state === '.' ? 'no reading' : state === 'x' ? 'down' : `PRB ${state}0–${state}9%`;
    setHover(`${cell} · ${formatTime(data.start + x * STEP)} · ${label}`);
  };

  return (
    <section>
      <h2>All {cells.length} cells over time</h2>
      <ul className="legend">
        <li><i style={{ background: shade('1') }} />Low load</li>
        <li><i style={{ background: shade('8') }} />High load</li>
        <li><i style={{ background: '#ff6b6b' }} />Down</li>
        <li><i style={{ background: '#3a4352' }} />Missing</li>
        <li><i style={{ background: '#c792ff' }} />Sleeping</li>
      </ul>
      <p className="hint" aria-live="polite">{hover}</p>
      <div className="map" ref={scroller}>
        <canvas ref={canvas} width={slots} height={cells.length * ROW} onMouseMove={inspect} role="img" aria-label="Heatmap of cell load and outages" />
      </div>
    </section>
  );
}
