// Builds standalone preview pages from the good surfaces (React SSR + host theme tokens)
// so the desktop half can be pixel-checked in a headless browser.
//   node tests/desktop/preview.mjs <outDir>
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { jsx } from 'react/jsx-runtime'
import { renderToStaticMarkup } from 'react-dom/server'

const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../..')
const outDir = process.argv[2] || path.join(os.tmpdir(), 'hermes-a2ui-preview')
fs.mkdirSync(outDir, { recursive: true })

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hermes-a2ui-preview-src-'))
fs.mkdirSync(path.join(tmp, 'node_modules/@hermes/plugin-sdk'), { recursive: true })
fs.writeFileSync(
  path.join(tmp, 'node_modules/@hermes/plugin-sdk/package.json'),
  JSON.stringify({ name: '@hermes/plugin-sdk', type: 'module', main: 'index.js' })
)
fs.writeFileSync(path.join(tmp, 'node_modules/@hermes/plugin-sdk/index.js'), "export const TRANSCRIPT_DIRECTIVE_AREA = 'transcript.directives'\nexport const host = { request: async () => { throw new Error('no gateway in preview') } }\n")
for (const dep of ['react', 'react-dom', 'scheduler']) {
  fs.symlinkSync(path.join(repo, 'node_modules', dep), path.join(tmp, 'node_modules', dep), 'dir')
}
fs.copyFileSync(path.join(repo, 'desktop/plugin.js'), path.join(tmp, 'plugin.js'))
const plugin = await import(pathToFileURL(path.join(tmp, 'plugin.js')).href)

// Host tokens, approximated from apps/desktop/src/styles.css (light + dark).
const TOKENS = `
  :root {
    --theme-foreground: #17171a; --theme-midground: #0053fd; --theme-primary: #0053fd;
    --theme-neutral-card: #fcfcfc; --ui-red: #cf2d56; --ui-green: #1f8a65; --ui-cyan: #4c7f8c;
    --ui-blue: #0053fd; --ui-orange: #db704b; --ui-purple: #9e94d5; --ui-status-warning: #b45309;
    --ui-base: var(--theme-foreground); --ui-accent: var(--theme-midground);
    --ui-text-primary: color-mix(in srgb, var(--ui-base) 94%, transparent);
    --ui-text-secondary: color-mix(in srgb, var(--ui-base) 74%, transparent);
    --ui-text-tertiary: color-mix(in srgb, var(--ui-base) 54%, transparent);
    --ui-text-quaternary: color-mix(in srgb, var(--ui-base) 36%, transparent);
    --ui-stroke-primary: color-mix(in srgb, var(--ui-accent) 24%, color-mix(in srgb, var(--ui-base) 10%, transparent));
    --ui-stroke-secondary: color-mix(in srgb, var(--ui-accent) 16%, color-mix(in srgb, var(--ui-base) 7%, transparent));
    --ui-stroke-tertiary: color-mix(in srgb, var(--ui-accent) 10%, color-mix(in srgb, var(--ui-base) 5%, transparent));
    --ui-stroke-quaternary: color-mix(in srgb, var(--ui-accent) 6%, color-mix(in srgb, var(--ui-base) 3%, transparent));
    --ui-bg-card: color-mix(in srgb, var(--ui-accent) 4%, color-mix(in srgb, var(--ui-base) 4%, transparent));
    --ui-bg-secondary: color-mix(in srgb, var(--ui-accent) 11%, color-mix(in srgb, var(--ui-base) 7%, transparent));
    --ui-bg-tertiary: color-mix(in srgb, var(--ui-accent) 8%, color-mix(in srgb, var(--ui-base) 5%, transparent));
    --ui-bg-elevated: #ffffff;
  }
  :root.dark {
    --theme-foreground: #e6e6e8; --theme-midground: #7aa2ff; --theme-primary: #7aa2ff;
    --theme-neutral-card: #161618; --ui-red: #e75e78; --ui-green: #55a583; --ui-cyan: #6f9ba6;
    --ui-status-warning: #fbbf24; --ui-blue: #7aa2ff;
    --ui-bg-card: color-mix(in srgb, var(--ui-accent) 6%, color-mix(in srgb, var(--ui-base) 5%, transparent));
    --ui-bg-secondary: color-mix(in srgb, var(--ui-accent) 10%, color-mix(in srgb, var(--ui-base) 8%, transparent));
    --ui-bg-tertiary: color-mix(in srgb, var(--ui-accent) 8%, color-mix(in srgb, var(--ui-base) 6%, transparent));
    --ui-bg-elevated: #26262b;
  }
  body { margin: 0; background: #f4f5f8; font-family: -apple-system, "SF Pro Text", "Segoe UI", system-ui, sans-serif; }
  :root.dark body { background: #0d0d0e; }
  .column { width: 960px; max-width: 100%; padding: 16px; box-sizing: border-box; }
  .column.narrow { width: 750px; }
  .column.tiny { width: 480px; }
`

const CHECK = `
  <script>
    const out = { width: document.querySelector('.column').clientWidth, overflows: [] };
    document.querySelectorAll('.column *').forEach((el) => {
      if (el.classList && el.classList.contains('a2-step-line')) return // arrowhead is a pseudo-element wider than the 1px line
      const cs = getComputedStyle(el);
      const clipped = cs.textOverflow === 'ellipsis' || cs.overflowX === 'auto' || cs.overflowX === 'scroll';
      if (!clipped) el.querySelectorAll && el.querySelectorAll(':scope > *')
      if (el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 0 && !clipped) {
        out.overflows.push(el.tagName + ' ' + el.scrollWidth + '>' + el.clientWidth);
      }
    });
    out.docOverflow = document.documentElement.scrollWidth - window.innerWidth;
    out.blocks = [...document.querySelectorAll('.a2-surface *')].filter((el) => el.getBoundingClientRect().height > 110).map((el) => [String(el.className).slice(0, 30), Math.round(el.getBoundingClientRect().height), Math.round(el.getBoundingClientRect().top)]);
    const pre = document.createElement('pre');
    pre.id = '__check';
    pre.textContent = JSON.stringify(out);
    document.body.appendChild(pre);
  </script>`

const specs = fs.readdirSync(path.join(repo, 'examples/good')).filter((f) => f.endsWith('.json')).sort()
for (const file of specs) {
  const surface = JSON.parse(fs.readFileSync(path.join(repo, 'examples/good', file), 'utf8'))
  const html = renderToStaticMarkup(jsx(plugin.BoardView, { record: { id: surface.surfaceId, revision: 1, surface } }))
  for (const [tag, dark] of [['light', false], ['dark', true]]) {
    for (const [wtag, wclass] of [['960', ''], ['750', ' narrow'], ['480', ' tiny']]) {
      const page = `<!doctype html><html class="${dark ? 'dark' : ''}"><head><meta charset="utf-8"><style>${TOKENS}</style></head>
<body><div class="column${wclass}">${html}</div>${CHECK}</body></html>`
      fs.writeFileSync(path.join(outDir, `${surface.surfaceId}-${wtag}-${tag}.html`), page)
    }
  }
}
console.log(`preview pages: ${outDir} (${specs.length * 6} files)`)
