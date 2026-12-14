import type { Incident } from '../pipeline/rules.ts';
import type { Suspect } from '../pipeline/sleeping.ts';

export type { Suspect };
export type ReportedIncident = Incident & { planned: boolean };

export interface Results {
  start: number;
  answers: { cleanReadings: number; totalTrafficGb: string; unplannedIncidents: number; meanPrb: string };
  incidents: ReportedIncident[];
  suspects: Suspect[];
  timelines: Record<string, string>;
}
