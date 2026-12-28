"""Render a validated hermes-a2ui/1 surface to Markdown.

This is the cross-surface fallback: CLI, TUI and messaging get exactly the same
information the desktop panel draws. Deterministic — same surface in, same text out.
"""
from __future__ import annotations

SPARK = "▁▂▃▄▅▆▇█"
STATUS = {"done": "✓", "active": "▶", "blocked": "✗", "skipped": "–", "pending": "·"}
CALLOUT_ICON = {"info": "ℹ️", "warn": "⚠️", "danger": "⛔", "ok": "✅"}


def render(surface: dict) -> str:
    """Walk the surface from its root and join the blocks into one Markdown document."""
    by_id = {c["id"]: c for c in surface.get("components") or []
             if isinstance(c, dict) and isinstance(c.get("id"), str)}
    blocks = _render(surface.get("root"), by_id, set())
    return "\n\n".join(b for b in blocks if b).strip()


def _render(cid, by_id: dict, seen: set) -> list[str]:
    comp = by_id.get(cid)
    if not isinstance(comp, dict) or cid in seen:
        return []
    seen.add(cid)
    fn = _RENDERERS.get(comp.get("component"))
    return fn(comp, by_id, seen) if fn else []


def _caption(comp: dict, text: str) -> str:
    caption = comp.get("caption")
    return f"**{caption}**\n\n{text}" if caption else text


def _num(value) -> str:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return ""
    if float(value).is_integer():
        return str(int(value))
    return f"{value:.2f}".rstrip("0").rstrip(".")


def _cell(value) -> str:
    if isinstance(value, dict):
        for key in ("text", "badge", "mark", "label", "value"):
            if value.get(key) is not None:
                value = value[key]
                break
        else:
            value = " ".join(str(v) for v in value.values())
    if isinstance(value, bool):
        value = "yes" if value else "no"
    return str(value).replace("|", "\\|").replace("\n", " ").strip()


def _text(comp, by_id, seen) -> list[str]:
    text = str(comp.get("text", ""))
    variant = comp.get("variant") or "body"
    if variant in ("h1", "h2", "h3"):
        return ["#" * int(variant[1]) + " " + text]
    if variant == "caption":
        return [f"_{text}_"]
    if variant == "mono":
        return [f"`{text}`"]
    return [text]


def _column(comp, by_id, seen) -> list[str]:
    parts = [b for cid in comp.get("children") or [] for b in _render(cid, by_id, seen)]
    return ["\n\n".join(parts)] if parts else []


def _row(comp, by_id, seen) -> list[str]:
    parts = [" ".join(b.split()) for cid in comp.get("children") or []
             for b in _render(cid, by_id, seen)]
    return [" · ".join(parts)] if parts else []


def _card(comp, by_id, seen) -> list[str]:
    head: list[str] = []
    title, subtitle = comp.get("title"), comp.get("subtitle")
    if title:
        head.append(f"**{title}**" + (f" — {subtitle}" if subtitle else ""))
    elif subtitle:
        head.append(f"_{subtitle}_")
    body = [b for cid in comp.get("children") or [] for b in _render(cid, by_id, seen)]
    return ["\n\n".join(head + body)] if head or body else []


def _divider(comp, by_id, seen) -> list[str]:
    label = comp.get("label")
    return [f"--- {label} ---" if label else "---"]


def _tabs(comp, by_id, seen) -> list[str]:
    out: list[str] = []
    for tab in comp.get("tabs") or []:
        body = [b for cid in (tab.get("children") or []) for b in _render(cid, by_id, seen)]
        if tab.get("title"):
            body.insert(0, f"**{tab['title']}**")
        if body:
            out.append("\n\n".join(body))
    return ["\n\n".join(out)] if out else []


def _list(comp, by_id, seen) -> list[str]:
    lines: list[str] = []
    for index, item in enumerate(comp.get("items") or [], 1):
        if isinstance(item, dict):
            item = item.get("text") or item.get("label") or ""
        prefix = f"{index}. " if comp.get("ordered") else "- "
        lines.append(prefix + str(item))
    return ["\n".join(lines)] if lines else []


def _badge(comp, by_id, seen) -> list[str]:
    return [f"**{comp.get('text', '')}**"]


def _stat(comp, by_id, seen) -> list[str]:
    value = f"{comp.get('value', '')}{comp.get('unit') or ''}"
    parts = [f"**{comp.get('label', '')}**: {value}"]
    if comp.get("delta"):
        parts.append(f"({comp['delta']})")
    if comp.get("note"):
        parts.append(f"— {comp['note']}")
    return [" ".join(parts)]


def _table(comp, by_id, seen) -> list[str]:
    columns = comp.get("columns") or []
    if not columns:
        return []
    headers = [_cell(c.get("label", c.get("key", ""))) for c in columns]
    keys = [c.get("key") for c in columns]
    lines = ["| " + " | ".join(headers) + " |", "|" + "|".join(["---"] * len(headers)) + "|"]
    for row in comp.get("rows") or []:
        cells = [row.get(k) for k in keys] if isinstance(row, dict) else list(row)
        lines.append("| " + " | ".join(_cell(c) for c in cells) + " |")
    text = "\n".join(lines)
    return [_caption(comp, text)]


def _callout(comp, by_id, seen) -> list[str]:
    icon = CALLOUT_ICON.get(comp.get("tone") or "info", "ℹ️")
    title = comp.get("title")
    head = f"> {icon} **{title}**" if title else f"> {icon}"
    body = [f"> {line}" for line in str(comp.get("text") or "").splitlines() if line]
    return ["\n".join([head, *body])]


