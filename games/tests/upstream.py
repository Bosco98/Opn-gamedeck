"""Phone UI to real game via the in-memory room from deck.py on port 5174."""

from pathlib import Path
from os import environ
from phone_menus import controller, local_room, shutil, sync_playwright


def check(browser, game):
    context = browser.new_context(
        viewport={"width": 640, "height": 360}, has_touch=True
    )
    context.set_default_timeout(90000)
    context.route("**/src/deck-session.ts*", local_room)
    context.route("**/src/controller/main.ts*", controller)
    errors = []
    context.on("page", lambda p: p.on("pageerror", lambda e: errors.append(str(e))))
    context.on(
        "response",
        lambda r: (
            print("HTTP", r.status, r.url[:170], flush=True)
            if r.status >= 400
            else None
        ),
    )
    deck = context.new_page()
    try:
        deck.goto("http://localhost:5174/")
        deck.get_by_role("button", name="Connect phone").click()
        deck.locator(".join-card").wait_for()
        room = deck.locator(".room b").inner_text()
        with deck.expect_popup() as opened:
            deck.evaluate("room=>{window.open('/controller.html?room='+room)}", room)
        phone = opened.value
        phone.get_by_text("Browse games", exact=True).wait_for()
        phone.locator('[data-btn="confirm"]').tap()
        title = {
            "aurelia": "Aurelia",
            "rolling": "Circuit Series",
            "gforce": "G-Force X",
        }[game]
        deck.locator(".covers").get_by_role("button", name=title, exact=True).click()
        phone.locator('[data-btn="confirm"]').tap()
        frame = deck.locator("iframe").element_handle().content_frame()
        frame.wait_for_function('window.deckScreen?.()==="title"')

        def tap(name):
            phone.get_by_role("button", name=name, exact=True).tap()

        def snap(s):
            if environ.get("SNAP"):
                deck.screenshot(
                    path=str(Path(environ["SNAP"]) / (game + "-" + s + ".jpg"))
                )

        def state():
            return frame.evaluate("deckScreen()")

        print(game, "loaded", flush=True)
        tap("Begin journey" if game == "aurelia" else "Start")
        for j in range(24):
            phone.wait_for_timeout(1050)
            current = state()
            print(game, current, flush=True)
            if current in ["play", "loading"]:
                break
            if j == 0:
                snap("menu")
            if game == "rolling" and j > 3 and current == "gear":
                continue
            if current == "title":
                tap("Start")
            else:
                tap("Confirm")
        frame.wait_for_function('deckScreen()==="play"')
        phone.locator(".game-options").wait_for(state="hidden")
        frame.evaluate("""() => {
           window.keyLog = []
           for (const type of ['keydown','keyup']) addEventListener(type,e=>keyLog.push([type,e.code]),true)
        }""")
        if game == "gforce":
            tap("Slide left")
            frame.wait_for_function("keyLog.some(([t,k])=>k==='KeyQ' && t==='keyup')")
        if environ.get("SNAP"):
            phone.screenshot(path=str(Path(environ["SNAP"]) / (game + "-phone.jpg")))
        key = phone.locator('[data-btn="a"]').first
        pos = key.bounding_box()
        phone.mouse.move(pos["x"] + pos["width"] / 2, pos["y"] + pos["height"] / 2)
        phone.mouse.down()
        expected = "ArrowUp" if game == "rolling" else "Space"
        frame.wait_for_function(
            "code=>keyLog.some(([t,k])=>k===code && t==='keydown')", arg=expected
        )
        if game == "aurelia":
            deck.evaluate("send(0,'move',{x:0,y:-1})")
        phone.wait_for_timeout(18000 if game == "gforce" else 4000)
        snap("play")
        phone.mouse.up()
        frame.wait_for_function(
            "code=>keyLog.some(([t,k])=>k===code && t==='keyup')", arg=expected
        )
        deck.evaluate("send(0,'move',{x:0,y:0})")
        if game == "aurelia":
            tap("Menu")
            tap("Island map")
            frame.wait_for_function('deckScreen()==="atlas"')
            tap("Back")
            frame.wait_for_function('deckScreen()==="play"')
            phone.locator(".game-options").wait_for(state="hidden")
        tap("Menu")
        tap("Resume")
        print(game, "resuming", state(), flush=True)
        frame.wait_for_function('deckScreen()==="play"')
        phone.locator(".game-options").wait_for(state="hidden")
        tap("Menu")
        tap("Library")
        tap("Leave game")
        deck.locator(".library").wait_for()
        assert not errors, errors
        print(game, "passed", flush=True)
    except Exception:
        print(game, errors, deck.locator("body").inner_text()[:210], flush=True)
        if "phone" in locals():
            print(phone.locator("body").inner_text()[:210], flush=True)
        raise
    finally:
        context.close()


if __name__ == "__main__":
    import sys

    with sync_playwright() as pw:
        b = pw.chromium.launch(
            executable_path=shutil.which("chromium"),
            args=["--enable-unsafe-swiftshader"],
        )
        for name in sys.argv[1:] or ["gforce", "aurelia", "rolling"]:
            check(b, name)
