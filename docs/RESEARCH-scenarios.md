# Scenario research — why these components exist

Four independent surveys enumerated how Hermes answers should look on the desktop, one per
domain: **ops/engineering (30 scenarios)**, **data analysis & comparison (34)**,
**time / process / structure (42)**, **personal finance & life decisions (48)** — **154 in total**.

Each survey checked every scenario against the 12-component catalog and reported which visual
primitive was missing, how often, and which two were worth adding first.

## Adoption

| Added (catalog v2) | Coverage / votes | Covers |
|---|---|---|
| **TrendLine** — sparkline + series, band, baseline, markers | top-2 in 3 of 4 surveys (12/34 · 6 hard gaps · 4/30) | KPI sparklines, p95 latency, disk growth, price/portfolio history, sleep & weight trends, threshold breaches |
| **BarSeries** — simple / stacked / stacked100 / grouped, sort, values, threshold | #1 in finance, #2 in analysis (9/34 · 9 scenarios · 7 categories) | budget composition, 100% share, rebalancing drift, Top-N ranking, histograms, grouped metric comparison |
| **Timeline** — point & span items, lanes, `now` marker | #1 in time/process (12 scenarios), 4/30 ops, 4 finance | day plans, Gantt/roadmaps, incident review timelines, subscription due dates, policy periods, request waterfalls |
| **StepFlow** — ordered steps with status | #1 in ops (9/30 incl. gantt-like flows) | release state machine, blue/green cutover, patch rollout, fallback chains, CI stages, runbooks |
| **NodeGraph** — layered graph, model-declared `rank` | #2 in time/process (15 scenarios) | state machines, flowcharts, decision trees, org charts, service topology, dependency graphs, data lineage |

Also adopted as **field-level** extensions instead of new components (cheaper, same coverage):

- `Table.columns[].best: "high" | "low"` — highlight the winning cell (scenario A1/A7)
- `Table` cell objects already support `{text, tone}` / `{badge}` — matrix ✓/✗ rows are expressed
  as badge cells (no separate `Matrix` component)

## Rejected / deferred

| Candidate | Why not now |
|---|---|
| Gauge (value inside ranges) | 5 hard gaps but every one can be approximated by BarSeries `[value, remainder]` + Badge |
| Heatmap | 2 scenarios in analysis, low frequency |
| CalendarGrid, Sequence (swimlanes), Waterfall, Scatter, Treemap, Funnel, Donut | ≤2 scenarios each; donut is covered by `stacked100` |
| DeltaBadge, CellState, KeyValue, ProgressRing | expressible as Badge/Table/Bar fields — no new component |
| ChartScaffold (axes/ticks/legend) | shared helper, not a block: axes live inside TrendLine/BarSeries/Timeline |

## Budget consequence

The earlier 16-component plan counted `ProgressRing` and `KeyValue`; both are covered by
BarSeries (`[used, left]`) and Table. The v1 catalog is **17 components**: the original 12 reading
blocks + these 5. Every further addition must displace an existing one or wait for a second
independent demand.
