"""Build a local-only Splotch cartridge from pinned MIT TypeScript sources."""

import html
import re
import shutil
import subprocess
import tempfile
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

HERE = Path(__file__).resolve().parent
REPO = "https://github.com/GabrielHub/splotch"
REV = "71c255f0cbe98f0b03c69174398bac69a2a787dd"
SKIP = set(
    "audio ambience band foley hushScore music orchestra orchestraWorker sfx songbook synth trackMeta trailer".split()
)


def allowed(path):
    p = Path(path)
    return path in ("index.html", "LICENSE") or (
        path.startswith("src/") and p.suffix in (".ts", ".css") and p.stem not in SKIP
    )


def checkout(root):
    def git(*cmd, data=None):
        return subprocess.run(
            ["git", *cmd],
            cwd=root,
            input=data,
            text=True,
            stdout=subprocess.PIPE,
            check=True,
        ).stdout

    git("init", "-q")
    git("remote", "add", "origin", REPO + ".git")
    git("config", "remote.origin.promisor", "true")
    git("config", "remote.origin.partialclonefilter", "blob:none")
    git("fetch", "-q", "--depth=1", "--filter=blob:none", "origin", REV)
    blobs = {}
    for line in git("ls-tree", "-r", REV).splitlines():
        meta, path = line.split("\t")
        if allowed(path):
            blobs[path] = meta.split()[2]
    git(
        "fetch",
        "-q",
        "--no-tags",
        "--no-write-fetch-head",
        "--filter=blob:none",
        "--stdin",
        "origin",
        data="".join(h + "\n" for h in blobs.values()),
    )
    git("checkout", "-q", REV, "--", *blobs)


