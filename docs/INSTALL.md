# Install / verify / roll back

## Gateway half (Linux / any Hermes host)

```bash
ln -sfn ~/work/hermes-a2ui ~/.hermes/plugins/hermes-a2ui   # or `hermes plugins install <owner>/hermes-a2ui`
hermes plugins enable hermes-a2ui --no-allow-tool-override  # writes plugins.enabled, hot-reloads the running gateway
hermes plugins doctor hermes-a2ui                           # runtime discovery + import + registration
hermes plugins list | grep a2ui                             # should read "enabled"
```

The enable path nudges the running gateway over its control socket (`reload-plugins`) — no restart
needed. Python tools register into the **next** session (prompt-cache invariant); hooks, slash
commands and the dashboard REST mount go live immediately.

Storage created by the plugin: `~/.hermes/plugin-data/hermes-a2ui/boards/<id>.json`.

## Desktop half (the machine running Hermes Desktop)

```bash
mkdir -p ~/.hermes/desktop-plugins/hermes-a2ui
curl -fsSL https://raw.githubusercontent.com/blackkcold/hermes-a2ui/main/desktop/plugin.js \
  -o ~/.hermes/desktop-plugins/hermes-a2ui/plugin.js
shasum -a 256 ~/.hermes/desktop-plugins/hermes-a2ui/plugin.js   # compare with the repo file
```

A standalone disk plugin (no `.hermes-package.json` marker) is enabled by default; the app watches
the folder and hot-reloads within seconds. If it does not show up: ⌘K → **Reload desktop plugins**
or Capabilities → Plugins. No marker → default on; a package install ships off until toggled.

## Verify

1. `hermes plugins doctor hermes-a2ui` → OK, `2 tool(s)`.
2. New chat → ask “用 a2ui 画一张主机体检表” → the reply carries `::a2ui{id="…"}` and Desktop draws
   the panel. (A board can also be seeded from the CLI: load `store.py` with `HERMES_HOME` set and
   `store.save(surfaceId, surface)`.)
3. Capabilities → Plugins shows **Hermes A2UI** on.

## Roll back

Gateway:

```bash
hermes plugins disable hermes-a2ui      # config-only; the running gateway keeps handlers until restart
rm ~/.hermes/plugins/hermes-a2ui        # the symlink (or the installed folder)
rm -rf ~/.hermes/plugin-data/hermes-a2ui  # boards (optional)
systemctl --user restart hermes-gateway   # only if a full un-wire is wanted
```

Desktop:

```bash
rm -rf ~/.hermes/desktop-plugins/hermes-a2ui   # hot-unloads; or toggle off in Capabilities → Plugins
```

Nothing else is touched: no core files, no prompt changes, no cron jobs, no network calls.
