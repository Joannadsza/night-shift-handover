// Sleeping cell: available, but carrying almost nothing at a time when it was busy yesterday.
import { INTERVAL_MS } from './rules.ts';

export const DAY_MS = 24 * 60 * 60 * 1000;
const QUIET_RATIO = 0.05; // below 5% of yesterday's volume in the same slot
const BUSY_BYTES = 20_000_000; // yesterday must have carried at least 20 MB
const MIN_SLOTS = 12; // at least 1 hour of evidence

export interface Sample {
  volume: number | null; // null when the previous interval is missing
  down: boolean;
}

export interface Suspect {
  cellId: string;
  start: number;
  end: number;
  slots: number;
  todayBytes: number;
  yesterdayBytes: number;
}

export function findSleeping(cellId: string, samples: Map<number, Sample>): Suspect[] {
  const found: Suspect[] = [];
  let run: Suspect | null = null;

  const close = () => {
    if (run && run.slots >= MIN_SLOTS) found.push(run);
    run = null;
  };

  for (const [time, today] of samples) {
    const yesterday = samples.get(time - DAY_MS);
    // missing data is no evidence either way, so it does not break a run
    if (today.volume === null || !yesterday || yesterday.volume === null) continue;

    const asleep =
      !today.down && yesterday.volume >= BUSY_BYTES && today.volume < yesterday.volume * QUIET_RATIO;
    if (!asleep) {
      close();
      continue;
    }
    run ??= { cellId, start: time, end: time, slots: 0, todayBytes: 0, yesterdayBytes: 0 };
    run.end = time + INTERVAL_MS;
    run.slots++;
    run.todayBytes += today.volume;
    run.yesterdayBytes += yesterday.volume;
  }
  close();
  return found;
}
