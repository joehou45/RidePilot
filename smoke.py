from playwright.sync_api import sync_playwright
from pathlib import Path
import os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROME'],args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 p=b.new_page(viewport={'width':800,'height':450})
 errors=[];external=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda m:errors.append(m.text[:350]) if m.type=='error' else None)
 p.on('request',lambda r:external.append(r.url) if r.url.startswith('http') else None)
 p.set_default_timeout(90000)
 p.goto(Path('docs/index.html').absolute().as_uri())
 p.locator('#rolling').click()
 p.wait_for_function('speed>1.5 && state.s>3028.35')
 p.keyboard.press('v')
 p.wait_for_function('!active&&legacy.visible')
 p.keyboard.press('v')
 p.wait_for_function('active&&study.visible')
 p.click('#shower')
 p.wait_for_function('wet>.12&&state.rain')
 p.click('#hold')
 assert p.locator('dialog').is_visible()
 print(p.evaluate('({s:state.s,speed,wet})'),errors,external)
 assert not errors and not external
 b.close()
