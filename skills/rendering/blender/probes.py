"""Bake the Cycles scene's six incident hemispheres at each street sample."""

import bpy
import numpy as np
from mathutils import Vector


def capture(grid, output):
    nx, ny, nz = grid["counts"]
    origin = grid["origin"]
    step = grid["spacing"]
    cols = min(256, nx * ny * nz * 6)
    rows = (nx * ny * nz * 6 + cols - 1) // cols
    scene = bpy.context.scene
    axes = [(1, 0, 0), (-1, 0, 0), (0, 0, 1), (0, 0, -1), (0, -1, 0), (0, 1, 0)]
    vertices, faces, uv = [], [], []
    corners = ((0, 0), (1, 0), (1, 1), (0, 1))
    offsets = []
    for axis in axes:
        n = Vector(axis)
        a = n.orthogonal().normalized()
        b = n.cross(a)
        offsets.append(
            [(n + a * (2 * u - 1) + b * (2 * v - 1)) * 0.001 for u, v in corners]
        )
    for z in range(nz):
        for y in range(ny):
            for x in range(nx):
                center = Vector(
                    (
                        origin[0] + x * step[0],
                        -origin[2] - z * step[2],
                        origin[1] + y * step[1],
                    )
                )
                for quad in offsets:
                    row, col = divmod(len(faces), cols)
                    first = len(vertices)
                    vertices.extend(center + v for v in quad)
                    faces.append(tuple(range(first, first + 4)))
                    uv.extend(((col + u) / cols, (row + v) / rows) for u, v in corners)
    mesh = bpy.data.meshes.new("Probe receivers")
    mesh.from_pydata(vertices, [], faces)
    layer = mesh.uv_layers.new()
    layer.data.foreach_set("uv", np.asarray(uv, "f").ravel())
    ob = bpy.data.objects.new("Street probes", mesh)
    scene.collection.objects.link(ob)
    for channel in ("diffuse", "glossy", "transmission", "shadow", "volume_scatter"):
        setattr(ob, "visible_" + channel, False)
    mat = bpy.data.materials.new("Probe white")
    mat.use_nodes = True
    mesh.materials.append(mat)
    tree = mat.node_tree
    image = bpy.data.images.new(
        "Probe faces", width=cols * 2, height=rows * 2, float_buffer=True
    )
    target = tree.nodes.new("ShaderNodeTexImage")
    target.image = image
    tree.nodes.active = target
    prev = bpy.context.view_layer.objects.active
    selected = bpy.context.selected_objects[:]
    margin = scene.render.bake.margin
    try:
        bpy.ops.object.select_all(action="DESELECT")
        ob.select_set(True)
        bpy.context.view_layer.objects.active = ob
        scene.render.bake.margin = 0
        result = bpy.ops.object.bake(
            type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, margin=0
        )
        if "FINISHED" not in result:
            raise RuntimeError("Probe bake failed")
        rgba = np.empty(cols * rows * 16, "f")
        image.pixels.foreach_get(rgba)
        values = rgba.reshape(rows, 2, cols, 2, 4).mean(axis=(1, 3)).reshape(-1, 4)
        rgb = values[: len(faces), :3].reshape(-1, 6, 3)
        if not np.isfinite(rgb).all() or rgb.max() <= 0:
            raise ValueError("Empty or nonfinite capture")
        lum = rgb @ np.array([0.2126, 0.7152, 0.0722])
        direction = lum[:, ::2] - lum[:, 1::2]
        amplitude = np.linalg.norm(direction, axis=1, keepdims=True)
        unit = direction / np.maximum(amplitude, 1e-6)
        ambient = np.minimum(rgb[:, ::2], rgb[:, 1::2]).mean(axis=1)
        color = ((rgb[:, ::2] - rgb[:, 1::2]) * unit[:, :, None]).sum(axis=1)
        # Opposing hues may subtract a channel. The unsigned shader tint
        # represents only positive contributions along the dominant axis.
        grid["clippedColorChannels"] = int(np.count_nonzero(color < 0))
        color = np.maximum(color, 0)
        packed = np.concatenate(
            [
                np.c_[unit * 0.5 + 0.5, amplitude / 2],
                np.c_[color / 2, ambient.mean(axis=1)],
            ]
        )
        peak = packed.max(axis=0)
        low = packed.min(axis=0)
        codes = np.rint(packed * 255)
        if not np.isfinite(codes).all() or np.any(codes < 0) or np.any(codes > 255):
            raise ValueError(
                f"Probe exceeds RGBA8 range. Update bake and shader scales. Min {low}, max {peak}"
            )
        print("Maximum ambient", ambient.mean(axis=1).max(), "packed peaks", peak)
        encoded = codes.astype("uint8")
        encoded.tofile(output)
        print(output, encoded.shape, np.percentile(amplitude, [0, 50, 100]))
    finally:
        scene.render.bake.margin = margin
        bpy.data.objects.remove(ob, do_unlink=True)
        bpy.data.meshes.remove(mesh)
        bpy.data.materials.remove(mat)
        bpy.data.images.remove(image)
        for item in selected:
            item.select_set(True)
        bpy.context.view_layer.objects.active = prev
