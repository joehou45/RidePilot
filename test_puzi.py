"""Run in project root, optionally with RIDEPILOT_URL set to the public game root."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

url=os.getenv("RIDEPILOT_URL",Path("docs/index.html").resolve().as_uri())
def check(browser, phone):
    p=browser.new_page(**(pw.devices["iPhone 13"] if phone else {"viewport":{"width":1280,"height":760}}))
    if phone:p.set_viewport_size(dict(width=390,height=695))
    p.set_default_timeout(18000)
    errors=[]
    p.on("pageerror",lambda e:errors.append(str(e)))
    p.on("console",lambda m:errors.append(m.text[:350]) if m.type=='error' and 'favicon' not in m.location.get("url","") else None)
    def click(css):
        el=p.locator(css)
        if phone:el.tap()
        else:el.click()
    if url.startswith("https:"):
        res=p.goto(url,timeout=90000)
        assert res.body()==Path("docs/index.html").read_bytes()
        with p.expect_navigation(timeout=40000) as nav:click('#puziLink')
        assert nav.value.body()==Path("docs/puzi/index.html").read_bytes()
    else:p.goto(Path('docs/puzi/index.html').resolve().as_uri())
    ev=p.evaluate
    print(p.url,ev('[links.length,city.length,shops.length,shops.filter(p=>p[6]).length]'))
    assert ev('links.length===7013&&shops.length===238&&shops.filter(p=>p[6]).length===221')
    assert ev('links.every(e=>out[e.a].includes(e)&&(!e.one||!e.rev))')
    if phone:
        print("routable POIs",ev("""()=>{
          for(let [name,x,z] of shops){
            if(!planTo(closest(x,z),name)) throw Error('unreachable '+name)
            let last=current
            for(let e of route){
              if(e.a!==last.b||!out[last.b].includes(e))throw Error('discontinuity '+name)
              last=e
            }
            if(last!==target.e)throw Error('destination '+name)
          }
          cancelPlan();return shops.length
        }"""))
    click('#center');click('#plus');click('#minus');click('#fit')
    click('#stores')
    assert p.locator('#results button').count()==238
    click('#stores')
    click('#enter')
    assert ev("current.name==='山通路'&&renderer.info.render.triangles>0&&signs.children.length>0")
    click('#loc')
    assert ev("mode==='pause'&&$('widthDialog').open&&$('widthName').textContent.includes('估寬 9.5 m')")
    assert ev("$('widthWay').href.endsWith('/way/'+current.way)&&$('widthReason').textContent.includes('中位數')")
    click('#widthClose')
    print('turns',p.locator('#turns').inner_text())
    click('#turns button:first-child')
    assert ev("mode==='manual'&&turn(current,planned.edge)<-.42")
    try:
        p.wait_for_function("current.name==='光復路'",timeout=55000)
    except Exception:
        print(ev("[mode,km,speed,offset,current.name,reduced,renderer.info.render.triangles]"),errors)
        raise
    click('#halt')
    print("manual left",ev("[km,current.name,mode,offset]"))
    assert ev("km>.099&&mode==='pause'&&speed===0")
    click('#rainBtn');assert ev('state.rain')
    click('#bars');assert ev('!cockpitOn')
    click('#radar');click('#help');click('#reset')
    p.locator('#find').fill('朴子米糕')
    click('#results button:first-child')
    print("shop",ev("[target.label,target.shop,remaining(),route.length]"))
    assert ev("target.label==='朴子米糕'&&target.shop.id===5690157450&&route.length>1")
    click('#start')
    p.wait_for_function('km>.006')
    if phone:
        p.set_viewport_size(dict(width=844,height=340))
        p.wait_for_function('innerWidth===844')
        assert p.locator('#halt').is_visible()
    print('cruising',ev('[mode,km,remaining()]'))
    assert ev("mode==='auto'")
    result=ev("""()=>{
     let end=[target.x,target.z],turns=0,count=0
     for(let i=0;i<50000&&mode==='auto';i++){
       let before=current
       advance(.05)
       if(current!==before){
        if(before.b!==current.a||!out[before.b].includes(current))throw Error('invalid turn')
        count++
        if(Math.abs(turn(before,current))>.5)turns++
       }
       if(i%2===0)traffic(...here(),.10)
       if(i%200===0)renderCity(.1)
     }
     hud();renderCity(.05)
     return [km,turns,Math.hypot(here()[0]-end[0],here()[1]-end[1]),message,mode,count,offset,current.name]
    }""")
    print("arrive",result)
    assert result[1]>0 and result[2]<.1 and '朴子米糕' in result[3] and result[4]=='pause'
    print("branches",ev("""()=>{
      let results=[]
      for(let idx of [0,1,2]){
        resetTrip();let r=decision().opts[idx];choose(r)
        for(let i=0;i<1800&&current===spawn;i++)advance(.02)
        results.push(current===r)
      }
      resetTrip();go(false)
      for(let i=0;i<1800&&mode!=='pause';i++)advance(.02)
      results.push(current===spawn&&mode==='pause'&&Math.abs(offset-current.len)<.01)
      resetTrip();go(true)
      for(let i=0;i<2000;i++)advance(.02)
      results.push(current!==spawn&&visited.size>1)
      stop();if(results.includes(false))throw Error(JSON.stringify(results))
      return results
    }"""))
    d=ev("km")
    p.reload()
    assert abs(ev("km")-d)<.0001
    assert not errors,errors
    print("PASS", "WebKit touch" if phone else "desktop")
    p.close()

with sync_playwright() as pw:
    b=pw.webkit.launch()
    check(b,True);b.close()
    b=pw.chromium.launch(executable_path=os.environ['CHROME'],args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    check(b,False);b.close()
