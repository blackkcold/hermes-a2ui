// hermes-a2ui — desktop half.
//
// Registers the `::a2ui{id="…"}` transcript directive. A board lives in the gateway half
// (plugin-data/hermes-a2ui/boards/<id>.json) and is fetched with ctx.rest; this file only
// draws it with the app's own tokens. No HTML, no network beyond ctx.rest, no literal colors.
//
// Look: compact tonal report — soft accent-tinted cards, hairline section headers, tight rhythm,
// tabular numerals (Material 3 / Apple HIG, report-dense).
import { TRANSCRIPT_DIRECTIVE_AREA, host } from '@hermes/plugin-sdk'
import { useEffect, useRef, useState } from 'react'
import { jsx, jsxs } from 'react/jsx-runtime'

const ID_RE = /^[a-z0-9][a-z0-9_-]{0,48}$/
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace'
const SERIES = ['accent', 'purple', 'cyan', 'orange']

let api = null // ctx.rest, bound in register(ctx)

/* ---------- theme ---------- */

const hue = {
  ok: 'var(--ui-green)',
  warn: 'var(--ui-status-warning)',
  danger: 'var(--ui-red)',
  info: 'var(--ui-blue)',
  accent: 'var(--ui-accent)',
  blue: 'var(--ui-blue)',
  purple: 'var(--ui-purple)',
  cyan: 'var(--ui-cyan)',
  orange: 'var(--ui-orange)',
  yellow: 'var(--ui-yellow)',
  neutral: 'var(--ui-text-tertiary)',
  muted: 'var(--ui-text-tertiary)',
  default: 'var(--ui-text-tertiary)',
}

const tint = (tone, pct) => `color-mix(in srgb, ${hue[tone] || hue.neutral} ${pct}%, transparent)`
const toneColor = (tone, fallback = 'accent') => hue[tone] || hue[fallback]

/* ---------- stylesheet ---------- */

