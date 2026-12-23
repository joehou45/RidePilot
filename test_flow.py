"""Exercise different initial vehicle distributions on the Puzi town centre cruise."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os

src=Path('docs/puzi/index.html')
with sync_playwright() as pw:
    if os.getenv("FLOW_CHROME"):
        b=pw.chromium.launch(executable_path=os.environ['CHROME'],args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    else:
        b=pw.webkit.launch()
    p=b.new_page(**pw.devices['iPhone 13'])
    res=p.goto(os.getenv('PUZI_URL',src.resolve().as_uri()),timeout=90000)
    assert res.body()==src.read_bytes()
    p.locator('#enter').tap()
    print(p.evaluate("""()=>{
      const shop=shops.find(p=>p[0]==='朴子米糕')
      let maxWait=0
      for(let seed=1;seed<=16;seed++){
        resetTrip();sr=seed*317
        for(let v of vehicles){v.initial=seed%2===0;v.node.visible=false;v.edge=null;v.stalled=0}
        for(let p of walkers)p.e=null
        planTo(closest(shop[1],shop[2]),shop[0]);go(true)
        let idle=0
        for(let t=0;t<3000&&mode==='auto';t++){
          advance(.05);advance(.05)
          traffic(...riderPoint(current,offset,incoming,route[0]),t%2?.10:.075)
          idle=speed<.05?idle+.1:0
          maxWait=Math.max(idle,maxWait)
        }
        if(mode!=='pause'||!message.includes(shop[0]))throw Error([seed,current.name,offset,km,message,mode,maxWait].join(' / '))
      }
      return {runs:16,maxWait}
    }"""))
    b.close()
