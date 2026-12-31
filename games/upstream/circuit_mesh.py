from pathlib import Path
import shutil


def prepare(src: Path):
    shutil.copy(Path(__file__).with_name("circuitMesh.ts"), src / "circuitMesh.ts")
    mesh = src / "carMesh.ts"
    code = mesh.read_text().replace("class Surface {", "export class Surface {")
    start = code.index("  // Recessed exhaust mouths")
    stop = code.index("  // Sloping windscreen", start)
    code = code[:start] + code[stop:]
    start = code.index("  // Layback spoiler")
    stop = code.index("  return {body:body.geometry()", start)
    code = (
        "import { buildAero } from './circuitMesh';\n"
        + code[:start]
        + "  buildAero(body,brakes,rival,distant,span,(u,v,d)=>endPoint(rear,u,v,d));\n"
        + code[stop:]
    )
    mesh.write_text(code)
