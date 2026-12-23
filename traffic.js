'use strict'
// All traffic uses the same chainage and cross-section as the player.
// Same-direction vehicles keep a conservative longitudinal buffer across
// both lanes, so steering across a lane never puts the player inside a car.
const trafficRoot=new T.Group()
scene.add(trafficRoot)
const vehicles=[], walkers=[], paintwork=[0xe2e4e3,0x415566,0x838d92,0xa13c31,0x26436a,0xc1bdb2]
const sharedMat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
const tyre=new T.CylinderGeometry(.5,.5,1,16),orb=new T.SphereGeometry(.5,12,8)
const vehicleCache=new Map()
function vehicleGeometry(scooter,color){
 const tag=[scooter,color].join()
 if(vehicleCache.has(tag))return vehicleCache.get(tag)
 const verts=[],colors=[],unit=new T.Object3D(),v=new V()
 function piece(g,c,x,y,z,w,h,l,rx=0,rz=0){
  unit.position.set(x,y,z);unit.scale.set(w,h,l);unit.rotation.set(rx,0,rz);unit.updateMatrix()
  let col=new T.Color(c),a=g.attributes.position,idx=g.index
  for(let i=0;i<(idx?idx.count:a.count);i++){
   v.fromBufferAttribute(a,idx?idx.getX(i):i).applyMatrix4(unit.matrix)
   verts.push(v.x,v.y,v.z);colors.push(col.r,col.g,col.b)
  }
 }
 const box=(...args)=>piece(geoBox,...args),oval=(...args)=>piece(orb,...args)
 const ink=0x1a2126,glass=0x2c444e
 function wheel(x,z,r,width){
  piece(tyre,0x15191c,x,r+.015,z,2*r,width,2*r,0,Math.PI/2)
  piece(tyre,0x95a1a4,x,r+.015,z,1.27*r,width+.012,1.27*r,0,Math.PI/2)
  piece(tyre,0x505456,x,r+.015,z,.65*r,width+.02,.65*r,0,Math.PI/2)
 }
 if(!scooter){
  // Tapered four-door body with inset windows and wraparound lights.
  const levels=[[.24,.79,1.94],[.42,.9,2.08],[.82,.91,2.03],[1.01,.86,1.67],[1.50,.665,.94],[1.555,.60,.83]]
  function face(a,b,c,d,tone){
   let co=new T.Color(tone)
   for(let pt of [a,b,c,a,c,d]){verts.push(...pt);colors.push(co.r,co.g,co.b)}
  }
  let corners=levels.map(([y,w,l],j)=>[[-w,y,-l],[w,y,-l],[w,y,l],[-w,y,l]].map(([x,h,z])=>[x,h,z-(j>2?.27:0)]))
  for(let j=1;j<corners.length;j++)for(let k=0;k<4;k++){
   let trail=corners[j-1],top=corners[j],n=(k+1)%4
   face(trail[k],trail[n],top[n],top[k],j===1?0x303538:j===4?glass:color)
  }
  face(...corners.at(-1),color)
  for(let k of [-1,1]){
   for(let z of [-1.32,1.28])wheel(k*.813,z,.326,.235)
   box(ink,k*.873,.38,0,.085,.14,1.91)
   box(ink,k*.77,1.248,-.27,.064,.55,.118,0,k*.36)
   box(color,k*.78,1.25,-1.575,.063,.68,.095,.96,k*.33)
   oval(color,k*.968,1.083,.862,.25,.146,.193)
   box(0xd3e4ea,k*.61,.787,2.037,.435,.139,.069)
   box(0xcb1f12,k*.625,.811,-2.041,.467,.166,.063)
   box(0xfd5235,k*.609,.855,-2.078,.439,.038,.023)
   box(0xe1b455,k*.822,.819,-2.07,.055,.12,.04)
   box(0xab1b0f,k*.67,.427,-2.09,.17,.05,.022)
  }
  box(ink,0,.57,2.068,1.19,.23,.061)
  box(0xe5e7da,0,.61,-2.089,.415,.181,.029)
  box(ink,0,.685,-2.083,.44,.044,.045)
  box(0xa9aeb0,0,.895,-2,.126,.065,.031)
  box(0xcc201e,0,1.44,-1.34,.32,.042,.05)
  box(ink,0,.371,-2.073,1.55,.084,.035)
 }else{
  for(let z of [-.637,.63])wheel(0,z,.267,.14)
  box(ink,0,.365,0,.452,.167,1.37)
  oval(color,0,.594,-.317,.595,.48,1.09)
  oval(ink,0,.784,-.25,.54,.166,.88)
  box(color,0,.732,.476,.473,.841,.205,.24)
  oval(color,0,1.098,.58,.684,.249,.268)
  oval(0xfbf5dc,0,1.113,.673,.317,.122,.118)
  box(0xeeeeea,0,.458,-.866,.256,.149,.024,-.14)
  box(0xd52212,0,.63,-.854,.349,.116,.073)
  box(ink,0,1.102,.5,.817,.061,.05)
  for(let k of [-1,1]){
   box(0x232936,k*.182,.744,.135,.187,.169,.534,.29)
   box(0x232936,k*.197,.56,.305,.153,.45,.152)
   box(ink,k*.198,.359,.36,.177,.118,.32)
   oval(color,k*.247,1.173,.242,.143,.17,.618,.235)
   box(ink,k*.392,1.234,.568,.022,.29,.028,0,-k*.26)
   oval(ink,k*.432,1.365,.558,.178,.097,.079)
  }
  oval(color,0,1.119,-.027,.524,.76,.355,.153)
  oval(0x222f38,0,1.095,-.221,.378,.54,.212)
  box(0x858e8b,0,1.08,-.33,.23,.025,.023)
  oval(0xeeeae0,0,1.614,.045,.406,.417,.427)
  oval(ink,0,1.573,.106,.421,.241,.392)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(verts,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals()
 vehicleCache.set(tag,geo)
 return geo
}
const contactMat=new T.MeshBasicMaterial({color:0x0b1015,opacity:.49,transparent:true,depthWrite:false})
const disc=new T.CircleGeometry(1,16)
function makeVehicle(i,dir){
 let scooter=(i%3===0)!==(dir<0),node=new T.Group()
 let mesh=new T.Mesh(vehicleGeometry(scooter,paintwork[(i*5+(dir===1?1:4))%6]),sharedMat)
 node.add(mesh)
 let contact=new T.Mesh(disc,contactMat)
 contact.rotation.x=-Math.PI/2;contact.scale.set(scooter?.39:1.09,scooter?1.06:2.33,1)
 contact.position.y=.055;node.add(contact);trafficRoot.add(node)
 let lane=dir>0?(scooter?1.8:-1.67):(scooter?-9.21:-5.92)
 vehicles.push({node,dir,lane,scooter,s:0,i,v:0})
}
for(let i=0;i<9;i++){makeVehicle(i,1);makeVehicle(i,-1)}
let forward=vehicles.filter(c=>c.dir===1),opposing=vehicles.filter(c=>c.dir<0)
let lastTrafficS=0,leader
function trafficReset(s){
 lastTrafficS=s
 for(let c of vehicles){
  c.s=s+(c.dir>0?[23,49,104,166,207,260,335,398,-46][c.i]:[29,78,147,205,267,327,381,422,493][c.i])
  c.pace=c.v=c.dir>0?10.8:12.25
 }
 leader=forward[0]
}
function advanceTraffic(dt){
 let s=state.s
 if(Math.abs(s-lastTrafficS)>2)trafficReset(s)
 lastTrafficS=s
 let far=0
 for(let c of opposing){c.s-=dt*c.v;far=Math.max(far,c.s)}
 for(let c of opposing)if(c.s<s-50){far+=58+c.i%4*7;c.s=far}
 forward.sort((a,b)=>b.s-a.s)
 let front=Infinity
 leader=null
 for(let c of forward){
  if(c.s<s)front=Math.min(front,s-5) // keep the chase camera clear
  let cap=Math.min(c.pace,Math.max(0,(front-c.s-8)/1.32))
  c.v=Math.min(cap,c.v+dt*2.8)
  c.s+=dt*c.v;front=c.s
  if(c.s>s)leader=c
 }
 // After a long stop the original convoy can be far beyond sight.
 // Reuse a distant vehicle outside the draw range, leaving room ahead.
 if(leader && leader.s-s>216 && s+182<L){
  leader=forward[0];leader.s=s+182;leader.pace=leader.v=8.8
 }
}
function followingSpeed(){
 if(!leader||leader.s>L+8)return Infinity
 return Math.max(0,(leader.s-state.s-7)/(1.18+wet*.45))
}
function safeSpeed(dt){
 return leader&&dt>0?Math.max(0,(leader.s-state.s-7)/dt):Infinity
}
// Walkers use only the simulated pull-offs, never a travel lane.
for(let [s,label] of stops){
 if(s<20||s>L-20)continue
 let node=new T.Group(),limbs=[]
 function limb(g,col,x,y,z,w,h,l){
  let m=new T.Mesh(g,new T.MeshLambertMaterial({color:col}));m.position.set(x,y,z);m.scale.set(w,h,l);node.add(m);return m
 }
 let shirt=walkers.length%2?0x6c8e94:0xb96b46
 limb(orb,shirt,0,1.145,0,.456,.662,.286)
 limb(orb,0xb98562,0,1.586,0,.245,.285,.261)
 limb(orb,0x272521,0,1.676,-.022,.267,.191,.28)
 limb(geoBox,0x2b3638,0,1.186,-.162,.33,.423,.141)
 for(let k of [-1,1]){
  limbs.push(limb(cyl,0x2c3441,k*.095,.475,0,.137,.914,.139))
  limbs.push(limb(cyl,shirt,k*.231,1.129,0,.101,.572,.117))
 }
 trafficRoot.add(node);walkers.push({s,node,limbs})
}
function alignToRoad(node,s,lane,reverse){
 let v=direction(s,2),a=pos(s-1.4,lane),b=pos(s+1.4,lane)
 let pitch=Math.atan2(b.y-a.y,Math.hypot(b.x-a.x,b.z-a.z))
 node.position.copy(pos(s,lane,.025))
 node.rotation.set(reverse?pitch:-pitch,Math.atan2(v.x,v.z)+(reverse?Math.PI:0),0,'YXZ')
}
function drawTraffic(s){
 for(let c of vehicles){
  c.node.visible=c.s>s-26&&c.s<s+176&&c.s>=-5&&c.s<L+12
  if(c.node.visible)alignToRoad(c.node,c.s,c.lane,c.dir<0)
 }
 for(let w of walkers){
  w.node.visible=Math.abs(s-w.s)<100
  if(!w.node.visible)continue
  let t=elapsed*.14+w.s
  alignToRoad(w.node,w.s+7*Math.sin(t),5.12,Math.cos(t)<0)
  w.limbs.forEach((m,j)=>{
   let a=.39*Math.sin(elapsed*5.3+w.s)*Math.abs(Math.cos(t))*(j===0||j===3?1:-1)
   m.rotation.x=a;m.position.z=-Math.sin(a)*m.scale.y*.48
  })
 }
}
// Rider's instrument binnacle is camera-relative; it never receives input.
let cockpitOn=true
const cockpit=new T.Group()
camera.add(cockpit);scene.add(camera)
function mount(g,x,y,z,w,h,d,color,rot=0){
 let piece=new T.Mesh(g,new T.MeshStandardMaterial({color,roughness:.58,metalness:.13}))
 piece.position.set(x,y,z);piece.scale.set(w,h,d);piece.rotation.z=rot
 cockpit.add(piece);return piece
}
const steelTube=new T.CylinderGeometry(.5,.5,1,14)
for(let k of [-1,1]){
 mount(steelTube,.285*k,.01,-.043,.037,.37,.037,0x666f72,k*1.4)
 mount(steelTube,.465*k,.038,-.016,.077,.227,.077,0x181d20,1.57)
 mount(geoBox,.328*k,.029,-.002,.099,.097,.11,0x20252b,k*.06)
 mount(geoBox,.345*k,.038,.055,.035,.021,.012,k>0?0xb6422c:0x7f8182)
 mount(steelTube,k*.48,.112,-.062,.013,.26,.013,0xaeb3b2,k*1.43)
 mount(orb,k*.593,.099,-.065,.025,.025,.025,0xb2bbb7)
 mount(steelTube,k*.402,.142,-.108,.017,.282,.017,0x20282a,-k*.60)
 mount(orb,k*.481,.254,-.108,.225,.124,.05,0x11191e,-.21*k)
 mount(orb,k*.481,.254,-.096,.201,.098,.043,0x7e949a,-.21*k)
}
mount(orb,0,-.094,-.111,.854,.321,.353,0x263037)
mount(orb,0,-.036,-.061,.66,.337,.259,0x11171a)
mount(orb,0,-.02,-.028,.552,.285,.183,0x536064)
mount(orb,0,-.019,-.012,.529,.263,.192,0x11171b)
let dial=document.createElement('canvas')
dial.width=640;dial.height=256
const ink=dial.getContext('2d'),displayTexture=new T.CanvasTexture(dial)
displayTexture.colorSpace=T.SRGBColorSpace
const screen=new T.Mesh(new T.PlaneGeometry(.394,.1576),new T.MeshBasicMaterial({map:displayTexture,transparent:true}))
screen.position.set(0,-.004,.09);cockpit.add(screen)
let bottomInset=0,gaugeKey=''
function drawCockpit(){
 cockpit.visible=first&&cockpitOn
 if(!cockpit.visible)return
 let portrait=camera.aspect<.9
 let scale=Math.min(1.1,camera.aspect*(portrait?1.27:.91))
 cockpit.scale.setScalar(scale)
 let hud=!document.body.classList.contains('clean')
 let raised=portrait?(hud?.31:Math.min(.53,.11+(215+2*bottomInset)/innerHeight)):.285
 screen.visible=!portrait||!hud
 if(innerHeight<510)raised=.32
 cockpit.position.set(0,-Math.tan(camera.fov*Math.PI/360)*(1-raised),-1)
 cockpit.rotation.z=lean*.14
 let v=Math.round(speed*3.6),gauge=v+'-'+state.rain
 if(gaugeKey===gauge)return
 gaugeKey=gauge;ink.clearRect(0,0,640,256)
 ink.fillStyle='#0b1317';ink.beginPath()
 ink.moveTo(16,42);ink.lineTo(624,42);ink.lineTo(555,217);ink.lineTo(85,217);ink.fill()
 for(let i=0;i<32;i++){
  ink.fillStyle=i<v/2?'#b7efd6':'#334042';ink.fillRect(64+i*16,54,12,15)
 }
 ink.fillStyle='#ecfcf7';ink.font='italic bold 118px monospace'
 ink.textAlign='right';ink.fillText(v,375,182)
 ink.fillStyle='#b5c6c6';ink.textAlign='left';ink.font='bold 29px Arial';ink.fillText('km/h',394,177)
 ink.font='bold 21px Arial';ink.fillStyle=state.rain?'#a0dbfc':'#9ed9a0';ink.fillText(state.rain?'RAIN':'RIDE',111,129)
 displayTexture.needsUpdate=true
}
