// hermes-a2ui — desktop half.
//
// Registers the `::a2ui{id="…"}` transcript directive. A board lives in the gateway half
// (plugin-data/hermes-a2ui/boards/<id>.json) and is fetched with ctx.rest; this file only
// draws it with the app's own tokens and components. No HTML, no network beyond ctx.rest,
// no hardcoded colors.
import { TRANSCRIPT_DIRECTIVE_AREA } from '@hermes/plugin-sdk'
import { useEffect, useState } from 'react'
import { jsx, jsxs } from 'react/jsx-runtime'

const ID_RE = /^[a-z0-9][a-z0-9_-]{0,48}$/
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace'
const SERIES = ['accent', 'info', 'ok', 'warn']

let api = null // ctx.rest, bound in register(ctx)

/* ---------- theme ---------- */

const hue = {
  ok: 'var(--ui-green)',
  warn: 'var(--ui-status-warning)',
  danger: 'var(--ui-red)',
  info: 'var(--ui-blue)',
  accent: 'var(--ui-accent)',
  neutral: 'var(--ui-text-tertiary)',
  muted: 'var(--ui-text-tertiary)',
  default: 'var(--ui-text-tertiary)',
}

const tint = (tone) => `color-mix(in srgb, ${hue[tone] || hue.neutral} 12%, transparent)`

const S = {
  surface: {
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
    border: '1px solid var(--ui-stroke-tertiary)',
    borderRadius: 10,
    padding: '12px 14px',
    background: 'var(--ui-bg-card)',
    fontSize: 13.5,
    color: 'var(--ui-text-primary)',
    minWidth: 0,
    maxWidth: '100%',
    boxSizing: 'border-box',
  },
  card: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    border: '1px solid var(--ui-stroke-tertiary)',
    borderRadius: 8,
    padding: '10px 12px',
    background: 'var(--ui-bg-secondary)',
    minWidth: 0,
  },
  cardTitle: { fontSize: 12.5, fontWeight: 600, color: 'var(--ui-text-primary)' },
  badge: {
    display: 'inline-flex',
    alignItems: 'center',
    borderRadius: 999,
    padding: '1px 8px',
    fontSize: 11.5,
    fontWeight: 500,
    lineHeight: 1.5,
    whiteSpace: 'nowrap',
  },
  stat: { display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 },
  state: { fontSize: 12, color: 'var(--ui-text-tertiary)', fontStyle: 'italic' },
  th: {
    fontSize: 11.5,
    fontWeight: 500,
    color: 'var(--ui-text-tertiary)',
    textAlign: 'left',
    padding: '4px 8px',
    borderBottom: '1px solid var(--ui-stroke-secondary)',
  },
  td: {
    borderBottom: '1px solid var(--ui-stroke-quaternary)',
    verticalAlign: 'top',
  },
  label: {
    fontSize: 12,
    color: 'var(--ui-text-secondary)',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  tab: {
    border: 'none',
    background: 'transparent',
    color: 'var(--ui-text-tertiary)',
    font: 'inherit',
    fontSize: 12.5,
    padding: '3px 8px',
    borderRadius: 6,
    cursor: 'pointer',
  },
  tabOn: { background: 'var(--ui-bg-tertiary)', color: 'var(--ui-text-primary)', fontWeight: 600 },
}

/* ---------- helpers ---------- */

const h = (type, props, ...children) => {
  const { key, ...base } = props || {}
  const config = (kids) => ({ ...base, children: kids })
  if (children.length === 0) return jsx(type, config(undefined), key)
  if (children.length === 1) return jsx(type, config(children[0]), key)
  return jsxs(type, config(children), key)
}

