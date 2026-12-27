"""Gateway RPC for the desktop half: `plugin.hermes-a2ui.board`.

The Desktop connected over SSH authenticates through the gateway socket, not the dashboard
cookie, so the renderer reads boards over RPC; the REST route stays as the fallback.
"""
from __future__ import annotations

import importlib.util
import json
import os
import pathlib
import sys
import tempfile
import unittest

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))


def load_plugin():
    spec = importlib.util.spec_from_file_location("hermes_a2ui_plugin_rpc", ROOT / "__init__.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class BoardRpc(unittest.TestCase):
    def setUp(self) -> None:
        self.home = tempfile.TemporaryDirectory()
        os.environ["HERMES_HOME"] = self.home.name
        self.plugin = load_plugin()

    def tearDown(self) -> None:
        os.environ.pop("HERMES_HOME", None)
        self.home.cleanup()

    def _seed(self) -> dict:
        import store as store_mod
        surface = json.loads((ROOT / "examples" / "good" / "cron-review.json").read_text(encoding="utf-8"))
        store_mod.save(surface["surfaceId"], surface)
        return surface

    def test_returns_the_stored_board(self) -> None:
        surface = self._seed()
        record = self.plugin._board_rpc({"id": surface["surfaceId"]}, session_id="s1")
        self.assertEqual(record["id"], surface["surfaceId"])
        self.assertEqual(record["revision"], 1)
        self.assertEqual(record["surface"]["surfaceId"], surface["surfaceId"])

    def test_unknown_board_raises(self) -> None:
        with self.assertRaises(LookupError):
            self.plugin._board_rpc({"id": "nope"})

    def test_bad_id_raises(self) -> None:
        for bad in ("../x", "UPPER", "", "x" * 60):
            with self.subTest(board_id=bad):
                with self.assertRaises(ValueError):
                    self.plugin._board_rpc({"id": bad})

    def test_handler_tolerates_missing_params(self) -> None:
        with self.assertRaises(ValueError):
            self.plugin._board_rpc(None)

    def test_register_registers_the_rpc_when_supported(self) -> None:
        calls = []

        class Ctx:
            def register_tool(self, **kwargs):
                pass

            def register_rpc(self, name, handler):
                calls.append((name, handler))

        self.plugin.register(Ctx())
        self.assertEqual([name for name, _ in calls], ["board"])
        self.assertIs(calls[0][1], self.plugin._board_rpc)

    def test_register_without_rpc_support_still_registers_tools(self) -> None:
        tools = []

        class Ctx:
            def register_tool(self, **kwargs):
                tools.append(kwargs["name"])

        self.plugin.register(Ctx())
        self.assertEqual(tools, ["a2ui_present", "a2ui_guide"])


if __name__ == "__main__":
    unittest.main()
