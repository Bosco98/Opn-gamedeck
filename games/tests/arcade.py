"""Check each built arcade game via the console dev server. Set SNAP for screenshots."""
import os, json, shutil
from pathlib import Path
from playwright.sync_api import sync_playwright
games=json.loads((Path(__file__).parents[1]/'arcade/list.json').read_text())
out=os.getenv('SNAP')
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=shutil.which('chromium'),args=['--enable-unsafe-swiftshader'])
    for key in games:
        p=b.new_page(viewport={'width':640,'height':360})
        p.set_default_timeout(16000)
        errors=[]
        p.on('pageerror',lambda e: errors.append(str(e)))
        try:
            p.goto('http://localhost:5174/games/arcade/index.html?game='+key)
            p.locator('#options button').first.wait_for(timeout=6000)
            p.wait_for_timeout(440)
            if out:p.screenshot(path=f'{out}/{key}-menu.jpg')
            p.keyboard.press('Enter')
            p.keyboard.down('ArrowRight')
            p.keyboard.down('Space')
            p.wait_for_function('document.querySelector("#stats").innerText.length>0')
            p.wait_for_timeout(850)
            p.keyboard.up('ArrowRight')
            p.keyboard.up('Space')
            if out:p.screenshot(path=f'{out}/{key}.jpg')
            print(key,p.locator('#stats').inner_text(),errors,flush=True)
            p.keyboard.press('p')
            p.get_by_text('Resume',exact=True).click()
            p.keyboard.press('p')
            p.get_by_text('Main menu',exact=True).click()
            p.keyboard.press('2')
            p.wait_for_function('document.querySelector("#stats").innerText.includes("P2")')
            p.keyboard.down('f')
            p.keyboard.down('a')
            p.wait_for_timeout(200)
            if out:p.screenshot(path=f'{out}/{key}-two.jpg')
            p.keyboard.up('a')
            p.keyboard.up('f')
            p.keyboard.press('p')
            p.get_by_text('Restart',exact=True).click()
            p.wait_for_function('document.querySelector("#stats").innerText.includes("P2")')
            assert not errors,errors
        except Exception as e:
            print('FAILED',key,errors,str(e)[:240],flush=True)
            raise
        finally:
            p.close()
    b.close()
