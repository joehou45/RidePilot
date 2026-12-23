// Screens, race flow, cameras and the frame loop.
const gp$=id=>document.getElementById(id),root_=gp$('gp'),SAVE='driftway.gp.01'
const save={ver:2,cash:3000,cars:['gt'],car:'gt',paint:{gt:0,rally:1,hyper:6},style:{gt:1,rally:4,hyper:2},up:{},medal:{},best:{},ghost:{},set:{music:.7,sfx:.9,guide:1,diff:1,mode:'race',track:'night',quality:0,assist:-1,auto:-1}}
try{let s=JSON.parse(localStorage.getItem(SAVE));if(s){
  // Version 2 moved every circuit into the town centre, so records from the old layouts no longer apply.
  if(s.ver!==2)Object.assign(s,{ver:2,medal:{},best:{},ghost:{}})
  Object.assign(save,s,{set:{...save.set,...s.set}})}}catch{}
const store=()=>{try{localStorage.setItem(SAVE,JSON.stringify(save))}catch{}}
const MODES={race:'競速',time:'計時',drift:'甩尾'},UPS={engine:'引擎',grip:'抓地',nos:'氮氣'},STYLES=['素面','雙線','斜紋','腰帶','漸層']
const DRIFT_GOAL={night:[1200,3000,6000],dusk:[2000,4500,8500],dawn:[2500,5500,10000]}
const BEST_GOAL={night:[58,52,48.5],dusk:[53,47.5,44],dawn:[55,49.5,46]}
const touch=matchMedia('(pointer:coarse)').matches,clockText=t=>isFinite(t)?`${Math.floor(t/60)}:${(t%60).toFixed(2).padStart(5,'0')}`:'–:––.––'
const setting={get assist(){return save.set.assist<0?touch:!!save.set.assist},get auto(){return save.set.auto<0?touch:!!save.set.auto}}
let on=false,screen='load',R,view,post,audio,track,scenery,world,sky,sunLight,hemi,fx,race,carViews=[],wheels,look,quality,envRT,mirrorRT,cubeRT,cubeCam,mirrorCam,camera_,effects={},raf=0
let camMode=0,camYaw=0,camPos=new V3(),camLook=new V3(),camFov=60,shake=0,orbit={a:.7,e:.16,r:6.4},shot=0,intro=0,photo=false,back=false,frameNo=0,scale=1,slow=0,lastT=0,cubeFace=0,prevEye=new V3(),backTo='home',sayT=0,endT=0,stuck=0
const keys=new Set(),pads={steer:0,brake:0,hand:0,nos:0,steering:false}
function show(s){screen=s;root_.dataset.screen=s;root_.classList.toggle('gpIntro',s==='hud'&&intro>0);root_.classList.toggle('gpTouchOn',touch&&s==='hud')}
function chooseQuality(){
 let mobile=touch&&Math.min(innerWidth,innerHeight)<900,level=save.set.quality||(mobile?1:3)
 quality={level,low:level===1,samples:level===1?0:4,dpr:Math.min(devicePixelRatio||1,[0,1,1.1,1.5][level]),mirror:level===1?.30:level===2?.42:.55,cube:level>1,rivals:level===1?5:7}
}
function resizeView(){
 if(!R)return
 let w=innerWidth,h=innerHeight;R.setPixelRatio(quality.dpr*scale);R.setSize(w,h,false)
 let pw=Math.floor(w*quality.dpr*scale),ph=Math.floor(h*quality.dpr*scale);post.size(pw,ph,quality.samples);mirrorRT.setSize(Math.max(64,pw*quality.mirror|0),Math.max(64,ph*quality.mirror|0))
 camera_.aspect=w/h;camera_.updateProjectionMatrix()
}
function startRenderer(){
 if(R)return
 chooseQuality()
 R=new T.WebGLRenderer({canvas:gp$('gpView'),antialias:false,alpha:false,powerPreference:'high-performance',stencil:false})
 R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;R.shadowMap.autoUpdate=false;R.toneMapping=T.NoToneMapping;R.info.autoReset=false
 post=makePost(R);camera_=new T.PerspectiveCamera(60,1,.12,1500);mirrorCam=new T.PerspectiveCamera()
 mirrorRT=new T.WebGLRenderTarget(64,64,{type:T.HalfFloatType});shared.uMirror.value=mirrorRT.texture
 cubeRT=new T.WebGLCubeRenderTarget(160,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});cubeCam=new T.CubeCamera(.4,240,cubeRT);shared.uCube.value=cubeRT.texture
 let rnd=dice(9)
 shared.uNoise.value=canvasTexture(512,512,(c,w)=>{
  let im=c.createImageData(w,w),sum=[new Float32Array(w*w),new Float32Array(w*w)]
  for(let o of [0,1])for(let n of o?[4,8,16,32]:[32,64,128,256]){let g=Float32Array.from({length:n*n},()=>rnd()-.5),q=(x,y)=>g[y%n*n+x%n];for(let i=0;i<w*w;i++){let u=i%w*n/w,v=Math.floor(i/w)*n/w,x=u|0,y=v|0,a=smooth(0,1,u-x),b=smooth(0,1,v-y);sum[o][i]+=lerp(lerp(q(x,y),q(x+1,y),a),lerp(q(x,y+1),q(x+1,y+1),a),b)*(o?(4/n)**.7:.7)}}
  for(let i=0;i<w*w;i++){let a=128+sum[0][i]*150,b=128+sum[1][i]*165;im.data.set([a*.6+rnd()*102,b,128+(sum[1][(i+w*97+211)%(w*w)])*165,255],i*4)}c.putImageData(im,0,0)
 },{srgb:false,repeat:true})
}
const wait=()=>new Promise(r=>setTimeout(r,30))
async function loadTrack(id){
 if(track?.id===id&&scenery)return
 show('load');let def=TRACKS[id],bar=gp$('gpBar').firstChild
 gp$('gpLoadName').textContent=def.name;gp$('gpLoadTip').textContent=def.blurb;bar.style.width='12%'
 await wait();await wait()
 if(document.fonts)await Promise.all([document.fonts.load('italic 800 40px "GP Display"'),document.fonts.load('900 40px "GP Han"','朴子')]).catch(()=>{})
 clearRace();scenery?.dispose();envRT?.dispose()
 track=makeTrack(id);look=LOOKS[id];bar.style.width='30%';await wait()
 world=new T.Scene();sky=makeSky();world.add(sky);sky.material.uniforms.uKind.value=look.sky
 let sd=shared.uSunDir.value.set(...look.sun).normalize()
 shared.uLampGap.value=track.lampGap;shared.uLampU.value=track.wall-1.0;shared.uLampC.value.set(...look.lamp).multiplyScalar(look.lampPower);shared.uFogC.value.set(...look.fog);shared.uFogS.value.set(...look.fogSun);shared.uDensity.value=look.density;shared.uWet.value=look.wet;shared.uGlow.value=look.glow
 sunLight=new T.DirectionalLight(C(...look.sunC),1);sunLight.castShadow=look.cast;sunLight.shadow.mapSize.setScalar(quality.low?1024:2048);let sc=sunLight.shadow.camera;sc.left=sc.bottom=-52;sc.right=sc.top=52;sc.near=1;sc.far=260;sunLight.shadow.bias=-.0006;sunLight.shadow.normalBias=.06
 hemi=new T.HemisphereLight(C(...look.hemiA),C(...look.hemiB),2.2);world.add(sunLight,sunLight.target,hemi)
 scenery=buildScenery(track,quality);world.add(scenery.group);bar.style.width='70%';await wait()
 fx=makeEffects(world,quality);fx.setRain(!!look.rain)
 // Image-based light from the same sky, with street lamps added at night.
 let es=new T.Scene(),ek=makeSky();ek.material.uniforms.uKind.value=look.sky;ek.material.uniforms.uSoft.value=1;es.add(ek)
 let floor=new T.Mesh(new T.CircleGeometry(60,24),new T.MeshBasicMaterial({color:look.sky===0?C(.02,.02,.025):look.sky===1?C(.16,.11,.09):C(.19,.20,.17)}));floor.rotation.x=-Math.PI/2;floor.position.y=-2;es.add(floor)
 if(look.sky===0)for(let i=0;i<14;i++){let m=new T.Mesh(new T.PlaneGeometry(i%2?2.4:5,i%2?1:3),new T.MeshBasicMaterial({color:C(...(i%2?look.lamp:[[.9,.25,.12],[.2,.8,.7],[1,.75,.4]][i%3])).multiplyScalar(i%2?16:2.2),side:T.DoubleSide}));let a=i*.45;m.position.set(Math.cos(a)*13,i%2?9:2.5,Math.sin(a)*13);m.lookAt(0,0,0);es.add(m)}
 let pm=new T.PMREMGenerator(R);envRT=pm.fromScene(es,.02);pm.dispose();world.environment=envRT.texture
 world.traverse(m=>{if(m.material&&'envMapIntensity' in m.material)m.material.envMapIntensity=look.env})
 effects.head=[];effects.blob=[];effects.tail=[]
 bar.style.width='88%';await wait()
 drawMiniBase()
}
function clearRace(){
 for(let v of carViews){world.remove(v.root);v.dispose()}
 carViews=[];if(wheels){world.remove(wheels);wheels.dispose?.();wheels=null}
 for(let k of ['blob','head','tail'])for(let m of effects[k]||[]){world.remove(m);m.geometry.dispose();m.material.dispose()}
 for(let f of effects.flames||[])world?.remove(f)
 if(effects.ghost){world.remove(effects.ghost);effects.ghost=null}
 Object.assign(effects,{blob:[],head:[],tail:[],flames:[],prev:new Map()})
}
function setupRace(mode,{laps,quiet}={}){
 clearRace();fx.clear()
 let spec=SPECS[save.car],up=save.up[save.car]||{}
 race=makeRace({track,mode,spec,up,difficulty:save.set.diff,rivals:quality.rivals,laps:laps||(mode==='race'?track.def.laps:mode==='drift'?2:3)});race.quiet=quiet
 let rnd=dice(31),deck=[1,3,4,2,3,1,4,2],shades=[2,5,3,7,6,1,4,0]
 race.cars.forEach((c,i)=>{
  let me=c.me,o=me?{paint:save.paint[save.car]??0,style:save.style[save.car]??1,number:88,accent:[2].includes(save.paint[save.car])?0xc41405:0xf4efe2}:{paint:shades[c.r%8],style:deck[c.r%8],number:+c.team.split('· ')[1],accent:[0xc41405,0x1c1c1e,0xf4efe2,0xffb52e][c.r%4]}
  let v=buildCar(c.spec,o,look.cast);v.car=c;v.uniforms.uOn.value=look.sky===0?1:look.sky===1?.7:.35;v.paintMat.envMapIntensity=look.env*1.15;v.detailMat.envMapIntensity=look.env;world.add(v.root);carViews.push(v)
  let blob=fx.decal(0x000000,look.cast?.62:.85,false);blob.scale.set(c.spec.wide*2.7,c.spec.len*2.35,1);effects.blob.push(blob)
  if(look.sky===0){let h=fx.decal(C(1,.93,.8),.10,true);h.scale.set(5.6,17,1);effects.head.push(h)}
  let t=fx.decal(C(1,.06,.015),.0,true);t.scale.set(4.2,6.5,1);effects.tail.push(t)
 })
 wheels=buildWheels(race.cars.length,look.cast,carViews.find(v=>v.car.me).trk);wheels.material.envMapIntensity=look.env;world.add(wheels)
 for(let s of [-1,1]){let f=new T.Mesh(fx.flameGeo,fx.flameMat);f.visible=false;f.side_=s;world.add(f);effects.flames.push(f)}
 if(mode==='time'&&save.ghost[track.id]){let g=new T.Mesh(carGeometry('gt').paint,new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexShader:'varying vec3 n,p;void main(){n=normalize(normalMatrix*normal);vec4 q=modelViewMatrix*vec4(position,1.);p=q.xyz;gl_Position=projectionMatrix*q;}',fragmentShader:'varying vec3 n,p;void main(){float f=pow(1.-abs(dot(normalize(n),normalize(-p))),2.);gl_FragColor=vec4(vec3(.12,.75,.85)*f*1.5,1.);}'}));g.visible=false;world.add(g);effects.ghost=g}
 camYaw=race.player.h;post.cut();shot=0;stuck=0;race.shown=0
 if(audio)audio.start(spec,race.cars.filter(c=>!c.me).map(c=>c.spec),quiet)
}
// Home and garage use the live circuit as their backdrop.
function parade(){
 setupRace('time',{quiet:true});race.state='show'
 let p=race.player;placeCar(p,track,track.id==='night'?track.near(2885,3738,80).i*track.ds-26:40,track.half*.12);p.h+=.10;p.phi=p.h;orbit={a:track.id==='night'?-.62:.62,e:.10,r:7.2};audio?.stop()
}
function ensureAudio(){try{audio??=makeAudio();audio.ctx.resume();audio.volume(save.set.music,save.set.sfx)}catch{}}
async function open(){
 if(on)return;on=true;root_.hidden=false
 try{startRenderer();chooseQuality();resizeView();await loadTrack(save.set.track);parade();resizeView()}
 catch(e){console.error(e);on=false;root_.hidden=true;gp$('summary').textContent='賽車模式需要 WebGL 2，這個瀏覽器目前無法啟動。';return}
 show('home');lastT=performance.now();cancelAnimationFrame(raf);raf=requestAnimationFrame(tick)
}
function close(){on=false;cancelAnimationFrame(raf);audio?.stop();audio?.play(false);root_.hidden=true}
async function beginRace(){
 ensureAudio();audio?.play(false)
 await loadTrack(save.set.track);setupRace(save.set.mode)
 resizeView();intro=save.set.mode==='race'?7.2:0;race.clock=save.set.mode==='race'?-4.2:-1.6;show('hud');buildBoard();say('');lastT=performance.now();audio?.play(true,.35);post.cut()
}
function say(text,small='',big=false,time=1.3){let e=gp$('gpSay');e.className=big?'big':'';e.textContent=text;if(small){let s=document.createElement('small');s.textContent=small;e.append(s)}if(text){void e.offsetWidth;e.classList.add('pop')}sayT=time}
// ---- Input
function readInput(car,dt){
 let k=(...a)=>+a.some(q=>keys.has(q)),left=k('arrowleft','a'),right=k('arrowright','d'),gas=k('arrowup','w'),brake=k('arrowdown','s'),hand=k(' '),nos=k('shift','n','x'),axis=null
 let pad=[...(navigator.getGamepads?.()||[])].find(p=>p?.connected&&p.mapping==='standard')
 if(pad){let x=pad.axes[0],b=i=>pad.buttons[i]?.value||0;if(Math.abs(x)>.1)axis=Math.sign(x)*((Math.abs(x)-.1)/.9)**1.5;gas=Math.max(gas,b(7));brake=Math.max(brake,b(6));hand=Math.max(hand,b(0));nos=Math.max(nos,b(2),b(5));padEdge(pad)}
 brake=Math.max(brake,pads.brake);hand=Math.max(hand,pads.hand);nos=Math.max(nos,pads.nos)
 if(pads.steering)axis=pads.steer
 let want=axis??right-left,rate=axis!==null?14:want===0?9:Math.sign(want)!==Math.sign(car.steer)?11:lerp(6.2,3.6,sat(car.v/70))
 if(setting.auto&&!brake)gas=1
 if(setting.assist&&race.state==='run'){
  let i=wrap(car.i+Math.round((7+car.v*.45)/track.ds),track.N),x=track.X[i]-track.TZ[i]*track.line[i],z=track.Z[i]+track.TX[i]*track.line[i],e=angleDiff(car.phi,Math.atan2(z-car.z,x-car.x))
  want=Math.max(-1,Math.min(1,want*.8+Math.max(-1,Math.min(1,e*2.6))*(want?.35:.75)))
  let safe=track.speed[wrap(car.i+Math.round(car.v*.12/track.ds),track.N)]*(race.wet?.90:.97)*Math.sqrt(car.grip/20);if(car.v>safe*1.06&&!car.drift){gas=0;brake=Math.max(brake,sat((car.v-safe)/9))}
 }
 car.steer+=Math.max(-rate*dt,Math.min(rate*dt,want-car.steer));car.gas=gas;car.brake=brake;car.hand=hand
 if(nos&&!car.boost&&car.nos>.22&&race.state==='run'&&!car.done){car.boost=9;race.events.push(['boost'])}
 if(!nos&&car.boost)car.boost=0
}
let padWas={}
function padEdge(p){let e=(i,f)=>{let d=p.buttons[i]?.pressed;if(d&&!padWas[i])f();padWas[i]=d};e(3,()=>camMode=(camMode+1)%4);e(9,()=>pauseRace());e(8,()=>resetCar())}
function resetCar(){if(screen!=='hud'||race.state!=='run'||race.player.done)return;let c=race.player,t=c.total;placeCar(c,track,c.s,track.line[c.i]*.5);c.total=t;c.v=12;post.cut();camYaw=c.h}
function pauseRace(){if(screen==='hud'&&!endT){keys.clear();show('stop');audio?.ctx.suspend()}else if(screen==='stop'){audio?.ctx.resume();show('hud');lastT=performance.now()}}
addEventListener('keydown',e=>{
 if(!on)return;e.stopImmediatePropagation()
 if(e.target.tagName==='INPUT'&&e.key!=='Escape')return
 let k=e.key.toLowerCase();if(['arrowup','arrowdown','arrowleft','arrowright',' '].includes(k)&&(screen==='hud'))e.preventDefault()
 if(e.repeat)return
 if(screen==='hud'){keys.add(k);if(intro>0&&[' ','enter','escape'].includes(k)){skipIntro();return}
  if(k==='c'){camMode=(camMode+1)%4;post.cut()}if(k==='r')resetCar();if(k==='escape'||k==='p')pauseRace();if(k==='m'){save.set.music=save.set.music?0:.7;audio?.volume(save.set.music,save.set.sfx);store()}}
 else if(k==='escape'){if(screen==='stop')pauseRace();else if(screen==='photo')act('unphoto');else if(screen==='options')gp$('gpOptBack').click();else if(['events','garage'].includes(screen))go_('home')}
},true)
addEventListener('keyup',e=>{if(on){keys.delete(e.key.toLowerCase());e.stopImmediatePropagation()}},true)
addEventListener('blur',()=>{keys.clear();if(on&&screen==='hud'&&intro<=0)pauseRace()})
document.addEventListener('visibilitychange',()=>{if(on&&document.hidden&&screen==='hud')pauseRace()})
addEventListener('resize',()=>{if(on)resizeView()})
for(let b of root_.querySelectorAll('[data-k]')){b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);pads[b.dataset.k]=1;b.classList.add('down')};b.onlostpointercapture=()=>{pads[b.dataset.k]=0;b.classList.remove('down')}}
{let s=gp$('gpSteer'),move=e=>{let r=s.getBoundingClientRect(),x=Math.max(-1,Math.min(1,(e.clientX-r.left-r.width/2)/(r.width*.36)));pads.steer=Math.sign(x)*Math.abs(x)**1.3;s.style.setProperty('--s',x)};s.onpointerdown=e=>{s.setPointerCapture(e.pointerId);pads.steering=true;move(e)};s.onpointermove=e=>{if(pads.steering)move(e)};s.onlostpointercapture=()=>{pads.steering=false;pads.steer=0;s.style.setProperty('--s',0)}}
{let c=gp$('gpView'),drag=null;c.onpointerdown=e=>{drag=[e.clientX,e.clientY];c.setPointerCapture(e.pointerId)};c.onpointermove=e=>{if(!drag)return;orbit.a+=(e.clientX-drag[0])*.006;orbit.e=Math.max(.02,Math.min(1.2,orbit.e+(e.clientY-drag[1])*.004));drag=[e.clientX,e.clientY];orbit.held=3};c.onlostpointercapture=()=>drag=null;c.onwheel=e=>{e.preventDefault();orbit.r=Math.max(3.6,Math.min(16,orbit.r*(1+e.deltaY*.001)))}}
// ---- Menus
const seg=(el,items,value,pick)=>{el.replaceChildren(...items.map(([k,n])=>{let b=document.createElement('button');b.textContent=n;b.className=k===value?'on':'';b.setAttribute('aria-pressed',k===value);b.onclick=()=>{audio?.ui();pick(k)};return b}))}
function outline(id){let p=TRACK_DATA[id].p,xs=p.map(q=>q[0]),zs=p.map(q=>q[1]),x=Math.min(...xs),z=Math.min(...zs),w=Math.max(...xs)-x,h=Math.max(...zs)-z,s=Math.round(TRACKS[id].start/8)%p.length;return `<svg viewBox="${x} ${z} ${w} ${h}" aria-hidden="true"><path d="M${p.map(q=>q.join(' ')).join('L')}Z"/><circle cx="${p[s][0]}" cy="${p[s][1]}" r="${w*.022}"/></svg>`}
const SKIES={night:'linear-gradient(165deg,#0a1a26,#10202b 45%,#6b2415)',dusk:'linear-gradient(165deg,#3a3560,#b4532d 58%,#e98a35)',dawn:'linear-gradient(165deg,#28577d,#6f93a3 55%,#c59a63)'}
function events(){
 let {track:t,mode,diff}=save.set
 gp$('gpCards').replaceChildren(...Object.entries(TRACKS).map(([id,d])=>{
  let b=document.createElement('button'),key=id+'/'+mode,m=save.medal[key]||0,best=mode==='drift'?save.best[key]?save.best[key]+' 分':'未挑戰':clockText(save.best[id+'/time']??Infinity)
  b.className='gpCard'+(id===t?' on':'');b.style.setProperty('--sky',SKIES[id]);b.setAttribute('aria-pressed',id===t)
  let goal=mode==='race'?`${d.laps} 圈`:mode==='time'?`金牌 ${clockText(BEST_GOAL[id][2])}`:`金牌 ${DRIFT_GOAL[id][2]}`
  b.innerHTML=`${outline(id)}<div><em>${d.en}</em><strong>${d.name}</strong><p>${d.blurb}</p><span><b>${d.time}</b><b>${goal}</b><b class="gpMedal" data-m="${m}">${['–','銅牌','銀牌','金牌'][m]}</b></span><span style="opacity:.8">最佳 ${best}</span></div>`
  b.onclick=()=>{audio?.ui();if(save.set.track===id){beginRace();return}save.set.track=id;store();events()};return b}))
 seg(gp$('gpMode'),Object.entries(MODES),mode,k=>{save.set.mode=k;store();events()})
 seg(gp$('gpDiff'),DIFFICULTY.map((d,i)=>[i,d.name]),diff,k=>{save.set.diff=k;store();events()});gp$('gpDiff').style.display=mode==='race'?'':'none'
 cash()
}
const cash=()=>{for(let e of root_.querySelectorAll('.gpCash'))e.textContent=save.cash.toLocaleString()+' pt'}
let peek='gt'
function garage(){
 let s=SPECS[peek],own=save.cars.includes(peek),up=save.up[peek]??={engine:0,grip:0,nos:0},v=carViews[0]
 gp$('gpMaker').textContent=s.maker;gp$('gpCar').textContent=s.name;gp$('gpKind').textContent=s.kind;gp$('gpNote').textContent=s.note
 gp$('gpStats').innerHTML=['極速','抓地','甩尾'].map((n,i)=>`<div>${n}<i style="--v:${Math.min(100,(s.stats[i]+[up.engine,up.grip,0][i]*.5)*9)}%"></i></div>`).join('')
 gp$('gpPaint').replaceChildren(...PAINTS.map(([n,c],i)=>{let b=document.createElement('button');b.style.setProperty('--c','#'+c.toString(16).padStart(6,'0'));b.title=n;b.setAttribute('aria-label',n);b.className=(save.paint[peek]??0)===i?'on':'';b.onclick=()=>{save.paint[peek]=i;store();v.setPaint(i);if(i===2||v.wasWhite)repaint();v.wasWhite=i===2;garage()};return b}))
 let repaint=()=>v.setLivery({style:save.style[peek]??1,number:88,accent:save.paint[peek]===2?0xc41405:0xf4efe2})
 seg(gp$('gpStyle'),STYLES.map((n,i)=>[i,n]),save.style[peek]??1,k=>{save.style[peek]=k;store();repaint();garage()})
 gp$('gpUp').replaceChildren(...Object.entries(UPS).map(([k,n])=>{let b=document.createElement('button'),lv=up[k]||0,price=[1800,3600,7000][lv];b.innerHTML=`<span>${n} ${'●'.repeat(lv)}${'○'.repeat(3-lv)}</span><b>${lv>2?'滿級':price.toLocaleString()}</b>`;b.disabled=!own||lv>2||save.cash<price;b.onclick=()=>{save.cash-=price;up[k]=lv+1;store();audio?.ui(1);garage()};return b}))
 let p=gp$('gpPick');p.disabled=!own&&save.cash<s.price;p.textContent=own?save.car===peek?'已選用':'選用這台':'購買 '+s.price.toLocaleString()+' pt'
 p.onclick=()=>{if(!own){save.cash-=s.price;save.cars.push(peek)}save.car=peek;store();audio?.ui(1);garage()};cash()
}
function swapCar(d){let ids=Object.keys(SPECS);peek=ids[wrap(ids.indexOf(peek)+d,3)];let keep=save.car,o={...orbit};save.car=peek;parade();save.car=keep;orbit=o;audio?.ui();garage()}
gp$('gpPrev').onclick=()=>swapCar(-1);gp$('gpNext').onclick=()=>swapCar(1)
function options(){
 let box=gp$('gpOpt'),s=save.set;box.replaceChildren()
 let range=(n,k)=>{let l=document.createElement('label'),i=document.createElement('input');l.textContent=n;i.type='range';i.min=0;i.max=1;i.step=.05;i.value=s[k];i.oninput=()=>{s[k]=+i.value;audio?.volume(s.music,s.sfx);store()};l.append(i);box.append(l)}
 let pick=(n,k,items,after)=>{let l=document.createElement('div'),d=document.createElement('div'),t=document.createElement('span');t.textContent=n;d.className='gpSeg';let cur=k==='assist'?+setting.assist:k==='auto'?+setting.auto:s[k];seg(d,items,cur,v=>{s[k]=v;store();after?.();options()});l.append(t,d);box.append(l)}
 range('音樂','music');range('音效','sfx');pick('煞車引導線','guide',[[1,'開'],[0,'關']]);pick('駕駛輔助','assist',[[1,'開'],[0,'關']]);pick('自動油門','auto',[[1,'開'],[0,'關']])
 pick('畫質','quality',[[0,'自動'],[1,'流暢'],[2,'平衡'],[3,'極致']],()=>{chooseQuality();scale=1;resizeView()})
}
gp$('gpOptBack').onclick=()=>show(backTo)
async function go_(k){
 ensureAudio();audio?.ui();post.cut()
 if(k==='events'){events();show('events')}
 if(k==='garage'){peek=save.car;garage();show('garage');orbit.r=6.2}
 if(k==='home'){if(peek!==save.car&&screen==='garage')parade();peek=save.car;orbit.r=7.2;show('home')}
 if(k==='options'){backTo=screen;options();show('options')}
 if(k==='map'){close();openMap()}
 if(k==='home'||k==='garage')audio?.play(true,.25)
}
for(let b of root_.querySelectorAll('[data-go]'))b.onclick=()=>go_(b.dataset.go)
gp$('gpGo').onclick=()=>beginRace();gp$('gpPause').onclick=pauseRace;gp$('gpSkip').onclick=()=>skipIntro()
function skipIntro(){intro=0;show('hud');post.cut();camYaw=race.player.h}
async function act(k){
 if(k==='resume')pauseRace()
 if(k==='retry'){audio?.ctx.resume();endT=0;beginRace()}
 if(k==='quit'||k==='next'){audio?.ctx.resume();endT=0;parade();events();show('events');audio?.play(true,.25)}
 if(k==='photo'){photo=true;orbit={a:.8,e:.14,r:6.5};show('photo');post.cut()}
 if(k==='unphoto'){photo=false;show('stop');post.cut()}
 if(k==='shot'){draw(0);let a=document.createElement('a');a.download='driftway-'+track.id+'.png';a.href=gp$('gpView').toDataURL('image/png');a.click()}
}
for(let b of root_.querySelectorAll('[data-act]'))b.onclick=()=>act(b.dataset.act)
// ---- HUD
let miniBase,miniMap
function drawMiniBase(){
 let c=gp$('gpMini'),d=Math.min(2,devicePixelRatio||1);c.width=c.height=160*d;let x0=Math.min(...track.X),x1=Math.max(...track.X),z0=Math.min(...track.Z),z1=Math.max(...track.Z),k=138*d/Math.max(x1-x0,z1-z0),ox=(160*d-(x1-x0)*k)/2-x0*k,oz=(160*d-(z1-z0)*k)/2-z0*k
 miniMap=(x,z)=>[x*k+ox,z*k+oz];miniBase=document.createElement('canvas');miniBase.width=miniBase.height=160*d;let g=miniBase.getContext('2d');g.lineJoin='round'
 for(let [w,s] of [[8,'rgba(5,8,10,.72)'],[3.4,'#f7efe0']]){g.beginPath();for(let i=0;i<track.N;i+=4)g.lineTo(...miniMap(track.X[i],track.Z[i]));g.closePath();g.lineWidth=w*d;g.strokeStyle=s;g.stroke()}
 g.save();g.translate(...miniMap(track.X[0],track.Z[0]));g.rotate(Math.atan2(track.TZ[0],track.TX[0]));g.fillStyle='#ff4a1c';g.fillRect(-1.5*d,-7*d,3*d,14*d);g.restore()
}
function drawMini(){
 let c=gp$('gpMini').getContext('2d'),d=c.canvas.width/160;c.clearRect(0,0,c.canvas.width,c.canvas.width);c.drawImage(miniBase,0,0)
 for(let q of race.cars)if(!q.me){let [x,y]=miniMap(q.x,q.z);c.beginPath();c.arc(x,y,3.4*d,0,7);c.fillStyle='#ffc04d';c.fill();c.lineWidth=1.4*d;c.strokeStyle='#0b0f12';c.stroke()}
 let p=race.player,[x,y]=miniMap(p.x,p.z);c.save();c.translate(x,y);c.rotate(p.h);c.beginPath();c.moveTo(8*d,0);c.lineTo(-6*d,-5.5*d);c.lineTo(-3*d,0);c.lineTo(-6*d,5.5*d);c.closePath();c.fillStyle='#ff4a1c';c.fill();c.lineWidth=2*d;c.strokeStyle='#fff';c.stroke();c.restore()
}
function drawDial(){
 let el=gp$('gpDial'),d=Math.min(2,devicePixelRatio||1),W=Math.round(el.clientWidth*d),H=Math.round(el.clientHeight*d);if(!W)return
 if(el.width!==W){el.width=W;el.height=H}
 let c=el.getContext('2d'),car=race.player,u=W/320,cx=168*u,cy=146*u,r=112*u,a0=2.36,a1=6.55,f=Math.min(1,car.rpm/car.spec.redline),red=.86
 c.clearRect(0,0,W,H);c.lineCap='butt';let g=c.createRadialGradient(cx,cy,10*u,cx,cy,r*1.28);g.addColorStop(0,'rgba(5,8,10,.78)');g.addColorStop(.75,'rgba(5,8,10,.5)');g.addColorStop(1,'rgba(5,8,10,0)');c.fillStyle=g;c.fillRect(0,0,W,H)
 let arc=(p,q,w,s,rr=r)=>{c.beginPath();c.arc(cx,cy,rr,a0+(a1-a0)*p,a0+(a1-a0)*q);c.lineWidth=w*u;c.strokeStyle=s;c.stroke()}
 arc(0,red,13,'rgba(247,239,224,.20)');arc(red,1,13,'rgba(255,74,28,.42)');arc(0,Math.min(f,red),13,'#f7efe0');if(f>red)arc(red,f,13,'#ff4a1c')
 let n=Math.round(car.spec.redline/1000);c.font=`italic 700 ${17*u}px "GP Display",sans-serif`;c.textAlign='center';c.textBaseline='middle'
 for(let i=0;i<=n;i++){let a=a0+(a1-a0)*Math.min(1,i*1000/car.spec.redline);c.save();c.translate(cx+Math.cos(a)*(r-21*u),cy+Math.sin(a)*(r-21*u));c.fillStyle=i*1000/car.spec.redline>red?'#ff7a55':'rgba(247,239,224,.72)';c.fillText(i,0,0);c.restore()}
 c.fillStyle='#f7efe0';c.font=`italic 800 ${82*u}px "GP Display",sans-serif`;c.fillText(Math.round(car.v*3.6),cx-3*u,cy+2*u);c.font=`italic 700 ${17*u}px "GP Display",sans-serif`;c.fillStyle='rgba(247,239,224,.7)';c.fillText('KM/H',cx-2*u,cy+42*u)
 let hot=f>.93&&car.gear<6;c.fillStyle=hot?'#ff4a1c':'#ffc04d';c.font=`italic 800 ${46*u}px "GP Display",sans-serif`;c.fillText(race.state==='grid'?'N':car.gear,cx+72*u,cy+66*u)
 // Nitro
 let nx=52*u,ny=228*u,nw=190*u,nh=13*u;c.save();c.transform(1,0,-.35,1,ny*.35,0);c.fillStyle='rgba(247,239,224,.2)';c.fillRect(nx,ny,nw,nh);c.fillStyle=car.boost?'#bff0ff':car.nos>.22?'#38b4ff':'#6d8796';c.fillRect(nx,ny,nw*car.nos,nh);c.restore();c.fillStyle='rgba(247,239,224,.85)';c.textAlign='left';c.font=`italic 700 ${16*u}px "GP Display",sans-serif`;c.fillText('NITRO',nx+nw+12*u,ny+7*u)
 if(car.draft>.35){c.textAlign='center';c.fillStyle='#4fd6b0';c.font=`900 ${17*u}px "GP Han","Noto Sans TC",sans-serif`;c.fillText('尾流',cx,cy-46*u)}
}
let rows=[]
function buildBoard(){let b=gp$('gpBoard');rows=race.mode==='race'?race.cars.map(()=>{let l=document.createElement('li'),n=document.createElement('b'),s=document.createElement('span'),g=document.createElement('b');l.append(n,s,g);return {l,n,s,g}}):[];b.replaceChildren(...rows.map(r=>r.l));gp$('gpPlace').style.display=race.mode==='race'?'':'none'}
function hud_(dt){
 let me=race.player,rank=rankCars(race),place=rank.indexOf(me)+1
 if(race.mode==='race'){gp$('gpPlace').firstChild.textContent=place;gp$('gpPlace').lastChild.textContent='/'+rank.length
  rows.forEach((r,i)=>{let c=rank[i],gap=(me.total-c.total)/Math.max(18,me.v);r.l.className=c.me?'me':'';r.n.textContent=i+1;r.s.textContent=c.me?'你':c.name;r.g.textContent=c.me?'':race.state==='run'?(gap>0?'+':'−')+Math.abs(gap).toFixed(1):''})
  if(race.place&&place<race.place&&race.time>4&&!me.done)say('第 '+place+' 名','',false,.8)
  race.place=place}
 let lap=Math.min(race.laps,me.lap+1),cur=me.total<0?0:me.done?me.laps.at(-1):race.time-me.lapStart,best=Math.min(...me.laps,race.mode==='time'?save.best[track.id+'/time']??Infinity:Infinity)
 gp$('gpLap').textContent=`LAP ${lap}/${race.laps}`;gp$('gpClock').textContent=clockText(cur);gp$('gpBest').textContent=race.mode==='drift'?race.score.toLocaleString()+' PTS':'BEST '+clockText(best)
 let ss=gp$('gpStyleScore'),live=race.chain>40&&!me.done;ss.hidden=!live;if(live){ss.firstChild.textContent=Math.round(race.chain).toLocaleString();ss.lastChild.textContent=me.drift?`甩尾 ×${race.mult}`:`連段 ×${race.mult}`}
 {let n=track.street(me.s),e=gp$('gpStreet');if(e.textContent!==n)e.textContent=n}
 if(me.wrong>1&&sayT<=.1)say('方向錯了','按 R 回到賽道',false,.5)
 if(stuck>2.4&&sayT<=.1)say('卡住了？','按 R 回到賽道',false,.8)
 drawMini();drawDial()
}
function finishRace(){
 let me=race.player,rank=rankCars(race),place=rank.indexOf(me)+1,key=track.id+'/'+race.mode,pay=0,title,line,medal=0,best=Math.min(...me.laps),extra=[]
 if(race.mode==='race'){pay=Math.round([5200,3600,2600,1800,1300,1000,800,600][place-1]*race.diff.pay*(track.L*race.laps/7000));medal=place<=3?4-place:0;title=place===1?'冠軍':`第 ${place} 名`;line=`總時間 ${clockText(me.done)}　最快單圈 ${clockText(best)}`;let style=Math.round(race.score*.06);if(style){pay+=style;extra.push('甩尾獎金 '+style.toLocaleString())}}
 if(race.mode==='time'){let g=BEST_GOAL[track.id];medal=best<=g[2]?3:best<=g[1]?2:best<=g[0]?1:0;pay=[500,1200,2200,3800][medal];title=clockText(best);line=medal?['','銅牌','銀牌','金牌'][medal]:`銅牌門檻 ${clockText(g[0])}`}
 if(race.mode==='drift'){let g=DRIFT_GOAL[track.id];medal=race.score>=g[2]?3:race.score>=g[1]?2:race.score>=g[0]?1:0;pay=[500,1200,2200,3800][medal];title=race.score.toLocaleString()+' 分';line=medal?['','銅牌','銀牌','金牌'][medal]:`銅牌門檻 ${g[0].toLocaleString()} 分`;if(race.score>(save.best[key]||0)){save.best[key]=race.score;extra.push('個人新紀錄')}}
 if(race.mode!=='drift'&&best<(save.best[track.id+'/time']??Infinity)){save.best[track.id+'/time']=Math.round(best*1000)/1000;extra.push('單圈新紀錄')
  if(race.mode==='time'){let k=me.laps.indexOf(best),t0=me.laps.slice(0,k).reduce((a,b)=>a+b,race.trace.find(p=>p[5]>=0)?.[0]??0);save.ghost[track.id]=race.trace.filter(p=>p[4]===k&&p[5]>=0).filter((_,i)=>i%2===0).map(p=>[+(p[0]-t0).toFixed(2),+p[1].toFixed(1),+p[2].toFixed(1),+p[3].toFixed(2)])}}
 save.medal[key]=Math.max(save.medal[key]||0,medal);save.cash+=pay;store()
 gp$('gpEndEvent').textContent=`${track.def.name}　${MODES[race.mode]}`;gp$('gpEndTitle').textContent=title;gp$('gpEndLine').textContent=line
 gp$('gpEndBoard').replaceChildren(...(race.mode==='race'?rank.map((c,i)=>{let l=document.createElement('li');l.className=c.me?'me':'';l.innerHTML=`<b>${i+1}</b><span>${c.me?'你　'+c.spec.name:c.name+'　'+c.team}</span><b>${c.done?clockText(c.done):i&&!c.done?'+'+((rank[0].total-c.total)/45).toFixed(1):'–'}</b>`;return l}):me.laps.map((t,i)=>{let l=document.createElement('li');l.className=t===best?'me':'';l.innerHTML=`<b>${i+1}</b><span>單圈</span><b>${clockText(t)}</b>`;return l})))
 gp$('gpPay').textContent=['獎金 +'+pay.toLocaleString()+' pt',...extra].join('　');audio?.fanfare(medal===3);show('end')
}
// ---- Frame
function handle(events_){
 for(let [k,a,b,c] of events_){
  let me=race.player
  if(k==='lamp'){say(String(a),'',true,.9);audio?.lamp(0)}
  if(k==='go'){say('GO',['','起步不錯','完美起步'][a],true,1);audio?.lamp(1);audio?.play(true,.85)}
  if(k==='shift')audio?.shift(a>0)
  if(k==='boost'){audio?.boost();shake=Math.max(shake,.35)}
  if(k==='wall'||k==='scrape'){let n=k==='wall'?Math.min(36,8+a*2.2):2,p=track.at(me.s,me.d+b*.95);for(let i=0;i<n;i++)fx.emit({x:p.x+(Math.random()-.5)*1.6,y:me.y+.35+Math.random()*.4,z:p.z+(Math.random()-.5)*1.6,vx:Math.cos(me.phi)*me.v*(.3+Math.random()*.6)+(Math.random()-.5)*6+p.tz*b*3,vy:1+Math.random()*4.5,vz:Math.sin(me.phi)*me.v*(.3+Math.random()*.6)+(Math.random()-.5)*6-p.tx*b*3,fall:13,ttl:.35+Math.random()*.6,size:.06,kind:1,r:5,g:2.6,b:.8,floor:me.y+.03});if(k==='wall'){audio?.hit(a);shake=Math.max(shake,Math.min(1,a*.07))}else if(frameNo%5===0)audio?.scrape()}
  if(k==='touch'){audio?.hit(a*.6);shake=Math.max(shake,Math.min(.6,a*.06));for(let i=0;i<8;i++)fx.emit({x:b,y:me.y+.5,z:c,vx:(Math.random()-.5)*9+Math.cos(me.phi)*me.v*.6,vy:Math.random()*4,vz:(Math.random()-.5)*9+Math.sin(me.phi)*me.v*.6,fall:12,ttl:.5,size:.05,kind:1,r:5,g:3,b:1,floor:me.y})}
  if(k==='bank'&&a>300){say('+'+a.toLocaleString(),a>3000?'封神甩尾':a>1200?'漂亮':'',false,1);audio?.ui(1)}
  if(k==='lost'&&race.mode==='drift')say('連段中斷','',false,.8)
  if(k==='near')say('貼身超車','',false,.7)
  if(k==='lap'&&!me.done){let bestB=Math.min(...me.laps.slice(0,-1));say(b===race.laps-1?'最後一圈':`第 ${b+1} 圈`,clockText(a)+(a<bestB&&isFinite(bestB)?'　最快單圈':''),false,2);audio?.ui(1);audio?.play(true,b===race.laps-1?1:.85)}
  if(k==='finish'){let place=rankCars(race).indexOf(me)+1;say(race.mode==='race'?place===1?'冠軍':`第 ${place} 名`:'完賽','',false,2.6);endT=4.2;audio?.cheer();audio?.play(true,.45);fireworks=place<=3||race.mode!=='race'?3:0;post.cut()}
 }
 events_.length=0
}
let fireworks=0
function burstSky(){let g=scenery.gantry,col=[[5,1.2,.3],[1,4,2.8],[5,3.4,.8],[4.5,.9,2]][Math.random()*4|0],me=race.player,p=track.at(me.s+60+Math.random()*50,(Math.random()-.5)*70),h=32+Math.random()*18;for(let i=0;i<54;i++){let a=Math.random()*6.28,e=Math.acos(Math.random()*2-1),v=11+Math.random()*5;fx.emit({x:p.x,y:p.y+h,z:p.z,vx:Math.cos(a)*Math.sin(e)*v,vy:Math.cos(e)*v,vz:Math.sin(a)*Math.sin(e)*v,drag:1.2,fall:4,ttl:1.2+Math.random()*.9,size:.34,kind:1,r:col[0]*1.6,g:col[1]*1.6,b:col[2]*1.6})}audio?.hit(2)}
function smokeAt(c,dt){
 let slip=Math.abs(c.beta),hard=c.brake>.7&&c.v>14||race.state==='grid'&&c.gas>.6,skid=c.drift&&slip>.12||hard,wet=race.wet,cos=Math.cos(c.h),sin=Math.sin(c.h),dist=Math.hypot(c.x-camera_.position.x,c.z-camera_.position.z);if(dist>90)return
 let light=look.sky===0?[.17,.15,.15]:look.sky===1?[.95,.66,.48]:[.86,.84,.80]
 let key=effects.prev.get(c)||{}
 for(let s of [-1,1]){
  let ax=c.spec.axles[1],x=c.x+cos*ax-sin*s*c.spec.track,z=c.z+sin*ax+cos*s*c.spec.track,p=[x,c.y,z]
  if(skid&&c.v>4){let last=key[s];if(!last)key[s]=p;else if(Math.hypot(last[0]-x,last[2]-z)>.55){fx.mark(last,p,.14,(wet?.22:.5)*Math.min(1,slip*2.2+(hard?.4:0)));key[s]=p}}else key[s]=null
  if(skid&&Math.random()<dt*(wet?34:58)*(c.me?1:.5))fx.emit({x:x+(Math.random()-.5)*.3,y:c.y+.18,z:z+(Math.random()-.5)*.3,vx:Math.cos(c.phi)*c.v*.22+(Math.random()-.5)*2,vy:.7+Math.random()*1.1,vz:Math.sin(c.phi)*c.v*.22+(Math.random()-.5)*2,drag:1.4,fall:-.2,ttl:wet?.8:1.5+Math.random()*.8,size:.7,grow:wet?2.4:4.2,spin:1.2,r:light[0],g:light[1],b:light[2],alpha:wet?.24:.42*Math.min(1,.4+slip*1.4)})
  if(wet&&c.v>14&&Math.random()<dt*c.v*(c.me?1.1:.8))fx.emit({x,y:c.y+.12,z,vx:Math.cos(c.phi)*c.v*.42+(Math.random()-.5)*2.4,vy:1.2+Math.random()*1.8,vz:Math.sin(c.phi)*c.v*.42+(Math.random()-.5)*2.4,drag:1.8,fall:2.2,ttl:.55+Math.random()*.4,size:.35,grow:2.1,spin:.6,r:.22,g:.21,b:.22,alpha:.15})
  if(!wet&&c.rough>.4&&c.v>10&&Math.random()<dt*30)fx.emit({x,y:c.y+.1,z,vx:Math.cos(c.phi)*c.v*.3,vy:1+Math.random()*2,vz:Math.sin(c.phi)*c.v*.3,ttl:1.1,size:.5,grow:2.8,r:light[0]*.6,g:light[1]*.52,b:light[2]*.4,alpha:.3})
 }
 effects.prev.set(c,key)
}
const mA=new T.Matrix4(),mB=new T.Matrix4(),mC=new T.Matrix4(),eu=new T.Euler(),hide=[]
function poseCars(){
 carViews.forEach((v,i)=>{
  let c=v.car,p=track.at(c.s,c.d),cos=Math.cos(c.h),sin=Math.sin(c.h),bob=c.v>5?Math.sin(race.time*31+i*4)*.0035*Math.min(1,c.v/30)*(1+(c.rough||0)*5):0
  v.root.position.set(c.x,c.y+.02,c.z);v.root.rotation.set(0,Math.PI/2-c.h,0);v.root.updateMatrix();v.root.updateMatrixWorld()
  v.body.position.y=bob-.012*Math.min(1,c.v/60);v.body.rotation.set(c.pitch,0,-c.roll,'YXZ')
  let e=v.trk.value.elements;e[0]=c.s;e[1]=c.d;e[2]=p.tx;e[3]=p.tz;e[4]=c.x;e[5]=c.z;e[6]=c.y;e[7]=0
  v.uniforms.uBrake.value+=((c.brake>.1||c.hand||race.state==='grid'?1:0)-v.uniforms.uBrake.value)*.35
  // Dissolve a rival that would block the chase camera.
  let cd=Math.hypot(c.x-camera_.position.x,c.z-camera_.position.z),fade=c.me||screen!=='hud'?1:smooth(3.0,3.5,cd);v.uniforms.uFade.value=fade;if(fade<.45)fade=0
  let turn=Math.max(-.55,Math.min(.55,c.steer*.34*(1-sat(c.v/110))+(c.drift?-c.beta*.85:0))),k=0
  for(let a=0;a<2;a++)for(let s of [-1,1]){
   mA.makeTranslation(s*c.spec.track,c.spec.tyre-.012,c.spec.axles[a]);if(!a)mA.multiply(mB.makeRotationY(-turn));if(s<0)mA.multiply(mB.makeRotationY(Math.PI));mA.multiply(mB.makeRotationX(s*c.wheel*(a&&c.hand?.3:1)));{let q=fade?c.spec.tyre:0;mA.multiply(mB.makeScale(q,q,q))};wheels.setMatrixAt(i*4+k++,mC.multiplyMatrices(v.root.matrixWorld,mA))}
  let lay=(m,f,y)=>{m.position.set(c.x+cos*f,c.y+y,c.z+sin*f);m.rotation.set(-Math.PI/2,Math.PI/2-c.h,0,'YXZ')}
  lay(effects.blob[i],0,.022);if(effects.head[i]){lay(effects.head[i],10.5,.03);effects.head[i].visible=!c.me}lay(effects.tail[i],-4.2,.03);effects.tail[i].material.opacity=(look.sky===0?.05:.012)+.14*v.uniforms.uBrake.value*(look.sky===0?1:.4)
 })
 wheels.instanceMatrix.needsUpdate=true
 let c=race.player,cos=Math.cos(c.h),sin=Math.sin(c.h);wheels.heat(sat((c.brake>.3?c.v/60:0)));for(let f of effects.flames){f.visible=c.boost>0;let side=f.side_*(c.spec.id==='hyper'?.115:c.spec.id==='rally'?.48:.50),l=.62+Math.random()*.4,y=c.spec.id==='hyper'?.585:.31,b=c.spec.len-.06;f.position.set(c.x-cos*b-sin*side,c.y+y+.02,c.z-sin*b+cos*side);f.rotation.set(0,Math.PI/2-c.h,0);f.scale.set(.14,.14,l)}
 shared.uHeadP.value.set(c.x+cos*1.7,c.y+.66,c.z+sin*1.7);shared.uHeadD.value.set(cos,-.045,sin).normalize();shared.uHeadI.value=look.sky===0?15.:look.sky===1?.9:.3
 shared.uGuide.value.set(c.s,c.v,race.wet?.93:1,save.set.guide&&race.state==='run'&&screen==='hud'&&!c.done&&!race.quiet?1:0)
 let g=effects.ghost;if(g){let tr=save.ghost[track.id],t=race.time-c.lapStart;g.visible=false;if(tr?.length&&c.total>=0&&!c.done){let j=tr.findIndex(q=>q[0]>t);if(j>0){let a=tr[j-1],b=tr[j],f=(t-a[0])/(b[0]-a[0]);g.visible=true;let x=lerp(a[1],b[1],f),z=lerp(a[2],b[2],f);g.position.set(x,c.y+.02,z);g.rotation.y=Math.PI/2-(a[3]+angleDiff(a[3],b[3])*f)}}}
 let lit=race.state==='grid'?Math.max(0,Math.min(5,Math.floor((race.clock+4.2)*1.35))):0;scenery.lamps.forEach((m,i)=>{if(race.state==='run'&&race.time<4)m.material.color.setRGB(.3,9,2);else if(i<lit)m.material.color.setRGB(12,.5,.1);else m.material.color.setRGB(.05,.01,.01)})
}
function moveCamera(dt){
 let c=race.player,cam=camera_,near=race.state==='show'||photo,portrait=cam.aspect<.9,eye=new V3(),aim=new V3(),fov=58,snap=false
 if(near){
  if(orbit.held>0)orbit.held-=dt;else if(!photo)orbit.a+=dt*.045
  let garage_=screen==='garage',a=c.h+Math.PI+orbit.a+Math.PI,r=orbit.r*(portrait?1.5:1);eye.set(c.x+Math.cos(a)*Math.cos(orbit.e)*r,c.y+.55+Math.sin(orbit.e)*r,c.z+Math.sin(a)*Math.cos(orbit.e)*r)
  let q=track.locate(eye.x,eye.z,c.i),lim=track.wall-.45;if(Math.abs(q.d)>lim){let p=track.at(q.s,Math.sign(q.d)*lim);eye.x=p.x;eye.z=p.z}
  let off=screen==='home'&&!portrait?1.35:0,rx=-(c.z-eye.z),rz=c.x-eye.x,l=Math.hypot(rx,rz);aim.set(c.x-rx/l*off,c.y+(portrait?garage_?.2:.9:.62),c.z-rz/l*off);fov=photo?46:42;snap=true
 }else if(intro>0){
  let t=7.2-intro,k=t<2.5?0:t<4.9?1:2;if(k!==shot){shot=k;post.cut()}
  if(k===0){let s=-150+t*42,p=track.at(s,-track.half*.55),q=track.at(s+60,0);eye.set(p.x,p.y+11-t*2.1,p.z);aim.set(q.x,q.y+3,q.z);fov=62}
  else if(k===1){let u=t-2.5,p=track.at(-14-u*13,track.half*.88),q=track.at(-30-u*13,-1);eye.set(p.x,p.y+.72,p.z);aim.set(q.x,q.y+.75,q.z);fov=44}
  else{let u=t-4.9,a=c.h+2.5-u*.34;eye.set(c.x+Math.cos(a)*5.2,c.y+1.0+u*.2,c.z+Math.sin(a)*5.2);aim.set(c.x,c.y+.6,c.z);fov=46}
  snap=true
 }else if(c.done){
  let t=race.time-c.done,k=Math.floor(t/3.4)%3;if(k!==shot){shot=k;post.cut()}
  let a=k===0?c.h+2.6+t*.25:k===1?c.h-.5:c.h+1.45,r=k===1?6.4:5.6;eye.set(c.x+Math.cos(a)*r,c.y+(k===2?.55:1.25),c.z+Math.sin(a)*r);let q=track.locate(eye.x,eye.z,c.i),lim=track.wall-.4;if(Math.abs(q.d)>lim){let p=track.at(q.s,Math.sign(q.d)*lim);eye.x=p.x;eye.z=p.z}aim.set(c.x,c.y+.62,c.z);fov=48;snap=true
 }else{
  let rear=keys.has('b'),dir=c.phi+c.beta*.30;camYaw+=angleDiff(camYaw,dir)*(1-Math.exp(-dt*(c.drift?5.2:8.5)));let a=camYaw+(rear?Math.PI:0),sp=sat(c.v/80)
  if(camMode<2){
   let d=(camMode?7.7:5.25)*(portrait?1.35:1)+sp*.85+(c.boost>0?.55:0),h=(camMode?2.55:1.62)*(portrait?1.35:1)
   camPos.x=d;eye.set(c.x-Math.cos(a)*d,c.y+h,c.z-Math.sin(a)*d)
   let q=track.locate(eye.x,eye.z,c.i),lim=track.wall-.35;if(Math.abs(q.d)>lim){let p=track.at(q.s,Math.sign(q.d)*lim);eye.x=p.x;eye.z=p.z}
   aim.set(c.x+Math.cos(a)*4.5,c.y+.98-(camMode?.1:0)+(portrait?.5:0),c.z+Math.sin(a)*4.5);fov=(portrait?72:58)+sp*13+(c.boost>0?8:0)
  }else{let f=camMode===2?.55:2.05,h=camMode===2?c.spec.id==='rally'?1.40:c.spec.id==='hyper'?1.10:1.26:.62,b=c.h+(rear?Math.PI:0);eye.set(c.x+Math.cos(c.h)*(rear?-2.4:f),c.y+h,c.z+Math.sin(c.h)*(rear?-2.4:f));aim.set(eye.x+Math.cos(b)*10,eye.y-.35,eye.z+Math.sin(b)*10);fov=(portrait?78:64)+sp*12+(c.boost>0?7:0)}
  shake=Math.max(0,shake-dt*2.2);let j=shake*.10+sp*sp*.009+(c.rough||0)*sp*.03+(c.boost>0?.012:0),t=race.time*37;eye.x+=Math.sin(t*1.7)*j;eye.y+=Math.sin(t*2.3+1)*j;eye.z+=Math.cos(t*1.9)*j
 }
 camFov=snap?fov:camFov+(fov-camFov)*Math.min(1,dt*5);cam.position.copy(eye);cam.up.set(0,1,0);cam.lookAt(aim);if(!snap)cam.rotateZ(-c.yaw*sat(c.v/40)*.030);if(cam.fov!==camFov){cam.fov=camFov;cam.updateProjectionMatrix()}cam.updateMatrixWorld()
}
function draw(dt){
 R.info.reset();sky.position.copy(camera_.position)
 let c=race.player
 if(look.cast){let t=sunLight.target.position,cell=104/sunLight.shadow.mapSize.x*8;t.set(Math.round((c.x+Math.cos(camYaw)*20)/cell)*cell,c.y,Math.round((c.z+Math.sin(camYaw)*20)/cell)*cell);sunLight.position.copy(t).addScaledVector(shared.uSunDir.value,130);sunLight.target.updateMatrixWorld();R.shadowMap.needsUpdate=true}
 let decals=[...effects.blob,...effects.head,...effects.tail]
 // Planar reflection: the road is graded flat enough for one plane per frame.
 if(look.wet>.05){
  let h=c.y,cam=camera_,m=mirrorCam;m.projectionMatrix.copy(cam.projectionMatrix);m.position.set(cam.position.x,2*h-cam.position.y,cam.position.z)
  let f=cam.getWorldDirection(new V3()),u=new V3(0,1,0).applyQuaternion(cam.quaternion);m.up.set(u.x,-u.y,u.z);m.lookAt(m.position.x+f.x,m.position.y-f.y,m.position.z+f.z);m.updateMatrixWorld();m.matrixWorldInverse.copy(m.matrixWorld).invert()
  shared.uMirrorVP.value.multiplyMatrices(m.projectionMatrix,m.matrixWorldInverse);scenery.roads.visible=false;for(let d of decals)d.visible=false;shared.uMirror.value=null
  let s=R.shadowMap.needsUpdate;R.setRenderTarget(mirrorRT);R.clear();R.render(world,m);R.shadowMap.needsUpdate=false;shared.uMirror.value=mirrorRT.texture;scenery.roads.visible=true;for(let d of decals)d.visible=true;effects.head.forEach((d,i)=>d.visible=!carViews[i].car.me)
 }
 // One face of the live reflection cube per frame.
 if(quality.cube){
  let all=!shared.uCubeOn.value;for(let v of carViews)v.root.visible=false;wheels.visible=false;cubeCam.position.set(c.x,c.y+1,c.z)
  if(all){cubeCam.update(R,world)}else{let f=cubeCam.children[cubeFace=(cubeFace+1)%6];cubeCam.updateMatrixWorld();let gm=cubeRT.texture.generateMipmaps;cubeRT.texture.generateMipmaps=cubeFace===5;R.setRenderTarget(cubeRT,cubeFace);R.clear();R.render(world,f);cubeRT.texture.generateMipmaps=gm}
  R.setRenderTarget(null);for(let v of carViews)v.root.visible=true;wheels.visible=true;if(!shared.uCubeOn.value)shared.uCubeOn.value=1
 }
 let u=post.final;u.time.value=shared.uTime.value;u.blur.value=dt>0?Math.min(1.2,.0125/dt):0;u.speed.value=screen==='hud'?sat(c.v/85)**2*(c.boost>0?1.35:.8):0;u.drops.value=look.rain?camMode===3&&screen==='hud'?1:.45:0
 post.render(world,camera_,look,shared.uSunDir.value)
}
function advance_(dt){
 shared.uTime.value+=dt
 if(screen==='hud'||screen==='end'){
  if(intro>0){intro-=dt;if(intro<=0)skipIntro()}
  else{
   let n=Math.max(1,Math.ceil(dt*120));for(let i=0;i<n;i++){if(!race.player.done&&race.state!=='show')readInput(race.player,dt/n);stepRace(race,dt/n)}
   let me=race.player;stuck=race.state==='run'&&me.gas>.5&&me.v<2.5&&race.time>4?stuck+dt:0
   for(let c of race.cars)smokeAt(c,dt)
   handle(race.events)
   if(fireworks>0){fireworks-=dt;if(Math.random()<dt*4)burstSky()}
   if(endT>0){endT-=dt;if(endT<=0){endT=0;finishRace()}}
   if(audio){let q=race.cars.filter(c=>c!==me).map(c=>{let dx=c.x-me.x,dz=c.z-me.z,d=Math.hypot(dx,dz);return {dist:d,side:(-dx*Math.sin(me.h)+dz*Math.cos(me.h))/Math.max(4,d),rate:c.v-me.v,rpm:c.rpm,gas:c.gas}}).sort((a,b)=>a.dist-b.dist),s=Math.min(me.s,track.L-me.s);audio.update(me,q,{wet:race.wet,crowd:Math.max(0,1-s/130)})}
  }
  sayT-=dt;if(sayT<=0&&gp$('gpSay').textContent)gp$('gpSay').textContent=''
 }
 poseCars();moveCamera(dt);fx.update(dt,camera_.position,camera_.position.clone().sub(prevEye).multiplyScalar(dt>0?Math.min(1,.9)/dt:0).clampLength(0,90));prevEye.copy(camera_.position)
}
function tick(t){
 if(!on)return;raf=requestAnimationFrame(tick)
 let dt=Math.min(.066,Math.max(.001,(t-lastT)/1000)),raw=(t-lastT);lastT=t;frameNo++
 if(screen==='load')return
 let frozen=screen==='stop'||screen==='photo'||screen==='options'&&backTo==='stop'
 if(frozen){moveCamera(dt)}else advance_(dt)
 draw(frozen?0:dt);if(screen==='hud'&&intro<=0&&frameNo%2===0)hud_(dt)
 // Hold the frame rate by adjusting internal resolution.
 if(raw<200){slow+=((raw>21?1:raw<15?-.35:0)-slow)*.03;if(slow>.55&&scale>.56){scale=Math.max(.55,scale-.12);slow=0;resizeView()}else if(slow<-.33&&scale<1){scale=Math.min(1,scale+.06);slow=0;resizeView()}}
}
return {open,close,get on(){return on},debug:{get race(){return race},get track(){return track},get R(){return R},get camera(){return camera_},advance:advance_,draw,show,hud:hud_,beginRace,skip:skipIntro,save,setCam:m=>camMode=m,stopLoop(){cancelAnimationFrame(raf);raf=0;on=true},get scenery(){return scenery},get audio(){return audio},setOrbit:o=>Object.assign(orbit,o),get screen(){return screen},loadTrack,parade,setQuality(q){Object.assign(quality,q);resizeView()}}}
