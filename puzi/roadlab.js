// One material set shared by every Puzi street, from alleys to arterials.
// Coordinates in metres survive direction changes, streaming and resolution changes.
const wetness={value:0},screenSize={value:new T.Vector2()},mirrorCamera=new T.PerspectiveCamera()
const reflected=new T.WebGLRenderTarget(400,240,{minFilter:T.LinearFilter})
const verge=new T.MeshLambertMaterial({side:T.DoubleSide})
const windowMat=new T.MeshLambertMaterial(),wireMat=new T.LineBasicMaterial({color:0x34302c,transparent:true,opacity:.86})
const plants=[],plantPlane=new T.PlaneGeometry()
function repairAtlas(){
 let old=sr;sr=791241
 const c=surface(2048,2048),S=2048/37
 c.fillStyle='#808080';c.fillRect(0,0,2048,2048)
 c.scale(S,S);c.lineJoin='round';c.lineCap='round'
 function split(x,y,angle,l,depth){
  c.beginPath();c.moveTo(x,y)
  let th=angle,twigs=[]
  for(let t=0;t<l;t+=.053){
   th=mix(th,angle,.3)+U(-.67,.67);x+=.053*Math.cos(th);y+=.053*Math.sin(th);c.lineTo(x,y)
   if(depth&&rand()<.032)twigs.push([x,y,th+U(.44,1.2)*(rand()<.5?-1:1),U(.18,1.2),depth-1])
  }
  let width=U(.008,.018)*(1+.45*depth)
  c.lineWidth=width*3.1;c.strokeStyle='#433b3452';c.stroke()
  c.lineWidth=width;c.strokeStyle='#221f1d';c.stroke()
  for(let twig of twigs)split(...twig)
 }
 for(let i=0;i<36;i++){
  let x=U(1,34),y=U(1,35),w=U(.33,2.25),l=U(.8,4.5)
  c.save();c.translate(x,y);c.rotate(U(-.4,.4));c.beginPath()
  let pts=[[0,0],[w,0],[w,l],[0,l]]
  for(let k=0;k<4;k++){
   let [a,b]=pts[k],[u,v]=pts[(k+1)%4]
   for(let j=0;j<25;j++)c.lineTo(mix(a,u,j/25)+U(-.019,.019),mix(b,v,j/25)+U(-.018,.018))
  }
  c.closePath();c.fillStyle=rand()<.77?'#666666':'#909090';c.fill()
  c.lineWidth=U(.018,.052);c.strokeStyle='#484848';c.stroke();c.restore()
 }
 for(let i=0;i<100;i++)split(U(0,37),U(0,37),U(0,6.28),U(.4,4.4),1)
 // An uneven feathered edge prevents a visible repeat seam.
 let f=c.createLinearGradient(0,0,1,0);f.addColorStop(0,'#808080');f.addColorStop(1,'#80808000')
 for(let j=0;j<4;j++){c.fillStyle=f;c.fillRect(0,0,1,37);c.translate(37,0);c.rotate(Math.PI/2)}
 sr=old;return texture(c,true)
}
function roadMaterials(){
 const patches=repairAtlas()
 function surfaceShader(mat,source,finish=''){
  mat.onBeforeCompile=s=>{
   Object.assign(s.uniforms,{stone:{value:grit},repairs:{value:patches},rainLevel:wetness,mirrorMap:{value:reflected.texture},resolution:screenSize})
   s.vertexShader=`varying vec3 terrainPosition;
    varying vec3 crossSection;
    attribute vec3 section;
   `+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    terrainPosition=position;crossSection=section;`)
   s.fragmentShader=`varying vec3 terrainPosition;
    varying vec3 crossSection;
    uniform sampler2D stone,repairs,mirrorMap;
    uniform vec2 resolution;
    uniform float rainLevel;
   `+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 metres=terrainPosition.xz;
    float rangeM=distance(terrainPosition,cameraPosition);
    vec3 gritA=texture2D(stone,metres*.185).rgb;
    vec3 gritB=texture2D(stone,metres*.46).rgb;
    float noiseL=texture2D(stone,metres*.04).g-.5;
    float noiseXL=texture2D(stone,metres*.009).g-.5;
    float pebble=dot(gritA-.5,vec3(.53,.21,.26))+.46*(gritB.r-.5);
   `+source).replace('#include <opaque_fragment>',finish+'\n#include <opaque_fragment>')
  }
  mat.customProgramCacheKey=()=>mat.name
 }
 asphalt.name='puzi-asphalt';chalk.name='puzi-paint';groundMat.name='puzi-land';verge.name='puzi-shoulder'
 surfaceShader(asphalt,`
   float vergeDist=crossSection.y-abs(crossSection.x);
   float laneHalf=min(1.8,crossSection.y*.43);
   float groove=abs(abs(abs(crossSection.x)-laneHalf)-.76);
   float tireMarks=(1.-smoothstep(.02,.34,groove+noiseL*.12))*crossSection.z;
   vec2 irregular=metres+(gritA.gb-.5)*.036;
   float cover=texture2D(repairs,irregular/37.).r-.502;
   float second=texture2D(repairs,mat2(.73,-.68,.68,.73)*irregular/43.).r-.502;
   float repaired=mix(cover,second,smoothstep(-.15,.16,noiseXL));
   float rim=(1.-smoothstep(.01,.39,vergeDist+noiseL*.19))*crossSection.z;
   float value=.132+pebble*.199+noiseL*.082+noiseXL*.065+repaired*.223-.014*tireMarks;
   value+=.016*(gritB.g-.5)+rim*.026;
   diffuseColor.rgb=max(.018,value)*mix(vec3(.958,.977,1.),vec3(1.25,1.13,.99),rim);
   float damp=rainLevel*clamp(.61+noiseL*.97+noiseXL*1.34+.36*tireMarks,.21,1.);
   diffuseColor.rgb*=1.-damp*.55;
 `,`
   vec3 gaze=normalize(cameraPosition-terrainPosition);
   float glancing=pow(1.-abs(gaze.y),4.);
   outgoingLight+=vec3(.011,.014,.018)*glancing;
   if(rainLevel>.001){
    vec2 shift=vec2(noiseL*.027,noiseXL*.018+pebble*.051+noiseL*.027);
    vec2 sampleUV=clamp(gl_FragCoord.xy/resolution+shift,.002,.998);
    vec3 pool=texture2D(mirrorMap,sampleUV).rgb;
    outgoingLight=mix(outgoingLight,pool,clamp((.132+.49*glancing)*damp,0.,.69));
   }
 `)
 surfaceShader(chalk,`
   float erosion=.54*gritA.g+.30*gritB.r+.16*gritA.r+noiseL*.21+noiseXL*.12;
   float edgeWear=smoothstep(.74,1.,abs(crossSection.x));
   float paint=smoothstep(.22,.46,erosion-.23*edgeWear);
   float wearPatch=texture2D(repairs,metres/37.).r;
   paint*=mix(.58,.89,smoothstep(.37,.49,wearPatch));
   diffuseColor.rgb=mix(vec3(.132+pebble*.15),diffuseColor.rgb*(.82+pebble*.33),paint)*(1.-rainLevel*.27);
 `)
 surfaceShader(verge,`
   float shoulder=clamp(crossSection.x,0.,1.);
   float grass=smoothstep(.17,.49,shoulder+noiseL*.19+pebble*.19);
   diffuseColor.rgb=mix(vec3(.233,.201,.161),vec3(.137,.152,.052),grass)*(.91+pebble*.8+noiseL*.6+noiseXL*.4);
 `)
 surfaceShader(groundMat,`
   vec2 fields=mat2(.9397,.342,-.342,.9397)*metres;
   vec2 parcel=fields/vec2(35.,75.);
   float crop=texture2D(stone,(floor(parcel)+.5)/512.).r;
   vec2 bounds=abs(fract(parcel)-.5);
   float ridge=smoothstep(.465,.499,max(bounds.x,bounds.y));
   float furrows=sin(fields.x*10.+noiseL)*.1*(1.-smoothstep(8.,55.,rangeM));
   vec3 field=mix(vec3(.116,.158,.057),vec3(.325,.277,.106),crop);
   diffuseColor.rgb=field*(1.+noiseL*.66+noiseXL*.31+furrows+pebble*.42-ridge*.38);
 `)
}
function reflectionPass(x,z,h,dt){
 wetness.value=clamp(wetness.value+(state.rain?dt*1.12:-dt*.14),0,1)
 if(!wetness.value)return
 renderer.getDrawingBufferSize(screenSize.value)
 const a=(height(x+4,z)-height(x-4,z))/8,b=(height(x,z+4)-height(x,z-4))/8
 const normal=new V(-a,1,-b).normalize(),base=new V(x,h,z)
 mirrorCamera.copy(camera,false)
 mirrorCamera.position.copy(camera.position.clone().sub(base).reflect(normal).add(base))
 mirrorCamera.up.set(0,1,0).applyQuaternion(camera.quaternion).reflect(normal)
 mirrorCamera.lookAt(camera.getWorldDirection(new V()).reflect(normal).add(mirrorCamera.position))
 const hide=world.children.filter(m=>[asphalt,groundMat,chalk,verge].includes(m.material))
 if(cockpit.visible)hide.push(cockpit)
 for(let m of hide)m.visible=false
 renderer.setRenderTarget(reflected)
 renderer.render(scene,mirrorCamera)
 renderer.setRenderTarget(null)
 for(let m of hide)m.visible=true
}

