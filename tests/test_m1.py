"""M1 contract tests: validation, storage, Markdown fallback, tool handlers."""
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

import store as store_mod  # noqa: E402
import to_markdown  # noqa: E402
import validate as validate_mod  # noqa: E402

GOOD = sorted((ROOT / "examples" / "good").glob("*.json"))
BAD = sorted((ROOT / "examples" / "bad").glob("*.json"))
GOLDEN = ROOT / "tests" / "golden"

EXPECT_BAD = {
    "cycle.json": "cycle: a → b → a",
    "duplicate-id.json": "duplicate component id: a",
    "missing-field.json": "requires field 'rows'",
    "orphan-ref.json": "unknown component id 'nope'",
    "too-many-columns.json": "13 columns exceeds limit 12",
    "unknown-component.json": "unknown component 'Chart'",
}


def load(path: pathlib.Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def load_plugin():
    spec = importlib.util.spec_from_file_location("hermes_a2ui_plugin", ROOT / "__init__.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class ValidateContract(unittest.TestCase):
    def test_good_surfaces_pass(self) -> None:
        for path in GOOD:
            with self.subTest(spec=path.name):
                result = validate_mod.validate(load(path))
                self.assertTrue(result["ok"], result["errors"])

    def test_bad_surfaces_rejected_with_message(self) -> None:
        for path in BAD:
            with self.subTest(spec=path.name):
                result = validate_mod.validate(load(path))
                self.assertFalse(result["ok"], f"{path.name} should be rejected")
                blob = " | ".join(e["msg"] for e in result["errors"])
                self.assertIn(EXPECT_BAD[path.name], blob)

    def test_unknown_field_rejected(self) -> None:
        spec = load(GOOD[0])
        spec["components"][0]["wat"] = 1
        result = validate_mod.validate(spec)
        self.assertFalse(result["ok"])
        self.assertTrue(any("has no field 'wat'" in e["msg"] for e in result["errors"]),
                        result["errors"])

    def test_unreachable_component_is_a_warning(self) -> None:
        spec = {"version": "1.0", "catalogId": "hermes-a2ui/1", "surfaceId": "x", "root": "a",
                "components": [{"id": "a", "component": "Text", "text": "hi"},
                               {"id": "b", "component": "Text", "text": "lonely"}]}
        result = validate_mod.validate(spec)
        self.assertTrue(result["ok"], result["errors"])
        self.assertTrue(any("not reachable" in w["msg"] for w in result["warnings"]))

    def test_wrong_catalog_id_rejected(self) -> None:
        spec = load(GOOD[0])
        spec["catalogId"] = "hermes.reading.v1"
        result = validate_mod.validate(spec)
        self.assertFalse(result["ok"])
        self.assertTrue(any(e["path"] == "catalogId" for e in result["errors"]))

    def test_surface_style_enum(self) -> None:
        spec = load(GOOD[0])
        spec["style"] = "dashboard"
        self.assertTrue(validate_mod.validate(spec)["ok"])
        spec["style"] = "retro"
        result = validate_mod.validate(spec)
        self.assertFalse(result["ok"])
        self.assertTrue(any(e["path"] == "style" for e in result["errors"]), result["errors"])

    def test_stat_delta_tone_enum(self) -> None:
        spec = {"version": "1.0", "catalogId": "hermes-a2ui/1", "surfaceId": "x", "root": "a",
                "components": [{"id": "a", "component": "Stat", "label": "L", "value": "1",
                                "delta": "+1", "deltaTone": "warn"}]}
        self.assertTrue(validate_mod.validate(spec)["ok"])
        spec["components"][0]["deltaTone"] = "loud"
        result = validate_mod.validate(spec)
        self.assertFalse(result["ok"])
        self.assertTrue(any(e["path"] == "a.deltaTone" for e in result["errors"]), result["errors"])


class MarkdownFallback(unittest.TestCase):
    def test_golden(self) -> None:
        for path in GOOD:
            with self.subTest(spec=path.name):
                expected = (GOLDEN / f"{path.stem}.md").read_text(encoding="utf-8").strip()
                got = to_markdown.render(load(path)).strip()
                self.assertEqual(got, expected)

    def test_empty_surface_renders_nothing(self) -> None:
        self.assertEqual(to_markdown.render({"root": "none", "components": []}), "")


class Storage(unittest.TestCase):
    def setUp(self) -> None:
        self.home = tempfile.TemporaryDirectory()
        os.environ["HERMES_HOME"] = self.home.name

    def tearDown(self) -> None:
        os.environ.pop("HERMES_HOME", None)
        self.home.cleanup()

    def boards(self) -> pathlib.Path:
        return pathlib.Path(self.home.name) / "plugin-data" / "hermes-a2ui" / "boards"

    def test_revision_bumps_and_archives_are_pruned(self) -> None:
        spec = load(GOOD[0])
        for expected in (1, 2, 3, 4):
            self.assertEqual(store_mod.save(spec["surfaceId"], spec)["revision"], expected)
        files = sorted(p.name for p in self.boards().iterdir())
        self.assertEqual(len(files), 3, files)  # current + keepRevisions-1 archives
        self.assertIn(f"{spec['surfaceId']}.json", files)

    def test_load_returns_current_record(self) -> None:
        spec = load(GOOD[0])
        store_mod.save(spec["surfaceId"], spec)
        record = store_mod.load(spec["surfaceId"])
        self.assertEqual(record["revision"], 1)
        self.assertEqual(record["surface"]["surfaceId"], spec["surfaceId"])
        self.assertIsNone(store_mod.load("missing-board"))


class Handlers(unittest.TestCase):
    def setUp(self) -> None:
        self.home = tempfile.TemporaryDirectory()
        os.environ["HERMES_HOME"] = self.home.name
        self.plugin = load_plugin()

    def tearDown(self) -> None:
        os.environ.pop("HERMES_HOME", None)
        self.home.cleanup()

    def test_present_saves_and_returns_markdown(self) -> None:
        spec = load(GOOD[0])
        result = json.loads(self.plugin.a2ui_present({"spec": spec}))
        self.assertTrue(result["ok"], result)
        self.assertEqual(result["id"], spec["surfaceId"])
        self.assertEqual(result["revision"], 1)
        self.assertIn("|", result["markdown"])
        board = (pathlib.Path(self.home.name) / "plugin-data" / "hermes-a2ui"
                 / "boards" / f"{spec['surfaceId']}.json")
        self.assertTrue(board.exists())

    def test_present_rejects_without_writing(self) -> None:
        result = json.loads(self.plugin.a2ui_present({"spec": load(BAD[0])}))
        self.assertFalse(result["ok"])
        self.assertTrue(result["errors"])
        self.assertFalse((pathlib.Path(self.home.name) / "plugin-data").exists())

    def test_second_present_bumps_revision(self) -> None:
        spec = load(GOOD[0])
        first = json.loads(self.plugin.a2ui_present({"spec": spec}))
        second = json.loads(self.plugin.a2ui_present({"spec": spec}))
        self.assertEqual((first["revision"], second["revision"]), (1, 2))

    def test_guide_lists_components_and_one_spec(self) -> None:
        listed = json.loads(self.plugin.a2ui_guide({}))
        self.assertIn("TrendLine", listed["components"])
        one = json.loads(self.plugin.a2ui_guide({"component": "Table"}))
        self.assertTrue(one["ok"])
        self.assertIn("columns", one["fields"])


if __name__ == "__main__":
    unittest.main()