const CSS = `
.a2-surface{display:flex;flex-direction:column;gap:11px;padding:14px;border-radius:18px;border:none;background:transparent;box-shadow:none;color:var(--ui-text-primary);font-size:13px;line-height:1.47;letter-spacing:0.003em;min-width:0;max-width:100%;box-sizing:border-box;-webkit-font-smoothing:antialiased;container-type:inline-size;container-name:a2}
.a2-surface *{box-sizing:border-box}
.a2-text{white-space:pre-wrap;overflow-wrap:anywhere}
.a2-h1{font-size:19px;font-weight:600;letter-spacing:-0.015em;line-height:1.3}
.a2-h2{font-size:16.5px;font-weight:600;letter-spacing:-0.01em;line-height:1.35}
.a2-h3{font-size:13.5px;font-weight:600;letter-spacing:-0.005em}
.a2-caption{font-size:11.5px;color:var(--ui-text-tertiary)}
.a2-mono{font-family:${MONO};font-size:12px}
.a2-muted{font-size:11.5px;color:var(--ui-text-tertiary);font-style:italic}
.a2-col{display:flex;flex-direction:column;gap:8px;min-width:0}
.a2-col-s{gap:5px}
.a2-col-l{gap:13px}
.a2-col.is-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:10px}
.a2-row{display:flex;gap:10px;align-items:stretch;min-width:0}
.a2-row-wrap{flex-wrap:wrap}
.a2-cell{flex:1 1 0;min-width:0;display:flex;flex-direction:column}
.a2-cell>*{flex:1 1 auto;min-width:0}
.a2-cell-fixed{flex:0 0 auto;min-width:0}
.a2-card{display:flex;flex-direction:column;gap:8px;padding:11px 13px;border-radius:16px;background:color-mix(in srgb,var(--ui-accent) 6%,color-mix(in srgb,var(--ui-text-primary) 4%,transparent));border:none;min-width:0}
.a2-card-head{display:flex;align-items:baseline;padding-bottom:6px;border-bottom:1px solid color-mix(in srgb,var(--ui-accent) 8%,var(--ui-stroke-quaternary))}
.a2-card-title{font-size:12.5px;font-weight:600;color:var(--ui-text-secondary);letter-spacing:0.005em}
.a2-card-sub{font-size:11.5px;color:var(--ui-text-tertiary);margin-left:8px}
.a2-badge{display:inline-flex;align-items:center;padding:1px 8px;border-radius:999px;font-size:11px;font-weight:550;line-height:1.6;white-space:nowrap;letter-spacing:0.01em}
.a2-stat{display:flex;flex-direction:column;gap:0;min-width:0}
.a2-stat-label{font-size:11.5px;color:var(--ui-text-tertiary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.a2-stat-row{display:flex;align-items:baseline;min-width:0}
.a2-stat-value{font-size:24px;font-weight:600;letter-spacing:-0.02em;line-height:1.15;font-variant-numeric:tabular-nums}
.a2-stat-unit{font-size:11.5px;color:var(--ui-text-secondary);margin-left:3px}
.a2-stat-delta{font-size:11.5px;font-weight:500;color:var(--ui-text-secondary);margin-left:6px}
.a2-stat-note{font-size:11px;color:var(--ui-text-quaternary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.a2-divider{display:flex;align-items:center;gap:10px;margin:0}
.a2-divider-label{font-size:11px;color:var(--ui-text-quaternary);letter-spacing:0.02em;white-space:nowrap}
.a2-divider-line{flex:1;height:1px;background:var(--ui-stroke-tertiary)}
.a2-seg{display:inline-flex;gap:2px;padding:3px;border-radius:999px;background:color-mix(in srgb,var(--ui-accent) 8%,transparent);align-self:flex-start;max-width:100%;overflow-x:auto}
.a2-seg-btn{border:none;background:transparent;font:inherit;font-size:12px;font-weight:500;color:var(--ui-text-tertiary);padding:3px 11px;border-radius:999px;cursor:pointer;white-space:nowrap;transition:background .15s ease,color .15s ease}
.a2-seg-btn:hover{color:var(--ui-text-primary)}
.a2-seg-btn.is-on{background:var(--ui-bg-elevated,var(--ui-bg-card));color:var(--ui-text-primary);box-shadow:0 1px 2px color-mix(in srgb,var(--ui-text-primary) 12%,transparent)}
.a2-list{margin:0;padding-left:18px;display:flex;flex-direction:column;gap:4px;font-size:13px}
.a2-list.is-dense{gap:3px;font-size:12.5px}
.a2-list li{overflow-wrap:anywhere}
.a2-list li::marker{color:var(--ui-text-quaternary)}
.a2-table-wrap{overflow-x:auto;min-width:0;position:relative}
.a2-table-wrap.is-tall{max-height:340px;overflow-y:auto}
.a2-table-wrap.is-tall thead th{position:sticky;top:0;z-index:1;background:var(--ui-bg-elevated)}
.a2-table-wrap.fade-l{-webkit-mask-image:linear-gradient(to right,transparent,white 18px);mask-image:linear-gradient(to right,transparent,white 18px)}
.a2-table-wrap.fade-r{-webkit-mask-image:linear-gradient(to left,transparent,white 18px);mask-image:linear-gradient(to left,transparent,white 18px)}
.a2-table-wrap.fade-l.fade-r{-webkit-mask-image:linear-gradient(to right,transparent,white 18px,white calc(100% - 18px),transparent);mask-image:linear-gradient(to right,transparent,white 18px,white calc(100% - 18px),transparent)}
.a2-table-caption{font-size:11.5px;color:var(--ui-text-tertiary);margin-bottom:4px}
.a2-table{border-collapse:collapse;width:100%;font-size:12.5px}
.a2-table th{font-size:11px;font-weight:500;color:var(--ui-text-tertiary);text-align:left;padding:0 8px 5px;border-bottom:1px solid var(--ui-stroke-secondary);white-space:nowrap;letter-spacing:0.02em}
.a2-table td{padding:6px 8px;border-bottom:1px solid var(--ui-stroke-quaternary);vertical-align:top;white-space:nowrap;max-width:220px;overflow:hidden;text-overflow:ellipsis}
.a2-table tbody tr:last-child td{border-bottom:none}
.a2-table tbody tr:hover td{background:color-mix(in srgb,var(--ui-text-primary) 3%,transparent)}
.a2-table.is-dense td{padding:4px 8px;font-size:12px}
.a2-table td.is-wide{white-space:normal;max-width:360px}
.a2-num{text-align:right;font-variant-numeric:tabular-nums}
.a2-center{text-align:center}
.a2-table th.a2-num{text-align:right}
.a2-table th.a2-center{text-align:center}
.a2-fig figcaption{display:flex;align-items:baseline;gap:8px}
.a2-unit{margin-left:auto;font-size:11px;color:var(--ui-text-quaternary);font-variant-numeric:tabular-nums;white-space:nowrap}
.a2-best{font-weight:600;color:var(--ui-accent)}
.a2-callout{display:flex;gap:9px;padding:10px 12px;border-radius:14px;border:none;background:color-mix(in srgb,var(--tone) 10%,transparent);min-width:0}
.a2-callout-icon{width:16px;height:16px;flex:0 0 16px;border-radius:999px;display:inline-flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;line-height:1;color:var(--tone);background:color-mix(in srgb,var(--tone) 16%,transparent);margin-top:1px}
.a2-callout-body{min-width:0;display:flex;flex-direction:column;gap:1px}
.a2-callout-title{font-size:12.5px;font-weight:600;color:var(--tone)}
.a2-callout-text{font-size:12.5px;color:var(--ui-text-secondary);white-space:pre-wrap;overflow-wrap:anywhere}
.a2-bar{display:flex;align-items:center;gap:10px;min-width:0}
.a2-bar-label{width:96px;flex:0 0 96px;font-size:12px;color:var(--ui-text-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.a2-bar-track{flex:1;min-width:40px;height:6px;border-radius:999px;background:color-mix(in srgb,var(--ui-text-primary) 7%,transparent);overflow:hidden}
.a2-bar-fill{height:100%;border-radius:999px;background:var(--tone)}
.a2-bar-value{width:70px;flex:0 0 70px;text-align:right;font-size:11.5px;color:var(--ui-text-secondary);font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.a2-fig{margin:0;display:flex;flex-direction:column;gap:6px;min-width:0}
.a2-chart{width:100%;display:block;overflow:visible}
.a2-legend{display:flex;flex-wrap:wrap;gap:5px 12px;font-size:11.5px;color:var(--ui-text-secondary)}
.a2-legend-item{display:inline-flex;align-items:center;gap:5px}
.a2-legend-dot{width:7px;height:7px;border-radius:999px;background:var(--tone)}
.a2-axis{font-size:11px;color:var(--ui-text-quaternary);font-variant-numeric:tabular-nums}
.a2-bs{display:flex;flex-direction:column;gap:6px;min-width:0}
.a2-bs-row{display:flex;align-items:center;gap:10px;min-width:0}
.a2-bs-label{width:96px;flex:0 0 96px;font-size:12px;color:var(--ui-text-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.a2-bs-track{flex:1;min-width:40px;height:8px;border-radius:999px;background:color-mix(in srgb,var(--ui-text-primary) 7%,transparent);display:flex;overflow:hidden;gap:2px}
.a2-bs-seg{height:100%}
.a2-bs-val{width:74px;flex:0 0 74px;text-align:right;font-size:11.5px;color:var(--ui-text-secondary);font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.a2-trend{display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:6px;row-gap:3px;align-items:stretch;min-width:0}
.a2-trend.is-compact{display:block}
.a2-yaxis{position:relative;width:30px}
.a2-yaxis span{position:absolute;right:0;transform:translateY(-50%);font-size:10.5px;line-height:1;color:var(--ui-text-quaternary);font-variant-numeric:tabular-nums;white-space:nowrap}
.a2-plot{position:relative;min-width:0;overflow:hidden;border-radius:4px}
.a2-plot svg{display:block;width:100%;height:100%}
.a2-xaxis{position:relative;height:13px;font-size:10.5px;line-height:1;color:var(--ui-text-quaternary);min-width:0}
.a2-xaxis span{position:absolute;top:0;transform:translateX(-50%);white-space:nowrap;font-variant-numeric:tabular-nums}
.a2-tl{display:flex;flex-direction:column;min-width:0}
.a2-tl-item{display:flex;gap:10px;min-width:0}
.a2-tl-when{width:88px;flex:0 0 88px;text-align:right;font-family:${MONO};font-size:11.5px;color:var(--ui-text-tertiary);padding-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.a2-tl-rail{width:12px;flex:0 0 12px;display:flex;flex-direction:column;align-items:center}
.a2-tl-dot{width:8px;height:8px;border-radius:999px;margin-top:5px;background:var(--tone);box-shadow:0 0 0 3px color-mix(in srgb,var(--tone) 16%,transparent);flex:0 0 auto}
.a2-tl-span{width:8px;height:8px;border-radius:2.5px;margin-top:5px;background:var(--tone);box-shadow:0 0 0 3px color-mix(in srgb,var(--tone) 16%,transparent);flex:0 0 auto}
.a2-tl-line{flex:1;width:1px;background:color-mix(in srgb,var(--tone) 38%,var(--ui-stroke-tertiary));margin:4px 0}
.a2-tl-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0}
.a2-tl-body{flex:1;min-width:0;padding-bottom:12px}
.a2-tl-label{font-size:13px;overflow-wrap:anywhere}
.a2-tl-note{font-size:11.5px;color:var(--ui-text-tertiary)}
.a2-steps{display:flex;flex-direction:column;min-width:0}
.a2-step{display:flex;gap:10px;min-width:0}
.a2-step-rail{width:22px;flex:0 0 22px;display:flex;flex-direction:column;align-items:center}
.a2-step-dot{width:22px;height:22px;border-radius:999px;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:600;line-height:1;flex:0 0 auto;background:color-mix(in srgb,var(--tone) 16%,transparent);color:var(--tone);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--tone) 38%,transparent)}
.a2-step.is-pending .a2-step-dot{background:transparent;color:var(--ui-text-tertiary);box-shadow:inset 0 0 0 1px var(--ui-stroke-secondary)}
.a2-step.is-skipped .a2-step-dot{background:color-mix(in srgb,var(--ui-text-primary) 6%,transparent);color:var(--ui-text-tertiary);box-shadow:none}
.a2-step.is-active .a2-step-dot{box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--tone) 55%,transparent),0 0 0 3px color-mix(in srgb,var(--tone) 16%,transparent)}
.a2-step-line{flex:1;width:2px;background:var(--line,var(--ui-stroke-tertiary));margin:2px 0;position:relative;min-height:12px;border-radius:2px}
.a2-step-line::after{content:'';position:absolute;left:50%;bottom:-4px;transform:translateX(-50%);border-left:4px solid transparent;border-right:4px solid transparent;border-top:5px solid var(--line,var(--ui-stroke-tertiary))}
.a2-step-body{padding-bottom:12px;min-width:0;flex:1}
.a2-step-title{font-size:13px;color:var(--ui-text-primary);overflow-wrap:anywhere}
.a2-step.is-pending .a2-step-title,.a2-step.is-done .a2-step-title{color:var(--ui-text-secondary)}
.a2-step.is-blocked .a2-step-title{color:var(--tone)}
.a2-step-note{font-size:11.5px;color:var(--ui-text-tertiary)}
.a2-step.is-active .a2-step-note{color:var(--tone)}
.a2-step.is-blocked .a2-step-note{color:var(--tone)}
.a2-graph{margin:0;min-width:0}
.a2-graph svg{display:block}
.a2-graph-edge{fill:none;stroke-width:1.4;vector-effect:non-scaling-stroke}
.a2-graph-edge.is-blocked{stroke-dasharray:4 3}
.a2-graph-label{font-size:10.5px;fill:var(--ui-text-secondary);paint-order:stroke;stroke:var(--ui-bg-elevated,transparent);stroke-width:3px;stroke-linejoin:round}
.a2-node-label{font-weight:500}
@container a2 (max-width:520px){
.a2-row{flex-wrap:wrap}
.a2-row>.a2-cell{flex:1 1 100%}
.a2-bar-label{width:76px;flex-basis:76px}
.a2-bs-label{width:76px;flex-basis:76px}
.a2-bs-val{width:64px;flex-basis:64px}
.a2-h1{font-size:17px}
.a2-stat-value{font-size:20px}
.a2-card{padding:10px 11px}
}
@container a2 (min-width:560px){
.a2-list.is-cols{display:block;column-count:2;column-gap:28px}
.a2-list.is-cols li{margin-bottom:5px;break-inside:avoid}
.a2-tl.is-h{flex-direction:row;align-items:stretch;gap:0;overflow-x:auto;padding-bottom:2px}
.a2-tl.is-h .a2-tl-item{flex:1 1 0;min-width:112px;flex-direction:column;gap:4px}
.a2-tl.is-h .a2-tl-when{width:auto;flex:0 0 auto;text-align:left;padding-top:0;font-family:${MONO};font-size:11px}
.a2-tl.is-h .a2-tl-rail{width:100%;flex:0 0 auto;flex-direction:row;align-items:center;min-height:12px}
.a2-tl.is-h .a2-tl-dot{width:10px;height:10px;margin-top:0;box-shadow:0 0 0 3px color-mix(in srgb,var(--tone) 18%,transparent)}
.a2-tl.is-h .a2-tl-span{width:10px;height:10px;border-radius:3px;margin-top:0;box-shadow:0 0 0 3px color-mix(in srgb,var(--tone) 18%,transparent)}
.a2-tl.is-h .a2-tl-line{flex:1;width:auto;height:2px;margin:0 0 0 5px;border-radius:2px;background:color-mix(in srgb,var(--tone) 45%,var(--ui-stroke-tertiary))}
.a2-tl.is-h .a2-tl-body{flex:1 1 auto;padding:0 16px 0 0}
.a2-steps.is-h{flex-direction:row;align-items:flex-start;gap:0}
.a2-steps.is-h .a2-step{flex:1 1 0;min-width:96px;flex-direction:column;gap:0}
.a2-steps.is-h .a2-step-rail{width:100%;flex:0 0 auto;flex-direction:row;align-items:center;height:22px;padding-right:6px}
.a2-steps.is-h .a2-step-line{flex:1;width:auto;height:2px;min-height:0;margin:0 0 0 6px;align-self:center;border-radius:2px}
.a2-steps.is-h .a2-step-line::after{left:auto;right:-5px;bottom:auto;top:50%;transform:translateY(-50%);border-left:6px solid var(--line,var(--ui-stroke-tertiary));border-top:4px solid transparent;border-bottom:4px solid transparent;border-right:none}
.a2-steps.is-h .a2-step-body{padding:8px 16px 0 0}
.a2-table td.is-wide{max-width:520px}
}
@container a2 (min-width:760px){
.a2-col.is-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
}
.a2-surface.style-tonal{gap:14px;padding:16px;border-radius:22px;font-size:13.5px}
.a2-surface.style-tonal .a2-card{padding:14px 18px;border-radius:18px;gap:12px}
.a2-surface.style-tonal .a2-card-title{font-size:13.5px}
.a2-surface.style-tonal .a2-stat-value{font-size:28px}
.a2-surface.style-tonal .a2-seg{padding:4px}
.a2-surface.style-tonal .a2-seg-btn{padding:5px 14px}
.a2-surface.style-tonal .a2-callout{padding:12px 15px;border-radius:16px}
.a2-surface.style-dashboard{gap:12px}
.a2-surface.style-dashboard .a2-card{border:1px solid var(--ui-stroke-tertiary);border-radius:8px;background:transparent;padding:10px 12px}
.a2-surface.style-dashboard .a2-card-head{border-bottom:none;padding-bottom:0}
.a2-surface.style-dashboard .a2-card-title{font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:var(--ui-text-tertiary)}
.a2-surface.style-dashboard .a2-caption,.a2-surface.style-dashboard .a2-table-caption{text-transform:uppercase;letter-spacing:.07em;font-size:10.5px}
.a2-surface.style-dashboard .a2-stat-label{text-transform:uppercase;letter-spacing:.06em;font-size:10.5px}
.a2-surface.style-dashboard .a2-stat-value{font-size:30px}
.a2-surface.style-dashboard .a2-tl-when,.a2-surface.style-dashboard .a2-xaxis,.a2-surface.style-dashboard .a2-yaxis span{font-family:${MONO}}
.a2-surface.style-dashboard .a2-badge{border-radius:4px;font-weight:600}
.a2-surface.style-dashboard .a2-table th{font-size:10.5px;text-transform:uppercase;letter-spacing:.06em}
.a2-surface.style-dashboard .a2-table tbody tr:nth-child(even) td{background:color-mix(in srgb,var(--ui-text-primary) 2.5%,transparent)}
.a2-surface.style-dashboard .a2-step-dot{border-radius:6px}
.a2-surface.style-dashboard .a2-seg{border-radius:6px}
.a2-surface.style-dashboard .a2-seg-btn{border-radius:4px}
.a2-surface.style-dashboard .a2-callout{border-radius:6px}
`

