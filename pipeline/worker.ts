import { parentPort } from 'node:worker_threads';
import { downRuns, mergeOverlapping, toPercent, volume, type Incident, type Reading } from './rules.ts';

export interface Row {
  cellId: string;
  siteId: string;
  vendor: string;
  time: number;
  reading: Reading;
}

export type ToWorker = { type: 'rows'; rows: Row[] } | { type: 'end' };

export interface Summary {
  readings: number;
  bytes: number;
  prbSum: number;
  prbCount: number;
  incidents: Incident[];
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

function summarise(): Summary {
  const summary: Summary = { readings: 0, bytes: 0, prbSum: 0, prbCount: 0, incidents: [] };
  const bySite = new Map<string, Incident[]>();

  for (const [cellId, { siteId, vendor, readings }] of cells) {
    let previous: number | null = null;
    const downTimes: number[] = [];

    // rows can arrive late, so sort into time order first
    for (const [time, r] of [...readings].sort((a, b) => a[0] - b[0])) {
      summary.readings++;
      if (r.bytes !== null) {
        summary.bytes += volume(r.bytes, previous);
        previous = r.bytes;
      }
      if (r.prb !== null) {
        summary.prbSum += toPercent(r.prb, vendor);
        summary.prbCount++;
      }
      if (r.down) downTimes.push(time);
    }

    const runs = downRuns(downTimes).map((run) => ({ ...run, siteId, cells: [cellId] }));
    if (runs.length) bySite.set(siteId, [...(bySite.get(siteId) ?? []), ...runs]);
  }

  summary.incidents = [...bySite.values()].flatMap(mergeOverlapping);
  return summary;
}

port.on('message', (message: ToWorker) => {
  if (message.type === 'rows') {
    message.rows.forEach(add);
    port.postMessage({ type: 'ack' });
  } else {
    port.postMessage({ type: 'done', summary: summarise() });
    port.close();
  }
});