def _bar(comp, by_id, seen) -> list[str]:
    value = comp.get("value") or 0
    maximum = comp.get("max") or 100
    ratio = 0.0 if maximum <= 0 else max(0.0, min(1.0, float(value) / float(maximum)))
    filled = round(ratio * 10)
    glyphs = "█" * filled + "░" * (10 - filled)
    shown = comp.get("display") or f"{round(ratio * 100)}%"
    label = comp.get("label")
    return [f"{label}: `{glyphs}` {shown}" if label else f"`{glyphs}` {shown}"]


def _spark(points: list) -> str:
    nums = [p for p in points if _is_num(p)]
    if not nums:
        return ""
    low, high = min(nums), max(nums)
    span = high - low
    out: list[str] = []
    for point in points:
        if not _is_num(point):
            out.append(" ")
        elif span == 0:
            out.append(SPARK[0])
        else:
            idx = round((point - low) / span * (len(SPARK) - 1))
            out.append(SPARK[idx])
    return "".join(out)


def _is_num(value) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def _trend(comp, by_id, seen) -> list[str]:
    unit = comp.get("unit") or ""
    lines: list[str] = []
    for series in comp.get("series") or []:
        points = series.get("points") or []
        nums = [p for p in points if _is_num(p)]
        name = series.get("name") or ""
        head = f"{name}: " if name else ""
        body = f"`{_spark(points)}`" if points else ""
        if nums:
            body += f" latest {_num(nums[-1])}{unit} · min {_num(min(nums))} · max {_num(max(nums))}"
        lines.append(head + body)
    return [_caption(comp, "\n".join(lines))] if lines else []


def _row_total(row: dict) -> float:
    segments = row.get("segments")
    if segments:
        return sum(float(s.get("value") or 0) for s in segments if isinstance(s, dict))
    return float(row.get("value") or 0)


def _barseries(comp, by_id, seen) -> list[str]:
    unit = comp.get("unit") or ""
    rows = [r for r in comp.get("rows") or [] if isinstance(r, dict)]
    if comp.get("sort") in ("asc", "desc"):
        rows.sort(key=_row_total, reverse=comp["sort"] == "desc")
    lines: list[str] = []
    for row in rows:
        label = row.get("label") or ""
        segments = row.get("segments")
        if segments:
            total = _row_total(row)
            parts = []
            for seg in segments:
                if not isinstance(seg, dict):
                    continue
                value = float(seg.get("value") or 0)
                pct = round(value / total * 100) if total else 0
                parts.append(f"{seg.get('name', '')} {_num(value)}{unit} ({pct}%)")
            lines.append(f"- {label}: " + " · ".join(parts))
        else:
            lines.append(f"- {label}: {_num(row.get('value'))}{unit}")
    return [_caption(comp, "\n".join(lines))] if lines else []


def _timeline(comp, by_id, seen) -> list[str]:
    lines: list[str] = []
    for item in comp.get("items") or []:
        if not isinstance(item, dict):
            continue
        when = item.get("at")
        if not when and (item.get("start") or item.get("end")):
            when = f"{item.get('start', '')}–{item.get('end', '')}"
        line = f"- {when} — {item.get('label', '')}" if when else f"- {item.get('label', '')}"
        if item.get("note"):
            line += f" ({item['note']})"
        if item.get("badge"):
            line += f" [{item['badge']}]"
        lines.append(line)
    return [_caption(comp, "\n".join(lines))] if lines else []


def _stepflow(comp, by_id, seen) -> list[str]:
    numbered = comp.get("numbered", True)
    lines: list[str] = []
    for index, step in enumerate(comp.get("steps") or [], 1):
        if not isinstance(step, dict):
            continue
        icon = STATUS.get(step.get("status") or "pending", "·")
        prefix = f"{index}." if numbered else "·"
        line = f"{prefix} {icon} {step.get('title', '')}"
        if step.get("note"):
            line += f" — {step['note']}"
        lines.append(line)
    return [_caption(comp, "\n".join(lines))] if lines else []


def _nodegraph(comp, by_id, seen) -> list[str]:
    nodes = [n for n in comp.get("nodes") or [] if isinstance(n, dict)]
    edges = [e for e in comp.get("edges") or [] if isinstance(e, dict)]
    nodes.sort(key=lambda n: n.get("rank") if isinstance(n.get("rank"), int) else 0)
    lines: list[str] = []
    for node in nodes:
        sub = f" ({node['sub']})" if node.get("sub") else ""
        lines.append(f"- **{node.get('label', node.get('id', ''))}**{sub}")
    if edges:
        if lines:
            lines.append("")
        for edge in edges:
            label = f" ({edge['label']})" if edge.get("label") else ""
            lines.append(f"- {edge.get('from', '')} → {edge.get('to', '')}{label}")
    return [_caption(comp, "\n".join(lines))] if lines else []


_RENDERERS = {
    "Text": _text, "Column": _column, "Row": _row, "Card": _card, "Divider": _divider,
    "Tabs": _tabs, "List": _list, "Badge": _badge, "Stat": _stat, "Table": _table,
    "Callout": _callout, "Bar": _bar, "TrendLine": _trend, "BarSeries": _barseries,
    "Timeline": _timeline, "StepFlow": _stepflow, "NodeGraph": _nodegraph,
}
