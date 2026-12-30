"""Run after building games, with the console dev server on port 5174.

Replace only the room transport. Exercise the console, SDK sessions, iframe
bridge, and compiled games together. Use Python Playwright and Chromium.
"""
import os
import shutil
from playwright.sync_api import sync_playwright

# Both simulated phones share the browser storage, so clear the room token
# before connecting the second phone. Each session keeps its own resume token.
ROOM = """
const adapter = new MemoryAdapter()
window.phones = []
window.profiles = []
window.pulses = []
window.pair = async room => {
  sessionStorage.clear()
  const i = phones.length
  const phone = await OpenControl.join({adapter, room, controller:"menu", name:"Guest"+i})
  phones.push(phone)
  phone.on("vibrate", ({pattern}) => pulses.push([i,pattern]))
  phone.on("message", ({type,data}) => { if(type==="oc:profile") profiles[i]=data })
}
window.send = (i, event, data={}) => phones[i].sendInput(event, data)
"""

def local_room(route):
    response = route.fetch()
    source = response.text().replace("OpenControl\n}", "OpenControl, MemoryAdapter\n}", 1)
    source = source.replace("export class DeckSession", ROOM + "\nexport class DeckSession")
    source = source.replace("OpenControl.host({", "OpenControl.host({adapter,")
    route.fulfill(response=response, body=source)


def play(browser, phones):
    page = browser.new_page(viewport={"width": 960, "height": 540})
    page.set_default_timeout(15000)
    errors = []
    page.on("console", lambda msg: print(msg.type,msg.text[:200],flush=True) if msg.type=="error" else None)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    page.route("**/src/deck-session.ts*", local_room)
    page.goto("http://localhost:5174/")
    page.get_by_text("Start session").click()
    page.get_by_text("Browse games").wait_for()
    if phones:
        room = page.locator(".room b").inner_text()
        for _ in range(2):
            page.evaluate("pair", room)
        page.evaluate("send(0,'confirm')")
    else:
        page.get_by_text("Browse games").click()
    for index, profile in enumerate(["classic", "tilt", "classic"]):
        page.locator(".library").wait_for()
        if index:
            if phones:
                page.evaluate("send(0,'navigate',{dir:'right'})")
            else:
                page.keyboard.press("ArrowRight")
        page.locator(".covers button").nth(index).and_(page.locator('[aria-pressed=true]')).wait_for()
        title = page.locator(".feature h1").inner_text()
        if phones:
            page.evaluate("send(0,'confirm')")
        else:
            page.get_by_role("button", name="Play", exact=True).click()
        page.locator(".stage-hint").wait_for(state="attached")
        game = page.locator("iframe").element_handle().content_frame()
        game.locator("canvas").first.wait_for(state="attached")
        before = game.locator("body").inner_text()
        if phones:
            page.wait_for_function("p=>profiles.length===2 && [0,1].every(i=>profiles[i]?.profile===p)",arg=profile)
            page.evaluate("send(0,'buttonDown',{button:'a'})")
            page.wait_for_timeout(120)
            page.evaluate("send(0,'buttonUp',{button:'a'})")
            for slot in [0, 1]:
                page.evaluate("i=>send(i,'trigger',{side:'right',value:1})" if index==1 else
                              "i=>send(i,'move',{x:i?-1:1,y:0})",slot)
        else:
            assert page.evaluate("document.activeElement.tagName") == "IFRAME"
            page.keyboard.press("Enter")
            page.keyboard.down("ArrowUp" if index==1 else "ArrowRight")
        if index == 0 and phones:
            page.evaluate("send(1,'buttonDown',{button:'b'})")
            page.wait_for_function("pulses.some(([i,n])=>i===1 && n===18)")
            page.evaluate("send(1,'buttonUp',{button:'b'})")
        if index == 1:
            game.wait_for_function("Number(document.querySelector('.speed b')?.textContent)>30")
            if phones:
                page.evaluate("send(0,'tilt',{value:0.4}); send(0,'buttonDown',{button:'a'})")
            else:
                page.keyboard.down("Space")
        if index == 2:
            if phones:
                page.evaluate("send(0,'buttonDown',{button:'a'})")
            else:
                page.keyboard.down("j")
        page.wait_for_timeout(1600)
        after = game.locator("body").inner_text()
        print(title, "phones" if phones else "keyboard", after[:130].replace("\n"," "), flush=True)
        assert before != after, (title, before, errors)
        if phones:
            assert ["Two players", "P2", "GUEST1"][index] in after, after
        else:
            page.keyboard.up("Space")
            page.keyboard.up("j")
        if folder := os.getenv("SCREEN_DIR"):
            page.screenshot(path=f"{folder}/game-{index}-{'pair' if phones else 'solo'}.png")
        if phones:
            page.evaluate("send(1,'oc:home')")
            page.keyboard.press("Escape")
            page.wait_for_timeout(200)
            assert page.locator("iframe").count()==1
            page.evaluate("send(0,'oc:home')")
            page.wait_for_function("profiles.every(p=>p.view==='library')")
        else:
            page.keyboard.up("ArrowUp" if index==1 else "ArrowRight")
            page.keyboard.press("Escape")
        page.locator(".library").wait_for()
        assert not errors, errors
    page.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"),
            args=["--enable-unsafe-swiftshader","--use-angle=swiftshader"])
        for paired in [False, True]:
            play(browser, paired)
        browser.close()
