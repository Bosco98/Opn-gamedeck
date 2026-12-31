import shutil
from pathlib import Path


def prepare(src: Path):
    shutil.copy(Path(__file__).with_name("circuitShade.ts"), src)
    mesh = src / "carMesh.ts"
    code = mesh.read_text()
    code = (
        "import { clearCoat, laminatedGlass, wheelAtlas, wheelFinish } "
        "from './circuitShade';\n" + code
    )
    start = code.index("  // A cubic falloff")
    damage = code.index("  const damage =", start)
    callback = code.index("    damage.apply(shader);", damage)
    glazing = code.index("  const glazing=", callback)
    code = code[:start] + code[damage:callback] + """    damage.apply(shader);
    clearCoat(shader);
  };
""" + code[glazing:]
    for old, new in [
        ("panels as p, tyreMap,", "panels as p,"),
        ("map:tyreMap()", "map:wheelAtlas()"),
        (
            "  const spinning = tyreMaterial.clone();",
            """  const spinning = tyreMaterial.clone();
  spinning.onBeforeCompile = tyreMaterial.onBeforeCompile = wheelFinish;""",
        ),
        (
            "  let currentLivery=livery;",
            """  glazing.onBeforeCompile = laminatedGlass;
  let currentLivery=livery;""",
        ),
        (
            "  };\n  return (track: SpeedwayTrack",
            "    laminatedGlass(shader);\n  };\n  return (track: SpeedwayTrack",
        ),
    ]:
        if code.count(old) != 1:
            raise ValueError(f"Unexpected carMesh.ts around {old!r}")
        code = code.replace(old, new)
    mesh.write_text(code)
