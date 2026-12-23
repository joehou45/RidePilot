// Driftway V6 driveline adapted to the Puzi graph. Distances are metres.
const dw={active:false,kind:'tesla',view:0,flight:0,lift:0,lockout:0,contacts:0,
 v:0,turn:0,roll:0,pitch:0,braking:false,hit:0,clock:0,density:14,zoom:1}
const dwViews=['追車','車頭','座艙','遠景']
const dwTouches=new Map()
let dwEngine,carModel,carShadow,jetMesh
const dwCars=new Map()
function dwHeld(key){return pressed.has(key)||[...dwTouches.values()].includes(key)}
function dwRelease(){
 dwTouches.clear()
 for(let b of document.querySelectorAll('[data-pedal]'))b.classList.remove('down')
}
function driftMode(active){
 if(active===dw.active)return
 clearDriver();releaseControls();resetView()
 dw.active=active;dw.flight=dw.lift=dw.turn=dw.hit=dw.roll=dw.pitch=0
 document.body.classList.toggle('drifting',active)
 $('driftHUD').hidden=!active
 if(carModel)carModel.root.visible=active
 if(carShadow)carShadow.visible=active
 if(jetMesh)jetMesh.visible=false
 if(!active)dwEngine?.update()
}
// A chosen destination keeps the navigated city drive. Otherwise Driftway opens the Grand Prix.
function startDrift(){
 if(target)showRide(true,true)
 else GP.open()
}
function dwHome(){
 stop();clearDriver();resetView()
 dw.turn=dw.hit=dw.roll=dw.pitch=0
 if(dw.flight){dw.flight=dw.lift=0;dw.lockout=Fleet.RECHARGE}
 yaw=current.angle;message='已回到車道';hud()
}
function dwCruise(){
 if(mode==='auto'){drive();dw.turn=0}
 else {releaseControls();go(true)}
 hud()
}
function dwLaunch(){
 if(dw.kind!=='tesla'||dw.lockout||dw.flight||!ride)return
 if(mode==='pause')drive()
 dw.flight=Fleet.FLIGHT
 if(dwEngine?.on)dwEngine.jet()
}
function dwUpdate(dt){
 dw.clock+=dt
 if(dw.flight>0){
  dw.flight=Math.max(0,dw.flight-dt)
  let u=dw.flight/Fleet.FLIGHT
  dw.lift=Fleet.PEAK*(4*u*(1-u))**1.58
  if(!dw.flight)dw.lockout=Fleet.RECHARGE
 }else dw.lockout=Math.max(0,dw.lockout-dt)
 dw.hit=Math.max(0,dw.hit-dt)
 if(mode!=='free'){
  dw.turn*=Math.exp(-9*dt);dw.pitch*=Math.exp(-5*dt);dw.braking=mode==='pause'
 }
}
function dwContact(note){
 if(!dw.hit&&speed>1.2){
  dw.contacts++;dw.hit=.55
  if(dwEngine?.on)dwEngine.hit(dw,Math.min(8,speed))
 }
 speed=0;message=note
}
function dwMove(dt){
 let car=Fleet.specs[dw.kind],f=driver
 let input=+dwHeld('d')-dwHeld('a'),gas=+dwHeld('w'),brake=+dwHeld('s')
 let low=Math.max(0,offset-2),high=Math.min(current.len,offset+2)
 let grade=(streetLevel(current,high)-streetLevel(current,low))/(high-low)
 let acc=gas*car.acc*(1-.38*speed/car.max)-brake*car.brake*(state.rain?.7:1)-.46-.0015*speed**2-6*grade
 if(!gas&&speed<.1)acc=Math.min(0,acc)
 if(dw.flight&&!brake&&speed<21)acc=Math.max(acc,Math.min(13,(21-speed)/dt))
 speed=clamp(speed+acc*dt,0,car.max)
 dw.braking=!!brake||acc< -3.5
 dw.turn+=(input-dw.turn)*Math.min(1,dt*9)
 dw.pitch+=((dw.flight?.089*(dw.flight-1.35):clamp(acc*.0016,-.027,.022))-dw.pitch)*dt*5
 // Keep Driftway's damped response at speed, allow full turns at city junctions.
 let grip=clamp((dw.kind==='truck'?5.1:6.6)/(speed+4),.105,.42)
 f.rate=mix(f.rate,dw.turn*grip*4.15*(state.rain?.82:1),Math.min(1,dt*8))
 f.angle+=f.rate*dt
 let error=delta(f.angle,current.angle)
 if(!input&&Math.abs(error)<.78)f.angle+=error*(1-Math.exp(-dt*5.4))
 let step=speed*dt,dx=Math.cos(f.angle),dz=Math.sin(f.angle)
 let x=f.x+dx*step,z=f.z+dz*step
 let next=streetCandidate(x,z,f.angle,car.w+.08)
 if(!next){dwContact('路緣 · 轉向或按回正');return}
 for(let c of vehicles){
  if(!c.node.visible||dw.lift>(c.scooter?1.88:1.72))continue
  let a=c.node.position.x-x,b=c.node.position.z-z
  let along=a*dx+b*dz
  if(along>0&&along<car.l+(c.scooter?1.16:2.32)&&Math.abs(b*dx-a*dz)<car.w+(c.scooter?.45:.92)){
   dwContact('前方有車 · 減速避讓');return
  }
 }
 for(let p of walkers)if(p.e&&dw.lift<1.95){
  let a=p.x-x,b=p.z-z
  if(Math.abs(a*dx+b*dz)<car.l+1.1&&Math.abs(b*dx-a*dz)<car.w+.48){
   message='行人優先';speed=0;return
  }
 }
 if(next.e!==current){incoming=current;current=next.e}
 offset=next.d;f.x=x;f.z=z;km+=step/1000;message=''
}
function dwPedal(key){
 if(mode!=='free')drive()
 pressed.add(key)
}
function dwCamera(){
 dw.view=(dw.view+1)%4;resetView();dw.zoom=1;hud()
}
function dwToggleSound(){
 try{
  dwEngine??=audioSetup()
  dwEngine.ctx.resume();dwEngine.on=!dwEngine.on;dwEngine.update()
  $('dwAudio').textContent=dwEngine.on?'音效開':'音效關'
 }catch{$('dwAudio').textContent='音效無法啟用'}
}
function dwOptions(){
 if($('dwDialog').open){$('dwDialog').close();return}
 releaseControls()
 $('dwSummary').textContent=km.toFixed(2)+' km　·　碰撞 '+dw.contacts+' 次'
 $('dwDialog').showModal();dwEngine?.ctx.suspend()
}
function dwKeys(e,key){
 if($('dwDialog').open)return
 const k=driveKey(e)
 if(['w','s','a','d'].includes(k)){e.preventDefault();dwPedal(k)}
 else if(k==='q'||k==='e')pressed.add(k)
 else if(k==='c')dwCruise()
 else if(k==='v')dwCamera()
 else if(k==='r')dwHome()
 else if(k==='f')dwLaunch()
 else if(k==='m')dwToggleSound()
 else if(k==='b')openMap()
 else if(k===' '){e.preventDefault();dwOptions()}
}
function bindDrift(){
 $('dwStart').onclick=startDrift
 $('dwCam').onclick=dwCamera
 $('dwSettings').onclick=dwOptions
 $('dwResume').onclick=dwOptions
 $('dwAudio').onclick=dwToggleSound
 $('dwAuto').onclick=dwCruise
 $('dwRecover').onclick=dwHome
 $('dwBoost').onclick=dwLaunch
 $('dwWeather').onclick=()=>{$('rainBtn').click();$('dwWeather').textContent=state.rain?'放晴':'下雨'}
 $('dwBack').onclick=()=>{$('dwDialog').close();stop();driftMode(false);hud()}
 $('dwDialog').onclose=()=>{last=performance.now();dwEngine?.ctx.resume()}
 $('dwCount').onchange=e=>{dw.density=+e.target.value}
 $('dwCar').onchange=e=>{
  dwHome();dw.kind=e.target.value
  $('dwDialog').close()
 }
 for(let b of document.querySelectorAll('[data-pedal]')){
  b.onpointerdown=e=>{
   e.preventDefault();b.setPointerCapture(e.pointerId)
   if(mode!=='free')drive()
   dwTouches.set(e.pointerId,b.dataset.pedal);b.classList.add('down')
  }
  b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>{
   dwTouches.delete(e.pointerId);b.classList.remove('down')
  }
 }
 $('scene').onwheel=e=>{
  if(!dw.active)return
  e.preventDefault();dw.zoom=clamp(dw.zoom+.0008*e.deltaY,.76,1.45)
 }
}
function dwHud(){
 $('dwCam').textContent=dwViews[dw.view]+' ↻'
 $('dwSpeed').textContent=Math.round(speed*3.6)
 $('dwAuto').textContent=mode==='auto'?'巡航中':'巡航'
 $('dwAuto').classList.toggle('active',mode==='auto')
 $('dwBoost').hidden=dw.kind!=='tesla'
 $('dwBoost').textContent=dw.flight?'噴射 '+dw.flight.toFixed(1):dw.lockout?'冷卻 '+Math.ceil(dw.lockout):'噴射 ↑'
 $('dwBoost').disabled=!!(dw.flight||dw.lockout)
 $('dwNote').textContent=message||(target?target.label+' · '+fmt(remaining()):mode==='pause'?'已停車 · 按油門出發':mode==='auto'?'自動巡航 · 轉向接手':Fleet.specs[dw.kind].label+'  /  手動')
 $('dwWeather').textContent=state.rain?'放晴':'下雨'
}
