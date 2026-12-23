// Vehicle dynamics, rivals and race direction. No rendering, so it can be run headless.
const SPECS={
 gt:{id:'gt',name:'嵐 GT',maker:'KAZE MOTOR',kind:'前置後驅 · 直六雙渦輪',price:0,top:74,power:830,launch:14.5,grip:20.5,drift:1.0,mass:1.42,axles:[1.38,-1.36],tyre:.345,track:.80,len:2.3,wide:.97,redline:7600,voice:'six',stats:[7,7,9],note:'重心平衡，尾巴好放也好收。'},
 rally:{id:'rally',name:'虎 RS',maker:'HOKO WORKS',kind:'四驅 · 水平對臥四缸',price:9000,top:71,power:790,launch:18.5,grip:22.5,drift:1.09,mass:1.26,axles:[1.27,-1.26],tyre:.335,track:.82,len:2.04,wide:.99,redline:7200,voice:'four',stats:[6,9,10],note:'出彎最快，雨夜的王牌。'},
 hyper:{id:'hyper',name:'雷 V10',maker:'LEI AUTOMOBILI',kind:'中置後驅 · 自然進氣 V10',price:24000,top:83,power:1090,launch:16.5,grip:23.5,drift:.93,mass:1.31,axles:[1.33,-1.34],tyre:.338,track:.84,len:2.3,wide:1.02,redline:9000,voice:'ten',stats:[10,9,6],note:'極速最高，煞車要早，油門要穩。'}
}
const RIVALS=[['糖廠快車','蒜頭 · 11'],['媽祖乾女兒','配天宮 · 23'],['東石蚵王','漁港 · 8'],['文化路阿嘉','夜市 · 77'],['刺繡姐','刺繡館 · 36'],['水牛厝老周','田中央 · 5'],['故宮小隊長','太保 · 91']]
const NOS_TIME=3.2
function newCar(spec,up={}){
 let k=1+.028*(up.engine||0)
 return {spec,top:spec.top*(1+.018*(up.engine||0)),power:spec.power*k*k,launch:spec.launch*k,grip:spec.grip*(1+.03*(up.grip||0)),tank:1+.22*(up.nos||0),
  x:0,z:0,y:0,h:0,phi:0,v:0,beta:0,yaw:0,steer:0,gas:0,brake:0,hand:0,i:0,s:0,d:0,lap:0,total:0,half:false,
  drift:0,driftHold:0,nos:.35,boost:0,gear:1,rpm:900,shift:0,ax:0,ay:0,wheel:0,draft:0,hit:0,scrape:0,done:0,laps:[],lapStart:0,wrong:0,pitch:0,roll:0,air:0}
}
function placeCar(car,track,s,d=0){
 let p=track.at(s,d)
 Object.assign(car,{x:p.x,z:p.z,y:p.y,h:Math.atan2(p.tz,p.tx),v:0,beta:0,yaw:0,drift:0,i:p.i,s:wrap(s,track.L),d,boost:0,gear:1,rpm:900,wrong:0})
 car.phi=car.h
}
function gearbox(car,dt,events){
 let top=car.top*1.08,ratio=[0,.21,.36,.52,.68,.84,1.02],n=6
 let part=car.v/top,g=car.gear
 car.shift=Math.max(0,car.shift-dt)
 let revs=part/ratio[g]
 if(!car.shift){
  if(revs>.985&&g<n){car.gear++;car.shift=.13;events?.push(['shift',1])}
  else if(g>1&&part/ratio[g-1]<.80){car.gear--;car.shift=.1;events?.push(['shift',-1])}
 }
 revs=part/ratio[car.gear]
 let idle=900,want=Math.max(idle,car.spec.redline*Math.min(1.02,revs))
 if(car.v<6)want=Math.max(want,idle+car.gas*car.spec.redline*.55)
 car.rpm+=(want-car.rpm)*Math.min(1,dt*(car.shift?26:14))
}
// Velocity heading (phi) and body heading (h) are separate. Their difference is the drift angle.
function stepCar(car,track,dt,wet,events){
 let {spec}=car,v=car.v,gas=car.gas,brake=car.brake
 let grip=car.grip*(wet?spec.id==='rally'?.95:.88:1)
 let steer=car.steer
 let nos=car.boost>0
 if(nos){
  car.boost-=dt;car.nos=Math.max(0,car.nos-dt/(NOS_TIME*car.tank));if(!car.nos)car.boost=0
 }
 let limit=car.top*(1+.11*nos+.045*car.draft)
 let pull=Math.min(spec.launch*(wet?.86:1),car.power/Math.max(8,v))*(nos?1.55:1)*(car.shift>.03&&!nos?.35:1)*(1+.3*car.draft)
 let drag=pull&&car.power/car.top*(v/limit)**3
 let acc=gas*pull-drag-.35-(1-gas)*1.6*sat(v/8)-brake*(wet?17:20)-car.hand*4
 // Drift state: opened by the handbrake or a brake tap while turning, held by steering and throttle.
 let slip=car.beta
 if(!car.drift&&v>13&&Math.abs(steer)>.35&&(car.hand||brake>.4&&Math.abs(steer)>.6&&gas>.4)){car.drift=Math.sign(steer);car.driftHold=.28;events?.push(['drift'])}
 let rate
 if(car.drift){
  car.driftHold=Math.max(0,car.driftHold-dt)
  let want=(steer*(.50+.17*gas)+car.drift*.13)*spec.drift*smooth(7,18,v)
  if(Math.sign(want)!==car.drift&&Math.abs(want)>.25)car.drift=Math.sign(want)
  let turn=grip*1.03*spec.drift*Math.tanh(slip*3.1)/Math.max(9,v)
  rate=turn+(want-slip)*4.1
  car.phi+=turn*dt
  acc-=2.4*Math.abs(Math.sin(slip))*(v/30)
  if(v<9||!car.driftHold&&!car.hand&&Math.abs(steer)<.16&&Math.abs(slip)<.16||car.driftHold<=0&&Math.abs(slip)<.05){car.drift=0;events?.push(['grip'])}
 }else{
  let most=Math.min(2.15,grip/Math.max(5,v))*sat(v/3.5)
  rate=steer*most*(1-.14*brake)
  let settle=1-Math.exp(-dt*(wet?6.5:9))
  car.phi+=rate*dt+slip*settle*.8
  // Tyres scrub speed when leaning on the limit.
  acc-=Math.abs(steer)**2*smooth(12,40,v)*3.1
 }
 car.yaw+=(rate-car.yaw)*Math.min(1,dt*(car.drift?9:12))
 car.h+=car.yaw*dt
 car.beta=angleDiff(car.phi,car.h)
 if(!car.drift)car.phi+=car.beta*(1-Math.exp(-dt*5))
 car.beta=Math.max(-1.05,Math.min(1.05,angleDiff(car.phi,car.h)));car.phi=car.h-car.beta
 car.v=Math.max(0,v+acc*dt)
 if(car.reverse&&car.v<.5)car.v=0
 car.ax=acc;car.ay=car.v*car.yaw
 car.x+=Math.cos(car.phi)*car.v*dt;car.z+=Math.sin(car.phi)*car.v*dt
 car.wheel+=car.v*dt/spec.tyre
 // Barrier contact in track space.
 let p=track.locate(car.x,car.z,car.i),side=Math.sign(p.d),room=track.wall-.98-.55*Math.abs(Math.sin(angleDiff(Math.atan2(track.TZ[p.i],track.TX[p.i]),car.h)))
 car.scrape=Math.max(0,car.scrape-dt*4)
 if(Math.abs(p.d)>room){
  let tx=track.TX[p.i],tz=track.TZ[p.i],nx=-tz*side,nz=tx*side
  let vx=Math.cos(car.phi)*car.v,vz=Math.sin(car.phi)*car.v,out=vx*nx+vz*nz,along=vx*tx+vz*tz
  let over=Math.abs(p.d)-room
  car.x-=nx*over;car.z-=nz*over;p.d-=side*over
  if(out>0){
   let impact=out
   vx-=nx*out*1.22;vz-=nz*out*1.22
   let keep=1-Math.min(.42,.004+impact*.021)
   car.v=Math.hypot(vx,vz)*keep
   if(car.v>.1)car.phi=Math.atan2(vz,vx)
   // Nudge the nose back along the wall so that a clip does not become a dead stop.
   let face=Math.atan2(tz*Math.sign(along||1),tx*Math.sign(along||1))
   car.h+=angleDiff(car.h,face)*Math.min(.55,.08+impact*.04)
   car.scrape=1
   if(impact>2.2){car.drift=0;car.hit=Math.min(1,impact/16);events?.push(['wall',impact,side])}
   else events?.push(['scrape',impact,side])
  }
 }
 // Off the tarmac: a rougher, slower verge.
 car.rough=smooth(track.half+.2,track.half+1.2,Math.abs(p.d))
 if(car.rough&&car.v>26)car.v-=car.rough*7*dt
 let was=car.s
 car.i=p.i;car.s=p.s;car.d=p.d;car.y=track.level(p.s)
 let moved=p.s-was
 if(moved<-track.L/2)moved+=track.L
 if(moved>track.L/2)moved-=track.L
 car.total+=moved
 car.wrong=Math.cos(angleDiff(Math.atan2(track.TZ[p.i],track.TX[p.i]),car.phi))<-.3&&car.v>3?car.wrong+dt:0
 gearbox(car,dt,events)
 car.pitch+=(-car.ax*.0021-car.pitch)*Math.min(1,dt*7)
 car.roll+=(Math.max(-22,Math.min(22,car.ay))*.0026-car.roll)*Math.min(1,dt*7)
 car.hit=Math.max(0,car.hit-dt*1.6)
}
function bump(a,b,events){
 let dx=b.x-a.x,dz=b.z-a.z
 if(dx*dx+dz*dz>30)return
 for(let i of [-1.22,0,1.22])for(let j of [-1.22,0,1.22]){
  let x=b.x+Math.cos(b.h)*j-a.x-Math.cos(a.h)*i,z=b.z+Math.sin(b.h)*j-a.z-Math.sin(a.h)*i
  let d=Math.hypot(x,z),r=a.spec.wide+b.spec.wide
  if(d>=r||d<.001)continue
  x/=d;z/=d
  let push=(r-d)/2
  a.x-=x*push;a.z-=z*push;b.x+=x*push;b.z+=z*push
  let vel=c=>[Math.cos(c.phi)*c.v,Math.sin(c.phi)*c.v]
  let [ax,az]=vel(a),[bx,bz]=vel(b),close=(ax-bx)*x+(az-bz)*z
  if(close>0){
   let q=close*.62,ma=b.spec.mass/(a.spec.mass+b.spec.mass)*2*q,mb=2*q-ma
   ax-=x*ma;az-=z*ma;bx+=x*mb;bz+=z*mb
   for(let [c,vx,vz] of [[a,ax,az],[b,bx,bz]]){c.v=Math.hypot(vx,vz);if(c.v>1)c.phi+=angleDiff(c.phi,Math.atan2(vz,vx))*.6}
   if(close>1.2)events?.push(['touch',close,(a.x+b.x)/2,(a.z+b.z)/2])
  }
  return
 }
}
// Rivals use the same tyres and engine. Skill changes their braking point and corner speed.
function driveRival(car,race,dt){
 let {track}=race,ai=car.ai
 let ahead=5+car.v*.42,i=wrap(car.i+Math.round(ahead/track.ds),track.N)
 let offset=track.line[i]*ai.tidy+ai.lane
 // Look for slower traffic and pick the freer side.
 let gap=Infinity,block=null
 for(let c of race.cars)if(c!==car){
  let ds=c.total-car.total
  if(ds>0&&ds<9+car.v*.55&&Math.abs(c.d-car.d)<2.35&&ds<gap){gap=ds;block=c}
 }
 let shift=0
 if(block&&block.v<car.v+3){
  let side=block.d>0?-1:1
  if(Math.abs(block.d)<1.2)side=car.d>=block.d?1:-1
  shift=block.d+side*2.75-offset
 }
 ai.shift+=(shift-ai.shift)*Math.min(1,dt*2.2)
 let lim=track.half-1.15,d=Math.max(-lim,Math.min(lim,offset+ai.shift))
 let tx=track.X[i]-track.TZ[i]*d,tz=track.Z[i]+track.TX[i]*d
 let error=angleDiff(car.phi+car.beta*.4,Math.atan2(tz-car.z,tx-car.x))
 car.steer=Math.max(-1,Math.min(1,error*car.v/ahead*2/(car.grip/Math.max(5,car.v))*1.0))
 if(car.v<5)car.steer=Math.max(-1,Math.min(1,error*2))
 // Slight catch-up keeps the pack in view. It is symmetric and capped at 5%.
 let lead=race.player?car.total-race.player.total:0
 let pace=ai.skill*(1-Math.max(-.05,Math.min(.05,lead/track.L*.9*race.band)))
 let look=wrap(car.i+Math.round((2+car.v*.09)/track.ds),track.N)
 let want=ai.profile[look]*pace
 if(gap<4.6&&block.v<car.v)want=Math.min(want,block.v+.5)
 car.gas=car.v<want?1:0;car.brake=car.v>want*1.035?sat((car.v-want)/5):0;car.hand=0
 if(car.nos>.8&&!car.boost&&want>car.v+9&&Math.abs(car.steer)<.2&&race.time>9+ai.lane*2)car.boost=NOS_TIME*car.tank
}
const DIFFICULTY=[{name:'輕鬆',skill:.76,band:1.5,pay:.8},{name:'標準',skill:.85,band:1.2,pay:1},{name:'硬派',skill:.95,band:.7,pay:1.4}]
function makeRace({track,mode,spec,up,difficulty=1,rivals=7,laps}){
 let diff=DIFFICULTY[difficulty],wet=track.id==='night',rnd=dice(track.L*10+difficulty)
 let race={track,mode,wet,diff,laps:laps||track.def.laps,cars:[],time:0,clock:-4.2,band:diff.band,state:'grid',events:[],score:0,chain:0,chainTime:0,mult:1,near:0,ghost:null,trace:[],best:Infinity,launch:0}
 let me=newCar(spec,up);me.me=true;race.player=me
 if(mode==='race'){
  let kinds=Object.values(SPECS)
  let slots=rivals+1,mine=slots-1
  for(let k=0,r=0;k<slots;k++){
   let car
   if(k===mine)car=me
   else{
    car=newCar(kinds[(k*2+1)%3]);let rank=1-k/slots
    let s=diff.skill+.035*rank-.02*(k%2)
    // Rivals are balanced around the player's car so every garage choice gives a fair race.
    let mixSpec=(a,b)=>a*.35+b*.65
    car.top=mixSpec(car.top,me.top);car.power=mixSpec(car.power,me.power);car.grip=mixSpec(car.grip,me.grip);car.launch=mixSpec(car.launch,me.launch)
    car.ai={skill:s,tidy:.86+.14*rnd(),lane:(rnd()-.5)*1.3,shift:0,react:.08+.3*rnd()}
    car.ai.profile=track.profile(car.grip*(wet?.88:1)*.95,wet?13.5:16,car.top*1.2)
    ;[car.name,car.team]=RIVALS[r%RIVALS.length];car.r=r++
   }
   placeCar(car,track,-9-k*8.5,(k%2?1:-1)*track.half*.38)
   car.total=-9-k*8.5
   race.cars.push(car)
  }
 }else{
  placeCar(me,track,-60);me.total=-60;race.cars.push(me);race.rolling=true
 }
 return race
}
function rankCars(race){
 return race.cars.slice().sort((a,b)=>(a.done||Infinity)-(b.done||Infinity)||b.total-a.total)
}
function bankChain(race){
 if(!race.chain)return
 let points=Math.round(race.chain*race.mult);race.score+=points
 race.events.push(['bank',points]);race.chain=0;race.mult=1;race.chainTime=0
}
function stepRace(race,dt){
 let {track,cars,player:me,events}=race
 race.clock+=dt
 if(race.state==='grid'){
  if(race.rolling&&race.clock<-1.6)race.clock=-1.6
  let left=Math.ceil(-race.clock)
  if(left!==race.lamp&&left<=3&&left>0&&!race.rolling){race.lamp=left;events.push(['lamp',left])}
  for(let c of cars){c.rpm+=((c.me?900+c.gas*c.spec.redline*.82:3600+900*Math.sin(race.clock*7+c.i))-c.rpm)*Math.min(1,dt*7)}
  // Perfect launch: hold the revs in the band as the lights go out.
  if(race.clock>=0){
   race.state='run';race.lamp=0
   let r=me.rpm/me.spec.redline
   race.launch=race.rolling?0:r>.62&&r<.9?2:r>.4?1:0
   if(race.launch===2){me.v=9;me.nos=Math.min(1,me.nos+.15)}else if(race.launch===1)me.v=4
   events.push(['go',race.launch])
  }
  return
 }
 race.time+=dt
 for(let c of cars){
  if(c.ai&&race.time<c.ai.react)continue
  if(c.done||c.auto){c.ai??={skill:.72,tidy:1,lane:0,shift:0,profile:track.profile(17,12,60)};driveRival(c,race,dt);if(c.done)c.gas*=.62}
  else if(c.ai)driveRival(c,race,dt)
  // Slipstream.
  c.draft=Math.max(0,c.draft-dt*2)
  if(c.v>32)for(let o of cars)if(o!==c){
   let ds=o.total-c.total
   if(ds>4&&ds<26&&Math.abs(o.d-c.d)<1.7&&o.v>28)c.draft=Math.min(1,c.draft+dt*2.9)
  }
  let before=c.total
  stepCar(c,track,dt,race.wet,c.me?events:null)
  if(c.draft>.4)c.nos=Math.min(1,c.nos+dt*.035)
  if(c.ai&&!c.boost)c.nos=Math.min(1,c.nos+dt*.03)
  let lap=Math.floor(c.total/track.L)
  if(c.total>=0&&before<0)c.lapStart=race.time
  if(lap>c.lap&&c.total>0){
   let frac=(c.total-lap*track.L)/Math.max(1,c.v),now=race.time-frac
   c.laps.push(now-c.lapStart);c.lapStart=now;c.lap=lap
   if(c.me)events.push(['lap',c.laps.at(-1),lap])
   if(!c.done&&lap>=race.laps){c.done=now;if(c.me){bankChain(race);events.push(['finish'])}}
  }
 }
 for(let i=0;i<cars.length;i++)for(let j=0;j<i;j++)bump(cars[i],cars[j],cars[i].me||cars[j].me?events:null)
 if(me.done)return
 // Style points and nitro.
 race.chainTime=Math.max(0,race.chainTime-dt)
 let angle=Math.abs(me.beta)
 if(me.drift&&angle>.16&&me.v>12){
  race.chain+=angle*me.v*dt*11;race.chainTime=1.3
  race.mult=Math.min(5,1+Math.floor(race.chain/900))
  me.nos=Math.min(1,me.nos+dt*(.10+angle*.17))
 }
 for(let c of cars)if(c!==me){
  let near=Math.abs(c.total-me.total)<2.6&&Math.abs(c.d-me.d)<2.6&&Math.abs(c.d-me.d)>1.9&&me.v-c.v>4
  if(near&&!(c.passed>race.time)){c.passed=race.time+4;race.chain+=250;race.chainTime=1.3;me.nos=Math.min(1,me.nos+.07);events.push(['near'])}
 }
 if(events.some(e=>e[0]==='wall'&&e[1]>5||e[0]==='touch'&&e[1]>5)&&race.chain){race.chain=0;race.mult=1;race.chainTime=0;events.push(['lost'])}
 else if(race.chain&&!race.chainTime)bankChain(race)
 if(race.mode==='time'){
  if(!race.trace.length||race.time-race.trace.at(-1)[0]>.1)race.trace.push([race.time,me.x,me.z,me.h,me.lap,me.total])
 }
}
