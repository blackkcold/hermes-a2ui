"""REST routes for the desktop half: GET /api/plugins/hermes-a2ui/boards/<id>.

Mounted by the gateway's dashboard plugin backend when `hermes-a2ui` is in
`plugins.enabled`. Read-only: the only data it serves is what a2ui_present stored.
"""
from __future__ import annotations

import importlib.util
import re
import sys
from pathlib import Path

from fastapi import APIRouter, HTTPException

_ROOT = Path(__file__).resolve().parent.parent
_SLUG = re.compile(r"^[a-z0-9][a-z0-9_-]{0,48}$")


def _store():
    """Load the sibling store module under a unique name (no sys.modules collisions)."""
    name = "hermes_a2ui_store"
    module = sys.modules.get(name)
    if module is None:
        spec = importlib.util.spec_from_file_location(name, _ROOT / "store.py")
        module = importlib.util.module_from_spec(spec)
        sys.modules[name] = module
        spec.loader.exec_module(module)
    return module


router = APIRouter()


@router.get("/boards/{board_id}")
async def read_board(board_id: str) -> dict:
    if not _SLUG.match(board_id):
        raise HTTPException(status_code=404, detail="unknown board")
    record = _store().load(board_id)
    if record is None:
        raise HTTPException(status_code=404, detail="unknown board")
    return record
