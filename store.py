"""Board storage: <HERMES_HOME>/plugin-data/hermes-a2ui/boards/<id>.json.

One file per board holding the current revision, plus up to `keepRevisions - 1`
archived revisions named `<id>.rev<N>.json`. No database, no lock files, no
index: everything can be deleted by removing the directory.
"""
from __future__ import annotations

import json
import os
import pathlib
import time

HERE = pathlib.Path(__file__).resolve().parent
CATALOG = json.loads((HERE / "catalog.json").read_text(encoding="utf-8"))
KEEP = CATALOG["limits"]["keepRevisions"]


def data_root() -> pathlib.Path:
    """The profile's plugin data dir; hermes_constants is authoritative inside Hermes."""
    try:
        from hermes_constants import get_hermes_home  # type: ignore
    except ImportError:
        env = os.environ.get("HERMES_HOME")
        if not env:
            raise RuntimeError("HERMES_HOME is not set and hermes_constants is unavailable")
        return pathlib.Path(env) / "plugin-data" / "hermes-a2ui"
    return pathlib.Path(get_hermes_home()) / "plugin-data" / "hermes-a2ui"


def boards_dir() -> pathlib.Path:
    return data_root() / "boards"


def save(surface_id: str, surface: dict, keep: int | None = None) -> dict:
    """Write the next revision of `surface_id`; returns {id, revision, path}."""
    boards = boards_dir()
    boards.mkdir(parents=True, exist_ok=True)
    path = boards / f"{surface_id}.json"
    previous = _read(path)

    revision = int(previous.get("revision") or 0) + 1 if previous else 1
    if previous:
        archive = boards / f"{surface_id}.rev{previous.get('revision')}.json"
        _atomic_write(archive, previous)

    record = {
        "id": surface_id,
        "revision": revision,
        "savedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "surface": surface,
    }
    _atomic_write(path, record)
    _prune(boards, surface_id, keep if keep is not None else KEEP)
    return {"id": surface_id, "revision": revision, "path": str(path)}


def load(surface_id: str) -> dict | None:
    """Return the current record for a board, or None."""
    record = _read(boards_dir() / f"{surface_id}.json")
    return record if isinstance(record, dict) else None


def _read(path: pathlib.Path) -> dict | None:
    if not path.exists():
        return None
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError:
        return None


def _atomic_write(path: pathlib.Path, payload: dict) -> None:
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
    os.replace(tmp, path)


def _prune(boards: pathlib.Path, surface_id: str, keep: int) -> None:
    """Keep the current file plus at most `keep - 1` archived revisions."""
    archives = sorted(boards.glob(f"{surface_id}.rev*.json"),
                      key=lambda p: _rev_of(p), reverse=True)
    for stale in archives[max(0, keep - 1):]:
        stale.unlink(missing_ok=True)


def _rev_of(path: pathlib.Path) -> int:
    stem = path.stem  # <id>.rev<N>
    tail = stem.rsplit(".rev", 1)[-1]
    return int(tail) if tail.isdigit() else 0
