# /// script
# requires-python = ">=3.11,<3.12"
# dependencies = ["bpy==4.5.18", "numpy==1.26.4", "Pillow==13.0.0"]
# ///
"""Build full-resolution warehouse props from verified NVIDIA SimReady packages.

Usage: uv run convert_warehouse.py [--offline] [--output converted] crate [pallet carton cone drum]
Requires the bundled simready.py downloader next to this script.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
import io
import json
from pathlib import Path
import re
import struct
import tempfile
from types import SimpleNamespace

import bpy
from mathutils import Matrix
import numpy as np
from PIL import Image

import simready

# package ID, source BOM SHA-256, source triangle count, source texture side
ASSETS = {
    "crate": ("storage_crate_plasticBlack_a01", "ed238b8e6f6a9190f92a24f645b56eee8d0a5c8f02b2f76e3c36727b3648569b", 43934, 4096),
    "pallet": ("warehouse_pallet_a01", "aa218a0138a7453b32740654b23974d8fe9c71264278ae073f45b489a082e8b2", 304, 4096),
    "carton": ("warehouse_cardboardBox_sealed_d01", "4dbb3a8fbee2ee3ae15f91da252bde51ba787cfece59fa825443bed999211b39", 6510, 4096),
    "cone": ("construction_trafficCone_18inch_a01", "112034a67492b0551b5d8d97081280575e91efcc1c591e392cd0653dce2a171f", 16788, 2048),
    "drum": ("warehouse_storageDrum_screwLid_d01", "01fedcf465f5b44c5c410601ac4cf73d9c6cf7d59e5dc04e375d26217f7da568", 33385, 2048),
}


def prepare(name, args):
    key, expected, _, _ = ASSETS[name]
    flags = SimpleNamespace(package=key, action="fetch", offline=args.offline)
    provenance = simready.prepare(args.cache.resolve() / simready.REV, flags)
    package = Path(provenance["package_dir"])
    if sha256((package / simready.BOM).read_bytes()).hexdigest() != expected:
        raise ValueError(f"Source package changed: {key}")
    root, = provenance["root_usds"]
    if root != f"simready_usd/sm_{key}_01.usda":
        raise ValueError(f"Unexpected root for {key}")
    usd = package / root
    material = (usd.parent / "payloads/materials.usda").read_text()
    flags = set(re.findall(r"bool inputs:flip_tangent_v = (\d)", material))
    if flags != ({"1"} if name in {"crate", "pallet"} else {"0"}):
        raise ValueError(f"Check tangent-space conventions for {name}")
    return usd, provenance


def encode_texture(name, usd, suffix, png):
    path, = (usd.parent / "Textures").glob(f"*_{suffix}.png")
    with Image.open(path) as image:
        side = ASSETS[name][3]
        if image.size != (side, side) or image.mode not in {"RGB", "RGBA"}:
            raise ValueError(f"Unexpected texture {path}")
        if suffix == "nor" and name in {"crate", "pallet"}:
            r, g, b = image.split()
            image = Image.merge("RGB", (r, g.point(lambda x: 255 - x), b))
        # The tape uses this atlas as its opacity texture. BLEND alone cannot
        # preserve the translucent film if the source has lost its alpha.
        if name == "carton" and suffix == "alb":
            if image.mode != "RGBA" or not any(image.getchannel("A").histogram()[1:-1]):
                raise ValueError(f"Expected translucent packing tape in {path}")
        extrema = image.getextrema()
        if suffix == "orm" and extrema[1][0] == extrema[1][1]:
            raise ValueError(f"Uniform roughness in {path}")
        encoded = io.BytesIO()
        if png:
            image.save(encoded, format="PNG")
        else:
            image.save(encoded, format="WEBP", lossless=True, quality=80, method=4, exact=True)
        data = encoded.getvalue()
        with Image.open(io.BytesIO(data)) as decoded:
            if decoded.convert(image.mode).tobytes() != image.tobytes():
                raise ValueError(f"Image round trip changed pixels for {path}")
        return data, {"source": path.name, "size": image.size, "bytes": len(data), "extrema": extrema}


def export_geometry(name, usd, folder):
    """Flatten visible geometry into one mesh, preserving tape as a separate primitive."""
    if not bpy.app.background or bpy.data.filepath:
        raise RuntimeError("Run from a fresh stand-alone Python process")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.wm.usd_import(filepath=str(usd), import_materials=(name == "carton"), import_curves=False,
                          support_scene_instancing=False)
    bpy.context.view_layer.update()
    meshes = [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]
    if sum(len(obj.data.loop_triangles) for obj in meshes) != ASSETS[name][2]:
        raise ValueError(f"Unexpected triangle count for {name}")
    bpy.ops.object.select_all(action="DESELECT")
    for obj in meshes:
        mesh = obj.data
        if not mesh.has_custom_normals or not mesh.uv_layers.get("st"):
            raise ValueError("Check normals and UVs")
        mesh.transform(obj.matrix_world)
        obj.parent = None
        obj.matrix_world = Matrix.Identity(4)
        obj.select_set(True)
    obj = meshes[0]
    bpy.context.view_layer.objects.active = obj
    if len(meshes) > 1:
        if bpy.ops.object.join() != {"FINISHED"}:
            raise ValueError(f"Failed to join {name} meshes")
    mesh = obj.data
    # Blender is Z-up. glTF exporter maps (x,y,z) to (x,z,-y).
    if name in {"crate", "carton"}:
        mesh.transform(Matrix(((0, 1, 0, 0), (-1, 0, 0, 0), (0, 0, 1, 0), (0, 0, 0, 1))))
    points = np.array([vertex.co[:] for vertex in mesh.vertices])
    lo, hi = points.min(axis=0), points.max(axis=0)
    center = (hi + lo) * 0.5
    mesh.transform(Matrix.Translation((-center[0], -center[1], -lo[2])))
    mesh.update()
    obj.name = mesh.name = ASSETS[name][0]
    if name == "carton":
        tape = [i for i, mat in enumerate(mesh.materials) if "trans__plastic" in mat.name]
        if len(tape) != 1:
            raise ValueError("Expected a single tape material")
        ids = [int(p.material_index == tape[0]) for p in mesh.polygons]
        if set(ids) != {0, 1}:
            raise ValueError("Expected both tape and cardboard faces")
        mesh.materials.clear()
        for material in ("Paper and staples", "Tape"):
            mesh.materials.append(bpy.data.materials.new(material))
        for polygon, material in zip(mesh.polygons, ids):
            polygon.material_index = material
    for other in list(bpy.data.objects):
        if other != obj:
            bpy.data.objects.remove(other, do_unlink=True)
    bpy.context.view_layer.update()
    bpy.ops.export_scene.gltf(
        filepath=str(folder / "model.gltf"), export_format="GLTF_SEPARATE",
        export_materials="EXPORT" if name == "carton" else "NONE", export_vertex_color="NONE",
        export_normals=True, export_tangents=True, export_texcoords=True,
        export_yup=True, export_animations=False,
    )
    doc = json.loads((folder / "model.gltf").read_text())
    binary = bytearray((folder / doc["buffers"][0].pop("uri")).read_bytes())
    result, = doc["meshes"]
    primitives = result["primitives"]
    if sum(doc["accessors"][p["indices"]]["count"] for p in primitives) != 3 * ASSETS[name][2]:
        raise ValueError(f"Exported triangle count changed for {name}")
    for primitive in primitives:
        if set(primitive["attributes"]) != {"POSITION", "NORMAL", "TANGENT", "TEXCOORD_0"}:
            raise ValueError("Unexpected exported vertex attributes")
        if name == "carton":
            slot = doc["materials"][primitive["material"]]["name"]
            primitive["material"] = int(slot == "Tape")
        else:
            primitive["material"] = 0
        fix_tangents(doc, binary, primitive)
    return doc, binary, (hi - lo)[[0, 2, 1]].tolist()


def fix_tangents(doc, binary, primitive):
    def attribute(name, width):
        accessor = doc["accessors"][primitive["attributes"][name]]
        view = doc["bufferViews"][accessor["bufferView"]]
        offset = view.get("byteOffset", 0) + accessor.get("byteOffset", 0)
        stride = view.get("byteStride", width * 4)
        return np.ndarray((accessor["count"], width), "<f4", binary, offset, (stride, 4))

    # Reproject exported tangents onto the custom split normal plane. Blender
    # can leave a normal component at UV seams. Preserve tangent handedness.
    n = attribute("NORMAL", 3)
    t = attribute("TANGENT", 4)[:, :3]
    t -= n * np.sum(n * t, axis=1, keepdims=True)
    lengths = np.linalg.norm(t, axis=1, keepdims=True)
    if not np.all(lengths > 1e-6):
        raise ValueError("Degenerate tangent frame")
    t /= lengths


def align(data):
    data.extend(b"\0" * (-len(data) % 4))


def save(name, doc, binary, provenance, textures, dims, folder, png):
    images = doc["images"] = []
    for suffix, (data, _) in textures.items():
        align(binary)
        images.append({"name": suffix, "mimeType": "image/png" if png else "image/webp", "bufferView": len(doc["bufferViews"])})
        doc["bufferViews"].append({"buffer": 0, "byteOffset": len(binary), "byteLength": len(data)})
        binary.extend(data)
    doc["samplers"] = [{"magFilter": 9729, "minFilter": 9987}]
    if png:
        doc["textures"] = [{"source": i, "sampler": 0} for i in range(3)]
    else:
        doc["extensionsUsed"] = doc["extensionsRequired"] = ["EXT_texture_webp"]
        doc["textures"] = [{"extensions": {"EXT_texture_webp": {"source": i}}, "sampler": 0} for i in range(3)]
    doc["materials"] = [{
        "name": f"NVIDIA {name}",
        "pbrMetallicRoughness": {
            "baseColorTexture": {"index": 0},
            "metallicRoughnessTexture": {"index": 2},
        },
        "normalTexture": {"index": 1},
        "occlusionTexture": {"index": 2},
    }]
    if name == "carton":
        doc["materials"].append(dict(doc["materials"][0], name="Packing tape", alphaMode="BLEND"))
    codec = "PNG" if png else "WebP"
    changes = f"Converted from USD to glTF, triangulated, centered at floor, Y-up, PBR textures encoded losslessly as {codec}."
    if name in {"crate", "pallet"}:
        changes += " Inverted normal green channel for glTF."
    if name == "drum":
        changes += " Joined lid and body."
    if name in {"carton", "cone"}:
        changes += " Merged opaque materials that share a texture atlas."
    doc["asset"]["copyright"] = (
        f"{provenance['asset']} by NVIDIA. {provenance['source']} "
        f"CC BY 4.0 ({provenance['license_url']}). {changes}"
    )
    doc["buffers"][0]["byteLength"] = len(binary)
    align(binary)
    header = json.dumps(doc, separators=(",", ":")).encode()
    header += b" " * (-len(header) % 4)
    output = folder / (name + ".glb")
    with output.open("wb") as file:
        file.write(struct.pack("<4sII", b"glTF", 2, 28 + len(header) + len(binary)))
        file.write(struct.pack("<I4s", len(header), b"JSON"))
        file.write(header)
        file.write(struct.pack("<I4s", len(binary), b"BIN\0"))
        file.write(binary)
    metadata = {k: provenance[k] for k in ("asset", "source", "revision", "license", "creator", "license_url", "package_id")}
    metadata.update(changes=changes, dimensions_metres=dims, triangles=ASSETS[name][2],
                    textures={k: v[1] for k, v in textures.items()},
                    bytes=output.stat().st_size, sha256=sha256(output.read_bytes()).hexdigest())
    (folder / (name + ".json")).write_text(json.dumps(metadata, indent=2) + "\n")
    print(f"Wrote {output} ({output.stat().st_size:,} bytes). Size in metres: {dims}", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--offline", action="store_true")
    parser.add_argument("--cache", type=Path, default=Path(".simready-cache"))
    parser.add_argument("--output", type=Path, default=Path("converted"))
    parser.add_argument("--png", action="store_true", help="Embed PNG instead of lossless WebP")
    parser.add_argument("models", nargs="+", choices=ASSETS.keys())
    args = parser.parse_args()
    names = list(dict.fromkeys(args.models))
    args.output.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(4) as pool:
        inputs = dict(zip(names, pool.map(lambda n: prepare(n, args), names)))
        first, _ = inputs[names[0]]
        (args.output / "LICENSE-NVIDIA.txt").write_bytes((first.parent.parent / simready.LICENSE).read_bytes())
        geometry = {}
        for name, (usd, _) in inputs.items():
            with tempfile.TemporaryDirectory() as tmp:
                geometry[name] = export_geometry(name, usd, Path(tmp))
        textures = {n: {k: pool.submit(encode_texture, n, usd, k, args.png) for k in ("alb", "nor", "orm")}
                    for n, (usd, _) in inputs.items()}
        for name, (_, provenance) in inputs.items():
            maps = {k: f.result() for k, f in textures[name].items()}
            doc, binary, dims = geometry[name]
            save(name, doc, binary, provenance, maps, dims, args.output, args.png)


if __name__ == "__main__":
    main()
