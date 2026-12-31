"""Attach a separate ground dust pool to each local driver's race effects."""

import shutil
from pathlib import Path


def prepare(src: Path):
    shutil.copy(Path(__file__).with_name("circuitDust.ts"), src)
    effects = src / "raceEffects.ts"
    code = effects.read_text()
    for anchor, line in (
        ("export class RaceEffects {", "  private readonly dust = new CircuitDust();"),
        (
            "    this.group.add(this.fragments.mesh, this.trails.mesh, this.smoke.mesh, this.sparks.mesh);",
            "    this.group.add(this.dust.mesh);",
        ),
        ("    this.fragments.reset();", "    this.dust.reset();"),
        (
            "    this.fragments.step(dt);",
            "    this.dust.update(this.now, dt, player, track);",
        ),
    ):
        if code.count(anchor) != 1:
            raise ValueError(f"Unexpected raceEffects.ts at {anchor}")
        code = code.replace(anchor, anchor + "\n" + line)
    effects.write_text("import { CircuitDust } from './circuitDust';\n" + code)
