RECEIPT: DGP1.eyJ2IjoxLCJyIjoiMjMyMDM4IiwibiI6IkpvYW5uYSBEc291emEiLCJzIjoxNzk3MjI3NTY2NTQ2LCJhIjp7ImExIjoiMjczMjY1IiwiYTIiOiI2ODY3Ni45OSIsImEzIjoiMTgiLCJhNCI6IjQyLjA3IiwiYTUiOiJNSDYzNzItMixNSDkzMzEtMyxNSDQwMzAtMixNSDkzNDktMSxNSDc5NjgtMyIsImE2IjoiNjg2NzguMDgiLCJhNyI6IjE2In0sInQiOnsiYTEiOlsxNzQwMzE0LDE3NDAzMTRdLCJhMiI6WzI4OTMxMDYsMjg5MzEwNl0sImEzIjpbMjkwMjQ0NiwyOTAzMjUyXSwiYTQiOlsyOTA1MjA2LDI5MDc0MTldLCJhNSI6WzQ4MTY3NzgsNDgxNjc3OF0sImE2IjpbNTI1NzU3NSw1MjU3NTc1XSwiYTciOls1MjY4Njg4LDUyNjkxNTBdfSwiY3IiOjQ4Njg0NDgsImciOjkzODgzODB9.5mrz0c

# Night Shift Handover

An operations console showing what happened across 480 mobile cells in 48 hours.

**Live:** https://night-shift-handover-gilt.vercel.app/

## Features
- Status wall for every cell (healthy, outage, sleeping, planned, not reporting)
- Charts for average load, cells down, cell status and longest incidents
- Sleeping cell suspects compared with the previous day
- Load heatmap and filterable incident table

## How to run
Needs Node 20+. Put `kpi_5min.csv`, `kpi_late.csv`, `cells.csv` and `maintenance.csv` in `data/`.

    npm install
    npx tsx pipeline/main.ts 4                     # main feed, 4 workers
    npx tsx pipeline/main.ts 4 data/kpi_late.csv   # with late rows
    npm run dev                                    # console

## How it works
- The file is streamed and batched to worker threads, grouped by site.
- Duplicates are removed (highest `ingest_seq` wins) and rows are sorted by time.
- Sleeping cell: available, but under 5% of the previous day's traffic for an hour or more.
- Change request: late rows use the same dedupe, and incidents need 3 down intervals.

## Data dictionary error
The dictionary says BRAVO sends `prb_util` as a 0-1 ratio. In the data it is CHARLIE
(max 0.995; ALPHA and BRAVO reach 99.5). The pipeline multiplies CHARLIE values by 100.

## Performance (278,726 rows)
| Workers | Seconds | Rows/second |
|---|---|---|
| 1 | 0.72 | 386,501 |
| 4 | 0.70 | 397,622 |

## Limitations
- State is held in memory, so a new run reads the main feed again.
- The console shows a precomputed result file, not live data.
- The average load chart is estimated from 10% load bands.