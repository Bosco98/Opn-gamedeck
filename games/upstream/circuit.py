import re
import shutil
from pathlib import Path

here = Path(__file__).resolve().parent


def prepare(root):
    src = root / "src"
    shutil.copy(here / "sponsors.ts", src / "sponsors.ts")
    paint = src / "carPaint.ts"
    data = paint.read_text()
    paint.write_text(
        data[
            data.index("import * as THREE") : data.index("// Keep the rotation stable")
        ]
        + (here / "livery.ts").read_text()
    )
    front = src / "front.ts"
    front.write_text(
        front.read_text()
        .replace("['Split Screen','LAN Multiplayer']", "['Split Screen']")
        # No spoken transmission announcement in this version. Launch on
        # the next tick instead of counting down 1.2 s of simulation time.
        .replace("this.launchDelay=1.2;", "this.launchDelay=Number.EPSILON;")
    )
    shutil.copy(here / "motor.ts", src / "audio.ts")
    shutil.copy(here / "marks.ts", src / "courseMarks.ts")
    for name in ["harbourPrints", "coursePosters"]:
        (src / (name + ".ts")).write_text("export * from './courseMarks'")
    page = root / "index.html"
    s = re.sub(
        r' *<(link rel="icon"|meta (property="og|name="twitter)).*?>',
        "",
        page.read_text(),
    )
    s = re.sub(
        r'<h1 class="game-title".*?</h1>',
        """<h1 class="game-title"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 660 185"><text x="18" y="43" font-family="system-ui" font-size="34" fill="#85ffdb" letter-spacing="10">OPENDECK</text><text x="12" y="145" fill="white" font-family="system-ui" font-size="86" font-weight="1000" font-style="italic" textLength="630" lengthAdjust="spacingAndGlyphs">Circuit Series</text></svg></h1>""",
        s,
        flags=re.S,
    )
    page.write_text(
        s.replace(
            "<title>Rolling Start</title>", "<title>OpenDeck Circuit Series</title>"
        )
    )
    css = src / "style.css"
    css.write_text(
        re.sub(
            r"background:.*?data:image/svg.*", "background: #112442;", css.read_text()
        )
    )
    for name in ("harbourCity", "lan", "world", "endCredits", "credits"):
        file = src / (name + ".ts")
        file.write_text(
            file.read_text()
            .replace("ROLLING START", "OPENDECK")
            .replace("Rolling Start", "Circuit Series")
        )
    credits = src / "credits.ts"
    notes = credits.read_text()
    notes = (
        notes.replace("Original soundtrack", "Upstream soundtrack (not included)")
        .replace("Announcer & team radio", "Original voices (not included)")
        .replace("Circuit Series created by", "Original Rolling Start code by")
    )
    credits.write_text(notes)
    main = src / "main.ts"
    main.write_text(
        main.read_text().replace(
            "  constructor() {",
            """  constructor() {
    window.deckLayout=()=>layout;
    window.deckScreen=()=>this.pause.open?'pause':(this.splitScreen?this.splitScreen.racing:['racing','countdown'].includes(this.phase))?'play':this.phase==='title'?this.front?.page||'title':this.phase;
""",
            1,
        )
    )

    # Install the extensions after the original OpenDeck replacements. The
    # shading pass depends on the new mesh and both effects share the track.
    import circuit_mesh, circuit_shade, circuit_dusk, circuit_dust, circuit_wear, circuit_pass

    for module in (
        circuit_mesh,
        circuit_shade,
        circuit_dusk,
        circuit_dust,
        circuit_wear,
        circuit_pass,
    ):
        module.prepare(src)
