"""Exercise the actual Puzi UI, then step deterministic driving scenarios inside WebKit."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

src=Path('docs/puzi/index.html')
with sync_playwright() as pw:
    browser=pw.webkit.launch()
    page=browser.new_page(**pw.devices['iPhone 13'])
    page.set_viewport_size(dict(width=390,height=695))
    page.set_default_timeout(18000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    res=page.goto(os.getenv('PUZI_URL',src.resolve().as_uri()),timeout=90000)
    assert res.body()==src.read_bytes()
    ev=page.evaluate
    tap=lambda name:page.locator('#'+name).tap()
    tap('enter')
    assert ev('vehicles.some(c=>c.scooter&&c.node.visible)&&vehicles.some(c=>!c.scooter&&c.node.visible)&&walkers.some(p=>p.e)&&bodies.count>0')
    xy=ev('[yaw,km,walkers[0].x,vehicles[0].s]')
    page.mouse.move(305,350)
    page.mouse.down()
    page.mouse.move(110,350,steps=3)
    page.mouse.up()
    page.wait_for_function('head>1.35')
    assert ev('[yaw,km]')==xy[:2] and ev('walkers[0].x')!=xy[2] and ev('vehicles[0].s')>xy[3]
    tap('face')
    page.wait_for_function('Math.abs(head)<.01')
    tap('rightLook')
    page.wait_for_function("head>1.48&&$('face').textContent==='回正'")
    tap('face')
    page.wait_for_function("Math.abs(head)<.02&&$('face').textContent==='左看'")
    tap('face')
    page.wait_for_function("head< -1.48&&$('face').textContent==='回正'")
    tap('face')
    page.wait_for_function('Math.abs(head)<.01')
    page.keyboard.down('q')
    page.wait_for_function('head<-.65')
    page.keyboard.up('q')
    page.keyboard.press('r')
    tap('manual')
    page.wait_for_function('driver&&km>.002')
    wheel=page.locator('#wheel').bounding_box()
    page.mouse.move(wheel['x']+24,wheel['y']+19)
    page.mouse.down()
    page.wait_for_function('driver.rate<-.15')
    page.mouse.up()
    page.wait_for_function('steer===0')
    tap('halt')
    assert ev("mode==='pause'&&speed===0&&Math.abs(delta(current.angle,driver.angle))>.01")
    print('Head drag, Q/R, background traffic, steering, brake OK')
    tap('auto')
    assert ev("!driver&&mode==='auto'")
    tap('radar')
    page.locator('#find').fill('大同國小')
    page.locator('#results button').first.tap()
    assert ev("target.e.name==='大同路'&&target.school.buildings.length===10")
    tap('visit')
    page.wait_for_function("Math.abs(head)>1.5")
    assert ev("""()=>{
      let sign=signs.children.find(s=>s.userData.label==='嘉義縣朴子市大同國民小學')
      if(!sign)return false
      return [-.5,.5].every(x=>{
        let p=sign.localToWorld(new T.Vector3(x,0,0)).project(camera)
        return Math.abs(p.x)<1&&Math.abs(p.y)<.42&&p.z<1
      })
    }""")
    print('Datong gate in view',ev("[nameOf(current),head,mode]"))
    print('Arcade manoeuvres',ev("""()=>{
      resetTrip();resetView()
      for(let c of vehicles){c.edge=null;c.node.visible=false}
      for(let p of walkers)p.e=null
      // Two same-direction lanes. Pass a slower moving car on its left without removing it.
      current=links.filter(e=>e.way===563015884).sort((a,b)=>b.len-a.len)[0]
      offset=12;drive();speed=10
      let car=vehicles.find(c=>!c.scooter)
      car.edge=current;car.s=28;car.node.visible=true
      let min=Infinity
      for(let i=0;i<215;i++){
        car.s+=.02*5
        let [x,z]=point(current,car.s,lane(current))
        car.node.position.set(x,0,z)
        steer=i<26?-.8:0
        advance(.02)
        min=Math.min(min,Math.hypot(driver.x-x,driver.z-z))
      }
      let result=[offset,car.s,min,driver.angle-current.angle,message]
      if(offset<=car.s+4||min<1.95||!car.node.visible||current!==car.edge||Math.hypot(...relative(current,driver.x,driver.z))>3.75)throw Error('pass '+JSON.stringify(result))
      car.node.visible=false;car.edge=null
      for(let i=0;i<200;i++){steer=1;advance(.02);if(!streetCandidate(driver.x,driver.z,driver.angle)&&speed>0)throw Error('road bounds')}
      // Turn without ever selecting a graph branch.
      let turns=[]
      for(let dir of [-1,1]){
        resetTrip();offset=current.len-5;drive();speed=6
        for(let i=0;i<122;i++){steer=i<49?dir:0;advance(.02)}
        turns.push([current.name,offset,driver.angle,message])
      }
      if(!turns.every(([n,d])=>n==='光復路'&&d>3))throw Error(JSON.stringify(turns))
      return {result,turns}
    }"""))
    assert not errors,errors
    browser.close()
