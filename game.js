'use strict'
const $=id=>document.getElementById(id),T=THREE,V=T.Vector3,clamp=(x,a,b)=>Math.max(a,Math.min(x,b)),mix=(a,b,t)=>a+(b-a)*t
let seed=4215
function rnd(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
const route=O.path.map(([x,z])=>new V(x,0,z)),dist=[0]
route.slice(1).forEach((v,i)=>dist.push(dist[i]+v.distanceTo(route[i])))
const L=dist.at(-1)
function linear(a,t){t=clamp(t,0,a.length-1);let i=Math.min(a.length-2,Math.floor(t));return mix(a[i],a[i+1],t-i)}
function ground(x,z){
 let u=(x-D.x)/20,v=clamp((z-D.z)/20,0,D.a.length-1),j=Math.min(Math.floor(v),D.a.length-2)
 return mix(linear(D.a[j],u),linear(D.a[j+1],u),v-j)
}
function road(s){
 let i=1
 while(i<dist.length-1&&dist[i]<s)i++
 let p=route[i-1].clone().lerp(route[i],(s-dist[i-1])/(dist[i]-dist[i-1]))
 p.y=linear(D.profile,s/L*(D.profile.length-1))+.24
 return p
}
function direction(s,span=6){let v=road(s+span).sub(road(s-span));v.y=0;return v.normalize()}
function pos(s,side=0,y=0){let p=road(s),d=direction(s);return p.add(new V(-d.z*side,y,d.x*side))}
const scene=new T.Scene(),camera=new T.PerspectiveCamera(58,1,.08,1900)
let renderer
try{renderer=new T.WebGLRenderer({canvas:$('scene'),antialias:true,alpha:false})}catch(e){$('tip').textContent='請用支援 WebGL 的瀏覽器開啟，並啟用硬體加速。';throw e}
const fog=scene.fog=new T.Fog(0xfff4cf,80,1300),sky=new T.Mesh(new T.SphereGeometry(1500,32,20),new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,uniforms:{horizon:{value:fog.color},zenith:{value:new T.Color(0x68bfdb)}},
 vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'varying vec3 d;uniform vec3 horizon,zenith;void main(){vec3 v=normalize(d);float a=max(dot(v,normalize(vec3(.52,.27,1.))),0.);vec3 c=mix(horizon,zenith,smoothstep(-.04,.58,v.y));c+=vec3(1.,.76,.35)*(pow(a,45.)*.44+smoothstep(.9989,.999,a))*horizon.r;gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}'
}))
scene.add(sky)
const sun=new T.DirectionalLight(0xffedc7,2),ambient=new T.HemisphereLight(0xfffaf1,0xa9c1b5,1.6)
sun.position.set(-200,330,180);scene.add(sun,ambient)
const legacy=new T.Group();scene.add(legacy)
const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true})
let xyz=[],rgb=[]
function tri(a,b,c,col){
 let cc=new T.Color(col)
 for(const v of [a,b,c]){xyz.push(v.x,v.y,v.z);rgb.push(cc.r,cc.g,cc.b)}
}
function quad(a,b,c,d,col){tri(a,b,c,col);tri(a,c,d,col)}
function flush(){
 if(!xyz.length)return
 let geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geo.computeVertexNormals()
 legacy.add(new T.Mesh(geo,mat));xyz=[];rgb=[]
}
// Lower just the terrain beneath the smoothed road deck.
let grid=D.a.map((row,j)=>row.map((h,i)=>new V(D.x+i*20,h-.28,D.z+j*20)))
for(let s=-25;s<L+25;s+=5){
 let p=road(s),x=Math.round((p.x-D.x)/20),z=Math.round((p.z-D.z)/20)
 for(let j=z-2;j<=z+2;j++)for(let i=x-2;i<=x+2;i++){
  let v=grid[j][i],r=Math.hypot(p.x-v.x,p.z-v.z)
  if(r<34)v.y=Math.min(v.y,p.y-.38-Math.abs(road(s+20).y-road(s-20).y)*.6)
 }
}
for(let j=1;j<grid.length;j++){
 for(let i=1;i<grid[j].length;i++){
 let a=grid[j-1][i-1],b=grid[j][i-1],c=grid[j][i],d=grid[j-1][i]
 let color=new T.Color(0x98b465).lerp(new T.Color(0x265e4a),clamp((a.y-125)/125+Math.abs(a.y-c.y)*.04,0,1)).multiplyScalar(.89+rnd()*.15)
 quad(a,b,c,d,color)
 }
 if(j%36===0)flush()
}
flush()
const terrainOnly=legacy.children.slice()
function deck(s,t,a,b,y,col){quad(pos(s,a,y),pos(s,b,y),pos(t,b,y),pos(t,a,y),col)}
for(let s=-18;s<L+15;s+=3){
 let t=s+3
 deck(s,t,-4.65,4.65,-.05,0xaaa696)
 deck(s,t,-3.85,3.85,0,0x50595d)
 // Carry the opposing lanes under the traffic in the comparison view too.
 deck(s,t,-11.25,-4.05,0,0x50595d)
 deck(s,t,-4.36,-4.22,.018,0xffc253)
 deck(s,t,-11,-10.86,.018,0xfff8da)
 if(s%9===0)deck(s,t,-7.67,-7.53,.02,0xfffae6)
 deck(s,t,-3.53,-3.39,.018,0xffc253)
 deck(s,t,3.32,3.46,.018,0xfff8da)
 if(s%9===0)deck(s,t,-.07,.07,.02,0xfffae6)
 for(let k of [-1,1])quad(pos(s,4.65*k,-.05),pos(t,4.65*k,-.05),pos(t,4.65*k,-7),pos(s,4.65*k,-7),0x969483)
 if(s%300===0)flush()
}
flush()
for(let [id,type,pts] of O.roads){
 let w=type==='primary'?3.6:type==='service'?1.5:2.6
 for(let i=1;i<pts.length;i++){
  let [x,z]=pts[i-1],[X,Z]=pts[i],len=Math.hypot(X-x,Z-z)
  if(len<.1||len>900)continue
  let a=-(Z-z)/len*w,b=(X-x)/len*w
  function edge(u,k){let e=mix(x,X,u),n=mix(z,Z,u);return new V(e+a*k,ground(e,n)-.04,n+b*k)}
  let m=Math.ceil(len/9)
  for(let j=0;j<m;j++)quad(edge(j/m,-1),edge(j/m,1),edge((j+1)/m,1),edge((j+1)/m,-1),0x737878)
 }
}
flush()
const geoBox=new T.BoxGeometry(),ball=new T.DodecahedronGeometry(.5,0),cyl=new T.CylinderGeometry(.5,.5,1,9),batches=new Map(),temp=new T.Object3D()
function item(g,p,w,h,d,c,angle=0){
 temp.position.copy(p);temp.scale.set(w,h,d);temp.rotation.set(0,angle,0);temp.updateMatrix()
 if(!batches.has(g))batches.set(g,[])
 batches.get(g).push([temp.matrix.clone(),new T.Color(c)])
}
const groups=[]
function publish(){
 for(let [g,items] of batches){
 let m=new T.InstancedMesh(g,new T.MeshLambertMaterial({flatShading:true}),items.length)
 items.forEach(([a,c],i)=>{m.setMatrixAt(i,a);m.setColorAt(i,c)});m.computeBoundingSphere();groups.push(m);legacy.add(m)
 }
 batches.clear()
}
const houseIndex=legacy.children.length
for(let [id,pts] of O.houses){
 let y=Math.max(...pts.map(p=>ground(...p)))+4+Math.floor(rnd()*3)*3
 let poly=pts.map(([x,z])=>new T.Vector2(x,z)),vs=pts.map(([x,z])=>new V(x,y,z))
 for(let [i,j,k] of T.ShapeUtils.triangulateShape(poly,[]))tri(vs[i],vs[j],vs[k],rnd()>.4?0x739599:0xbf7154)
 for(let i=0;i<vs.length;i++){
 let a=vs[i],b=vs[(i+1)%vs.length],down=new V(0,-23,0)
 quad(a,b,b.clone().add(down),a.clone().add(down),0xe9d9b9)
 let n=Math.floor(a.distanceTo(b)/3)
 for(let j=0;j<n;j++){let p=a.clone().lerp(b,(j+.5)/n);p.y-=2;item(geoBox,p,1.6,1.5,.36,0x385a60,Math.atan2(a.z-b.z,b.x-a.x))}
 }
}
flush();publish()
const houseOnly=legacy.children.slice(houseIndex)
function tree(p,h){
 // A short painted shadow follows the slope near the trunk.

 let shade=0x658050
 let Y=p.y+.28
 for(let j=0;j<8;j++){
 let edge=i=>{let a=i*Math.PI/4,x=p.x+h*(.18+.34*Math.sin(a)),z=p.z+h*(-.22+.31*Math.cos(a));return new V(x,ground(x,z)-.14,z)}
 tri(new V(p.x,Y,p.z),edge(j),edge(j+1),shade)
 }

 let c=[0x407849,0x72984c,0x265e48,0x91ac4a,0x458262][Math.floor(rnd()*5)]
 item(cyl,p.clone().add(new V(0,h*.19,0)),h*.057,h*.97,h*.057,0x675641)
 item(ball,p.clone().add(new V(0,h*.76,0)),h*.73,h*.79,h*.74,c,rnd()*6)
 item(ball,p.clone().add(new V(h*.22,h*.65,.2)),h*.5,h*.56,h*.48,c)
}
function sign(s,off,label,color,w=3){
 let canvas=document.createElement('canvas');canvas.width=512;canvas.height=144
 let c=canvas.getContext('2d');c.fillStyle=color;c.fillRect(0,0,512,144);c.strokeStyle='white';c.lineWidth=5;c.strokeRect(7,7,498,130);c.fillStyle='white';c.font='bold 68px sans-serif';c.textAlign='center';c.fillText(label,256,96,466)
 let map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
 let mesh=new T.Mesh(new T.PlaneGeometry(w,w*.281),new T.MeshBasicMaterial({map,side:T.DoubleSide}))
 mesh.position.copy(pos(s,off,2.9));mesh.lookAt(pos(s-12,off,2.9));legacy.add(mesh)
 item(cyl,pos(s,off,1),.09,4,.09,0x788384)
}
for(let s=0;s<L;s+=6){
 if(s%420===0){publish();flush()}
 for(let k of [-1,1]){
 if(rnd()>.27){let p=pos(s,k*(k<0?17+rnd()*20:8+rnd()*16));p.y=ground(p.x,p.z)-.4;tree(p,4+rnd()*6)}
 let q=pos(s,k*(40+rnd()*125));q.y=ground(q.x,q.z);tree(q,8+rnd()*10)
 }
 let d=direction(s),ang=Math.atan2(d.x,d.z)
 if(s%18===0){
 item(geoBox,pos(s,4.12,.32),.14,1.35,.14,0xeee9d6,ang)
 item(geoBox,pos(s,4.12,.78),.16,.25,.16,0xe87e36,ang)
 }
 if(s%42===0){
 item(cyl,pos(s,-4,2.4),.13,8,.13,0x566567)
 item(geoBox,pos(s,-3.14,6.38),.17,.13,2,0x566567,ang+Math.PI/2)
 item(geoBox,pos(s,-2.29,6.31),.28,.16,.74,0x334346,ang)
 }
 if(s%600===0)sign(s+55,5.3,'↑  石門水庫','#156354',3.8)
}
publish();flush()
const stopStart=legacy.children.length
const stops=[[0,'出發營地'],...O.poi.map(p=>[p[3],p[1]]).sort((a,b)=>a[0]-b[0]),[1800,'林間營地'],[3600,'山腳營地'],[5000,'旅行營地'],[L,'環湖路口']]
for(let [s,label] of stops){
 sign(s+8,5.8,'P  '+label,'#236198',3.6)
 for(let j=-18;j<18;j+=3)deck(s+j,s+j+3,3.8,10,.01,0x949b97)
 let poi=O.poi.find(v=>v[1]===label)
 if(poi){
 let [x,z]=poi[2],y=ground(x,z)
 item(geoBox,new V(x,y+.2,z),10,5,7,0xe4e1c9);item(geoBox,new V(x,y+3,z),11,.6,8,0xe98346)
 }else if(s<L){
 item(new T.ConeGeometry(2.4,2.9,5),pos(s,8,1.39),1,1,1,0xea8743)
 }
}
publish();flush()
const stopMeshes=legacy.children.slice(stopStart)
const bike=new T.Group(),body=new T.Group();scene.add(bike);bike.add(body)
function part(g,x,y,z,w,h,d,c,rx=0,rz=0){
 let m=new T.Mesh(g,new T.MeshStandardMaterial({color:c,roughness:.67,flatShading:true}))
 m.position.set(x,y,z);m.scale.set(w,h,d);m.rotation.set(rx,0,rz);body.add(m);return m
}
const round=new T.SphereGeometry(.5,16,12),black=0x1d2c32,orange=0xee5b27
for(let z of [-.66,.66]){
 part(cyl,0,.29,z,.56,.17,.56,black,0,Math.PI/2)
 part(cyl,0,.29,z,.32,.18,.32,0x9ba8a6,0,Math.PI/2)
}
part(geoBox,0,.45,0,.52,.18,1.48,black)
part(round,0,.63,-.36,.71,.55,1.18,orange)
part(geoBox,0,.83,-.29,.55,.14,.92,black)
part(geoBox,0,.76,.57,.57,.91,.28,orange,.25)
part(geoBox,0,1.17,.6,.94,.08,.1,black)
part(geoBox,0,.56,-.94,.31,.16,.04,0xf5efe2,.18)
const tail=part(geoBox,0,.73,-.92,.42,.097,.065,0xeb2f21)
for(let k of [-1,1]){
 part(cyl,k*.39,1.31,.6,.028,.35,.028,black,0,-k*.36)
 part(round,k*.47,1.49,.6,.22,.13,.08,0xc1dedf)
 part(geoBox,k*.21,.73,.13,.18,.21,.64,black,.29)
 part(geoBox,k*.22,.57,.32,.15,.42,.17,black)
 part(geoBox,k*.22,.4,.36,.17,.12,.31,0xf5ebd7)
 part(round,k*.29,1.22,.24,.19,.2,.75,0xeaa635,.15)
}
part(round,0,1.19,-.025,.62,.86,.49,0xf5ad38,.15)
part(geoBox,0,1.2,-.285,.42,.51,.18,0x24514d,.15)
part(geoBox,0,1.2,-.389,.29,.065,.02,0xdbb075)
part(round,0,1.74,.07,.51,.51,.54,0xfff5d8)
part(round,0,1.72,.14,.522,.26,.47,black)
part(geoBox,0,1.75,-.194,.14,.048,.012,orange)
const shadow=new T.Mesh(new T.CircleGeometry(1,20),new T.MeshBasicMaterial({color:0x0b1d25,transparent:true,opacity:.4}))
shadow.rotation.x=-Math.PI/2;shadow.scale.set(.59,1.2,1);shadow.position.y=.045;bike.add(shadow)
const fresh=()=>({s:0,min:8*60,rain:false,fuel:83,water:82,food:85,energy:91,real:true,log:[],done:false})
let state=fresh(),speed=0,side=1.65,cruise=false,autoStop=null,lean=0,keys={},first=true,wet=0,last=0,elapsed=0,notice='',until=0
const fullSlot='ridepilot.tw4.01',studySlot='ridepilot.tw4.road03'
let slot=studySlot
const modal=$('modal'),km=s=>(s/1000).toFixed(2)+' km',clock=()=>{
 let m=Math.floor(state.min);return 'D'+(1+Math.floor(m/1440))+' '+[Math.floor(m/60)%24,m%60].map(v=>String(v).padStart(2,'0')).join(':')
}
function message(s,t=3){notice=s;until=elapsed+t}
function log(s){state.log.unshift(clock()+'　'+km(state.s)+'　'+s);state.log=state.log.slice(0,50)}
function save(){
 try{localStorage.setItem(slot,JSON.stringify(state));return true}catch{return false}
}
function load(key=slot){
 try{let d=JSON.parse(localStorage.getItem(key));if(d&&Number.isFinite(d.s)&&d.s>=0&&d.s<=L&&Array.isArray(d.log))return d}catch{}
}
function resetMotion(){trafficReset(state.s);lean=0;speed=0;cruise=false;autoStop=null;side=1.65;keys={};wet=+state.rain}
function near(){return stops.find(([s])=>Math.abs(state.s-s)<18)}
function next(){return stops.find(([s])=>s>state.s+1)||stops.at(-1)}
function cruiseToggle(){cruise=!cruise;autoStop=null;message(cruise?'巡航開啟 · 按 E 自動停靠下一站':'已解除巡航')}
function dock(){
 if(state.done){station();return}
 if(speed<.12&&near()&&!cruise){speed=0;cruise=false;autoStop=null;station();return}
 if(autoStop){autoStop=null;cruise=false;message('已取消停靠');return}
 autoStop=stops.find(([s])=>s-state.s>speed*speed/5+1)||stops.at(-1)
 cruise=true
}
function weather(){state.rain=!state.rain;log(state.rain?'開始下雨':'轉晴');message(state.rain?'雨天視線受限，請提早煞車':'已轉晴，路面將逐漸乾燥')}
function show(title,html){
 keys={};$('title').textContent=title;$('details').innerHTML=html
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}
function action(id,f){$(id).onclick=f}
function resume(){modal.close();last=performance.now()}
function refresh(){
 $('weather').textContent=state.rain?'☂ 雨':'☀ 晴'
 $('time').textContent=clock()
 $('street').textContent=O.stages.filter(v=>v[2]<=state.s).at(-1)[1]
 $('speed').textContent=Math.round(speed*3.6)
 $('speedbar').style.width=Math.min(100,speed*6)+'%'
 $('miles').textContent=km(state.s)
 $('height').textContent='海拔 '+Math.round(road(state.s).y)+' m'
 $('stats').innerHTML=state.real?['油','水','飽','力'].map((v,i)=>'<span>'+v+' <b>'+Math.round(state[['fuel','water','food','energy'][i]])+'</b></span>').join(''):'觀光模式　・　無消耗'
 $('cruise').classList.toggle('on',cruise)
 $('stop').classList.toggle('on',!!autoStop)
 $('remain').textContent='剩 '+km(L-state.s)
 let hint=autoStop?'自動停靠 '+autoStop[1]+'　'+Math.max(0,Math.round(autoStop[0]-state.s))+' m':elapsed<until?notice:
 speed<.1&&near()?(state.done?'已抵達環湖路口 · E 查看旅程':'點巡航出發　·　停靠 '+near()[1]):
 next()[0]-state.s<180?'前方 '+Math.round(next()[0]-state.s)+' m　'+next()[1]+'　·　E 停靠':state.real&&Math.min(state.energy,state.food,state.water)<22?'建議按 E 至下一站休息補給':''
 $('tip').textContent=hint
 map(false);profile()
}
function menu(){
 show('旅程暫停',`<p>大溪 · ${slot===fullSlot?'全程':'擬真試騎'}　${km(state.s)} / ${km(L)}</p>
 <div class="row wrap"><button class="green" id="back">繼續試跑</button><button id="save">存檔</button><button id="restore">讀檔</button><button id="diary">日誌</button><button id="view">切換為${first?'追尾':'第一人稱'}</button><button id="bars">車把：${cockpitOn?"顯示":"隱藏"}</button><button id="studyStart">康莊路試騎</button><button id="reset">全程重跑</button></div>
 <div id="result" class="sub"></div>
 <div class="row modes"><button class="${state.real?'green':''}" id="real">寫實環島</button><button class="${state.real?'':'green'}" id="easy">輕鬆觀光</button></div>
 <p>V 切換渲染，H 收合儀表。整條路線都可選擬真，按「原版」才會切回簡化場景。視角和車把獨立切換。車流、行人為模擬。按「全程起點」可從瑞安路二段出發，或讀取舊版全程存檔。試騎與全程分開存檔。W 加速，S 或空白鍵煞車，A／D 在南向車道內左右移動。彎道有轉向輔助。C 巡航，E 自動前往下一個能煞停的據點，再按可取消。點天氣按鈕可切換晴雨。</p>
 <p>寫實模式會消耗油量、水分、飽足與體力，數值偏低會減速。營地可過夜。這段短途測試使用加快的時間與消耗率。觀光模式免消耗。</p>
 <p class="hint warn">V1 早期測試 · 未查證機車通行與停車規定，支路不開放。請勿當作導航。存檔只留在目前瀏覽器，停靠會自動覆蓋存檔。</p>
 <button id="credits">資料來源與重建說明</button>`)
 action('studyStart',()=>{startStudy();resume();render()});action('back',resume);action('save',()=>{$('result').textContent=save()?'已存入本機 · '+clock():'目前瀏覽器不允許存檔'})
 action('restore',()=>{if(load()){state=load();resetMotion();resume();refresh();render();message('已返回上次存檔')}else $('result').textContent='沒有可用的存檔'})
 action('reset',()=>{show('重新出發？','<p>目前進度將重設，下次停靠會覆蓋舊檔。</p><button id="yes">從瑞安路出發</button> <button id="no">取消</button>');action('yes',()=>{beginFull(fresh())});action('no',menu)})
 action('real',()=>{state.real=true;menu()});action('easy',()=>{state.real=false;menu()})
 action('bars',()=>{cockpitOn=!cockpitOn;resume();render()});action('view',()=>{first=!first;resume();render()});action('diary',diary)
 action('credits',()=>{show('資料與授權',`<h3>道路和地物</h3><p><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a> · <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener">ODbL 1.0</a>。<a href="https://github.com/joehou45/RidePilot/blob/main/osm.json" target="_blank" rel="noopener">取得本版 OSM 衍生資料</a>。Geofabrik 台灣 2026-12-21 快照。保留南向中心線、沿線支路與 ${O.houses.length} 棟建築輪廓。便利商店及加油站位置採圖資，商品、外觀和服務均為模擬。</p><h3>高程</h3><p>此處使用了內政部地政司 2026 年版<a target="_blank" rel="noopener" href="https://data.gov.tw/dataset/178729">全臺灣20公尺網格數值地形模型DTM資料</a>，此開放資料依政府資料開放授權條款 (Open Government Data License) 進行公眾釋出，使用者於遵守本條款各項規定之前提下，得利用之。<a target="_blank" rel="noopener" href="https://data.gov.tw/license">政府資料開放授權條款第1版</a>。桃園 12 幅 DEM，原始資料為 2021 年，經裁切、內插、平滑與橋段修正。下載欄有 DSM 標記，尚未獨立確認裸地分類。</p><p>車道寬度、植栽、營地、停靠區、天氣與建物高度均為模擬。無即時交通功能。Three.js r160 · MIT。</p><button id="return">返回</button>`);action('return',menu)})
}
function diary(){
 show('旅行日誌','<p>'+clock()+'　'+km(state.s)+'</p><button id="return">回旅程</button><div id="entries"></div>')
 action('return',menu)
 for(let e of state.log.length?state.log:['尚未停靠，按 E 前往下一站。']){
 let v=document.createElement('div');v.className='logline';v.textContent=e;$('entries').append(v)
 }
}
function station(feedback=''){
 let [s,label]=near(),poi=O.poi.find(p=>p[1]===label),rest=!poi
 show(label,`<p>${clock()}　${km(state.s)}　${state.done?'已完成南向試跑':''}</p><p class="hint">${poi?'OSM 點位距路線約 '+poi[4]+' 公尺，停靠區、商品及營業狀態為模擬。':'模擬休息點 · 不代表實際可停車或露營。'}</p>
 <p>油量 ${Math.round(state.fuel)}　水分 ${Math.round(state.water)}　飽足 ${Math.round(state.food)}　體力 ${Math.round(state.energy)}</p>
 <div class="row wrap">${rest?'<button id="sleep">睡 8 小時</button><button id="snack">用隨身乾糧和水</button>':label==='便利商店'?'<button id="eat">吃飯糰</button><button id="drink">喝水</button>':'<button id="fuel">加滿油</button>'}<button id="rest">休息 20 分鐘</button><button id="diary">日誌</button></div>
 <p class="sub">${feedback}　${save()?'進度已存檔':'瀏覽器未允許存檔'}</p><button id="go" class="green">${state.done?'查看旅程':'回到車上'}</button>`)
 function service(id,desc,minutes,fn){action(id,()=>{state.min+=minutes;fn();log(desc);station(desc)})}
 service('rest','已短休',20,()=>state.energy=Math.min(100,state.energy+22))
 if(rest){
 service('sleep','已睡 8 小時',480,()=>{state.energy=100;if(state.real){state.food=Math.max(0,state.food-12);state.water=Math.max(0,state.water-16)}})
 service('snack','已補充乾糧與水',5,()=>{state.food=state.water=100})
 }else if(label==='便利商店'){
 service('eat','已吃飯糰',5,()=>state.food=100);service('drink','已喝水',1,()=>state.water=100)
 }else service('fuel','油箱已滿',3,()=>state.fuel=100)
 action('go',state.done?menu:resume);action('diary',diary)
}
function resizeCanvas(el){
 let r=el.getBoundingClientRect(),k=Math.min(2,devicePixelRatio)
 el.width=Math.round(r.width*k);el.height=Math.round(r.height*k)
 let c=el.getContext('2d');c.scale(k,k);return c
}
function map(full){
 let el=$(full?'longmap':'map'),w=el.clientWidth,h=el.clientHeight,c=el.getContext('2d')
 if(full)c=resizeCanvas(el)
 let p=road(state.s),scale=full?(h-43)/4600:w/510
 c.fillStyle='#e7edda';c.fillRect(0,0,w,h)
 c.save();c.translate(w/2,full?h/2:h*.63)
 if(!full){let d=direction(state.s);c.rotate(Math.atan2(d.x,-d.z)*-1)}
 c.scale(scale,scale);c.translate(full?1060:-p.x,full?-2390:-p.z)
 function line(pts,color,size){c.beginPath();for(let [x,z] of pts)c.lineTo(x,z);c.lineWidth=size/scale;c.strokeStyle=color;c.lineJoin='round';c.stroke()}
 if(!full){
 for(let [id,t,pts] of O.roads)line(pts,'#fffdf7',t==='primary'?4:2)
 const houseIndex=legacy.children.length
for(let [id,pts] of O.houses){line(pts,'#c3cfbb',1);c.fillStyle='#c3cfbb';c.fill()}
 }
 line(O.path,'white',8);line(O.path,'#287568',4)
 for(let [s,label] of stops){let q=road(s);c.fillStyle='#f38547';c.beginPath();c.arc(q.x,q.z,3/scale,0,7);c.fill()
 if(full){c.save();c.translate(q.x,q.z);c.scale(1/scale,1/scale);c.fillStyle='#153f37';c.font='12px sans-serif';let idx=stops.findIndex(a=>a[0]===s);c.fillText(label,idx<3?-65:9,idx===2?12:idx===0?-6:3);c.restore()}}
 c.translate(p.x,p.z);c.scale(1/scale,1/scale)
 if(full){let d=direction(state.s);c.rotate(Math.atan2(d.x,-d.z))}
 c.beginPath();c.moveTo(0,-11);c.lineTo(8,9);c.lineTo(0,5);c.lineTo(-8,9);c.closePath();c.lineWidth=3;c.strokeStyle='white';c.stroke();c.fillStyle='#153f37';c.fill();c.restore()
}
function profile(){
 let el=$('plot'),w=el.clientWidth,h=el.clientHeight,c=el.getContext('2d')
 c.clearRect(0,0,w,h);c.beginPath()
 let y=v=>h-4-(v-130)*(h-9)/26
 D.profile.forEach((v,i)=>c.lineTo(w*i/(D.profile.length-1),y(v)))
 c.strokeStyle='#297262';c.lineWidth=1.7;c.stroke();c.lineTo(w,h);c.lineTo(0,h);c.fillStyle='#a9d4b475';c.fill()
 c.beginPath();c.arc(4+(w-8)*state.s/L,y(road(state.s).y),4,0,7);c.fillStyle='#fa763c';c.fill()
}
action('mini',()=>{show('台 4 線 · 南向','<canvas id="longmap"></canvas><p>北方朝上 · 瑞安路二段至環湖路口，約 5.77 公里。橘點為模擬停靠區。</p><div class="logline">下一站　'+next()[1]+'　'+km(next()[0]-state.s)+'</div><button class="green" id="nav">繼續</button>');map(true);action('nav',resume)})
action('weather',weather);action('stop',dock);action('cruise',cruiseToggle);action('close',resume);action('pause',menu)
const key=k=>({' ':'s',arrowup:'w',arrowdown:'s',arrowleft:'a',arrowright:'d'}[k.toLowerCase()]||k.toLowerCase())
onkeydown=e=>{
 if(modal.open||e.metaKey||e.ctrlKey||e.altKey)return
 let k=key(e.key)
 if('wasdec'.includes(k)||k==='escape')e.preventDefault()
 if(e.repeat)return
 if(k==="v"){flip();return}
 if(k==='b'){cockpitOn=!cockpitOn;render();return}
 if(k==="h"){hideDisplay();return}
 keys[k]=true
 if(k==='c')cruiseToggle();if(k==='e')dock();if(k==='escape')menu()
}
onkeyup=e=>keys[key(e.key)]=false
onblur=()=>{keys={};if(speed>0&&!modal.open)menu()}
document.querySelectorAll('[data-k]').forEach(el=>{
 el.onpointerdown=e=>{try{el.setPointerCapture(e.pointerId)}catch{} keys[el.dataset.k]=true;el.classList.add('pressed')}
 el.onlostpointercapture=el.onpointercancel=el.onpointerup=()=>{keys[el.dataset.k]=false;el.classList.remove('pressed')}
 el.oncontextmenu=e=>e.preventDefault()
})
function simulate(dt){
 advanceTraffic(dt)
 elapsed+=dt
 wet=clamp(wet+dt*(state.rain?.48:-.032),0,1)
 if(state.done){cruise=false;autoStop=null;return}
 if(keys.s){cruise=false;autoStop=null}
 let steer=Number(!!keys.d)-Number(!!keys.a)
 side=clamp(side+steer*dt*Math.min(2.3,speed),-2.85,2.85)
 let grade=(road(state.s+5).y-road(state.s-5).y)/10
 let limit=(state.real&&Math.min(state.water,state.energy,state.food)<20?9:16)-2*wet
 let target=autoStop?Math.min(12,Math.sqrt(5*Math.max(0,autoStop[0]-state.s))):keys.w?limit:cruise?11.5:0
 target=Math.min(target,limit,followingSpeed())
 if(state.real&&state.fuel<=0)target=0
 let acc=clamp(3.9-grade*8,2,5)
 speed=keys.s?Math.max(0,speed-(7-3.4*wet)*dt):clamp(target,Math.max(0,speed-dt*(autoStop?4.4:1.7)),speed+acc*dt)
 speed=Math.min(speed,safeSpeed(dt))
 let ds=Math.min(L-state.s,speed*dt)
 if(autoStop)ds=Math.min(ds,autoStop[0]-state.s)
 state.s+=ds;state.min+=ds*.055
 if(state.real){for(let [k,rate] of Object.entries({fuel:.011,energy:.014,food:.011,water:.014}))state[k]=Math.max(0,state[k]-ds*rate)}
 if(L-state.s<.05||(autoStop&&autoStop[0]-state.s<.05)){
 state.s=autoStop?autoStop[0]:L;state.done=state.s===L;speed=0;keys={};cruise=false;autoStop=null;lean=0;log('抵達'+near()[1]);station()
 }
 lean=mix(lean,steer*.13+clamp(direction(state.s).cross(direction(state.s+10)).y*speed*.13,-.25,.25),1-Math.exp(-dt*6))
}