/* ---------- helpers ---------- */

const h = (type, props, ...children) => {
  const { key, ...base } = props || {}
  const config = (kids) => ({ ...base, children: kids })
  if (children.length === 0) return jsx(type, config(undefined), key)
  if (children.length === 1) return jsx(type, config(children[0]), key)
  return jsxs(type, config(children), key)
}

const str = (v) => (v == null ? '' : String(v))
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n))
const GAP_CLASS = { s: ' a2-col-s', m: '', l: ' a2-col-l' }

function node(cid, byId, depth) {
  const c = byId.get(cid)
  if (!c || depth > 40) return null
  const fn = R[c.component]
  return fn ? fn(c, byId, depth) : null
}

function kids(ids, byId, depth) {
  const out = []
  for (const cid of ids || []) {
    const el = node(cid, byId, depth + 1)
    if (el) out.push(jsx(el.type, { ...el.props }, cid))
  }
  return out
}

/* ---------- components ---------- */

const R = {}

R.Text = (c) => {
  const variant = c.variant || 'body'
  const cls = { h1: 'a2-h1', h2: 'a2-h2', h3: 'a2-h3', caption: 'a2-caption', mono: 'a2-mono' }[variant] || ''
  return h('div', { className: 'a2-text' + (cls ? ' ' + cls : ''), style: c.tone ? { color: hue[c.tone] } : undefined }, str(c.text))
}

R.Column = (c, byId, depth) => {
  // A column made only of cards is a card grid: two columns once the surface is wide enough.
  const comps = (c.children || []).map((id) => byId.get(id)).filter(Boolean)
  const grid = comps.length >= 2 && comps.every((k) => k.component === 'Card')
  return h('div', { className: 'a2-col' + (GAP_CLASS[c.gap] ?? '') + (grid ? ' is-grid' : '') }, kids(c.children, byId, depth))
}

R.Row = (c, byId, depth) =>
  h(
    'div',
    { className: 'a2-row' + (c.wrap ? ' a2-row-wrap' : '') },
    (c.children || []).map((cid) => {
      const el = node(cid, byId, depth + 1)
      if (!el) return null
      const grow = (byId.get(cid)?.component || '') !== 'Badge'
      return h('div', { key: cid, className: grow ? 'a2-cell' : 'a2-cell-fixed' }, jsx(el.type, { ...el.props }))
    })
  )

R.Card = (c, byId, depth) => {
  // Two or more Stats are a KPI row: lay them side by side instead of stacking (info density).
  const comps = (c.children || []).map((id) => byId.get(id)).filter(Boolean)
  const statsRow = comps.length > 1 && comps.every((k) => k.component === 'Stat')
  const body = statsRow
    ? h(
        'div',
        { className: 'a2-row' },
        (c.children || []).map((cid) => {
          const el = node(cid, byId, depth + 1)
          return el ? h('div', { key: cid, className: 'a2-cell' }, jsx(el.type, { ...el.props })) : null
        })
      )
    : h('div', { className: 'a2-col' }, kids(c.children, byId, depth))
  return h(
    'section',
    { className: 'a2-card' },
    c.title || c.subtitle
      ? h(
          'div',
          { className: 'a2-card-head' },
          c.title ? h('span', { className: 'a2-card-title' }, str(c.title)) : null,
          c.subtitle ? h('span', { className: 'a2-card-sub' }, str(c.subtitle)) : null
        )
      : null,
    body
  )
}

R.Divider = (c) =>
  h(
    'div',
    { className: 'a2-divider' },
    c.label ? h('span', { className: 'a2-divider-label' }, str(c.label)) : null,
    h('span', { className: 'a2-divider-line' })
  )

function TabsView({ c, byId, depth }) {
  const [active, setActive] = useState(0)
  const tabs = c.tabs || []
  const index = clamp(active, 0, Math.max(0, tabs.length - 1))
  const current = tabs[index] || {}
  return h(
    'div',
    { className: 'a2-col' },
    h(
      'div',
      { className: 'a2-seg', role: 'tablist' },
      tabs.map((tab, i) =>
        h(
          'button',
          {
            key: 'tab' + i,
            type: 'button',
            role: 'tab',
            'aria-selected': i === index,
            className: 'a2-seg-btn' + (i === index ? ' is-on' : ''),
            onClick: () => setActive(i),
          },
          str(tab.title || 'Tab ' + (i + 1))
        )
      )
    ),
    h('div', { className: 'a2-col' }, kids(current.children, byId, depth))
  )
}

R.Tabs = (c, byId, depth) => jsx(TabsView, { c, byId, depth })

const itemText = (item) => (item && typeof item === 'object' ? str(item.text ?? item.label) : str(item))

R.List = (c) => {
  const items = c.items || []
  const cols = items.length >= 4 && items.every((it) => itemText(it).length <= 48)
  return h(
    'ul',
    {
      className: 'a2-list' + (c.dense ? ' is-dense' : '') + (cols ? ' is-cols' : ''),
      style: c.ordered ? { listStyle: 'decimal' } : undefined,
    },
    items.map((item, i) => h('li', { key: i }, itemText(item)))
  )
}

R.Badge = (c) =>
  h('span', { className: 'a2-badge', style: { color: hue[c.tone] || hue.neutral, background: tint(c.tone, 14) } }, str(c.text))

