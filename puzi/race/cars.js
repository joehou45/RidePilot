// Car rendering: decoded meshes, liveries, layered paint and shared wheels.
const PAINTS=[['朱砂紅',0xc41405,.25],['夜市橙',0xf0560a,.2],['糖白',0xe9e6dc,.05],['溪水青',0x0a7f86,.55],['鐵灰',0x3a4147,.75],['稻金',0xc98a12,.6],['深海藍',0x0c2f7a,.5],['墨黑',0x090a0c,.4]]
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer
function decode([p,n,i],mirror){
 let P=new Int16Array(bytes(p)),N=new Int8Array(bytes(n)),I=new Uint16Array(bytes(i)),m=P.length/3,k=mirror?2:1
 let pos=new Float32Array(m*3*k),nor=new Float32Array(m*3*k),idx=new Uint32Array(I.length*k);idx.set(I)
 for(let j=0;j<P.length;j++){pos[j]=P[j]/1e4;nor[j]=N[j]/127;if(mirror){let s=j%3?1:-1;pos[m*3+j]=s*pos[j];nor[m*3+j]=s*nor[j]}}
 if(mirror)for(let j=0;j<I.length;j+=3){idx[I.length+j]=I[j]+m;idx[I.length+j+1]=I[j+2]+m;idx[I.length+j+2]=I[j+1]+m}
 return {pos,nor,idx}
}
function geometry({pos,nor,idx}){let g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,3));g.setIndex(new T.BufferAttribute(idx,1));return g}
// part: [linear colour, roughness, metalness, emitter]. Emitters: 1 headlamp, 2 tail lamp, 3 lens, 4 brake disc.
function mergeParts(parts){
 let nv=0,ni=0;for(let [m] of parts){nv+=m.pos.length/3;ni+=m.idx.length}
 let pos=new Float32Array(nv*3),nor=new Float32Array(nv*3),col=new Float32Array(nv*3),mat=new Float32Array(nv*3),idx=new Uint32Array(ni),v=0,i=0
 for(let [m,c,r,k,e] of parts){pos.set(m.pos,v*3);nor.set(m.nor,v*3);let n=m.pos.length/3;for(let j=0;j<n;j++){col.set(c,(v+j)*3);mat.set([r,k,e],(v+j)*3)}for(let j=0;j<m.idx.length;j++)idx[i+j]=m.idx[j]+v;v+=n;i+=m.idx.length}
 let g=geometry({pos,nor,idx});g.setAttribute('color',new T.BufferAttribute(col,3));g.setAttribute('sm',new T.BufferAttribute(mat,3));return g
}
const carGeo={}
function carGeometry(id){
 if(carGeo[id])return carGeo[id]
 let d=CAR_DATA[id],m=k=>decode(d[k],true)
 return carGeo[id]={paint:geometry(m('paint')),detail:mergeParts([[m('glass'),[.006,.008,.010],.03,.0,5],[m('trim'),[.012,.012,.013],.42,.1,0],[m('head'),[1,.97,.90],.3,0,1],[m('tail'),[1,.035,.012],.3,0,2],[m('lens'),[.10,.11,.12],.06,.9,3],[m('chrome'),[.55,.53,.50],.22,1,0]])}
}
function wheelGeometry(){
 if(carGeo.wheel)return carGeo.wheel
 let d=CAR_DATA.wheel,m=k=>decode(d[k],false)
 return carGeo.wheel=mergeParts([[m('tyre'),[.014,.014,.015],.88,0,0],[m('rim'),[.30,.29,.28],.26,1,0],[m('nut'),[.65,.04,.01],.3,.8,0],[m('disc'),[.32,.31,.30],.35,1,4],[m('caliper'),[.75,.10,.01],.35,.1,0]])
}
const LIVERIES=8
function liveryTexture(spec,number,style,accent,name){
 // Rows: 0 side seen from +x, 1 side seen from -x, 2 plan view (left) and tail (right). 418 px per metre.
 return canvasTexture(2048,1536,(c)=>{
  let k=2048/4.9,ink='rgba(4,4,5,.78)',hex='#'+accent.toString(16).padStart(6,'0'),light=accent>0x888888
  let [zf,zr]=spec.axles,r=spec.tyre
  for(let side of [0,1]){
   c.save();c.beginPath();c.rect(0,side*512,2048,512);c.clip()
   // X maps z so that the nose is at the left on row 0 and at the right on row 1.
   let X=z=>side?(2.45+z)*k:(2.45-z)*k,Y=y=>side*512+500-y*k*.82,q=side?1:-1
   let path=p=>{c.beginPath();p.forEach(([z,y],i)=>i?c.lineTo(X(z),Y(y)):c.moveTo(X(z),Y(y)));c.closePath()}
   c.fillStyle=hex
   if(style===1){path([[-2.5,.62],[.2,.46],[2.5,.40],[2.5,.34],[.2,.36],[-2.5,.30]]);c.fill();c.globalAlpha=.8;path([[-2.5,.74],[-.2,.535],[-.2,.50],[-2.5,.66]]);c.fill();c.globalAlpha=1}
   if(style===2){path([[-.55,1.4],[-.95,.1],[-1.7,.1],[-1.3,1.4]]);c.fill();path([[-.35,1.4],[-.75,.1],[-.85,.1],[-.45,1.4]]);c.fill()}
   if(style===3){path([[2.5,.1],[2.5,.35],[-2.5,.35],[-2.5,.1]]);c.fill();c.fillStyle='rgba(255,255,255,.85)';path([[2.5,.36],[2.5,.385],[-2.5,.385],[-2.5,.36]]);c.fill()}
   if(style===4)for(let i=0;i<9;i++){path([[-.4-i*.2,1.4],[-.75-i*.2,.1],[-.75-i*.2-.16+i*.016,.1],[-.4-i*.2-.16+i*.016,1.4]]);c.fill()}
   if(style){ // Door roundel
    let cx=X(-.12),cy=Y(.60),R=78;c.fillStyle='#f5f1e6';c.beginPath();c.ellipse(cx,cy,R*1.12,R,0,0,7);c.fill();c.fillStyle='#0c0d0f';c.font='italic 900 124px "GP Display",Arial Narrow,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(number,cx-3,cy+8)
    c.font='italic 800 40px "GP Display",sans-serif';c.fillStyle=light?'#111':'#f3eee2';c.textAlign='center';c.fillText('DRIFTWAY',X(zr+.02)-q*0,Y(.80));c.font='900 32px '+FONT;c.fillText('朴子大獎賽',X(.72),Y(.24))
   }
   c.strokeStyle=ink;c.lineWidth=2.6;c.lineJoin='round'
   let line=p=>{c.beginPath();p.forEach(([z,y],i)=>i?c.lineTo(X(z),Y(y)):c.moveTo(X(z),Y(y)));c.stroke()}
   line([[.62,.93],[.70,.70],[.66,.30],[.55,.22],[-.62,.22],[-.70,.40],[-.60,.95]])
   line([[zf+.40,.60],[2.05,.58]]);line([[zr-.42,.50],[-2.1,.52]]);line([[zf-.42,.24],[.66,.30]])
   c.fillStyle='rgba(6,6,7,.7)';c.beginPath();c.roundRect(X(-.45)-32,Y(.765)-7,64,13,6);c.fill()
   c.strokeStyle='rgba(6,6,7,.55)';c.beginPath();c.arc(X(zr-.05),Y(.83),18,0,7);c.stroke()
   // Road grime gathers behind the wheels.
   for(let z of [zf,zr]){let g=c.createRadialGradient(X(z-.55),Y(.16),4,X(z-.55),Y(.16),190);g.addColorStop(0,'rgba(20,16,12,.42)');g.addColorStop(1,'rgba(20,16,12,0)');c.fillStyle=g;c.fillRect(0,side*512,2048,512)}
   c.restore()
  }
  c.save();c.beginPath();c.rect(0,1024,1400,512);c.clip()
  let kz=1400/4.9,X=z=>(2.45+z)*kz,Y=x=>1280+x*250
  c.fillStyle=hex
  if(style===1){c.fillRect(0,Y(-.27),1400,105);c.fillRect(0,Y(.27)-105+0,1400,105);c.clearRect(0,Y(-.03),1400,15)}
  if(style===2){c.beginPath();c.moveTo(X(-1.3),1024);c.lineTo(X(-.55),1024);c.lineTo(X(-.55),1536);c.lineTo(X(-1.3),1536);c.fill()}
  if(style===3)c.fillRect(X(.95),1024,X(2.45)-X(.95),512)
  if(style===4)for(let i=0;i<9;i++)c.fillRect(X(-.4-i*.2-.16),1024,40-i*4,512)
  if(style){c.save();c.translate(X(-.38),Y(0));c.rotate(Math.PI/2);c.font='italic 900 190px "GP Display",sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle='#f5f1e6';c.lineWidth=16;c.strokeStyle='#0b0c0e';c.scale(-1,-1);c.strokeText(number,0,0);c.fillText(number,0,0);c.restore()}
  c.strokeStyle=ink;c.lineWidth=2.4;for(let s of [-1,1]){c.beginPath();c.moveTo(X(2.12),Y(s*.52));c.lineTo(X(.96),Y(s*.70));c.stroke();c.beginPath();c.moveTo(X(-1.95),Y(s*.60));c.lineTo(X(-2.3),Y(s*.62));c.stroke()}
  c.beginPath();c.moveTo(X(.96),Y(-.7));c.quadraticCurveTo(X(.80),Y(0),X(.96),Y(.7));c.stroke();c.restore()
  // Tail: badge and plate. x -0.95..0.95, y .1..1.2
  c.save();let tx=x=>1724+x*330,ty=y=>1530-(y-.1)*440
  c.fillStyle='#f2efe6';c.fillRect(tx(-.24),ty(.60),158,62);c.fillStyle='#17191b';c.font='800 44px "GP Display",sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText('PZ·'+String(number).padStart(3,'0')+'8',tx(0),ty(.53)+2)
  c.fillStyle='rgba(230,230,226,.9)';c.font='italic 800 34px "GP Display",sans-serif';c.fillText(name,tx(-.52),ty(.66));c.strokeStyle=ink;c.lineWidth=2.4;c.strokeRect(tx(-.66),ty(.80),436,150);c.restore()
 },{aniso:8})
}
function buildCar(spec,{paint=0,style=1,number=7,accent=0xf4efe2}={},shadow){
 let geo=carGeometry(spec.id),root=new T.Group(),body=new T.Group();root.add(body)
 let trk={value:new T.Matrix4()},uniforms={uLivery:{value:liveryTexture(spec,number,style,accent,spec.id==='hyper'?'V10':spec.id==='rally'?'RS4':'GT-K')},uBrake:{value:0},uOn:{value:1},uFade:{value:1}}
 let [,hex,metal]=PAINTS[paint]
 let coat=`vec3 r=reflect(-eyeW,wN);float fr=.04+.96*pow(1.-max(0.,dot(eyeW,wN)),5.);`
 const paintMat=dress(new T.MeshPhysicalMaterial({color:hex,metalness:metal,roughness:.38,clearcoat:1,clearcoatRoughness:.035,envMapIntensity:1.15}),{car:trk,mask:0,uniforms,
  vary:'varying vec3 vL,vLn;',vert:'vL=position;vLn=normal;',
  head:'uniform float uFade;uniform sampler2D uLivery;uniform samplerCube uCube;uniform float uCubeOn,uWet;',
  color:`if(uFade<.99&&h21(gl_FragCoord.xy)>uFade)discard;vec3 an=abs(normalize(vLn));vec4 lv;vec2 luv;
   if(vLn.z<-.55&&vL.z<-1.2&&abs(vL.x)<.93)luv=vec2((1724.-vL.x*330.)/2048.,(6.+(vL.y-.1)*440.)/1536.);
   else if(an.y>.68)luv=vec2((2.45+vL.z)*1400./4.9/2048.,1.-(1280.+vL.x*250.)/1536.);
   else if(vL.x>0.)luv=vec2((2.45-vL.z)/4.9,1.-(500.-vL.y*342.7)/1536.);
   else luv=vec2((2.45+vL.z)/4.9,1.-(1012.-vL.y*342.7)/1536.);
   lv=texture2D(uLivery,luv);diffuseColor.rgb=mix(diffuseColor.rgb,lv.rgb,lv.a*step(.12,vL.y));
   float flake=h21(floor(vL.xy*900.)+floor(vL.z*900.));diffuseColor.rgb*=1.+(flake-.5)*.22*(1.-lv.a);
   diffuseColor.rgb*=smoothstep(.02,.42,vL.y)*.45+.55;`,
  surface:'metalnessFactor*=1.-lv.a;',
  light:`${coat}
   if(uCubeOn>.5){vec3 live=textureCube(uCube,r).rgb;outgoingLight+=live*(fr*1.2+.035);}
   outgoingLight+=uLampC*lampSpec(TR.xy,gH,tN,tE,420.)*(.014+fr*.045)+uLampC*lampSpec(TR.xy,gH,tN,tE,26.)*diffuseColor.rgb*.006;
   outgoingLight+=diffuseColor.rgb*pow(1.-max(0.,dot(eyeW,wN)),3.)*uFogC*.6;
   ${''}if(uWet>.9&&wN.y>.3){vec2 g=vL.xz*38.;vec2 id=floor(g);float d=length(fract(g)-.5-(vec2(h21(id),h21(id+4.))-.5)*.5);outgoingLight+=smoothstep(.22,.05,d)*step(.55,h21(id+9.))*(uLampC*.0016+.012);}`})
 const detailMat=dress(new T.MeshStandardMaterial({vertexColors:true}),{car:trk,mask:0,uniforms,
  vary:'varying vec3 vSm,vL;',vert:'vSm=sm;vL=position;',head:'uniform float uFade;uniform samplerCube uCube;uniform float uCubeOn,uBrake,uOn;',
  color:'if(uFade<.99&&h21(gl_FragCoord.xy)>uFade)discard;',surface:'roughnessFactor=vSm.x;metalnessFactor=vSm.y;',
  light:`${coat}bool lens=vSm.z>2.5&&vSm.z<3.5;bool glassy=vSm.z>4.5||lens;
   if(glassy){vec3 live=uCubeOn>.5?textureCube(uCube,r).rgb:uFogC;outgoingLight+=live*(fr*1.3+.05)+uLampC*lampSpec(TR.xy,gH,tN,tE,700.)*(.014+fr*.05);}
   if(vSm.z>.5&&vSm.z<1.5)outgoingLight+=vec3(1.,.95,.86)*9.*uOn;
   if(vSm.z>1.5&&vSm.z<2.5)outgoingLight+=vec3(1.,.030,.008)*(1.5*uOn+13.*uBrake);
   if(lens){float c=length(fract(vL.xy*vec2(9.,11.))-.5);outgoingLight+=vec3(1.,.95,.85)*smoothstep(.30,.05,c)*3.*uOn;}`})
 {let old=detailMat.onBeforeCompile;detailMat.onBeforeCompile=s=>{old(s);s.vertexShader='attribute vec3 sm;\n'+s.vertexShader}}
 for(let [g,m] of [[geo.paint,paintMat],[geo.detail,detailMat]]){let q=new T.Mesh(g,m);q.castShadow=shadow;q.receiveShadow=shadow;q.frustumCulled=false;body.add(q)}
 return {spec,root,body,trk,uniforms,paintMat,detailMat,
  setPaint(i){paintMat.color.setHex(PAINTS[i][1]);paintMat.metalness=PAINTS[i][2]},
  setLivery(o){uniforms.uLivery.value.dispose();uniforms.uLivery.value=liveryTexture(spec,o.number??number,o.style,o.accent??accent,spec.id==='hyper'?'V10':spec.id==='rally'?'RS4':'GT-K')},
  dispose(){uniforms.uLivery.value.dispose();paintMat.dispose();detailMat.dispose()}}
}
function buildWheels(count,shadow,trk){
 let mat=dress(new T.MeshStandardMaterial({vertexColors:true}),{car:trk,mask:0,uniforms:{uHeat:{value:0}},vary:'varying vec3 vSm;',vert:'vSm=sm;',head:'uniform float uHeat;',surface:'roughnessFactor=vSm.x;metalnessFactor=vSm.y;',
  light:'if(vSm.z>3.5)outgoingLight+=vec3(1.,.16,.02)*uHeat*3.;outgoingLight+=uLampC*lampSpec(TR.xy,gH,tN,tE,60.)*.01*vSm.y;'})
 let old=mat.onBeforeCompile,ref;mat.onBeforeCompile=s=>{old(s);ref=s;s.vertexShader='attribute vec3 sm;\n'+s.vertexShader}
 let m=new T.InstancedMesh(wheelGeometry(),mat,count*4);m.frustumCulled=false;m.castShadow=shadow
 m.heat=v=>{if(ref)ref.uniforms.uHeat.value=v}
 return m
}
