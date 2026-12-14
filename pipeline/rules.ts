// Pure business rules (R3-R7). A rule change should only touch this file.

export const INTERVAL_MS = 5 * 60 * 1000;
export const BYTES_PER_GB = 1_000_000_000;
const MIN_DOWN_INTERVALS = 2;
const RATIO_VENDOR = 'CHARLIE'; // sends PRB as 0-1, unlike the data dictionary says

export interface Reading {
  seq: number;
  bytes: number | null;
  prb: number | null;
  down: boolean;
}

export interface Span {
  start: number; // epoch ms, inclusive
  end: number; // epoch ms, exclusive
}

export interface Incident extends Span {
  siteId: string;
  cells: string[];
}

export function toPercent(prb: number, vendor: string): number {
  return vendor === RATIO_VENDOR ? prb * 100 : prb;
}

// R3: difference from the previous reading; a lower value means a restart
export function volume(current: number, previous: number | null): number {
  if (previous === null) return 0;
  return current < previous ? current : current - previous;
}

// R4 + R5: runs of consecutive down intervals. A missing row breaks the run.
export function downRuns(times: number[]): Span[] {
  const runs: Span[] = [];
  for (const time of times) {
    const last = runs[runs.length - 1];
    if (last && time === last.end) last.end += INTERVAL_MS;
    else runs.push({ start: time, end: time + INTERVAL_MS });
  }
  return runs.filter((r) => r.end - r.start >= MIN_DOWN_INTERVALS * INTERVAL_MS);
}

// R5: overlapping runs on one site count as one incident
export function mergeOverlapping(incidents: Incident[]): Incident[] {
  const merged: Incident[] = [];
  for (const next of [...incidents].sort((a, b) => a.start - b.start)) {
    const last = merged[merged.length - 1];
    if (last && next.start < last.end) {
      last.end = Math.max(last.end, next.end);
      last.cells = [...new Set([...last.cells, ...next.cells])];
    } else {
      merged.push({ ...next });
    }
  }
  return merged;
}

// R6: planned only if fully inside a window for that site
export function isPlanned(incident: Span, windows: Span[]): boolean {
  return windows.some((w) => incident.start >= w.start && incident.end <= w.end);
}
