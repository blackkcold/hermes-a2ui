"""Surface validation for the hermes-a2ui/1 catalog.

Stdlib only, so it runs inside the Hermes plugin host and in CI alike. Every rule is
driven by catalog.json: required keys, enums, string caps, array caps, id references,
cycles, depth, payload size. Validation never mutates the surface.
"""
from __future__ import annotations

import json
import pathlib
import re

HERE = pathlib.Path(__file__).resolve().parent
CATALOG = json.loads((HERE / "catalog.json").read_text(encoding="utf-8"))
LIMITS = CATALOG["limits"]
COMPONENTS = CATALOG["components"]

ID_RE = re.compile(r"^[a-z][a-z0-9_-]{0,39}$")
SLUG_RE = re.compile(r"^[a-z0-9][a-z0-9_-]{0,48}$")


def validate(surface) -> dict:
    """Return {"ok": bool, "errors": [{"path", "msg"}], "warnings": [{"path", "msg"}]}."""
    if not isinstance(surface, dict):
        return _result([_e("", "surface must be a JSON object")], [])
    errors = _envelope(surface)
    warnings: list[dict] = []
    comps = surface.get("components")
    if not isinstance(comps, list) or not comps:
        errors.append(_e("components", "components must be a non-empty array"))
        return _result(errors, warnings)
    if len(comps) > LIMITS["maxComponents"]:
        errors.append(_e("components", f"{len(comps)} components exceeds limit {LIMITS['maxComponents']}"))

    by_id: dict[str, dict] = {}
    for index, comp in enumerate(comps):
        where = f"components[{index}]"
        if not isinstance(comp, dict):
            errors.append(_e(where, "component must be an object"))
            continue
        cid = comp.get("id")
        if not isinstance(cid, str) or not ID_RE.match(cid):
            errors.append(_e(f"{where}.id", "id must match ^[a-z][a-z0-9_-]{0,39}$"))
            continue
        if cid in by_id:
            errors.append(_e(f"{where}.id", f"duplicate component id: {cid}"))
            continue
        by_id[cid] = comp
        errors.extend(_fields(comp, cid))

    root = surface.get("root")
    if isinstance(root, str):
        errors.extend(_graph(by_id, root, warnings))
    return _result(errors, warnings)


def _e(path: str, msg: str) -> dict:
    return {"path": path, "msg": msg}


def _result(errors: list[dict], warnings: list[dict]) -> dict:
    return {"ok": not errors, "errors": errors, "warnings": warnings}


def _envelope(surface: dict) -> list[dict]:
    out: list[dict] = []
    if surface.get("version") != "1.0":
        out.append(_e("version", 'version must be "1.0"'))
    if surface.get("catalogId") != CATALOG["catalogId"]:
        out.append(_e("catalogId", f"catalogId must be {CATALOG['catalogId']!r}"))
    sid = surface.get("surfaceId")
    if not isinstance(sid, str) or not SLUG_RE.match(sid):
        out.append(_e("surfaceId", "surfaceId must be a lowercase slug (a-z0-9_-)"))
    if not isinstance(surface.get("root"), str):
        out.append(_e("root", "root must be a component id"))
    style = surface.get("style")
    if style is not None:
        allowed = CATALOG.get("surface", {}).get("fields", {}).get("style", {}).get("enum", [])
        if style not in allowed:
            out.append(_e("style", f"style must be one of {allowed}, got {style!r}"))
    size = len(json.dumps(surface, ensure_ascii=False).encode("utf-8"))
    if size > LIMITS["maxBoardBytes"]:
        out.append(_e("", f"surface is {size} bytes, limit {LIMITS['maxBoardBytes']}"))
    return out


