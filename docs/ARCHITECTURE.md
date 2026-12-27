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
| desktop half | ≤32 KB, single ESM, zero dependencies (32 KB today) |
| code | ≤1500 lines (gateway ~500 / desktop ~600 / tests ~400) |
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
- Styling uses only host tokens (`--ui-text-*`, `--ui-stroke-*`, `--ui-bg-*`, `--ui-accent`,
  `--ui-green/red/blue/status-warning`) — no literal colors, so every skin and light/dark theme
  follows automatically.
- `tests/desktop/run.mjs` renders every example surface through `react-dom/server` against a
  stubbed SDK; `tests/desktop/preview.mjs` writes standalone pages with the host's tokens for
  a headless overflow check at 960 / 750 px in both themes.

## Milestones

| Stage | Deliverable | Acceptance |
|---|---|---|
| **M0** | repo, manifest, catalog, generated schema, CI, docs | `hermes plugins validate` passes; CI green |
| **M1** | gateway half: validation, store, Markdown fallback, both tools | 3 good surfaces pass, 6 bad ones rejected, Markdown golden matches |
| **M2** | desktop half: 17-component renderer using host tokens + REST route | renders in Desktop; no overflow at 960/750 px in both themes |
| M3 | in-place revision, missed-directive fallback, `a2ui_guide` | re-presenting an id replaces it; a missing directive is still shown |
| M4 | README disclosure + catalog submission PR | catalog entry passes CI, installable via `hermes plugins install` |
