# /// script
# requires-python = ">=3.10"
# dependencies = ["Pillow>=10"]
# ///
"""Check embedded glTF 2 material inputs. This is a header audit, not a decoder."""
import argparse
import io
import json
import struct
import sys
from pathlib import Path

from PIL import Image


def entry(items, index):
    if type(index) is not int or not 0 <= index < len(items):
        raise ValueError(f"Invalid index {index!r}")
    return items[index]


def chunks(data):
    magic, version, total = struct.unpack_from("<4sII", data)
    if (magic, version, total) != (b"glTF", 2, len(data)):
        raise ValueError("Expected GLB 2 with matching file length")
    pos = 12
    while pos < total:
        size, kind = struct.unpack_from("<I4s", data, pos)
        pos += 8
        if size % 4 or pos + size > total:
            raise ValueError("Invalid chunk length")
        yield kind, data[pos:pos + size]
        pos += size


def dimensions(doc, binary, binding):
    tex = entry(doc["textures"], binding["index"])
    ext = tex.get("extensions", {})
    source = ext.get("KHR_texture_basisu", ext.get("EXT_texture_webp", tex))
    image = entry(doc["images"], source["source"])
    if "bufferView" not in image:
        return None
    view = entry(doc["bufferViews"], image["bufferView"])
    if view["buffer"] != 0:
        return None
    offset, size = view.get("byteOffset", 0), view["byteLength"]
    if offset < 0 or size <= 0 or offset + size > len(binary):
        raise ValueError("Invalid embedded image range")
    raw = binary[offset:offset + size]
    if raw.startswith(b"\xabKTX 20\xbb\r\n\x1a\n"):
        return struct.unpack_from("<II", raw, 20)
    with Image.open(io.BytesIO(raw), formats=["PNG", "JPEG", "WEBP"]) as im:
        return im.size


def audit(path, selected):
    parts = list(chunks(path.read_bytes()))
    if not parts or parts[0][0] != b"JSON":
        raise ValueError("Missing JSON chunk")
    doc = json.loads(parts[0][1])
    binary = dict(parts).get(b"BIN\0", b"")
    materials = doc.get("materials", [])
    if not materials:
        print("REVIEW no materials")
        return 1
    review = False
    for i in range(len(materials)) if selected is None else [selected]:
        mat = entry(materials, i)
        print(f"Material {i} {ascii(mat.get('name', ''))}")
        pbr = mat.get("pbrMetallicRoughness", {})
        for label, binding in [
            ("baseColor", pbr.get("baseColorTexture")),
            ("normal", mat.get("normalTexture")),
            ("roughness (G)", pbr.get("metallicRoughnessTexture")),
        ]:
            if binding is None:
                print(f"  REVIEW {label} missing")
                review = True
                continue
            size = dimensions(doc, binary, binding)
            if size is None:
                print(f"  REVIEW {label} outside embedded buffer")
                review = True
                continue
            small = min(size) < 1024
            status = "REVIEW" if small else "OK"
            print(f"  {status} {label} {size[0]}x{size[1]}")
            review |= small
    return int(review)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("glb", type=Path)
    parser.add_argument("--material", type=int, help="zero-based material index")
    args = parser.parse_args()
    try:
        sys.exit(audit(args.glb, args.material))
    except (ValueError, OSError, KeyError, TypeError, AttributeError, struct.error,
            Image.DecompressionBombError) as exc:
        parser.error(str(exc))
