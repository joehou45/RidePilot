// Render nearby streets in projected metres. Full map remains usable without WebGL.
const T=THREE,scene=new T.Scene(),camera=new T.PerspectiveCamera(63,1,.065,850),V=T.Vector3
const geoBox=new T.BoxGeometry(),sun=new T.DirectionalLight(0xfff0d7,2.1),ambient=new T.HemisphereLight(0xf6fcff,0xccb9a0,1.62)
let renderer,flora=[],sky,world=new T.Group(),lastX=Infinity,lastZ=Infinity
scene.add(world,sun,sun.target,ambient)
scene.fog=new T.Fog(0xd6e6ec,65,215)
const boxMaterial=new T.MeshLambertMaterial()
const lamp=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
const groundMat=new T.MeshLambertMaterial({color:0x92a46b,side:T.DoubleSide})
const asphalt=new T.MeshLambertMaterial({color:0x767477,side:T.DoubleSide})
const chalk=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
const treePlane=new T.PlaneGeometry()
let reduced=false,shadowX=Infinity,shadowZ=Infinity
let grit
const signs=new T.Group()
scene.add(signs)
function storeSigns(x,z){
 for(let m of signs.children){m.material.map.dispose();m.material.dispose()}
 signs.clear()
 for(let [name,a,b,id,cat] of shops){
  if(Math.hypot(a-x,b-z)>176)continue
  let h=closest(a,b,nearEdges(a,b,55))
  if(!h||h.dist>25)continue
  let {e,d}=h
  let sign=Math.sign((b-e.z)*e.dx-(a-e.x)*e.dz)||1
  let [u,v]=point(e,d,sign*(e.width-.12))
  if(signs.children.some(m=>Math.hypot(m.position.x-u,m.position.z-v)<2))continue
  let c=surface(192,640),palette=['#075b50','#99422f','#20577b','#735056','#23646c']
  c.fillStyle=palette[id%5];c.fillRect(0,0,192,640);c.strokeStyle='#f1e4ca';c.lineWidth=6;c.strokeRect(7,7,178,626)
  c.fillStyle='#fff7dd';c.textAlign='center';c.textBaseline='middle'
  let text=Array.from(name),cols=Math.ceil(text.length/7),rows=Math.ceil(text.length/cols),step=Math.min(134,556/rows)
  c.font='bold '+Math.min(step*.9,151/cols)+'px sans-serif'
  text.forEach((ch,i)=>c.fillText(ch,96+((cols-1)/2-Math.floor(i/rows))*155/cols,320+(i%rows-(rows-1)/2)*step,155/cols))
  let map=texture(c);map.colorSpace=T.SRGBColorSpace
  let m=new T.Mesh(treePlane,new T.MeshBasicMaterial({map}))
  m.position.set(u,height(u,v)+4.88,v);m.scale.set(1.08,3.6,1)
  m.userData={label:name,angle:Math.PI/2-e.angle}
  signs.add(m)
 }
}
/*GRAIN*/
/*COCKPIT*/
function init3D(){
 if(renderer)return
 renderer=new T.WebGLRenderer({canvas:$('scene'),antialias:true,alpha:false,powerPreference:'high-performance'})
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.45))
 renderer.shadowMap.enabled=true
 renderer.shadowMap.autoUpdate=false
 renderer.shadowMap.type=T.PCFShadowMap
 sun.castShadow=true;sun.shadow.mapSize.set(1024,1024)
 Object.assign(sun.shadow.camera,{left:-45,right:45,top:45,bottom:-45,near:1,far:200})
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.0005;sun.shadow.normalBias=.025
 grit=grain()
 boxMaterial.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 buildingPos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbuildingPos=(instanceMatrix*vec4(position,1.)).xyz;')
  s.uniforms.aggregate={value:grit}
  s.fragmentShader='varying vec3 buildingPos; uniform sampler2D aggregate;\n'+s.fragmentShader.replace('#include <color_fragment>',[
   '#include <color_fragment>',
   'vec2 tile=vec2(buildingPos.x+buildingPos.z,buildingPos.y);',
   'vec3 m=texture2D(aggregate,tile*.09).rgb;',
   'float age=.78+m.g*.29+.14*(m.b-.5);',
   'vec2 joints=smoothstep(vec2(.92),vec2(.985),fract(tile*vec2(3.,6.)));',
   'float relief=clamp(1.-length(fwidth(tile))*3.,0.,1.);',
   'diffuseColor.rgb*=age-.21*relief*max(joints.x,joints.y);'
  ].join('\n'))
 }
 roadMaterials();glazing();meadow()
 sky=new T.Mesh(new T.SphereGeometry(480,32,16),new T.ShaderMaterial({side:T.BackSide,uniforms:{noiseMap:{value:grit},wet:{value:0}},
 vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'varying vec3 v;uniform sampler2D noiseMap;uniform float wet;void main(){vec3 d=normalize(v);vec2 p=d.xz/(max(d.y,.001)+.09);float n=texture2D(noiseMap,p*.13).g+.18*texture2D(noiseMap,p*.42).g;vec3 sky=mix(vec3(.84,.9,.93),vec3(.25,.55,.77),smoothstep(-.03,.6,d.y));sky=mix(sky,vec3(.98,.98,.96),smoothstep(.59,.83,n)*.85);gl_FragColor=vec4(mix(sky,vec3(.63,.70,.74)+n*.14,wet),1.);}'
 }))
 scene.add(sky)
 for(let i=0;i<4;i++){
  let map=texture(crown(i));map.colorSpace=T.SRGBColorSpace
  flora.push(new T.MeshLambertMaterial({map,alphaTest:.48,side:T.DoubleSide}))
 }
 for(let i=0;i<8;i++)makeVehicle(i,i%2?-1:1)
}
function vert(x,z,h=0){return [x,height(x,z)+h,z]}
function sheet(){return {xyz:[],colors:[],uv:[],section:[],segments:[]}}
function tri(a,p,q,r,col){
 a.xyz.push(...p,...q,...r)
 if(col){let c=new T.Color(col);for(let i=0;i<3;i++)a.colors.push(c.r,c.g,c.b)}
 else for(let [x,y,z] of [p,q,r])a.uv.push(x*.38,z*.38)
}
function quad(a,p,q,r,s,col){tri(a,p,q,r,col);tri(a,p,r,s,col)}
function mesh(a,mat,cast=false){
 if(!a.xyz.length)return
 let g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(a.xyz,3))
 if(a.colors.length)g.setAttribute('color',new T.Float32BufferAttribute(a.colors,3))
 if(a.uv.length)g.setAttribute('uv',new T.Float32BufferAttribute(a.uv,2))
 if(a.section.length)g.setAttribute('section',new T.Float32BufferAttribute(a.section,3))
 else if(mat===groundMat)g.setAttribute('section',new T.Float32BufferAttribute(new Float32Array(a.xyz.length),3))
 g.computeVertexNormals()
 let m=new T.Mesh(g,mat);m.receiveShadow=true;m.castShadow=cast;m.userData.segments=a.segments;world.add(m)
}
const urban=city.areas.filter(([t])=>t==='urban').map(([,p])=>p)
function inside(x,z,path){
 let hit=false
 for(let i=0,j=path.length-1;i<path.length;j=i++){
  let [u,v]=path[i],[a,b]=path[j]
  if((v>z)!==(b>z)&&x<(a-u)*(z-v)/(b-v)+u)hit=!hit
 }
 return hit
}
function rebuild(x,z){
 if(Math.hypot(x-lastX,z-lastZ)<(reduced?33:52))return
 lastX=x;lastZ=z;storeSigns(x,z);renderer.shadowMap.needsUpdate=true
 for(let m of world.children){if(m.isInstancedMesh)m.dispose();else m.geometry.dispose()}
 world.clear()
 const bank=sheet(),fields=sheet(),road=sheet(),paint=sheet(),walls=sheet()
 const wires=[],glass=[],green=plants.map(()=>[]),boxes=[],trees=flora.map(()=>[]),obj=new T.Object3D()
 function add(list,u,y,v,w,h,d,ang,col){
  obj.position.set(u,y,v);obj.rotation.set(0,ang,0);obj.scale.set(w,h,d);obj.updateMatrix()
  list.push([obj.matrix.clone(),col])
 }
 function batch(g,mat,list,cast){
  if(!list.length)return
  let m=new T.InstancedMesh(g,mat,list.length)
  list.forEach(([matrix,col],i)=>{m.setMatrixAt(i,matrix);if(col)m.setColorAt(i,new T.Color(col))})
  m.castShadow=cast;m.receiveShadow=true;world.add(m)
 }
 let x0=20*Math.floor(x/20),z0=20*Math.floor(z/20)
 let reach=reduced?130:240
 for(let i=x0-reach;i<x0+reach;i+=10)for(let j=z0-reach;j<z0+reach;j+=10)
  quad(fields,groundVertex(i,j),groundVertex(i,j+10),groundVertex(i+10,j+10),groundVertex(i+10,j))
 for(let [kind,poly] of city.areas){
  if(kind==='water'&&poly.some(([a,b])=>Math.hypot(a-x,b-z)<295)){
   for(let f of T.ShapeUtils.triangulateShape(poly.map(p=>new T.Vector2(...p)),[]))
    tri(walls,...f.map(i=>vert(...poly[i],-.18)),0x71a9af)
  }
 }
 let houses=city.houses.filter(([,p])=>Math.hypot(p[0][0]-x,p[0][1]-z)<(reduced?152:265))
 for(let [id,p] of houses){
  let top=height(...p[0])+5+id%4*3,roof=p.map(([u,v])=>[u,top,v])
  for(let f of T.ShapeUtils.triangulateShape(p.map(v=>new T.Vector2(...v)),[]))tri(walls,...f.map(i=>roof[i]),0xb1ae9f)
  for(let i=0;i<p.length;i++){
   let j=(i+1)%p.length,base=vert(...p[i],-1)
   quad(walls,base,vert(...p[j],-1),roof[j],roof[i],[0xc7b5a0,0xdedacb,0xcac9c4][id%3])
   if(Math.hypot(p[i][0]-x,p[i][1]-z)>(reduced?75:140))continue
   let [u,v]=p[i],[a,b]=p[j],len=Math.hypot(a-u,b-v)
   if(len>90)continue
   for(let t=1.6;t<len-1;t+=3.1)for(let y=top-1.8;y>base[1]+2;y-=3.1)
    add(glass,mix(u,a,t/len),y,mix(v,b,t/len),1.83,1.44,.14,-Math.atan2(b-v,a-u),0x42575c)
  }
 }
 const nearby=[...nearEdges(x,z,reduced?125:235)]
 for(let e of nearby){
  let w=e.width,l=e.len
  road.segments.push(e)
  visibleStreet(e,road,paint,bank)
  streetHardware(e,x,z,boxes,add,wires,green)
  for(let sign of [-1,1])for(let d=5;d<l-2;d+=8){
   // Stable lot seeds avoid changing the next building when distant lots leave the view.
   sr=(Math.imul(P[e.a][2],1664525)^Math.imul(e.way,1103515245)^Math.imul(sign*d,2246822519))>>>0
   let [u,v]=point(e,d,sign*(w+4.6)),y=streetLevel(e,d)
   if(Math.hypot(u-x,v-z)>(reduced?118:206))continue
   let town=Math.hypot(u-2900,v-4100)<1080||urban.some(poly=>inside(u,v,poly))
   if(!town&&rand()>.50)continue
   let hit=closest(u,v,nearEdges(u,v,18))
   if(hit&&hit.dist<hit.e.width+3.45||houses.some(([,p])=>inside(u,v,p)))continue
   if(town&&rand()>.23){
    let h=7+3.2*Math.floor(rand()*3),color=[0xc6b7a3,0xdcd4c1,0xe2d9cd,0xa9b2a9,0xc3a697][Math.floor(rand()*5)]
    let box=(t,a,r,width,H,depth,col,list=boxes)=>{
     let [i,j]=point(e,d+t,sign*(w+4.6-r));add(list,i,y+a,j,width,H,depth,-e.angle,col)
    }
    box(0,h/2-.4,0,7.93,h+1,6.7,color)
    box(0,h+.22,0,8,.24,7,0x837b73)
    if(rand()<.48)box(U(-2,2),h+.94,.6,2.35,1.33,2.3,0xa19c92)
    if(Math.hypot(u-x,v-z)>(reduced?66:120))continue
    for(let level=5.05;level<h;level+=3.2){
     for(let t of [-2.28,0,2.28]){
      box(t,level,3.37,1.89,1.81,.11,0x839294,glass);box(t,level,3.46,.065,1.8,.08,0xd4d7cb)
     }
     box(0,level-1,3.7,7.92,.22,.9,0xe0d8c6)
     if(rand()>.48){
      let a=rand()<.5?-2.58:2.57
      box(a,level-.45,3.83,1.04,.71,.49,0xdbd8cf)
      box(a+.12,level-.45,4.093,.6,.56,.06,0x646964)
     }
     if(rand()<.52){
      for(let v of [-.72,-.29])box(0,level+v,4,7.85,.046,.05,0x606567)
      for(let a of [-3.7,-1.18,1.18,3.7])box(a,level-.62,4,.06,.68,.06,0x696f70)
     }
    }
    if(rand()<.25){
     box(0,1.4,3.38,6.7,3.1,.23,0x848787)
     for(let n=1;n<=16;n++)box(0,.08+n*.16,3.51,6.6,.029,.06,0x616561)
    }else box(0,1.4,3.38,6.7,3.1,.23,0x697579,glass)
    if(rand()<.54){
     let t=rand()<.5?-2.67:2.67
     if(sign>0&&Math.abs((d+t)%32-8)<1.2)t=-t
     let [i,j]=point(e,d+t,sign*(w+.38))
     box(t,.37,4.22,.58,.48,.54,0x884d34)
     box(t,.61,4.22,.63,.09,.6,0xb8805d)
     let h=U(1.6,3.8)
     add(trees[Math.floor(rand()*trees.length)],i,y+.55+h*.46,j,h*.69,h,1,-e.angle+.28*sign)
    }
    if(rand()<.39){
     for(let side of [-3.37,3.37])box(side,1.5,4.17,.36,3.1,.4,color)
    }
    for(let k of [-2,0,2])box(k,1.35,3.56,.1,3.1,.1,0xafaca1)
    box(0,2.84,3.65,7.83,.11,2.05,0x4a4a46)
    box(0,2.752,3.74,3.58,.04,.1,0xf5f5eb)
    box(0,3.2,3.73,7.83,U(.5,.91),1.66,[0x914434,0x396953,0x315166,0xc69049][Math.floor(rand()*4)])
    box(0,-.09,3.9,8,.52,1.75,0xb9b5ab)
   }else{
    let h=U(6,14)
    add(trees[Math.floor(rand()*trees.length)],u,y+h*.46,v,h*.94,h,1,-e.angle+sign*.51)
   }
  }
 }
 if(wires.length){
  let g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(wires,3))
  world.add(new T.LineSegments(g,wireMat))
 }
 batch(geoBox,windowMat,glass,false)
 green.forEach((list,i)=>batch(plantPlane,plants[i],list,false))
 mesh(bank,verge)
 mesh(fields,groundMat);mesh(road,asphalt);mesh(paint,chalk);mesh(walls,lamp,true)
 batch(geoBox,boxMaterial,boxes,true)
 trees.forEach((list,i)=>batch(treePlane,flora[i],list,true))
}
function lane(e){
 const {m,lanes,divider}=e.section
 if(lanes===1)return e.one?0:m*.12
 return (m-(m-divider)/lanes)/2
}
// Meet at a shared offset when widths change. Blend to the centre for sharp turns.
function riderPoint(e,d,prev,next){
 let side=lane(e),[x,z]=point(e,d,side)
 function join(other,gap,node){
  if(!other||gap>=12||other.a!==node&&other.b!==node)return
  let dot=e.dx*other.dx+e.dz*other.dz
  let scale=Math.min(side,lane(other))*clamp((dot-.58)/.39,0,1)/2
  let weight=1-gap/Math.min(12,e.len/2)
  if(weight>0){
   x+=weight*(side*e.dz-scale*(e.dz+other.dz))
   z+=weight*(scale*(e.dx+other.dx)-side*e.dx)
  }
 }
 join(prev,d,e.a);join(next,e.len-d,e.b)
 return [x,z]
}
function trafficRoad(e){
 return e.size>=2&&(e.one||e.section.lanes>1)&&(e.section.m-e.section.divider)/e.section.lanes>=2.6
}
function traffic(x,z,dt){
 for(let c of vehicles){
  if(c.node.visible&&Math.hypot(c.node.position.x-x,c.node.position.z-z)<3.4){
   c.edge=null;c.node.visible=false
  }
  if(!c.edge||Math.hypot(c.node.position.x-x,c.node.position.z-z)>190){
   let roads=[...nearEdges(x,z,115)].filter(e=>trafficRoad(e)&&e.len>19)
   c.node.visible=false;if(!roads.length)continue
   let e=c.i===0&&!c.initial&&trafficRoad(current)&&current.len-offset>55?current:roads[Math.floor(rand()*roads.length)]
   if(e===current&&!c.initial){c.s=offset+35;c.edge=e;c.initial=true;continue}
   if(e.rev&&rand()<.5)e=e.rev
   let d=e.len*rand(),[a,b]=point(e,d)
   if(Math.hypot(x-a,z-b)<33)continue
   c.edge=e;c.s=d
  }
  let e=c.edge,step=dt*(c.scooter?6:7.5)
  if(c.s+step>=e.len){
   let opts=options(e).filter(trafficRoad)
   if(!opts.length){c.edge=null;c.node.visible=false;continue}
   c.edge=e=opts.sort((a,b)=>Math.abs(turn(e,a))-Math.abs(turn(e,b)))[0];c.s=0
  }
  let [a,b]=point(e,c.s+step,lane(e))
  let clear=Math.hypot(a-x,b-z)>3.5&&vehicles.every(v=>v===c||!v.node.visible||Math.hypot(a-v.node.position.x,b-v.node.position.z)>6)
  if(!clear){
   c.stalled=(c.stalled||0)+dt
   if(!c.node.visible||c.stalled>4){c.edge=null;c.node.visible=false;c.stalled=0}
   continue
  }
  c.stalled=0
  c.s+=step;c.node.position.set(a,streetLevel(e,c.s)+.033,b)
  let from=Math.max(0,c.s-1.35),to=Math.min(e.len,c.s+1.35)
  c.node.rotation.set(-Math.atan2(streetLevel(e,to)-streetLevel(e,from),to-from),Math.PI/2-e.angle,0,'YXZ')
  c.node.visible=true
 }
}
function renderCity(dt){
 let [x,z]=here(),j=nextPlan(),angle=current.angle
 let future=target?route[0]:options(current).length===1?options(current)[0]:j.choice
 if(future&&current.len-offset<7&&Math.abs(turn(current,future))<2.7)
  angle+=turn(current,future)*.44*(1-(current.len-offset)/7)
 let change=delta(yaw,angle)
 yaw+=change*(1-Math.exp(-dt*8))
 lean=mix(lean,clamp(change*.18,-.083,.083),Math.min(1,dt*7))
 let [u,v]=riderPoint(current,offset,incoming,future),a=Math.cos(yaw),b=Math.sin(yaw),h=streetLevel(current,offset)
 rebuild(u,v);traffic(u,v,dt)
 camera.position.set(u,h+1.39,v)
 let pitch=clamp((height(u+a*5,v+b*5)-height(u-a*5,v-b*5))/10,-.09,.09)-.068
 camera.lookAt(u+a,h+1.39+pitch,v+b);camera.rotateZ(-lean)
 sky.position.copy(camera.position)
 if(Math.hypot(u-shadowX,v-shadowZ)>18){
  sun.position.set(u+45,h+69,v+39);sun.target.position.set(u,h,v)
  renderer.shadowMap.needsUpdate=true;shadowX=u;shadowZ=v
 }
 ambient.intensity=state.rain?1.61:1.34;sun.intensity=state.rain?.31:2.36;sky.material.uniforms.wet.value=+state.rain
 scene.fog.near=reduced?32:65;scene.fog.far=reduced?88:state.rain?130:194
 for(let m of signs.children){
  let t=m.userData.angle
  m.rotation.y=t+((u-m.position.x)*Math.sin(t)+(v-m.position.z)*Math.cos(t)<0?Math.PI:0)
 }
 drawCockpit();reflectionPass(u,v,h,dt);renderer.render(scene,camera)
}
