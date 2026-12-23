// Static circuit scenery, built once per track and split into chunks for culling.
function canvasTexture(w,h,paint,{srgb=true,repeat=false,aniso=8}={}){
 let el=document.createElement('canvas');el.width=w;el.height=h;paint(el.getContext('2d'),w,h)
 let t=new T.CanvasTexture(el);if(srgb)t.colorSpace=T.SRGBColorSpace
 if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping
 t.anisotropy=aniso;return t
}
const FONT='"GP Han","Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif',SERIF='"Songti TC","Noto Serif TC","PMingLiU",serif'
const NEON=['#ff4a2b','#ffb030','#35e0c0','#ff5e9a','#7fd6ff','#ffe9c4','#8dff6a','#ff7a1e']
// One 2048 atlas: 8 columns x 8 rows of 256 px. Rows 0-1 windows, 2 shopfronts, 3 plain surfaces, 4-5 blade signs, 6-7 fascias.
function cityAtlas(names,seed){
 const S=2048,U=256,rnd=dice(seed),el=()=>{let c=document.createElement('canvas');c.width=c.height=S;return c.getContext('2d')}
 const a=el(),e=el(),r=el();e.fillStyle='#000';e.fillRect(0,0,S,S);r.fillStyle='#00c800';r.fillRect(0,0,S,S)
 function tiles(x,y,size,base,vary,joint){
  a.fillStyle=joint;a.fillRect(x,y,U,U)
  for(let i=0;i<U;i+=size)for(let j=0;j<U;j+=size/2){let v=base+(rnd()-.5)*vary;a.fillStyle=`rgb(${v},${v*.985|0},${v*.96|0})`;a.fillRect(x+i+(j/size*2%2?size/2:0)%U,y+j,size-1,size/2-1)}
 }
 function streaks(x,y,n){
  for(let i=0;i<n;i++){let u=x+rnd()*U,l=30+rnd()*190,g=a.createLinearGradient(0,y,0,y+l);g.addColorStop(0,'rgba(38,34,30,.30)');g.addColorStop(1,'rgba(38,34,30,0)');a.fillStyle=g;a.fillRect(u,y,2+rnd()*13,l)}
 }
 for(let k=0;k<16;k++){
  let x=k%8*U,y=(k>>3)*U,lit=k>=8,style=k%8
  if(style<5)tiles(x,y,[16,24,12,32,16][style],[205,188,214,176,196][style],24,'#8b8880');else{let v=[208,190,172][style-5];a.fillStyle=`rgb(${v},${v-3},${v-9})`;a.fillRect(x,y,U,U)}
  streaks(x,y,9)
  let w=[190,170,210,150,200,226,180,196][style],h=[136,150,128,150,140,118,150,132][style],u=x+(U-w)/2,v=y+(U-h)/2-6
  a.fillStyle='rgba(20,18,16,.55)';a.fillRect(u-6,v-6,w+12,h+12)
  let g=a.createLinearGradient(u,v,u+w*.4,v+h);g.addColorStop(0,'#1b262c');g.addColorStop(.5,'#0d1418');g.addColorStop(1,'#27343a');a.fillStyle=g;a.fillRect(u,v,w,h)
  r.fillStyle='#002600';r.fillRect(u,v,w,h)
  if(lit){
   let warm=rnd()<.68,tone=warm?['#ffc877','#ffad58','#ffdca4'][rnd()*3|0]:['#cfe8ff','#d9fff2'][rnd()*2|0]
   let cg=e.createLinearGradient(0,v,0,v+h);cg.addColorStop(0,tone);cg.addColorStop(1,warm?'#8a4a1c':'#5a7480');e.fillStyle=cg;e.fillRect(u,v,w,h)
   e.fillStyle='rgba(0,0,0,.62)';for(let i=0;i<4;i++)if(rnd()<.6)e.fillRect(u+rnd()*w*.8,v+h*(.45+rnd()*.3),12+rnd()*38,h)
   if(rnd()<.6){e.fillStyle='rgba(0,0,0,.48)';let cw=w*(.18+rnd()*.25);e.fillRect(u,v,cw,h);if(rnd()<.6)e.fillRect(u+w-cw,v,cw,h)}
  }
  for(let c of [a,e]){c.fillStyle=c===a?'#b9bab4':'#000';let n=style%3===0?3:2;for(let i=0;i<=n;i++)c.fillRect(u+w*i/n-3,v,5,h);c.fillRect(u,v+h*.68,w,4);c.fillRect(u-4,v-4,w+8,5);c.fillRect(u-4,v+h-2,w+8,7)}
  // Iron grilles are everywhere in Taiwanese towns.
  if(style%2)for(let c of [a,e]){c.fillStyle=c===a?'#d6d7d2':'#000';for(let i=0;i<13;i++)c.fillRect(u-4+i*(w+8)/12,v-6,2,h+12);for(let j=0;j<4;j++)c.fillRect(u-6,v-6+j*(h+12)/3,w+12,3)}
  if(style%4===1){a.fillStyle='#d8d8d2';a.fillRect(x+U-74,y+U-62,58,40);a.fillStyle='#56595a';for(let i=0;i<7;i++)a.fillRect(x+U-70,y+U-58+i*5,34,2);a.fillStyle='#8b8d8b';a.beginPath();a.arc(x+U-28,y+U-42,9,0,7);a.fill()}
  a.fillStyle='rgba(20,18,16,.35)';a.fillRect(x,y+U-10,U,10);a.fillStyle='rgba(255,255,255,.35)';a.fillRect(x,y+U-13,U,3)
 }
 for(let k=0;k<8;k++){
  let x=k*U,y=2*U
  a.fillStyle='#6d6a64';a.fillRect(x,y,U,U)
  if(k<3){for(let j=0;j<U;j+=11){let v=[150,122,168][k]-(j%22?16:0);a.fillStyle=`rgb(${v},${v+2},${v+4})`;a.fillRect(x+14,y+j,U-28,10)}streaks(x,y,6)
   if(k===1){a.fillStyle='rgba(180,40,30,.5)';a.font='900 40px '+FONT;a.fillText('請勿停車',x+42,y+150)}}
  else{
   let tone=['#fff0cf','#e8f6ff','#ffd9a0','#fff6e6','#dffcee'][k-3],g=e.createLinearGradient(0,y,0,y+U);g.addColorStop(0,'#ffffff');g.addColorStop(.16,tone);g.addColorStop(1,'#5b4632')
   e.fillStyle=g;e.fillRect(x+10,y+16,U-20,U-34);a.fillStyle='#3a332b';a.fillRect(x+10,y+16,U-20,U-34)
   for(let j=0;j<3;j++)for(let i=0;i<15;i++){let h=14+rnd()*30;e.fillStyle=`hsla(${rnd()*360},${45+rnd()*40}%,${22+rnd()*42}%,.92)`;e.fillRect(x+18+i*15,y+78+j*54-h,12,h);e.fillStyle='rgba(20,14,8,.8)';if(!i)e.fillRect(x+12,y+78+j*54,U-24,5)}
   for(let c of [a,e]){c.fillStyle=c===a?'#777':'#000';for(let i=0;i<4;i++)c.fillRect(x+10+i*(U-26)/3,y+14,6,U-30)}
   e.fillStyle='rgba(0,0,0,.85)';for(let i=0;i<2;i++){let px=x+40+rnd()*170;e.beginPath();e.arc(px,y+126,11,0,7);e.fill();e.fillRect(px-15,y+136,30,90)}
   r.fillStyle='#003000';r.fillRect(x+10,y+16,U-20,U-34)
  }
 }
 // Plain cells: 0 tiled wall, 1 stucco, 2 concrete, 3 corrugated steel, 4 kerb white, 5 dark metal, 6 roof, 7 pure white light
 for(let k=0;k<8;k++){
  let x=k*U,y=3*U
  if(k===0)tiles(x,y,16,200,26,'#87847c')
  else{let v=[0,206,150,170,228,58,120,255][k];a.fillStyle=`rgb(${v},${v},${v*.98|0})`;a.fillRect(x,y,U,U);if(k<7)for(let i=0;i<1700;i++){let d=(rnd()-.5)*26;a.fillStyle=d>0?`rgba(255,255,255,${d/160})`:`rgba(0,0,0,${-d/130})`;a.fillRect(x+rnd()*U,y+rnd()*U,2+rnd()*9,1+rnd()*4)}
   if(k===3)for(let i=0;i<U;i+=16){a.fillStyle='rgba(0,0,0,.22)';a.fillRect(x+i,y,6,U);a.fillStyle='rgba(255,255,255,.25)';a.fillRect(x+i+8,y,3,U)}}
  if(k<4)streaks(x,y,12)
  if(k===7){e.fillStyle='#fff';e.fillRect(x,y,U,U)}
  if(k===5){r.fillStyle='#ffa060';r.fillRect(x,y,U,U);r.fillStyle='#006000';r.fillRect(x,y,U,U)}
 }
 function sign(x,y,w,h,text,vertical,i){
  let hot=NEON[i*3%NEON.length],alt=NEON[(i*5+2)%NEON.length],bright=i%3
  a.fillStyle='#15120f';a.fillRect(x,y,w,h)
  e.fillStyle=bright===0?hot:bright===1?'#fff3da':'#140a08';e.fillRect(x+6,y+6,w-12,h-12)
  if(bright!==2){let g=vertical?e.createLinearGradient(x,0,x+w,0):e.createLinearGradient(0,y,0,y+h);g.addColorStop(0,'rgba(0,0,0,.45)');g.addColorStop(.5,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.45)');e.fillStyle=g;e.fillRect(x+6,y+6,w-12,h-12)}
  e.fillStyle=bright===0?'#fffbe8':bright===1?['#c01f14','#0c5b47','#14365f'][i%3]:hot;e.textAlign='center';e.textBaseline='middle'
  let chars=Array.from(text).slice(0,8),fam=i%4===1?SERIF:FONT
  if(vertical){let step=Math.min(w*.92,(h-36)/chars.length);e.font=`900 ${Math.min(w*.76,step*.95)}px ${fam}`;chars.forEach((c,j)=>e.fillText(c,x+w/2,y+h/2+(j-(chars.length-1)/2)*step))}
  else{e.font=`900 ${Math.min(h*.72,(w-34)/chars.length)}px ${fam}`;e.fillText(chars.join(''),x+w/2,y+h/2+4)}
  if(bright===2){e.lineWidth=5;e.strokeStyle=alt;e.strokeRect(x+14,y+14,w-28,h-28)}
  a.globalAlpha=.55;a.drawImage(e.canvas,x,y,w,h,x,y,w,h);a.globalAlpha=1
 }
 for(let i=0;i<16;i++)sign(i*128,4*U,128,512,names[i%names.length],true,i)
 for(let i=0;i<16;i++)sign(i%4*512,6*U+(i>>2)*128,512,128,names[(i+16)%names.length],false,i+1)
 const tex=(c,srgb)=>{let t=new T.CanvasTexture(c.canvas);if(srgb)t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t}
 return {map:tex(a,true),glow:tex(e,true),rough:tex(r,false)}
}
const cellUV=(c,r,w=1,h=1)=>[(c+.012)/8,1-(r+h-.012)/8,(c+w-.012)/8,1-(r+.012)/8]
function boardAtlas(){
 const text=[['DRIFTWAY','#ff4b1f','#fff6e8'],['朴子大獎賽','#f3ead8','#b3200f'],['PUZI GP','#0d1b22','#ffb545'],['溪口輪胎','#ffc21a','#17130d'],['刺繡之鄉','#0b5a4c','#ffe7b8'],['牛挑灣機油','#fffaf0','#0a3f7a'],['夜市加油','#d21f3c','#ffffff'],['RIDEPILOT','#16312c','#aef5cf']]
 return canvasTexture(1024,1024,(c,w)=>{
  text.forEach(([s,bg,ink],i)=>{let y=i*128;c.fillStyle=bg;c.fillRect(0,y,w,128);c.save();c.beginPath();c.rect(0,y,w,128);c.clip()
   c.fillStyle=ink;c.globalAlpha=.16;for(let k=-2;k<14;k++){c.beginPath();c.moveTo(k*90,y+128);c.lineTo(k*90+60,y);c.lineTo(k*90+84,y);c.lineTo(k*90+24,y+128);c.fill()}c.globalAlpha=1
   c.textBaseline='middle';c.font=`italic 900 92px "GP Display",${FONT}`;let l=c.measureText(s).width+90;for(let x=36;x<w;x+=Math.max(l,512))c.fillText(s,x,y+70,430);c.restore()})
 })
}
// Vegetation, spectators and festival props on alpha-tested cards.
function plantAtlas(){
 const rnd=dice(77)
 return canvasTexture(2048,1024,(c)=>{
  function crown(x0,kind){ // Broadleaf street tree
   c.save();c.translate(x0,0);c.strokeStyle='#4a3a2b';c.lineCap='round'
   function limb(x,y,a,l,w,n){let u=x+Math.cos(a)*l,v=y+Math.sin(a)*l;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();if(n)for(let k=0;k<3;k++)limb(u,v,a+(k-1)*.5+(rnd()-.5)*.4,l*(.62+rnd()*.2),w*.6,n-1)}
   limb(256,510,-1.57,120,17,4)
   for(let i=0;i<2600;i++){
    let a=rnd()*6.28,r=Math.sqrt(rnd()),lump=1+.16*Math.sin(a*5+kind*2)+.1*Math.sin(a*9)
    let x=256+Math.cos(a)*r*205*lump,y=205+Math.sin(a)*r*165*lump,up=1-(y-40)/340
    let l=12+up*26+rnd()*9,h=78+rnd()*32+kind*8
    c.fillStyle=`hsl(${h},${30+rnd()*22}%,${l}%)`;c.save();c.translate(x,y);c.rotate(rnd()*6.28);c.beginPath();c.ellipse(0,0,10+rnd()*9,4+rnd()*4,0,0,7);c.fill();c.restore()
   }
   c.restore()
  }
  crown(0,0);crown(512,1)
  // Areca palm
  c.save();c.translate(1024,0);let g=c.createLinearGradient(246,0,268,0);g.addColorStop(0,'#5d5648');g.addColorStop(.5,'#a59c86');g.addColorStop(1,'#4d473b');c.fillStyle=g;c.beginPath();c.moveTo(250,150);c.lineTo(262,150);c.lineTo(267,512);c.lineTo(245,512);c.fill()
  for(let k=0;k<13;k++){
   let a=-2.95+k*.228+(rnd()-.5)*.1,l=168+rnd()*48,sag=80+Math.abs(Math.cos(a))*85
   for(let i=0;i<46;i++){let t=i/46,x=256+Math.cos(a)*l*t,y=148+Math.sin(a)*l*t+sag*t*t,len=(48*Math.sin(Math.PI*Math.min(1,t*1.1+.08))+10);c.lineWidth=3.2;c.strokeStyle=`hsl(${82+rnd()*24},${34+rnd()*18}%,${15+rnd()*17}%)`;for(let s of [-1,1]){c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(a+s*1.0)*len*.6,y+Math.sin(a+s*.8)*len*.4+len*.62);c.stroke()}}
  }
  c.restore()
  // Hedge and tall grass
  c.save();c.translate(1536,0);for(let i=0;i<3600;i++){let x=rnd()*512,h=60+rnd()*300*(.55+.45*Math.sin(x*.02)**2),b=(rnd()-.5)*70;c.strokeStyle=`hsl(${52+rnd()*48},${26+rnd()*26}%,${14+rnd()*26}%)`;c.lineWidth=1.5+rnd()*3;c.beginPath();c.moveTo(x,512);c.quadraticCurveTo(x+b*.2,512-h*.6,x+b,512-h);c.stroke()}c.restore()
  // Spectators: four crowd cards
  for(let k=0;k<4;k++){
   c.save();c.translate(k*512,512)
   for(let row=0;row<3;row++)for(let i=0;i<9;i++){
    let x=30+i*56+(rnd()-.5)*26+(row%2)*20,y=200+row*62+rnd()*24,s=.92+row*.10+rnd()*.12,hue=rnd()*360,arm=rnd()
    c.fillStyle=`hsl(${hue},${rnd()<.35?6:52}%,${20+rnd()*34}%)`;c.beginPath();c.moveTo(x-23*s,512);c.lineTo(x-25*s,y+62*s);c.quadraticCurveTo(x,y+36*s,x+25*s,y+62*s);c.lineTo(x+23*s,512);c.fill()
    c.strokeStyle='#b98a68';c.lineWidth=9*s;c.lineCap='round'
    if(arm<.45)for(let q of [-1,1]){c.beginPath();c.moveTo(x+q*23*s,y+66*s);c.lineTo(x+q*(30+rnd()*14)*s,y-(8+rnd()*36)*s);c.stroke()}
    if(arm>.45&&arm<.62){c.beginPath();c.moveTo(x+23*s,y+66*s);c.lineTo(x+30*s,y-26*s);c.stroke();c.fillStyle=['#e23a22','#ffc247','#f6efe0'][rnd()*3|0];c.fillRect(x+30*s,y-66*s,58*s,36*s)}
    c.fillStyle='#c79873';c.beginPath();c.ellipse(x,y+22*s,14*s,17*s,0,0,7);c.fill()
    c.fillStyle=rnd()<.8?'#1b1613':'#c23b22';c.beginPath();c.ellipse(x,y+14*s,15.5*s,13*s,0,3.1,6.3);c.fill()
   }
   c.restore()
  }
 },{aniso:4})
}
class Bake{
 constructor(track){this.track=track;this.chunks=new Map();this.tag=0}
 // f is a frame {x,z,y,tx,tz,s,u}: chainage s, offset u, with u along (-tz, tx).
 geo(s,layer='city'){
  let k=layer+Math.floor(wrap(s,this.track.L)/140);let g=this.chunks.get(k)
  if(!g)this.chunks.set(k,g={layer,p:[],n:[],uv:[],c:[],t:[],g:[],i:[]});return g
 }
 quad(g,f,a,b,c,d,uv,col,glow=0,n=null){
  let base=g.p.length/3
  if(!n){let ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=d[0]-a[0],vy=d[1]-a[1],vz=d[2]-a[2];n=[uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx];let l=Math.hypot(...n)||1;n=n.map(q=>q/l)}
  // Geometry frames may follow a side street. Lamp light is always evaluated in circuit space.
  f=f.l||f
  for(let q of [a,b,c,d]){
   g.p.push(...q);g.n.push(...n);g.c.push(...col);g.g.push(glow)
   let dx=q[0]-f.x,dz=q[2]-f.z
   g.t.push(f.s+dx*f.tx+dz*f.tz,f.u-dx*f.tz+dz*f.tx,f.tx,f.tz)
  }
  g.uv.push(uv[0],uv[1],uv[2],uv[1],uv[2],uv[3],uv[0],uv[3]);g.i.push(base,base+1,base+2,base,base+2,base+3)
 }
 // Box in frame axes. out > 0 points away from the road on side sg.
 box(f,sg,along,up,out,w,h,d,uv,col,glow=0,{layer='city',top=uv,skip=''}={}){
  let g=this.geo(f.s,layer),P=(a,b,c)=>[f.x+f.tx*(along+a*w/2)-f.tz*sg*(out+c*d/2),f.y+up+b*h/2,f.z+f.tz*(along+a*w/2)+f.tx*sg*(out+c*d/2)]
  let q=(a,b,c,e,t,name)=>{if(!skip.includes(name))sg>0?this.quad(g,f,a,b,c,e,t,col,glow):this.quad(g,f,b,a,e,c,t,col,glow)}
  q(P(1,-1,-1),P(-1,-1,-1),P(-1,1,-1),P(1,1,-1),uv,'f')
  q(P(-1,-1,1),P(1,-1,1),P(1,1,1),P(-1,1,1),uv,'b')
  q(P(-1,-1,-1),P(-1,-1,1),P(-1,1,1),P(-1,1,-1),uv,'l')
  q(P(1,-1,1),P(1,-1,-1),P(1,1,-1),P(1,1,1),uv,'r')
  q(P(-1,1,1),P(1,1,1),P(1,1,-1),P(-1,1,-1),top,'t')
  q(P(-1,-1,-1),P(1,-1,-1),P(1,-1,1),P(-1,-1,1),top,'u')
 }
 finish(materials,group,shadow){
  for(let g of this.chunks.values()){
   let b=new T.BufferGeometry(),set=(n,a,k)=>b.setAttribute(n,new T.Float32BufferAttribute(a,k))
   set('position',g.p,3);set('normal',g.n,3);set('uv',g.uv,2);set('color',g.c,3);set('trk',g.t,4);set('glow',g.g,1)
   b.setIndex(g.i);b.computeBoundingSphere()
   let m=new T.Mesh(b,materials[g.layer]);m.castShadow=shadow&&g.layer!=='board';m.receiveShadow=shadow;m.matrixAutoUpdate=false;group.add(m)
  }
  this.chunks.clear()
 }
}
function buildScenery(track,quality){
 const {id,N,ds,L,half,wall}=track,look=LOOKS[id],night=id==='night',rnd=dice(4021+N),group=new T.Group(),bake=new Bake(track)
 const frame=(s,u=0)=>{let p=track.at(s,u);return {x:p.x,z:p.z,y:p.y,tx:p.tx,tz:p.tz,s:wrap(s,L),u,i:p.i}}
 const white=[1,1,1],grey=v=>[v,v,v],pick=a=>a[rnd()*a.length|0],plain=c=>cellUV(c,3)
 const atlas=cityAtlas([''],N),plants=plantAtlas(),boards=boardAtlas(),plan=townPlan(track,rnd,quality.low?70:118)
 const city_=dress(new T.MeshStandardMaterial({map:atlas.map,emissiveMap:atlas.glow,emissive:0xffffff,roughnessMap:atlas.rough,roughness:1,vertexColors:true}),{
  color:`float dirt=fbm(vWp.xz*.35+vWp.y*.6);diffuseColor.rgb*=.80+.32*dirt;`,
  light:`outgoingLight+=totalEmissiveRadiance*(vColor*max(vGlow,0.)*uGlow-1.)+diffuseColor.rgb*max(-vGlow,0.);
   float gl=1.-texture2D(roughnessMap,vRoughnessMapUv).g;if(gl>.6){float fr=.05+.6*pow(1.-max(0.,dot(eyeW,wN)),4.);outgoingLight+=mix(uFogC*1.2,uFogS,pow(max(0.,dot(reflect(-eyeW,wN),uSunDir)),6.))*fr;}`})
 const board=dress(new T.MeshStandardMaterial({map:boards,emissiveMap:boards,emissive:0xffffff,roughness:.5,vertexColors:true}),{light:`outgoingLight+=totalEmissiveRadiance*(vGlow*uGlow-1.);`})
 const leaf=dress(new T.MeshStandardMaterial({map:plants,alphaTest:.42,side:T.DoubleSide,roughness:.9,vertexColors:true}),{
  light:`outgoingLight+=diffuseColor.rgb*uFogS*.35*pow(max(0.,dot(-eyeW,uSunDir)),3.);outgoingLight+=diffuseColor.rgb*vGlow*uGlow;`})
 const materials={city:city_,board,leaf}
 const lightOf=(x,z)=>{let n=track.near(x,z,260)||{i:0},i=n.i;return {x:track.X[i],z:track.Z[i],tx:track.TX[i],tz:track.TZ[i],s:i*ds,u:0}}
 const barrier=wall+.05
 // --- Road, verge and ground
 const roadGeo=(layerHalf,from,to,yo,cols)=>{
  let out=[],size=64
  for(let c=0;c<N;c+=size){
   let p=[],t=[],e=[],idx=[],m=Math.min(size,N-c)
   for(let r=0;r<=m;r++){
    let i=(c+r)%N,s=(c+r)*ds
    for(let k=0;k<=cols;k++){let u=lerp(from,to,k/cols);p.push(track.X[i]-track.TZ[i]*u,track.Y[i]+(typeof yo==='function'?yo(u,i):yo),track.Z[i]+track.TX[i]*u);t.push(s,u,track.TX[i],track.TZ[i]);e.push(track.line[i],track.speed[i],Math.abs(track.K[i])>.009?smooth(.009,.016,Math.abs(track.K[i])):0,Math.sign(track.K[i]))}
    if(r<m)for(let k=0;k<cols;k++){let a=r*(cols+1)+k,b=a+cols+1;idx.push(a,a+1,b,b,a+1,b+1)}
   }
   let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(new Float32Array(p.length).map((_,i)=>i%3===1?1:0),3))
   g.setAttribute('trk',new T.Float32BufferAttribute(t,4));g.setAttribute('ext',new T.Float32BufferAttribute(e,4));g.setAttribute('glow',new T.Float32BufferAttribute(new Float32Array(p.length/3),1))
   g.setIndex(idx.map((v,i,a)=>i%3===1?a[i+1]:i%3===2?a[i-1]:v).map(v=>v));g.computeBoundingSphere();out.push(g)
  }
  return out
 }
 const roadMat=dress(new T.MeshStandardMaterial({color:0x8a8a8a,roughness:.86,side:T.DoubleSide}),{
  vary:'varying vec4 vExt;',vert:'vExt=ext;',uniforms:{uHalf:{value:half},uWall:{value:wall}},
  head:'uniform sampler2D uNoise,uMirror;uniform mat4 uMirrorVP;uniform float uWet,uHalf,uWall;uniform vec4 uGuide;float pool;float gloss;',
  color:`
   vec2 tc=vTrk.xy;float ax=abs(tc.y);float dist=distance(vWp,cameraPosition);float px=max(fwidth(tc.y),.004),ps=max(fwidth(tc.x),.004);
   vec4 n1=texture2D(uNoise,vWp.xz*.21),n2=texture2D(uNoise,vWp.xz*.047),n3=texture2D(uNoise,vWp.xz*.0085);
   float ag=(n1.r-.5)*smoothstep(38.,4.,dist);
   float onRoad=smoothstep(uHalf+px,uHalf-px,ax);
   // Repair strips and paving joints run with the lane.
   float strip=smoothstep(.55,.62,texture2D(uNoise,vec2(floor(tc.y/1.75)*.37+.1,tc.x*.0021)).g);
   float a=${night?'.060':'.105'}+.040*ag+(n2.g-.5)*.034+(n3.g-.5)*.05-strip*.017;
   float rub=exp(-pow((abs(tc.y-vExt.x)-.78)/.42,2.))*(.35+.65*vExt.z)*smoothstep(.25,.7,n2.b*.5+n3.g*.6);
   a*=1.-.52*rub;
   vec3 col=vec3(a)*vec3(1.,1.005,1.03);
   float seal=smoothstep(.030,.0,abs(n3.b-.5)*.5)*smoothstep(.4,.7,n2.g);col*=1.-.35*seal;
   float wear=smoothstep(.20,.55,n1.g*.5+n2.r*.35+n2.g*.35);
   float edge=smoothstep(.075+px,.075-px*.2,abs(ax-(uHalf-.30)))*wear;
   float cen=smoothstep(.065+px,.065-px*.2,abs(ax-.13))*wear*step(ax,uHalf);
   col=mix(col,vec3(.55,.54,.50),edge*.85*onRoad);
   col=mix(col,vec3(.62,.36,.045),cen*.75);
   // Vermilion and cream kerbs through the corners.
   float kz=smoothstep(uHalf-.02,uHalf+.02,ax)*smoothstep(uHalf+1.05,uHalf+1.0,ax);
   float kerb=kz*step(.02,vExt.z);float blk=smoothstep(-ps,ps,sin(tc.x*2.094));
   vec3 shoulder=mix(${id==='dusk'?'vec3(.13,.115,.085)':'vec3(.105,.10,.098)'},${'vec3(.17,.16,.145)'},n2.g)*(.65+.7*n1.g);
   ${'shoulder*=1.-.5*smoothstep(.03,.0,abs(fract(tc.x*.5)-.5)-.47)*0.-.35*(1.-smoothstep(.0,.03+ps,min(fract(tc.x*.625),1.-fract(tc.x*.625))));'}
   col=mix(shoulder,col,onRoad);
   col=mix(col,mix(vec3(.62,.035,.012),vec3(.68,.64,.55),blk)*(.75+.35*n2.g)*(1.-.3*rub),kerb);
   // Start line: chequers and grid boxes.
   float sl=min(tc.x,${L.toFixed(2)}-tc.x);
   if(sl<1.6&&ax<uHalf){float ch=mod(floor(tc.x/.8+100.)+floor(tc.y/.8+100.),2.);col=mix(vec3(.02),vec3(.72),ch)*(.7+.4*n2.g);}
   float back=${L.toFixed(2)}-tc.x-7.2;
   if(back>0.&&back<68.&&ax<uHalf){float g=mod(back,17.),sd=tc.y>0.?8.5:0.;g=mod(back+(tc.y>0.?0.:8.5),17.);float gx=abs(ax-uHalf*.38);
    float box_=max(step(abs(g-.4),.09)*step(gx,1.35),step(abs(gx-1.35),.07)*step(g,2.6)*step(.3,g));col=mix(col,vec3(.75),box_*.9);}
   float standing=smoothstep(.44,.74,n3.g*.62+n2.g*.30+.18*exp(-pow((ax-uHalf+.55)/.9,2.))+(uWet-.6)*.38);
   pool=clamp(standing*uWet*1.15,0.,1.)*(1.-kerb*.8);float damp=uWet*mix(.62,1.,onRoad);
   col*=1.-.50*damp;col=mix(col,col*.55,pool);gloss=max(damp*.45,pool);
   // Optional braking guide in the style of modern racing sims.
   if(uGuide.w>.5){float g=tc.x-uGuide.x;if(g<-${(L/2).toFixed(1)})g+=${L.toFixed(2)};
    float vis=smoothstep(6.,16.,g)*smoothstep(130.,70.,g);float w=abs(tc.y-vExt.x);
    float chev=smoothstep(.42,.5,fract(tc.x*.26-w*.32));float over=uGuide.y/max(vExt.y*uGuide.z,1.);
    vec3 gc=mix(vec3(.08,.75,.42),vec3(1.,.62,.04),smoothstep(.92,1.05,over));gc=mix(gc,vec3(1.,.07,.02),smoothstep(1.06,1.22,over));
    wetGloss+=gc*smoothstep(.62,.50,w)*chev*vis*.55;}
   diffuseColor.rgb=col;`,
  surface:`roughnessFactor=mix(.88,.34,gloss);
   {vec2 g=vec2(texture2D(uNoise,vWp.xz*.21+vec2(.004,0.)).r-texture2D(uNoise,vWp.xz*.21-vec2(.004,0.)).r,texture2D(uNoise,vWp.xz*.21+vec2(0.,.004)).r-texture2D(uNoise,vWp.xz*.21-vec2(0.,.004)).r);
   vec3 wn=normalize(vec3(-g.x*.22*(1.-pool),1.,-g.y*.22*(1.-pool)));normal=normalize((viewMatrix*vec4(wn,0.)).xyz);}`,
  light:`float fres=.022+.978*pow(1.-max(0.,eyeW.y),5.);
   vec2 rip=vec2(0.);
   if(uWet>.9){for(int k=0;k<3;k++){vec2 g=vWp.xz*(1.3+float(k)*.7)+float(k)*7.;vec2 id=floor(g),f=fract(g)-.5;float r=h21(id+float(k)*3.),t=fract(uTime*(1.1+r*.5)+r*9.);vec2 o=vec2(h21(id+2.)-.5,h21(id+5.)-.5)*.5;float d=length(f-o);rip+=normalize(f-o+.001)*sin((d-t*.42)*46.)*smoothstep(.09,.0,abs(d-t*.42))*(1.-t);}rip*=smoothstep(26.,5.,dist);}
   if(uWet>.02){
    vec4 mv=uMirrorVP*vec4(vWp,1.);vec2 muv=mv.xy/mv.w*.5+.5;
    vec2 jit=((n1.rb-.5)*.030+(n2.rb-.5)*.012)*(1.-pool*.86)+rip*.012;float spread=(1.-pool)*.030+.002;
    vec3 rf=vec3(0.);for(int k=0;k<5;k++){float o=float(k)-2.;rf+=texture2D(uMirror,clamp(muv+jit+vec2(0.,o*spread),.002,.998)).rgb*(k==2?.32:abs(o)<1.5?.22:.12);}
    float hold=(1.-smoothstep(uHalf+1.2,uHalf+2.2,ax)*.6);
    outgoingLight+=rf*(fres*1.0+.05)*mix(.55,1.,pool)*min(1.,gloss*1.7)*hold;
   }
   outgoingLight+=uLampC*lampSpec(TR.xy,vWp.y-4.,normalize(tN+vec3((n1.rb-.5)*.18*(1.-pool),0.)),tE,mix(26.,190.,gloss))*.0026*(.25+uWet*1.25);
   outgoingLight+=wetGloss;`})
 roadMat.customProgramCacheKey=()=>'road-'+id
 {let old=roadMat.onBeforeCompile;roadMat.onBeforeCompile=s=>{old(s);s.vertexShader='attribute vec4 ext;\n'+s.vertexShader}}
 const roads=new T.Group()
 for(let g of roadGeo(wall,-wall-.35,wall+.35,(u,i)=>{let a=Math.abs(u);return a>half+.02&&a<half+1.02&&Math.abs(track.K[i])>.009?.05:0},quality.low?8:14)){let m=new T.Mesh(g,roadMat);m.receiveShadow=true;m.matrixAutoUpdate=false;roads.add(m)}
 group.add(roads)
 // Ground on a grid. Heights follow the graded road nearby and the DTM further away.
 const G=quality.low?16:11,pad=230
 let x0=Math.min(...track.X)-pad,x1=Math.max(...track.X)+pad,z0=Math.min(...track.Z)-pad,z1=Math.max(...track.Z)+pad
 const groundAt=(x,z)=>{let n=track.near(x,z,80),h=height(x,z)*.35+track.Y[0]*.65;return n?lerp(track.Y[n.i]-.16-.5*smooth(wall-4,wall,-n.d+2*wall-4)*0,h-.2,smooth(wall+8,75,n.d)):h-.2}
 {
  let nx=Math.ceil((x1-x0)/G),nz=Math.ceil((z1-z0)/G),B=24
  for(let bx=0;bx<nx;bx+=B)for(let bz=0;bz<nz;bz+=B){
   let p=[],t=[],idx=[],w=Math.min(B,nx-bx),d=Math.min(B,nz-bz),used=false
   for(let j=0;j<=d;j++)for(let i=0;i<=w;i++){
    let x=x0+(bx+i)*G,z=z0+(bz+j)*G,n=track.near(x,z,140)
    let y=n?groundAt(x,z)-(n.d<wall+G*.8?.22:0):track.Y[0]-.4;p.push(x,y,z)
    if(n){used=true;let dx=x-track.X[n.i],dz=z-track.Z[n.i];t.push(n.i*ds+dx*track.TX[n.i]+dz*track.TZ[n.i],-dx*track.TZ[n.i]+dz*track.TX[n.i],n.d,[LAND.CAMPUS,LAND.PARK].includes(plan.at(x,z))?1:0)}else t.push(0,400,400,0)
    if(i<w&&j<d){let a=j*(w+1)+i,b=a+w+1;idx.push(a,b,a+1,a+1,b,b+1)}
   }
   if(!used)continue
   let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('trk',new T.Float32BufferAttribute(t,4));g.setAttribute('glow',new T.Float32BufferAttribute(new Float32Array(p.length/3),1));g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere()
   let m=new T.Mesh(g,groundMat_());m.receiveShadow=true;m.matrixAutoUpdate=false;m.userData.ground=true;roads.add(m)
  }
 }
 function groundMat_(){
  return materials.ground??=dress(new T.MeshStandardMaterial({color:0xffffff,roughness:.95}),{head:'uniform sampler2D uNoise;',
   color:`vec4 n1=texture2D(uNoise,vWp.xz*.13),n2=texture2D(uNoise,vWp.xz*.02);float green=smoothstep(.35,.65,vTrk.w+(n1.g-.5)*.3);
    vec3 grass=mix(vec3(.050,.078,.020),vec3(.14,.135,.050),n2.g*.6+n1.g*.5);
    vec3 pave=vec3(${night?'.085,.082,.080':'.155,.146,.132'})*(.6+.8*n1.g*n2.g*1.6);
    vec2 slab=abs(fract(vWp.xz*.5)-.5);pave*=1.-.22*smoothstep(.47,.49,max(slab.x,slab.y))*smoothstep(45.,10.,distance(vWp,cameraPosition));
    diffuseColor.rgb=mix(pave,grass,green);TR.zw=vec2(1.,0.);`})
 }
 // --- Barriers with sponsor boards
 const step=4,boardUV=k=>[0,1-(k+1)/8+.004,1,1-k/8-.004]
 function cornerAt(i){for(let c of track.corners)if(i>=c.a-22&&i<=c.b+14)return c;return null}
 for(let sg of [-1,1])for(let s=0;s<L-.01;s+=step){
  let f=frame(s,0),e=frame(Math.min(s+step,L),0),g=bake.geo(s),bi=Math.floor(s/16),along=(s%16)/16
  let P=(q,u,h)=>[q.x-q.tz*u*sg,q.y+h,q.z+q.tx*u*sg]
  let face=(u0,h0,u1,h1,uv,col,glow=0,geo=g)=>{let a=P(e,u0,h0),b=P(f,u0,h0),c=P(f,u1,h1),d=P(e,u1,h1);sg>0?bake.quad(geo,f,a,b,c,d,uv,col,glow):bake.quad(geo,f,b,a,d,c,uv,col,glow)}
  let u=barrier,conc=plain(2)
   face(u,-.1,u+.10,.34,conc,grey(.8));face(u+.10,.34,u+.16,.96,conc,grey(.9));face(u+.16,.96,u+.40,.96,conc,grey(1))
   let bg=bake.geo(s,'board'),k=(bi*3+(sg>0?4:0))%8,uv=boardUV(k)
   face(u+.085,.30,u+.150,.92,[sg>0?1-along-.25:along,uv[1],sg>0?1-along:along+.25,uv[3]],white,night?1.35:.12,bg)
   // Catch fence only where spectators stand close: the start and the corners. Elsewhere the street stays open.
   if(cornerAt(f.i)||s<70||s>L-140){
    if(s%8<.1)bake.box(f,sg,0,1.95,u+.28,.07,2.0,.07,plain(5),grey(1.4))
    for(let h of [1.35,1.75,2.15,2.55,2.9])face(u+.27,h,u+.27,h+.028,plain(5),grey(1.7))
   }
 }
 // Corner chevrons and distance boards.
 for(let c of track.corners){
  if(Math.abs(c.k)<.0118)continue
  let out=-Math.sign(c.k),lit=night?2.6:.9
  for(let i=c.a;i<=c.b;i+=quality.low?6:4){let f=frame(i*ds,0);for(let k=0;k<2;k++)for(let h of [0,1]){
    let g=bake.geo(f.s),dir=Math.sign(c.k),u=(barrier+.3)*out,at=(a,y)=>[f.x+f.tx*a-f.tz*(u-out*.08),f.y+y,f.z+f.tz*a+f.tx*(u-out*.08)]
    let a0=(k-.5)*2.6,w=.55,y0=1.25,y1=1.85,y2=2.45,q=h?[at(a0,y1),at(a0+w,y1),at(a0+w-.7,y2),at(a0-.7,y2)]:[at(a0-.7,y0),at(a0+w-.7,y0),at(a0+w,y1),at(a0,y1)]
    if(out>0)q=[q[1],q[0],q[3],q[2]];bake.quad(g,f,...q,plain(7),[1,.16,.04],lit)}
   bake.box(f,out,0,1.85,barrier+.32,5.6,1.5,.08,plain(5),grey(.5))}
  for(let [m,v] of [[50,1],[100,2],[150,3]]){let f=frame(c.a*ds-m,0);if(Math.abs(track.K[f.i])>.01)continue
   bake.box(f,out,0,1.75,barrier+.45,.16,1.6,1.05,plain(1),grey(.9),.0);for(let k=0;k<v;k++)bake.box(f,out,-.1,2.25-k*.45,barrier+.45,.04,.22,.75,plain(7),[1,.42,.05],night?2:.5)}
 }
 // --- Buildings
 const tints=[[.95,.90,.82],[.86,.86,.84],[.72,.80,.76],[.94,.84,.74],[.80,.74,.70],[.66,.70,.76],[.98,.95,.88]]
 const temples=city.places.filter(p=>/[宮殿寺壇亭]$/.test(p[0])&&track.near(p[1],p[2],105)),dropped=[]
 // Side streets: asphalt at the mapped width, centre dashes and a zebra where each meets the circuit.
 const mouths=[]
 for(let q of plan.streets){
  if(q.own)continue
  let n=Math.max(1,Math.ceil(q.len/6)),nx=-q.dz*q.half,nz=q.dx*q.half
  for(let k=0;k<n;k++){
   let a=k/n,b=(k+1)/n,ax=lerp(q.ax,q.bx,a),az=lerp(q.az,q.bz,a),bx=lerp(q.ax,q.bx,b),bz=lerp(q.az,q.bz,b),mx=(ax+bx)/2,mz=(az+bz)/2,hit=track.near(mx,mz,150);if(!hit||hit.d<half)continue
   let l=lightOf(mx,mz),g=bake.geo(l.s),lay=(c0,c1,up,uv,col)=>{let P=(x,z,c)=>[x+nx*c,groundAt(x,z)+up,z+nz*c];bake.quad(g,{l},P(ax,az,c0),P(ax,az,c1),P(bx,bz,c1),P(bx,bz,c0),uv,col,0,[0,1,0])}
   lay(-1.0,1.0,.035,plain(2),grey(night?.30:.42));if(q.half>2.8&&k%2)lay(-.018,.018,.05,plain(4),[.85,.62,.16])
   if(q.half>2.8)for(let e of [-1,1])lay(e*.93-.014,e*.93+.014,.05,plain(4),grey(.72))
   if(hit.d<wall+7&&hit.d>wall&&Math.abs(track.TX[hit.i]*q.dx+track.TZ[hit.i]*q.dz)<.8){
    let sg=Math.sign(-(mx-track.X[hit.i])*track.TZ[hit.i]+(mz-track.Z[hit.i])*track.TX[hit.i]),old=mouths.find(m=>m.sg===sg&&Math.abs(m.i-hit.i)<9)
    if(!old){mouths.push({i:hit.i,sg,name:q.name,half:q.half});for(let e=-.8;e<=.81;e+=.32){let len=Math.hypot(bx-ax,bz-az),t=.35;let P=(x,z,c)=>[x+nx*c,groundAt(x,z)+.055,z+nz*c],cx=lerp(ax,bx,.5+t),cz=lerp(az,bz,.5+t),dx=lerp(ax,bx,.5-t),dz=lerp(az,bz,.5-t);bake.quad(g,{l},P(dx,dz,e-.08),P(dx,dz,e+.08),P(cx,cz,e+.08),P(cx,cz,e-.08),plain(4),grey(.8),0,[0,1,0])}}
    else if(!old.name)old.name=q.name
   }
  }
 }
 // Mapped footprints keep their real outline.
 for(let {hid,p,cx,cz} of plan.houses){
  if(temples.some(t=>inside(t[1],t[2],p)))continue
  let close=Math.min(...p.map((q,i)=>{let r=p[(i+1)%p.length],best=99;for(let t=0;t<1;t+=.125){let n=track.near(lerp(q[0],r[0],t),lerp(q[1],r[1],t),40);if(n)best=Math.min(best,n.d)}return best}))
  if(close<wall+1.2){dropped.push(hid);continue}
  let n=track.near(cx,cz,220);if(!n)continue
  let y=groundAt(cx,cz)-.3,floors=2+hid%4,top=y+floors*3.3+.8,area=p.reduce((s,q,i)=>{let r=p[(i+1)%p.length];return s+q[0]*r[1]-r[0]*q[1]},0),q=area>0?p:p.slice().reverse(),tint=tints[hid%7],g=bake.geo(n.i*ds)
  let f=Object.assign(frame(n.i*ds,0),{s:n.i*ds})
  q.forEach((a,i)=>{
   let b=q[(i+1)%q.length],len=Math.hypot(b[0]-a[0],b[1]-a[1]),cols=Math.max(1,Math.min(14,Math.round(len/3.6)))
   for(let c=0;c<cols;c++)for(let k=0;k<floors;k++){
    let A=[lerp(a[0],b[0],c/cols),0,lerp(a[1],b[1],c/cols)],B=[lerp(a[0],b[0],(c+1)/cols),0,lerp(a[1],b[1],(c+1)/cols)],h0=y+k*3.3,h1=k===floors-1?top:h0+3.3
    let lit=rnd()<(night?.40:.12),uv=len<2.2?plain(0):k===0&&rnd()<.4?cellUV(rnd()*8|0,2):cellUV(rnd()*8|0,+lit)
    bake.quad(g,f,[B[0],h0,B[2]],[A[0],h0,A[2]],[A[0],h1,A[2]],[B[0],h1,B[2]],uv,tint,1.1)
   }})
  for(let t of T.ShapeUtils.triangulateShape(q.map(v=>new T.Vector2(...v)),[])){let v=t.map(i=>[q[i][0],top-.35,q[i][1]]);bake.quad(g,f,v[0],v[2],v[1],v[1],plain(6),grey(.7),0,[0,1,0])}
 }
 function house(f,sg,out,w,depth,floors,opts={}){
  let tint=pick(tints),cols=Math.max(1,Math.round(w/3.3)),cw=w/cols,fh=3.25,h=floors*fh,y0=-.35
  let g=bake.geo(f.s),P=(a,y,c)=>[f.x+f.tx*a-f.tz*sg*c,f.y+y,f.z+f.tz*a+f.tx*sg*c]
  let Q=(a,b,c,d,uv,col,gl)=>sg>0?bake.quad(g,f,a,b,c,d,uv,col,gl):bake.quad(g,f,b,a,d,c,uv,col,gl)
  let front=out,shop=opts.shop,plate=opts.plate,near_=opts.near
  for(let c=0;c<cols;c++)for(let k=0;k<floors;k++){
   let a0=-w/2+c*cw,a1=a0+cw,lit=rnd()<(night?.42:.14),open=shop&&rnd()<.66
   let uv=k===0?(shop?cellUV(open?3+(rnd()*5|0):rnd()*3|0,2):cellUV(rnd()*3|0,2)):cellUV(rnd()*8|0,+lit)
   let set=k===0&&shop?1.5:0
   Q(P(a1,k?k*fh:y0,front+set),P(a0,k?k*fh:y0,front+set),P(a0,(k+1)*fh,front+set),P(a1,(k+1)*fh,front+set),uv,k?tint:white,k===0?2.2:1.05)
   if(k&&near_&&!quality.low&&rnd()<.5)bake.box(f,sg,a0+cw/2,k*fh+.12,front-.42,cw*.96,.16,.86,plain(2),tint,0,{skip:'b'}),bake.box(f,sg,a0+cw/2,k*fh+.62,front-.82,cw*.96,.9,.05,plain(pick([3,1])),grey(.75),0,{skip:'tu'})
  }
  // Arcade columns, side walls, parapet and rooftop.
  if(shop){for(let e of [-1,1])bake.box(f,sg,e*(w/2-.2),fh/2-.1,front+.25,.4,fh+.4,.5,plain(0),tint,0,{skip:'tu'});let c0=P(w/2,fh-.02,front),c1=P(-w/2,fh-.02,front),c2=P(-w/2,fh-.02,front+1.5),c3=P(w/2,fh-.02,front+1.5);Q(c3,c2,c1,c0,plain(1),white,0)}
  for(let e of [-1,1]){let a=P(e*w/2,y0,front),b=P(e*w/2,y0,front+depth),c=P(e*w/2,h+.9,front+depth),d=P(e*w/2,h+.9,front);e>0?Q(b,a,d,c,plain(rnd()<.5?1:0),tint,0):Q(a,b,c,d,plain(rnd()<.5?1:0),tint,0)}
  Q(P(-w/2,y0,front+depth),P(w/2,y0,front+depth),P(w/2,h+.9,front+depth),P(-w/2,h+.9,front+depth),plain(1),tint,0)
  Q(P(w/2,h,front),P(-w/2,h,front),P(-w/2,h+.9,front),P(w/2,h+.9,front),plain(1),tint,0)
  Q(P(-w/2,h+.5,front),P(-w/2,h+.5,front+depth),P(w/2,h+.5,front+depth),P(w/2,h+.5,front),plain(6),grey(.7),0)
  if(near_&&rnd()<.55)bake.box(f,sg,(rnd()-.5)*w*.4,h+2,front+depth*.6,2.6,3,2.6,plain(3),grey(.75))
  if(near_&&rnd()<.5){let a=(rnd()-.5)*w*.6;bake.box(f,sg,a,h+2.0,front+2.2,1.2,1.5,1.2,plain(4),[.8,.86,.9]);bake.box(f,sg,a,h+.9,front+2.2,1.0,.8,1.0,plain(5),white)}
  // Fascia, awning and blade sign.
  if(shop){
   let i=rnd()*16|0,uv=plate?signs.fascia(plate.i):[(i%4*512+4)/2048,1-(1536+(i>>2)*128+124)/2048,(i%4*512+508)/2048,1-(1536+(i>>2)*128+4)/2048],fw=Math.min(w-.4,6.4)
   let a=P(fw/2,fh+.15,front-.14),b=P(-fw/2,fh+.15,front-.14),c=P(-fw/2,fh+1.4,front-.14),d=P(fw/2,fh+1.4,front-.14)
   if(plate){let b_=bake.geo(f.s,'sign');sg>0?bake.quad(b_,f,a,b,c,d,uv,white,night?2.6:.8):bake.quad(b_,f,b,a,d,c,uv,white,night?2.6:.8)}
   else if(near_&&rnd()<.35)Q(a,b,c,d,uv,white,night?1.5:.5)
   else Q(a,b,c,d,plain(pick([1,3])),pick([[.55,.16,.12],[.18,.34,.30],[.62,.55,.42],[.22,.28,.38]]),0)
   bake.box(f,sg,0,fh+.77,front-.03,fw+.12,1.36,.18,plain(5),white,0,{skip:'fb'})
   if(near_&&rnd()<.55){let col=pick([[.65,.10,.06],[.06,.34,.27],[.75,.45,.08],[.10,.22,.45]]);Q(P(w/2-.2,fh-.45,front-1.5),P(-w/2+.2,fh-.45,front-1.5),P(-w/2+.2,fh+.1,front),P(w/2-.2,fh+.1,front),plain(3),col,0);Q(P(-w/2+.2,fh-.47,front-1.5),P(w/2-.2,fh-.47,front-1.5),P(w/2-.2,fh+.08,front),P(-w/2+.2,fh+.08,front),plain(3),col.map(v=>v*.6),0)}
   if(floors>1&&plate?.blade>=0){
    let suv=signs.blade(plate.blade),hh=Math.min(5.2,(floors-1)*2.6),y=fh+1.2+hh/2,sw=hh*.25,at=(rnd()<.5?-1:1)*(w/2-.5)
    for(let e of [-1,1]){let A=P(at+e*.13,y-hh/2,front-.25),B=P(at+e*.13,y-hh/2,front-.25-sw),D=P(at+e*.13,y+hh/2,front-.25),E=P(at+e*.13,y+hh/2,front-.25-sw);(e>0)===(sg>0)?bake.quad(bake.geo(f.s,'sign'),f,B,A,D,E,suv,white,night?3.2:1.1):bake.quad(bake.geo(f.s,'sign'),f,A,B,E,D,suv,white,night?3.2:1.1)}
    bake.box(f,sg,at,y,front-.25-sw/2,.24,hh+.1,sw+.1,plain(5),white,0,{skip:'lr'})
   }
  }
 }
 // Small temples stand at their mapped points and face the nearest street.
 const shrineAt=[]
 for(let [name,x,z] of temples){
  let home=plan.houses.find(q=>inside(x,z,q.p)),cx=home?home.cx:x,cz=home?home.cz:z,best=null
  if(home&&dropped.includes(home.hid))continue
  for(let q of plan.streets){let t=sat(((cx-q.ax)*q.dx+(cz-q.az)*q.dz)/q.len),px=q.ax+q.dx*t*q.len,pz=q.az+q.dz*t*q.len,d=Math.hypot(px-cx,pz-cz);if(!best||d<best.d)best={d,px,pz,half:q.half}}
  if(!best||best.d>75)continue
  let big=name==='配天宮',tx=(cx-best.px)/best.d,tz=(cz-best.pz)/best.d,size=big?1:home?Math.min(.62,Math.max(.36,Math.sqrt(Math.abs(home.p.reduce((s,q,i)=>{let r=home.p[(i+1)%home.p.length];return s+q[0]*r[1]-r[0]*q[1]},0))/2)/42)):.36
  let depth=24*size,n=track.near(cx,cz,60),back=Math.max(0,best.half+2.2+depth/2-best.d);cx+=tx*back;cz+=tz*back
  if(n&&track.near(cx,cz,60)?.d<track.wall+depth*.75)continue
  let f={x:cx,z:cz,y:groundAt(cx,cz),tx,tz,l:lightOf(cx,cz)};f.s=f.l.s;f.u=0
  if(!home&&!plan.fits(Object.assign({},f,{tx:-tz,tz:tx}),1,-depth/2,32*size,depth))continue
  plan.claim(Object.assign({},f,{tx:-tz,tz:tx}),1,-depth/2,34*size,depth);shrineAt.push({name,f,size})
 }
 // Grandstand first, then shophouses along the circuit, then along every nearby street.
 const seats=[]
 for(let sg of [-1,1])for(let s=-90;s<10;s+=4){let f=frame(s,0);if(plan.fits(f,sg,barrier+2.4,4,8.4,LAND.CAMPUS)){plan.claim(f,sg,barrier+2.4,4,8.4);seats.push([f,sg])}}
 for(let sg of [-1,1])plan.row(s=>frame(s,0),L,sg,barrier+2.25,true)
 for(let q of plan.streets)if(!q.own)for(let sg of [-1,1])plan.row(s=>{let x=q.ax+q.dx*s,z=q.az+q.dz*s,l=lightOf(x,z);return {x,z,y:groundAt(x,z),tx:q.dx,tz:q.dz,s:l.s,u:0,l}},q.len,sg,q.half+1.7,false)
 // Give each registered shop the frontage nearest to its map point.
 const wanted=shops.filter(p=>p[6]).map(p=>({name:p[0],x:p[1],z:p[2],d:track.near(p[1],p[2],115)?.d})).filter(p=>p.d!==undefined).sort((a,b)=>a.d-b.d),fascia=[],blades=[]
 const addSign=(text,kind)=>{if(fascia.length>=96)return -1;let i=fascia.findIndex(q=>q.text===text&&q.kind===kind);return i>=0?i:fascia.push({text,kind})-1}
 for(let m of mouths)if(m.name)m.sign=addSign(m.name,'street')
 for(let q of wanted){
  let best=null,bd=24;for(let l of plan.lots)if(!l.plate){let d=Math.hypot(l.cx-q.x,l.cz-q.z);if(d<bd){bd=d;best=l}}
  if(!best)continue
  let i=addSign(q.name);if(i<0)break
  best.plate={i,blade:blades.length<32&&/^[\u4e00-\u9fff]{2,7}$/.test(q.name)?blades.push(q.name)-1:-1};q.done=true
 }
 // Named public buildings carry their name on the wall that faces the race.
 const walls=[]
 for(let [name,x,z] of city.places){
  let home=plan.houses.find(q=>inside(x,z,q.p)&&!dropped.includes(q.hid));if(!home||temples.some(t=>t[0]===name))continue
  let best=null;home.p.forEach((a,i)=>{let b=home.p[(i+1)%home.p.length],len=Math.hypot(b[0]-a[0],b[1]-a[1]),n=track.near((a[0]+b[0])/2,(a[1]+b[1])/2,100);if(n&&len>6&&(!best||n.d-len*.3<best.k))best={k:n.d-len*.3,a,b,len}})
  let i=best?addSign(name,'place'):-1;if(i>=0)walls.push({...best,i,home})
 }
 const signs=signAtlas(fascia,blades,quality.low)
 materials.sign=dress(new T.MeshStandardMaterial({map:signs.map,emissiveMap:signs.map,emissive:0xffffff,roughness:.45,vertexColors:true}),{light:`outgoingLight+=totalEmissiveRadiance*(vGlow*uGlow-1.);`})
 for(let l of plan.lots)house(l.f,l.sg,l.out,l.w,l.depth,l.main?2+rnd()*2.9|0:2+rnd()*2.6|0,{shop:l.main||l.plate||l.d<60&&rnd()<.4,plate:l.plate,near:l.d<48})
 for(let {a,b,len,i,home} of walls){
  let mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2,dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len,nx=-dz,nz=dx;if((home.cx-mx)*nx+(home.cz-mz)*nz>0){nx=-nx;nz=-nz}
  // Right-hand axis seen from outside, so the name always reads left to right.
  let rx=nz,rz=-nx,w=Math.min(len-1,9),h=w/4,y=groundAt(mx,mz)+5.2,l=lightOf(mx,mz),q=(e,v)=>[mx+nx*.18+rx*e*w/2,y+v*h/2,mz+nz*.18+rz*e*w/2]
  bake.quad(bake.geo(l.s,'sign'),{l},q(-1,-1),q(1,-1),q(1,1),q(-1,1),signs.fascia(i),white,night?1.9:.6,[nx,0,nz])
 }
 // Green street plates at each mouth, readable from both directions.
 for(let m of mouths){
  let f=frame(m.i*ds-m.half-1.3,0),u=barrier+.75;bake.box(f,m.sg,0,1.9,u,.09,3.9,.09,plain(5),grey(1.7),0,{skip:'tu'})
  if(!(m.sign>=0))continue
  for(let e of [-1,1]){let P=(c,y)=>[f.x+f.tx*e*.06-f.tz*m.sg*c,f.y+y,f.z+f.tz*e*.06+f.tx*m.sg*c],near_=u-.15,far=u+2.05,left=e*m.sg<0?near_:far,right=e*m.sg<0?far:near_
   bake.quad(bake.geo(f.s,'sign'),f,P(left,3.25),P(right,3.25),P(right,3.80),P(left,3.80),signs.fascia(m.sign),white,night?1.0:.35,[f.tx*e,0,f.tz*e])}
 }
 // --- Street furniture
 const lampAt=[];for(let j=0;j<track.lamps;j++){
  let sg=j%2?1:-1,f=frame((j+.5)*track.lampGap,0),u=barrier+.75;lampAt.push(f)
  bake.box(f,sg,0,4,u,.13,8.2,.13,plain(5),grey(1.5),0,{skip:'tu'});bake.box(f,sg,0,8.0,u-1.0,.08,.09,2.2,plain(5),grey(1.5))
  bake.box(f,sg,0,7.93,u-1.9,.34,.10,.95,plain(5),grey(1.3),0,{skip:'u'})
  {let g=bake.geo(f.s),P=(a,c)=>[f.x+f.tx*a-f.tz*sg*c,f.y+7.87,f.z+f.tz*a+f.tx*sg*c],q=[P(-.14,u-2.3),P(.14,u-2.3),P(.14,u-1.5),P(-.14,u-1.5)];if(sg>0)q.reverse();bake.quad(g,f,...q,plain(7),look.lamp,night?26:id==='dusk'?9:0,[0,-1,0]);bake.quad(g,f,q[3],q[2],q[1],q[0],plain(7),look.lamp,night?8:3,[0,1,0])}
 }
 // Utility poles with sagging wires.
 {
  let wires=[],col=1
  for(let sg of [-1,1]){let prev=null;for(let s=12;s<L-10;s+=37){
   let f=frame(s,0),u=barrier+1.15
   if(plan.at(f.x-f.tz*sg*u,f.z+f.tx*sg*u)===LAND.ROAD){prev=null;continue}
   bake.box(f,sg,0,5,u,.26,10.6,.26,plain(2),grey(.75),0,{skip:'tu'});bake.box(f,sg,0,9.4,u,.1,.1,2.4,plain(5),white);bake.box(f,sg,0,8.6,u,.1,.1,1.8,plain(5),white)
   if(rnd()<.3)bake.box(f,sg,.35,7.4,u,.55,1.0,.55,plain(1),grey(.7))
   let now=[[-1.05,9.55],[0,9.6],[1.05,9.55],[-.7,8.7],[.7,8.7]].map(([a,h])=>[f.x-f.tz*sg*(u+a),f.y+h,f.z+f.tx*sg*(u+a)])
   if(prev)now.forEach((b,k)=>{let a=prev[k];for(let t=0;t<8;t++)for(let e of [t/8,(t+1)/8])wires.push(lerp(a[0],b[0],e),lerp(a[1],b[1],e)-3.2*e*(1-e),lerp(a[2],b[2],e))})
   prev=now
  }}
  let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(wires,3));let m=new T.LineSegments(g,new T.LineBasicMaterial({color:night?0x05070a:id==='dusk'?0x2a1b18:0x2c3338,transparent:true,opacity:.7}));m.frustumCulled=false;group.add(m)
 }
 // Vegetation cards.
 function card(f,sg,along,out,w,h,cell,tint,glow=0,yaw=0){
  let g=bake.geo(f.s,'leaf'),cx=f.x+f.tx*along-f.tz*sg*out,cz=f.z+f.tz*along+f.tx*sg*out,y=f.y-.1,uv=[cell[0]/4+.002,cell[1]?0.004:.504,(cell[0]+1)/4-.002,cell[1]?.496:.998]
  let dx=f.tx*Math.cos(yaw)-f.tz*Math.sin(yaw),dz=f.tz*Math.cos(yaw)+f.tx*Math.sin(yaw)
  bake.quad(g,f,[cx-dx*w/2,y,cz-dz*w/2],[cx+dx*w/2,y,cz+dz*w/2],[cx+dx*w/2,y+h,cz+dz*w/2],[cx-dx*w/2,y+h,cz-dz*w/2],uv,tint,glow,cell[1]?null:[0,1,0].map((v,i)=>i===1?.8:[(-dz)*.6*sg,0,dx*.6*sg][i]))
 }
 for(let sg of [-1,1])for(let s=3;s<L;s+=night?27:19){
  let f=frame(s+rnd()*6,0),out=barrier+1.05,x=f.x-f.tz*sg*out,z=f.z+f.tx*sg*out,far=plan.at(f.x-f.tz*sg*(out+2.4),f.z+f.tx*sg*(out+2.4));if(rnd()<.3||far===LAND.ROAD||(track.near(x,z,40)||{d:99}).d<wall+.7)continue
  let palm=!night&&far!==LAND.LOT&&rnd()<.4,h=palm?9+rnd()*3:4.4+rnd()*1.7,cell=palm?[2,0]:[rnd()*2|0,0],tint=grey(.85+rnd()*.35);for(let k=0;k<2;k++)card(f,sg,0,out,palm?h*.62:h*.9,h,cell,tint,0,k*1.57+rnd()*.5)
 }
 // School grounds, parks and leftover yards inside the blocks.
 for(let k=0,n=quality.low?1400:4200;k<n;k++){
  let i=rnd()*N|0,u=(rnd()<.5?-1:1)*(wall+4+rnd()*95),x=track.X[i]-track.TZ[i]*u,z=track.Z[i]+track.TX[i]*u,v=plan.at(x,z);if(!(v===LAND.CAMPUS||v===LAND.PARK||v===0&&rnd()<.5)||(track.near(x,z,60)||{d:99}).d<wall+3)continue
  let l=lightOf(x,z),f={x,z,y:groundAt(x,z),tx:track.TX[i],tz:track.TZ[i],s:l.s,u:0,l};if(!plan.fits(f,1,-2,4,4,v))continue
  plan.claim(f,1,-3.5,7,7);let palm=rnd()<(v?.35:.15),h=palm?9+rnd()*4:5+rnd()*4;for(let q=0;q<2;q++)card(f,1,0,0,palm?h*.62:h,h,palm?[2,0]:[rnd()*2|0,0],grey(.8+rnd()*.4),0,q*1.57+rnd())
 }
 // Crowd behind the fences at the start and at the corners.
 const stands=[]
 function crowd(s0,s1,sg){for(let s=s0;s<s1;s+=3.1){let f=frame(s,0);for(let r=0;r<2;r++)card(f,sg,r*1.5,barrier+.85+r*.75,3.25,2.35+r*.3,[rnd()*4|0,1],grey(night?.8:.95),night?.10:0)}}
 crowd(-110,50,1);crowd(-110,50,-1)
 for(let m of mouths)crowd(m.i*ds-m.half,m.i*ds+m.half,m.sg)
 for(let c of track.corners)if(Math.abs(c.k)>.016)crowd(c.a*ds-34,c.b*ds+14,-Math.sign(c.k))
 // Grandstand
 for(let [f,sg] of seats)for(let r=0;r<6;r++){let u=barrier+2.6+r*1.15;bake.box(f,sg,0,.6+r*.42,u+.6,4.02,1.2+r*.84,1.15,plain(2),grey(.72),0,{skip:'lru'});card(Object.assign({},f,{y:f.y+1.1+r*.84}),sg,0,u+.4,4.1,2.4,[rnd()*4|0,1],grey(night?.8:1),night?.10:0)}
 // Start gantry: truss, LED fascia and the five lamps.
 const gantry=frame(0,0),lampMat=[]
 for(let sg of [-1,1])for(let e of [-.45,.45])bake.box(gantry,sg,e,3.6,barrier+.9,.16,7.6,.16,plain(5),grey(1.8))
 for(let e of [-.5,.5])for(let h of [6.5,7.9])bake.box(gantry,1,e,h,0,.12,.12,2*barrier+1.8,plain(5),grey(1.8))
 for(let k=-9;k<=9;k++)bake.box(gantry,1,0,7.2,k*(barrier+.9)/9.5,1,.07,.07,plain(5),grey(1.6))
 for(let e of [-1,1]){let g=bake.geo(gantry.s,'board'),w=half*1.6,P=(c,y)=>[gantry.x+gantry.tx*e*.58-gantry.tz*c,gantry.y+y,gantry.z+gantry.tz*e*.58+gantry.tx*c],k=e<0?1:0,uv=boardUV(k);let q=[P(e*w/2,6.55),P(-e*w/2,6.55),P(-e*w/2,7.85),P(e*w/2,7.85)];bake.quad(g,gantry,q[0],q[1],q[2],q[3],uv,white,night?1.8:.7)}
 const lamps=[]
 for(let k=0;k<5;k++){let m=new T.Mesh(new T.SphereGeometry(.21,16,10),new T.MeshBasicMaterial({color:0x120202})),u=(k-2)*.72;m.position.set(gantry.x-gantry.tx*.62-gantry.tz*u,gantry.y+6.15,gantry.z-gantry.tz*.62+gantry.tx*u);group.add(m);lamps.push(m)}
 // --- Temple festival: a paifang and lantern canopy over the old street.
 const lanternAt=[],red=[.62,.055,.03],gold=[1,.62,.16],green=[.05,.36,.28]
 // Swallowtail roof built from strips along the span.
 function roof(f,cu,y,span,deep,lift,rise=1.25,mid=0){
   let n=22,g=bake.geo(f.s),P=(a,h,c)=>[f.x+f.tx*(a+mid)-f.tz*c,f.y+h,f.z+f.tz*(a+mid)+f.tx*c]
   let crv=t=>lift*Math.pow(Math.abs(t),3.4)
   for(let i=0;i<n;i++){let t0=i/n*2-1,t1=(i+1)/n*2-1,c0=cu+t0*span/2,c1=cu+t1*span/2,h0=y+crv(t0),h1=y+crv(t1),col=i%2?[.80,.24,.05]:[.70,.18,.04]
    for(let e of [-1,1]){let q=[P(e*deep,h0,c0),P(e*deep,h1,c1),P(0,h1+rise,c1),P(0,h0+rise,c0)];if(e<0)q=[q[1],q[0],q[3],q[2]];q=[q[1],q[0],q[3],q[2]];bake.quad(g,f,...q,plain(3),col,night?-.30:-.04);let r=[P(e*deep,h0-.22,c0),P(e*deep,h1-.22,c1),P(e*deep,h1,c1),P(e*deep,h0,c0)];if(e>0)r=[r[1],r[0],r[3],r[2]];bake.quad(g,f,...r,plain(7),gold,night?1.1:.35);let u=[P(e*deep,h0-.2,c0),P(e*deep,h1-.2,c1),P(0,h1-.2,c1),P(0,h0-.2,c0)];if(e>0)u=[u[1],u[0],u[3],u[2]];u=[u[1],u[0],u[3],u[2]];bake.quad(g,f,...u,plain(4),[.4,.05,.03],night?-.5:-.05)}
    bake.box(Object.assign({},f),1,mid,(h0+h1)/2+rise+.11,(c0+c1)/2,.34,.36+Math.abs(h1-h0),span/n+.03,plain(4),[.10,.45,.36],night?-.35:-.04)}
   for(let e of [-1,1]){let h=y+lift+rise+.35;bake.box(f,1,mid,h+.45,cu+e*span*.498,.16,1.3,.18,plain(4),gold,night?-.7:-.08);bake.box(f,1,mid,h+.95,cu+e*span*.53,.13,.24,1.0,plain(4),gold,night?-.7:-.08)}
   bake.box(f,1,mid,y+rise+.7,cu,.5,.9,.6,plain(7),[1,.35,.08],night?1.6:.4)
  }
 function paifang(s){
  let f=frame(s,0),W=barrier+.75
  for(let sg of [-1,1]){for(let u of [W,W+2.6]){bake.box(f,sg,0,u>W?3.2:4.3,u,.72,u>W?6.6:8.8,.72,plain(4),red,night?-.35:-.04);bake.box(f,sg,0,.35,u,1.05,.9,1.05,plain(2),grey(.9));bake.box(f,sg,0,u>W?6.3:8.4,u,.95,.3,.95,plain(4),gold,night?-.4:-.05)}
   bake.box(f,sg,0,5.4,W+1.3,.5,.75,2.6,plain(4),green,night?-.4:-.05)}
  bake.box(f,1,0,7.3,0,.62,.7,2*W,plain(4),green,night?-.4:-.05);bake.box(f,1,0,8.75,0,.7,.5,2*W+.6,plain(4),red,night?-.4:-.05);bake.box(f,1,0,8.02,0,.42,.85,2*W-.6,plain(4),[.9,.75,.5],night?-.3:-.05)
  for(let e of [-1,1]){bake.box(f,1,e*.36,8.02,0,.04,.92,7.4,plain(4),[.30,.02,.012],.3);
   for(let k=-13;k<=13;k++)bake.box(f,1,e*.38,7.02,k*W/13.5,.05,.14,.2,plain(7),gold,night?2.2:.5)}
  roof(f,0,9.05,2*W+3.2,2.0,1.25);for(let sg of [-1,1])roof(f,sg*(W+1.4),6.85,5.4,1.7,.85)
  let label=canvasTexture(1024,128,(c,w,h)=>{c.fillStyle='#4a0804';c.fillRect(0,0,w,h);c.strokeStyle='#ffc45a';c.lineWidth=8;c.strokeRect(6,6,w-12,h-12);c.fillStyle='#ffd27a';c.font='900 92px '+SERIF;c.textAlign='center';c.textBaseline='middle';c.fillText('朴 仔 腳 媽 祖 文 化 夜',w/2,h/2+4)})
  for(let e of [-1,1]){let m=new T.Mesh(new T.PlaneGeometry(7.2,.88),new T.MeshBasicMaterial({map:label,color:C(1,1,1).multiplyScalar(night?1.5:.8)}));m.position.set(f.x+f.tx*e*.40,f.y+8.02,f.z+f.tz*e*.40);m.rotation.y=Math.atan2(f.tx*e,f.tz*e);group.add(m)}
 }
 function lanterns(s0,s1,gap){for(let s=s0,j=0;s<s1;s+=gap,j++){let f=frame(s,0),n=quality.low?7:11;for(let k=0;k<n;k++){let t=k/(n-1)*2-1,u=t*(barrier+1.2),h=7.4-1.5*(1-t*t);lanternAt.push([f.x-f.tz*u,f.y+h,f.z+f.tx*u,(j+k)%4===0?1:0]);if(k<n-1){let t2=(k+1)/(n-1)*2-1,u2=t2*(barrier+1.2),h2=7.4-1.5*(1-t2*t2),g=bake.geo(f.s);bake.quad(g,f,[f.x-f.tz*u,f.y+h+.42,f.z+f.tx*u],[f.x-f.tz*u2,f.y+h2+.42,f.z+f.tx*u2],[f.x-f.tz*u2,f.y+h2+.45,f.z+f.tx*u2],[f.x-f.tz*u,f.y+h+.45,f.z+f.tx*u],plain(5),white)}}}}
 // Temple halls: t points from the street into the site. Negative glow marks floodlit surfaces.
 const flood=night?-.42:-.06
 for(let {name,f,size:k} of shrineAt){
  let hall=(mid,w,d,h,tiers)=>{
   bake.box(f,1,mid,.35,0,d*2+2.2,1.1,w,plain(2),grey(.85),flood*.5);bake.box(f,1,mid+1.4*k,h/2+.4,0,d*2-2.6*k,h,w-1.6,plain(1),[.70,.16,.09],flood)
   let n=Math.max(4,Math.round(w/4.2)&~1);for(let i=0;i<=n;i++){let c=-w/2+.6+(w-1.2)*i/n;bake.box(f,1,mid-d+.5,h/2+.4,c,.48,h,.48,plain(4),red,flood);if(i<n&&i!==n/2)lanternAt.push([f.x+f.tx*(mid-d+.2)-f.tz*(c+(w-1.2)/n/2),f.y+h-.75,f.z+f.tz*(mid-d+.2)+f.tx*(c+(w-1.2)/n/2),i%2])}
   bake.box(f,1,mid-d+.5,h-.1,0,.6,.9,w,plain(4),green,flood);bake.box(f,1,mid-d+.18,h-.1,0,.05,.12,w,plain(7),gold,night?1.6:.4)
   bake.box(f,1,mid-d+2.4*k+.7,h*.42+.4,0,.1,h*.8,w*.24,plain(7),[1,.50,.16],night?1.0:.25)
   for(let q=0;q<tiers;q++){let f_=1-q*.30;if(q)bake.box(f,1,mid,h+.9+q*2.3*k,0,d*1.1,2.2*k,w*f_-2,plain(4),[.72,.42,.14],flood);roof(f,0,h+.45+q*(2.5*k+.5),w*f_+2.4,d*(1-.22*q)+1.0,1.5*k+.35,1.9*k+.4,mid)}
  }
  hall(-6.5*k,31*k,4.2*k,4.6*k+1.6,size_(k));hall(5.5*k,27*k,6.2*k,6.4*k+1.8,2)
  let label=canvasTexture(512,160,(c,w,h)=>{c.fillStyle='#3a0603';c.fillRect(0,0,w,h);c.strokeStyle='#ffc45a';c.lineWidth=9;c.strokeRect(7,7,w-14,h-14);c.fillStyle='#ffd98c';let n=Math.min(6,name.length);c.font=`900 ${Math.min(112,440/n)}px `+SERIF;c.textAlign='center';c.textBaseline='middle';c.fillText(name.slice(0,6),w/2,h/2+5)})
  let m=new T.Mesh(new T.PlaneGeometry(6.4*k+1.4,2*k+.44),new T.MeshBasicMaterial({map:label,color:C(1,1,1).multiplyScalar(night?1.7:.85)})),a=-6.5*k-4.2*k+.1;m.position.set(f.x+f.tx*a,f.y+4.6*k+1.55,f.z+f.tz*a);m.rotation.y=Math.atan2(-f.tx,-f.tz);group.add(m)
 }
 function size_(k){return k>.8?2:1}
 const sAt=(x,z)=>(track.near(x,z,60)||{i:0}).i*ds,gate=s=>{for(let k=0;k<70;k+=2)for(let e of [-1,1]){let f=frame(s+e*k,0),ok=!cornerAt(f.i);for(let sg of [-1,1])for(let q of [-3,0,3])for(let o of [1.5,3.2,5])if(plan.at(f.x+f.tx*q-f.tz*sg*(barrier+o),f.z+f.tz*q+f.tx*sg*(barrier+o))===LAND.ROAD)ok=false;if(ok)return paifang(f.s)}}
 if(night){let a=sAt(2690,3904),b=sAt(2925,3706);lanterns(a,b,15);lanterns(L-190,L-20,18);lanterns(30,150,18);gate(b-70);gate(90)}
 else if(id==='dusk'){lanterns(20,170,17);gate(120)}
 let lanternMesh=null
 if(lanternAt.length){
  let prof=[];for(let i=0;i<=10;i++){let t=i/10;prof.push(new T.Vector2(.10+.30*Math.pow(Math.sin(Math.PI*t),.55),(t-.5)*.72))}
  lanternMesh=new T.InstancedMesh(new T.LatheGeometry(prof,12),new T.ShaderMaterial({uniforms:{uTime:shared.uTime,uGlow:{value:night?1:.55},uFogC:shared.uFogC,uDensity:shared.uDensity},
   vertexShader:'varying vec3 n,w;varying float y,k;uniform float uTime;void main(){vec4 p=instanceMatrix*vec4(position,1.);float s=sin(uTime*1.3+instanceMatrix[3].x*.4+instanceMatrix[3].z*.3)*.10;p.x+=s*(position.y-.4);p.z+=s*.6*(position.y-.4);w=p.xyz;n=normal;y=position.y;k=instanceColor.x;gl_Position=projectionMatrix*viewMatrix*p;}'.replace('varying float y,k;','varying float y,k;attribute vec3 instanceColor;'),
   fragmentShader:'varying vec3 n,w;varying float y,k;uniform float uGlow,uDensity;uniform vec3 uFogC;void main(){vec3 e=normalize(cameraPosition-w);float f=.35+.65*pow(max(0.,dot(normalize(n),e)),1.2);float rib=.82+.18*sin(y*70.);vec3 c=mix(vec3(2.6,.30,.09),vec3(2.7,1.45,.38),k)*f*rib;if(abs(y)>.31)c=vec3(.9,.5,.1)*.5;c=c*uGlow*1.35;float d=distance(cameraPosition,w);gl_FragColor=vec4(mix(c,uFogC,1.-exp(-pow(d*uDensity,1.25))),1.);}'}),lanternAt.length)
  // InstancedMesh supplies instanceColor through setColorAt.
  let o=new T.Object3D();lanternAt.forEach(([x,y,z,k],i)=>{o.position.set(x,y,z);o.scale.setScalar(k?1.15:1);o.updateMatrix();lanternMesh.setMatrixAt(i,o.matrix);lanternMesh.setColorAt(i,C(k,0,0))})
  lanternMesh.material.vertexShader=lanternMesh.material.vertexShader.replace('attribute vec3 instanceColor;','')
  lanternMesh.frustumCulled=false;group.add(lanternMesh)
 }
 bake.finish(materials,group,look.cast)
 return {group,roads,lamps,materials,gantry,atlas,stats:{lots:plan.lots.length,signs:wanted.filter(q=>q.done).length,shops:wanted.length,temples:shrineAt.map(q=>q.name),dropped:dropped.length,mapped:plan.houses.length,mouths:mouths.map(m=>m.name)},dispose(){group.traverse(m=>{m.geometry?.dispose?.();if(m.material?.map&&m.material.map!==atlas.map)m.material.map.dispose()});for(let t of Object.values(atlas))t.dispose();plants.dispose();boards.dispose();signs.map.dispose();for(let m of [...Object.values(materials),roadMat])m.dispose()}}
}
