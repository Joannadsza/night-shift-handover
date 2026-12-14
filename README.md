RECEIPT: (add at the end)
# Night Shift Handover
## Data dictionary error
The dictionary says BRAVO sends `prb_util` as a 0-1 ratio. In the data it is CHARLIE
(max 0.995; ALPHA and BRAVO both reach 99.5). The pipeline multiplies CHARLIE values by 100.
## How to run
Needs Node 20+. Put `kpi_5min.csv`, `cells.csv` and `maintenance.csv` in `data/`.

    npm install
    npx tsx pipeline/main.ts 4    # argument = number of workers

## Performance (278,726 rows)
| Workers | Seconds | Rows/second |
|---|---|---|
| 1 | 0.72 | 386,501 |
| 4 | 0.70 | 397,622 |

Four workers give little gain: the main thread's line parsing and message passing are the likely bottleneck.
## Change request
    npx tsx pipeline/main.ts 4 data/kpi_late.csv

- Late rows go through the same dedupe (highest ingest_seq wins), on top of the state from the main feed.
- Incidents now need 3 down intervals (`MIN_DOWN_INTERVALS` in `rules.ts`).
- Limitation: state is held in memory and not checkpointed, so a new run reads the main feed again.