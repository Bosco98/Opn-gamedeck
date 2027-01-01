"""Blender 4.4 offline helper for one skinned biped and same-skeleton FBX takes."""

import json
import math
import re
import struct
import sys
import tempfile
from pathlib import Path

import bpy
from mathutils import Matrix, Vector


def load(path):
    previous_actions = set(bpy.data.actions)
    before = set(bpy.data.objects)
    bpy.ops.import_scene.fbx(
        filepath=str(path.resolve()),
        automatic_bone_orientation=False,
        use_anim=True,
        ignore_leaf_bones=False,
    )
    objects = set(bpy.data.objects) - before
    rigs = [obj for obj in objects if obj.type == "ARMATURE"]
    if len(rigs) != 1:
        raise ValueError(f"{path.name}: expected one armature")
    if len(set(bpy.data.actions) - previous_actions) > 1:
        raise ValueError("Split multiple FBX actions into individual files")
    return rigs[0], objects


def topology(rig):
    return {b.name: b.parent.name if b.parent else None for b in rig.data.bones}


def rest_fit(target, source):
    parents = topology(target)
    other = topology(source)
    differences = sorted(
        n
        for n in parents.keys() | other.keys()
        if n not in parents or n not in other or parents[n] != other[n]
    )
    if differences:
        raise ValueError(
            f"Retarget separately. Missing or reparented joints: {differences[:8]}"
        )
    roots = [name for name, parent in parents.items() if parent is None]
    if len(roots) != 1 or not roots[0].lower().endswith("hips"):
        raise ValueError("Expected a single Hips root")
    if target.parent or source.parent:
        raise ValueError("Expected unparented FBX armatures")
    for rig in (source, target):
        scale = rig.matrix_world.to_scale()
        if (
            min(scale) <= 0
            or max(scale) / min(scale) > 1.0001
            or rig.matrix_world.is_negative
        ):
            raise ValueError("Expected positive uniform armature scale")
    if (
        abs(
            source.matrix_world.to_quaternion().dot(target.matrix_world.to_quaternion())
        )
        < 0.99999
    ):
        raise ValueError("Normalize object axes before importing")
    hip = roots[0]
    ratio = (
        target.data.bones[hip].head_local.length
        / source.data.bones[hip].head_local.length
        if source.data.bones[hip].head_local.length > 1e-6
        else 1
    )
    if ratio <= 0:
        raise ValueError("Incompatible hip origins")
    axes = {}
    for bone in target.data.bones:
        src = source.data.bones[bone.name]
        # Express each source rotation delta in the target bone's rest basis.
        axes[bone.name] = (
            bone.matrix_local.to_quaternion().inverted()
            @ src.matrix_local.to_quaternion()
        )
    return hip, ratio, axes


def bake(target, source, name):
    scene = bpy.context.scene
    if not source.animation_data or not source.animation_data.action:
        raise ValueError(f"{name}: missing action")
    take = source.animation_data.action
    if any(not curve.data_path.startswith("pose.bones[") for curve in take.fcurves):
        raise ValueError("Bake object motion onto the hips first")
    start, end = take.frame_range
    if end <= start or abs(scene.render.fps / scene.render.fps_base - 30) > 0.001:
        raise ValueError("Expected a nonempty 30 fps take")
    hip, ratio, axes = rest_fit(target, source)
    data = target.animation_data_create()
    for track in data.nla_tracks:
        track.mute = True
    action = bpy.data.actions.new(name)
    data.action = action
    last = {}
    frames = round(end - start)
    if frames < 1 or abs(frames - (end - start)) > 0.001:
        raise ValueError("Resample to integer frame intervals")
    for i in range(frames + 1):
        frame = start + i
        scene.frame_set(math.floor(frame), subframe=frame - math.floor(frame))
        for joint, axis in axes.items():
            src = source.pose.bones[joint]
            dst = target.pose.bones[joint]
            if (src.scale - Vector((1, 1, 1))).length > 0.001 or (
                joint != hip and src.location.length * source.scale.x > 0.001
            ):
                raise ValueError(
                    f"Unsupported scale or non-root translation on {joint}"
                )
            q = axis @ src.matrix_basis.to_quaternion() @ axis.inverted()
            if joint in last and q.dot(last[joint]) < 0:
                q.negate()
            last[joint] = q
            dst.rotation_mode = "QUATERNION"
            dst.rotation_quaternion = q
            dst.keyframe_insert("rotation_quaternion", frame=i)
            if joint == hip:
                dst.location = (axis @ src.location) * ratio
                dst.keyframe_insert("location", frame=i)
    data.action = None
    track = data.nla_tracks.new()
    track.name = name
    track.strips.new(name, 0, action)
    track.mute = True
    return frames / 30


def inspect_export(path, durations):
    with path.open("rb") as stream:
        magic, version, size, length, kind = struct.unpack("<4sIII4s", stream.read(20))
        if (magic, version, size, kind) != (b"glTF", 2, path.stat().st_size, b"JSON"):
            raise ValueError("Invalid GLB header")
        doc = json.loads(stream.read(length))
    clips = doc.get("animations", [])
    if (
        not doc.get("skins")
        or not doc.get("meshes")
        or sorted(c["name"] for c in clips) != sorted(durations)
    ):
        raise ValueError("Missing skinned mesh or incorrect animation names")
    for clip in clips:
        times = [doc["accessors"][s["input"]] for s in clip["samplers"]]
        duration = max(t["max"][0] for t in times) - min(t["min"][0] for t in times)
        if abs(duration - durations[clip["name"]]) > 0.001:
            raise ValueError(f"Unexpected duration for {clip['name']}: {duration}")


def assemble(body, takes, output):
    if (
        not bpy.app.background
        or bpy.data.filepath
        or output.exists()
        or output.is_symlink()
    ):
        raise ValueError("Use a fresh background session and a new output file")
    if output.suffix.lower() != ".glb" or not takes:
        raise ValueError("Expected an output.glb and named FBX takes")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    target, objects = load(body)
    for obj in objects:
        obj.animation_data_clear()
    if not any(obj.type == "MESH" and obj.find_armature() == target for obj in objects):
        raise ValueError("Body must include skinned geometry")
    for bone in target.pose.bones:
        bone.matrix_basis = Matrix.Identity(4)
    durations = {}
    for name, path in takes:
        if not re.fullmatch(r"[A-Za-z][A-Za-z0-9_-]{0,47}", name) or name in durations:
            raise ValueError("Supply unique short action names")
        source, temporary = load(path)
        durations[name] = bake(target, source, name)
        for obj in temporary:
            bpy.data.objects.remove(obj, do_unlink=True)
    for track in target.animation_data.nla_tracks:
        track.mute = False
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        if obj.type in {"ARMATURE", "MESH"}:
            obj.select_set(True)
    bpy.context.view_layer.objects.active = target
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output.parent) as temp:
        path = Path(temp) / "actor.glb"
        bpy.ops.export_scene.gltf(
            filepath=str(path),
            export_format="GLB",
            use_selection=True,
            export_animations=True,
            export_animation_mode="NLA_TRACKS",
            export_frame_range=False,
            export_force_sampling=True,
            export_rest_position_armature=True,
        )
        inspect_export(path, durations)
        path.rename(output)
    print("Validated clips in seconds", durations)


if __name__ == "__main__":
    body, output, *args = sys.argv[sys.argv.index("--") + 1 :]
    pairs = [arg.split("=", 1) for arg in args]
    assemble(Path(body), [(name, Path(path)) for name, path in pairs], Path(output))
