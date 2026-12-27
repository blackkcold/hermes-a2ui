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
| desktop half | ≤25 KB, single ESM, zero dependencies |
| code | ≤1500 lines (gateway ~500 / desktop ~600 / tests ~400) |
| storage | ≤64 KB per board, 3 revisions |
| surface limits | 60 components · depth 32 · table 12 cols × 500 rows · text 1200 chars |
| processes / cron / network | 0 / 0 / 0 |

## Storage

`<HERMES_HOME>/plugin-data/hermes-a2ui/boards/<id>.json` — one file per board, revision history
capped at 3, nothing else on disk.

## Milestones

| Stage | Deliverable | Acceptance |
|---|---|---|
| **M0** | repo, manifest, catalog, generated schema, CI, docs | `hermes plugins validate` passes; CI green |
| **M1** | gateway half: validation, store, Markdown fallback, both tools | 3 good surfaces pass, 6 bad ones rejected, Markdown golden matches |
| M2 | desktop half: 16-component renderer using host components | renders in Desktop; no overflow at 960/750 px in both themes |
| M3 | in-place revision, missed-directive fallback, `a2ui_guide` | re-presenting an id replaces it; a missing directive is still shown |
| M4 | README disclosure + catalog submission PR | catalog entry passes CI, installable via `hermes plugins install` |
