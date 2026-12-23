let last=performance.now(),hudTime=0,previous='',saveTime=0
function showRide(run){
 $('find').blur();$('atlas').hidden=true;$('ride').hidden=false;ride=true
 try{init3D()}catch(e){openMap();$('summary').textContent='3D 需要 WebGL 支援，目前可使用全市地圖。';console.error(e);return}
 for(let car of vehicles){car.node.visible=false;car.edge=null}
 resize();if(run)go(true);else stop()
 last=performance.now();hud();renderCity(.02)
}
function openMap(){
 stop();ride=false;$('ride').hidden=true;$('atlas').hidden=false
 refreshMap();if(target)fit();else focusOn(...here(),.82)
}
function resize(){
 if(!ride){if(zoomed)drawMap();else fit();return}
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
 renderer.setSize(innerWidth,innerHeight,false);drawMap(true)
}
function hud(){
 let j=nextPlan(),[x,z]=here()
 $('street').textContent=nameOf(current)
 $('where').textContent='朴子市　·　往'+heading(yaw)
 $('meter').textContent=Math.round(speed*3.6)+' km/h　'+km.toFixed(2)+' km　海拔 '+Math.round(height(x,z))+' m'
 $('tip').textContent=message||((target&&!j.choice)?'即將抵達':fmt(j.d)+' 後'+(mode==='auto'?'自動轉向':' · 預選方向'))
 $('status').textContent=target?target.label+' '+fmt(remaining()):mode==='auto'?'自由巡航':mode==='manual'?'手動騎乘':'已停車'
 $('auto').classList.toggle('on',mode==='auto')
 $('manual').classList.toggle('on',mode==='manual')
 $('flip').disabled=!current.rev
 let key=[j.e.a,j.e.b,j.choice?.b,mode].join('/')
 if(key!==previous){
  previous=key;$('turns').replaceChildren()
  for(let r of j.opts){
   let b=document.createElement('button'),a=document.createElement('strong')
   a.textContent=arrow(turn(j.e,r))
   b.append(a,document.createTextNode(nameOf(r)))
   b.title='往'+heading(r.angle)+' · '+nameOf(r)
   b.classList.toggle('chosen',j.choice===r)
   b.onclick=()=>{if(r===current.rev&&target){stop();reverse();go(false)}else choose(r);hud()};$('turns').append(b)
  }
 }
 let near=shops.map(p=>[p,Math.hypot(x-p[1],z-p[2])]).filter(([,d])=>d<85).sort((a,b)=>a[1]-b[1])
 let el=$('near')
 el.hidden=!near.length
 if(near.length){
  let [p,d]=near[0];el.textContent='附近 · '+p[0]+'　'+Math.round(d)+' m'
  el.onclick=()=>{openMap();selectPlace(...p)}
 }
 drawMap(true)
}
function reverse(){
 if(!current.rev)return
 stop();cancelPlan();offset=current.len-offset;current=current.rev;yaw=current.angle;saveTrip();hud()
}
$('flip').onclick=reverse
$('enter').onclick=()=>showRide(false)
$('start').onclick=()=>showRide(true)
$('radar').onclick=openMap
$('manual').onclick=()=>{go(false);hud()}
$('auto').onclick=()=>{go(true);hud()}
$('halt').onclick=()=>{stop();hud()}
$('bars').onclick=()=>{cockpitOn=!cockpitOn;$('bars').textContent=cockpitOn?'車把':'顯示車把'}
$('rainBtn').onclick=()=>{
 state.rain=!state.rain;$('rain').style.opacity=state.rain?.5:0
 $('rainBtn').textContent=state.rain?'放晴':'下雨'
}
$('help').onclick=()=>$('info').showModal()
$('close').onclick=()=>$('info').close()
$('reset').onclick=()=>{resetTrip();$('info').close();refreshMap();focusOn(...here(),.86)}
window.onkeydown=e=>{
 if(e.target.tagName==='INPUT'||$('info').open||e.ctrlKey||e.metaKey||e.altKey||e.repeat)return
 let key=e.key.toLowerCase()
 if(key==='m'){ride?openMap():showRide(false);return}
 if(!ride)return
 if(key===' '||key==='s'||key==='arrowdown'){e.preventDefault();stop()}
 if(key==='w')go(false)
 if(key==='c')go(true)
 if(key==='u')reverse()
 let angle=({a:-1.57,d:1.57,arrowleft:-1.57,arrowright:1.57,arrowup:0})[key]
 if(angle!==undefined){
  let j=decision()
  let opts=j.opts.filter(r=>Math.abs(turn(j.e,r)-angle)<1.12).sort((a,b)=>Math.abs(turn(j.e,a)-angle)-Math.abs(turn(j.e,b)-angle))
  if(opts.length)choose(opts[0])
 }
 hud()
}
let slowFrames=0
function frame(t){
 let dt=Math.min(.35,Math.max(0,(t-last)/1000));last=t
 if(ride){
  slowFrames=clamp(slowFrames+(dt>.078?1:-.3),0,10)
  if(!reduced&&slowFrames>=6){
   reduced=true;lastX=Infinity
   renderer.setPixelRatio(Math.min(.92,800/innerWidth));resize()
  }
  for(let left=dt;left>0;left-=.04)advance(Math.min(.04,left))
  renderCity(Math.min(dt,.15))
  if(t-hudTime>115){hud();hudTime=t}
  if(t-saveTime>5000){saveTrip();saveTime=t}
 }
 requestAnimationFrame(frame)
}
window.onresize=resize
window.onpagehide=saveTrip
document.addEventListener('visibilitychange',()=>{if(document.hidden&&ride)stop()})
window.onload=()=>{if(!ride&&!zoomed)fit()}
refreshMap();fit();requestAnimationFrame(frame)