def _fields(comp: dict, cid: str) -> list[dict]:
    name = comp.get("component")
    spec = COMPONENTS.get(name) if isinstance(name, str) else None
    if spec is None:
        known = ", ".join(sorted(COMPONENTS))
        return [_e(f"{cid}.component", f"unknown component {name!r}; catalog has: {known}")]
    out: list[dict] = []
    for required in spec.get("required", []):
        if comp.get(required) is None:
            out.append(_e(f"{cid}.{required}", f"{name} requires field {required!r}"))
    for key, value in comp.items():
        if key in ("id", "component"):
            continue
        fspec = spec.get("fields", {}).get(key)
        if fspec is None:
            out.append(_e(f"{cid}.{key}", f"{name} has no field {key!r} in the catalog"))
            continue
        out.extend(_value(f"{cid}.{key}", fspec, value))
    return out


def _value(path: str, fspec: dict, value) -> list[dict]:
    if value is None:
        return []
    if "enum" in fspec:
        if value not in fspec["enum"]:
            return [_e(path, f"must be one of {fspec['enum']}, got {value!r}")]
        return []
    kind = fspec.get("type")
    if kind == "string":
        return _string(path, value, fspec.get("maxChars"))
    if kind == "number":
        return [] if _is_number(value) else [_e(path, "must be a number")]
    if kind == "boolean":
        return [] if isinstance(value, bool) else [_e(path, "must be true or false")]
    if kind in ("ids", "strings"):
        return _string_list(path, value, fspec.get("maxItems", LIMITS["maxChildren"]))
    if kind in ("tabs",):
        return _tabs(path, value, fspec.get("maxItems", 5))
    if kind in ("items", "objects", "rows"):
        return _generic_list(path, value, fspec.get("maxItems", 100))
    if kind == "columns":
        return _columns(path, value, fspec.get("maxItems", 12))
    if kind == "series":
        return _series(path, value, fspec.get("maxItems", 4))
    if kind == "band":
        return _band(path, value)
    return []


def _is_number(value) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def _string(path: str, value, max_chars: int | None) -> list[dict]:
    if not isinstance(value, str):
        return [_e(path, "must be a string")]
    if max_chars is not None and len(value) > max_chars:
        return [_e(path, f"string is {len(value)} chars, limit {max_chars}")]
    return []


def _string_list(path: str, value, max_items: int) -> list[dict]:
    if not isinstance(value, list) or any(not isinstance(v, str) for v in value):
        return [_e(path, "must be an array of strings")]
    if len(value) > max_items:
        return [_e(path, f"{len(value)} entries exceeds limit {max_items}")]
    return []


def _generic_list(path: str, value, max_items: int) -> list[dict]:
    if not isinstance(value, list):
        return [_e(path, "must be an array")]
    out: list[dict] = []
    if len(value) > max_items:
        out.append(_e(path, f"{len(value)} entries exceeds limit {max_items}"))
    for index, item in enumerate(value):
        if isinstance(item, (str, int, float, dict, list)) or item is None:
            continue
        out.append(_e(f"{path}[{index}]", "unsupported entry type"))
    return out


def _tabs(path: str, value, max_items: int) -> list[dict]:
    if not isinstance(value, list):
        return [_e(path, "must be an array of tabs")]
    out: list[dict] = []
    if len(value) > max_items:
        out.append(_e(path, f"{len(value)} tabs exceeds limit {max_items}"))
    for index, tab in enumerate(value):
        here = f"{path}[{index}]"
        if not isinstance(tab, dict):
            out.append(_e(here, "tab must be an object {title, children}"))
            continue
        children = tab.get("children")
        if not isinstance(children, list) or not children or any(not isinstance(c, str) for c in children):
            out.append(_e(f"{here}.children", "tab requires a non-empty children array of ids"))
        if len(children or []) > LIMITS["maxChildren"]:
            out.append(_e(f"{here}.children", f"exceeds {LIMITS['maxChildren']} children"))
        title = tab.get("title")
        if title is not None and (not isinstance(title, str) or len(title) > 24):
            out.append(_e(f"{here}.title", "title must be a string of at most 24 chars"))
    return out


