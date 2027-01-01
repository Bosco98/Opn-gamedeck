"""Bundle the offline Fjordrush port with the host's locked Vite and Three.js."""

import html
import subprocess
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import shutil

here = Path(__file__).resolve().parent
rev = "9a6189f45dce35aa61c732524567ac881d1a5807"


def build(out):
    dest = out.resolve()
    deps = here.parents[1] / "node_modules"
    subprocess.run(
        ["node", deps / "vite/bin/vite.js", "build", "--base", "./", "--outDir", dest],
        cwd=here,
        check=True,
    )
    shutil.copy(here / "NOTICE.txt", dest)
    license_text = (deps / "three/LICENSE").read_text()
    with ZipFile(dest / "source.zip", "w", ZIP_DEFLATED) as archive:
        for p in [*here.glob("*.*"), *here.glob("src/**/*.js"), *here.glob("art/*")]:
            archive.write(p, p.relative_to(here))
        archive.writestr("THREE-LICENSE.txt", license_text)
        archive.writestr(
            "BUILD.txt",
            f"Lommehopp at {rev}. Install three@0.188.0 and vite@6 then run npx vite build --base ./ for the standalone game.",
        )
    (dest / "credits.html").write_text(
        f"""<!doctype html><html lang="en"><meta charset="utf-8">
<title>Fjordrush credits</title><style>body{{font:18px system-ui;max-width:70ch;margin:5vw auto}}pre{{white-space:pre-wrap}}</style>
<h1>Fjordrush</h1><p>Local edition based on the MIT-licensed
<a href="https://github.com/Walgermo/lommehopp/tree/{rev}">Lommehopp</a> race and terrain code.
OpenDeck added original visuals, controls, local menus and simplified tumble physics.
No upstream media or network service is included.</p>
<a href="./source.zip">Download source</a> · <a href="./NOTICE.txt">Original notices</a>
<p>Sky by Poly Haven (Belfast Sunset Pure Sky, CC0). Rendering tools by Margin Systems. Anton by the Anton Project Authors.</p><pre>{html.escape((here / "KIT-LICENSE.txt").read_text())}\n{html.escape((here / "anton.txt").read_text())}\n{html.escape(license_text)}\n{html.escape((here / "NOTICE.txt").read_text())}</pre></html>"""
    )