function render(){
 let s=state.s,d=direction(s),p=pos(s,side,.04),yaw=Math.atan2(d.x,d.z),slope=Math.atan((road(s+2).y-road(s-2).y)/4)
 bike.position.copy(p);bike.rotation.set(-slope,yaw,0,'YXZ');body.rotation.z=lean;bike.visible=!first
 tail.material.emissive.setHex(keys.s?0xff2906:0x7d1100)
 if(first){
  // Road height at the actual eye station, with a locally filtered slope.
  const eyeS=Math.min(s+.18,L),eye=pos(eyeS,side,1.39)
  let dir=direction(eyeS+1.7,7)
  let slope=(road(eyeS+5).y-road(eyeS-5).y)/10
  let roll=clamp(lean*.31,-.065,.065)
  camera.position.copy(eye)
  camera.lookAt(eye.clone().add(dir))
  camera.rotateX(Math.atan(slope)-.073)
  camera.rotateZ(roll)
 }else{
  camera.position.copy(p).addScaledVector(direction(s+1,13),innerWidth<innerHeight?-7.8:-7.45)
  camera.position.y+=3.18
  camera.lookAt(pos(s+13,side*.86,.68))
 }
 sky.position.copy(camera.position)
 drawTraffic(s);drawCockpit()
 let hour=state.min/60%24,day=clamp(Math.min(hour-5.5,18.7-hour),0,1),storm=state.rain
 fog.color.setHex(storm?0xbacbd2:0xfff2ce).lerp(new T.Color(0x253b55),1-day)
 sky.material.uniforms.zenith.value.setHex(storm?0x648096:0x60b9e1).lerp(new T.Color(0x091730),1-day)
 fog.far=storm?235:day*980+375;fog.near=storm?8:65
 ambient.intensity=(storm?1.15:1.58)*(.36+.64*day);sun.intensity=(storm?.38:2.05)*day
 sun.color.setHex(hour>16&&hour<19?0xffb271:0xfff1d7)
 $('rain').style.opacity=storm?1:0
 if(storm){
 let c=$('rain').getContext('2d');c.clearRect(0,0,innerWidth,innerHeight);c.beginPath()
 for(let i=0;i<240;i++){let f=Math.sin(i*561.19)*.5+.5,y=(elapsed*(430+f*310)+i*i*73.1)%innerHeight,x=((Math.sin(45.66*i)*483.33+512)*innerWidth-y*.12)%innerWidth;c.moveTo(x,y);c.lineTo(x-1-f*1.4,y+5+f*10)}
 c.strokeStyle='#e9faff53';c.stroke()
 }
 for(let m of groups)m.visible=m.boundingSphere.distanceToPoint(p)<(storm?250:590)
 studyRender(s,day,storm);renderer.render(scene,camera)
}
function resizeGame(){
 bottomInset=parseFloat(getComputedStyle(document.body).getPropertyValue('--bot'))||0
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
 renderer.setPixelRatio(Math.min(devicePixelRatio,matchMedia('(pointer:coarse)').matches?1.12:1.6));renderer.setSize(innerWidth,innerHeight,false)
 for(let id of ['map','plot','rain'])resizeCanvas($(id))
 refresh();render()
}
let tick=0,previousFrame=""
function animate(t){
 let dt=clamp((t-last)/1000,0,.12);last=t
 if(!modal.open){
 for(let i=0;i<4&&!modal.open;i++)simulate(dt/4)
 let frame=[state.s,state.min,first,keys.s,side,state.rain].join()
 if(state.rain||frame!==previousFrame||wet>0||t-tick>100){render();previousFrame=frame}
 if(t-tick>100){refresh();tick=t}
 }
 requestAnimationFrame(animate)
}
