"""Run Puzi Driftway via the direct launch URL and the interactive map."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

source = Path('docs/puzi/index.html').resolve()
url = os.getenv('PUZI_URL',source.as_uri())


def check(browser, phone):
    page = browser.new_page(**(pw.devices['iPhone 13'] if phone else {'viewport':{'width':1152,'height':700}}))
    page.set_default_timeout(30000)
    if phone:
        page.set_viewport_size(dict(width=390,height=695))
    errors = []
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.on('console',lambda m: errors.append(m.text[:160]) if m.type=='error' and 'favicon' not in m.location.get('url','') else None)
    ev = page.evaluate
    wait = page.wait_for_function

    def tap(selector):
        node = page.locator(selector)
        if phone:
            node.tap()
        else:
            node.click()

    res = page.goto(url+'?driftway=city',timeout=90000)
    assert res.body()==source.read_bytes()
    wait("mode==='auto'&&km>.002&&carModel.root.visible")
    print('Start',phone,ev('[links.length,current.name,dw.kind,km,speed]'))
    assert ev("dw.active&&links.length===7013&&carModel.kind==='tesla'&&!cockpit.visible")
    tap('#dwRecover')
    wait("mode==='pause'")
    old = ev('km')
    if phone:
        tap('[data-pedal=w]')
        page.mouse.move(**page.locator('[data-pedal=w]').evaluate('e=>{let r=e.getBoundingClientRect();return {x:r.x+24,y:r.y+25}}'))
        page.mouse.down()
    else:
        page.keyboard.down('w')
    wait('speed>3')
    if phone:
        page.mouse.up()
    else:
        page.keyboard.up('w')
    assert ev("mode==='free'&&km")>old
    page.keyboard.down('s')
    wait("speed===0")
    page.keyboard.up('s')
    for i in [1,2,3,0]:
        tap('#dwCam')
        wait('dw.view==='+str(i))
        wait('carModel.interior.visible===(dw.view===2)&&camera.position.toArray().every(Number.isFinite)')
    tap('#dwBoost')
    wait('dw.lift>1&&jetMesh.visible')
    wait('!dw.flight&&dw.lockout>0')
    tap('#dwRecover')
    tap('#dwSettings')
    page.select_option('#dwCount','0')
    tap('#dwWeather')
    assert ev("state.rain")
    tap('#dwWeather')
    tap('#dwResume')
    for kind in ['gt','truck','jeep','tesla']:
        tap('#dwSettings')
        page.select_option('#dwCar',kind)
        wait("carModel.kind==='"+kind+"'")
        assert ev('carModel.wheels.length===Fleet.specs[dw.kind].axles.length*2')
    if phone:
        page.set_viewport_size(dict(width=844,height=340))
        wait('innerWidth===844')
    wait("""()=>[...document.querySelectorAll('[data-pedal],#dwCam,#dwAuto,#dwBoost')].every(b=>{
        const r=b.getBoundingClientRect()
        return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===b
    })""")
    print('Cameras, pedals, fleet, jets, weather and HUD OK')
    turns=ev("""()=>{
      let result=[]
      for(let k of ['a','d']){
        resetTrip();offset=current.len-5;drive();dw.turn=0;speed=6
        pressed.add(k)
        for(let i=0;i<110;i++)advance(1/120)
        pressed.delete(k)
        for(let i=0;i<145;i++)advance(1/120)
        result.push([nameOf(current),offset,driver.angle,message])
      }
      resetTrip();return result
    }""")
    print('Turns',turns)
    assert all(row[0]=='光復路' and row[1]>2 for row in turns)
    tap('#radar')
    if phone:
        page.set_viewport_size(dict(width=390,height=695))
    page.locator('#find').fill('大同國小')
    tap('#results button:first-child')
    tap('#dwStart')
    wait("mode==='auto'&&target&&dw.active&&km>0")
    result=ev("""()=>{
      let count=0
      for(let i=0;i<25000&&mode==='auto';i++){
        let e=current;advance(.02)
        if(i%5===0)traffic(...here(),.1)
        if(current!==e)count++
      }
      hud();renderCity(.03)
      return [nameOf(current),message,km,count]
    }""")
    print('Cruise',result)
    assert result[0]=='大同路' and '大同國小' in result[1] and result[3]>2
    tap('#dwSettings')
    tap('#dwBack')
    assert ev("!dw.active&&ride&&!carModel.root.visible")
    tap('#radar')
    tap('#enter')
    assert ev("!dw.active&&ride&&mode==='pause'")
    assert not errors,errors
    print('PASS','mobile WebKit' if phone else 'desktop Chrome')
    page.close()


with sync_playwright() as pw:
    with pw.webkit.launch() as browser:
        check(browser,True)
    with pw.chromium.launch(executable_path=os.environ['CHROME'],args=['--enable-unsafe-swiftshader','--use-angle=swiftshader']) as browser:
        check(browser,False)
