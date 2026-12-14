import { createReadStream, readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';

// cells.csv is tiny, so reading it whole is fine
const vendorOf = new Map(
  readFileSync('data/cells.csv', 'utf8')
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .map((line) => {
      const [cellId, , , vendor] = line.split(',');
      return [cellId, vendor] as const;
    }),
);

const readings = new Set<string>(); // R1: one per cell per interval
const maxPrb = new Map<string, number>();
let rows = -1; // skips the header in the count

// stream the big file line by line
const lines = createInterface({
  input: createReadStream('data/kpi_5min.csv'),
  crlfDelay: Infinity,
});

for await (const line of lines) {
  rows++;
  if (rows === 0 || !line) continue;

  const [, ts, cellId, , prb] = line.split(',');
  readings.add(`${cellId}|${ts}`);

  if (prb) {
    const vendor = vendorOf.get(cellId) ?? 'UNKNOWN';
    maxPrb.set(vendor, Math.max(maxPrb.get(vendor) ?? 0, Number(prb)));
  }
}

console.log({ rows, cleanReadings: readings.size });
console.log('Max PRB by vendor:', maxPrb);