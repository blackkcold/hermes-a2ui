# hermes-a2ui

**The lightest complete A2UI plugin for Hermes** — a skill-free, core-patch-free way for the
agent to answer with a real interface instead of a paragraph.

> Core goal of this project: *lightest but complete.* Pure plugin, no core changes, the model
> sends JSON only, the plugin validates it and draws it with the app's own components, and the
> same surface still reads as Markdown on every other surface.

Status: **M2** — both halves work. The gateway half validates, stores and renders Markdown; the
desktop half registers `::a2ui{id="…"}` and draws all 17 components with the host's tokens
(`desktop/plugin.js`, ~43 KB, zero dependencies), fed by `plugin.hermes-a2ui.board` over the
gateway socket (REST fallback).
Next: M3 (in-place revision on re-present, missed-directive fallback hook).
The component set comes from a 154-scenario survey across four domains — see
[`docs/RESEARCH-scenarios.md`](docs/RESEARCH-scenarios.md).

![all 17 components](docs/screenshot.png)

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

## Install

    hermes plugins install blackkcold/hermes-a2ui          # gateway half
    # Desktop half: Capabilities → Plugins → Install from Git (or copy desktop/plugin.js
    # into ~/.hermes/desktop-plugins/hermes-a2ui/plugin.js on the machine running the app)

## Development

    python3 tools/gen_schema.py --check     # catalog.json -> schema.json must be in sync
    python3 -m unittest discover -s tests -v
    npm install && node tests/desktop/run.mjs     # desktop half contract (React SSR)
    node tests/desktop/preview.mjs /tmp/a2ui-preview  # standalone pages for a visual check

MIT licensed.
