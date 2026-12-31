from pathlib import Path
import shutil


def patch(path, *edits):
    data = path.read_text()
    for old, new in edits:
        if data.count(old) != 1:
            raise ValueError(f"Unexpected Circuit Series source in {path.name}: {old}")
        data = data.replace(old, new)
    path.write_text(data)


def prepare(src):
    shutil.copy(Path(__file__).with_name("circuitPass.ts"), src)
    physics = src / "physics.ts"
    physics.write_text(
        "import {PassingMove} from './circuitPass';\n" + physics.read_text()
    )
    patch(
        physics,
        (
            "  private wake = 0;",
            "  readonly pass = new PassingMove();\n  private wake = 0;",
        ),
        ("    this.wake = 0;", "    this.pass.reset();\n    this.wake = 0;"),
        (
            "+ draftHeadroom(this.wake, this.gear)",
            "+ Math.max(draftHeadroom(this.wake, this.gear), this.pass.pull * 1.65)",
        ),
        (
            "drive + draftPull(this.wake)",
            "drive + draftPull(this.wake) + this.pass.pull",
        ),
    )
    patch(
        src / "main.ts",
        (
            "      const perfectShift = physEvents",
            """      if (!this.practice && !this.attack) {
        const pass=this.player.pass, before=pass.burst>0 || pass.exit>0;
        this.player.pass.step(dt,this.player,this.aiPack.cars,this.track.totalLength,
          hitIntensity>0 || Math.abs(this.player.lateral)>this.track.halfWidthAt(this.player.s),input.brake);
        if(!before && (pass.burst>0 || pass.exit>0))this.audio.playBeep(pass.perfect?820:640);
      }
      const perfectShift = physEvents""",
        ),
    )
    race = src.parent / "lan/race.mjs"
    patch(
        race,
        (
            "   if(!coast&&ev.lapCompleted)",
            """   if(racing&&!coast)p.pass.step(step,p,field,track.totalLength,
     d.impact>0 || Math.abs(p.lateral)>track.halfWidthAt(p.s),!!input.brake);
   if(!coast&&ev.lapCompleted)""",
        ),
    )
    for name, hook, player in [
        ("hud.ts", "    const level = Math.round(player.draftStrength", "player"),
        ("splitView.ts", "    this.label(4,displaySpeed", "p"),
    ]:
        file = src / name
        file.write_text("import {passCue} from './circuitPass';\n" + file.read_text())
        patch(
            file,
            (hook, f"    this.passCue({player}.pass);\n" + hook),
            (
                (
                    "  constructor(",
                    f"  private passCue: ReturnType<typeof passCue>;\n  constructor(",
                )
                if name == "hud.ts"
                else (
                    "  private map=document",
                    "  private passCue: ReturnType<typeof passCue>;\n  private map=document",
                )
            ),
            (
                (
                    "  constructor() {",
                    "  constructor() {\n    this.passCue=passCue(this.hudEl);",
                )
                if name == "hud.ts"
                else (
                    "    this.panel.append(this.map);",
                    "    this.panel.append(this.map);\n    this.passCue=passCue(this.panel);",
                )
            ),
        )
    with (src / "style.css").open("a") as css:
        css.write("""
.pass-cue {
 position:absolute; left:50%; bottom:4%; transform:translateX(-50%);
 pointer-events:none; z-index:4; white-space:nowrap; font:italic 850 clamp(11px,1.95vmin,21px)/1 system-ui;
 text-transform:uppercase; letter-spacing:.055em; color:var(--tone);
 padding:.55em 1em .65em; background:linear-gradient(90deg,var(--tone) var(--fill),#ffffff30 0) bottom left/100% 3px no-repeat, #0c1324e6;
 border-radius:4px;
}
#split-race .pass-cue {bottom:18%; font-size:clamp(10px,3.5cqh,16px)}
.pass-cue[hidden]{display:none}
""")
