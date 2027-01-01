"""Build pinned, source-only game dependencies after Vite has bundled the bridge."""

import html
import re
import shutil
import subprocess
import tempfile
import time
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

here = Path(__file__).resolve().parent
out = here.parents[1] / "console/public/games"
games = {
    "rolling": ("takJohn/rolling-start", "c65ed4632c7b0b4a826c4bd26c991b334de4486d"),
    "aurelia": (
        "ammosu/aurelia-isle-of-light",
        "fe24eacd37dca054957f7e5ba35b9ccb099b0da5",
    ),
    "gforce": ("farst8/G-FORCE-X", "ab6f29b9b42445f75658693c91626bf43f5561e7"),
}


def run(root, *cmd, data=None):
    attempts = 4 if cmd[:2] == ("git", "fetch") else 1
    for attempt in range(attempts):
        try:
            subprocess.run(cmd, cwd=root, check=True, input=data, text=True)
            return
        except subprocess.CalledProcessError:
            if attempt + 1 == attempts:
                raise
            time.sleep(2**attempt)


def source(root, game, repo, rev):
    run(root, "git", "init", "-q")
    run(root, "git", "remote", "add", "origin", "https://github.com/" + repo + ".git")
    run(root, "git", "config", "remote.origin.promisor", "true")
    run(root, "git", "config", "remote.origin.partialclonefilter", "blob:none")
    run(root, "git", "fetch", "-q", "--filter=blob:none", "--depth=1", "origin", rev)
    paths = subprocess.check_output(
        ["git", "ls-tree", "-r", "--name-only", rev], cwd=root, text=True
    ).splitlines()

    def allowed(p):
        if game == "rolling":
            if p.startswith("game/lan/") and p.endswith(".mjs"):
                return True
            if p in (
                "game/package.json",
                "game/package-lock.json",
                "game/vite.config.ts",
                "game/index.html",
                "game/LICENSE",
                "game/tsconfig.json",
                "CHANGELOG.md",
            ):
                return True
            return (
                p.startswith("game/src/")
                and p.endswith((".js", ".ts", ".css"))
                and Path(p).stem
                not in (
                    "harbourPrints",
                    "courseMarks",
                    "coursePosters",
                    "audio",
                    "calls",
                    "teamPanels",
                    "sponsors",
                )
            )
        if p in (
            "package-lock.json",
            "package.json",
            "tsconfig.json",
            "LICENSE",
            "README.md",
            "vite.config.ts",
            "vite.config.js",
        ):
            return True
        if game == "aurelia":
            return p == "index.html" or (
                p.startswith("src/")
                and p != "src/sound.js"
                and p.endswith((".css", ".js"))
            )
        if not p.startswith("src/"):
            return False
        # Keep only public domain field recordings. No external pack or tracks.
        return p.endswith((".ts", ".html", ".css", ".txt", ".md", ".json")) or (
            p.startswith("src/audio/grabaciones/")
            and p.endswith(".ogg")
            and Path(p).stem not in ("cascada", "catarata")
        )

    selected = list(filter(allowed, paths))
    listing = subprocess.check_output(
        ["git", "ls-tree", "-r", rev, "--", *selected], cwd=root, text=True
    )
    ids = "".join(line.split()[2] + "\n" for line in listing.splitlines())
    run(
        root,
        "git",
        "fetch",
        "-q",
        "--no-tags",
        "--no-write-fetch-head",
        "--filter=blob:none",
        "--stdin",
        "origin",
        data=ids,
    )
    run(root, "git", "checkout", "-q", rev, "--", *selected)


def change(path, a, b):
    text = path.read_text()
    if text.count(a) != 1:
        raise ValueError((path, a))
    path.write_text(text.replace(a, b))


