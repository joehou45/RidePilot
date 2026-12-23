// Circuits: a closed centre line on real Puzi streets, a racing line and a braking profile.
const wrap=(a,n)=>((a%n)+n)%n,lerp=(a,b,t)=>a+(b-a)*t,sat=x=>Math.max(0,Math.min(1,x))
const smooth=(a,b,x)=>{let t=sat((x-a)/(b-a));return t*t*(3-2*t)}
const angleDiff=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a))
function dice(seed){let a=seed>>>0;return ()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const TRACKS={
 night:{name:'廟口之夜',en:'TEMPLE NIGHT',sub:'山通路 · 開元路 · 北通路 · 文明路',time:'雨夜',start:300,half:6,verge:1.2,laps:3,blurb:'從山通路衝進開元路，配天宮就在彎前。老街窄、路面濕，直角彎一個接一個。'},
 dusk:{name:'市場落日',en:'MARKET SUNSET',sub:'山通路 · 南通路 · 大同路 · 光復路',time:'黃昏',start:190,half:6.3,verge:1.2,laps:3,blurb:'沿第二市場南下，大同路迎著車流方向全開，繞過光復新路圓環再衝回市中心。'},
 dawn:{name:'校門晨光',en:'SCHOOL RUN',sub:'山通路 · 四維路 · 市東路 · 光復路',time:'清晨',start:140,half:7,verge:1.3,laps:3,blurb:'朴子國小前起跑，四維路拉到極速，市東路斜切回郵局口。三條裡最快的一條。'}
}
function makeTrack(id){
 const def=TRACKS[id],raw=TRACK_DATA[id].p,M=raw.length
 // Uniform cubic B-spline: curvature is continuous, so steering never snaps.
 let fine=[]
 for(let i=0;i<M;i++){
  let [a,b,c,d]=[-1,0,1,2].map(k=>raw[wrap(i+k,M)])
  for(let j=0;j<8;j++){
   let t=j/8,t2=t*t,t3=t2*t,w=[(1-3*t+3*t2-t3)/6,(4-6*t2+3*t3)/6,(1+3*t+3*t2-3*t3)/6,t3/6]
   fine.push([0,1].map(k=>a[k]*w[0]+b[k]*w[1]+c[k]*w[2]+d[k]*w[3]))
  }
 }
 let cum=[0]
 for(let i=1;i<=fine.length;i++){let a=fine[i-1],b=fine[i%fine.length];cum.push(cum[i-1]+Math.hypot(b[0]-a[0],b[1]-a[1]))}
 const L=cum.at(-1),N=Math.round(L/2),ds=L/N
 const t={id,def,L,N,ds,half:def.half,wall:def.half+def.verge}
 const F=()=>new Float32Array(N)
 Object.assign(t,{X:F(),Z:F(),Y:F(),TX:F(),TZ:F(),K:F(),line:F(),speed:F()})
 for(let i=0,j=0;i<N;i++){
  let s=wrap(i*ds+def.start,L)
  j=0;let lo=0,hi=cum.length-1
  while(hi-lo>1){let m=lo+hi>>1;cum[m]<=s?lo=m:hi=m}
  let a=fine[lo],b=fine[(lo+1)%fine.length],f=(s-cum[lo])/(cum[lo+1]-cum[lo])
  t.X[i]=lerp(a[0],b[0],f);t.Z[i]=lerp(a[1],b[1],f)
 }
 for(let i=0;i<N;i++){
  let a=wrap(i-1,N),b=(i+1)%N,x=t.X[b]-t.X[a],z=t.Z[b]-t.Z[a],l=Math.hypot(x,z)
  t.TX[i]=x/l;t.TZ[i]=z/l;t.Y[i]=height(t.X[i],t.Z[i])
 }
 function blur(arr,r,n){
  let src=Float32Array.from(arr)
  for(let k=0;k<n;k++){
   let sum=0;for(let i=-r;i<=r;i++)sum+=src[wrap(i,N)]
   for(let i=0;i<N;i++){arr[i]=sum/(2*r+1);sum+=src[(i+r+1)%N]-src[wrap(i-r,N)]}
   src.set(arr)
  }
 }
 // A gently graded profile. The DTM is 20 m and too coarse for bumps at 250 km/h.
 blur(t.Y,30,3)
 for(let i=0;i<N;i++)t.K[i]=angleDiff(Math.atan2(t.TZ[wrap(i-2,N)],t.TX[wrap(i-2,N)]),Math.atan2(t.TZ[(i+2)%N],t.TX[(i+2)%N]))/(4*ds)
 blur(t.K,2,2)
 // Racing line: relax a string between the kerbs, coarse to fine.
 const lim=t.half-1.55,o=t.line
 for(let step of [24,12,6,3])for(let n=0;n<(step>6?260:160);n++)for(let i=0;i<N;i++){
  let a=wrap(i-step,N),b=(i+step)%N
  let mx=(t.X[a]-t.TZ[a]*o[a]+t.X[b]-t.TZ[b]*o[b])/2-t.X[i],mz=(t.Z[a]+t.TX[a]*o[a]+t.Z[b]+t.TX[b]*o[b])/2-t.Z[i]
  let want=-mx*t.TZ[i]+mz*t.TX[i]
  o[i]=Math.max(-lim,Math.min(lim,lerp(o[i],want,.6)))
 }
 blur(o,3,2)
 let px=i=>t.X[i]-t.TZ[i]*o[i],pz=i=>t.Z[i]+t.TX[i]*o[i]
 t.LK=F()
 for(let i=0;i<N;i++){
  let a=wrap(i-4,N),b=(i+4)%N
  let u=Math.atan2(pz(i)-pz(a),px(i)-px(a)),v=Math.atan2(pz(b)-pz(i),px(b)-px(i))
  t.LK[i]=angleDiff(u,v)/(4*ds)
 }
 blur(t.LK,3,2)
 t.profile=(lat,brake,top)=>{
  let v=new Float32Array(N)
  for(let i=0;i<N;i++)v[i]=Math.min(top,Math.sqrt(lat/Math.max(1e-4,Math.abs(t.LK[i]))))
  for(let k=0;k<2;k++)for(let i=N-1;i>=0;i--){let n=(i+1)%N;v[i]=Math.min(v[i],Math.sqrt(v[n]**2+2*brake*ds))}
  return v
 }
 t.speed=t.profile(20,17,78)
 // Corners for kerbs, boards and brake markers.
 t.corners=[]
 for(let i=0;i<N;i++)if(Math.abs(t.K[i])>.0105&&Math.abs(t.K[wrap(i-1,N)])<=.0105){
  let j=i,peak=0
  while(Math.abs(t.K[wrap(j,N)])>.0105&&j-i<N/2){peak=Math.abs(t.K[wrap(j,N)])>Math.abs(peak)?t.K[wrap(j,N)]:peak;j++}
  let last=t.corners.at(-1)
  if(last&&i-last.b<9&&Math.sign(last.k)===Math.sign(peak)){last.b=j;if(Math.abs(peak)>Math.abs(last.k))last.k=peak}
  else if(j-i>3)t.corners.push({a:i,b:j,k:peak})
 }
 const cell=20,hash=new Map(),key=(x,z)=>Math.floor(x/cell)*100003+Math.floor(z/cell)
 for(let i=0;i<N;i++){let k=key(t.X[i],t.Z[i]);hash.has(k)?hash.get(k).push(i):hash.set(k,[i])}
 // Nearest centre-line sample within reach metres.
 t.near=(x,z,reach=60)=>{
  let best=reach*reach,hit=-1
  for(let a=-Math.ceil(reach/cell);a<=Math.ceil(reach/cell);a++)for(let b=-Math.ceil(reach/cell);b<=Math.ceil(reach/cell);b++){
   let list=hash.get(key(x+a*cell,z+b*cell))
   if(list)for(let i of list){let d=(t.X[i]-x)**2+(t.Z[i]-z)**2;if(d<best){best=d;hit=i}}
  }
  return hit<0?null:{i:hit,d:Math.sqrt(best)}
 }
 t.locate=(x,z,hint)=>{
  let best=Infinity,hit=hint
  for(let k=-14;k<=14;k++){let i=wrap(hint+k,N),d=(t.X[i]-x)**2+(t.Z[i]-z)**2;if(d<best){best=d;hit=i}}
  let ax=x-t.X[hit],az=z-t.Z[hit],along=ax*t.TX[hit]+az*t.TZ[hit]
  return {i:hit,s:wrap(hit*ds+along,L),d:-ax*t.TZ[hit]+az*t.TX[hit]}
 }
 t.at=(s,d=0)=>{
  let f=wrap(s,L)/ds,i=Math.floor(f)%N,j=(i+1)%N;f-=Math.floor(f)
  let tx=lerp(t.TX[i],t.TX[j],f),tz=lerp(t.TZ[i],t.TZ[j],f),l=Math.hypot(tx,tz);tx/=l;tz/=l
  return {x:lerp(t.X[i],t.X[j],f)-tz*d,z:lerp(t.Z[i],t.Z[j],f)+tx*d,y:lerp(t.Y[i],t.Y[j],f),tx,tz,i}
 }
 // Street names along the lap, from the mapped ways under each section.
 const parts=TRACK_DATA[id].streets.map(([i,n])=>[wrap(i*L/M-def.start,L),n]).sort((a,b)=>a[0]-b[0])
 t.street=s=>{let hit=parts.at(-1)[1];for(let [at,n] of parts)if(at<=s)hit=n;return hit}
 t.level=s=>{let f=wrap(s,L)/ds,i=Math.floor(f)%N;return lerp(t.Y[i],t.Y[(i+1)%N],f-Math.floor(f))}
 // Lamps alternate sides. An even count keeps the pattern continuous over the start line.
 t.lamps=2*Math.round(L/2/26);t.lampGap=L/t.lamps
 return t
}
