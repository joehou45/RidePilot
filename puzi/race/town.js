// Town plan: rasterise streets, mapped footprints, schools and the circuit, then fit lots along every street.
const LAND={TRACK:1,ROAD:2,HOUSE:3,CAMPUS:4,LOT:5,PARK:6}
function townPlan(track,rnd,reach=118){
 const cell=1.25,pad=reach+50
 const x0=Math.min(...track.X)-pad,z0=Math.min(...track.Z)-pad,w=Math.ceil((Math.max(...track.X)+pad-x0)/cell),h=Math.ceil((Math.max(...track.Z)+pad-z0)/cell)
 const map=new Uint8Array(w*h),at=(x,z)=>{let i=Math.floor((x-x0)/cell),j=Math.floor((z-z0)/cell);return i<0||j<0||i>=w||j>=h?LAND.TRACK:map[j*w+i]}
 function capsule(ax,az,bx,bz,r,v,only0){
  let lx=bx-ax,lz=bz-az,l2=lx*lx+lz*lz||1
  for(let j=Math.max(0,Math.floor((Math.min(az,bz)-r-z0)/cell));j<=Math.min(h-1,(Math.max(az,bz)+r-z0)/cell);j++)for(let i=Math.max(0,Math.floor((Math.min(ax,bx)-r-x0)/cell));i<=Math.min(w-1,(Math.max(ax,bx)+r-x0)/cell);i++){
   let x=x0+(i+.5)*cell,z=z0+(j+.5)*cell,t=sat(((x-ax)*lx+(z-az)*lz)/l2),d=(x-ax-t*lx)**2+(z-az-t*lz)**2
   if(d<r*r&&!(only0&&map[j*w+i]))map[j*w+i]=v
  }
 }
 function area(p,v){
  let xs=p.map(q=>q[0]),zs=p.map(q=>q[1])
  for(let j=Math.max(0,Math.floor((Math.min(...zs)-z0)/cell));j<=Math.min(h-1,(Math.max(...zs)-z0)/cell);j++)for(let i=Math.max(0,Math.floor((Math.min(...xs)-x0)/cell));i<=Math.min(w-1,(Math.max(...xs)-x0)/cell);i++)if(inside(x0+(i+.5)*cell,z0+(j+.5)*cell,p))map[j*w+i]=v
 }
 for(let [kind,p] of city.areas)if(kind!=='urban')area(p,LAND.PARK)
 for(let s of campuses)area(s.poly,LAND.CAMPUS)
 const houses=city.houses.map(([hid,p])=>({hid,p,cx:p.reduce((s,q)=>s+q[0],0)/p.length,cz:p.reduce((s,q)=>s+q[1],0)/p.length})).filter(q=>track.near(q.cx,q.cz,reach+60))
 for(let q of houses)area(q.p,LAND.HOUSE)
 // Streets keep their surveyed line. Those under the circuit are already represented by the race surface.
 const streets=[]
 for(let [a,b,size,one,name,way] of city.roads){
  let [ax,az]=P[a],[bx,bz]=P[b],len=Math.hypot(bx-ax,bz-az);if(len<.5)continue
  let mid=track.near((ax+bx)/2,(az+bz)/2,reach+90),ends=track.near(ax,az,reach+40)||track.near(bx,bz,reach+40);if(!mid&&!ends)continue
  let half=Math.max(1.8,widthData.profiles[way].m/2),dx=(bx-ax)/len,dz=(bz-az)/len,own=0,k=Math.max(2,Math.ceil(len/12))
  for(let i=0;i<=k;i++){let n=track.near(lerp(ax,bx,i/k),lerp(az,bz,i/k),12);if(n&&Math.abs(track.TX[n.i]*dx+track.TZ[n.i]*dz)>.86)own++}
  streets.push({ax,az,bx,bz,len,dx,dz,half,name,size,own:own>k*.7});capsule(ax,az,bx,bz,half+.9,LAND.ROAD)
 }
 for(let i=0;i<track.N;i++){let j=(i+1)%track.N;capsule(track.X[i],track.Z[i],track.X[j],track.Z[j],track.wall+1.35,LAND.TRACK)}
 const corners=(f,sg,out,width,depth,fn)=>{for(let a=0,na=Math.ceil(width/1.2);a<=na;a++)for(let b=0,nb=Math.ceil(depth/1.2);b<=nb;b++){let u=(a/na-.5)*(width-.3),v=out+.15+(b/nb)*(depth-.3);if(fn(f.x+f.tx*u-f.tz*sg*v,f.z+f.tz*u+f.tx*sg*v)===false)return false}return true}
 const fits=(f,sg,out,width,depth,also=0)=>corners(f,sg,out,width,depth,(x,z)=>{let v=at(x,z);return v===0||v===also})
 const claim=(f,sg,out,width,depth,v=LAND.LOT)=>corners(f,sg,out-.4,width+.2,depth+.6,(x,z)=>{let i=Math.floor((x-x0)/cell),j=Math.floor((z-z0)/cell);if(i>=0&&j>=0&&i<w&&j<h&&!map[j*w+i])map[j*w+i]=v})
 // Greedy row of shophouses on one frontage.
 const lots=[]
 function row(frameAt,length,sg,out,main){
  for(let s=.6;s<length-4;){
   let done=false,wide=[9.9,8.2,6.6,6.6,5.2];wide=wide.slice(rnd()*4|0).concat(wide.slice(-2))
   for(let width of wide){
    if(s+width>length)continue
    let f=frameAt(s+width/2)
    for(let depth of [12,9,6.2])if(fits(f,sg,out,width,depth)){claim(f,sg,out,width,depth);let n=track.near(f.x,f.z,reach+60);lots.push({f,sg,out,w:width,depth,main,d:n?n.d:200,cx:f.x-f.tz*sg*out,cz:f.z+f.tx*sg*out});s+=width+.12;done=true;break}
    if(done)break
   }
   if(!done)s+=1.4
  }
 }
 return {at,fits,claim,area,houses,streets,lots,row,LAND}
}
// Fascias, blades, street plates and landmark names share one atlas. Names stay with their mapped position.
function signAtlas(fascia,blades,low){
 const W=4096,H=2048,k=low?.5:1
 const map=canvasTexture(W*k,H*k,(c)=>{
  c.scale(k,k);c.fillStyle='#000';c.fillRect(0,0,W,H);c.textAlign='center';c.textBaseline='middle'
  function panel(x,y,w,h,text,vertical,i,kind){
   let hot=NEON[i*3%NEON.length],alt=NEON[(i*5+2)%NEON.length],style=i%3
   if(kind==='street'){
    c.fillStyle='#f4f6f0';c.fillRect(x+4,y+4,w-8,h-8);c.fillStyle='#0a6b43';c.fillRect(x+11,y+11,w-22,h-22);c.fillStyle='#fff'
   }else if(kind==='place'){
    c.fillStyle='#5d0d06';c.fillRect(x+2,y+2,w-4,h-4);c.lineWidth=6;c.strokeStyle='#ffc45a';c.strokeRect(x+9,y+9,w-18,h-18);c.fillStyle='#ffdf9a'
   }else{
    c.fillStyle=style===0?hot:style===1?'#fff3da':'#160b09';c.fillRect(x+3,y+3,w-6,h-6)
    if(style!==2){let g=vertical?c.createLinearGradient(x,0,x+w,0):c.createLinearGradient(0,y,0,y+h);g.addColorStop(0,'rgba(0,0,0,.40)');g.addColorStop(.5,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.40)');c.fillStyle=g;c.fillRect(x+3,y+3,w-6,h-6)}
    else{c.lineWidth=5;c.strokeStyle=alt;c.strokeRect(x+12,y+12,w-24,h-24)}
    c.fillStyle=style===0?'#24100a':style===1?['#c01f14','#0c5b47','#14365f'][i%3]:hot
   }
   let chars=Array.from(text.replace(/[（(].*$/,'')).slice(0,vertical?7:14),fam=kind==='place'||i%4===1&&!kind?SERIF:FONT
   if(vertical){let step=Math.min(w*.92,(h-36)/chars.length);c.font=`900 ${Math.min(w*.76,step*.95)}px ${fam}`;chars.forEach((q,j)=>c.fillText(q,x+w/2,y+h/2+(j-(chars.length-1)/2)*step))}
   else{let t=chars.join('');c.font=`900 ${h*.66}px ${fam}`;let m=c.measureText(t).width,s=Math.min(1,(w-44)/m);c.save();c.translate(x+w/2,y+h/2+4);c.scale(s,Math.max(s,.72));c.fillText(t,0,0);c.restore()}
  }
  fascia.forEach(({text,kind},i)=>panel(i%8*512,(i>>3)*128,512,128,text,false,i,kind))
  blades.forEach((t,i)=>panel(i*128,1536,128,512,t,true,i))
 },{aniso:8})
 return {map,fascia:i=>[(i%8*512+3)/W,1-((i>>3)*128+125)/H,(i%8*512+509)/W,1-((i>>3)*128+3)/H],blade:i=>[(i*128+3)/W,1-2045/H,(i*128+125)/W,1-1539/H]}
}
