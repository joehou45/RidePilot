from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=__import__('os').environ.get('CHROME',str(Path('browsers/chromium').absolute())),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 p=b.new_page(viewport={'width':1280,'height':760})
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda m:print(m.text[:500]) if m.type=='error' else None)
 p.add_init_script('window.requestAnimationFrame=f=>{if(f.name!=="animate")return setTimeout(()=>f(performance.now()),16)}')
 p.goto(Path('docs/index.html').absolute().as_uri(),timeout=90000)
 print(errors,p.locator('#tip').text_content(),flush=True)
 p.screenshot(path='v2-start.png')
 p.set_viewport_size({'width':390,'height':844})
 p.screenshot(path='v2-phone.png')
 p.set_default_timeout(40000)
 assert p.evaluate("active&&first&&state.s===3028&&study.visible")
 p.click('#before')
 assert p.evaluate('!active&&legacy.visible&&state.s===3028')
 p.click('#after')
 p.click('#rolling')
 p.evaluate('()=>{for(let i=0;i<80;i++)simulate(.02);render()}')
 assert p.evaluate("state.s>3028&&speed>0")
 p.click('#again')
 p.click('#clean')
 p.screenshot(path='mobile-hud.png')
 p.click('#mini')
 assert p.locator('#longmap').is_visible()
 p.click('#nav')
 p.click('#pause');p.click('#reset');p.click('#yes')
 p.evaluate('refresh();render()')
 assert p.evaluate('state.s===0&&study.visible&&first')
 p.click('#cruise')
 p.evaluate('simulate(.02)')
 p.keyboard.press('e')
 p.evaluate('()=>{for(let i=0;i<5000&&!modal.open;i++)simulate(.02)}')
 assert p.locator('#title').text_content()=='便利商店'
 p.click('#drink');p.click('#go');p.click('#weather');p.click('#cruise');p.click('#stop')
 p.evaluate('()=>{for(let i=0;i<5000&&!modal.open;i++)simulate(.02)}')
 p.click('#fuel');p.click('#go');p.click('#pause');p.click('#restore')
 assert p.evaluate('state.s===441&&state.rain&&state.fuel===100')
 p.evaluate('()=>{state.s=2830;state.rain=false;refresh();render()}')
 p.set_viewport_size({'width':1280,'height':760})
 p.screenshot(path='v2-road.png')
 p.click('#stop')
 p.evaluate('()=>{for(let i=0;i<9000&&!modal.open;i++)simulate(.02)}')
 p.click('#sleep');p.click('#sleep');p.click('#go')
 print(p.evaluate('clock()'))
 p.evaluate('()=>{cruise=true;for(let i=0;i<16000&&!modal.open;i++)simulate(.02)}')
 assert p.evaluate('state.done')
 assert p.evaluate("""()=>{
 let lengths=[]
 for(let rain of [false,true]){
 state=fresh();state.rain=rain;resetMotion();keys.s=true;speed=11
 while(speed>0)simulate(.02)
 lengths.push(state.s)
 }
 return lengths[1]>lengths[0]
 }""")
 result=p.evaluate("""()=>{
 state=fresh();resetMotion();state.real=false;cruise=true
 let minGap=Infinity, minPair=Infinity, segments=new Set(), maxResident=0
 for(let i=0;i<32000&&!state.done;i++){
  simulate(.02)
  for(let c of forward)minGap=Math.min(minGap,Math.abs(c.s-state.s))
  for(let j=1;j<forward.length;j++)minPair=Math.min(minPair,forward[j-1].s-forward[j].s)
  let segment=surfaces.find(({a})=>a<=state.s&&a+96>state.s)
  if(!segments.has(segment.a)||state.done){
   render()
   segments.add(segment.a)
   let u=segment.uniforms
   if(!first||!study.visible||legacy.visible||!segment.mesh.visible||!u.damage.value||!u.canopy.value)
    throw Error("Missing RoadLab at "+state.s)
   if(Math.abs(camera.position.y-road(Math.min(state.s+.18,L)).y-1.39)>.01)
    throw Error("Camera height at "+state.s)
   maxResident=Math.max(maxResident,surfaces.filter(v=>v.uniforms.damage.value).length)
  }
 }
 return {done:state.done&&state.fuel===83&&state.water===82,distance:state.s,
         minGap,minPair,maxResident,segments:segments.size}
 }""")
 print(result,flush=True)
 assert result["done"] and result["segments"]>=61 and result["maxResident"]<=4
 assert result["minGap"]>=6.99 and result["minPair"]>=7.99
 p.evaluate('()=>{modal.close();startStudy();state.s=3539;cruise=true;for(let j=0;j<100;j++)simulate(.02);render()}')
 assert p.evaluate('state.s>3540&&!legacy.visible&&study.visible&&first')
 assert not errors,errors;print('ok',errors)
 b.close()
