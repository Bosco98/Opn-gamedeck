# /// script
# requires-python = ">=3.10"
# dependencies = ["Pillow>=10"]
# ///
"""Stage a local Poly Haven surface or glTF set with a provenance manifest."""

import argparse
import hashlib
import json
import re
import shutil
import struct
import tempfile
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

from PIL import Image

AGENT = "ThreeJS-Game-Rendering/1.0 (https://github.com/marginsystems/threejs-game-rendering; scan preparation)"
SIZES = ("1k", "2k", "4k", "8k")


def request(url):
    parts = urlsplit(url)
    if parts.scheme != "https" or parts.hostname not in {
        "api.polyhaven.com",
        "dl.polyhaven.org",
        "dl.polyhaven.com",
    }:
        raise ValueError("Unexpected provider URL")
    return urlopen(Request(url, headers={"User-Agent": AGENT}), timeout=120)


def metadata(endpoint, asset):
    with request(f"https://api.polyhaven.com/{endpoint}/{asset}") as stream:
        return json.load(stream)


def local_name(name):
    # Only accept relative, literal asset paths. Keep glTF URI layout intact.
    if not all(
        re.fullmatch(r"[A-Za-z0-9_-][A-Za-z0-9_.-]*", part) for part in name.split("/")
    ):
        raise ValueError(f"Unsupported asset path {name!r}")
    return name


def select(files, kind, size, height):
    if size not in SIZES:
        raise ValueError("Unsupported resolution")
    if kind == "model":
        if height:
            raise ValueError("--height applies to tileable surfaces only")
        root = files.get("gltf", {}).get(size, {}).get("gltf")
        if not root:
            raise ValueError(f"No {size} glTF. Check the source Blender asset.")
        return [
            ("entry", "model.gltf", root),
            *[
                ("dependency", local_name(name), item)
                for name, item in root.get("include", {}).items()
            ],
        ]
    maps = [("Diffuse", "jpg"), ("nor_gl", "jpg"), ("arm", "jpg")]
    if height:
        maps.append(("Displacement", "png"))
    chosen = []
    for role, ext in maps:
        item = files.get(role, {}).get(size, {}).get(ext)
        if not item:
            raise ValueError(f"Missing {size} {role} {ext}. Inspect available maps.")
        chosen.append((role, f"{role}.{ext}", item))
    return chosen


def download(path, item):
    md5 = hashlib.md5(usedforsecurity=False)
    sha = hashlib.sha256()
    path.parent.mkdir(parents=True, exist_ok=True)
    with request(item["url"]) as stream, path.open("xb") as dest:
        while chunk := stream.read(1024 * 1024):
            if dest.tell() + len(chunk) > item["size"]:
                raise ValueError("Oversized download")
            dest.write(chunk)
            md5.update(chunk)
            sha.update(chunk)
    if path.stat().st_size != item["size"] or md5.hexdigest() != item["md5"]:
        raise ValueError(f"Download failed integrity check for {path.name}")
    return sha.hexdigest()