R.Stat = (c) =>
  h(
    'div',
    { className: 'a2-stat' },
    h('div', { className: 'a2-stat-label' }, str(c.label)),
    h(
      'div',
      { className: 'a2-stat-row' },
      h('span', { className: 'a2-stat-value', style: c.tone ? { color: hue[c.tone] } : undefined }, str(c.value)),
      c.unit ? h('span', { className: 'a2-stat-unit' }, str(c.unit)) : null,
      c.delta ? h('span', { className: 'a2-stat-delta', style: c.deltaTone ? { color: hue[c.deltaTone] || undefined } : undefined }, str(c.delta)) : null
    ),
    c.note ? h('div', { className: 'a2-stat-note' }, str(c.note)) : null
  )

const cellText = (cell) => {
  if (cell == null) return ''
  if (typeof cell === 'boolean') return cell ? 'yes' : 'no'
  if (typeof cell === 'object') {
    if (Array.isArray(cell)) return cell.map(cellText).join(' ')
    const pick = cell.text ?? cell.badge ?? cell.mark ?? cell.label ?? cell.value
    return pick == null ? '' : str(pick)
  }
  return str(cell)
}
const cellTone = (cell) => (cell && typeof cell === 'object' && !Array.isArray(cell) ? cell.tone || null : null)

function bestCells(cols, rows) {
  const best = new Set()
  cols.forEach((col, ci) => {
    if (col.best !== 'high' && col.best !== 'low') return
    let target = null
    let targetValue = null
    rows.forEach((row, ri) => {
      const raw = Array.isArray(row) ? row[ci] : row?.[col.key]
      const value = parseFloat(String(cellText(raw)).replace(/,/g, ''))
      if (!Number.isFinite(value)) return
      if (targetValue === null || (col.best === 'high' ? value > targetValue : value < targetValue)) {
        targetValue = value
        target = ci + ':' + ri
      }
    })
    if (target) best.add(target)
  })
  return best
}

function TableWrap({ tall, children }) {
  const ref = useRef(null)
  const [fade, setFade] = useState({ l: false, r: false })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => {
      const l = el.scrollLeft > 1
      const r = el.scrollLeft + el.clientWidth < el.scrollWidth - 1
      setFade((prev) => (prev.l === l && prev.r === r ? prev : { l, r }))
    }
    update()
    el.addEventListener('scroll', update, { passive: true })
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null
    if (ro) ro.observe(el)
    return () => {
      el.removeEventListener('scroll', update)
      if (ro) ro.disconnect()
    }
  }, [])
  return h(
    'div',
    {
      ref,
      className: 'a2-table-wrap' + (tall ? ' is-tall' : '') + (fade.l ? ' fade-l' : '') + (fade.r ? ' fade-r' : ''),
    },
    children
  )
}

R.Table = (c) => {
  const cols = c.columns || []
  const rows = c.rows || []
  const alignCls = (col) => (col.align === 'right' ? ' a2-num' : col.align === 'center' ? ' a2-center' : '')
  const best = bestCells(cols, rows)
  return h(
    'div',
    { className: 'a2-col', style: { gap: 0 } },
    c.caption ? h('div', { className: 'a2-table-caption' }, str(c.caption)) : null,
    h(
      TableWrap,
      { tall: rows.length > 10 },
      h(
        'table',
        { className: 'a2-table' + (c.dense ? ' is-dense' : '') },
        h(
          'thead',
          null,
          h(
            'tr',
            null,
            cols.map((col, ci) =>
              h(
                'th',
                { key: 'h' + ci, className: alignCls(col).trim(), style: col.mono ? { fontFamily: MONO } : undefined },
                str(col.label || col.key)
              )
            )
          )
        ),
        h(
          'tbody',
          null,
          rows.map((row, ri) => {
            const cells = Array.isArray(row) ? row : cols.map((col) => row?.[col.key])
            return h(
              'tr',
              { key: 'r' + ri },
              cols.map((col, ci) => {
                const cell = cells[ci]
                const tone = cellTone(cell)
                const cls = [alignCls(col).trim(), col.width === 'wide' ? 'is-wide' : '', best.has(ci + ':' + ri) ? 'a2-best' : '']
                  .filter(Boolean)
                  .join(' ')
                return h(
                  'td',
                  {
                    key: 'c' + ci,
                    title: cellText(cell),
                    className: cls || undefined,
                    style: {
                      ...(col.mono ? { fontFamily: MONO } : null),
                      ...(tone ? { color: hue[tone] } : null),
                    },
                  },
                  cellText(cell)
                )
              })
            )
          })
        )
      )
    )
  )
}

const CALLOUT_GLYPH = { info: 'i', warn: '!', danger: '×', ok: '✓' }

R.Callout = (c) => {
  const tone = c.tone || 'info'
  return h(
    'div',
    { className: 'a2-callout', style: { '--tone': toneColor(tone, 'info') } },
    h('span', { className: 'a2-callout-icon' }, CALLOUT_GLYPH[tone] || 'i'),
    h(
      'div',
      { className: 'a2-callout-body' },
      c.title ? h('div', { className: 'a2-callout-title' }, str(c.title)) : null,
      h('div', { className: 'a2-callout-text' }, str(c.text))
    )
  )
}

R.Bar = (c) => {
  const max = Number(c.max) > 0 ? Number(c.max) : 100
  const ratio = clamp((Number(c.value) || 0) / max, 0, 1)
  const tone = c.tone || 'accent'
  const shown = c.display || Math.round(ratio * 100) + '%'
  return h(
    'div',
    { className: 'a2-bar', style: { '--tone': toneColor(tone) } },
    c.label ? h('div', { className: 'a2-bar-label' }, str(c.label)) : null,
    h('div', { className: 'a2-bar-track' }, h('div', { className: 'a2-bar-fill', style: { width: (ratio * 100).toFixed(1) + '%' } })),
    h('div', { className: 'a2-bar-value' }, str(shown))
  )
}

const isNum = (v) => typeof v === 'number' && Number.isFinite(v)

/** A 1/2/5-step scale around [lo, hi] so y ticks land on round numbers. */
function niceScale(lo, hi, count = 4) {
  if (!(hi > lo)) hi = lo + 1
  const raw = (hi - lo) / count
  const mag = Math.pow(10, Math.floor(Math.log10(raw)))
  const norm = raw / mag
  const step = (norm >= 5 ? 10 : norm >= 2 ? 5 : norm >= 1 ? 2 : 1) * mag
  const min = Math.floor(lo / step) * step
  const max = Math.ceil(hi / step) * step
  const ticks = []
  const n = Math.round((max - min) / step)
  for (let i = 0; i <= n; i++) ticks.push(+(min + i * step).toFixed(6))
  return { min, max, ticks }
}

const fmtTick = (v) => String(Math.round(v * 100) / 100)

