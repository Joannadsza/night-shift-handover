import { parentPort } from 'node:worker_threads';
import { findSleeping, type Sample, type Suspect } from './sleeping.ts';
import { INTERVAL_MS, downRuns, mergeOverlapping, toPercent, volume, type Incident, type Reading } from './rules.ts';

export interface Row {
  cellId: string;
  siteId: string;
  vendor: string;
  time: number;
  reading: Reading;
}

export type ToWorker = { type: 'rows'; rows: Row[] } | { type: 'end'; start: number; slots: number };

export interface Summary {
  readings: number;
  bytes: number;
  prbSum: number;
  prbCount: number;
  incidents: Incident[];
  suspects: Suspect[];
  // one character per interval: '.' missing, 'x' down, '0'-'9' PRB load
  timelines: Record<string, string>;
}

interface Cell {
  siteId: string;
  vendor: string;
  readings: Map<number, Reading>;
}

const port = parentPort!;
const cells = new Map<string, Cell>();

// R1: keep one reading per cell per interval, highest ingest_seq wins
function add({ cellId, siteId, vendor, time, reading }: Row): void {
  let cell = cells.get(cellId);
  if (!cell) {
    cell = { siteId, vendor, readings: new Map() };
    cells.set(cellId, cell);
  }
  const existing = cell.readings.get(time);
  if (!existing || reading.seq > existing.seq) cell.readings.set(time, reading);
}

function summarise(start: number, slots: number): Summary {
  const summary: Summary = { readings: 0, bytes: 0, prbSum: 0, prbCount: 0, incidents: [], suspects: [], timelines: {} };
  const bySite = new Map<string, Incident[]>();

  for (const [cellId, { siteId, vendor, readings }] of cells) {
    let previous: number | null = null;
    let previousTime = 0;
    const downTimes: number[] = [];
    const samples = new Map<number, Sample>();
    const timeline = new Array<string>(slots).fill('.');

    // rows can arrive late, so sort into time order first
    for (const [time, r] of [...readings].sort((a, b) => a[0] - b[0])) {
      summary.readings++;
      let carried: number | null = null;
      if (r.bytes !== null) {
        const delta = volume(r.bytes, previous);
        summary.bytes += delta;
        if (previous !== null && time - previousTime === INTERVAL_MS) carried = delta;
        previous = r.bytes;
        previousTime = time;
      }
      samples.set(time, { volume: carried, down: r.down });
      if (r.prb !== null) {
        summary.prbSum += toPercent(r.prb, vendor);
        summary.prbCount++;
      }
      if (r.down) downTimes.push(time);

      const load = r.prb === null ? 0 : Math.min(9, Math.floor(toPercent(r.prb, vendor) / 10));
      timeline[(time - start) / INTERVAL_MS] = r.down ? 'x' : String(load);
    }

    const runs = downRuns(downTimes).map((run) => ({ ...run, siteId, cells: [cellId] }));
    if (runs.length) bySite.set(siteId, [...(bySite.get(siteId) ?? []), ...runs]);

    summary.suspects.push(...findSleeping(cellId, samples));
    summary.timelines[cellId] = timeline.join('');
  }

  summary.incidents = [...bySite.values()].flatMap(mergeOverlapping);
  return summary;
}

port.on('message', (message: ToWorker) => {
  if (message.type === 'rows') {
    message.rows.forEach(add);
    port.postMessage({ type: 'ack' });
  } else {
    port.postMessage({ type: 'done', summary: summarise(message.start, message.slots) });
    port.close();
  }
});