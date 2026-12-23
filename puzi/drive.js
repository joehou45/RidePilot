// Street-space controls. Heading and head look are independent of the route graph.
let driver=null,steer=0,head=0,look=0,viewDrag=null,wheelTouch=null
const pressed=new Set()
function resetView(){
 head=look=0;viewDrag=null
}
function releaseControls(){
 dwRelease();pressed.clear();viewDrag=null;wheelTouch=null;steer=0
}
function drive(){
 if(!driver){
  let next=target?route[0]:options(current).length===1?options(current)[0]:nextPlan().choice
  let [x,z]=riderPoint(current,offset,incoming,next)
  driver={x,z,angle:current.angle,rate:0}
 }
 cancelPlan();mode='free';message=''
}
function clearDriver(){
 driver=null;steer=0;wheelTouch=null;pressed.clear()
}
function directionInput(){
 return steer||(+pressed.has('d')-pressed.has('a'))
}
function viewStep(dt){
 look=clamp(look+dt*2.55*(+pressed.has('e')-pressed.has('q')),-2.06,2.06)
 head=mix(head,look,1-Math.exp(-dt*16))
 if(Math.abs(head)<.001&&look===0)head=0
}
function aimAt(x,z){
 look=clamp(delta(yaw,Math.atan2(z-camera.position.z,x-camera.position.x)),-2.06,2.06)
}
function streetCandidate(x,z,angle,radius=.44){
 // Only traverse shared OSM nodes. Do not jump to nearby parallel streets or bridges.
 let best=null,score=Infinity
 function test(e){
  let d=project(e,x,z),[a,b]=point(e,d),gap=Math.hypot(x-a,z-b)
  if(gap>e.width-radius)return
  let side=(z-e.z)*e.dx-(x-e.x)*e.dz
  if(e.section.divider&&Math.abs(side)<e.section.divider/2+radius&&
    !(d<5&&out[e.a].length>2||e.len-d<5&&out[e.b].length>2))return
  let da=Math.abs(delta(angle,e.angle))
  if(e.one&&da>1.68)return
  let cost=gap*.24+da*2.9+(e===current?0:.38)
  if(cost<score){best={e,d};score=cost}
 }
 test(current)
 if(current.rev)test(current.rev)
 for(let n of [current.a,current.b]){
  if(Math.hypot(x-P[n][0],z-P[n][1])>14)continue
  for(let e of out[n])if(e!==current&&e!==current.rev)test(e)
 }
 return best
}
function freeStep(dt){
 if(dw.active){dwMove(dt);return}
 let f=driver,input=directionInput(),wet=state.rain
 let rate=input*(wet?1.3:1.64)
 f.rate=mix(f.rate,rate,1-Math.exp(-dt*12))
 f.angle+=f.rate*dt
 // Mild stability assist on release, retaining the chosen lateral position.
 let error=delta(f.angle,current.angle)
 if(!input&&Math.abs(error)<.69)f.angle+=error*(1-Math.exp(-dt*4.6))
 let limit=[0,6,9.8,13.2,15][current.size]*(wet?.76:1)/(1+Math.abs(f.rate)*.68)
 let hazard=''
 for(let c of vehicles){
  if(!c.node.visible)continue
  let dx=c.node.position.x-f.x,dz=c.node.position.z-f.z
  let along=dx*Math.cos(f.angle)+dz*Math.sin(f.angle)
  let across=Math.abs(dz*Math.cos(f.angle)-dx*Math.sin(f.angle))
  if(along>0&&across<(c.scooter?1.05:1.54))limit=Math.min(limit,Math.max(0,(along-(c.scooter?2.4:3.65))*1.45))
 }
 speed=clamp(limit,speed-8*dt,speed+4.4*dt)
 let step=speed*dt,x=f.x+step*Math.cos(f.angle),z=f.z+step*Math.sin(f.angle)
 let next=streetCandidate(x,z,f.angle)
 if(!next)hazard='路緣或單行道 · 轉向回路面'
 for(let c of vehicles)if(c.node.visible&&vehicleBlocks(c,x,z)){hazard='前方有車 · 轉向避讓';break}
 if(pedestrianNear(x,z,1.55))hazard='行人優先 · 請稍候'
 message=hazard
 if(hazard){speed=0;return}
 if(next.e!==current){incoming=current;current=next.e}
 offset=next.d;f.x=x;f.z=z;km+=step/1000
}
function bindDrive(){
 const scene=$('scene'),wheel=$('wheel')
 scene.onpointerdown=e=>{
  if(viewDrag||e.button!==0)return
  viewDrag={id:e.pointerId,x:e.clientX,start:look}
  scene.setPointerCapture(e.pointerId)
 }
 scene.onpointermove=e=>{
  if(viewDrag?.id===e.pointerId)look=clamp(viewDrag.start+(viewDrag.x-e.clientX)*3.6/Math.min(innerWidth,720),-2.06,2.06)
 }
 scene.onlostpointercapture=e=>{if(viewDrag?.id===e.pointerId)viewDrag=null}
 scene.ondblclick=()=>{look=0}
 function move(e){
  if(wheelTouch!==e.pointerId)return
  let box=wheel.getBoundingClientRect()
  steer=clamp((e.clientX-box.left-box.width/2)/(box.width*.37),-1,1)
  if(Math.abs(steer)<.09)steer=0
  wheel.style.setProperty('--steer',steer)
 }
 wheel.onpointerdown=e=>{
  if(wheelTouch!==null)return
  wheelTouch=e.pointerId;wheel.setPointerCapture(e.pointerId)
  if(mode!=='free')drive()
  move(e)
 }
 wheel.onpointermove=move
 wheel.onlostpointercapture=e=>{if(wheelTouch===e.pointerId){steer=0;wheelTouch=null;wheel.style.setProperty('--steer',0)}}
 window.addEventListener('keyup',e=>pressed.delete(driveKey(e)))
 window.addEventListener('blur',()=>{releaseControls();if(ride)stop()})
}
function driveKey(e){
 return ({arrowdown:'s',arrowleft:'a',arrowright:'d',arrowup:'w'})[e.key.toLowerCase()]||e.key.toLowerCase()
}
