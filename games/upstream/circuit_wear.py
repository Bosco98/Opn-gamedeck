"""Bake road repairs and extend the existing tyre trails on the pinned build."""

import shutil
from pathlib import Path


def prepare(src: Path):
    shutil.copy(Path(__file__).with_name("circuitWear.ts"), src)
    textures = src / "textures.ts"
    code = textures.read_text()
    pos = code.index("  // The apron, expansion joints")
    textures.write_text(
        "import { weatherAsphalt } from './circuitWear';\n"
        + code[:pos]
        + "  weatherAsphalt(ctx, seededRandom(highland ? 1921 : canyon ? 3373 : coast ? 5023 : harbour ? 6173 : 7507));\n"
        + code[pos:]
    )

    effects = src / "raceEffects.ts"
    code = effects.read_text()
    for before, after in [
        ("const SEGMENTS = 2048;", "const SEGMENTS = 4096;"),
        ("Array.from({length:40}", "Array.from({length:frontSlot + 1}"),
        (
            "    this.fragments.step(dt);",
            "    this.fragments.step(dt);\n"
            "    frontMarks(player, track, this.trails, this.tyres, this.across);",
        ),
    ]:
        if code.count(before) != 1:
            raise ValueError(f"Unexpected raceEffects.ts hook {before!r}")
        code = code.replace(before, after)
    effects.write_text(
        "import { frontMarks, frontSlot } from './circuitWear';\n" + code
    )