const str = (v) => (v == null ? '' : String(v))
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n))
const GAP = { s: 6, m: 10, l: 14 }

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
  const sizes = { h1: 17, h2: 15.5, h3: 14, body: 13.5, caption: 12, mono: 12.5 }
  const heading = variant === 'h1' || variant === 'h2' || variant === 'h3'
  return h(
    'div',
    {
      style: {
        fontSize: sizes[variant] || 13.5,
        fontWeight: heading ? 600 : 400,
        color: c.tone ? hue[c.tone] : variant === 'caption' ? 'var(--ui-text-tertiary)' : 'var(--ui-text-primary)',
        fontFamily: variant === 'mono' ? MONO : undefined,
        lineHeight: 1.5,
        overflowWrap: 'anywhere',
        whiteSpace: 'pre-wrap',
      },
    },
    str(c.text)
  )
}

R.Column = (c, byId, depth) =>
  h('div', { style: { display: 'flex', flexDirection: 'column', gap: GAP[c.gap] || 10 } }, kids(c.children, byId, depth))

R.Row = (c, byId, depth) =>
  h(
    'div',
    {
      style: {
        display: 'flex',
        gap: GAP[c.gap] || 10,
        alignItems: 'flex-start',
        flexWrap: c.wrap ? 'wrap' : 'nowrap',
        minWidth: 0,
      },
    },
    (c.children || []).map((cid) => {
      const el = node(cid, byId, depth + 1)
      if (!el) return null
      const grow = (byId.get(cid)?.component || '') !== 'Badge'
      return h(
        'div',
        { key: cid, style: { flex: grow ? (c.wrap ? '1 1 120px' : '1 1 0') : '0 0 auto', minWidth: 0 } },
        jsx(el.type, { ...el.props })
      )
    })
  )

R.Card = (c, byId, depth) =>
  h(
    'section',
    { style: S.card },
    c.title || c.subtitle
      ? h(
          'div',
          { style: S.cardTitle },
          str(c.title),
          c.subtitle
            ? h('span', { style: { fontWeight: 400, marginLeft: 8, fontSize: 12, color: 'var(--ui-text-tertiary)' } }, str(c.subtitle))
            : null
        )
      : null,
    h('div', { style: { display: 'flex', flexDirection: 'column', gap: 8 } }, kids(c.children, byId, depth))
  )

R.Divider = (c) =>
  h(
    'div',
    { style: { display: 'flex', alignItems: 'center', gap: 8, margin: '2px 0' } },
    c.label ? h('span', { style: { fontSize: 11.5, color: 'var(--ui-text-quaternary)' } }, str(c.label)) : null,
    h('div', { style: { flex: 1, height: 1, background: 'var(--ui-stroke-tertiary)' } })
  )

function TabsView({ c, byId, depth }) {
  const [active, setActive] = useState(0)
  const tabs = c.tabs || []
  const index = clamp(active, 0, Math.max(0, tabs.length - 1))
  const current = tabs[index] || {}
  return h(
    'div',
    { style: { display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0 } },
    h(
      'div',
      { style: { display: 'flex', gap: 4, flexWrap: 'wrap', borderBottom: '1px solid var(--ui-stroke-tertiary)', paddingBottom: 6 } },
      tabs.map((tab, i) =>
        h(
          'button',
          { key: 'tab' + i, type: 'button', onClick: () => setActive(i), style: { ...S.tab, ...(i === index ? S.tabOn : {}) } },
          str(tab.title || 'Tab ' + (i + 1))
        )
      )
    ),
    h('div', { style: { display: 'flex', flexDirection: 'column', gap: 8 } }, kids(current.children, byId, depth))
  )
}

R.Tabs = (c, byId, depth) => jsx(TabsView, { c, byId, depth })

const itemText = (item) => (item && typeof item === 'object' ? str(item.text ?? item.label) : str(item))

R.List = (c) =>
  h(
    'ul',
    {
      style: {
        margin: 0,
        paddingLeft: c.ordered ? 18 : 16,
        listStyle: c.ordered ? 'decimal' : 'disc',
        display: 'flex',
        flexDirection: 'column',
        gap: c.dense ? 3 : 6,
        fontSize: 13,
        lineHeight: 1.5,
      },
    },
    (c.items || []).map((item, i) => h('li', { key: i, style: { overflowWrap: 'anywhere' } }, itemText(item)))
  )

