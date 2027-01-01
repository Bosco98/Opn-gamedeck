"""Run in a disposable background Blender session with a static scene."""

import json
import math
import runpy
import sys
from pathlib import Path

import bpy
import numpy as np

capture = runpy.run_path(str(Path(__file__).with_name("probes.py")))["capture"]


def bake(config, directory, size=2048, samples=48):
    grid = json.loads(Path(config).read_text())
    output = Path(directory)
    output.mkdir(parents=True, exist_ok=True)
    for key, length in [("origin", 3), ("spacing", 3), ("counts", 3), ("atlas", 4)]:
        if len(grid[key]) != length or not all(map(math.isfinite, grid[key])):
            raise ValueError(key)
    if not all(type(i) is int and i > 0 for i in grid["counts"]):
        raise ValueError("Invalid counts")
    x, z, width, depth = grid["atlas"]
    if min(width, depth, size, samples, *grid["spacing"]) <= 0:
        raise ValueError("Expected positive dimensions")
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = samples
    scene.cycles.max_bounces = 4
    scene.cycles.use_denoising = True
    scene.render.bake.use_selected_to_active = False
    scene.render.bake.target = "IMAGE_TEXTURES"
    scene.render.bake.use_clear = True
    bpy.ops.object.select_all(action="DESELECT")
    bpy.ops.mesh.primitive_plane_add(size=1, location=(x, -z, grid.get("height", 0)))
    plane = bpy.context.object
    plane.scale = (width, depth, 1)
    material = bpy.data.materials.new("Diffuse receiver")
    material.use_nodes = True
    material.node_tree.nodes.get("Principled BSDF").inputs[
        "Base Color"
    ].default_value = (*grid.get("albedo", [0.09, 0.085, 0.08]), 1)
    plane.data.materials.append(material)
    image = bpy.data.images.new(
        "Linear atlas", width=size, height=size, float_buffer=True
    )
    target = material.node_tree.nodes.new("ShaderNodeTexImage")
    target.image = image
    material.node_tree.nodes.active = target
    result = bpy.ops.object.bake(
        type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, margin=4
    )
    if "FINISHED" not in result:
        raise RuntimeError("Atlas bake failed")
    pixels = np.empty(size * size * 4, dtype=np.float32)
    image.pixels.foreach_get(pixels)
    rgba = pixels.reshape(-1, 4)
    peak = float(rgba[:, :3].max())
    if not np.isfinite(rgba).all() or peak <= 0:
        raise ValueError("Empty or nonfinite atlas")
    grid["range"] = peak
    grid["samples"] = samples
    grid["resolution"] = size
    rgba[:, :3] /= peak
    rgba[:, 3] = 1
    image.colorspace_settings.name = "Non-Color"
    image.pixels.foreach_set(pixels)
    image.filepath_raw = str((output / "light.png").resolve())
    image.file_format = "PNG"
    image.save()
    capture(grid, output / "probes.bin")
    (output / "grid.json").write_text(json.dumps(grid, indent=2) + "\n")


if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1 :]
    bake(*args[:2], *map(int, args[2:]))