R.TrendLine = (c) => {
  const series = (c.series || []).filter((s) => s && typeof s === 'object')
  const all = series.flatMap((s) => (s.points || []).filter(isNum))
  if (!all.length) return h('div', { className: 'a2-muted' }, 'no data')
  const compact = !!c.compact
  let lo = Math.min(...all)
  let hi = Math.max(...all)
  const band = c.band && isNum(c.band.from) && isNum(c.band.to) ? c.band : null
  if (band) {
    lo = Math.min(lo, band.from, band.to)
    hi = Math.max(hi, band.from, band.to)
  }
  if (isNum(c.baseline)) {
    lo = Math.min(lo, c.baseline)
    hi = Math.max(hi, c.baseline)
  }
  const scale = niceScale(lo, hi, 4)
  const pct = (v) => (1 - (v - scale.min) / (scale.max - scale.min)) * 100
  const labels = Array.isArray(c.labels) ? c.labels : []
  const n = Math.max(1, ...series.map((s) => (s.points || []).length), labels.length)
  const xp = (i) => (n <= 1 ? 50 : (i / (n - 1)) * 100)
  const linePath = (points) => {
    let d = ''
    let open = false
    points.forEach((p, i) => {
      if (!isNum(p)) {
        open = false
        return
      }
      d += (open ? 'L' : 'M') + xp(i).toFixed(2) + ' ' + pct(p).toFixed(2)
      open = true
    })
    return d
  }
  const areaPath = (points) => {
    let first = -1
    let last = -1
    points.forEach((p, i) => {
      if (isNum(p)) {
        if (first < 0) first = i
        last = i
      }
    })
    if (first < 0 || last <= first) return ''
    return linePath(points) + ` L${xp(last).toFixed(2)} 100 L${xp(first).toFixed(2)} 100 Z`
  }
  const plotH = { sm: 44, md: 72, lg: 100 }[c.height] || 72
  const unit = str(c.unit)
  const axisW = clamp(Math.round(Math.max(...scale.ticks.map((t) => fmtTick(t).length)) * 5.9) + 6, 22, 56)
  const tickLabels = labels.length
    ? (() => {
        const k = Math.min(labels.length, 5)
        const out = []
        for (let i = 0; i < k; i++) {
          const idx = k === 1 ? 0 : Math.round((i * (labels.length - 1)) / (k - 1))
          out.push({ idx, text: str(labels[idx]) })
        }
        return out.filter((v, i, arr) => i === 0 || v.idx !== arr[i - 1].idx)
      })()
    : []
  const plot = h(
    'div',
    { className: 'a2-plot', style: { height: plotH } },
    h(
      'svg',
      {
        viewBox: '0 0 100 100',
        preserveAspectRatio: 'none',
        role: 'img',
        'aria-label': `${c.caption ? str(c.caption) + ': ' : ''}${fmtTick(lo)}–${fmtTick(hi)}${unit}`,
      },
      h('defs', null, h('clipPath', { id: 'a2-trend-clip' }, h('rect', { x: 0, y: 0, width: 100, height: 100 }))),
      !compact
        ? scale.ticks.map((t) =>
            h('line', {
              key: 'g' + t,
              x1: 0,
              x2: 100,
              y1: pct(t).toFixed(2),
              y2: pct(t).toFixed(2),
              stroke: 'var(--ui-stroke-quaternary)',
              strokeWidth: 1,
              vectorEffect: 'non-scaling-stroke',
            })
          )
        : null,
      band
        ? h('rect', {
            x: 0,
            width: 100,
            y: pct(Math.max(band.from, band.to)).toFixed(2),
            height: Math.max(0.5, Math.abs(pct(band.from) - pct(band.to))).toFixed(2),
            fill: tint(band.tone || 'ok', 10),
          })
        : null,
      isNum(c.baseline)
        ? h('line', {
            x1: 0,
            x2: 100,
            y1: pct(c.baseline).toFixed(2),
            y2: pct(c.baseline).toFixed(2),
            stroke: 'var(--ui-stroke-secondary)',
            strokeDasharray: '3 3',
            strokeWidth: 1,
            vectorEffect: 'non-scaling-stroke',
          })
        : null,
      h(
        'g',
        { clipPath: 'url(#a2-trend-clip)' },
        series.map((s, i) => {
          const tone = s.tone || SERIES[i % SERIES.length]
          const points = s.points || []
          const d = linePath(points)
          const solid = points.filter(isNum).length
          return h(
            'g',
            { key: 's' + i },
            c.area ? h('path', { d: areaPath(points), fill: tint(tone, 10), stroke: 'none' }) : null,
            solid > 1
              ? h('path', {
                  d,
                  fill: 'none',
                  stroke: toneColor(tone),
                  strokeWidth: 1.75,
                  strokeLinejoin: 'round',
                  strokeLinecap: 'round',
                  vectorEffect: 'non-scaling-stroke',
                })
              : null,
            solid === 1
              ? h('rect', {
                  x: xp(points.findIndex(isNum)) - 0.8,
                  y: pct(points.find(isNum)) - 1.6,
                  width: 1.6,
                  height: 3.2,
                  fill: toneColor(tone),
                })
              : null
          )
        })
      )
    )
  )
  return h(
    'figure',
    { className: 'a2-fig' },
    c.caption || unit
      ? h(
          'figcaption',
          null,
          c.caption ? h('span', { className: 'a2-caption' }, str(c.caption)) : null,
          unit ? h('span', { className: 'a2-unit' }, unit) : null
        )
      : null,
    compact
      ? plot
      : h(
          'div',
          { className: 'a2-trend' },
          h(
            'div',
            { className: 'a2-yaxis', style: { height: plotH, width: axisW } },
            scale.ticks.map((t) => h('span', { key: 'y' + t, style: { top: pct(t).toFixed(2) + '%' } }, fmtTick(t)))
          ),
          plot,
          h(
            'div',
            { className: 'a2-xaxis', style: { gridColumn: 2 } },
            tickLabels.map((t) => {
              const edge = t.idx === 0 ? 'translateX(0)' : t.idx === n - 1 ? 'translateX(-100%)' : 'translateX(-50%)'
              return h('span', { key: 'x' + t.idx, style: { left: xp(t.idx).toFixed(2) + '%', transform: edge } }, t.text)
            })
          )
        ),
    !c.compact && (series.length > 1 || c.legend)
      ? h(
          'div',
          { className: 'a2-legend' },
          series.map((s, i) =>
            h(
              'span',
              { key: 'l' + i, className: 'a2-legend-item' },
              h('span', { className: 'a2-legend-dot', style: { '--tone': toneColor(s.tone || SERIES[i % SERIES.length]) } }),
              str(s.name || 'series ' + (i + 1))
            )
          )
        )
      : null
  )
}

R.BarSeries = (c) => {
  const unit = str(c.unit)
  const rows = [...(c.rows || [])].filter((r) => r && typeof r === 'object')
  const totalOf = (row) =>
    row.segments ? row.segments.reduce((sum, s) => sum + (Number(s?.value) || 0), 0) : Number(row.value) || 0
  if (c.sort === 'desc' || c.sort === 'asc') {
    rows.sort((a, b) => (c.sort === 'desc' ? totalOf(b) - totalOf(a) : totalOf(a) - totalOf(b)))
  }
  const max = Number(c.max) > 0 ? Number(c.max) : Math.max(...rows.map(totalOf), 1)
  const mode = c.mode || 'simple'
  return h(
    'div',
    { className: 'a2-col', style: { gap: 0 } },
    c.caption ? h('div', { className: 'a2-table-caption' }, str(c.caption)) : null,
    h(
      'div',
      { className: 'a2-bs' },
      rows.map((row, ri) => {
        const total = totalOf(row)
        const segments = row.segments && row.segments.length ? row.segments : [{ name: '', value: Number(row.value) || 0, tone: row.tone }]
        const valueText = row.segments ? `${total}${unit}` : `${str(row.value)}${unit}`
        return h(
          'div',
          { key: 'r' + ri, className: 'a2-bs-row' },
          h('div', { className: 'a2-bs-label' }, str(row.label)),
          h(
            'div',
            { className: 'a2-bs-track' },
            segments.map((seg, si) => {
              const value = Number(seg?.value) || 0
              const base = mode === 'stacked100' ? total : max
              const pct = base > 0 ? (value / base) * 100 : 0
              return h('div', {
                key: 's' + si,
                className: 'a2-bs-seg',
                title: `${str(seg?.name)} ${value}${unit}`.trim(),
                style: { width: pct.toFixed(2) + '%', minWidth: pct > 0 ? 2 : 0, background: toneColor(seg?.tone || SERIES[si % SERIES.length]) },
              })
            })
          ),
          h('div', { className: 'a2-bs-val' }, c.showValues === false ? '' : valueText)
        )
      }),
      mode.startsWith('stacked') && rows.length > 0
        ? h(
            'div',
            { className: 'a2-legend' },
            (rows[0].segments || []).map((seg, i) =>
              h(
                'span',
                { key: 'lg' + i, className: 'a2-legend-item' },
                h('span', { className: 'a2-legend-dot', style: { '--tone': toneColor(seg.tone || SERIES[i % SERIES.length]) } }),
                str(seg.name)
              )
            )
          )
        : null
    )
  )
}

R.Timeline = (c) => {
  const items = (c.items || []).filter((i) => i && typeof i === 'object')
  return h(
    'div',
    { className: 'a2-col', style: { gap: 0 } },
    c.caption ? h('div', { className: 'a2-table-caption' }, str(c.caption)) : null,
    h(
      'div',
      { className: 'a2-tl' + (items.length > 1 ? ' is-h' : '') },
      items.map((item, i) => {
        const when = item.at != null ? str(item.at) : item.start != null || item.end != null ? `${str(item.start)}–${str(item.end)}` : ''
        const tone = item.tone || (item.kind === 'span' ? 'info' : 'accent')
        return h(
          'div',
          { key: 'i' + i, className: 'a2-tl-item', style: { '--tone': toneColor(tone) } },
          h('div', { className: 'a2-tl-when' }, when),
          h(
            'div',
            { className: 'a2-tl-rail' },
            h('span', { className: item.kind === 'span' ? 'a2-tl-span' : 'a2-tl-dot' }),
            i < items.length - 1 ? h('span', { className: 'a2-tl-line' }) : null
          ),
          h(
            'div',
            { className: 'a2-tl-body' },
            h(
              'div',
              { className: 'a2-tl-row' },
              h('div', { className: 'a2-tl-label' }, str(item.label)),
              item.badge
                ? h(
                    'span',
                    { className: 'a2-badge', style: { color: hue[item.tone] || hue.neutral, background: tint(item.tone, 14) } },
                    str(item.badge)
                  )
                : null
            ),
            item.note ? h('div', { className: 'a2-tl-note' }, str(item.note)) : null
          )
        )
      })
    )
  )
}

