"""Run against the built games and the console dev server on port 5174."""
from pathlib import Path
import json
from deck import local_room, shutil, sync_playwright


def controller(route):
    response = route.fetch()
    source = response.text().replace(
        "await OpenControl.join({ room, controller: MENU_PROFILE, name })",
        "(await window.opener.pair(room), window.opener.phones[0])",
    )
    route.fulfill(response=response, body=source)


def check(browser):
    context = browser.new_context(viewport={"width": 640, "height": 360}, has_touch=True)
    context.set_default_timeout(60000)
    context.route("**/src/deck-session.ts*", local_room)
    context.route("**/src/controller/main.ts*", controller)
    errors = []
    context.on("page", lambda p: p.on("pageerror", lambda e: errors.append(str(e))))
    deck = context.new_page()
    deck.goto("http://localhost:5174/")
    deck.get_by_role("button", name="Connect phone").click()
    deck.locator(".join-card").wait_for()
    room = deck.locator(".room b").inner_text()
    with deck.expect_popup() as opened:
        deck.evaluate("room=>{window.open('/controller.html?room='+room)}", room)
    phone = opened.value
    phone.get_by_text("Browse games", exact=True).wait_for()
    phone.locator('[data-btn="confirm"]').tap()
    sheet = phone.locator(".game-options")

    def tap(name):
        phone.get_by_role("button", name=name, exact=True).tap()

    arcade = json.loads((Path(__file__).parents[1] / "arcade/list.json").read_text())
    for i, name in enumerate(["Begin", "Start race", "Fight", "Archery"] + ["Solo"] * len(arcade)):
        deck.locator(".library").wait_for()
        if i:
            phone.locator('[data-dir="right"]').tap()
        deck.locator(".covers button").nth(i).and_(deck.locator('[aria-pressed=true]')).wait_for()
        phone.locator('[data-btn="confirm"]').tap()
        sheet.wait_for()
        if i == 2:
            tap("Next fighter")
            tap("CPU · Club")
            sheet.get_by_text("CPU · Street").wait_for()
        tap(name)
        if i == 3:
            tap("Play")
        sheet.wait_for(state="hidden")
        if i >= 4:
            title = list(arcade.values())[i-4]
            phone.get_by_role("button", name="A · "+title["a"], exact=True).tap()
            phone.get_by_role("button", name="B · "+title["b"], exact=True).tap()
        tap("Menu")
        tap("Resume")
        sheet.wait_for(state="hidden")
        tap("Menu")
        tap("Library")
        tap("Stay")
        tap("Library")
        tap("Leave game")
        deck.locator(".library").wait_for()
        assert not errors, errors
        print(name if i<4 else title["name"], "passed", flush=True)
    context.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        check(pw.chromium.launch(executable_path=shutil.which("chromium"),
                                 args=["--enable-unsafe-swiftshader"]))