def prepare(root):
    src = root / "src"
    for path in HERE.glob("package*.json"):
        shutil.copy(path, root)
    for name in ("pilots.ts", "audio.ts"):
        shutil.copy(HERE / name, src)
    (root / "public").mkdir(exist_ok=True)
    shutil.copy(HERE / "logo.svg", root / "public")
    (root / "vite.config.js").write_text("export default {base:'./'}\n")
    index = root / "index.html"
    page = re.sub(" +<link .*?>\n", "", index.read_text())
    index.write_text(
        page.replace("<head>", '<head><link rel="icon" href="./logo.svg">').replace(
            "/splotch.svg", "./logo.svg"
        )
    )

    def update(name, old, new):
        path = src / (name + ".ts")
        s = path.read_text()
        if s.count(old) != 1:
            raise ValueError((path, old))
        path.write_text(s.replace(old, new))

    def span(name, start, end, new):
        s = (src / (name + ".ts")).read_text()
        i = s.index(start)
        update(name, s[i : s.index(end, i)], new)

    span(
        "fighterArt",
        "async function fetchBinary",
        "const MISPRINT",
        """
import { pilots } from './pilots'
export async function loadHero() {
  if (!rosterLoaded) {
    commit([pilots(joints, creatures)])
    rosterLoaded = true
  }
}
export const loadHeroCore = loadHero, loadHeroRoster = loadHero

""",
    )
    span("hero", "      this.cloth = new Cloth(", "    }\n    this.animate(0", "")
    # Original geometric city silhouettes for chapter openers.
    chapter = src / "chapterArt.ts"
    imports = re.findall("import (\\w+) from './chapters/.*?avif'", chapter.read_text())
    for i, name in enumerate(imports):
        towers = "".join(
            f'<rect x="{x}" y="{250 + ((i + 4) * (x + 87)) % 510}" width="83" height="830"/>'
            for x in range(0, 800, 83)
        )
        color = ["f33f71", "7b4cf4", "ff8411", "18a4ef", "11c897", "275ad4"][i]
        (src / (name + ".svg")).write_text(
            f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000">
<path fill="#{color}" d="M0 0H800V1000H0Z"/><circle cx="450" cy="376" r="241" fill="#ffec99"/>
<g fill="#100f22" transform="skewY(-6)">{towers}</g>
<path fill="#ffebdc" d="M0 789L800 585V604L0 945Z"/><path fill="#100f22" d="M0 900H800V1000H0Z"/>
</svg>"""
        )
    span(
        "chapterArt",
        "import typeFoundry",
        "import type { Game }",
        "".join(f"import {name} from './{name}.svg'\n" for name in imports),
    )
    hint = (
        '<div class="deck-mix"><b>Load</b> with 1–4 or Select then X, B, Y or A on your phone. '
        "<b>Cast</b> with light or heavy (phone A or B).</div>"
    )
    update(
        "menu",
        "          difficulty(),\n      ]\n    case 'versus':",
        f"          difficulty() + '{hint}',\n      ]\n    case 'versus':",
    )
    update(
        "menu",
        "return ['How to play', guide(",
        f"return ['How to play', '{hint}' + guide(",
    )
    with (src / "style.css").open("a") as f:
        f.write("""
.deck-mix {font:600 calc(2.6 * var(--unit))/1.26 Barlow,sans-serif;
  color:#181323;background:#fffaf0ed;border-left:.4em solid #ff2f77;padding:.5em .8em}
.deck-mix b {font-weight:800}
""")
    update("menu", "/splotch.svg", "./logo.svg")
    span("menu", '<button data-act="trailer"', "${square('sound'", "")
    span(
        "menu",
        "          volume('musicVolume'",
        "      ]",
        "          volume('effectsVolume', 'SFX'),\n",
    )
    update(
        "menu",
        "btn('friends', 'Friends', 'friends', 'Couch or online')",
        "btn('couch', 'Same screen', 'friends')",
    )
    update(
        "main",
        "import * as trailer from './trailer'",
        "const trailer = {showing:()=>false}",
    )
    update(
        "main",
        "      if (menu.page === 'home' && k === 'look') return action('trailer')",
        "",
    )
    update(
        "main",
        "    } else if (cmd === 'trailer') trailer.watch(() => notify('Couldn’t play the trailer'))",
        "    }",
    )
    (src / "trackMeta.ts").write_text("export const tracks=[], songs={}\n")
    span("main", "  const codeFromLink", "  const initial", "")
    update(
        "main",
        "  const ctrl = new Controls(",
        (HERE / "menus.ts").read_text() + "  const ctrl = new Controls(",
    )
    update(
        "controls",
        "e.defaultPrevented || e.repeat",
        "(e.defaultPrevented && e.code !== 'Escape') || e.repeat",
    )
    update(
        "controls",
        "    addEventListener('keydown'",
        (HERE / "casts.ts").read_text() + "    addEventListener('keydown'",
    )
    update(
        "controls",
        "      input.ax = aim?.x ?? 0",
        """      if (input.mx || input.mz) this.lastAim = [input.mx, input.mz]
      input.ax = aim?.x ?? this.lastAim[0]""",
    )
    update(
        "controls",
        "      input.az = aim?.z ?? 0",
        "      input.az = aim?.z ?? this.lastAim[1]",
    )
    update(
        "main",
        "else if (page === 'rooms' || page === 'host' || page === 'couch') leave('friends')",
        "else if (page === 'couch') leave('play')",
    )
    update(
        "gamepads",
        "      this.latest = [...pads.values()]",
        "      pollPhones(pads)\n      this.latest = [...pads.values()]",
    )
    with (src / "gamepads.ts").open("a") as f:
        f.write((HERE / "pads.ts").read_text())
    update("controls", "  mouse?:", "  lastAim = [0, 0]\n  mouse?:")


def build(out):
    out.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as folder:
        root = Path(folder)
        checkout(root)
        prepare(root)
        subprocess.run(
            ["npm", "ci", "--ignore-scripts", "--no-audit", "--no-fund"],
            cwd=root,
            check=True,
        )
        subprocess.run(
            ["node", "node_modules/vite/bin/vite.js", "build"], cwd=root, check=True
        )
        shutil.copytree(root / "dist", out, dirs_exist_ok=True)
        notices = [root / "LICENSE"]
        for package in ("three", "@fontsource/barlow", "@fontsource/barlow-condensed"):
            dest = root / (Path(package).name + "-LICENSE.txt")
            shutil.copy(root / "node_modules" / package / "LICENSE", dest)
            notices.append(dest)
        (root / "BUILD.txt").write_text(
            f"Based on {REPO}/tree/{REV}. Use Node 24, npm ci --ignore-scripts and npx vite build. "
            "The OpenDeck controller bridge is built separately in games/upstream."
        )
        with ZipFile(out / "source.zip", "w", ZIP_DEFLATED) as z:
            for p in root.rglob("*"):
                if p.is_file() and p.relative_to(root).parts[0] not in (
                    ".git",
                    "node_modules",
                    "dist",
                ):
                    z.write(p, p.relative_to(root))
        licenses = "\n\n".join(html.escape(p.read_text()) for p in notices)
        (out / "credits.html").write_text(
            f"""<!doctype html><html lang="en"><meta charset="utf-8">
<title>Splotch credits</title><style>body{{padding:4vw;font:18px system-ui;max-width:72ch;margin:auto}}pre{{white-space:pre-wrap}}</style>
<h1>OpenDeck / Splotch</h1><p>Based on <a href="{REPO}/tree/{REV}">GabrielHub/splotch</a>.
Adapted for OpenDeck with local play, controller support, original robot pilots, chapter graphics,
lettering and sound effects. Includes Three.js and Barlow fonts.</p>
<a href="./source.zip">Download game source</a> · <a href="https://github.com/Bosco98/Opn-gamedeck">OpenDeck source</a>
<pre>{licenses}</pre></html>"""
        )
