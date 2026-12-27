# Principles

1. **No core patches.** Only the published plugin API; the desktop half is one ESM file.
2. **The model sends data, never markup.** No HTML, no JS, no SVG, no event handlers. Every
   string reaches the DOM through `textContent`.
3. **The catalog is the contract.** `catalog.json` is the single source of truth; `schema.json`
   is generated from it and CI fails when they drift.
4. **Zero network, zero telemetry, zero background jobs.**
5. **Zero prompt injection.** No system-prompt rules, no `pre_llm_call` hooks. Token economy comes
   from `a2ui_guide(component)` instead of a bloated tool schema.
6. **Visuals belong to the host.** No invented colors, sizes or radii: tokens and components only.
7. **Reject without writing.** A surface that fails validation writes nothing and returns a
   structured error the model can fix.
8. **Every limit is bounded.** Component count, depth, rows, columns, characters, payload bytes —
   exceeding a limit is a rejection, never a silent truncation.
9. **One spec, two renderings.** The panel and the Markdown fallback come from the same data;
   neither is ever written by hand.
10. **Uninstall leaves nothing behind.** All state lives under `plugin-data/hermes-a2ui/`.
