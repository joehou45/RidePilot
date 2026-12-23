"""Run Driftway GP headless: every circuit and mode to the finish, input, menus and return to the map."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ['CHROME'], args=['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'])
    page = browser.new_page(viewport={'width': 640, 'height': 360})
    page.set_default_timeout(120000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text[:300]) if m.type == 'error' else None)
    page.goto(Path('docs/puzi/index.html').resolve().as_uri() + '?driftway=1')
    page.wait_for_function("GP.debug.screen==='home'")
    page.evaluate('GP.debug.stopLoop()')
    for track in ('night', 'dusk', 'dawn'):
        for mode in ('race', 'time', 'drift'):
            result = page.evaluate("""async([track,mode])=>{
              const D=GP.debug;Object.assign(D.save.set,{track,mode});await D.beginRace();D.stopLoop();D.skip()
              const key=(t,k)=>dispatchEvent(new KeyboardEvent(t,{key:k}))
              key('keydown','ArrowUp');for(let i=0;i<240;i++)D.advance(1/30)
              const typed=D.race.player.v;key('keyup','ArrowUp')
              D.race.player.auto=true
              for(let i=0;i<30000&&D.screen!=='end';i++){D.advance(1/30);if(i%900===0)D.draw(1/30)}
              return {typed,screen:D.screen,laps:D.race.player.laps,cars:D.race.cars.length,town:D.scenery.stats,ghost:!!D.save.ghost[track],calls:D.R.info.render.calls}
            }""", [track, mode])
            print(track, mode, {k: v for k, v in result.items() if k != 'town'})
            assert result['screen'] == 'end' and result['typed'] > 5
            assert result['cars'] == (8 if mode == 'race' else 1)
            assert result['town']['signs'] > 15 and result['town']['lots'] > 900
            assert mode != 'time' or result['ghost']
    assert page.locator('[data-go=city]').count() == 0
    page.locator('#gpEnd [data-act=next]').click()
    page.locator('#gpEvents [data-go=home]').click()
    page.locator('#gpHome [data-go=map]').click()
    assert page.evaluate("!GP.on&&!document.getElementById('atlas').hidden")
    page.locator('#start').click()
    page.wait_for_function("ride&&mode==='auto'&&km>0")
    assert not errors, errors
    print('PASS')
    browser.close()
