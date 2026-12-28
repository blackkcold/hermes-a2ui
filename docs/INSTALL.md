# Install, verify, upgrade, roll back

`hermes-a2ui` is two halves:

| Half | Runs on | What it is |
|---|---|---|
| **Gateway half** | the machine running the Hermes gateway | `__init__.py`, `validate.py`, `store.py`, `to_markdown.py`, `catalog.json` — tools `a2ui_present` / `a2ui_guide`, board storage, Markdown fallback, the `plugin.hermes-a2ui.board` RPC and the REST mirror |
| **Desktop half** | the machine running **Hermes Desktop** (the app window, not the gateway) | `desktop/plugin.js` — one zero-dependency ESM registering the `::a2ui{id="…"}` transcript directive and drawing the 17 components with the host's tokens |

Both halves come from this repository. Installing one without the other gives Markdown-only output
(gateway only) or an empty panel (desktop only). A Desktop connected to a **remote** gateway (SSH or
OAuth) needs the desktop half on the machine running the **app** — the gateway host cannot load it.

## Requirements

- Hermes Agent with the plugin system; Hermes Desktop v1.1+ (loads `desktop-plugins/`).
- Nothing else: no Python packages, no npm build, no network calls at runtime.

## 1. Gateway half

Pick one:

```bash
# from GitHub (recommended): installs into <HERMES_HOME>/plugins/hermes-a2ui
hermes plugins install blackkcold/hermes-a2ui

# pin a release
hermes plugins install blackkcold/hermes-a2ui@v0.7.0

# or a dev checkout, symlinked so edits are live
ln -sfn ~/work/hermes-a2ui ~/.hermes/plugins/hermes-a2ui
```

Enable and check:

```bash
hermes plugins enable hermes-a2ui --no-allow-tool-override
hermes plugins doctor hermes-a2ui        # runtime discovery, manifest, import, registration
hermes plugins validate .                # from the repo: catalog / schema / field checks
hermes plugins list | grep a2ui          # "enabled"
```

`plugins.enable` nudges the running gateway over its control socket (`reload-plugins`) — no restart.
Python **tools** register into the **next** session (prompt-cache invariant); the RPC method and the
REST mount go live immediately.

State: `~/.hermes/plugin-data/hermes-a2ui/boards/<id>.json` (one file per board, last 3 revisions
kept, ≤64 KB per board).

## 2. Desktop half

On the machine running Hermes Desktop:

```bash
mkdir -p ~/.hermes/desktop-plugins/hermes-a2ui
curl -fsSL https://raw.githubusercontent.com/blackkcold/hermes-a2ui/v0.7.0/desktop/plugin.js \
  -o ~/.hermes/desktop-plugins/hermes-a2ui/plugin.js
shasum -a 256 ~/.hermes/desktop-plugins/hermes-a2ui/plugin.js   # compare with the repo file
```

Alternatives:

- **Desktop UI**: *Capabilities → Plugins → Install from Git* → `blackkcold/hermes-a2ui` (the app
  clones the desktop half into `desktop-plugins/` itself).
- **Copy**: transfer `desktop/plugin.js` into `~/.hermes/desktop-plugins/hermes-a2ui/` (works on
  Windows too).

A standalone disk plugin (no `.hermes-package.json` marker) is enabled by default; the app watches
the folder and hot-reloads within seconds. If it does not appear: **⌘K → Reload desktop plugins**
or check *Capabilities → Plugins → Hermes A2UI*.

## 3. Verify

1. `hermes plugins doctor hermes-a2ui` → `OK … 2 tool(s)`.
2. **New** chat: `用 a2ui 画一张主机体检表` → the reply ends with `::a2ui{id="…"}` and Desktop
   replaces that line with the panel. CLI/TUI/messaging show the same reply as a Markdown table.
3. Desktop *Capabilities → Plugins* lists **Hermes A2UI** as on.
4. CLI-only smoke test (no chat needed):

   ```bash
   python3 - <<'PY'
   import importlib.util, json, os, pathlib, tempfile
   root = pathlib.Path("~/.hermes/plugins/hermes-a2ui").expanduser()
   os.environ["HERMES_HOME"] = tempfile.mkdtemp()
   spec = importlib.util.spec_from_file_location("a2ui", root / "__init__.py")
   mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
   out = json.loads(mod.a2ui_present({"spec": json.loads((root / "examples/good/all-components.json").read_text())}))
   print(out["ok"], out["id"], len(out["markdown"]))
   PY
   ```

5. Layout check without the app: `node tests/desktop/preview.mjs /tmp/a2ui-preview` writes
   standalone HTML pages for every example (960 / 750 / 480 px, light + dark) to open in a browser.

## 4. Upgrade

```bash
# gateway half
hermes plugins install blackkcold/hermes-a2ui@v0.7.0      # or: git -C ~/work/hermes-a2ui pull
hermes plugins doctor hermes-a2ui

# desktop half (app machine)
curl -fsSL https://raw.githubusercontent.com/blackkcold/hermes-a2ui/v0.7.0/desktop/plugin.js \
  -o ~/.hermes/desktop-plugins/hermes-a2ui/plugin.js     # then ⌘K → Reload desktop plugins
```

No migration between 0.6.x and 0.7.x: stored boards stay readable (new fields are optional).

## 5. Roll back / uninstall

```bash
# gateway
hermes plugins disable hermes-a2ui            # config only; a restart drops handlers fully
rm -rf ~/.hermes/plugins/hermes-a2ui          # folder or symlink
rm -rf ~/.hermes/plugin-data/hermes-a2ui      # boards (optional)

# desktop
rm -rf ~/.hermes/desktop-plugins/hermes-a2ui  # hot-unloads; or toggle off in Capabilities → Plugins
```

Nothing else is touched: no core files, no prompt changes, no cron jobs, no network calls.

## 6. Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `::a2ui{id="…"}` shows as plain text | desktop half not loaded | put `plugin.js` in `~/.hermes/desktop-plugins/hermes-a2ui/` on the **app** machine, then ⌘K → Reload desktop plugins |
| "面板不可用：…" | renderer loaded, board fetch failed | `hermes plugins doctor hermes-a2ui`; an SSH-attached Desktop reads boards over the `plugin.hermes-a2ui.board` RPC, so the gateway half must be enabled and modern enough |
| Tools missing in chat | tools register at session start | open a new chat (or restart the gateway) |
| `unknown component` / `has no field` | surface does not match `catalog.json` | the error names the path; `a2ui_guide(component="Table")` lists fields |
| Panel shows old content after re-present | same `surfaceId` replaces in place | revision bumps; the panel re-fetches on the next message |
