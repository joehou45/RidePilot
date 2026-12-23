'use strict'
const $=id=>document.getElementById(id),clamp=(x,l,h)=>Math.max(l,Math.min(h,x)),mix=(a,b,f)=>a+(b-a)*f
const P=city.points, out=P.map(()=>[]), links=[], grid=new Map()
const gridKey=(x,z)=>Math.floor(x/100)*10000+Math.floor(z/100)
const nameOf=e=>e.name||['','巷道','區域道路','主要道路','幹道'][e.size]
const fmt=d=>d<1000?Math.round(d)+' m':(d/1000).toFixed(2)+' km'
const delta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a))
const turn=(a,b)=>delta(a.angle,b.angle)
function arrow(t){
 return Math.abs(t)>2.72?'↶':t< -1.05?'←':t<-.42?'↖':t>1.05?'→':t>.42?'↗':'↑'
}
const heading=(a)=>['東','東南','南','西南','西','西北','北','東北'][(Math.round(a*4/Math.PI)+8)%8]
const raw=Uint8Array.from(atob(dem.grid),x=>x.charCodeAt(0)), heights=new Int16Array(raw.buffer)
function height(x,z){
 let u=clamp((x-dem.x)/20,0,dem.w-1.001),v=clamp((z-dem.z)/20,0,dem.h-1.001)
 let i=(v|0)*dem.w+(u|0),j=i+dem.w
 return mix(mix(heights[i],heights[i+1],u%1),mix(heights[j],heights[j+1],u%1),v%1)*.1
}
function point(e,d,side=0){return [e.x+d*e.dx-side*e.dz,e.z+d*e.dz+side*e.dx]}
function project(e,x,z){return clamp((x-e.x)*e.dx+(z-e.z)*e.dz,0,e.len)}
function nearEdges(x,z,r){
 let a=new Set()
 for(let i=x-r;i<=x+r+100;i+=100)for(let j=z-r;j<=z+r+100;j+=100){
  let cell=grid.get(gridKey(i,j));if(cell)for(let e of cell)a.add(e)
 }
 return a
}
function edge(a,b,size,one,name,way){
 const [x,z]=P[a], [X,Z]=P[b],len=Math.hypot(X-x,Z-z)
 const section=widthData.profiles[way]
 let e={a,b,x,z,len,size,one,name,way,section,angle:Math.atan2(Z-z,X-x),dx:(X-x)/len,dz:(Z-z)/len,width:section.m/2}
 out[a].push(e);return e
}
for(let [a,b,size,one,n,id] of city.roads){
 let e=edge(a,b,size,one,n,id)
 if(!one){e.rev=edge(b,a,size,one,n,id);e.rev.rev=e}
 links.push(e)
 for(let i=0;i<=Math.ceil(e.len/35);i++){
  let k=gridKey(...point(e,Math.min(e.len,35*i)))
  if(!grid.has(k))grid.set(k,new Set())
  grid.get(k).add(e)
 }
}
function closest(x,z,list=links){
 let best,dist=Infinity
 for(let e of list){
  let d=project(e,x,z),[u,v]=point(e,d),m=Math.hypot(u-x,v-z)
  if(m<dist){dist=m;best={e,d,x:u,z:v,dist}}
 }
 return best
}
const spawn=links.find(e=>e.name==='山通路' && P[e.a][2]===2312791587 && P[e.b][2]===2312791580)
let incoming=null,current=spawn, offset=30,km=0,speed=0,mode='pause',target=null,route=[],planned=null,ride=false
let message='',yaw=current.angle,lean=0,state={rain:false},first=true,visited=new Map()
const savedKey='ridepilot.puzi.01'
function saveTrip(){
 try{localStorage.setItem(savedKey,JSON.stringify([P[current.a][2],P[current.b][2],offset,km]))}catch{}
}
function restoreTrip(){
 try{
  let [a,b,d,k]=JSON.parse(localStorage.getItem(savedKey)),start=P.findIndex(p=>p[2]===a)
  let e=out[start]?.find(e=>P[e.b][2]===b)
  if(e&&d>=0&&d<=e.len&&Number.isFinite(k)){current=e;offset=d;km=k;yaw=e.angle}
 }catch{}
}
restoreTrip()
function resetTrip(){
 stop();clearDriver();resetView();incoming=null;current=spawn;offset=30;km=0;yaw=current.angle;visited.clear();cancelPlan();saveTrip()
}
function planTo(hit,label){
 // Dijkstra on directed OSM node IDs. Finish at the projection, not an arbitrary nearby junction.
 let dist=new Float64Array(P.length).fill(Infinity),prev=[],queue=[current.b]
 dist[current.b]=current.len-offset
 while(queue.length){
  let j=0
  for(let i=1;i<queue.length;i++)if(dist[queue[i]]<dist[queue[j]])j=i
  let a=queue[j];queue[j]=queue.at(-1);queue.pop()
  for(let e of out[a])if(dist[a]+e.len<dist[e.b]){
   if(!isFinite(dist[e.b]))queue.push(e.b)
   prev[e.b]=e;dist[e.b]=dist[a]+e.len
  }
 }
 let e=hit.e,d=hit.d
 if(e.rev&&dist[e.b]+e.len-d<dist[e.a]+d){d=e.len-d;e=e.rev}
 let path=[e]
 if(hit.e===current||hit.e.rev===current){
  let f=hit.e===current?hit.d:current.len-hit.d
  if(f>=offset){e=current;d=f;path=[]}
 }
 if(path.length){
  if(!isFinite(dist[e.a]))return false
  for(let n=e.a;n!==current.b;n=prev[n].a)path.unshift(prev[n])
 }
 target={...hit,e,d,label};route=path;planned=null;message=''
 return true
}
const remaining=()=>target?Math.max(0,(route.length?current.len+route.slice(0,-1).reduce((n,e)=>n+e.len,0):0)+target.d-offset):0
function cancelPlan(){route=[];target=null;planned=null;message=''}
function options(e){
 let roads=out[e.b].filter(x=>x!==e.rev)
 return (roads.length?roads:out[e.b]).slice().sort((a,b)=>turn(e,a)-turn(e,b))
}
function decision(){
 let e=current,d=e.len-offset,steps=0
 while(steps++<P.length){
  let opts=options(e)
  if(opts.length>1||opts[0]===e.rev||Math.abs(turn(e,opts[0]))>.65)return {e,d,opts}
  e=opts[0];d+=e.len
 }
 return {e:current,d:current.len-offset,opts:options(current)}
}
function autoRoad(e,opts){
 // Prefer unvisited streets, occasionally favor a branch instead of the straight road.
 const score=r=>(visited.get(r)||0)*8-Math.min(3,r.size)*.25+Math.abs(turn(e,r))*.14
 const sorted=opts.slice().sort((a,b)=>score(a)-score(b))
 if(sorted.length>1 && (e.b%3===0)){
  let alt=sorted.find(r=>Math.abs(turn(e,r))>.55 && score(r)<score(sorted[0])+1)
  if(alt)return alt
 }
 return sorted[0]
}
function nextPlan(){
 let j=decision(),choice=planned?.node===j.e.b?planned.edge:null
 if(target){
  let firstBack=route[0]===current.rev&&current.rev
  if(firstBack)return {e:current,d:current.len-offset,opts:[...options(current).filter(e=>e!==firstBack),firstBack],choice:firstBack}
  let i=route.indexOf(j.e)
  choice=j.e===current?route[0]:route[i+1]
  if(remaining()<=j.d+.01)choice=null
 }else if(mode==='auto')choice=autoRoad(j.e,j.opts)
 return {...j,choice}
}
function stop(note=''){
 mode='pause';speed=0;message=note;saveTrip()
}
function go(auto){
 clearDriver()
 if(!auto&&target)cancelPlan()
 if(auto)planned=null
 mode=auto?'auto':'manual';message=''
}
function choose(e){
 clearDriver()
 let j=decision()
 if(!j.opts.includes(e))return
 cancelPlan();planned={node:j.e.b,edge:e};go(false)
}
function advance(dt){
 if(dw.active)dwUpdate(dt)
 if(mode==='pause')return
 if(mode==='free'){freeStep(dt);return}
 let j=nextPlan(),gap=target?remaining():Infinity
 let wait=mode==='manual'&&!j.choice&&j.opts.length>1
 let need=wait?Math.min(gap,j.d):gap
 let speedLimit=[0,5.4,7.6,9,10.5][current.size]
 if(j.d<16&&j.choice&&Math.abs(turn(j.e,j.choice))>.48)speedLimit=Math.min(speedLimit,3.4+j.d*.37)
 if(dw.active&&!dw.lift)speedLimit*=1.24
 if(dw.active&&dw.lift)speedLimit=Math.max(speedLimit,21)
 if((!dw.active||dw.lift<1.9)&&typeof vehicles!=='undefined')for(let car of vehicles){
  if(car.node.visible&&car.edge===current&&car.s>offset)
   speedLimit=Math.min(speedLimit,Math.max(0,(car.s-offset-7)*.8))
 }
 for(let p of walkers)if(p.cross&&!p.wait&&p.e){
  let d=project(current,p.x,p.z)
  if(d>offset&&Math.hypot(...relative(current,p.x,p.z))<current.width+.4)
   speedLimit=Math.min(speedLimit,Math.max(0,(d-offset-3)*1.4))
 }
 let aim=Math.min(speedLimit,Math.sqrt(6*need))*(state.rain?.78:1)
 speed=clamp(aim,Math.max(0,speed-dt*4),speed+dt*3.5)
 let deltaS=Math.min(need,speed*dt)
 km+=deltaS/1000
 while(deltaS>=current.len-offset-1e-7){
  let left=current.len-offset
  if(target&&!route.length)break
  let opts=options(current)
  let next=target?route.shift():mode==='auto'?autoRoad(current,opts):planned?.node===current.b?planned.edge:opts.length===1?opts[0]:null
  if(!next){offset=current.len;stop('請選擇路口方向');return}
  if(planned?.node===current.b)planned=null
  visited.set(next,(visited.get(next)||0)+1)
  incoming=current;current=next;offset=0;deltaS=Math.max(0,deltaS-left)
 }
 offset+=deltaS
 if(target&&remaining()<.02){
  let label=target.label;offset=target.d;cancelPlan();stop('已抵達 '+label+' 附近')
 }else if(wait&&j.d<.02){offset=current.len;stop('請選擇路口方向')}
}
