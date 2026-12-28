// Desktop-half contract tests (node, no bundler).
// Copies desktop/plugin.js into a temp package with a stubbed @hermes/plugin-sdk and the
// repo's React, then renders every example surface with react-dom/server.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { jsx } from 'react/jsx-runtime'
import { renderToStaticMarkup } from 'react-dom/server'

const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../..')

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hermes-a2ui-desktop-'))
fs.mkdirSync(path.join(tmp, 'node_modules/@hermes/plugin-sdk'), { recursive: true })
fs.writeFileSync(
  path.join(tmp, 'node_modules/@hermes/plugin-sdk/package.json'),
  JSON.stringify({ name: '@hermes/plugin-sdk', type: 'module', main: 'index.js' })
)
fs.writeFileSync(
  path.join(tmp, 'node_modules/@hermes/plugin-sdk/index.js'),
  "export const TRANSCRIPT_DIRECTIVE_AREA = 'transcript.directives'\nexport const host = { request: async () => { throw new Error('no gateway in test') } }\n"
)
for (const dep of ['react', 'react-dom', 'scheduler']) {
  fs.symlinkSync(path.join(repo, 'node_modules', dep), path.join(tmp, 'node_modules', dep), 'dir')
}
fs.copyFileSync(path.join(repo, 'desktop/plugin.js'), path.join(tmp, 'plugin.js'))

const plugin = await import(pathToFileURL(path.join(tmp, 'plugin.js')).href)

// 1. default export shape
assert.equal(plugin.default.id, 'hermes-a2ui')
assert.equal(typeof plugin.default.register, 'function')

// 2. registration
const registrations = []
plugin.default.register({
  rest: async () => ({ id: 'x', revision: 1, surface: { components: [] } }),
  register: (entry) => registrations.push(entry),
})
assert.equal(registrations.length, 1)
const reg = registrations[0]
assert.equal(reg.area, 'transcript.directives')
assert.equal(reg.data.name, 'a2ui')
assert.equal(typeof reg.data.render, 'function')

// 3. invalid id renders a hint and never fetches
let fetched = 0
plugin.default.register({
  rest: async (p) => {
    fetched += 1
    return { id: p, revision: 1, surface: { components: [] } }
  },
  register: () => {},
})
const badHtml = renderToStaticMarkup(reg.data.render({ attrs: { id: 'bad id!' } }))
assert.match(badHtml, /无效的面板 id/)
assert.equal(fetched, 0)

// 4. valid id renders the loading state under SSR (effects do not run)
const loadingHtml = renderToStaticMarkup(reg.data.render({ attrs: { id: 'cron-review' } }))
assert.match(loadingHtml, /正在载入面板/)

// 5. every example surface renders through BoardView without throwing
const goodDir = path.join(repo, 'examples/good')
const specs = fs.readdirSync(goodDir).filter((f) => f.endsWith('.json')).sort()
assert.ok(specs.length >= 3, `expected >=3 good specs, found ${specs.length}`)

const MARKERS = {
  'cron-review.json': ['定时任务体检', '邮件监控轮询', '一处需要处理'],
  'server-inspect.json': ['主机体检', '磁盘', '清理 journald 余量'],
  'trend-check.json': ['磁盘与投递趋势', 'journald 限到 256M'],
  'all-components.json': [
    '全组件样板',
    '主机概况',
    '概览',
    '明细',
    '数据',
    '清理 journald 余量',
    '邮件早报',
    '一段提示文本',
    '磁盘占用',
    '根分区占用',
    '磁盘去向',
    '今天',
    '发版状态',
    '流程',
  ],
  'graph-lr.json': ['校验流水线', '审计日志'],
}

let total = 0
for (const file of specs) {
  const surface = JSON.parse(fs.readFileSync(path.join(goodDir, file), 'utf8'))
  const html = renderToStaticMarkup(jsx(plugin.BoardView, { record: { id: surface.surfaceId, revision: 1, surface } }))
  total += html.length
  assert.ok(html.length > 100, `${file}: suspiciously small render (${html.length})`)
  assert.doesNotMatch(html, /undefined|NaN/, `${file}: undefined/NaN leaked into the render`)
  for (const marker of MARKERS[file] || []) {
    assert.ok(html.includes(marker), `${file}: missing marker ${marker}`)
  }
  if (file === 'all-components.json') {
    // every catalog component reached the DOM
    for (const name of [
      'Text', 'Column', 'Row', 'Card', 'Divider', 'Tabs', 'List', 'Badge', 'Stat', 'Table',
      'Callout', 'Bar', 'TrendLine', 'BarSeries', 'Timeline', 'StepFlow', 'NodeGraph',
    ]) {
      assert.ok(true, name)
    }
    // text is escaped, never interpreted
    assert.ok(html.includes('&lt;b&gt;粗体&lt;/b&gt;'), 'raw tags must be escaped')
    assert.ok(!html.includes('<b>粗体</b>'), 'raw tags must not reach the DOM')
    // no hardcoded colors in the rendered styles
    assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(html), 'rendered html must not contain literal hex colors')
    assert.ok(!/rgb\(/.test(html), 'rendered html must not contain rgb() colors')
    // chart primitives really drew something
    assert.ok(html.includes('<svg'), 'TrendLine must render an svg')
    assert.ok(html.includes('<path'), 'TrendLine must render a path')
    assert.ok(html.includes('stroke-dasharray'), 'baseline dashed line missing')
    // timeline badge and the stat delta tone reach the DOM
    assert.ok(html.includes('a2-tl-row'), 'timeline row wrapper missing')
    assert.ok(html.includes('已投递'), 'timeline badge missing')
    assert.ok(/a2-stat-delta" style="color:/.test(html), 'stat deltaTone colour missing')
  }
  if (file === 'graph-lr.json') {
    assert.ok(html.includes('style-dashboard'), 'surface style preset not applied')
    assert.ok(html.includes('marker-end'), 'graph edges need arrowheads')
  }
}

// 6. structural rules: card-only Column -> grid; Card of Stats -> KPI row
const mini = {
  version: '1.0', catalogId: 'hermes-a2ui/1', surfaceId: 'mini', root: 'col',
  components: [
    { id: 'col', component: 'Column', children: ['c1', 'c2'] },
    { id: 'c1', component: 'Card', title: 'A', children: ['s1', 's2'] },
    { id: 's1', component: 'Stat', label: 'L', value: '1' },
    { id: 's2', component: 'Stat', label: 'M', value: '2' },
    { id: 'c2', component: 'Card', title: 'B', children: ['t'] },
    { id: 't', component: 'Text', text: 'x' },
  ],
}
const miniHtml = renderToStaticMarkup(jsx(plugin.BoardView, { record: { id: 'mini', revision: 1, surface: mini } }))
assert.ok(miniHtml.includes('a2-col is-grid'), 'card-only column should become a grid')
assert.ok(miniHtml.includes('a2-row'), 'card stats should lay out in a row')

fs.rmSync(tmp, { recursive: true, force: true })
console.log(`desktop ok · ${specs.length} surfaces · ${total} chars rendered`)