const STEP = {
  done: ['✓', 'ok'],
  active: ['▶', 'accent'],
  blocked: ['✗', 'danger'],
  skipped: ['–', 'muted'],
  pending: ['·', 'neutral'],
}
// The connector after a step carries its progress: finished → ok, blocked → danger, working → accent.
const STEP_LINE = { done: 'ok', active: 'accent', blocked: 'danger', skipped: 'neutral', pending: 'neutral' }

R.StepFlow = (c) => {
  const steps = (c.steps || []).filter((s) => s && typeof s === 'object')
  return h(
    'div',
    { className: 'a2-col', style: { gap: 0 } },
    c.caption ? h('div', { className: 'a2-table-caption' }, str(c.caption)) : null,
    h(
      'div',
      { className: 'a2-steps' + (steps.length > 1 ? ' is-h' : '') },
      steps.map((step, i) => {
        const status = STEP[step.status] ? step.status : 'pending'
        const [icon, tone] = STEP[status]
        // Finished / blocked / skipped steps show their state glyph; working and pending keep the number.
        const showGlyph = c.numbered === false || status === 'done' || status === 'blocked' || status === 'skipped'
        return h(
          'div',
          {
            key: 'st' + i,
            className: 'a2-step is-' + status,
            style: { '--tone': toneColor(tone, 'neutral'), '--line': toneColor(STEP_LINE[status] || 'neutral') },
          },
          h(
            'div',
            { className: 'a2-step-rail' },
            h('span', { className: 'a2-step-dot' }, showGlyph ? icon : str(i + 1)),
            i < steps.length - 1 ? h('span', { className: 'a2-step-line' }) : null
          ),
          h(
            'div',
            { className: 'a2-step-body' },
            h('div', { className: 'a2-step-title' }, str(step.title)),
            step.note ? h('div', { className: 'a2-step-note' }, str(step.note)) : null
          )
        )
      })
    )
  )
}

/* ---------- node graph (SVG with real edges) ---------- */

function estimateText(text, fs) {
  let w = 0
  for (const ch of String(text)) w += ch.codePointAt(0) > 0x2e80 ? fs : fs * 0.56
  return w
}

/** Trim `text` with an ellipsis so it fits `maxW` at font size `fs`. */
function fitLabel(text, maxW, fs) {
  const s = String(text)
  if (estimateText(s, fs) <= maxW) return s
  let out = ''
  for (const ch of s) {
    if (estimateText(out + ch + '…', fs) > maxW) break
    out += ch
  }
  return (out || s.slice(0, 1)) + '…'
}

const GRAPH_EDGE = {
  normal: 'color-mix(in srgb, var(--ui-text-primary) 32%, transparent)',
  blocked: 'var(--ui-red)',
  accent: 'var(--ui-accent)',
}

const GRAPH_GAP = { LR: 124, TB: 60 }
const GRAPH_CROSS = 16
const GRAPH_LANES = [0.38, 0.56, 0.46, 0.62, 0.42, 0.58]

const num = (v, lo, hi) => Math.min(Math.max(v, lo), hi)

/** Layered box placement. Uniform node width keeps a flowchart looking like a grid. */
function graphLayout(nodes, LR) {
  const rankOf = (n) => (Number.isFinite(n.rank) ? n.rank : 0)
  const ranks = [...new Set(nodes.map(rankOf))].sort((a, b) => a - b)
  const wide = Math.max(...nodes.map((n) => Math.max(estimateText(n.label || n.id, 13), n.sub ? estimateText(n.sub, 11) : 0)))
  const W = Math.round(num(wide + 28, 88, 200))
  const heightOf = (n) => (n.sub ? 48 : 36)
  const boxes = new Map()
  const rank = new Map(nodes.map((n) => [n.id, rankOf(n)]))
  const gap = LR ? GRAPH_GAP.LR : GRAPH_GAP.TB
  const groups = ranks.map((r) => nodes.filter((n) => rankOf(n) === r))
  const spans = groups.map((g) =>
    g.reduce((s, n) => s + (LR ? heightOf(n) : W), 0) + GRAPH_CROSS * Math.max(0, g.length - 1)
  )
  const total = Math.max(...spans)
  let cursor = 0
  groups.forEach((g, gi) => {
    let cross = (total - spans[gi]) / 2
    for (const n of g) {
      const h = heightOf(n)
      boxes.set(n.id, LR ? { x: cursor, y: cross, w: W, h } : { x: cross, y: cursor, w: W, h })
      cross += (LR ? h : W) + GRAPH_CROSS
    }
    cursor += (LR ? W : Math.max(...g.map(heightOf))) + gap
  })
  return {
    boxes,
    rank,
    width: Math.ceil(LR ? cursor - gap : total),
    height: Math.ceil(LR ? total : cursor - gap),
  }
}

/** Orthogonal polyline with rounded corners (r clipped to half the shortest leg). */
function roundedPath(pts, r = 8) {
  if (pts.length < 2) return ''
  let d = `M${pts[0].x} ${pts[0].y}`
  for (let i = 1; i < pts.length - 1; i++) {
    const p0 = pts[i - 1]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const a = { x: p1.x - p0.x, y: p1.y - p0.y }
    const b = { x: p2.x - p1.x, y: p2.y - p1.y }
    const la = Math.hypot(a.x, a.y) || 1
    const lb = Math.hypot(b.x, b.y) || 1
    const rr = Math.min(r, la / 2, lb / 2)
    const s = { x: p1.x - (a.x / la) * rr, y: p1.y - (a.y / la) * rr }
    const e = { x: p1.x + (b.x / lb) * rr, y: p1.y + (b.y / lb) * rr }
    d += ` L${s.x.toFixed(2)} ${s.y.toFixed(2)} Q${p1.x} ${p1.y} ${e.x.toFixed(2)} ${e.y.toFixed(2)}`
  }
  const last = pts[pts.length - 1]
  return `${d} L${last.x} ${last.y}`
}

/**
 * Route every edge on its own lane: forward edges elbow inside the rank gap, back edges take a
 * lane below (LR) or to the right (TB), same-rank edges wrap around, self loops exit the right
 * side. Labels sharing a gap are packed so they never collide.
 */
function labelRect(x, y, w, anchor) {
  const left = anchor === 'middle' ? x - w / 2 : x
  return { left, right: left + w, top: y - 6.5, bottom: y + 6.5 }
}

function labelsCollide(a, b) {
  return !(a.right + 3 < b.left || a.left - 3 > b.right || a.bottom + 2 < b.top || a.top - 2 > b.bottom)
}

/** Rectangles of an edge polyline (2px thick) — labels must not sit on another line. */
function segmentRects(pts) {
  const out = []
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]
    const b = pts[i + 1]
    if (Math.abs(a.y - b.y) < 0.5) {
      out.push({ left: Math.min(a.x, b.x), right: Math.max(a.x, b.x), top: a.y - 2, bottom: a.y + 2 })
    } else if (Math.abs(a.x - b.x) < 0.5) {
      out.push({ left: a.x - 2, right: a.x + 2, top: Math.min(a.y, b.y), bottom: Math.max(a.y, b.y) })
    }
  }
  return out
}

/**
 * Place a gap label on one of its edge's horizontal runs (longest run first), sliding
 * sideways until it clears other labels, edges and nodes. Keeps the label tied to its line.
 */
function placeLabel(label, placed, obstacles) {
  const w = estimateText(label.text, 10.5)
  if (!label.cand) {
    placed.push(labelRect(label.x, label.y, w, label.anchor))
    return
  }
  const freeAt = (x, y) => {
    const r = labelRect(x, y, w, 'middle')
    return !obstacles.some((o) => labelsCollide(r, o)) && !placed.some((p) => labelsCollide(r, p))
  }
  const bounds = (c) => {
    const lo = c.lo + w / 2
    const hi = Math.max(lo, c.hi - w / 2)
    return { lo, hi, x0: num(c.pref, lo, hi) }
  }
  for (const c of label.cand) {
    const { lo, hi, x0 } = bounds(c)
    for (let d = 0; d <= hi - lo; d += 8) {
      for (const x of d === 0 ? [x0] : [x0 + d, x0 - d]) {
        if (x < lo || x > hi) continue
        if (freeAt(x, c.y)) {
          label.x = x
          label.y = c.y
          label.anchor = 'middle'
          placed.push(labelRect(x, c.y, w, 'middle'))
          return
        }
      }
    }
  }
  const c = label.cand[0]
  const { x0 } = bounds(c)
  label.x = x0
  label.y = c.y
  label.anchor = 'middle'
  placed.push(labelRect(x0, c.y, w, 'middle'))
}

function spread(k, lo, hi) {
  if (k <= 0) return []
  if (k === 1) return [(lo + hi) / 2]
  return Array.from({ length: k }, (_, i) => lo + ((hi - lo) * i) / (k - 1))
}

