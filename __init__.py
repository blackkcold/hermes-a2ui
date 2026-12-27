"""hermes-a2ui — A2UI (Agent-to-User Interface) rendering for Hermes.

Gateway half: a2ui_present validates a surface against catalog.json, stores it as a
revisioned board under <HERMES_HOME>/plugin-data/hermes-a2ui/boards/ and returns the
Markdown fallback every surface can read. a2ui_guide answers catalog questions.

The model sends data (a JSON surface), never markup. Nothing here touches the network.
"""
from __future__ import annotations

import importlib.util
import json
import pathlib
import re
import sys

HERE = pathlib.Path(__file__).resolve().parent
CATALOG = json.loads((HERE / "catalog.json").read_text(encoding="utf-8"))
TOOLSET = "hermes-a2ui"
_BOARD_ID = re.compile(r"^[a-z0-9][a-z0-9_-]{0,48}$")


def _sibling(name: str):
    """Load a sibling module by path (the plugin dir is not guaranteed to be a package)."""
    full = f"hermes_a2ui_{name}"
    module = sys.modules.get(full)
    if module is None:
        spec = importlib.util.spec_from_file_location(full, HERE / f"{name}.py")
        module = importlib.util.module_from_spec(spec)
        sys.modules[full] = module
        spec.loader.exec_module(module)
    return module


def _ok(payload: dict) -> str:
    return json.dumps(payload, ensure_ascii=False)


def _board_rpc(params: dict | None = None, *, session_id: str | None = None, **_kw) -> dict:
    """Gateway RPC `plugin.hermes-a2ui.board` — the desktop half's read path.

    The REST twin (/api/plugins/hermes-a2ui/boards/<id>) sits behind the dashboard sign-in
    gate, which a Desktop connected over SSH does not satisfy; the gateway socket is already
    authenticated for the chat, so the renderer asks here first.
    """
    board_id = str((params or {}).get("id") or "")
    if not _BOARD_ID.fullmatch(board_id):
        raise ValueError(f"invalid board id: {board_id!r}")
    record = _sibling("store").load(board_id)
    if record is None:
        raise LookupError(f"unknown board: {board_id}")
    return record


def a2ui_guide(args: dict | None = None, **_kw) -> str:
    """Field guide: the whole component list, or one component's fields and limits."""
    args = args or {}
    name = str(args.get("component") or "").strip()
    comps = CATALOG["components"]

    if not name:
        return _ok({
            "catalogId": CATALOG["catalogId"],
            "components": sorted(comps),
            "limits": CATALOG["limits"],
            "hint": "call a2ui_guide(component=\"Table\") for one component's fields",
        })

    match = next((c for c in comps if c.lower() == name.lower()), None)
    if match is None:
        return _ok({"ok": False, "error": "unknown_component", "component": name,
                    "known": sorted(comps)})

    spec = comps[match]
    return _ok({
        "ok": True,
        "component": match,
        "required": spec.get("required", []),
        "fields": spec.get("fields", {}),
        "envelope": {
            "version": "1.0",
            "catalogId": CATALOG["catalogId"],
            "surfaceId": "kebab-id (reuse it to update a board in place)",
            "root": "<component id>",
            "components": [{"id": "<id>", "component": "<name>", "...": "fields"}],
        },
    })


def a2ui_present(args: dict | None = None, **_kw) -> str:
    """Validate, store and render a surface; returns {ok,id,revision,markdown} or errors."""
    args = args or {}
    spec = args.get("spec")
    if not isinstance(spec, dict):
        return _ok({"ok": False, "errors": [{"path": "", "msg": "spec must be a JSON object"}]})

    result = _sibling("validate").validate(spec)
    if not result["ok"]:
        return _ok({
            "ok": False,
            "errors": result["errors"][:12],
            "errorCount": len(result["errors"]),
            "warnings": result["warnings"],
            "hint": "Fix the listed fields and call a2ui_present again; nothing was written.",
        })

    saved = _sibling("store").save(spec["surfaceId"], spec)
    markdown = _sibling("to_markdown").render(spec)
    return _ok({
        "ok": True,
        "id": saved["id"],
        "revision": saved["revision"],
        "markdown": markdown,
        "warnings": result["warnings"],
        "next": (f'Desktop shows the board when the reply contains ::a2ui{{id="{saved["id"]}"}}; '
                 "CLI/TUI/messaging already get the markdown above."),
    })


def register(ctx) -> None:
    ctx.register_tool(
        name="a2ui_present",
        toolset=TOOLSET,
        schema={
            "name": "a2ui_present",
            "description": (
                "Publish a read-only A2UI surface for the user. Send data only "
                "(no HTML/JS/SVG): a JSON surface whose components come from the "
                "hermes-a2ui catalog. On Desktop the reply shows a native panel; other "
                "surfaces show the Markdown fallback."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "spec": {
                        "type": "object",
                        "description": (
                            "A2UI surface: {version:'1.0', catalogId:'hermes-a2ui/1', "
                            "surfaceId, root, components:[{id, component, ...fields}]}. "
                            "Call a2ui_guide(component=...) for the fields of one component."
                        ),
                    },
                },
                "required": ["spec"],
            },
        },
        handler=a2ui_present,
        check_fn=lambda: True,
        requires_env=[],
        description="Publish a read-only A2UI surface",
        emoji="🧩",
    )
    ctx.register_tool(
        name="a2ui_guide",
        toolset=TOOLSET,
        schema={
            "name": "a2ui_guide",
            "description": (
                "Component reference for a2ui_present: the component list, or one "
                "component's fields, required keys and limits. Local, no network."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "component": {
                        "type": "string",
                        "description": "Component name, e.g. Table. Omit for the list.",
                    },
                },
            },
        },
        handler=a2ui_guide,
        check_fn=lambda: True,
        requires_env=[],
        description="A2UI component reference",
        emoji="📐",
    )
    register_rpc = getattr(ctx, "register_rpc", None)
    if callable(register_rpc):
        register_rpc("board", _board_rpc)
