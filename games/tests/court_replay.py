"""Run against the games Vite server on port 5176 with Python Playwright."""

import os
import shutil

from playwright.sync_api import sync_playwright


def replay(browser, sport):
    page = browser.new_page(viewport={"width": 640, "height": 360})
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    # Use the real menus, inputs and match loop. Skip only GPU draws between checks.
    page.add_init_script("""
        const raf = window.requestAnimationFrame.bind(window);
        window.requestAnimationFrame = fn => {
            if (fn.name === "render") window.frame = fn;
            else return raf(fn);
        };
        window.advance = count => {
            window.now ??= performance.now();
            for (let i=0; i<count && deckScreen()==="play"; i++)
                frame(now+=50);
        };
    """)

    def instrument(route):
        response = route.fetch()
        source = response.text().replace(
            "renderer.render(scene, camera);",
            "if(window.draw) renderer.render(scene, camera);",
        ).replace("function pose(p, dt)", "window.matchState=s; function pose(p, dt)")
        route.fulfill(response=response, body=source)

    for name in ("court", "main"):
        page.route(f"**/studio/{name}.js*", instrument)
    base = os.getenv("GAMES_URL", "http://localhost:5176")
    page.goto(f"{base}/studio/index.html?game={sport}")
    page.wait_for_function("window.frame && window.deckScreen?.()==='title'", polling=100)
    page.keyboard.press("Enter")
    page.keyboard.down("d")
    page.evaluate("advance(45)")
    page.keyboard.press("p")
    page.get_by_text("Restart", exact=True).click()
    assert page.evaluate("matchState.time===0 && matchState.score.every(v=>v===0)")
    page.evaluate("advance(42)")
    assert page.evaluate("matchState.control[0].vx > 0"), sport
    page.keyboard.up("d")
    page.evaluate("advance(6500)")
    assert page.evaluate("deckScreen()==='results'"), sport
    page.get_by_text("Play again", exact=True).click()
    assert page.evaluate("matchState.time===0 && matchState.score.every(v=>v===0)")
    page.evaluate("advance(40)")
    before = page.evaluate("matchState.roster.map(p=>[p.x,p.z])")
    page.keyboard.down("w")
    page.evaluate("advance(8); window.draw=true; advance(1)")
    assert page.evaluate("matchState.control[0].vz < 0"), sport
    assert page.evaluate("""prev=>matchState.roster.slice(3).some((p,i)=>
        Math.hypot(p.x-prev[i+3][0],p.z-prev[i+3][1])>.15)""", before), sport
    assert not errors, errors
    print(sport, "restart and rematch passed", flush=True)
    page.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            executable_path=shutil.which("chromium"), args=["--enable-unsafe-swiftshader"]
        )
        for sport in ("goldengoal", "nightshift"):
            replay(browser, sport)
        browser.close()
