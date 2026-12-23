// Animated pedestrians share two instanced meshes. Crossers use painted crossings.
let bodies,feet,personPose=new T.Object3D()
function initPeople(){
 function pool(geometry){
  let m=new T.InstancedMesh(geometry,new T.MeshLambertMaterial(),180)
  m.count=0;m.frustumCulled=false;trafficRoot.add(m);return m
 }
 bodies=pool(new T.SphereGeometry(.5,8,6));feet=pool(geoBox)
 for(let i=0;i<12;i++)walkers.push({i,e:null,x:Infinity,z:Infinity})
}
function pedestrianNear(x,z,r){
 return walkers.some(p=>p.e&&Math.hypot(p.x-x,p.z-z)<r)
}
function movingPeople(x,z,dt){
 if(!bodies)return
 bodies.count=feet.count=0
 let roads=null
 for(let p of walkers){
  if(!p.e||Math.hypot(p.x-x,p.z-z)>105){
   roads??=[...nearEdges(x,z,90)].filter(e=>e.len>27&&Math.hypot(...relative(e,x,z))<84)
   if(!roads.length){p.e=null;continue}
   let e=p.i<3&&current.len-offset>35?current:roads[Math.floor(rand()*roads.length)]
   p.e=e;p.side=p.i%2?-1:1;p.v=1.04+.085*(p.i%5);p.phase=p.i
   p.cross=p.i%4===3&&e.size>=2&&e.section.lanes>1&&!e.section.divider&&out[e.b].length>2
   p.d=p.cross?e.len-7.65:p.i<3&&e===current?offset+[16,24,31][p.i]:8+rand()*(e.len-16)
   p.from=p.d;p.offset=p.side*(e.width+.28);p.dir=p.side;p.wait=p.cross
  }
  let e=p.e
  if(p.cross){
   let [a,b]=point(e,p.d)
   if(p.wait&&Math.hypot(a-x,b-z)>17&&!vehicles.some(c=>c.node.visible&&Math.hypot(c.node.position.x-a,c.node.position.z-b)<17))p.wait=false
   if(!p.wait)p.offset-=p.side*p.v*dt
   if(p.offset*p.side< -e.width-.26){p.side*=-1;p.cross=false;p.dir=-1;p.wait=false}
  }else{
   p.d+=p.dir*p.v*dt
   if(p.d>Math.min(p.from+23,e.len-6))p.dir=-1
   if(p.d<Math.max(p.from-23,6))p.dir=1
  }
  ;[p.x,p.z]=point(e,p.d,p.offset)
  if(!p.wait)p.phase+=dt*6
  let y=streetLevel(e,p.d)+.03,ang=e.angle+(p.cross?-p.side*Math.PI/2:p.dir<0?Math.PI:0)
  let dx=Math.cos(ang),dz=Math.sin(ang),swing=p.wait?0:Math.sin(p.phase)
  function part(mesh,side,h,forward,w,H,d,col,tilt=0){
   personPose.position.set(p.x+dx*forward-dz*side,y+h,p.z+dz*forward+dx*side)
   personPose.rotation.set(tilt,Math.PI/2-ang,0,'YXZ')
   personPose.scale.set(w,H,d);personPose.updateMatrix()
   mesh.setMatrixAt(mesh.count,personPose.matrix)
   mesh.setColorAt(mesh.count++,new T.Color(col))
  }
  let shirt=[0xcc7146,0x548986,0xb6a57b,0x607497,0x964849][p.i%5]
  part(bodies,0,1.14,0,.46,.71,.32,shirt)
  part(bodies,0,1.59,.02,.245,.31,.25,0xbc8c6b)
  part(bodies,0,1.68,0,.27,.18,.29,0x30261f)
  part(feet,0,1.16,-.16,.31,.4,.12,0x394c53)
  for(let k of [-1,1]){
   let a=swing*k
   part(bodies,k*.097,.49,.14*a,.182,.99,.19,0x354153,-a*.33)
   part(feet,k*.097,.078+.045*Math.max(0,a),.29*a+.045,.152,.122,.238,0x272927)
   part(bodies,k*.218,1.13,-a*.108,.123,.65,.142,shirt,a*.49)
   part(bodies,k*.218,.86,-a*.218,.093,.19,.104,0xbf9173)
  }
 }
 for(let m of [bodies,feet]){
  m.instanceMatrix.needsUpdate=true
  if(m.instanceColor)m.instanceColor.needsUpdate=true
 }
}
function relative(e,x,z){
 let [u,v]=point(e,project(e,x,z));return [u-x,v-z]
}
function vehicleBlocks(c,x,z){
 let e=c.edge
 if(!e)return false
 let a=x-c.node.position.x,b=z-c.node.position.z
 return Math.abs(a*e.dx+b*e.dz)<(c.scooter?1.85:3.13)&&Math.abs(a*e.dz-b*e.dx)<(c.scooter?.94:1.48)
}
function traffic(x,z,dt){
 movingPeople(x,z,dt)
 let roads=null
 for(let c of vehicles){
  if(dw.active&&c.i>=dw.density){c.node.visible=false;c.edge=null;continue}
  if(!c.edge||Math.hypot(c.node.position.x-x,c.node.position.z-z)>145){
   roads??=[...nearEdges(x,z,115)].filter(e=>trafficRoad(e)&&e.len>19&&Math.hypot(...relative(e,x,z))<105)
   c.node.visible=false;c.edge=null
   if(!roads.length)continue
   let e=roads[Math.floor(rand()*roads.length)],d
   if(!c.initial&&c.i<3&&trafficRoad(current)&&current.len-offset>65){
    e=current;d=offset+[22,56,41][c.i]
    if(c.i===2&&e.rev){e=e.rev;d=e.len-d}
   }else{
    if(e.rev&&rand()<.5)e=e.rev
    d=clamp(project(e,x,z)+(rand()-.5)*155,1,e.len-1)
   }
   if(Math.hypot(...point(e,d).map((v,i)=>v-(i?z:x)))<20)continue
   c.edge=e;c.s=d;c.initial=true
  }
  let e=c.edge,step=dt*(c.scooter?5.4:7.4),s=c.s+step
  if(s>=e.len){
   s-=e.len
   let opts=options(e).filter(trafficRoad)
   if(!opts.length){c.edge=null;c.node.visible=false;continue}
   e=opts.sort((a,b)=>Math.abs(turn(e,a))-Math.abs(turn(e,b)))[0]
  }
  s=Math.min(e.len,s)
  let [a,b]=point(e,s,lane(e))
  let dx=a-x,dz=b-z
  function separated(u,v,length,width){
   return Math.abs(u*e.dx+v*e.dz)>length||Math.abs(u*e.dz-v*e.dx)>width
  }
  // A walker on the sidewalk must not stop both directions of traffic.
  // Keep a vehicle on its original edge until there is room to enter the next one.
  let size=dw.active&&Fleet.specs[dw.kind]
  let clear=(dw.active&&dw.lift>1.9||separated(dx,dz,(c.scooter?1.3:2.45)+(size?size.l:1.1),(c.scooter?.49:1)+(size?size.w:.55)))&&
   walkers.every(p=>!p.e||separated(a-p.x,b-p.z,3.2,c.scooter?1.06:1.56))&&
   vehicles.every(v=>{
    if(v===c||!v.node.visible)return true
    let q=v.node.position,r=c.node.position
    let gap=Math.hypot(a-q.x,b-q.z)
    if(gap>5.8)return true
    if(Math.abs(e.dx*v.edge.dx+e.dz*v.edge.dz)>.96&&separated(a-q.x,b-q.z,5.8,2.45))return true
    // Permit a leading vehicle already clearing a junction to move away.
    return c.node.visible&&gap>4.65&&gap>Math.hypot(r.x-q.x,r.z-q.z)
   })
  if(!clear){
   c.stalled=(c.stalled||0)+dt
   // Bound intersection deadlocks. Never recycle a vehicle alongside the rider.
   if(!c.node.visible||c.stalled>8+c.i*.23&&Math.hypot(c.node.position.x-x,c.node.position.z-z)>5.8){
    c.edge=null;c.node.visible=false;c.stalled=0
   }
   continue
  }
  c.stalled=0
  c.edge=e;c.s=s;c.node.position.set(a,streetLevel(e,c.s)+.033,b)
  let from=Math.max(0,c.s-1.35),to=Math.min(e.len,c.s+1.35)
  c.node.rotation.set(-Math.atan2(streetLevel(e,to)-streetLevel(e,from),to-from),Math.PI/2-e.angle,0,'YXZ')
  c.node.visible=true
 }
}
