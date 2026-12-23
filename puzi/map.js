const canvas=$('map'),mapPos={x:0,z:0,k:1},labels=[],pins=[],hits=[],streets=new Map()
let fitScale=.03,zoomed=false
const shops=city.shops.map(([name,x,z,i,group,kind])=>[name||group,x,z,i,group,kind,!!name])
const flagNames=['大同國小','配天宮','朴子市公所','朴子國小','東石高中','朴子醫院','牛挑灣朝天宮','雙溪國小','祥和國小']
city.places.sort((a,b)=>(flagNames.includes(a[0])?flagNames.indexOf(a[0]):100)-(flagNames.includes(b[0])?flagNames.indexOf(b[0]):100))
for(let e of links)if(e.name&&(!streets.has(e.name)||streets.get(e.name).len<e.len))streets.set(e.name,e)
const named=[...streets.values()].sort((a,b)=>b.size-a.size||b.len-a.len)
function fit(){
 let rect=$('panel').getBoundingClientRect()
 let narrow=rect.width>innerWidth*.65,x=narrow?12:rect.right+10,y=76
 let w=innerWidth-x-55,h=(narrow?rect.top:innerHeight)-y-25
 mapPos.k=fitScale=Math.max(.008,Math.min(w/9450,h/11100))
 mapPos.x=3425-(x+w/2-innerWidth/2)/mapPos.k
 mapPos.z=6469-(y+h/2-innerHeight/2)/mapPos.k
 zoomed=false;drawMap()
}
function focusOn(x,z,k){
 let rect=$('panel').getBoundingClientRect(),narrow=rect.width>innerWidth*.65
 mapPos.k=clamp(k,fitScale*.6,5)
 mapPos.x=x-(narrow?-14:rect.right/2-14)/mapPos.k
 mapPos.z=z-(narrow?(rect.top+68-innerHeight)/2:0)/mapPos.k
 zoomed=true;drawMap()
}
function here(){return driver?[driver.x,driver.z]:point(current,offset)}
function sizeCanvas(el){
 let w=el.clientWidth,h=el.clientHeight,dpr=Math.min(devicePixelRatio,2)
 if(el.width!==Math.round(w*dpr)||el.height!==Math.round(h*dpr)){el.width=w*dpr;el.height=h*dpr}
 let c=el.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0)
 return [c,w,h]
}
const outline=new Path2D()
for(let [x,z] of city.boundary)outline.lineTo(x,z)
outline.closePath()
function drawMap(mini=false){
 if(ride!==mini)return
 let [c,w,h]=sizeCanvas(mini?$('mini'):canvas)
 let [px,pz]=here(),{x,z,k}=mini?{x:px,z:pz,k:.41}:mapPos
 let tx=w/2-x*k,ty=h/2-z*k
 let outside=(a,b,pad=0)=>a< -pad||b< -pad||a>w+pad||b>h+pad
 let xy=(u,v)=>[u*k+tx,v*k+ty]
 function trace(pts){
  c.beginPath()
  for(let [u,v] of pts)c.lineTo(u,v)
 }
 c.fillStyle='#e5e9e2';c.fillRect(0,0,w,h)
 c.save();c.translate(tx,ty);c.scale(k,k)
 c.fillStyle='#d8e4c1';c.fill(outline)
 c.lineJoin=c.lineCap='round'
 if(!mini){
  c.save();c.clip(outline)
  let step=k<.1?180:100
  for(let u=-1200;u<8100;u+=step)for(let v=1000;v<12000;v+=step){
   if(outside(...xy(u,v),step*k))continue
   let f=clamp(height(u,v)/16,0,1)
   c.fillStyle='hsl('+(103-43*f)+',34%,'+(83+f*4)+'%)';c.fillRect(u,v,step+1,step+1)
  }
  c.restore()
 }
 for(let [kind,pts] of city.areas){
  trace(pts);c.fillStyle=({park:'#a8c792',urban:'#f0ecdc',water:'#92c8cf'})[kind];c.fill()
 }
 for(let [kind,pts] of city.water){
  trace(pts);c.lineWidth=Math.max(.85/k,kind==='river'?30:kind==='canal'?9:3)
  c.strokeStyle='#82becb';c.stroke()
 }
 if(!mini&&k>.19){
  c.setLineDash([3/k,3/k]);c.lineWidth=1/k;c.strokeStyle='#aeb8ae'
  for(let [,pts] of city.lines){trace(pts);c.stroke()}
  c.setLineDash([])
 }
 if(k>.08)for(let s of campuses){
  trace(s.poly);c.fillStyle='#bee0ce';c.fill()
  c.lineWidth=1/k;c.strokeStyle='#589884';c.stroke()
 }
 if(k>.23){
  c.fillStyle='#cfcdc1'
  for(let [,pts] of city.houses)if(!outside(...xy(...pts[0]),130)){trace(pts);c.fill()}
 }
 let roads=mini?[...nearEdges(x,z,270)]:links
 let paths=Array.from({length:5},()=>new Map())
 for(let e of roads){
  let [u,v]=xy(e.x,e.z)
  if(outside(u,v,e.len*k+10))continue
  let m=e.section.m,group=paths[e.size]
  if(!group.has(m))group.set(m,new Path2D())
  let path=group.get(m)
  path.moveTo(e.x,e.z);path.lineTo(...P[e.b].slice(0,2))
 }
 for(let pass of [0,1])for(let i=1;i<=4;i++)for(let [m,path] of paths[i]){
  let width=Math.max([0,.65,1,2,2.8][i],k*m)
  c.lineWidth=(width+(pass?0:k<.07?.55:1.3))/k
  c.strokeStyle=pass?(i>2?'#ffe2a1':'#fffef8'):(i>2?'#d5ad6a':'#c3c9bd')
  c.stroke(path)
 }
 c.strokeStyle='#237664';c.lineWidth=1.65/k;c.setLineDash([6/k,3/k]);c.stroke(outline);c.setLineDash([])
 if(target){
  c.beginPath();c.moveTo(px,pz)
  if(route.length)for(let e of route)c.lineTo(e.x,e.z)
  c.lineTo(target.x,target.z);c.lineWidth=7/k;c.strokeStyle='#fff';c.stroke()
  c.strokeStyle='#007c63';c.lineWidth=4.6/k;c.stroke()
 }
 c.restore()
 let [cx,cy]=xy(px,pz)
 if(!mini){
  pins.length=labels.length=0
  labels.push([cx-18,cy-18,cx+18,cy+18])
  function label(txt,u,v,type){
   let big=type===2;c.font=(big?'bold 13':'600 12')+'px sans-serif'
   let l=c.measureText(txt).width/2+4
   let box=[u-l,v-11,u+l,v+11]
   if(outside(u,v)||labels.some(([a,b,d,f])=>d>box[0]&&a<box[2]&&b<box[3]&&f>box[1]))return false
   labels.push(box)
   c.textAlign='center';c.textBaseline='middle';c.lineWidth=3.8;c.lineJoin='round'
   c.strokeStyle='#fffef6';c.strokeText(txt,u,v)
   c.fillStyle=type===3?'#974b23':big?'#164f41':type?'#49654e':'#756348';c.fillText(txt,u,v)
   return true
  }
  for(let p of (k>.46?[...shops,...city.places]:city.places)){
   let [n,u,v]=p,[a,b]=xy(u,v)
   if(outside(a,b)||k<.26&&['加油站','便利商店'].includes(n))continue
   let big=flagNames.includes(n)
   if(!big&&k<.06&&n.length>4)continue
   if(label(n,a,b-15,p[4]?3:big?2:1)){
    pins.push([a,b,p]);c.beginPath();c.arc(a,b,big?4:2.7,0,Math.PI*2)
    c.strokeStyle='white';c.lineWidth=2;c.stroke();c.fillStyle=p[4]?'#bb5626':big?'#cd632d':'#517765';c.fill()
   }
  }
  if(k>.069)for(let e of named){
   if(k<.2&&e.size<3)continue
   let [a,b]=xy(...point(e,e.len*.5));label(e.name,a,b,0)
  }
  if(k>.6)for(let e of roads)if(e.one&&e.len*k>30){
   let [u,v]=xy(...point(e,e.len*.33))
   c.save();c.translate(u,v);c.rotate(e.angle);c.fillStyle='#88754d';c.font='bold 14px Arial';c.fillText('→',0,0);c.restore()
  }
  let y=Math.min(h-40,$('panel').getBoundingClientRect().top-19)
  let m=[1,2,5,10,20,50,100,200,500,1000,2000,5000].filter(m=>m*k<88).at(-1)
  c.fillStyle='#284e45';c.textAlign='left';c.font='bold 11px Arial';c.fillRect(17,y,m*k,2);c.fillText(fmt(m),17,y-9)
  c.textAlign='center';c.font='bold 13px Arial';c.fillText('N',w-32,87);c.fillText('▲',w-32,103)
 }
 if(target){
  let [u,v]=xy(target.x,target.z)
  if(target.shop){
   let [a,b]=xy(target.shop.x,target.shop.z)
   c.save();c.setLineDash([3,3]);c.beginPath();c.moveTo(a,b);c.lineTo(u,v);c.lineWidth=2;c.strokeStyle='#c55735';c.stroke();c.restore()
   c.beginPath();c.arc(a,b,4,0,Math.PI*2);c.fillStyle='#c55735';c.fill()
  }
  c.beginPath();c.arc(u,v,7,0,Math.PI*2);c.fillStyle='#d24d25';c.fill();c.lineWidth=3;c.strokeStyle='white';c.stroke()
 }
 c.save();c.translate(cx,cy);c.rotate(yaw)
 c.beginPath();c.moveTo(13,0);c.lineTo(-10,-9);c.lineTo(-6,0);c.lineTo(-10,9);c.closePath()
 c.lineWidth=4;c.strokeStyle='white';c.stroke();c.fillStyle='#126cd1';c.fill();c.restore()
}
function refreshMap(){
 $('title').textContent=target?target.label:'朴子市'
 $('summary').textContent=target?'規劃 '+fmt(remaining())+' · 沿路網前往附近路段':nameOf(current)+' 出發 · '+city.length+' km 可探索路網'
 if(target?.shop){
  let a=document.createElement('a'),s=target.shop
  a.href='https://www.openstreetmap.org/'+s.kind+'/'+s.id;a.target='_blank';a.rel='noopener'
  a.textContent=(s.namedShop?s.group:'未登錄店名')+' ↗'
  $('summary').textContent=fmt(remaining())+' · 停車點距店約 '+Math.round(target.dist)+' m · '
  $('summary').append(a)
 }
 $('start').textContent=target?'導航巡航　→':'巡航出發　→'
 $('enter').textContent=target?'返回騎乘':'自由騎乘'
 $('dwStart').lastElementChild.textContent=target?'開車導航　→':'開車探索朴子　→'
 $('cancel').hidden=!target
 $('visit').hidden=!target?.school
 if(target?.school){
  let s=target.school
  $('summary').textContent=fmt(remaining())+' · '+(s.street||'校地附近')+' · 校門為模擬'
  $('visit').onclick=()=>visitSchool(s)
 }
 $('find').value='';$('results').replaceChildren();drawMap()
}
function selectPlace(n,x,z,id,group,kind,namedShop){
 let school=campuses.find(s=>s.id===id)
 let h=school?.stop||closest(x,z)
 planTo(h,n||nameOf(h.e))
 if(school&&target)target.school=school
 if(group&&target)target.shop={id,group,kind,namedShop,x,z}
 refreshMap()
 const [a,b]=here()
 focusOn((a+h.x)/2,(b+h.z)/2,Math.min(.93,(innerWidth-90)/(Math.abs(a-h.x)+140),Math.max(120,innerHeight-345)/(Math.abs(b-h.z)+140)))
}
for(let n of flagNames){
 let p=city.places.find(p=>p[0]===n);if(!p)continue
 let b=document.createElement('button');b.textContent=n;b.onclick=()=>selectPlace(...p);$('places').append(b)
}
for(let [id,cat] of [['stores',' '],['food','餐飲'],['mart','便利商店']])$(id).onclick=()=>{
 if($('results').children.length&&$('find').value===cat.trim()){$('results').replaceChildren();$('find').value='';return}
 $('find').value=cat.trim();search(cat)
}
$('find').oninput=()=>search()
function search(category){
 let q=$('find').value.trim().replaceAll('台','臺'),box=$('results');box.replaceChildren()
 if(!q&&!category)return
 let [x,z]=here()
 let result=category?shops.filter(p=>category===' '||p[4]===category):[...shops,...city.places,...named.map(e=>[e.name,...point(e,e.len/2)])].filter(([n,,,id,g])=>(n+(g||'')).replaceAll('台','臺').toLowerCase().includes(q.toLowerCase()))
 result.sort((a,b)=>Math.hypot(x-a[1],z-a[2])-Math.hypot(x-b[1],z-b[2]))
 for(let p of result){
  let b=document.createElement('button');b.textContent=p[0]+(p[4]&&p[4]!==p[0]?' · '+p[4]:'')+'　'+fmt(Math.hypot(x-p[1],z-p[2]))
  b.onclick=()=>{document.activeElement.blur();selectPlace(...p)};box.append(b)
 }
 if(!result.length)box.textContent='　查無符合的道路或地標'
}
$('find').onkeydown=e=>{if(e.key==='Enter')$('results').querySelector('button')?.click()}
function zoom(f,u=innerWidth/2,v=innerHeight/2){
 let k=clamp(mapPos.k*f,fitScale*.6,5)
 mapPos.x+=(u-innerWidth/2)*(1/mapPos.k-1/k)
 mapPos.z+=(v-innerHeight/2)*(1/mapPos.k-1/k)
 mapPos.k=k;zoomed=true;drawMap()
}
$('plus').onclick=()=>zoom(1.65)
$('minus').onclick=()=>zoom(1/1.65)
$('fit').onclick=fit
$('center').onclick=()=>focusOn(...here(),.86)
$('cancel').onclick=()=>{cancelPlan();refreshMap()}
canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.002),e.clientX,e.clientY)}
let fingers=new Map(),tapStart=null
canvas.onpointerdown=e=>{
 canvas.setPointerCapture(e.pointerId);fingers.set(e.pointerId,[e.clientX,e.clientY])
 tapStart=fingers.size===1?[e.clientX,e.clientY]:null
 $('results').replaceChildren()
}
canvas.onpointermove=e=>{
 let old=fingers.get(e.pointerId);if(!old)return
 let x=e.clientX,y=e.clientY
 if(tapStart&&Math.hypot(x-tapStart[0],y-tapStart[1])>5)tapStart=null
 fingers.set(e.pointerId,[x,y])
 if(fingers.size>1){
  let [u,v]=[...fingers].find(([id])=>id!==e.pointerId)[1]
  zoom(Math.hypot(x-u,y-v)/Math.max(1,Math.hypot(old[0]-u,old[1]-v)),(x+u)/2,(y+v)/2)
 }else{
  mapPos.x-=(x-old[0])/mapPos.k;mapPos.z-=(y-old[1])/mapPos.k;zoomed=true;drawMap()
 }
}
canvas.onpointercancel=e=>{fingers.delete(e.pointerId);tapStart=null}
canvas.onpointerup=e=>{
 fingers.delete(e.pointerId);if(!tapStart)return
 let [u,v]=tapStart;tapStart=null
 let pin=pins.find(([a,b,p])=>Math.abs(a-u)<Math.max(11,p[0].length*6)&&Math.abs(b-8-v)<15)
 if(pin){selectPlace(...pin[2]);return}
 let x=mapPos.x+(u-innerWidth/2)/mapPos.k,z=mapPos.z+(v-innerHeight/2)/mapPos.k
 if(closest(x,z).dist>Math.max(140,12/mapPos.k)){$('summary').textContent='請點選朴子市界內的可騎乘道路';return}
 selectPlace('',x,z)
}
