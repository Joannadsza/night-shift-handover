import { createReadStream, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { Worker } from 'node:worker_threads';
import { BYTES_PER_GB, INTERVAL_MS, isPlanned, type Span } from './rules.ts';
import type { Row, Summary, ToWorker } from './worker.ts';

const WORKERS = Number(process.argv[2] ?? 4);
// extra files (late data) are applied on top of the state built from the main feed
const FILES = ['data/kpi_5min.csv', ...process.argv.slice(3)];
const BATCH_SIZE = 2000;
const MAX_IN_FLIGHT = 4; // back-pressure: unprocessed batches per worker

function readCsv(path: string): string[][] {
  return readFileSync(path, 'utf8').trim().split(/\r?\n/).slice(1).map((l) => l.split(','));
}

const cellInfo = new Map(
  readCsv('data/cells.csv').map(([cellId, siteId, , vendor]) => [cellId, { siteId, vendor }]),
);

const windows = new Map<string, Span[]>();
const fromIst = (value: string) => Date.parse(`${value.replace(' ', 'T')}:00+05:30`);
for (const [, siteId, , start, end] of readCsv('data/maintenance.csv')) {
  const span = { start: fromIst(start), end: fromIst(end) };
  windows.set(siteId, [...(windows.get(siteId) ?? []), span]);
}

function createWorker() {
  const worker = new Worker(new URL('./worker.ts', import.meta.url));
  let inFlight = 0;
  let resume: (() => void) | undefined;

  const summary = new Promise<Summary>((resolve, reject) => {
    worker.on('error', reject);
    worker.on('message', (message) => {
      if (message.type === 'done') return resolve(message.summary);
      inFlight--;
      resume?.();
    });
  });

  return {
    summary,
    batch: [] as Row[],
    post: (message: ToWorker) => worker.postMessage(message),
    async flush() {
      if (!this.batch.length) return;
      this.post({ type: 'rows', rows: this.batch });
      this.batch = [];
      if (++inFlight >= MAX_IN_FLIGHT) await new Promise<void>((r) => (resume = r));
    },
  };
}

// all cells of a site must go to the same worker so incidents can be merged
function shardOf(siteId: string): number {
  let hash = 0;
  for (const char of siteId) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash % WORKERS;
}

const startedAt = performance.now();
const workers = Array.from({ length: WORKERS }, createWorker);
let rows = 0;
let start = Infinity;
let end = -Infinity;


for (const file of FILES) {
  const input = createInterface({ input: createReadStream(file), crlfDelay: Infinity });
  let isHeader = true;

  for await (const line of input) {
    if (isHeader || !line) {
      isHeader = false;
      continue;
    }
    const [seq, ts, cellId, bytes, prb, , , , availSec] = line.split(',');
    const info = cellInfo.get(cellId);
    if (!info) continue;
    rows++;

    const time = Date.parse(ts);
    start = Math.min(start, time);
    end = Math.max(end, time);

    const worker = workers[shardOf(info.siteId)];
    worker.batch.push({
      cellId,
      ...info,
      time,
      reading: {
        seq: Number(seq),
        bytes: bytes ? Number(bytes) : null,
        prb: prb ? Number(prb) : null,
        down: availSec === '0',
      },
    });
    if (worker.batch.length >= BATCH_SIZE) await worker.flush();
  }
}

for (const worker of workers) {
  await worker.flush();
  worker.post({ type: 'end', start, slots: (end - start) / INTERVAL_MS + 1 });
}
const summaries = await Promise.all(workers.map((w) => w.summary));
const seconds = (performance.now() - startedAt) / 1000;

const sum = (pick: (s: Summary) => number) => summaries.reduce((total, s) => total + pick(s), 0);
const incidents = summaries
  .flatMap((s) => s.incidents)
  .map((i) => ({ ...i, planned: isPlanned(i, windows.get(i.siteId) ?? []) }))
  .sort((a, b) => a.start - b.start);

const answers = {
  cleanReadings: sum((s) => s.readings),
  totalTrafficGb: (sum((s) => s.bytes) / BYTES_PER_GB).toFixed(2),
  unplannedIncidents: incidents.filter((i) => !i.planned).length,
  meanPrb: (sum((s) => s.prbSum) / sum((s) => s.prbCount)).toFixed(2),
};

const suspects = summaries
  .flatMap((s) => s.suspects)
  .sort((a, b) => b.yesterdayBytes - a.yesterdayBytes);
const timelines = Object.assign({}, ...summaries.map((s) => s.timelines));

mkdirSync('public', { recursive: true });
writeFileSync('public/results.json', JSON.stringify({ start, answers, incidents, suspects, timelines }));

console.log(answers);
console.table(
  suspects.map((s) => ({
    cell: s.cellId,
    fromUtc: new Date(s.start).toISOString().slice(5, 16),
    hours: ((s.end - s.start) / 3_600_000).toFixed(1),
    todayGb: (s.todayBytes / BYTES_PER_GB).toFixed(3),
    yesterdayGb: (s.yesterdayBytes / BYTES_PER_GB).toFixed(3),
  })),
);
console.log({ workers: WORKERS, rows, seconds: seconds.toFixed(2), rowsPerSecond: Math.round(rows / seconds) });