def _columns(path: str, value, max_items: int) -> list[dict]:
    if not isinstance(value, list) or not value:
        return [_e(path, "must be a non-empty array of columns")]
    out: list[dict] = []
    if len(value) > max_items:
        out.append(_e(path, f"{len(value)} columns exceeds limit {max_items}"))
    keys: set[str] = set()
    for index, col in enumerate(value):
        here = f"{path}[{index}]"
        if not isinstance(col, dict):
            out.append(_e(here, "column must be an object {key, label}"))
            continue
        key = col.get("key")
        if not isinstance(key, str) or not key:
            out.append(_e(f"{here}.key", "column needs a string key"))
        elif key in keys:
            out.append(_e(f"{here}.key", f"duplicate column key: {key}"))
        else:
            keys.add(key)
        label = col.get("label")
        if not isinstance(label, str) or not label:
            out.append(_e(f"{here}.label", "column needs a string label"))
        elif len(label) > 24:
            out.append(_e(f"{here}.label", f"label is {len(label)} chars, limit 24"))
    return out


def _series(path: str, value, max_items: int) -> list[dict]:
    if not isinstance(value, list) or not value:
        return [_e(path, "must be a non-empty array of series")]
    out: list[dict] = []
    if len(value) > max_items:
        out.append(_e(path, f"{len(value)} series exceeds limit {max_items}"))
    for index, item in enumerate(value):
        here = f"{path}[{index}]"
        if not isinstance(item, dict):
            out.append(_e(here, "series must be an object {name?, points[]}"))
            continue
        points = item.get("points")
        if not isinstance(points, list) or not points:
            out.append(_e(f"{here}.points", "series requires a non-empty points array"))
            continue
        if len(points) > 120:
            out.append(_e(f"{here}.points", f"{len(points)} points exceeds limit 120"))
        for pindex, point in enumerate(points):
            if point is None or _is_number(point):
                continue
            out.append(_e(f"{here}.points[{pindex}]", "point must be a number or null"))
    return out


def _band(path: str, value) -> list[dict]:
    if not isinstance(value, dict):
        return [_e(path, "band must be an object {from, to}")]
    out: list[dict] = []
    if not _is_number(value.get("from")):
        out.append(_e(f"{path}.from", "band.from must be a number"))
    if not _is_number(value.get("to")):
        out.append(_e(f"{path}.to", "band.to must be a number"))
    return out


def _refs(comp: dict) -> list[str]:
    """Direct child references: `children` and `tabs[].children`."""
    refs = [c for c in comp.get("children") or [] if isinstance(c, str)]
    for tab in comp.get("tabs") or []:
        if isinstance(tab, dict):
            refs.extend(c for c in tab.get("children") or [] if isinstance(c, str))
    return refs


def _graph(by_id: dict[str, dict], root: str, warnings: list[dict]) -> list[dict]:
    out: list[dict] = []
    for cid, comp in by_id.items():
        for ref in _refs(comp):
            if ref not in by_id:
                out.append(_e(f"{cid}.children", f"references unknown component id {ref!r}"))
    if root not in by_id:
        out.append(_e("root", f"root {root!r} is not a component id"))
        return out

    state: dict[str, int] = {}
    max_depth = 0

    def walk(cid: str, depth: int, trail: list[str]) -> None:
        nonlocal max_depth
        if state.get(cid) == 1:
            cycle = trail[trail.index(cid):] + [cid]
            out.append(_e(cid, "cycle: " + " → ".join(cycle)))
            return
        if state.get(cid) == 2:
            return
        state[cid] = 1
        max_depth = max(max_depth, depth)
        for ref in _refs(by_id[cid]):
            if ref in by_id:
                walk(ref, depth + 1, trail + [cid])
        state[cid] = 2

    walk(root, 0, [])
    if max_depth > LIMITS["maxDepth"]:
        out.append(_e("root", f"nesting depth {max_depth} exceeds limit {LIMITS['maxDepth']}"))
    for cid in by_id:
        if cid not in state:
            warnings.append(_e(cid, "component is not reachable from root"))
    return out