R.Badge = (c) =>
  h(
    'span',
    { style: { ...S.badge, color: hue[c.tone] || hue.neutral, background: tint(c.tone) } },
    str(c.text)
  )

R.Stat = (c) =>
  h(
    'div',
    { style: S.stat },
    h('div', { style: { ...S.label, fontSize: 11.5, color: 'var(--ui-text-tertiary)' } }, str(c.label)),
    h(
      'div',
      { style: { display: 'flex', alignItems: 'baseline', gap: 4, minWidth: 0 } },
      h(
        'span',
        {
          style: {
            fontSize: 20,
            fontWeight: 600,
            lineHeight: 1.2,
            fontVariantNumeric: 'tabular-nums',
            color: c.tone ? hue[c.tone] : 'var(--ui-text-primary)',
          },
        },
        str(c.value)
      ),
      c.unit ? h('span', { style: { fontSize: 11.5, color: 'var(--ui-text-tertiary)' } }, str(c.unit)) : null,
      c.delta ? h('span', { style: { fontSize: 11.5, color: 'var(--ui-text-secondary)' } }, str(c.delta)) : null
    ),
    c.note
      ? h('div', { style: { fontSize: 11, color: 'var(--ui-text-quaternary)', ...S.label } }, str(c.note))
      : null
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

R.Table = (c) => {
  const cols = c.columns || []
  const rows = c.rows || []
  const pad = c.dense ? '4px 6px' : '6px 8px'
  const alignOf = (col) => (col.align === 'right' ? 'right' : col.align === 'center' ? 'center' : 'left')
  const best = bestCells(cols, rows)
  return h(
    'div',
    { style: { display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 } },
    c.caption ? h('div', { style: { fontSize: 11.5, color: 'var(--ui-text-tertiary)' } }, str(c.caption)) : null,
    h(
      'div',
      { style: { overflowX: 'auto', minWidth: 0 } },
      h(
        'table',
        { style: { borderCollapse: 'collapse', width: '100%', fontSize: c.dense ? 12.5 : 13 } },
        h(
          'thead',
          null,
          h(
            'tr',
            null,
            cols.map((col, ci) =>
              h(
                'th',
                { key: 'h' + ci, style: { ...S.th, textAlign: alignOf(col), fontFamily: col.mono ? MONO : undefined, whiteSpace: 'nowrap' } },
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
                const wide = col.width === 'wide'
                return h(
                  'td',
                  {
                    key: 'c' + ci,
                    title: cellText(cell),
                    style: {
                      ...S.td,
                      padding: pad,
                      textAlign: alignOf(col),
                      fontFamily: col.mono ? MONO : undefined,
                      color: tone ? hue[tone] : undefined,
                      fontWeight: best.has(ci + ':' + ri) ? 600 : undefined,
                      whiteSpace: wide ? 'normal' : 'nowrap',
                      maxWidth: wide ? 360 : 200,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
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

R.Callout = (c) => {
  const tone = c.tone || 'info'
  return h(
    'div',
    {
      style: {
        display: 'flex',
        flexDirection: 'column',
        gap: 3,
        border: `1px solid ${tint(tone)}`,
        borderLeft: `2px solid ${hue[tone] || hue.info}`,
        background: tint(tone),
        borderRadius: 8,
        padding: '8px 10px',
        minWidth: 0,
      },
    },
    c.title ? h('div', { style: { fontSize: 12.5, fontWeight: 600, color: hue[tone] || hue.info } }, str(c.title)) : null,
    h('div', { style: { fontSize: 13, lineHeight: 1.5, color: 'var(--ui-text-secondary)', whiteSpace: 'pre-wrap' } }, str(c.text))
  )
}

R.Bar = (c) => {
  const max = Number(c.max) > 0 ? Number(c.max) : 100
  const ratio = clamp((Number(c.value) || 0) / max, 0, 1)
  const tone = c.tone || 'accent'
  const shown = c.display || Math.round(ratio * 100) + '%'
  return h(
    'div',
    { style: { display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 } },
    c.label ? h('div', { style: { ...S.label, width: 110, flexShrink: 0 } }, str(c.label)) : null,
    h(
      'div',
      { style: { flex: 1, minWidth: 40, height: 8, borderRadius: 4, background: 'var(--ui-bg-tertiary)', overflow: 'hidden' } },
      h('div', { style: { width: (ratio * 100).toFixed(1) + '%', height: '100%', borderRadius: 4, background: hue[tone] || hue.accent } })
    ),
    h(
      'div',
      { style: { width: 76, flexShrink: 0, textAlign: 'right', fontSize: 11.5, color: 'var(--ui-text-secondary)', fontVariantNumeric: 'tabular-nums' } },
      str(shown)
    )
  )
}

function seriesPoints(series, lo, hi, width, height) {
  const y = (v) => height - ((v - lo) / (hi - lo)) * (height - 6) - 3
  const pts = series.points || []
  const step = pts.length <= 1 ? 0 : width / (pts.length - 1)
  let d = ''
  let open = false
  pts.forEach((p, i) => {
    if (typeof p !== 'number' || !Number.isFinite(p)) {
      open = false
      return
    }
    d += (open ? 'L' : 'M') + (i * step).toFixed(2) + ' ' + y(p).toFixed(2)
    open = true
  })
  return d
}

R.TrendLine = (c) => {
  const series = c.series || []
  const height = { sm: 44, md: 64, lg: 88 }[c.height] || 64
  const all = series.flatMap((s) => (s.points || []).filter((p) => typeof p === 'number' && Number.isFinite(p)))
  if (!all.length) return h('div', { style: S.state }, 'no data')
  let lo = Math.min(...all)
  let hi = Math.max(...all)
  const band = c.band && typeof c.band.from === 'number' && typeof c.band.to === 'number' ? c.band : null
  if (band) {
    lo = Math.min(lo, band.from, band.to)
    hi = Math.max(hi, band.from, band.to)
  }
  if (typeof c.baseline === 'number') {
    lo = Math.min(lo, c.baseline)
    hi = Math.max(hi, c.baseline)
  }
  if (hi === lo) hi = lo + 1
  const W = 300
  const yOf = (v) => height - ((v - lo) / (hi - lo)) * (height - 6) - 3
  const unit = str(c.unit)
  return h(
    'figure',
    { style: { margin: 0, display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 } },
    c.caption ? h('figcaption', { style: { fontSize: 11.5, color: 'var(--ui-text-tertiary)' } }, str(c.caption)) : null,
    h(
      'svg',
      {
        viewBox: `0 0 ${W} ${height}`,
        preserveAspectRatio: 'none',
        role: 'img',
        style: { width: '100%', height, display: 'block', overflow: 'visible' },
      },
      band
        ? h('rect', {
            x: 0,
            width: W,
            y: yOf(Math.max(band.from, band.to)),
            height: Math.max(1, Math.abs(yOf(band.from) - yOf(band.to))),
            fill: tint(band.tone || 'ok'),
          })
        : null,
      typeof c.baseline === 'number'
        ? h('line', {
            x1: 0,
            x2: W,
            y1: yOf(c.baseline),
            y2: yOf(c.baseline),
            stroke: 'var(--ui-stroke-secondary)',
            strokeDasharray: '3 3',
            vectorEffect: 'non-scaling-stroke',
          })
        : null,
      series.map((s, i) =>
        h('path', {
          key: 's' + i,
          d: seriesPoints(s, lo, hi, W, height),
          fill: c.area ? tint(s.tone || SERIES[i % SERIES.length]) : 'none',
          stroke: hue[s.tone || SERIES[i % SERIES.length]] || hue.accent,
          strokeWidth: 1.6,
          strokeLinejoin: 'round',
          strokeLinecap: 'round',
          vectorEffect: 'non-scaling-stroke',
        })
      )
    ),
    !c.compact && (series.length > 1 || c.legend)
      ? h(
          'div',
          { style: { display: 'flex', gap: 12, flexWrap: 'wrap', fontSize: 11.5, color: 'var(--ui-text-secondary)' } },
          series.map((s, i) =>
            h(
              'span',
              { key: 'l' + i, style: { display: 'inline-flex', alignItems: 'center', gap: 4 } },
              h('span', {
                style: {
                  width: 7,
                  height: 7,
                  borderRadius: 999,
                  background: hue[s.tone || SERIES[i % SERIES.length]] || hue.accent,
                },
              }),
              str(s.name || 'series ' + (i + 1))
            )
          )
        )
      : null,
    !c.compact
      ? h(
          'div',
          { style: { fontSize: 11, color: 'var(--ui-text-quaternary)', fontVariantNumeric: 'tabular-nums' } },
          `min ${Math.min(...all)}${unit} · max ${Math.max(...all)}${unit}`
        )
      : null
  )
}

R.BarSeries = (c) => {
  const unit = str(c.unit)
  const rows = [...(c.rows || [])].filter((r) => r && typeof r === 'object')
  const totalOf = (row) =>
    row.segments
      ? row.segments.reduce((sum, s) => sum + (Number(s?.value) || 0), 0)
      : Number(row.value) || 0
  if (c.sort === 'desc' || c.sort === 'asc') {
    rows.sort((a, b) => (c.sort === 'desc' ? totalOf(b) - totalOf(a) : totalOf(a) - totalOf(b)))
  }
  const max = Number(c.max) > 0 ? Number(c.max) : Math.max(...rows.map(totalOf), 1)
  const mode = c.mode || 'simple'
  const labelWidth = 110
  const valueWidth = 84
  return h(
    'div',
    { style: { display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 } },
    c.caption ? h('div', { style: { fontSize: 11.5, color: 'var(--ui-text-tertiary)' } }, str(c.caption)) : null,
    rows.map((row, ri) => {
      const total = totalOf(row)
      const segments = row.segments && row.segments.length
        ? row.segments
        : [{ name: '', value: Number(row.value) || 0, tone: row.tone }]
      const valueText =
        row.value != null && !row.segments
          ? `${row.value}${unit}`
          : row.segments
            ? `${total}${unit}`
            : ''
      return h(
        'div',
        { key: 'r' + ri, style: { display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 } },
        h('div', { style: { ...S.label, width: labelWidth, flexShrink: 0 } }, str(row.label)),
        h(
          'div',
          { style: { flex: 1, minWidth: 40, height: 8, borderRadius: 4, background: 'var(--ui-bg-tertiary)', display: 'flex', overflow: 'hidden' } },
          segments.map((seg, si) => {
            const value = Number(seg?.value) || 0
            const base = mode === 'stacked100' ? total : max
            const pct = base > 0 ? (value / base) * 100 : 0
            return h('div', {
              key: 's' + si,
              title: `${str(seg?.name)} ${value}${unit}`,
              style: {
                width: pct.toFixed(2) + '%',
                minWidth: pct > 0 ? 2 : 0,
                height: '100%',
                background: hue[seg?.tone || SERIES[si % SERIES.length]] || hue.accent,
              },
            })
          })
        ),
        h(
          'div',
          { style: { width: valueWidth, flexShrink: 0, textAlign: 'right', fontSize: 11.5, color: 'var(--ui-text-secondary)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } },
          c.showValues === false ? '' : valueText
        )
      )
    }),
    mode.startsWith('stacked') && rows.length > 0
      ? h(
          'div',
          { style: { display: 'flex', gap: 10, flexWrap: 'wrap', fontSize: 11, color: 'var(--ui-text-tertiary)' } },
          (rows[0].segments || []).map((seg, i) =>
            h(
              'span',
              { key: 'lg' + i, style: { display: 'inline-flex', alignItems: 'center', gap: 4 } },
              h('span', { style: { width: 7, height: 7, borderRadius: 2, background: hue[seg.tone || SERIES[i % SERIES.length]] || hue.accent } }),
              str(seg.name)
            )
          )
        )
      : null
  )
}

R.Timeline = (c) => {
  const items = (c.items || []).filter((i) => i && typeof i === 'object')
  return h(
    'div',
    { style: { display: 'flex', flexDirection: 'column', gap: 0, minWidth: 0 } },
    c.caption ? h('div', { style: { fontSize: 11.5, color: 'var(--ui-text-tertiary)', marginBottom: 4 } }, str(c.caption)) : null,
    items.map((item, i) => {
      const when = item.at != null ? str(item.at) : item.start != null || item.end != null ? `${str(item.start)}–${str(item.end)}` : ''
      const tone = item.tone || (item.kind === 'span' ? 'info' : 'accent')
      return h(
        'div',
        { key: 'i' + i, style: { display: 'flex', gap: 10, minWidth: 0 } },
        h(
          'div',
          { style: { width: 84, flexShrink: 0, textAlign: 'right', fontFamily: MONO, fontSize: 11.5, color: 'var(--ui-text-tertiary)', paddingTop: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } },
          when
        ),
        h(
          'div',
          { style: { width: 14, flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'center' } },
          h('span', { style: { width: 7, height: 7, borderRadius: 999, marginTop: 5, background: hue[tone] || hue.accent } }),
          i < items.length - 1 ? h('span', { style: { flex: 1, width: 1, background: 'var(--ui-stroke-tertiary)', minHeight: 10 } }) : null
        ),
        h(
          'div',
          { style: { flex: 1, minWidth: 0, paddingBottom: 10 } },
          h('div', { style: { fontSize: 13, color: 'var(--ui-text-primary)', overflowWrap: 'anywhere' } }, str(item.label)),
          item.note ? h('div', { style: { fontSize: 11.5, color: 'var(--ui-text-tertiary)' } }, str(item.note)) : null
        )
      )
    })
  )
}

const STEP = {
  done: ['✓', 'ok'],
  active: ['▶', 'accent'],
  blocked: ['✗', 'danger'],
  skipped: ['–', 'muted'],
  pending: ['·', 'neutral'],
}

R.StepFlow = (c) => {
  const steps = (c.steps || []).filter((s) => s && typeof s === 'object')
  return h(
    'div',
    { style: { display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 } },
    c.caption ? h('div', { style: { fontSize: 11.5, color: 'var(--ui-text-tertiary)' } }, str(c.caption)) : null,
    steps.map((step, i) => {
      const status = STEP[step.status] ? step.status : 'pending'
      const [icon, tone] = STEP[status]
      return h(
        'div',
        { key: 'st' + i, style: { display: 'flex', gap: 8, alignItems: 'flex-start', minWidth: 0 } },
        h(
          'span',
          {
            style: {
              width: 18,
              height: 18,
              flexShrink: 0,
              borderRadius: 999,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 10.5,
              fontWeight: 600,
              color: hue[tone] || hue.neutral,
              background: tint(tone),
            },
          },
          c.numbered === false ? icon : str(i + 1)
        ),
        h(
          'div',
          { style: { minWidth: 0, flex: 1, paddingTop: 1 } },
          h(
            'div',
            { style: { fontSize: 13, color: 'var(--ui-text-primary)', overflowWrap: 'anywhere' } },
            str(step.title),
            h('span', { style: { marginLeft: 6, fontSize: 11.5, color: hue[tone] || hue.neutral } }, icon === str(i + 1) ? '' : icon)
          ),
          step.note ? h('div', { style: { fontSize: 11.5, color: 'var(--ui-text-tertiary)' } }, str(step.note)) : null
        )
      )
    })
  )
}

const SHAPE = {
  decision: { borderRadius: 3, borderColor: 'var(--ui-accent)' },
  terminal: { borderRadius: 999 },
  store: { borderRadius: 8, borderStyle: 'dashed' },
}

R.NodeGraph = (c) => {
  const nodes = (c.nodes || []).filter((n) => n && typeof n === 'object')
  const edges = (c.edges || []).filter((e) => e && typeof e === 'object')
  const rankOf = (n) => (Number.isFinite(n.rank) ? n.rank : 0)
  const ranks = [...new Set(nodes.map(rankOf))].sort((a, b) => a - b)
  const label = (id) => {
    const hit = nodes.find((n) => n.id === id)
    return hit ? str(hit.label || hit.id) : str(id)
  }
  return h(
    'div',
    { style: { display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 } },
    c.caption ? h('div', { style: { fontSize: 11.5, color: 'var(--ui-text-tertiary)' } }, str(c.caption)) : null,
    h(
      'div',
      { style: { display: 'flex', flexDirection: c.direction === 'LR' ? 'row' : 'column', gap: 8, alignItems: c.direction === 'LR' ? 'center' : 'stretch', flexWrap: 'wrap' } },
      ranks.map((rank) =>
        h(
          'div',
          { key: 'rk' + rank, style: { display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap', minWidth: 0 } },
          nodes
            .filter((n) => rankOf(n) === rank)
            .map((n) =>
              h(
                'div',
                {
                  key: 'nd' + n.id,
                  style: {
                    border: '1px solid var(--ui-stroke-secondary)',
                    background: 'var(--ui-bg-secondary)',
                    padding: '5px 10px',
                    borderRadius: 8,
                    fontSize: 12.5,
                    color: n.tone ? hue[n.tone] : 'var(--ui-text-primary)',
                    maxWidth: 220,
                    ...(SHAPE[n.shape] || {}),
                  },
                },
                h('div', { style: { fontWeight: 500, overflowWrap: 'anywhere' } }, str(n.label || n.id)),
                n.sub ? h('div', { style: { fontSize: 11, color: 'var(--ui-text-tertiary)' } }, str(n.sub)) : null
              )
            )
        )
      )
    ),
    edges.length
      ? h(
          'div',
          { style: { display: 'flex', flexDirection: 'column', gap: 2, fontSize: 11.5, color: 'var(--ui-text-tertiary)' } },
          edges.map((e, i) =>
            h(
              'div',
              { key: 'e' + i, style: { color: e.style === 'blocked' ? hue.danger : undefined, overflowWrap: 'anywhere' } },
              `${label(e.from)} ${e.style === 'blocked' ? '✗' : '→'} ${label(e.to)}${e.label ? '（' + str(e.label) + '）' : ''}`
            )
          )
        )
      : null
  )
}

/* ---------- board shell ---------- */

export function BoardView({ record }) {
  const surface = record?.surface || {}
  const byId = new Map((surface.components || []).map((c) => [c.id, c]))
  const body = node(surface.root, byId, 0)
  return h('div', { style: S.surface }, body || h('div', { style: S.state }, 'empty board'))
}

function Board({ id }) {
  const [state, setState] = useState({ status: 'loading' })
  useEffect(() => {
    let live = true
    api(`/boards/${encodeURIComponent(id)}`)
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
  if (state.status === 'loading') return h('div', { style: S.state }, '正在载入面板…')
  if (state.status === 'error') return h('div', { style: S.state }, `面板不可用：${state.message}`)
  return jsx(BoardView, { record: state.record })
}

function Directive({ attrs }) {
  const id = attrs && typeof attrs.id === 'string' ? attrs.id : ''
  if (!ID_RE.test(id)) return h('div', { style: S.state }, 'a2ui: 无效的面板 id')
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
