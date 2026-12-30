"""Render the OpenDeck library covers with the arcade engine on port 5176."""
import base64
import json
import shutil
from pathlib import Path

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[2]
titles = json.loads((root / "games/arcade/list.json").read_text())
scene = """
import {view} from './view.js'
import {start} from './rules.js'
const id=new URL(location.href).searchParams.get('game')
const g=start(id,1),[p,q]=g.riders
if(g.road){
 const offset={gt:79,kart:32,jet:69,deck:81,wall:123,bike:45,ski:33}[id]
 for(const rider of g.riders)rider.s+=offset
 p.x=0
 p.dx=id==='jet'?4:-9
 if(q){q.x=-3.8;q.s+=4}
 if(id==='bike'||id==='wall'){p.y=.52;p.vy=9}
 if(id==='deck'){p.y=.48;p.flipped=true;p.angle=1.1}
}else if(id==='ink'){
 g.paint=g.paint.map((_,i)=>Math.sin(i*.4)+Math.sin(i*.12)>.3?1:0)
 p.face=-2.3
 g.shots=[{x:-5,z:1,i:1},{x:-5.8,z:.8,i:0}]
}else if(id==='court'){
 p.face=-2.3;p.held=.44;q.x=-7;q.z=-1
}else{
 p.face=-2.6;p.x=3;p.z=2;p.y=2
}
view(g)(g,true,true)
document.body.dataset.ready="yes"
"""
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("chromium"),
                                 args=["--enable-unsafe-swiftshader"])
    for key in titles:
        p = browser.new_page(viewport={"width": 1280, "height": 720})
        p.add_init_script("""const get=HTMLCanvasElement.prototype.getContext
            HTMLCanvasElement.prototype.getContext=function(type,opts){
              return get.call(this,type,{...opts,preserveDrawingBuffer:true})
            }""")
        p.route("**/arcade/main.js*", lambda r: r.fulfill(content_type="application/javascript",body=scene))
        p.on("pageerror", lambda e: print(e,flush=True))
        p.goto("http://localhost:5176/arcade/index.html?game="+key)
        p.wait_for_selector('body[data-ready=yes]',timeout=10000)
        data=p.locator("canvas").evaluate("c=>c.toDataURL('image/webp',.94)")
        (root / f"console/public/covers/{key}.webp").write_bytes(base64.b64decode(data.split(",")[1]))
        p.close()
    browser.close()