// Window tint, blinds, anodized frames and diffuse shopfront reflections.
function glazing(){
 windowMat.onBeforeCompile=s=>{
  s.uniforms.glassNoise={value:grit}
  const vary='varying vec3 faceWorld,faceUnit; varying float paneKey;\n'
  s.vertexShader=vary+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   faceUnit=position;
   faceWorld=(instanceMatrix*vec4(position,1.)).xyz;
   paneKey=fract(sin(dot(instanceMatrix[3].xz,vec2(.73,3.72)))*437.71);
  `)
  s.fragmentShader='uniform sampler2D glassNoise;\n'+vary+s.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 eyeRay=normalize(faceWorld-cameraPosition);
   vec2 glassUV=vec2(faceUnit.x,faceUnit.y)+.5;
   float slat=smoothstep(.21,.48,fract(glassUV.y*31.));
   float dust=texture2D(glassNoise,glassUV*vec2(1.,.55)).g;
   float trim=min(min(glassUV.x,1.-glassUV.x),min(glassUV.y,1.-glassUV.y));
   float mullion=1.-smoothstep(.012,.026,min(trim,abs(glassUV.x-.5)));
   float glint=texture2D(glassNoise,eyeRay.xz*.08).g;
   vec3 pane=mix(vec3(.028,.039,.042),vec3(.158,.20,.208),smoothstep(-.32,.53,eyeRay.y+.77*(glint-.5)));
   pane+=vec3(.057,.062,.056)*step(.55,paneKey)*(.38+.62*slat);
   float inner=texture2D(glassNoise,vec2(glassUV.x*.65+eyeRay.x*.03,paneKey)).g;
   pane*=.74+inner*.45;
   float topShade=smoothstep(.04,.73,1.-glassUV.y);
   pane*=.4+.6*topShade;
   pane+=vec3(.077,.064,.046)*smoothstep(.64,.82,inner)*step(.21,paneKey);
   pane*=.69+.48*paneKey+.39*(dust-.5);
   outgoingLight=mix(pane,outgoingLight*.48,mullion);
   #include <opaque_fragment>
  `)
 }
}
function meadow(){
 let old=sr;sr=326555
 for(let kind=0;kind<3;kind++){
  let c=surface(512,192)
  for(let i=0;i<2600;i++){
   let x=U(0,512),y=U(174,205),h=U(24,172)*(.62+.15*Math.cos(.026*x)+.22*Math.sin(x*.051+kind))
   let bend=U(-55,52),light=U(14,44)+kind*1.7
   c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+bend*.22,y-h*.67,x+bend,y-h)
   c.quadraticCurveTo(x+bend*.3+U(1,4),y-h*.67,x+U(3,7),y)
   c.fillStyle='hsl('+U(45,92)+','+U(18,43)+'%,'+light+'%)';c.fill()
  }
  let t=texture(c);t.colorSpace=T.SRGBColorSpace
  plants.push(new T.MeshLambertMaterial({map:t,alphaTest:.42,side:T.DoubleSide}))
 }
 sr=old
}
// Sample one profile on the source way. Reverse travel shares exactly the same surface.
for(let e of links){
 e.profile=[]
 for(let d=0;d<e.len;d+=4)e.profile.push(height(...point(e,d)))
 e.profile.push(height(...P[e.b].slice(0,2)))
}
function streetLevel(edge,d){
 let e=edge.profile?edge:edge.rev
 d=clamp(edge===e?d:e.len-d,0,e.len)
 let i=Math.min(e.profile.length-2,Math.floor(d/4))
 return mix(e.profile[i],e.profile[i+1],(d-4*i)/Math.min(4,e.len-4*i))
}
// Ground is drawn on a coarser triangulation than the pavement. Bound the
// four corners of every intersecting terrain cell below both ends of a slab.
// This modifies only the background mesh, never the DEM or the road.
const cutGrid=new Map()
const cutKey=(x,z)=>x*10000+z
for(let e of links){
 let w=e.width
 for(let i=0;i<e.profile.length-1;i++){
  let [x,z]=point(e,i*4), [u,v]=point(e,Math.min(e.len,i*4+4))
  let floor=Math.min(e.profile[i],e.profile[i+1])-.105
  let i0=Math.floor((Math.min(x,u)-w)/10),i1=Math.ceil((Math.max(x,u)+w)/10)
  let j0=Math.floor((Math.min(z,v)-w)/10),j1=Math.ceil((Math.max(z,v)+w)/10)
  for(let a=i0;a<=i1;a++)for(let b=j0;b<=j1;b++){
   let id=cutKey(a,b)
   if((cutGrid.get(id)??Infinity)>floor)cutGrid.set(id,floor)
  }
 }
}
function groundVertex(x,z){
 return [x,Math.min(height(x,z)-.45,cutGrid.get(cutKey(x/10,z/10))??Infinity),z]
}
function visibleStreet(e,road,paint,bank){
 const w=e.width,l=e.len
 function strip(a,b,left,right,h,col,mat=col?paint:road){
  function vertex(d,t){
   let [x,z]=point(e,d,t)
   return [x,streetLevel(e,d)+(typeof h==='function'?h(t):h),z]
  }
  quad(mat,vertex(a,left),vertex(a,right),vertex(b,right),vertex(b,left),col)
  let shape=(t,d)=>mat===road?[t,w,clamp(Math.min(d,l-d)*.38,0,1)]:[mat===bank?Math.abs(t)-w:t===left?-1:1,0,0]
  let u=shape(left,a),v=shape(right,a),q=shape(right,b),r=shape(left,b)
  mat.section.push(...u,...v,...q,...u,...q,...r)
 }
 const {lanes,divider}=e.section,mid=divider/2
 const start=out[e.a].length>2?5:0,end=l-(out[e.b].length>2?5:0)
 for(let d=0;d<l;d+=4){
  let t=Math.min(l,d+4)
  strip(d,t,-w,w,0)
  for(let k of [-1,1]){
   strip(d,t,k*w,k*(w+.46),u=>-Math.max(0,Math.abs(u)-w)*.12,0,bank)
   strip(d,t,k*(w+.46),k*(w+1.8),u=>-.055-Math.max(0,Math.abs(u)-w-.46)*1.16,0,bank)
  }
  if(lanes===1)continue
  let a=Math.max(d,start),b=Math.min(t,end)
  if(a>=b)continue
  if(!e.one){
   // A flush representation of the divider, open through intersections.
   if(mid)strip(a,b,-mid,mid,.018,0x777d64)
   if(e.size>=3||mid)for(let k of [-1,1])strip(a,b,k*(mid+.039),k*(mid+.146),.024,0xf2bf47)
   else strip(a,b,-.063,.063,.024,0xf1c34b)
  }
  if(d%12===0){
   let dash=t=>strip(a,b,t-.057,t+.057,.024,0xe5e3da)
   if(e.one){for(let j=1;j<lanes;j++)dash(-w+2*w*j/lanes)}
   else for(let j=1;j<lanes/2;j++)for(let k of [-1,1])dash(k*(mid+(w-mid)*2*j/lanes))
  }
  for(let k of [-1,1])strip(a,b,k*(w-.36),k*(w-.23),.026,0xe7e5dc)
 }
 // Matching endpoint caps keep the same asphalt beneath unmarked junctions.
 for(let d of [0,l]){
  let [a,b]=point(e,d)
  for(let k=0;k<12;k++){
   let q=t=>[a+w*Math.cos(t*Math.PI/6),streetLevel(e,d)-.008,b+w*Math.sin(t*Math.PI/6)]
   tri(road,[a,streetLevel(e,d)-.008,b],q(k),q(k+1))
   road.section.push(0,w,0,0,w,0,0,w,0)
  }
 }
 if(l>22&&out[e.b].length>2&&e.size>=2&&lanes>1){
  for(let a=-w+.6;a<w-.8;a+=.92)if(!mid||a+.46< -mid||a>mid)strip(l-9,l-6.3,a,a+.46,.036,0xe0ded7)
  strip(l-10.9,l-10.62,e.one?-w+.45:mid+.21,w-.4,.032,0xebe7dc)
 }
}
function lineSpan(lines,a,b,sag){
 let at=t=>[mix(a[0],b[0],t),mix(a[1],b[1],t)-sag*4*t*(1-t),mix(a[2],b[2],t)]
 for(let i=0;i<8;i++)lines.push(...at(i/8),...at((i+1)/8))
}
function streetHardware(e,x,z,boxes,add,wires,green){
 let w=e.width,prev=null
 const extent=reduced?126:220
 for(let d=8;d<e.len-3;d+=32){
  let [a,b]=point(e,d,w+.55)
  if(Math.hypot(a-x,b-z)>extent+38)continue
  let y=streetLevel(e,d)
  const post=(r,h,t,width,H,depth,col)=>{
   let [u,v]=point(e,d+t,w+.55+r);add(boxes,u,y+h,v,width,H,depth,-e.angle,col)
  }
  if(e.size===1)break
  let clear=closest(a,b,nearEdges(a,b,12))
  if(clear.e!==e && clear.dist<clear.e.width+.24)continue
  post(0,4.05,0,.185,9.5,.19,0x918f89)
  post(0,8.15,0,.112,.105,2.28,0x565551)
  for(let k=0;k<7;k++)post(0,.13+k*.169,0,.205,.166,.209,k%2?0x2b2a26:0xdca848)
  post(-.74,6.71,0,.074,.075,1.48,0x697170)
  post(-1.54,6.65,0,.32,.13,.81,0x535a5e);post(-1.54,6.55,0,.29,.066,.74,0xe4e1cd)
  let next=[]
  for(let j of [-.89,0,.89]){
   post(j,8.32,0,.091,.32,.108,0x484239)
   let [ox,oz]=point(e,d,w+.55+j),wire=[ox,y+8.45,oz]
   if(prev)lineSpan(wires,prev[next.length],wire,.48+Math.abs(j)*.19)
   next.push(wire)
  }
  prev=next
 }
 for(let k of [-1,1])for(let d=2.3;d<e.len-1;d+=3.35){
  let [u,v]=point(e,d,k*(w+.74))
  if(Math.hypot(u-x,v-z)>(reduced?80:152))continue
  let urbanLot=Math.hypot(u-2900,v-4100)<1080||urban.some(poly=>inside(u,v,poly))
  if(urbanLot)continue
  let f=Math.abs(Math.sin(u*43+v*37))
  add(green[Math.floor(f*2.999)],u,streetLevel(e,d)+.08,v,4.32,.48+f*.71,1,-e.angle+.09*k)
 }
}