/** One anchor per edge on the source and target borders, ordered by the other end's position. */
function anchorSlots(edges, boxes, rank, LR) {
  const out = new Map()
  const inc = new Map()
  edges.forEach((e, i) => {
    const r1 = rank.get(e.from)
    const r2 = rank.get(e.to)
    if (e.from === e.to || r1 == null || r2 == null || r2 <= r1) return
    if (!out.has(e.from)) out.set(e.from, [])
    out.get(e.from).push(i)
    if (!inc.has(e.to)) inc.set(e.to, [])
    inc.get(e.to).push(i)
  })
  const start = new Map()
  const end = new Map()
  const center = (b) => (LR ? b.y + b.h / 2 : b.x + b.w / 2)
  for (const [nid, list] of out) {
    const b = boxes.get(nid)
    const sorted = [...list].sort((a, c) => center(boxes.get(edges[a].to)) - center(boxes.get(edges[c].to)) || a - c)
    const lo = LR ? b.y + 12 : b.x + 18
    const hi = LR ? b.y + b.h - 12 : b.x + b.w - 18
    spread(sorted.length, lo, hi).forEach((v, k) => start.set(sorted[k], v))
  }
  for (const [nid, list] of inc) {
    const b = boxes.get(nid)
    const sorted = [...list].sort((a, c) => center(boxes.get(edges[a].from)) - center(boxes.get(edges[c].from)) || a - c)
    const lo = LR ? b.y + 12 : b.x + 18
    const hi = LR ? b.y + b.h - 12 : b.x + b.w - 18
    spread(sorted.length, lo, hi).forEach((v, k) => end.set(sorted[k], v))
  }
  return { start, end }
}

/**
 * Orthogonal flowchart routing: every edge leaves its own anchor slot, forward edges elbow on
 * their own lane inside the rank gap (edges that skip a rank run on a top lane), back edges take
 * lanes below/right, same-rank edges wrap around, self loops sit on the lower right side.
 */
function graphRoutes(edges, lay, LR) {
  const { boxes, rank, width: W, height: H } = lay
  const slots = anchorSlots(edges, boxes, rank, LR)
  const laneCount = new Map()
  const backOut = new Map()
  const backIn = new Map()
  let backLane = 0
  let sideLane = 0
  let jumpLane = 0
  const routes = []
  const labels = []
  for (let i = 0; i < edges.length; i++) {
    const e = edges[i]
    const b1 = boxes.get(e.from)
    const b2 = boxes.get(e.to)
    if (!b1 || !b2) continue
    const style = e.style === 'blocked' ? 'blocked' : e.style === 'accent' ? 'accent' : 'normal'
    const r1 = rank.get(e.from)
    const r2 = rank.get(e.to)
    const key = 'e' + i
    const laneFor = (gapKey) => {
      const n = laneCount.get(gapKey) || 0
      laneCount.set(gapKey, n + 1)
      return GRAPH_LANES[n % GRAPH_LANES.length]
    }
    const bump = (m, id) => {
      const n = m.get(id) || 0
      m.set(id, n + 1)
      return n
    }
    let pts
    let plan
    if (e.from === e.to) {
      const x = b1.x + b1.w
      const y1 = b1.y + b1.h * 0.62
      const y2 = b1.y + b1.h * 0.92
      const L = 16
      pts = [
        { x, y: y1 },
        { x: x + L, y: y1 },
        { x: x + L, y: y2 },
        { x, y: y2 },
      ]
      plan = { x: x + L + 6, y: (y1 + y2) / 2, anchor: 'start' }
    } else if (LR) {
      if (r2 > r1 + 1) {
        const laneY = -22 - jumpLane++ * 14
        const sx = b1.x + b1.w * 0.6
        const tx = b2.x + b2.w * 0.6
        pts = [
          { x: sx, y: b1.y },
          { x: sx, y: laneY },
          { x: tx, y: laneY },
          { x: tx, y: b2.y },
        ]
        plan = { x: (sx + tx) / 2, y: laneY - 8, anchor: 'middle' }
      } else if (r2 > r1) {
        const x1 = b1.x + b1.w
        const x2 = b2.x
        const sy = slots.start.get(i) ?? b1.y + b1.h / 2
        const ty = slots.end.get(i) ?? b2.y + b2.h / 2
        if (Math.abs(sy - ty) < 0.75) {
          pts = [{ x: x1, y: sy }, { x: x2, y: ty }]
          plan = {
            cand: [{ y: sy - 11, pref: (x1 + x2) / 2, lo: x1 + 4, hi: x2 - 4 }],
            maxW: x2 - x1 - 20,
          }
        } else {
          const mx = x1 + (x2 - x1) * laneFor('g' + r1)
          pts = [{ x: x1, y: sy }, { x: mx, y: sy }, { x: mx, y: ty }, { x: x2, y: ty }]
          const first = { y: sy - 11, pref: (x1 + mx) / 2, lo: x1 + 4, hi: mx - 4, span: mx - x1 }
          const second = { y: ty - 11, pref: (mx + x2) / 2, lo: mx + 4, hi: x2 - 4, span: x2 - mx }
          const cand = first.span >= second.span ? [first, second] : [second, first]
          plan = { cand, maxW: Math.max(48, Math.max(first.span, second.span) - 16) }
        }
      } else if (r2 === r1) {
        const laneX = Math.max(b1.x + b1.w, b2.x + b2.w) + 18 + sideLane++ * 14
        const cy1 = b1.y + b1.h / 2
        const cy2 = b2.y + b2.h / 2
        pts = [{ x: b1.x + b1.w, y: cy1 }, { x: laneX, y: cy1 }, { x: laneX, y: cy2 }, { x: b2.x + b2.w, y: cy2 }]
        plan = { x: laneX + 6, y: (cy1 + cy2) / 2, anchor: 'start' }
      } else {
        const laneY = H + 24 + backLane++ * 16
        const sx = b1.x + b1.w * (0.72 - 0.18 * (bump(backOut, e.from) % 3))
        const tx = b2.x + b2.w * (0.5 + 0.14 * (bump(backIn, e.to) % 3))
        pts = [
          { x: sx, y: b1.y + b1.h },
          { x: sx, y: laneY },
          { x: tx, y: laneY },
          { x: tx, y: b2.y + b2.h },
        ]
        plan = { x: (sx + tx) / 2, y: laneY - 8, anchor: 'middle' }
      }
    } else if (r2 > r1 + 1) {
      const laneX = W + 24 + jumpLane++ * 14
      const sy = b1.y + b1.h * 0.6
      const ty = b2.y + b2.h * 0.6
      pts = [
        { x: b1.x + b1.w, y: sy },
        { x: laneX, y: sy },
        { x: laneX, y: ty },
        { x: b2.x + b2.w, y: ty },
      ]
      plan = { x: laneX + 6, y: (sy + ty) / 2, anchor: 'start' }
    } else if (r2 > r1) {
      const y1 = b1.y + b1.h
      const y2 = b2.y
      const sx = slots.start.get(i) ?? b1.x + b1.w / 2
      const tx = slots.end.get(i) ?? b2.x + b2.w / 2
      if (Math.abs(sx - tx) < 0.75) {
        pts = [{ x: sx, y: y1 }, { x: tx, y: y2 }]
        plan = { x: sx + 8, y: (y1 + y2) / 2, anchor: 'start' }
      } else {
        const my = y1 + (y2 - y1) * laneFor('g' + r1)
        pts = [{ x: sx, y: y1 }, { x: sx, y: my }, { x: tx, y: my }, { x: tx, y: y2 }]
        const lo = Math.min(sx, tx)
        const hi = Math.max(sx, tx)
        plan =
          hi - lo < 52
            ? { x: hi + 8, y: my - 8, anchor: 'start' }
            : { cand: [{ y: my - 11, pref: (lo + hi) / 2, lo: lo + 4, hi: hi - 4 }], maxW: hi - lo - 16 }
      }
    } else if (r2 === r1) {
      const laneY = H + 20 + sideLane++ * 14
      const cx1 = b1.x + b1.w / 2
      const cx2 = b2.x + b2.w / 2
      pts = [{ x: cx1, y: b1.y + b1.h }, { x: cx1, y: laneY }, { x: cx2, y: laneY }, { x: cx2, y: b2.y + b2.h }]
      plan = { x: (cx1 + cx2) / 2, y: laneY - 8, anchor: 'middle' }
    } else {
      const laneX = W + 22 + backLane++ * 14
      const sy = b1.y + b1.h * (0.78 - 0.18 * (bump(backOut, e.from) % 3))
      const ty = b2.y + b2.h * (0.5 + 0.14 * (bump(backIn, e.to) % 3))
      pts = [{ x: b1.x + b1.w, y: sy }, { x: laneX, y: sy }, { x: laneX, y: ty }, { x: b2.x + b2.w, y: ty }]
      plan = { x: laneX + 6, y: (sy + ty) / 2, anchor: 'start' }
    }
    routes.push({ key, pts, d: roundedPath(pts, 6), style })
    if (e.label) {
      labels.push({ key, text: fitLabel(str(e.label), plan.maxW || 96, 10.5), ...plan })
    }
  }
  const obstacles = []
  for (const b of boxes.values()) obstacles.push({ left: b.x, right: b.x + b.w, top: b.y, bottom: b.y + b.h })
  for (const r of routes) obstacles.push(...segmentRects(r.pts))
  const placed = []
  for (const l of labels) placeLabel(l, placed, obstacles)
  return { routes, labels }
}