def prepare(root, game):
    src = root / "src"
    if game == "aurelia":
        shutil.copy(here / "sound.js", src / "sound.js")
        with (src / "main.js").open("a") as f:
            f.write(
                "\nwindow.deckScreen=()=>panel||mode\ndocument.getElementById('music').hidden=true\n"
            )
        return
    # Use the built-in procedural letter rendering and system fonts.
    (src / "hud/typeface.ts").write_text(
        "export const TYPEFACE='system-ui,sans-serif'; export async function loadTypeface(){}"
    )
    lettering = src / "hud/lettering.ts"
    lettering.write_text(
        "\n".join(
            line
            for line in lettering.read_text().splitlines()
            if "fontData" not in line and "document.fonts.add(face)" not in line
        )
    )
    recording = src / "audio/recordings.ts"
    for name in ("cascada", "catarata"):
        change(
            recording,
            f"import {name} from './grabaciones/{name}.ogg?inline';",
            f"import {name} from './grabaciones/chorro.ogg?inline';",
        )
    change(
        src / "main.ts",
        "await pack.open();",
        "// OpenDeck uses the built-in courses only.",
    )
    change(
        src / "game/game.ts",
        "this.stage = stage;",
        """this.stage = stage;
    window.deckScreen = () => this.paused ? 'pause' : this.stage === 'race' && !this.session?.over ? 'play' : this.stage;""",
    )
    change(
        src / "hud/titleScreen.ts",
        "this.steps++;",
        'this.steps++; if(this.clicked || input.wasPressed("accept")) return true;',
    )
    with (src / "hud/front.css").open("a") as f:
        f.write((here / "modes.css").read_text())
    logic = src / "game/game.ts"
    change(logic, "this.listenForPacks();", "")
    data = logic.read_text()
    logic.write_text(
        data[: data.index("      pack: {")]
        + """
      pack: {contents:()=>'', news:()=>'', choose:()=>{}, forget:()=>{}, folderOff:()=>false, useFolder:()=>{}},
"""
        + data[
            data.index("      data: {", data.index("      pack: {")) : data.index(
                "  private listenForPacks"
            )
        ]
        + data[data.index("  private saveData") :]
    )
    screens = src / "hud/screens.ts"
    screens.write_text(
        "".join(
            line
            for line in screens.read_text().splitlines(True)
            if "label: 'Load pack'" not in line and "        removePack," not in line
        )
    )
    menu = src / "hud/modeMenu.ts"
    s = menu.read_text()
    s, n = re.subn(r"    \{\n      name: 'online',.*?\n    \},\n", "", s, count=1)
    assert n == 1
    menu.write_text(s)


