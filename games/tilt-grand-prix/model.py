"""Build the two Sculta meshes. Pass a PNG path to render the whole assembly."""
import os
from pathlib import Path
import subprocess
import sys

tool = os.environ.get("SCULTA", "sculta")
base = Path(__file__).parent
parts = ["alta", "wheel"]
def build(name, *flags, source=None):
    subprocess.run([tool, "eval", "--scene", *flags, name], input=source,
                   cwd=base, check=True, text=True)

for part in parts:
    build(part + ".sculta", "--out", part + ".glb")

if len(sys.argv) > 1:
    assembly = (base / "alta.sculta").read_text()
    for part in (base / "wheel.sculta").read_text().splitlines():
        if not part.strip() or part.startswith("#"):
            continue
        name, expression = part.split("=", 1)
        for side, sign in [("L", -1), ("R", 1)]:
            for axle, y, width in [("front", 1.43, .873), ("rear", -1.43, .932)]:
                assembly += (f"{name.strip()}_{axle}{side}={expression} | rot(0,{90*sign},0)"
                             f" | move({sign*width},{y},.37)\n")
    build("-", "--render", str(Path(sys.argv[1]).resolve()), "--size", "1400",
          "--view", "iso", "--aa", source=assembly)
