// RoadLab visual layer for the full southbound route. World coordinates and driving physics come from game.js.
const A=0,B=L,study=new T.Group(),mobileGPU=matchMedia('(pointer:coarse)').matches
const fromRoad=-48,toRoad=L+74
const atStop=s=>stops.some(([z])=>Math.abs(z-s)<21)
scene.add(study)
const landscape=terrainOnly.map(m=>m.clone());for(let m of [...landscape,...houseOnly.map(m=>m.clone()),...stopMeshes.map(m=>m.clone())])study.add(m)
let active=true
function beginFull(run){
 slot=fullSlot;state=run;resetMotion()
 notice='';until=0;document.body.classList.remove('clean');$('clean').textContent='收合'
 resume();resizeGame()
}
function fullRoute(){
 const saved=load(fullSlot)
 if(!saved&&slot===studySlot){beginFull(fresh());return}
 show('台 4 線 · 全程 5.77 km',`<p>瑞安路二段 → 康莊路 → 環湖路口</p>
 <p>全程沿用目前的畫風與視角。試騎和全程的存檔分開保存。從起點重跑後，下次存檔或停靠會更新全程進度。</p>
 <div class="row wrap">${saved?'<button class="green" id="continueFull">讀取全程存檔 · '+km(saved.s)+'</button>':''}
 <button id="newFull">從瑞安路出發</button><button id="stay">取消</button></div>`)
 if(saved)action('continueFull',()=>beginFull(saved))
 action('newFull',()=>beginFull(fresh()));action('stay',resume)
}
action('full',fullRoute)
function startStudy(){
 slot=studySlot
 state=fresh();state.s=3028;state.min=8*60;resetMotion()
 notice='';until=0;refresh()
}
function flip(){active=!active;render()}
function hideDisplay(){
 document.body.classList.toggle('clean');$('clean').textContent=document.body.classList.contains('clean')?'儀表':'收合'
 resizeGame()
}
action('before',()=>{active=false;render()})
action('after',()=>{active=true;render()})
action('again',()=>{
 if(slot===studySlot){startStudy();render();return}
 show('返回擬真試騎？','<p>將離開全程，未儲存的進度會遺失。</p><button id="stay">取消</button> <button id="jump">回試段</button>')
 action('stay',resume);action('jump',()=>{startStudy();resume();render()})
})
for(let id of ['clean','hidetoggle'])action(id,hideDisplay)
function driveButton(){
 if(state.done){menu();return}
 if(cruise||speed>.1){speed=0;cruise=false;autoStop=null;keys.w=false;lean=0}
 else cruise=true
 render()
}
action('rolling',driveButton);action('hold',menu);action('shower',weather)
let sr=73733
function rand(){sr=(Math.imul(sr,1664525)+1013904223)>>>0;return sr/4294967296}
const U=(a,b)=>a+rand()*(b-a)
function surface(w,h){
 const c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d',{willReadFrequently:true})
}
function texture(c,wrap=false){
 const t=new T.CanvasTexture(c.canvas)
 if(wrap)t.wrapS=t.wrapT=T.RepeatWrapping
 t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy())
 return t
}
// Tileable multiscale aggregate, independent channels for aggregate, cloud and edge wear.
function grain(){
 const w=512,c=surface(w,w),im=c.createImageData(w,w)
 let sum=new Float32Array(w*w)
 for(let n of [4,8,16,32,64,128,256]){
  let grid=Float32Array.from({length:n*n},()=>rand()-.5)
  const g=(x,y)=>grid[(y%n)*n+x%n]
  for(let i=0;i<sum.length;i++){
   let u=i%w*n/w,v=Math.floor(i/w)*n/w,x=u|0,y=v|0
   sum[i]+=mix(mix(g(x,y),g(x+1,y),u-x),mix(g(x,y+1),g(x+1,y+1),u-x),v-y)*Math.pow(n/4,-.36)
  }
 }
 for(let i=0;i<w*w;i++){
  let j=i*4
  im.data[j]=255*rand();im.data[j+1]=128+sum[i]*157;im.data[j+2]=255*rand();im.data[j+3]=255
 }
 c.putImageData(im,0,0);return texture(c,true)
}
const grit=grain()
// Project individually drawn repair seams into continuous chainage space.
// Each 96 m section has its own map. Border overlap prevents cut seams.
const flaws=[]
function crack(x,y,a,len,depth,width){
 let pts=[[x,y]],th=a
 for(let t=0;t<len;t+=.08){
  th=mix(th,a,.25)+U(-.56,.56);x+=Math.cos(th)*.08;y+=Math.sin(th)*.08
  pts.push([x,y])
  if(depth&&rand()<.05)crack(x,y,th+(rand()<.5?-1:1)*U(.42,1.05),U(.27,1.42),depth-1,width*.52)
 }
 flaws.push({pts,width,y})
}
for(let s=fromRoad;s<toRoad;s+=U(3,15)){
 let x=U(-3.2,3.2)
 crack(x,s,rand()<.8?1.56:U(-.5,.5),U(.4,6),2,U(.008,.033))
 if(rand()<.42){
  let a=U(-3.22,2.32),b=Math.min(3.38,a+U(.6,3.1)),e=s+U(.45,5)
  flaws.push({y:s,box:[[a,s],[b,s+U(-.1,.35)],[b+U(-.15,.18),e],[a+.05,e+.07]]})
 }
}
function repairs(from){
 let c=mobileGPU?surface(512,2048):surface(768,4096)
 c.fillStyle='#808080';c.fillRect(0,0,c.canvas.width,c.canvas.height)
 c.scale(c.canvas.width/8,c.canvas.height/100);c.translate(4,-from+2)
 for(let f of flaws){
  if(f.y<from-10||f.y>from+108)continue
  c.beginPath();for(let [x,y] of (f.box||f.pts))c.lineTo(x,y)
  if(f.box){c.closePath();c.fillStyle='rgb(100,100,100)';c.fill();c.strokeStyle='#444';c.lineWidth=.032;c.stroke()}
  else{
   c.strokeStyle='#59595955';c.lineWidth=f.width*3;c.stroke()
   c.strokeStyle='#1c1c1c';c.lineWidth=f.width;c.stroke()
  }
 }
 return texture(c)
}
const reflection=new T.WebGLRenderTarget(384,216,{minFilter:T.LinearFilter,depthBuffer:true})
reflection.texture.colorSpace=T.SRGBColorSpace
const mirrored=new T.PerspectiveCamera()
const shade={reflectMap:{value:reflection.texture},screenSize:{value:new T.Vector2()},day:{value:1},storm:{value:0},water:{value:0},grain:{value:grit}}
const vs=`varying vec2 q;varying vec3 wp;
void main(){q=uv;wp=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`
const roadFS=`
varying vec2 q;varying vec3 wp;
uniform sampler2D grain,damage,canopy,reflectMap;uniform vec2 screenSize;
uniform float day,water,storm,origin;
float band(float d,float width,float blur){return 1.-smoothstep(width-blur,width+blur,d);}
void main(){
 vec3 eye=cameraPosition-wp;
 float range=length(eye);
 float x=q.x,s=q.y; bool inbound=x< -3.8; if(inbound)x=-7.6-x; float ax=abs(x);
 vec2 st=vec2(x,s);
 vec3 speck=texture2D(grain,st*.157).rgb;
 vec3 grit=texture2D(grain,st*.517).rgb;
 float n=texture2D(grain,st*vec2(.65,.21)).g;
 float grainy=(speck.r-.5)*.20+(grit.b-.5)*.31+(grit.g-.5)*.070;
 float wav=texture2D(grain,st*vec2(.057,.011)).g;
 float coarse=texture2D(grain,st*vec2(.026,.022)).g;
 float edge=speck.g-.5;
 float wheel=abs(abs(ax-1.67)-.82)+.16*(wav-.5);
 float tracks=1.-smoothstep(.0,.48,wheel);
 vec2 hit=vec2(.5+(x+.027*edge+.009*(grit.r-.5))/8.,1.-(s-origin+2.+edge*.06)/100.);
 float seal=inbound?0.:texture2D(damage,hit).r-.502;
 float lane=step(.0,x);
 float offset=.015*(grit.g-.5)+edge*.013;
 float dark=1.-smoothstep(.0,.026,abs(x+.25+offset+.03*wav));
 float val=.406+.071*(coarse-.5)+.073*(wav-.5)+.045*(n-.5)+grainy+seal*.84-.049*tracks-.018*lane-.067*dark;
 vec3 color=vec3(.985,.99,1.)*val;
 float shoulder=smoothstep(3.40,3.92,ax+edge*.12);
 color=mix(color,vec3(.54,.52,.475)+grainy*1.35+edge*.12+seal*.3,shoulder);
 float seam=smoothstep(3.93,3.98,ax+edge*.15);
 color=mix(color,vec3(.43,.412,.37)+grainy+.099*edge,seam);
 color-=.18*band(abs(ax-3.93+edge*.025),.016,.01);
 float ww=max(.003,fwidth(x)*.6);
 float wear=clamp(.83+(.8*speck.r+.55*grit.r+.46*n-.91)*.64-max(0.,.4-n)*1.38+seal*.63,0.,1.);
 float dash=band(abs(mod(s,9.)-1.5),1.495,max(.008,fwidth(s)*.55));
 float white=max(band(abs(x-3.34+offset),.075,ww),band(abs(x+offset),.067,ww)*dash);
 float yellow=band(abs(x+3.28+offset),.064,ww);
 color=mix(color,vec3(.91,.89,.825)+grainy*.66,white*wear);
 color=mix(color,vec3(.965,.67,.20)+grainy*.54,yellow*wear);
 float shadow=texture2D(canopy,vec2((q.x+13.)/20.,1.-(s-origin+2.)/100.)).r;
 shadow*=.62+.38*smoothstep(0.,.35,abs(q.x+3.48));
 shadow*=.59+.41*smoothstep(0.,.62,abs(q.x-3.91));
 float sun=shadow*(1.-storm*.95);
 float rim=pow(1.-max(0.,normalize(eye).y),3.);
 float pool=smoothstep(.35,.78,n*.32+coarse*.45+wav*.23);
 color*=mix(vec3(.58,.655,.74),vec3(1.09,1.046,.96),sun);
 color+=vec3(.105,.113,.127)*rim*sun;
 color*=1.-water*(.35+.18*pool);
 if(water>.015){
  vec2 refUV=gl_FragCoord.xy/screenSize;
  refUV.x=1.-refUV.x;
  refUV+=vec2(edge,grit.g-.5)*vec2(.018,.046)+vec2(grit.r-.5,speck.r-.5)*.032;
  vec3 refCol=pow(max(texture2D(reflectMap,refUV).rgb,vec3(.001)),vec3(.4545));
  color=mix(color,refCol,clamp(water*rim*(.16+.49*pool+.15*tracks+.16*speck.r),.0,.69));
  color+=vec3(.17,.2,.24)*water*rim*(.3+.51*pool);
 }
 color*=mix(vec3(.23,.29,.38),vec3(1.),day);
 color=mix(color,mix(vec3(.14,.19,.27),vec3(.78,.825,.85),day),smoothstep(4.,mix(445.,155.,storm),range));
 gl_FragColor=vec4(color,1.);
}`
// Self-drawn tree crowns. Branch hierarchy supplies both roadside cutouts and projected shade.
function crown(kind){
 const c=surface(768,900),bush=kind>=6
 const tips=[]
 function branch(x,y,a,len,r,k){
  let dx=len*Math.cos(a),dy=len*Math.sin(a),ex=x+dx,ey=y+dy
  let mx=x+dx*.56+U(-.14,.14)*len,my=y+dy*.56
  c.beginPath();c.moveTo(x,y);c.bezierCurveTo(mx,my-r*.45,ex-dx*.18+Math.sin(ex)*r,ey-dy*.28,ex,ey)
  c.strokeStyle='#39332a';c.lineCap='round';c.lineWidth=r;c.stroke()
  if(k>2){c.strokeStyle='#6b624f';c.lineWidth=r*.27;c.stroke()}
  if(!k){tips.push([ex,ey]);return}
  for(let i=-1;i<2;i++){
   let th=mix(a,-1.57,.20)+i*U(.32,.98)+U(-.2,.2)
   if(ex>570)th-=.5;if(ex<195)th+=.5
   if(ey<180)th+=i===-1?-1:1
   branch(ex,ey,th,len*U(.53,.82),r*U(.45,.7),k-1)
  }
 }
 let sh=U(.8,1),h=bush?90:U(240,310)
 branch(380,914,-1.57,h,bush?6:U(17,27),1)
 for(let j=-2;j<=2;j++)branch(380,915-h+U(4,87),-1.57+j*U(.24,.52)+U(-.21,.21),(bush?152:169)*U(.75,1.24),U(7,14),4)
 tips.sort((a,b)=>b[1]-a[1])
 let hue=U(72,107)
 for(let [x,y] of tips){
  if(x<37||y<45||x>730)continue
  let l=U(.5,1.15)*sh,r=U(22,57)
  for(let j=0;j<8;j++){
   let a=U(0,6.28),b=r*Math.sqrt(rand()),cx=x+Math.cos(a)*b,cy=y+Math.sin(a)*b
   let light=clamp((.64+U(-.12,.15)+(x/768-.5)*.22+(y/900-.5)*-.58+(y-cy)*.006)*l,.15,1)
   let v=8+light*32
   c.fillStyle='hsl('+(hue+16-light*32)+','+(22+light*17)+'%,'+v+'%)'
   c.beginPath()
   for(let k=0;k<11;k++){
    let a=U(0,6.28),d=U(1,17),ox=cx+Math.sin(a)*d,oy=cy+Math.cos(a)*d
    c.moveTo(ox,oy);c.ellipse(ox,oy,U(2.4,7),U(1.6,4),U(0,3.1),0,6.29)
   }
   c.fill()
   c.fillStyle='hsla(68,40%,'+(v*1.55)+'%,.6)'
   for(let k=0;k<6;k++)c.fillRect(cx+U(-12,12),cy-U(4,14),U(2,6),U(1,3))
  }
 }
 return c
}
const trees=Array.from({length:9},(_,i)=>crown(i))
function grass(){
 let c=surface(640,240)
 for(let i=0;i<4700;i++){
  let x=U(0,640),y=245,h=U(20,190)*(.7+.24*Math.sin(x/55)),off=U(-h*.58,h*.58)
  c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+off*.5,y-h*.95,x+off,y-h);c.lineTo(x+U(.6,3.2),y)
  c.fillStyle='hsl('+U(49,98)+',32%,'+U(15,46)+'%)';c.fill()
 }
 return c
}
const flora=[...trees,grass()].map(c=>{
 const t=texture(c);t.colorSpace=T.SRGBColorSpace
 return new T.MeshLambertMaterial({map:t,side:T.DoubleSide,alphaTest:.39})
})
const clumps=[]
let leaves=flora.map(()=>[]),casts=[]
const unit=new T.PlaneGeometry()
function plant(s,x,h,w,i,brightness=1){
 let ang=U(.23,1.05)
 if(i===9){ang=U(1.14,1.38);w*=.84;h*=.67}
 if(i>=6&&i<9)ang=U(.66,1.16)
 let gap=(x>0?4.65:11.45)+(i<6?1.05:w*.51*Math.cos(ang))
 x=Math.sign(x)*Math.max(gap,Math.abs(x))
 let p=pos(s,x),v=direction(s)
 p.y+=(Math.abs(x)>17?Math.min(.5,(ground(p.x,p.z)-p.y)*.53):0)+h*.45-.21
 temp.position.copy(p);temp.scale.set(w,h,1)
 temp.rotation.set(0,Math.atan2(v.x,v.z)-Math.sign(x)*ang,0);temp.updateMatrix()
 leaves[i].push([temp.matrix.clone(),brightness])
 if(i<6&&x>0&&x<17)casts.push({s,x,h,w,i})
}
function leafBatch(){
 leaves.forEach((arr,i)=>{
  if(!arr.length)return
  let mesh=new T.InstancedMesh(unit,flora[i],arr.length)
  arr.forEach(([m,v],k)=>{mesh.setMatrixAt(k,m);mesh.setColorAt(k,new T.Color(v,v,v))})
  mesh.computeBoundingSphere();clumps.push(mesh);study.add(mesh)
 })
 leaves=flora.map(()=>[])
}
for(let s=fromRoad;s<toRoad;s+=2){
 for(let k of [-1,1]){
  if(k>0&&atStop(s))continue
  let e=k>0?5:12
  if(rand()<.27){
   let h=U(8,19)
   plant(s,k*(e+U(1,5)),h,h*U(.75,1.24),Math.floor(rand()*6),U(.74,1.32))
  }
  if(rand()<.52){
   let h=U(11,26)
   plant(s,k*(e+U(10,55)),h,h*U(.8,1.33),Math.floor(rand()*6),U(.43,.9))
  }
  if(rand()<.96)plant(s,k*(e+U(.6,3)),U(2.1,6.8),U(4,10),6+Math.floor(rand()*3),U(.64,1.1))
  plant(s,k*(e+U(4,6)),U(4,9.5),U(6,11),6+Math.floor(rand()*3),U(.32,.85))
  plant(s,k*(e+U(-.28,.4)),U(.58,1.61),U(3.6,7.8),9)
 }
 if(s%80===0)leafBatch()
}
leafBatch()
const poles=[]
for(let s=fromRoad+15;s<toRoad;s+=U(32,51))if(!atStop(s))poles.push(s)
function shadows(from){
 let c=surface(512,2048)
 c.fillStyle='white';c.fillRect(0,0,512,2048)
 c.scale(512/20,2048/100);c.translate(13,-from+2)
 for(let {s,x,h,w,i} of casts){
  if(s<from-8||s>from+145)continue
  c.save()
  c.translate(x,s)
  // Morning light on the test segment is a fixed art direction.
  c.transform(.10,-.85,1.02,.48,0,0)
  c.drawImage(trees[i].canvas,-w*.50,-h,w,h)
  c.restore()
 }
 for(let z of poles){
  if(z<from-6||z>from+112)continue
  c.strokeStyle='#575757';c.beginPath();c.moveTo(5.25,z);c.lineTo(-5.7,z-5.2);c.lineWidth=.18;c.stroke()
 }
 let blur=surface(512,2048);blur.filter='blur(1.05px)';blur.drawImage(c.canvas,0,0)
 c.canvas.width=c.canvas.height=1;return texture(blur)
}
function ribbon(a,b,l,r,y,material,step=2){
 const geom=new T.BufferGeometry(),pts=[],uv=[],idx=[]
 let seq=[a,...dist.filter(v=>v>a&&v<b),b]
 for(let s=a+step;s<b;s+=step)seq.push(s)
 seq.sort((a,b)=>a-b)
 for(let i=0;i<seq.length;i++){
  let s=seq[i],j=i*2
  for(let x of [l,r]){
   let p=pos(s,x,typeof y==='function'?y(x,s):y)
   pts.push(...p.toArray());uv.push(x,s)
  }
  if(i)idx.push(j-2,j-1,j,j,j-1,j+1)
 }
 geom.setAttribute('position',new T.Float32BufferAttribute(pts,3))
 geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geom.setIndex(idx);geom.computeVertexNormals()
 let mesh=new T.Mesh(geom,material);study.add(mesh);return mesh
}
const surfaces=[]
for(let a=fromRoad;a<toRoad;a+=96){
 let uniforms={...shade,origin:{value:a},damage:{value:null},canopy:{value:null}}
 let m=new T.ShaderMaterial({uniforms,side:T.DoubleSide,vertexShader:vs,fragmentShader:roadFS})
 let mesh=ribbon(a,a+96,-11.25,4.58,0,m,1.5)
 surfaces.push({a,mesh,uniforms})
}
function selectRoad(s){
 for(let {a,mesh,uniforms:u} of surfaces){
  let show=a<s+234&&a+96>s-20
  mesh.visible=show
  if(show&&!u.damage.value){
   u.damage.value=repairs(a);u.canopy.value=shadows(a)
  }
  if(!show&&u.damage.value){
   for(let t of [u.damage,u.canopy]){t.value.dispose();t.value.image.width=t.value.image.height=1;t.value=null}
  }
 }
}
function steel(level){
 return new T.ShaderMaterial({side:T.DoubleSide,uniforms:{...shade,value:{value:level}},
 vertexShader:vs,fragmentShader:`
 varying vec2 q; varying vec3 wp; uniform sampler2D grain;uniform float day,value,storm;
 void main(){
 vec3 f=texture2D(grain,q.yx*vec2(.46,2.)).rgb;
 float t=texture2D(grain,q.yx*.07).g;
 float a=value+f.r*.11+t*.12+f.g*.08;
 a*=.82+.18*smoothstep(.04,.55,abs(mod(q.y+1.5,3.)-1.5));
 float y=mix(.45,1.,day);
 vec3 col=vec3(.94,.953,.96)*a*y*(.65+.32*t+.1*storm);
 col*=.79+.17*t+.064*sin(q.y*.8);
 gl_FragColor=vec4(mix(col,vec3(.71,.774,.80)*y,smoothstep(16.,mix(340.,135.,storm),distance(cameraPosition,wp))),1.);
 }`})
}
const metal=steel(.64),steelDark=steel(.22)
const dirt=new T.ShaderMaterial({side:T.DoubleSide,uniforms:shade,vertexShader:vs,fragmentShader:`
 varying vec2 q;varying vec3 wp;uniform sampler2D grain;uniform float day;
 void main(){vec3 f=texture2D(grain,q*.32).rgb;
 vec3 col=mix(vec3(.132,.152,.085),vec3(.315,.326,.19),f.g)+(f.b-.5)*.29;
 gl_FragColor=vec4(col*(.35+day*.65),1.);}`})