def build(root, game, repo, rev):
    source(root, game, repo, rev)
    if game == "rolling":
        import circuit

        root = root / "game"
        circuit.prepare(root)
    else:
        prepare(root, game)
    run(root, "npm", "ci", "--ignore-scripts", "--no-audit", "--no-fund")
    run(root, "node", "node_modules/vite/bin/vite.js", "build")
    dest = out / game
    dest.mkdir(exist_ok=True)
    bridge = re.search(
        r'<script type="module"[^>]+></script>',
        (out / "upstream/index.html").read_text(),
    )[0]
    if game == "rolling":
        shutil.copytree(root / "dist/assets", dest / "assets", dirs_exist_ok=True)
    page = (
        root / ("dist/index.html" if game != "gforce" else "G-FORCE X.html")
    ).read_text()
    page = page.replace("<html ", f'<html data-cartridge="{game}" ', 1).replace(
        "<head>", "<head>" + bridge, 1
    )
    assert "data-cartridge" in page
    if "data:audio/mpeg" in page or any(root.rglob("src/**/*.mp3")):
        raise ValueError("Unexpected audio track")
    if game == "rolling" and (
        "data:image/jpeg;base64" in page or "Branding/Rolling-Start" in page
    ):
        raise ValueError("Unexpected embedded cover art")
    (dest / "index.html").write_text(page)
    with ZipFile(dest / "source.zip", "w", ZIP_DEFLATED) as z:
        for p in root.rglob("*"):
            if p.is_file() and p.relative_to(root).parts[0] not in (
                ".git",
                "node_modules",
                "dist",
                "G-FORCE X.html",
            ):
                z.write(p, p.relative_to(root))
        if game == "rolling":
            z.write(root.parent / "CHANGELOG.md", "CHANGELOG.md")
        z.write(root / "node_modules/three/LICENSE", "THREE-LICENSE.txt")
        for p in here.glob("*.*"):
            z.write(p, "opendeck/" + p.name)
        z.writestr(
            "BUILD.txt",
            f"{repo} at {rev}, modified for OpenDeck. Use Node 24. For Circuit Series move CHANGELOG.md one level above package.json. Run npm ci --ignore-scripts then npx vite build. The independent bridge is built by OpenDeck in games/upstream. See credits.html.",
        )
    notices = [
        root / "LICENSE",
        root / "node_modules/three/LICENSE",
        *root.glob("src/**/*.txt"),
        *root.glob("src/**/*.md"),
    ]
    licenses = "\n\n".join(html.escape(p.read_text()) for p in notices)
    (dest / "credits.html").write_text(
        f"""<!doctype html><html lang="en"><meta charset="utf-8"><title>Source and credits</title>
    <style>body{{padding:4vw;font:18px system-ui;max-width:72ch;margin:auto}}pre{{white-space:pre-wrap}}</style>
    <h1>OpenDeck / {repo.split('/')[-1]}</h1>
    <p>Based on <a href="https://github.com/{repo}/tree/{rev}">{repo}</a>. Modified for OpenDeck on 2026-12-31. Changes cover input, menus and media.</p>
    <a href="./source.zip">Download corresponding game source</a> · <a href="https://github.com/Bosco98/Opn-gamedeck">OpenDeck source and build instructions</a>
    <pre>{licenses}</pre></html>"""
    )


def fjordrush_credits():
    game = here.parent / "fjordrush"
    dest = out / "fjordrush"
    with ZipFile(dest / "source.zip", "w", ZIP_DEFLATED) as archive:
        for glob in ["src/**/*", "docs/*", "test/*", "tools/*", "*.ts", "*.json", "index.html", "KIT-LICENSE.txt", "README.md"]:
            for file in game.glob(glob):
                if file.is_file():
                    archive.write(file, file.relative_to(game))
    licenses = [game / "KIT-LICENSE.txt", *sorted((game / "docs").glob("*.txt"))]
    notices = html.escape("\n".join(file.read_text() for file in licenses))
    (dest / "credits.html").write_text(
        '<!doctype html><html lang="en"><meta charset="utf-8"><title>Fjordrush credits</title>'
        '<style>body{font:18px system-ui;max-width:70ch;margin:auto}pre{white-space:pre-wrap}</style>'
        '<h1>Fjordrush</h1><p>Original OpenDeck game. Poly Haven CC0 assets include Qwantani Dusk 2, Belfast Sunset, Snow 03 and Rock Face 03. '
        'Rendering starter and baking tools by Margin Systems.</p>'
        '<a href="source.zip">Standalone source</a><pre>' + notices + '</pre></html>'
    )


def attach_bridge(key):
    dest = out / key
    bridge = re.search(
        r'<script type="module"[^>]+></script>',
        (out / "upstream/index.html").read_text(),
    )[0]
    page = dest / "index.html"
    text = page.read_text().replace("<html", f'<html data-cartridge="{key}"', 1)
    assert "<head>" in text and "data-cartridge" in text
    page.write_text(text.replace("<head>", "<head>" + bridge, 1))


if __name__ == "__main__":
    for game, (repo, rev) in games.items():
        with tempfile.TemporaryDirectory() as folder:
            build(Path(folder), game, repo, rev)

    from splotch import port as splotch

    splotch.build(out / "splotch")
    fjordrush_credits()
    for key in ("fjordrush", "splotch"):
        attach_bridge(key)