def pack_model(directory, output):
    """Pack a single-buffer Poly Haven glTF without resampling geometry or images."""
    doc = json.loads((directory / "model.gltf").read_text(encoding="utf-8"))
    if doc["asset"]["version"] != "2.0" or not doc.get("meshes"):
        raise ValueError("Expected glTF 2 meshes")
    if len(doc.get("buffers", [])) != 1:
        raise ValueError("Expected one external geometry buffer")
    if "EXT_meshopt_compression" in doc.get("extensionsUsed", []):
        raise ValueError("Use the source Blender file for compressed geometry")

    def dependency(part):
        uri = part.pop("uri", "")
        if not uri or not (directory / local_name(uri)).is_file():
            raise ValueError(f"Missing glTF dependency {uri!r}")
        return directory / uri

    buffer = doc["buffers"][0]
    parts = [dependency(buffer)]
    length = parts[0].stat().st_size
    if length != buffer["byteLength"]:
        raise ValueError("Geometry length mismatch")
    views = doc.setdefault("bufferViews", [])
    for view in views:
        start = view.get("byteOffset", 0)
        if (
            view["buffer"] != 0
            or start < 0
            or view["byteLength"] <= 0
            or start + view["byteLength"] > length
        ):
            raise ValueError("Invalid geometry buffer view")
    original_views = len(views)
    for item in doc.get("images", []):
        if "bufferView" in item:
            if (
                "uri" in item
                or not 0 <= item["bufferView"] < original_views
                or not item.get("mimeType")
            ):
                raise ValueError("Invalid embedded image")
            continue
        path = dependency(item)
        with Image.open(path) as image:
            if image.format not in {"PNG", "JPEG", "WEBP"}:
                raise ValueError("Unsupported glTF image")
            item["mimeType"] = Image.MIME[image.format]
        length += -length % 4
        item["bufferView"] = len(views)
        views.append(
            {"buffer": 0, "byteOffset": length, "byteLength": path.stat().st_size}
        )
        parts.append(path)
        length += path.stat().st_size
    buffer["byteLength"] = length
    length += -length % 4
    payload = json.dumps(doc, separators=(",", ":")).encode()
    payload += b" " * (-len(payload) % 4)
    with output.open("xb") as dest:
        dest.write(struct.pack("<4sII", b"glTF", 2, 28 + len(payload) + length))
        dest.write(struct.pack("<I4s", len(payload), b"JSON"))
        dest.write(payload)
        dest.write(struct.pack("<I4s", length, b"BIN\0"))
        for path in parts:
            with path.open("rb") as source:
                shutil.copyfileobj(source, dest, 1024 * 1024)
            dest.write(bytes(-dest.tell() % 4))
    return [
        {
            "name": m.get("name"),
            "alpha": m.get("alphaMode", "OPAQUE"),
            "color": "baseColorTexture" in m.get("pbrMetallicRoughness", {}),
            "normal": "normalTexture" in m,
            "roughness": "metallicRoughnessTexture"
            in m.get("pbrMetallicRoughness", {}),
        }
        for m in doc.get("materials", [])
    ]


def checksum(path):
    digest = hashlib.sha256()
    with path.open("rb") as source:
        while block := source.read(1024 * 1024):
            digest.update(block)
    return digest.hexdigest()


def fetch(asset, output, size="4k", height=False, plan=False):
    if not re.fullmatch(r"[a-z0-9_-]+", asset):
        raise ValueError("Use an asset ID from the Poly Haven asset page")
    if output.exists() or output.is_symlink():
        raise FileExistsError(output)
    info = metadata("info", asset)
    kind = {1: "surface", 2: "model"}.get(info["type"])
    if not kind:
        raise ValueError("Choose a texture or model. HDRIs use the sky skill.")
    chosen = select(metadata("files", asset), kind, size, height)
    record = {
        "asset": asset,
        "name": info["name"],
        "source": "https://polyhaven.com/a/" + asset,
        "provider": "Poly Haven",
        "authors": info.get("authors"),
        "license": "CC0",
        "kind": kind,
        "variant": size,
        "provider_dimensions": info.get("dimensions"),
        "files": [],
    }
    record["download_bytes"] = sum(item["size"] for _, _, item in chosen)
    if plan:
        record["files"] = [
            {"role": role, "path": name, "bytes": item["size"]}
            for role, name, item in chosen
        ]
        return record
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output.parent) as tmp:
        stage = Path(tmp) / "bundle"
        stage.mkdir()
        source = Path(tmp) / "source" if kind == "model" else stage
        for role, name, item in chosen:
            path = source / name
            entry = {
                "role": role,
                "path": name,
                "url": item["url"],
                "bytes": item["size"],
                "sha256": download(path, item),
            }
            if path.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"}:
                with Image.open(path) as image:
                    entry["pixels"] = list(image.size)
                    if kind == "surface" and max(image.size) != int(size[:-1]) * 1024:
                        raise ValueError(f"Unexpected resolution for {name}")
                    image.verify()
            record["files"].append(entry)
        if kind == "model":
            model = stage / "model.glb"
            record["materials"] = pack_model(source, model)
            record["model"] = {
                "path": model.name,
                "sha256": checksum(model),
            }
        elif len({tuple(f["pixels"]) for f in record["files"]}) != 1:
            raise ValueError("Mismatched surface map dimensions")
        with (stage / "scan.json").open("x", encoding="utf-8") as manifest:
            json.dump(record, manifest, indent=2)
            manifest.write("\n")
        stage.rename(output)
    return record


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("asset")
    parser.add_argument("output", type=Path)
    parser.add_argument("--size", choices=SIZES, default="4k")
    parser.add_argument(
        "--height", action="store_true", help="Also fetch PNG displacement for terrain"
    )
    parser.add_argument(
        "--plan",
        action="store_true",
        help="Show metadata and byte counts without downloading asset files",
    )
    args = parser.parse_args()
    print(
        json.dumps(
            fetch(args.asset, args.output, args.size, args.height, args.plan), indent=2
        )
    )
