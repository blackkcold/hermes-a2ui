"""M2: the gateway REST route that feeds the desktop half.

GET /api/plugins/hermes-a2ui/boards/<id> — read-only, slug-checked, 404 otherwise.
"""
from __future__ import annotations

import asyncio
import importlib.util
import json
import os
import pathlib
import sys
import tempfile
import unittest

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

try:
    import fastapi  # noqa: F401
    from fastapi import HTTPException
except ImportError:  # pragma: no cover - CI installs fastapi with hermes
    HTTPException = None  # type: ignore


def load_router():
    spec = importlib.util.spec_from_file_location("hermes_a2ui_plugin_api", ROOT / "dashboard" / "plugin_api.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


@unittest.skipIf(HTTPException is None, "fastapi not installed")
class BoardRoute(unittest.TestCase):
    def setUp(self) -> None:
        self.home = tempfile.TemporaryDirectory()
        os.environ["HERMES_HOME"] = self.home.name
        self.mod = load_router()

    def tearDown(self) -> None:
        os.environ.pop("HERMES_HOME", None)
        self.home.cleanup()

    def test_router_exposes_the_board_path(self) -> None:
        paths = [getattr(route, "path", "") for route in self.mod.router.routes]
        self.assertIn("/boards/{board_id}", paths)

    def test_reads_a_saved_board(self) -> None:
        import store as store_mod
        surface = json.loads((ROOT / "examples" / "good" / "cron-review.json").read_text(encoding="utf-8"))
        store_mod.save(surface["surfaceId"], surface)
        record = asyncio.run(self.mod.read_board("cron-review"))
        self.assertEqual(record["id"], "cron-review")
        self.assertEqual(record["revision"], 1)
        self.assertEqual(record["surface"]["surfaceId"], "cron-review")

    def test_unknown_board_is_404(self) -> None:
        with self.assertRaises(HTTPException) as caught:
            asyncio.run(self.mod.read_board("nope"))
        self.assertEqual(caught.exception.status_code, 404)

    def test_bad_slug_is_404(self) -> None:
        for bad in ("../secret", "UPPER", "a/b", "x" * 60):
            with self.subTest(board_id=bad):
                with self.assertRaises(HTTPException) as caught:
                    asyncio.run(self.mod.read_board(bad))
                self.assertEqual(caught.exception.status_code, 404)


if __name__ == "__main__":
    unittest.main()
