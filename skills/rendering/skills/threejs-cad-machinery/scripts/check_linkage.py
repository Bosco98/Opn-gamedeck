"""Planar pin-joint preflight in metres. Adapted from Caldera Run cr07_params.py."""

import argparse
import itertools
import json
import math
from pathlib import Path


def knee(start, end, lengths, branch):
    first, second = lengths
    if branch not in (-1, 1) or min(first, second) <= 0:
        raise ValueError("Expected positive links and branch -1 or 1")
    dy, dz = end[0] - start[0], end[1] - start[1]
    distance = math.hypot(dy, dz)
    if not abs(first - second) < distance < first + second:
        raise ValueError(f"Unreachable or singular pose at {end}")
    along = (first**2 - second**2 + distance**2) / (2 * distance)
    offset = branch * math.sqrt(max(0, first**2 - along**2))
    return (
        start[0] + (along * dy - offset * dz) / distance,
        start[1] + (along * dz + offset * dy) / distance,
    )


def point_distance(center, a, b):
    dy, dz = b[0] - a[0], b[1] - a[1]
    projection = ((center[0] - a[0]) * dy + (center[1] - a[1]) * dz) / (
        dy * dy + dz * dz
    )
    t = min(1, max(0, projection))
    return math.dist(center, (a[0] + dy * t, a[1] + dz * t))


def check(spec):
    start, lengths, targets = spec["start"], spec["lengths"], spec["targets"]
    obstacles = spec.get("obstacles", [])
    radius = spec["link_radius"]
    gap = spec.get("min_gap", 0)
    steps = spec.get("steps", 32)
    if not targets or type(steps) is not int or steps < 1:
        raise ValueError("Expected targets and positive integer steps")
    for pair in [start, lengths, *targets]:
        if len(pair) != 2 or not all(map(math.isfinite, pair)):
            raise ValueError("Expected finite pairs")
    if min(radius, gap) < 0 or not all(map(math.isfinite, [radius, gap])):
        raise ValueError("Invalid radius or gap")
    for disk in obstacles:
        if len(disk) != 3 or not all(map(math.isfinite, disk)) or disk[2] <= 0:
            raise ValueError("Invalid obstacle [Y,Z,radius]")
    points = [targets[0]]
    for a, b in itertools.pairwise(targets):
        points.extend(
            [
                [x + (y - x) * i / steps for x, y in zip(a, b)]
                for i in range(1, steps + 1)
            ]
        )
    worst = math.inf
    joints = []
    for index, end in enumerate(points):
        joint = knee(start, end, lengths, spec["branch"])
        joints.append(joint)
        for a, b, length in [(start, joint, lengths[0]), (joint, end, lengths[1])]:
            if not math.isclose(math.dist(a, b), length, rel_tol=1e-8):
                raise ValueError(f"Rigid length mismatch at sample {index}")
            for y, z, r in obstacles:
                clearance = point_distance((y, z), a, b) - radius - r
                worst = min(worst, clearance)
                if clearance < gap:
                    raise ValueError(
                        f"Sample {index}, obstacle {(y, z)}, gap {clearance:.6f} m"
                    )
    return {
        "samples": len(points),
        "target_knees": joints[::steps],
        "minimum_gap": worst if obstacles else None,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("spec", type=Path)
    args = parser.parse_args()
    try:
        print(json.dumps(check(json.loads(args.spec.read_text())), indent=2))
    except (ValueError, KeyError, TypeError, OSError) as exc:
        parser.error(str(exc))