for(let [l,r] of [[-22,-11.25],[4.58,19]])ribbon(fromRoad,toRoad,l,r,(x,s)=>-.02-Math.abs(x-(x>0?4.58:-11.25))*.04,dirt)
const trim=new T.MeshLambertMaterial({color:0x807e74,side:T.DoubleSide})
ribbon(fromRoad,toRoad,-4.05,-3.54,.17,trim)
ribbon(fromRoad,toRoad,-3.56,-3.51,x=>x< -3.54?.17:0,metal)
function rail(a,b,x){
 // Rolled steel W section and a folded top lip.
 let shape=[[0,.40],[.06,.46],[0,.52],[.06,.60],[0,.67],[.077,.73]]
 for(let j=1;j<shape.length;j++){
  let [r,h]=shape[j-1],[t,k]=shape[j]
  ribbon(a,b,x+r,x+t,v=>v===x+r?h:k,j%2?metal:steelDark)
 }
}
for(let i=1;i<stops.length;i++)rail(stops[i-1][0]+20,stops[i][0]-20,4.15)
function install(g,p,w,h,d,c,angle=0){item(g,p,w,h,d,c,angle)}
function solid(){
 for(let [g,arr] of batches){
  let m=new T.InstancedMesh(g,new T.MeshLambertMaterial(),arr.length)
  arr.forEach(([p,c],i)=>{m.setMatrixAt(i,p);m.setColorAt(i,c)})
  study.add(m)
 }
 batches.clear()
}
for(let s=fromRoad;s<toRoad;s+=3){
 if(s%288===0)solid()
 let d=direction(s),ang=Math.atan2(d.x,d.z)
 if(!atStop(s)){
 for(let ht of [.457,.605])install(geoBox,pos(s,4.128,ht),.029,.024,.032,0x404044,ang)
 install(geoBox,pos(s,4.28,.27),.113,1.01,.14,0x74776c,ang)
 if(s%15===0){
  install(geoBox,pos(s,4.22,.77),.105,.24,.029,0xd0ccc1,ang)
  install(geoBox,pos(s,4.22,.826).addScaledVector(d,-.023),.076,.079,.014,0xff8f12,ang)
 }
 }
 if(s%9===0)install(geoBox,pos(s,-3.29,.021),.094,.04,.14,0xd59e42,ang)
 if(s%12===0){
   install(geoBox,pos(s,-3.76,.22),.32,.18,.16,0x676862,ang)
   install(cyl,pos(s,-3.76,.60),.061,.7,.061,0x444444)
   install(geoBox,pos(s,-3.76,.83),.11,.15,.045,0xeac565,ang)
 }
}
const poleMesh=new T.CylinderGeometry(.102,.175,12,10)
const bandMesh=new T.CylinderGeometry(.17,.172,.17,10)
const bandVertices=bandMesh.attributes.position
for(let i=0;i<bandVertices.count;i++)bandVertices.setY(i,bandVertices.getY(i)+.68*bandVertices.getX(i))
const spans=[]
let wireMat=new T.LineBasicMaterial({color:0x37352f,transparent:true,opacity:.68})
for(let [i,s] of poles.entries()){
 let d=direction(s),ang=Math.atan2(d.x,d.z)
 if(i%7===0)solid()
 install(poleMesh,pos(s,5.32,5),1,1,1,0x968e7e)
 for(let h of [7.65,9.13,10.48])install(geoBox,pos(s,5.32,h),2.15,.11,.115,0x545550,ang)
 for(let h of [.52,.88,1.24,1.60]){
  install(bandMesh,pos(s,5.32,h),1,1,1,0xd0b239)
 }
 for(let [v,h] of [[0,7.7],[.5,7.68],[0,9.45],[-.88,10.78],[.9,10.78],[0,10.78]]){
  install(cyl,pos(s,5.32+v,h-.12),.115,.31,.115,0x333431)
  if(i){
   let p=pos(s,5.32+v,h),q=pos(poles[i-1],5.32+v,h)
   let line=Array.from({length:13},(_,j)=>p.clone().lerp(q,j/12).add(new V(0,-.66*Math.sin(j*Math.PI/12),0)))
   for(let j=1;j<line.length;j++)spans.push(line[j-1],line[j])
  }
 }
}
solid()
study.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(spans),wireMat))
const dome=new T.Mesh(new T.SphereGeometry(1400,32,16),new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,uniforms:shade,vertexShader:'varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec3 ray;uniform sampler2D grain;uniform float day,storm;
 void main(){
 vec3 d=normalize(ray);float e=max(d.y,.003);
 vec2 t=d.xz/(e+.04);
 vec3 c=mix(vec3(.94,.947,.91),vec3(.31,.567,.775),1.-exp(-e*3.2));
 float r=texture2D(grain,t*.055).g+.21*texture2D(grain,t*.28).g;
 c=mix(c,vec3(.957,.958,.926),smoothstep(.57,.91,r)*.83);
 float v=max(0.,dot(d,normalize(vec3(-.9,.72,.6))));
 c+=vec3(.28,.23,.15)*pow(v,9.);
 c=mix(c,vec3(.66,.708,.75)+.13*r,storm*.90);
 gl_FragColor=vec4(mix(vec3(.067,.096,.14),c,day),1.);}`
}))
study.add(dome)
function reflectRoad(s){
 // Approximate wet reflection on the tangent plane beneath the rider.
 renderer.getDrawingBufferSize(shade.screenSize.value)
 let normal=direction(s).multiplyScalar(-(road(s+4).y-road(s-4).y)/8)
 normal.y=1;normal.normalize()
 const surface=road(s),eye=camera.position.clone().sub(surface).reflect(normal).add(surface)
 mirrored.copy(camera,false);mirrored.position.copy(eye)
 mirrored.up.set(0,1,0).applyQuaternion(camera.quaternion).reflect(normal)
 mirrored.lookAt(camera.getWorldDirection(new V()).reflect(normal).add(eye))
 let skip=study.children.filter(m=>m.visible&&(landscape.includes(m)||m.material?.uniforms?.damage||m.material===dirt))
 for(let m of skip)m.visible=false
 let riding=bike.visible,showBars=cockpit.visible;bike.visible=false;cockpit.visible=false
 renderer.setRenderTarget(reflection);renderer.render(scene,mirrored);renderer.setRenderTarget(null)
 for(let m of skip)m.visible=true
 bike.visible=riding;cockpit.visible=showBars
}
function studyRender(s,day,storm){
 let show=active
 $('after').classList.toggle('sel',show);$('before').classList.toggle('sel',!show)
 $('before').setAttribute('aria-pressed',String(!show))
 $('after').setAttribute('aria-pressed',String(show))
 $('lens').style.display=show?'':'none'
 $('stamp').textContent='台 4  '+(s/1000).toFixed(3)+' km'+'  '+Math.round(speed*3.6)+' km/h'
 let go=state.done?'旅程':cruise||speed>.1?'■ 停止':'▶ 巡航前進'
 if($('rolling').textContent!==go)$('rolling').textContent=go
 $('rolling').classList.toggle('running',!state.done&&(cruise||speed>.1))
 $('shower').textContent=storm?'放晴':'下雨'
 study.visible=show;legacy.visible=!show;sky.visible=!show
 if(!show){sun.position.set(-200,330,180);return}
 for(let m of clumps)m.visible=m.boundingSphere.distanceToPoint(camera.position)<(storm?150:280)
 selectRoad(s);dome.position.copy(camera.position)
 fog.color.setHex(storm?0xb6c5ce:0xc1ced4).lerp(new T.Color(0x253b55),1-day)
 fog.near=storm?4:12;fog.far=storm?162:365
 shade.day.value=day;shade.storm.value=+storm;shade.water.value=wet
 sun.position.set(-200,145,104);sun.intensity=storm?.05:day*.94
 ambient.intensity=(.23+.77*day)*(storm?1.23:1.83)
 if(wet>.015)reflectRoad(s)
}
startStudy()

window.onresize=resizeGame
resizeGame();requestAnimationFrame(animate)
