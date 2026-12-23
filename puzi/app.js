let last=performance.now(),hudTime=0,previous='',saveTime=0
function showRide(run,byCar=false){
 driftMode(byCar)
 $('find').blur();$('atlas').hidden=true;$('ride').hidden=false;ride=true
 try{init3D()}catch(e){openMap();$('summary').textContent='3D 需要 WebGL 支援，目前可使用全市地圖。';console.error(e);return}
 for(let car of vehicles){car.node.visible=false;car.edge=null;car.initial=false}
 resize();if(run)go(true);else stop()
 last=performance.now();hud();renderCity(.02)
}
function openMap(){
 stop();releaseControls();ride=false;dwEngine?.update();$('ride').hidden=true;$('atlas').hidden=false
 refreshMap();if(target)fit();else focusOn(...here(),.82)
}
function resize(){
 if(!ride){if(zoomed)drawMap();else fit();return}
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
 renderer.setSize(innerWidth,innerHeight,false);drawMap(true)
}
function hud(){
 let j=nextPlan(),[x,z]=here()
 if(dw.active)dwHud()
 $('street').textContent=nameOf(current)
 $('where').textContent='往'+heading(yaw)+'　·　'+widthLabel(current)+'  ⓘ'
 $('meter').textContent=Math.round(speed*3.6)+' km/h　'+km.toFixed(2)+' km　海拔 '+Math.round(height(x,z))+' m'
 $('tip').textContent=message||((target&&!j.choice)?'即將抵達':fmt(j.d)+' 後'+(mode==='auto'?'自動轉向':' · 預選方向'))
 $('status').textContent=target?target.label+' '+fmt(remaining()):mode==='auto'?'自由巡航':mode==='manual'?'手動騎乘':'已停車'
 $('turns').hidden=!!driver
 $('wheel').hidden=!driver
 $('manual').classList.toggle('on',mode==='free')
 $('manual').textContent=driver&&mode==='pause'?'繼續駕駛':'自由駕駛'
 $('face').textContent=Math.abs(look)>.05?'回正':'左看'
 $('rightLook').hidden=Math.abs(look)>.05
 if(driver){
  $('tip').textContent=message||'按住左右轉向 · 拖曳街景轉頭'
  $('status').textContent=mode==='free'?'自由駕駛':'已停車'
  $('wheel').style.setProperty('--steer',directionInput())
 }
 $('auto').classList.toggle('on',mode==='auto')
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
 let school=nearestSchool(x,z)
 if(school){
  el.hidden=false;el.textContent='看校門 · '+school.name+'　'+fmt(Math.hypot(school.x-x,school.z-z))
  el.onclick=()=>aimAt(school.x,school.z)
 }
 if(Math.abs(head)>.35)el.hidden=true
 drawMap(true)
}
function reverse(){
 if(!current.rev)return
 stop();clearDriver();resetView();cancelPlan();offset=current.len-offset;incoming=null;current=current.rev;yaw=current.angle;saveTrip();hud()
}
function widthLabel(e){
 let {m,source}=e.section
 return (source==='width'||source==='width:carriageway'?'登錄寬 ':'估寬 ')+m+' m'
}
function widthReason(e){
 const {m,lanes,source,spacing}=e.section,{stats}=widthData
 const classes={arterial:'幹道',residential:'住宅道路',alley:'巷弄',service:'服務道路',living_street:'生活街道',unclassified:'一般道路'}
 const [kind,direction]=source.split('/')
 let unit=stats.lane.m,unitText='每車道估計 '+unit+' m，取自台灣 OSM 同時登錄寬度和車道數的樣本。'
 if(source==='project')return '比對縣道 167 線朴子段拓寬工程，推定此段採用計畫總寬 24 m 的斷面。模擬雙向各 2 車道，加上中央分隔帶 3 m，合計 '+m+' m，餘幅不算入車道。'+unitText
 if(source==='paired')return 'OSM 對向道路中心線相距約 '+spacing+' m。依朴子有車道數的分向幹道估計，取間距的 '+(stats.paired.ratio*100).toFixed(1)+'%，上限為台灣同類樣本中位數 '+stats['arterial/one'].m+' m。'
 if(source==='local')return '依朴子已登錄車道數的分向幹道，推估此側有 '+lanes+' 車道。'+unitText
 if(source==='connector')return '此單向連接道缺少寬度與車道數，模擬單一車道。'+unitText
 if(source==='lanes')return 'OSM 在這段'+(e.one?'單向道路':'雙向道路')+'登錄共 '+lanes+' 車道。'+unitText
 if(['width','width:carriageway','est_width'].includes(source))return '使用此段 OSM 的 '+source+' 欄位。'
 return '這段沒有登錄寬度或車道數。依台灣 OSM '+(direction==='one'?'單向':direction==='both'?'雙向':'')+classes[kind]+'的寬度中位數推估，共 '+stats[source].ways+' 筆、'+stats[source].groups+' 組樣本。'
}
$('loc').onclick=()=>{
 stop();hud()
 $('widthName').textContent=nameOf(current)+' · '+widthLabel(current)
 $('widthReason').textContent=widthReason(current)
 $('widthWay').href='https://www.openstreetmap.org/way/'+current.way
 $('widthWay').textContent='OSM '+current.way
 $('projectSource').hidden=current.section.source!=='project'
 $('projectSource').href=widthData.project.url
 $('widthDialog').showModal()
}
$('widthClose').onclick=()=>$('widthDialog').close()
$('flip').onclick=reverse
$('enter').onclick=()=>showRide(false)
$('start').onclick=()=>showRide(true)
$('radar').onclick=openMap
bindDrive();bindDrift()
$('manual').onclick=()=>{drive();hud()}
$('face').onclick=()=>{look=Math.abs(look)>.05?0:-Math.PI/2}
$('rightLook').onclick=()=>{look=Math.PI/2}
$('auto').onclick=()=>{go(true);hud()}
$('halt').onclick=()=>{stop();hud()}
$('bars').onclick=()=>{cockpitOn=!cockpitOn;$('bars').textContent=cockpitOn?'車把':'顯示'}
$('rainBtn').onclick=()=>{
 state.rain=!state.rain;$('rain').style.opacity=state.rain?.5:0
 $('rainBtn').textContent=state.rain?'放晴':'下雨'
}
$('help').onclick=()=>$('info').showModal()
$('close').onclick=()=>$('info').close()
$('reset').onclick=()=>{resetTrip();$('info').close();refreshMap();focusOn(...here(),.86)}
window.onkeydown=e=>{
 if(e.target.tagName==='INPUT'||$('info').open||$('widthDialog').open||e.ctrlKey||e.metaKey||e.altKey||e.repeat)return
 let key=e.key.toLowerCase()
 if(ride&&dw.active){if(!e.repeat)dwKeys(e,key);return}
 if(key==='m'){ride?openMap():showRide(false);return}
 if(!ride)return
 if(key===' '||key==='s'||key==='arrowdown'){e.preventDefault();stop()}
 let control=driveKey(e)
 if(['a','d','w','q','e'].includes(control)){
  e.preventDefault();pressed.add(control)
  if(!['q','e'].includes(control)&&mode!=='free')drive()
 }
 if(key==='r')look=0
 if(key==='c')go(true)
 if(key==='u')reverse()
 hud()
}
let slowFrames=0
function frame(t){
 let dt=Math.min(.35,Math.max(0,(t-last)/1000));last=t
 if(ride&&!$('dwDialog').open){
  slowFrames=clamp(slowFrames+(dt>.078?1:-.3),0,10)
  if(!reduced&&slowFrames>=6){
   reduced=true;lastX=Infinity
   renderer.setPixelRatio(Math.min(.92,800/innerWidth));resize()
  }
  let tick=dw.active?1/120:.04
  for(let left=dt;left>0;left-=tick)advance(Math.min(tick,left))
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
{
 let mode=new URLSearchParams(location.search).get('driftway')
 if(mode==='city')showRide(true,true)
 else if(mode!==null)startDrift()
}
