// Driftway stores positions, normals, sRGB colours and material IDs in 12-float records.
const autoPaint=new T.MeshPhongMaterial({vertexColors:true,shininess:48,specular:0x343434,side:T.DoubleSide})
const autoGlow=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
function dwGeometry(model){
 let {buf}=model,xyz=[],rgb=[],normal=[]
 for(let i=0;i<buf.length;i+=12){
  xyz.push(buf[i],buf[i+1],buf[i+2])
  normal.push(buf[i+3],buf[i+4],buf[i+5])
  let c=new T.Color(buf[i+6],buf[i+7],buf[i+8]).convertSRGBToLinear()
  if(buf[i+9]===6)c.multiplyScalar(1.75)
  rgb.push(c.r,c.g,c.b)
 }
 let geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 geometry.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
 geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 return geometry
}
function buildDriftCar(kind){
 let size=Fleet.specs[kind],paint={tesla:0xf02c2a,gt:0xff7526,truck:0xe9eced,jeep:0x61836c}[kind]
 let root=new T.Group(),shell=new T.Group(),interior=new T.Group()
 root.add(shell,interior);root.scale.z=-1;scene.add(root)
 function mesh(group,model,lit=false){
  let m=new T.Mesh(dwGeometry(model),lit?autoGlow:autoPaint)
  group.add(m);return m
 }
 mesh(shell,Fleet.buildVehicle(kind,paint,2))
 let wheelGeom=dwGeometry(Fleet.wheel()),wheels=[]
 for(let side of [-1,1])for(let axle of size.axles){
  let tire=new T.Mesh(wheelGeom,autoPaint)
  tire.position.set(side*size.track,size.tyre,axle);tire.scale.setScalar(size.tyre/.356)
  shell.add(tire);wheels.push(tire)
 }
 let lamps=new T.Group();shell.add(lamps)
 for(let side of [-1,1]){
  let lamp=new T.Mesh(geoBox,new T.MeshBasicMaterial({color:0xff2c18}))
  lamp.position.set(side*size.w*.67,kind==='truck'?.52:.69,-size.l-.015)
  lamp.scale.set(size.w*.36,.086,.047);lamps.add(lamp)
 }
 interior.position.set(0,size.eye-1.185,size.seat+.16)
 mesh(interior,Fleet.cockpit(paint))
 let wheel=mesh(interior,Fleet.steering()),dial=mesh(interior,Fleet.instrument(0),true)
 wheel.position.set(-.35,.907,.25)
 return {kind,root,shell,interior,wheels,wheel,dial,lamps}
}
function renderDrift(x,z,h,dt){
 if(carModel?.kind!==dw.kind){
  if(carModel)carModel.root.visible=false
  if(!dwCars.has(dw.kind))dwCars.set(dw.kind,buildDriftCar(dw.kind))
  carModel=dwCars.get(dw.kind)
 }
 let {root,shell,interior,wheels,wheel,dial,lamps}=carModel
 let size=Fleet.specs[dw.kind],view=dw.flight?0:dw.view
 let ax=Math.cos(yaw),az=Math.sin(yaw),a=Math.cos(yaw+head),b=Math.sin(yaw+head)
 let grade=clamp((height(x+ax*3,z+az*3)-height(x-ax*3,z-az*3))/6,-.10,.10)
 root.visible=true;root.position.set(x,h+.045+dw.lift,z)
 dw.roll=mix(dw.roll,dw.turn*(dw.flight?.11:.045),Math.min(1,dt*6))
 root.rotation.set(grade+dw.pitch,-Math.PI/2-yaw,dw.roll,'YXZ')
 shell.visible=view===0||view===3;interior.visible=view===2
 lamps.visible=dw.braking
 for(let tire of wheels)tire.rotation.set(km*1000/size.tyre,tire.position.z>0?dw.turn*.25:0,0,'YXZ')
 wheel.rotation.z=-dw.turn*.82
 if(interior.visible&&dial.userData.v!==Math.round(speed*3.6)){
  dial.userData.v=Math.round(speed*3.6)
  dial.geometry.dispose();dial.geometry=dwGeometry(Fleet.instrument(speed))
 }
 if(!carShadow){
  carShadow=new T.Mesh(disc,contactMat);scene.add(carShadow)
 }
 carShadow.visible=shell.visible
 carShadow.position.set(x,h+.058,z);carShadow.rotation.set(-Math.PI/2+grade,-Math.PI/2-yaw,0,'YXZ')
 carShadow.scale.set(size.w*1.14,size.l*1.08,1)
 if(jetMesh)jetMesh.visible=false
 if(dw.flight){
  if(!jetMesh){jetMesh=new T.Mesh(undefined,autoGlow);shell.add(jetMesh)}
  jetMesh.visible=true;jetMesh.geometry.dispose();jetMesh.geometry=dwGeometry(Fleet.jets(dw,null,dw.clock).mesh)
 }
 let portrait=camera.aspect<.85,wide=view===3
 let fov=view===2?(portrait?84:71):view===1?68:(wide?58:52)+speed*.09
 if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix()}
 if(shell.visible){
  let factor=dw.kind==='truck'?1.98:dw.kind==='jeep'?1.17:1
  let distance=(wide?11.6:8.55)*factor*dw.zoom*Math.max(1,Math.min(1.52,.86/camera.aspect))+dw.lift*.6
  let elevation=(wide?4.15:2.55)*factor*(portrait?1.34:1)+dw.lift*1.28
  // Pull in before the camera can pass through a shop on the outside of a turn.
  for(let d=2;d<distance;d+=1.2){
   let u=x-a*d,v=z-b*d,hit=closest(u,v,nearEdges(u,v,12))
   if(!hit||hit.dist>hit.e.width+.65){
    distance=Math.max(size.l+1.12,d-.75);elevation=Math.max(elevation,size.h+2.15);break
   }
  }
  let cx=x-a*distance,cz=z-b*distance
  camera.position.set(cx,Math.max(height(cx,cz)+1.6,h+elevation-grade*distance),cz)
  let aim=clamp(Math.abs(head),0,1)
  camera.lookAt(x+a*4*(1-aim),h+size.h*.63+dw.lift+grade*4+distance*(portrait?.105:.05)*(1-aim),z+b*4*(1-aim))
 }else{
  let eye=view===2?-.35:0,forward=size.seat+(view===1?.77:0)
  let cx=x+ax*forward-az*eye,cz=z+az*forward+ax*eye
  let cy=h+.045+size.eye+(view===1?.2:0)+forward*grade
  camera.position.set(cx,cy,cz)
  camera.lookAt(cx+a,cy+grade-(view===2?.10:.059),cz+b)
 }
 camera.rotateZ(dw.roll*.18);sky.position.copy(camera.position)
 dw.v=speed;dwEngine?.update()
}
