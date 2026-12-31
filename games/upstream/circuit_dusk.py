"""Dusk lighting overlay for the pinned Circuit Series sources."""

import shutil
from pathlib import Path


def prepare(src: Path):
    shutil.copy(Path(__file__).with_name("circuitDusk.ts"), src)
    track = src / "track.ts"
    code = track.read_text()
    code = (
        "import { twilight, paintDusk, solarGlow, railLights } from './circuitDusk';\n"
        + code
    )
    code = code.replace(
        "    const path = new THREE.CurvePath",
        """    const axis = this.sunDirection;
    axis.y = Math.hypot(axis.x,axis.z)*twilight(this).elevation;
    axis.normalize();
    const path = new THREE.CurvePath""",
    )
    start = code.index(
        "    if (this.harbour) {",
        code.index("const gradient = ctx.createLinearGradient"),
    )
    end = code.index("    ctx.fillStyle = gradient;", start)
    code = code[:start] + "    paintDusk(this,gradient);\n" + code[end:]
    start = code.index(
        "        ` : late ? `", code.index("float angle = clamp(dot(rd,skySun)")
    )
    end = code.index("        #include <opaque_fragment>", start)
    code = code[:start] + "        ` : solarGlow}\n" + code[end:]
    code = code.replace(
        "if (late || this.canyon || this.coast || this.harbour) shader.vertexShader",
        "shader.vertexShader",
    ).replace("if(this.harbour) sky.frustumCulled=false;", "sky.frustumCulled=false;")
    code = code.replace(
        "this.motionSurface(curbMat, 12);",
        "this.motionSurface(curbMat, 12);\n    railLights(curbMat,this,true);",
    ).replace(
        "const wall = new THREE.Mesh(wGeo, wallMat);",
        "railLights(wallMat,this,false);\n      const wall = new THREE.Mesh(wGeo, wallMat);",
    )
    track.write_text(code)

    lights = src / "daylight.ts"
    code = lights.read_text()
    start = code.index("  setSky(")
    end = code.index("    this.right.set", start)
    lights.write_text(
        "import { duskLighting } from './circuitDusk';\n"
        "import type { SpeedwayTrack } from './track';\n"
        + code[:start]
        + """  setSky(track: SpeedwayTrack) {
    duskLighting(track,this.sun,this.fill);
    this.axis.copy(track.sunDirection);
"""
        + code[end:]
    )
    main = src / "main.ts"
    code = main.read_text()
    start = code.index("    const late =", code.index("  private setSky("))
    end = code.index("  }", start)
    main.write_text(
        "import { twilight } from './circuitDusk';\n"
        + code[:start]
        + """    this.daylight.setSky(track);
    const sky = twilight(track);
    this.scene.fog!.color.setHex(sky.fog);
    (this.scene.background as THREE.Color).set(sky.stops[5]);
"""
        + code[end:]
    )

    # Reuse the panoramic cloud noise and retain the port's city silhouette.
    landscape = src / "landscape.ts"
    code = landscape.read_text()
    start = code.index("      if (coast) {", code.index("export function paintClouds"))
    end = code.index("    }\n  }\n  ctx.putImageData", start)
    landscape.write_text(code[:start] + """      const glow = smoothstep(y,150,480);
      const edge = smoothstep(body - field[k-3*stride],2,24);
      const light = .64*rim + .36*edge;
      pixels[i]   += (128+118*glow-81*shadow+95*light-pixels[i])*density;
      pixels[i+1] += (99+45*glow-62*shadow+67*light-pixels[i+1])*density;
      pixels[i+2] += (164-30*glow-34*shadow+32*light-pixels[i+2])*density;
""" + code[end:])
    water = src / "coastWater.ts"
    water.write_text(
        water.read_text()
        .replace("Daylight horizon", "Sunset horizon")
        .replace("col*=1.+.72*crest;", "col*=.48+.36*crest;")
        .replace(
            "vec3(.56,.71,.84),vec3(.034,.28,.73)",
            "vec3(.93,.42,.34),vec3(.055,.105,.32)",
        )
    )
