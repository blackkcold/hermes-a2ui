# Architecture

## Flow

```
model ──a2ui_present(spec)──▶ gateway half: schema check → semantic check → store(id, revision)
                                        │                                  └─▶ returns {ok, id, markdown}
                                        ▼
        reply text:  ::a2ui{id="…"}  (Desktop / Webapp)
                     Markdown table  (CLI / TUI / messaging)
                                        │
   desktop half: parse id → GET /api/plugins/hermes-a2ui/boards/<id> → render with host components
```

Fallbacks and robustness:

- **missed directive** — if the model drew a board but forgot the `::a2ui{id}` line, the
  `transform_llm_output` hook appends it (output only; the prompt is never touched).
- **in-place update** — presenting the same `surfaceId` again bumps `revision` and replaces the
  board in place; the last 3 revisions are kept.
- **fixable rejection** — `{ok:false, errors:[{path,msg}], hint:"…"}` so the model can correct itself.

## Budgets (hard)

| Item | Budget |
|---|---|
| components in the catalog | 17 |
| tools | 2 (`a2ui_present`, `a2ui_guide`) |
| transcript directive | 1 (`::a2ui{id="…"}`, ≤64 chars, never a payload) |
| desktop half | ≤64 KB, single ESM, zero dependencies (61 KB today) |
| code | ≤2800 lines (gateway ~850 / desktop ~1250 / tests ~650) |
| storage | ≤64 KB per board, 3 revisions |
| surface limits | 60 components · depth 32 · table 12 cols × 500 rows · text 1200 chars |
| processes / cron / network | 0 / 0 / 0 |

## Storage

`<HERMES_HOME>/plugin-data/hermes-a2ui/boards/<id>.json` — one file per board, revision history
capped at 3, nothing else on disk.

## Desktop half

- `desktop/plugin.js` — one ESM module; imports only `@hermes/plugin-sdk`, `react`,
  `react/jsx-runtime`. Registers the transcript directive `a2ui`; `data.render` receives
  untrusted `attrs`, validates the id against `^[a-z0-9][a-z0-9_-]{0,48}$`, then fetches
  `ctx.rest('/boards/<id>')`.
- `dashboard/manifest.json` + `dashboard/plugin_api.py` — the gateway route behind `ctx.rest`
  (`/api/plugins/hermes-a2ui/boards/<id>`), read-only and slug-checked (404 otherwise). It sits
  behind the dashboard sign-in gate, so an SSH-attached Desktop (no dashboard cookie) uses the
  gateway socket instead: `__init__.py` registers `ctx.register_rpc("board", …)` →
  `plugin.hermes-a2ui.board`; `desktop/plugin.js` asks RPC first and falls back to `ctx.rest`.
- Layout & responsiveness: the surface is a CSS container (`container-type: inline-size`,
  `@container a2`), so components adapt to the chat column, not the window. Wide (≥560px):
  Timeline and StepFlow lay out horizontally (rail + arrow connectors), short Lists split into
  two columns, wide table cells breathe. Narrow (≤520px): rows stack, those same components fall
  back to the vertical arrangement, BarSeries/Bar labels shrink. No JS measurement, no layout
  shift; browsers without container queries simply get the vertical default.
- Structural conveniences: a Card holding 2+ Stats renders them as an equal-width KPI row; a
  Column made only of Cards becomes a 2-column grid once the surface is ≥760px; tables with more
  than 10 rows get a 340px scroll box with a sticky header, and any horizontally scrolling table
  fades at the clipped edge (scroll listener toggles `fade-l` / `fade-r`).
- Flow language: StepFlow markers are 22px state circles (✓ done, ✗ blocked, – skipped, the step
  number while active/pending) joined by 2px connectors coloured from the step's state with
  chevron heads; the horizontal Timeline shows mono time labels above a 2px tone-tinted track
  with 10px dots (square for spans) and labels/badges below. Both collapse to the vertical
  arrangement under 560px, and the vertical Timeline reserves an 88px time column so ranges like
  `10:00–11:30` never truncate.
- Surface presets: `surface.style` ∈ `compact` (default), `tonal`, `dashboard`; each is a small
  CSS override block on `.a2-surface.style-*`, whitelisted in `BoardView`.
- Component extras: `Stat.deltaTone` colours the delta; `Timeline` items may carry a `badge`
  (also rendered in the Markdown fallback); `NodeGraph` is an orthogonal flowchart: uniform node
  boxes in rank columns/rows, every edge gets its own anchor slot on the node border (spread by
  the other end's order, so parallel edges stay apart), forward edges elbow inside the rank gap
  on per-edge lanes, edges that skip a rank run on a top lane, back edges run on lanes
  below (LR) or right (TB), same-rank edges wrap around, self loops sit low on the right side;
  labels sit on their own edge's run and slide sideways to clear other labels, edges and nodes;
  arrowheads are polygons in user units sitting exactly on the node border (not SVG markers,
  whose size and anchor track stroke-width); the viewBox is the bounding box of everything drawn.
- Charts: `TrendLine` draws a responsive plot (percent coordinates, `vector-effect:
  non-scaling-stroke`) with round-number y ticks + gridlines in an HTML gutter, optional x labels
  from `labels`, band/baseline, clipped series and single-point dots — nothing overflows the
  box. `NodeGraph` is an SVG with real arrows: layered by `rank` (TB or LR), edge labels, blocked
  edges dashed red, back edges curved outside, node shapes (terminal pill, decision square,
  store dashed). `StepFlow` connectors carry the step's own state colour and an arrowhead.
- Styling uses only host tokens (`--ui-text-*`, `--ui-stroke-*`, `--ui-bg-*`, `--ui-accent`,
  `--ui-green/red/blue/status-warning`) — no literal colors, so every skin and light/dark theme
  follows automatically.
- `tests/desktop/run.mjs` renders every example surface through `react-dom/server` against a
  stubbed SDK; `tests/desktop/preview.mjs` writes standalone pages with the host's tokens for
  a headless overflow check at 960 / 750 / 480 px in both themes.
- `examples/good/*.json` are the reference surfaces; `examples/bad/*.json` each trigger one
  documented validation error. Every good surface has a Markdown golden under `tests/golden/`.

## Milestones

| Stage | Deliverable | Acceptance |
|---|---|---|
| **M0** | repo, manifest, catalog, generated schema, CI, docs | `hermes plugins validate` passes; CI green |
| **M1** | gateway half: validation, store, Markdown fallback, both tools | 3 good surfaces pass, 6 bad ones rejected, Markdown golden matches |
| **M2** | desktop half: 17-component renderer using host tokens + REST route | renders in Desktop; no overflow at 960/750 px in both themes |
| M3 | in-place revision, missed-directive fallback, `a2ui_guide` | re-presenting an id replaces it; a missing directive is still shown |
| M4 | README disclosure + catalog submission PR | catalog entry passes CI, installable via `hermes plugins install` |
