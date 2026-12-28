"""Catalog / schema contract tests — stdlib only, no Hermes import required."""
from __future__ import annotations

import json
import pathlib
import subprocess
import sys
import unittest

ROOT = pathlib.Path(__file__).resolve().parent.parent
CATALOG = json.loads((ROOT / "catalog.json").read_text(encoding="utf-8"))
SCHEMA = json.loads((ROOT / "schema.json").read_text(encoding="utf-8"))


class CatalogContract(unittest.TestCase):
    def test_identity(self) -> None:
        self.assertEqual(CATALOG["catalogId"], "hermes-a2ui/1")
        self.assertEqual(SCHEMA["properties"]["catalogId"], {"const": "hermes-a2ui/1"})

    def test_every_component_declares_fields(self) -> None:
        for name, comp in CATALOG["components"].items():
            with self.subTest(component=name):
                self.assertIsInstance(comp.get("fields"), dict)
                for field in comp.get("required", []):
                    self.assertIn(field, comp["fields"], f"{name}: required {field} has no field spec")

    def test_limits_are_positive(self) -> None:
        for key, value in CATALOG["limits"].items():
            with self.subTest(limit=key):
                self.assertIsInstance(value, int)
                self.assertGreater(value, 0)

    def test_schema_covers_every_component(self) -> None:
        variants = SCHEMA["properties"]["components"]["items"]["oneOf"]
        names = sorted(v["properties"]["component"]["const"] for v in variants)
        self.assertEqual(names, sorted(CATALOG["components"]))

    def test_schema_components_are_validated_on_id(self) -> None:
        for variant in SCHEMA["properties"]["components"]["items"]["oneOf"]:
            self.assertIn("id", variant["required"])
            self.assertIn("component", variant["required"])

    def test_schema_in_sync_with_catalog(self) -> None:
        result = subprocess.run([sys.executable, str(ROOT / "tools" / "gen_schema.py"), "--check"],
                                capture_output=True, text=True)
        self.assertEqual(result.returncode, 0, result.stderr)

    def test_schema_exposes_surface_style(self) -> None:
        self.assertEqual(SCHEMA["properties"]["style"], {"enum": ["compact", "tonal", "dashboard"]})


if __name__ == "__main__":
    unittest.main()