R.NodeGraph = (c) => {
  const nodes = (c.nodes || []).filter((n) => n && typeof n === 'object')
  const edges = (c.edges || []).filter((e) => e && typeof e === 'object' && e.from != null && e.to != null)
  if (!nodes.length) return h('div', { className: 'a2-muted' }, 'no nodes')
  const LR = c.direction === 'LR'
  const shown = nodes.map((n) => ({
    ...n,
    label: fitLabel(n.label || n.id, 172, 13),
    sub: n.sub ? fitLabel(n.sub, 172, 11) : n.sub,
  }))
  const lay = graphLayout(shown, LR)
  const { routes, labels } = graphRoutes(edges, lay, LR)
  let minX = 0
  let minY = 0
  let maxX = lay.width
  let maxY = lay.height
  for (const r of routes) {
    for (const p of r.pts) {
      minX = Math.min(minX, p.x)
      minY = Math.min(minY, p.y)
      maxX = Math.max(maxX, p.x)
      maxY = Math.max(maxY, p.y)
    }
  }
  for (const l of labels) {
    const w = estimateText(l.text, 10.5)
    const left = l.anchor === 'middle' ? l.x - w / 2 : l.x
    minX = Math.min(minX, left)
    maxX = Math.max(maxX, left + w)
    minY = Math.min(minY, l.y - 7)
    maxY = Math.max(maxY, l.y + 7)
  }
  const pad = 10
  const viewW = Math.ceil(maxX - minX + pad * 2)
  const viewH = Math.ceil(maxY - minY + pad * 2)
  // Arrowheads are polygons in user units (not SVG <marker>s, whose size and anchor follow
  // stroke-width and break under non-scaling-stroke / scaled viewBoxes).
  const arrowLen = 8
  const arrows = routes.map((r) => {
    const tip = r.pts[r.pts.length - 1]
    let prev = r.pts[r.pts.length - 2]
    for (let j = r.pts.length - 3; j >= 0 && Math.hypot(tip.x - prev.x, tip.y - prev.y) < 1; j--) prev = r.pts[j]
    const dx = tip.x - prev.x
    const dy = tip.y - prev.y
    const len = Math.hypot(dx, dy) || 1
    const ux = dx / len
    const uy = dy / len
    const bx = tip.x - ux * arrowLen
    const by = tip.y - uy * arrowLen
    const half = arrowLen * 0.46
    const p1 = `${(bx - uy * half).toFixed(2)},${(by + ux * half).toFixed(2)}`
    const p2 = `${(bx + uy * half).toFixed(2)},${(by - ux * half).toFixed(2)}`
    return {
      key: 'a' + r.key,
      points: `${tip.x.toFixed(2)},${tip.y.toFixed(2)} ${p1} ${p2}`,
      fill: GRAPH_EDGE[r.style],
    }
  })
  return h(
    'div',
    { className: 'a2-col', style: { gap: 0 } },
    c.caption ? h('div', { className: 'a2-table-caption' }, str(c.caption)) : null,
    h(
      'figure',
      { className: 'a2-graph' },
      h(
        'svg',
        {
          viewBox: `${Math.floor(minX - pad)} ${Math.floor(minY - pad)} ${viewW} ${viewH}`,
          role: 'img',
          'aria-label': c.caption || 'node graph',
          style: { width: '100%', maxWidth: viewW, height: 'auto', margin: '0 auto' },
        },
        routes.map((r) =>
          h('path', {
            key: r.key,
            d: r.d,
            className: 'a2-graph-edge' + (r.style === 'blocked' ? ' is-blocked' : ''),
            stroke: GRAPH_EDGE[r.style],
            strokeLinejoin: 'round',
            strokeLinecap: 'round',
          })
        ),
        arrows.map((a) => h('polygon', { key: a.key, points: a.points, fill: a.fill })),
        labels.map((l) =>
          h(
            'text',
            { key: 'l' + l.key, className: 'a2-graph-label', x: l.x, y: l.y, textAnchor: l.anchor, dominantBaseline: 'central' },
            l.text
          )
        ),
        shown.map((n) => {
          const b = lay.boxes.get(n.id)
          const rx = n.shape === 'terminal' ? b.h / 2 : n.shape === 'decision' ? 4 : n.shape === 'store' ? 6 : 9
          return h(
            'g',
            { key: 'nd-' + n.id },
            h('title', null, str(n.label || n.id)),
            h('rect', {
              x: b.x,
              y: b.y,
              width: b.w,
              height: b.h,
              rx,
              ry: rx,
              fill: 'color-mix(in srgb, var(--ui-text-primary) 4%, transparent)',
              stroke:
                n.shape === 'decision'
                  ? 'color-mix(in srgb, var(--ui-accent) 40%, transparent)'
                  : 'var(--ui-stroke-secondary)',
              strokeWidth: 1,
              strokeDasharray: n.shape === 'store' ? '4 3' : undefined,
            }),
            h(
              'text',
              {
                x: b.x + b.w / 2,
                y: b.y + b.h / 2 + (n.sub ? -7.5 : 0),
                textAnchor: 'middle',
                dominantBaseline: 'central',
                fontSize: 13,
                fontWeight: 500,
                fill: hue[n.tone] || 'var(--ui-text-primary)',
              },
              str(n.label || n.id)
            ),
            n.sub
              ? h(
                  'text',
                  {
                    x: b.x + b.w / 2,
                    y: b.y + b.h / 2 + 9,
                    textAnchor: 'middle',
                    dominantBaseline: 'central',
                    fontSize: 11,
                    fill: 'var(--ui-text-tertiary)',
                  },
                  str(n.sub)
                )
              : null
          )
        })
      )
    )
  )
}

/* ---------- board shell ---------- */

const SURFACE_STYLES = new Set(['compact', 'tonal', 'dashboard'])

export function BoardView({ record }) {
  const surface = record?.surface || {}
  const byId = new Map((surface.components || []).map((c) => [c.id, c]))
  const body = node(surface.root, byId, 0)
  const style = SURFACE_STYLES.has(surface.style) ? ' style-' + surface.style : ''
  return h('div', { className: 'a2-surface' + style }, h('style', null, CSS), body || h('div', { className: 'a2-muted' }, 'empty board'))
}

// Boards come from the gateway half. The gateway socket (host.request) is authenticated on
// every connection kind — an SSH-attached Desktop gets no dashboard cookie, so the REST twin
// (/api/plugins/hermes-a2ui/boards/<id>) stays only as the fallback.
function loadBoard(id) {
  const rpc = host && typeof host.request === 'function'
    ? host.request('plugin.hermes-a2ui.board', { id })
    : Promise.reject(new Error('no gateway socket'))
  return rpc.catch(() => api(`/boards/${encodeURIComponent(id)}`))
}

function Board({ id }) {
  const [state, setState] = useState({ status: 'loading' })
  useEffect(() => {
    let live = true
    loadBoard(id)
      .then((record) => {
        if (live) setState({ status: 'ok', record })
      })
      .catch((err) => {
        if (live) setState({ status: 'error', message: str(err?.message || err) })
      })
    return () => {
      live = false
    }
  }, [id])
  if (state.status === 'loading') return h('div', { className: 'a2-surface' }, h('style', null, CSS), h('div', { className: 'a2-muted' }, '正在载入面板…'))
  if (state.status === 'error') return h('div', { className: 'a2-surface' }, h('style', null, CSS), h('div', { className: 'a2-muted' }, `面板不可用：${state.message}`))
  return jsx(BoardView, { record: state.record })
}

function Directive({ attrs }) {
  const id = attrs && typeof attrs.id === 'string' ? attrs.id : ''
  if (!ID_RE.test(id)) return h('div', { className: 'a2-surface' }, h('style', null, CSS), h('div', { className: 'a2-muted' }, 'a2ui: 无效的面板 id'))
  return jsx(Board, { id })
}

export default {
  id: 'hermes-a2ui',
  name: 'Hermes A2UI',
  register(ctx) {
    api = (path, options) => ctx.rest(path, options)
    ctx.register({
      id: 'a2ui',
      area: TRANSCRIPT_DIRECTIVE_AREA,
      data: {
        name: 'a2ui',
        render: ({ attrs }) => jsx(Directive, { attrs }),
      },
    })
  },
}
