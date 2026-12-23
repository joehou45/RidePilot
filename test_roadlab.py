"""Validate generated road geometry on every Puzi link and render samples in WebKit."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
source=Path('docs/puzi/index.html').resolve()
url=os.environ.get('PUZI_URL', source.as_uri())
with sync_playwright() as pw:
    b=pw.webkit.launch()
    p=b.new_page(**pw.devices['iPhone 13'])
    p.set_viewport_size(dict(width=390,height=695))
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda m:errors.append(m.text[:400]) if m.type=='error' else None)
    res=p.goto(url,timeout=90000)
    if url.startswith('https:'):
        assert res.ok and res.body()==source.read_bytes()
    p.locator('#enter').tap()
    widths=p.evaluate("""()=>{
      let ways=new Set(),project=0,tagged=0,pairs=0,joins=0
      for(let e of links){
        let s=e.section,t=widthData.tags[e.way]
        if(!(e.width>0)||s.m!==2*e.width||lane(e)<0||lane(e)>=e.width||
           (e.rev&&e.rev.section!==s)||widthReason(e).includes('undefined')||
           !widthLabel(e).startsWith('估寬'))throw Error('Invalid road width '+e.way)
        if(t.lanes){
          if(s.source!=='lanes'||s.lanes!==+t.lanes||s.m!==+t.lanes*widthData.stats.lane.m)throw Error('Tagged lanes')
          tagged++
        }
        if(s.source==='project'){
          if(s.m!==18||s.divider!==3||s.lanes!==4||e.one||t.ref!=='167')throw Error('Project')
          project++
        }
        if(s.source==='paired'){
          if(!e.one||s.m>s.spacing)throw Error('Paired')
          pairs++
        }
        ways.add(e.way)
        for(let r of options(e)){
          const [x,z]=riderPoint(e,e.len,null,r),[u,v]=riderPoint(r,0,e,null)
          if(Math.hypot(x-u,z-v)>.001)throw Error('Lane jump '+e.way)
          joins++
        }
      }
      return [ways.size,tagged,project,pairs,joins]
    }""")
    print('widths',widths)
    assert widths[:4]==[1145,105,31,377]
    report=p.evaluate("""()=>{
      let metres=0,covered=0,miss=0,reverse=0,clipping=0,worst=0,points=0
      for(let e of links){
        const base=sheet(),mark=sheet(),shoulder=sheet()
        visibleStreet(e,base,mark,shoulder)
        for(let s of [base,mark,shoulder]){
          if(!s.xyz.every(Number.isFinite)||!s.section.every(Number.isFinite)||s.section.length!==s.xyz.length)
            throw Error('Invalid geometry '+e.way)
        }
        if(Math.abs(Math.hypot(base.xyz[0]-base.xyz[3],base.xyz[2]-base.xyz[5])-e.section.m)>.001)
          throw Error('Rendered width '+e.way)
        if(e.section.lanes===1&&mark.xyz.length)throw Error('Narrow road markings')
        if(!base.xyz.length||!shoulder.xyz.length)throw Error('No pavement '+e.way)
        for(let d=0;d<e.len;d+=2){
          let [x,z]=point(e,d)
          if(!grid.get(gridKey(x,z))?.has(e)&&!nearEdges(x,z,80).has(e))miss++
          let h=streetLevel(e,d)
          if(e.rev&&Math.abs(streetLevel(e.rev,e.len-d)-h)>.001)reverse++
          for(let side of [0,-lane(e),lane(e),-e.width+.05,e.width-.05]){
            let [a,b]=point(e,d,side),i=Math.floor(a/10)*10,j=Math.floor(b/10)*10
            let u=(a-i)/10,v=(b-j)/10
            let ground=(1-Math.max(u,v))*groundVertex(i,j)[1]+Math.min(u,v)*groundVertex(i+10,j+10)[1]+
              (u>v?(u-v)*groundVertex(i+10,j)[1]:(v-u)*groundVertex(i,j+10)[1])
            points++
            if(ground>h){clipping++;worst=Math.max(worst,ground-h)}
          }
        }
        metres+=e.len;covered++
      }
      return {covered,metres,points,miss,reverse,clipping,worst}
    }""")
    print('network',report)
    assert report['covered']==7013 and round(report['metres']/1000,1)==404.9
    assert not report['miss'] and not report['reverse']
    samples=p.evaluate("""()=>{
      const samples=[spawn,links.find(e=>e.size===1&&e.len>55),links.find(e=>e.z>7600&&e.size===2&&e.len>125),
        links.find(e=>e.size===4&&e.len>30),links.find(e=>e.one&&e.len>75),
        links.find(e=>e.way===563015884),links.find(e=>e.section.source==="project")]
      let count=0
      for(let low of [false,true])for(let edge of samples){
        reduced=low;lastX=Infinity;current=edge;offset=2;yaw=edge.angle
        for(let rainy of [false,true]){
          state.rain=rainy;wetness.value=+rainy
          renderCity(.05)
          let mats=world.children.map(m=>m.material)
          if(!mats.includes(asphalt)||!mats.includes(verge)||!mats.includes(groundMat)||
             !world.children.find(m=>m.material===asphalt).userData.segments.includes(current)||
             !renderer.info.render.triangles||Math.abs(camera.position.y-streetLevel(current,offset)-1.39)>.001)
               throw Error('Wrong surface '+current.way)
          count++
        }
      }
      return count
    }""")
    print('WebKit render samples',samples)
    assert samples==28 and not errors,errors
    assert not report['clipping'],report
    b.close()
