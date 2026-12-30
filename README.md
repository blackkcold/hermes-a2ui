# hermes-a2ui — native generative UI for Hermes Agent

**A lightweight, read-only A2UI (Agent-to-User Interface) plugin for Hermes Agent.** It renders structured JSON as native cards, charts, tables, timelines and flowcharts in Hermes Desktop and the Webapp, with readable Markdown fallback in CLI/TUI and messaging. No skill or core patch required.

[Install / 安装](#install) · [Agent tool guide / 调用](#agent-tool-guide) · [Examples](examples/good) · [Limitations](#non-goals-deliberately-not-built)

**中文**：Hermes Agent 的轻量生成式 UI 插件。让智能体用结构化 JSON 生成只读的原生卡片、图表、表格、时间轴和流程图；桌面与网页显示原生组件，CLI/TUI 和微信等消息端回退为 Markdown。无需改 Hermes 内核；不是交互式表单、自动化任务调度或第三方 BI 服务。

> Core goal of this project: *lightest but complete.* Pure plugin, no core changes, the model
> sends JSON only, the plugin validates it and draws it with the app's own components, and the
> same surface still reads as Markdown on every other surface.

Status: **v0.7.4** — both halves work end to end. The gateway half validates, stores and renders
Markdown; the desktop half registers `::a2ui{id="…"}` and draws all 17 components with the host's
tokens (`desktop/plugin.js`, ~61 KB, zero dependencies), fed by the
`plugin.hermes-a2ui.board` RPC over the gateway socket (REST fallback).
The component set comes from a 154-scenario survey across four domains — see
[`docs/RESEARCH-scenarios.md`](docs/RESEARCH-scenarios.md).

![all 17 components](docs/screenshot.png)

## Use cases / 使用场景

- **Metrics and trends:** a read-only KPI card or chart for an analysis summary, using data you supply.
- **Compare options:** show a concise comparison table in Desktop and the same readable information in CLI or messaging.
- **Explain a sequence:** present a timeline or directed graph to make a proposed workflow easier to understand, without running the workflow, changing data or calling external services.

适用于指标趋势、方案对比、流程解释等需要结构化呈现的 Agent 回复。不需要为了看表格而另开网页，也不会为你执行图里的流程。

## What it renders

| Surface | What you see |
|---|---|
| Hermes Desktop / Webapp | an inline native panel — theme, type size and number format follow the host |
| CLI / TUI | a Markdown table, never a raw directive |
| Messaging (WeChat, push) | the same Markdown text |

### Surface style presets

The surface envelope takes an optional `style`:

| `style` | Look | When |
|---|---|---|
| `compact` (default) | accent-tinted cards, hairline headers, tight rhythm; KPI stats auto-row inside a Card; card-only columns become a 2-column grid on wide surfaces | dense reports |
| `tonal` | same palette, more air: larger radius, padding, 28px numbers | friendly summaries |
| `dashboard` | uppercase micro labels, tabular monospace figures, 30px numbers, thin borders, zebra tables | ops / metrics |

Component-level extras: `Stat.deltaTone` colours the delta explicitly (`ok|warn|danger|muted`);
`Timeline` items accept an optional `badge`; tables over 10 rows scroll with a sticky header and
edge fades when they also overflow horizontally; `NodeGraph` handles LR direction, parallel edges
and self loops.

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

The [plugin manifest](plugin.yaml) declares Hermes **1.1.0 or newer**. This is an independent project, not the Hermes core or a bundled official plugin. Check the source owner before enabling it.

Gateway half (on the machine/profile running Hermes):

```sh
hermes plugins install blackkcold/hermes-a2ui
```

Desktop half: **Capabilities → Plugins → Install from Git**, using the exact source:

```text
https://github.com/blackkcold/hermes-a2ui
```

Alternatively, copy [desktop/plugin.js](desktop/plugin.js) into `~/.hermes/desktop-plugins/hermes-a2ui/plugin.js` on the machine running the app. Review the host's install and activation prompts; a direct source installation is not the same as a reviewed Marketplace listing. Enable both halves where you want rich Desktop panels. The gateway alone supplies Markdown.

中文：确认源仓库为 `blackkcold/hermes-a2ui`，在 Hermes 主机安装 gateway 插件，再在 Desktop 的 Capabilities → Plugins → Install from Git 选择该仓库，或按上面的本地路径安装桌面组件。只有 gateway 时也可获得 Markdown，不需要配置额外 API Key。

## Agent tool guide

Once the Hermes plugin is installed and enabled, the two declared tools are:

- `a2ui_guide`: call without arguments to inspect the catalog, or with `{"component":"Table"}` for a component's supported fields and limits.
- `a2ui_present`: pass a JSON surface as `{"spec": { ... }}`. Start with a known-good [trend sample](examples/good/trend-check.json) or [all components](examples/good/all-components.json). Valid data is stored in the plugin's local board directory and the tool returns its ID, revision and Markdown; rejected data is not stored.

The Desktop reply can reference the returned ID as `::a2ui{id="…"}`; for CLI/TUI/messaging, use the returned Markdown instead. Refer to the [catalog](catalog.json) and [schema](schema.json) for the exact contract. These tools do not constitute an external MCP server or perform real data retrieval. The plugin itself requires no provider key or external service; the Hermes model used to produce a response has its own inference costs and permissions.

For agent discovery use the exact repository above; it includes both `plugin.yaml` and `desktop/plugin.js`. A same-named repository is not a substitute.

## Development

    python3 tools/gen_schema.py --check     # catalog.json -> schema.json must be in sync
    python3 -m unittest discover -s tests -v
    npm install && node tests/desktop/run.mjs     # desktop half contract (React SSR)
    node tests/desktop/preview.mjs /tmp/a2ui-preview  # standalone pages for a visual check

[MITNC-1.0 (MIT + NO CLAUDE)](LICENSE). This is a source-available license, not an OSI-approved open-source license. It applies to project-owned material in the current source; earlier valid grants for previously received versions and third-party terms remain unchanged. Tool compatibility does not grant permission to excluded parties.
