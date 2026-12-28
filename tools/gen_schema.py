#!/usr/bin/env python3
"""Generate schema.json from catalog.json (catalog.json is the single source of truth).

    python3 tools/gen_schema.py            # write schema.json
    python3 tools/gen_schema.py --check    # exit 1 when schema.json is out of sync
"""
from __future__ import annotations

import json
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent.parent
CATALOG = HERE / "catalog.json"
SCHEMA = HERE / "schema.json"


def _field_schema(spec: dict) -> dict:
    kind = spec.get("type")
    if "enum" in spec:
        return {"enum": list(spec["enum"])}
    if kind == "string":
        out = {"type": "string"}
        if spec.get("maxChars"):
            out["maxLength"] = spec["maxChars"]
        return out
    if kind == "number":
        return {"type": "number"}
    if kind == "boolean":
        return {"type": "boolean"}
    if kind == "ids":
        return {"type": "array", "items": {"type": "string"}, "maxItems": spec.get("maxItems", 24)}
    if kind == "tabs":
        return {"type": "array", "maxItems": spec.get("maxItems", 5), "items": {
            "type": "object", "required": ["children"], "properties": {
                "title": {"type": "string", "maxLength": 24},
                "children": {"type": "array", "items": {"type": "string"}}}}}
    if kind == "items":
        return {"type": "array", "maxItems": spec.get("maxItems", 40), "items": {"type": ["string", "object"]}}
    if kind == "columns":
        return {"type": "array", "maxItems": spec.get("maxItems", 12), "items": {
            "type": "object", "required": ["key", "label"], "properties": {
                "key": {"type": "string"}, "label": {"type": "string", "maxLength": 24},
                "align": {"enum": ["start", "center", "right"]},
                "width": {"enum": ["narrow", "wide"]},
                "best": {"enum": ["high", "low"]},
                "mono": {"type": "boolean"}}}}
    if kind == "rows":
        return {"type": "array", "maxItems": spec.get("maxItems", 500),
                "items": {"type": ["array", "object"]}}
    if kind == "objects":
        return {"type": "array", "maxItems": spec.get("maxItems", 100),
                "items": {"type": "object"}}
    if kind == "strings":
        return {"type": "array", "maxItems": spec.get("maxItems", 120),
                "items": {"type": "string"}}
    if kind == "series":
        return {"type": "array", "maxItems": spec.get("maxItems", 4), "items": {
            "type": "object", "required": ["points"], "properties": {
                "name": {"type": "string", "maxLength": 24},
                "tone": {"enum": ["accent", "ok", "warn", "danger"]},
                "points": {"type": "array", "maxItems": 120,
                           "items": {"type": ["number", "null"]}}}}}
    if kind == "band":
        return {"type": "object", "required": ["from", "to"], "properties": {
            "from": {"type": "number"}, "to": {"type": "number"},
            "tone": {"enum": ["accent", "ok", "warn", "danger"]}}}
    return {}


def build() -> dict:
    catalog = json.loads(CATALOG.read_text(encoding="utf-8"))
    variants = []
    for name, comp in catalog["components"].items():
        props = {"id": {"type": "string", "minLength": 1},
                 "component": {"const": name}}
        for field, spec in (comp.get("fields") or {}).items():
            props[field] = _field_schema(spec)
        required = ["id", "component", *comp.get("required", [])]
        variants.append({"type": "object", "required": required,
                         "properties": props, "additionalProperties": True})
    return {
        "$schema": "https://json-schema.org/draft/2020-12/schema",
        "title": f'{catalog["catalogId"]} surface',
        "type": "object",
        "required": ["version", "catalogId", "surfaceId", "root", "components"],
        "properties": {
            "version": {"const": "1.0"},
            "catalogId": {"const": catalog["catalogId"]},
            "surfaceId": {"type": "string", "minLength": 1},
            "root": {"type": "string", "minLength": 1},
            "revision": {"type": "integer", "minimum": 1},
            **({"style": _field_schema(catalog["surface"]["fields"]["style"])}
               if catalog.get("surface", {}).get("fields", {}).get("style") else {}),
            "components": {"type": "array", "minItems": 1,
                           "maxItems": catalog["limits"]["maxComponents"],
                           "items": {"oneOf": variants}},
        },
        "$defs": {"components": {"enum": sorted(catalog["components"])}},
    }


def main() -> int:
    text = json.dumps(build(), ensure_ascii=False, indent=2) + "\n"
    if "--check" in sys.argv:
        if not SCHEMA.exists() or SCHEMA.read_text(encoding="utf-8") != text:
            print("schema.json is out of sync — run: python3 tools/gen_schema.py", file=sys.stderr)
            return 1
        print("schema.json in sync")
        return 0
    SCHEMA.write_text(text, encoding="utf-8")
    print(f"wrote {SCHEMA}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
