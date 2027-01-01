"""Offline checks. Run next to simready.py with python3 -m unittest -v test_simready."""
import io
import json
import tempfile
import unittest
from hashlib import sha256
from pathlib import Path
from unittest.mock import patch

import simready as sim


class CatalogChecks(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.folder = Path(tmp.name).resolve()

    def test_keyword_order(self):
        crate = "storage_crate_plasticBlack_a01"
        other = "storage_crate_plasticGreen_a02"
        self.assertEqual(sim.search([crate, other], "find a black plastic crate"), [crate])

    def test_truncated_index(self):
        (self.folder / "index.txt").write_text("fake\n")
        with self.assertRaisesRegex(ValueError, "invalid catalog"):
            sim.catalog(self.folder, offline=True)

    def test_excluded_directories(self):
        names = [sim.LICENSE, sim.PACKAGE, sim.BOM, sim.ROOTS, "simready_usd/a.usda",
                 "source_assets/a.bin", "simready_usd/source_assets/a.bin", "other.file"]
        rows = [{"type": "file", "size": 1, "oid": "0" * 40, "path": f"box/{n}"}
                for n in names]
        (self.folder / "box.tree.json").write_text(json.dumps(rows))
        files = sim.package_files(self.folder, "box", offline=True)
        self.assertEqual(set(files), set(names[:5]))

    def test_path_escape(self):
        for bad in ["box/simready_usd/../file", "box/../file", "box/simready_usd/..\\file"]:
            rows = [{"type": "file", "path": bad}]
            (self.folder / "box.tree.json").write_text(json.dumps(rows))
            with self.assertRaisesRegex(ValueError, "Unsafe path"):
                sim.package_files(self.folder, "box", offline=True)

    def test_same_length_corruption(self):
        info = {"size": 4, "sha256": sha256(b"good").hexdigest()}
        file = self.folder / "a"
        file.write_bytes(b"evil")
        with self.assertRaisesRegex(ValueError, "invalid cached file"):
            sim.ensure(self.folder, file.name, info, offline=True)
        with patch.object(sim, "request", lambda url, save: save(io.BytesIO(b"fake"))):
            with self.assertRaisesRegex(OSError, "checksum mismatch"):
                sim.ensure(self.folder, file.name, info, offline=False)
        self.assertEqual(list(self.folder.iterdir()), [file])
        self.assertEqual(file.read_bytes(), b"evil")
        with patch.object(sim, "request", lambda url, save: save(io.BytesIO(b"good"))):
            self.assertEqual(sim.ensure(self.folder, file.name, info, offline=False), 4)
        self.assertEqual(sim.ensure(self.folder, file.name, info, offline=True), 0)

    def sample_package(self, *, include_roots=True, roots=None):
        folder = self.folder / "box"
        files = {}

        def add(name, raw):
            path = folder / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(raw)
            files[name] = {"size": len(raw), "sha256": sha256(raw).hexdigest()}

        root = "simready_usd/box.usda"
        add(root, b"#usda 1.0")
        add(sim.LICENSE, b"example")
        add(sim.ROOTS, json.dumps({"entries": [root] if roots is None else roots}).encode())
        item = {"relative_path": root, "size": files[root]["size"],
                "hash": {"sha256": files[root]["sha256"]}}
        add(sim.BOM, json.dumps({"items": [item]}).encode())
        names = [sim.BOM, sim.ROOTS] if include_roots else [sim.BOM]
        metadata = [{"name": Path(k).name, "hash": {"sha256": files[k]["sha256"]}}
                    for k in names]
        add(sim.PACKAGE, json.dumps({"package_id": "example.box.1", "license": "CC-BY-4.0",
                                     "metadata": metadata}).encode())
        return folder, files

    @patch.object(sim, "LICENSE_HASH", sha256(b"example").hexdigest())
    def test_legacy_and_declared_roots(self):
        for declared in (False, True):
            folder, files = self.sample_package(include_roots=declared)
            self.assertEqual(sim.manifest(folder, files), ("example.box.1", ["simready_usd/box.usda"]))
            path = folder / sim.ROOTS
            path.write_bytes(path.read_bytes().replace(b"box.usda", b"bad.usda"))
            with self.assertRaisesRegex(ValueError, "unverified root"):
                sim.manifest(folder, files)

    @patch.object(sim, "LICENSE_HASH", sha256(b"example").hexdigest())
    def test_root_must_be_a_payload(self):
        for roots in ([], ["../outside"], [sim.BOM], ["simready_usd/other.usda"]):
            folder, files = self.sample_package(include_roots=False, roots=roots)
            with self.assertRaisesRegex(ValueError, "Incomplete USD"):
                sim.manifest(folder, files)

    @patch.object(sim, "LICENSE_HASH", sha256(b"example").hexdigest())
    def test_incomplete_package(self):
        folder, files = self.sample_package()
        del files["simready_usd/box.usda"]
        with self.assertRaisesRegex(ValueError, "Bill of materials"):
            sim.manifest(folder, files)
        folder, files = self.sample_package()
        files["simready_usd/extra.usda"] = {"size": 1}
        with self.assertRaisesRegex(ValueError, "Incomplete USD"):
            sim.manifest(folder, files)

    def test_license_rejection(self):
        (self.folder / sim.LICENSE).parent.mkdir()
        (self.folder / sim.LICENSE).write_text("Different terms")
        for spdx in ["CC-BY-4.0", "unverified"]:
            (self.folder / sim.PACKAGE).write_text(json.dumps({"license": spdx}))
            with self.assertRaisesRegex(ValueError, "Review license"):
                sim.manifest(self.folder, {})


if __name__ == "__main__":
    unittest.main()
