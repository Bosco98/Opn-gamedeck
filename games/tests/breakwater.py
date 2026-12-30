"""Run after the games build with the console dev server on port 5174."""
from deck import local_room, shutil, sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("chromium"),
                                 args=["--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width": 960, "height": 540})
    page.set_default_timeout(25000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("**/src/deck-session.ts*", local_room)
    page.goto("http://localhost:5174/")
    page.get_by_role("button", name="Connect phone").click()
    page.locator(".join-card").wait_for()
    page.evaluate("pair", page.locator(".room b").inner_text())
    page.evaluate("send(0,'confirm')")
    page.locator(".covers button").nth(3).click()
    page.evaluate("send(0,'confirm')")
    page.locator(".stage-hint").wait_for(state="attached")
    game = page.frames[1]
    game.locator("#grid button").first.wait_for()
    assert game.locator("#grid button").count() == 12
    assert page.evaluate("profiles[0].profile") == "motion"
    tap = "send(0,'buttonDown',{button:'a'});send(0,'buttonUp',{button:'a'})"
    page.evaluate(tap)
    game.locator("#start").wait_for()
    page.evaluate(tap)
    game.locator("#hud").wait_for()
    for step in [1, 2, 3, 4, 0]:
        page.evaluate(f"send(0,'calibration',{{step:{step}}})")
        if step:
            game.locator(f"#calibration[data-step='{step}']").wait_for()
        else:
            game.locator("#calibration").wait_for(state="hidden")
    page.evaluate("send(0,'motion',{x:0,y:0,spin:0,swing:.72})")
    page.evaluate("send(0,'buttonDown',{button:'a'})")
    page.wait_for_timeout(300)
    page.evaluate("send(0,'buttonUp',{button:'a',cancelled:true})")
    page.wait_for_timeout(300)
    assert "1/6" in game.locator("#stat").inner_text()
    page.evaluate("send(0,'buttonDown',{button:'a'})")
    page.wait_for_timeout(500)
    page.evaluate("send(0,'buttonUp',{button:'a'})")
    game.wait_for_function("document.querySelector('#stat').textContent.includes('2/6')")
    page.evaluate("send(0,'oc:home')")
    page.locator(".library").wait_for()
    page.wait_for_function("profiles[0].view==='library'")
    assert not errors, errors
    print("Phone launched Breakwater, shot an arrow and returned to the library.")
    browser.close()
