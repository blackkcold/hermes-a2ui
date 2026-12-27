"""hermes-a2ui — A2UI (Agent-to-User Interface) rendering for Hermes.

M0 skeleton: the manifest, the catalog and the tool registrations exist. Validation,
storage and the Markdown fallback land in M1; the desktop renderer in M2. The milestone
table lives in docs/ARCHITECTURE.md.

The model sends data (a JSON surface), never markup. Nothing here touches the network.
"""
from __future__ import annotations

import json
import pathlib

HERE = pathlib.Path(__file__).resolve().parent
CATALOG = json.loads((HERE / "catalog.json").read_text(encoding="utf-8"))
TOOLSET = "hermes-a2ui"


def _ok(payload: dict) -> str:
    return json.dumps(payload, ensure_ascii=False)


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
    """Accept a surface and publish it. M1 adds validation, storage and Markdown."""
    args = args or {}
    spec = args.get("spec")
    if not isinstance(spec, dict):
        return _ok({"ok": False, "error": "spec must be a JSON object"})
    return _ok({
        "ok": False,
        "error": "not_implemented",
        "milestone": "M1",
        "note": "M0 skeleton: the surface was received but nothing was validated or stored yet.",
        "received_components": len(spec.get("components") or []),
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
