# hermes-a2ui

**The lightest complete A2UI plugin for Hermes** — a skill-free, core-patch-free way for the
agent to answer with a real interface instead of a paragraph.

> Core goal of this project: *lightest but complete.* Pure plugin, no core changes, the model
> sends JSON only, the plugin validates it and draws it with the app's own components, and the
> same surface still reads as Markdown on every other surface.

Status: **M1** — the gateway half works: `a2ui_present` validates a surface against
`catalog.json`, stores it as a revisioned board under `<HERMES_HOME>/plugin-data/hermes-a2ui/boards/`
and returns the Markdown fallback. Next: the desktop half (M2, `::a2ui{id="…"}` renderer).
The component set comes from a 154-scenario survey across four domains — see
[`docs/RESEARCH-scenarios.md`](docs/RESEARCH-scenarios.md).

## What it will do

| Surface | What you see |
|---|---|
| Hermes Desktop / Webapp | an inline native panel — theme, type size and number format follow the host |
| CLI / TUI | a Markdown table, never a raw directive |
| Messaging (WeChat, push) | the same Markdown text |

## Non-goals (deliberately not built)

No interaction (no forms, sliders, buttons that call tools), no background jobs, no network
requests, no telemetry, no SQLite, no sidebar pages, no export pipeline, no third-party chart
libraries. If you want those, use `hermes-genui` or `atlas-intelligent-ui`.

## Principles

Ten rules, all in [`docs/PRINCIPLES.md`](docs/PRINCIPLES.md). The short version: no core patches ·
model sends data, never HTML/JS · catalog is the contract · zero network · zero prompt injection ·
visuals come from the host · reject without writing · every limit is bounded · one spec, two
renderings · uninstall leaves nothing behind.

## Install (once M1 lands)

    hermes plugins install blackkcold/hermes-a2ui          # gateway half
    # then, in Desktop: Capabilities → Plugins → Install from Git (desktop half)

## Development

    python3 tools/gen_schema.py --check     # catalog.json -> schema.json must be in sync
    python3 -m unittest discover -s tests -v

MIT licensed.
