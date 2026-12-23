// School boundaries and building IDs come from OSM. Frontages and architectural details are illustrative.
const schoolBuildings=new Set(campuses.flatMap(s=>s.buildings))
for(let s of campuses){
 let [[a,b],[u,v]]=s.front
 s.x=(a+u)/2;s.z=(b+v)/2
 s.stop=closest(s.x,s.z,links.filter(e=>e.way===s.road))
}
function schoolAt(x,z){
 return campuses.some(s=>Math.abs(s.x-x)<550&&Math.abs(s.z-z)<550&&inside(x,z,s.poly))
}
function nearestSchool(x,z){
 return campuses.find(s=>Math.hypot(s.x-x,s.z-z)<36)
}
function visitSchool(s){
 stop();cancelPlan();clearDriver();resetView()
 let h=s.stop
 current=h.e;offset=h.d;incoming=null;yaw=current.angle;lastX=Infinity
 showRide(false);aimAt(s.x,s.z);saveTrip()
}
function fixedLabel(name,x,y,z,angle,w,h,color='#123f3a',ink='#fff1c3'){
 let ctx=surface(1024,160)
 ctx.fillStyle=color;ctx.fillRect(0,0,1024,160)
 ctx.strokeStyle=ink;ctx.lineWidth=3;ctx.strokeRect(10,10,1004,140)
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=ink
 ctx.font='bold 110px "PingFang TC",sans-serif'
 ctx.fillText(name,512,85,950)
 let map=texture(ctx);map.colorSpace=T.SRGBColorSpace
 let m=new T.Mesh(treePlane,new T.MeshBasicMaterial({map}))
 m.position.set(x,y,z);m.scale.set(w,h,1);m.rotation.y=angle
 m.userData={fixed:true,label:name,angle};signs.add(m)
}
function campusScene(x,z,boxes,trees,glass,add){
 for(let s of campuses){
  if(Math.hypot(s.x-x,s.z-z)>480)continue
  function frame(a,b){
   let dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)
   dx/=len;dz/=len
   let cx=(a[0]+b[0])/2,cz=(a[1]+b[1])/2
   if(inside(cx-dz*.2,cz+dx*.2,s.poly)){dx=-dx;dz=-dz}
   let ang=-Math.atan2(dz,dx)
   let pos=(t,q)=>[cx+dx*t-dz*q,cz+dz*t+dx*q]
   let box=(t,y,q,w,h,d,c,list=boxes)=>{
    let [u,v]=pos(t,q)
    add(list,u,height(u,v)+y,v,w,h,d,ang,c)
   }
   return {len,ang,box,pos,cx,cz}
  }
  for(let j=0;j<s.poly.length;j++){
   let {len,ang,box,pos,cx,cz}=frame(s.poly[j],s.poly[(j+1)%s.poly.length])
   let gate=Math.hypot(cx-s.x,cz-s.z)<.01
   let parts=Math.ceil(len/3.4),span=len/parts
   for(let k=0;k<parts;k++){
    let t=(k+.5)*span-len/2,[u,v]=pos(t,0)
    if((gate&&Math.abs(t)<6)||Math.hypot(x-u,z-v)>(reduced?108:173))continue
    let hit=closest(u,v,nearEdges(u,v,16))
    if(hit&&hit.dist<hit.e.width+.24)continue
    box(t,.13,0,span,.98,.37,0xac7259)
    box(t,.67,0,span,.13,.46,0xe1d4bc)
    box(t-span/2,.76,0,.36,2.06,.42,0xc09077)
    box(t-span/2,1.85,0,.49,.13,.52,0xe4d8bf)
    box(t,1.64,0,span,.065,.08,0x374e50)
    if(Math.hypot(x-u,z-v)<62)for(let i=-4;i<=4;i++)box(t+i*span/9,1.19,0,.043,1,.057,0x3c5452)
    if(k%3===0&&(!gate||Math.abs(t)>10)){
     let [a,b]=pos(t,-3.4)
     box(t,1.4,-3.4,.31,4.5,.31,0x695644)
     add(trees[k%trees.length],a,height(a,b)+5.1,b,6+k%4,8,1,ang)
    }
   }
  }
  if(Math.hypot(s.x-x,s.z-z)>168)continue
  let {ang,pos,box}=frame(...s.front)
  // Open gateway, masonry piers, tiled reveals, guardhouse and paved forecourt.
  box(0,-.11,-5,14,.28,14,0xbeb9aa)
  for(let side of [-1,1]){
   box(side*5.25,1.73,0,1.03,4.1,1.3,0xa35d45)
   box(side*5.25,.39,0,1.28,1.15,1.54,0xb6a996)
   box(side*5.25,2.46,.68,.45,2.72,.1,0xd5bda2)
   box(side*5.25,3.94,0,1.3,.26,1.55,0xeee1c9)
   box(side*6.8,.45,0,2.35,1.2,.58,0xad6b4e)
   for(let k=0;k<7;k++)box(side*(4.55-k*.135),.94,-.34,.062,1.8,.065,0x435858)
  }
  box(0,4.16,-.19,12.4,.84,1.45,0xd8c5aa)
  box(0,4.65,-.2,13.05,.2,1.85,0x674b3c)
  box(0,4.81,-.25,12.65,.13,1.5,0xaa654e)
  let [a,b]=pos(0,.61)
  fixedLabel(s.name==='大同國小'?'嘉義縣朴子市大同國民小學':s.name,a,height(a,b)+4.15,b,ang,9.2,1.09)
  box(7.1,1.34,-3.8,3.9,3.4,3.3,0xead9bd)
  box(7.1,3.21,-3.8,4.44,.32,3.91,0x985b4a)
  box(7.1,1.94,-2.13,3.3,1.24,.07,0x587779,glass)
  for(let i=-2;i<=2;i++)box(7.1+i*.8,1.94,-2.08,.065,1.24,.07,0xebe5d9)
  if(s.id===222311622){
   // School flagpole and courtyard at the Datong Road frontage.
   box(-11,4.6,-14,.11,10,.11,0xb8babe)
   box(-9.92,8.8,-14,2.12,1.35,.04,0xb24a3b)
   box(-10.46,9.13,-13.97,1.05,.67,.04,0x264a82)
   for(let n=-2;n<=2;n++)box(n*2,.045,-18,.11,.04,17,0xdcd4c6)
  }
 }
}

// Add frontage details only to mapped buildings that match a named place.
const buildingNames=new Map(city.places.map(([name,,,id])=>[id,name]))
function civicFront(id,poly,top,walls,boxes,add){
 let name=buildingNames.get(id)
 if(!name)return
 let temple=/宮|廟|寺|伯公|天公壇/.test(name),best
 for(let i=0;i<poly.length;i++){
  let [a,b]=poly[i],[u,v]=poly[(i+1)%poly.length]
  let len=Math.hypot(u-a,v-b)
  if(len<5)continue
  let dx=(u-a)/len,dz=(v-b)/len,x=(a+u)/2,z=(b+v)/2
  if(inside(x-dz*.12,z+dx*.12,poly)){dx=-dx;dz=-dz}
  let hit=closest(x,z,nearEdges(x,z,60))
  if(!hit||(hit.x-x)*(-dz)+(hit.z-z)*dx<=0)continue
  let score=hit.dist-Math.min(24,len)*.28
  if(!best||score<best.score)best={x,z,dx,dz,len,score}
 }
 if(!best)return
 let {x,z,dx,dz,len}=best,ang=-Math.atan2(dz,dx),y=height(x,z)
 function pos(t,q,h){return [x+t*dx-q*dz,h,z+t*dz+q*dx]}
 function box(t,q,h,w,H,d,c){add(boxes,...pos(t,q,h),w,H,d,ang,c)}
 let span=Math.min(len*.87,temple?15:12)
 let w=Math.min(span,Math.max(5,name.length*1.1))
 let base=temple?0x862e22:0x23514a
 box(0,.22,y+3.76,span,.27,1.8,temple?0x743222:0xb4ac97)
 box(0,.14,y+4.56,w+.25,1.45,.44,base)
 fixedLabel(name,...pos(0,.4,y+4.56),ang,w,1.22,temple?'#802a1c':'#16493f')
 for(let k of [-1,1]){
  box(k*span*.41,.57,y+1.47,.4,4.28,.46,temple?0xad3523:0xe2d8bf)
  box(k*span*.41,.57,y+.23,.52,.72,.59,0x817e72)
  if(temple){
   box(k*span*.33,.91,y+3.06,.42,.65,.45,0xd55229)
   box(k*span*.33,.91,y+2.64,.08,.21,.08,0xe8bb4d)
  }
 }
 if(temple){
  // Raised corners and ceramic ridges on an illustrative entrance canopy.
  let eave=t=>pos(span*t,1.46,y+5.52+Math.pow(t*2,4)*.86)
  for(let i=-7;i<7;i++){
   let a=i/14,b=(i+1)/14
   quad(walls,eave(a),eave(b),pos(span*b,-.32,y+6.55),pos(span*a,-.32,y+6.55),i%2?0xad532c:0xbc6436)
   box(span*a,.66,y+6.07+.4*Math.pow(a*2,4),.095,.11,1.74,0xd58253)
  }
  box(0,-.26,y+6.62,span,.23,.31,0xb8662f)
 }
}
