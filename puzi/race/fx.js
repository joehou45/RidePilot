// Particles, skid marks, rain, light pools and boost flames.
function makeEffects(scene,quality){
 const MAX=quality.low?260:620,pool=[],geo=new T.InstancedBufferGeometry(),base=new T.PlaneGeometry(1,1)
 geo.index=base.index;geo.setAttribute('position',base.attributes.position);geo.setAttribute('uv',base.attributes.uv)
 const A=new Float32Array(MAX*4),B=new Float32Array(MAX*4),D=new Float32Array(MAX*4)
 const at=(n,a)=>{let b=new T.InstancedBufferAttribute(a,4);b.setUsage(T.DynamicDrawUsage);geo.setAttribute(n,b);return b}
 const ba=at('a',A),bb=at('b',B),bd=at('e',D);geo.instanceCount=0
 // a: position,size. b: colour,alpha. e: velocity,kind (0 smoke, 1 spark, 2 glow)
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,uniforms:{uTime:shared.uTime,uFogC:shared.uFogC,uDensity:shared.uDensity},
  vertexShader:`attribute vec4 a,b,e;varying vec4 c;varying vec2 q;varying float k,seed,fog;uniform float uDensity;void main(){q=uv*2.-1.;c=b;k=e.w;seed=fract(a.x*3.7+a.z*1.3+a.w);
   vec4 v=viewMatrix*vec4(a.xyz,1.);fog=exp(-pow(length(v.xyz)*uDensity,1.25));
   if(k>.5&&k<1.5){vec3 d=(viewMatrix*vec4(e.xyz,0.)).xyz;float l=length(d.xy)+.001;vec2 ax=d.xy/l;vec2 o=ax*position.y*(a.w+l*.022)+vec2(-ax.y,ax.x)*position.x*a.w*.45;v.xy+=o;}
   else{float r=seed*6.28+e.x;vec2 p=position.xy*a.w;v.xy+=vec2(p.x*cos(r)-p.y*sin(r),p.x*sin(r)+p.y*cos(r));}
   gl_Position=projectionMatrix*v;}`,
  fragmentShader:`varying vec4 c;varying vec2 q;varying float k,seed,fog;uniform vec3 uFogC;${GLSL_NOISE}void main(){float d=length(q);if(d>1.)discard;
   if(k<.5){float n=fbm(q*1.6+seed*31.);float m=smoothstep(1.,.15,d+(n-.5)*.7)*smoothstep(1.,.62,d)*c.a;vec3 l=c.rgb*(.72+.5*(q.y*.5+.5)*n*1.6);gl_FragColor=vec4(mix(uFogC,l,fog)*m,m);}
   else if(k<1.5){float m=smoothstep(1.,.1,abs(q.x))*smoothstep(1.,.3,abs(q.y));gl_FragColor=vec4(c.rgb*m*c.a*fog,0.);}
   else{float m=pow(max(0.,1.-d),2.4)*c.a;gl_FragColor=vec4(c.rgb*m*fog,0.);}}`})
 const mesh=new T.Mesh(geo,mat);mesh.frustumCulled=false;mesh.renderOrder=20;scene.add(mesh)
 function emit(o){if(pool.length>=MAX)pool.shift();pool.push({life:0,size:1,grow:0,drag:1,fall:0,kind:0,vx:0,vy:0,vz:0,r:1,g:1,b:1,alpha:1,...o})}
 // Skid marks in a ring buffer.
 const SK=quality.low?500:1400,sg=new T.BufferGeometry(),sp=new Float32Array(SK*18),sa=new Float32Array(SK*6);let skid=0
 sg.setAttribute('position',new T.BufferAttribute(sp,3).setUsage(T.DynamicDrawUsage));sg.setAttribute('al',new T.BufferAttribute(sa,1).setUsage(T.DynamicDrawUsage))
 const sm=new T.Mesh(sg,new T.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,vertexShader:'attribute float al;varying float k;void main(){k=al;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',fragmentShader:'varying float k;void main(){gl_FragColor=vec4(.006,.006,.007,k);}'}))
 sm.frustumCulled=false;sm.renderOrder=3;scene.add(sm)
 // Rain falls in a box that wraps around the camera.
 let rain=null
 function setRain(on){
  if(on&&!rain){
   let n=quality.low?1100:3200,p=new Float32Array(n*6),e=new Float32Array(n*2);for(let i=0;i<n;i++){let x=Math.random()*36,y=Math.random()*18,z=Math.random()*36;for(let j=0;j<2;j++){p.set([x,y,z],i*6+j*3);e[i*2+j]=j}}
   let g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('end',new T.BufferAttribute(e,1))
   rain=new T.LineSegments(g,new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{uTime:shared.uTime,cam:{value:new V3()},vel:{value:new V3()},uLampC:shared.uLampC},
    vertexShader:`attribute float end;uniform float uTime;uniform vec3 cam,vel;varying float k;void main(){vec3 fall=vec3(1.4,-21.,.8);vec3 box=vec3(36.,18.,36.);vec3 p=mod(position+fall*uTime-cam,box)-box*.5+cam;p+=end*(vel-fall)*.020;k=(1.-end)*smoothstep(18.,5.,distance(p,cam));gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader:'varying float k;uniform vec3 uLampC;void main(){gl_FragColor=vec4((vec3(.30,.36,.44)+uLampC*.012)*k*.55,1.);}'}))
   rain.frustumCulled=false;rain.renderOrder=22;scene.add(rain)
  }
  if(rain)rain.visible=on
 }
 // Soft decals: contact shadow, headlamp and brake pools.
 const blob=canvasTexture(128,256,(c,w,h)=>{let im=c.createImageData(w,h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){let u=Math.abs(x/w*2-1),v=Math.abs(y/h*2-1),q=Math.max(0,Math.hypot(Math.max(0,u-.52),Math.max(0,v-.72)*1.6)/.48),a=Math.pow(Math.max(0,1-q),1.7);im.data.set([255,255,255,a*255],(y*w+x)*4)}c.putImageData(im,0,0)},{srgb:false})
 const decal=(col,op,add)=>{let m=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:blob,color:col,transparent:true,opacity:op,depthWrite:false,blending:add?T.AdditiveBlending:T.NormalBlending,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}));m.renderOrder=4;scene.add(m);return m}
 // Boost flames
 const flameGeo=new T.ConeGeometry(.5,1,14,6,true);flameGeo.translate(0,.5,0);flameGeo.rotateX(-Math.PI/2)
 const flameMat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{uTime:shared.uTime,pow_:{value:1}},vertexShader:'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 p;uniform float uTime,pow_;${GLSL_NOISE}void main(){float t=-p.z;float n=vn(vec2(atan(p.y,p.x)*2.,t*7.-uTime*34.));float d=.55+.45*sin(t*26.);vec3 c=mix(vec3(.35,1.1,3.4),vec3(3.2,.9,.22),smoothstep(.25,.95,t+n*.25));gl_FragColor=vec4(c*pow(1.-t,1.4)*(.5+n)*d*3.*pow_,1.);}`})
 return {emit,setRain,decal,flameGeo,flameMat,pool,
  mark(a,b,w,alpha){
   let dx=b[0]-a[0],dz=b[2]-a[2],l=Math.hypot(dx,dz);if(l<.02||l>4)return
   let nx=-dz/l*w,nz=dx/l*w,o=skid*18,y=.028,q=[[a[0]-nx,a[1]+y,a[2]-nz],[a[0]+nx,a[1]+y,a[2]+nz],[b[0]+nx,b[1]+y,b[2]+nz],[b[0]-nx,b[1]+y,b[2]-nz]]
   ;[2,1,0,3,2,0].forEach((k,i)=>sp.set(q[k],o+i*3));for(let i=0;i<6;i++)sa[skid*6+i]=alpha
   skid=(skid+1)%SK;sg.attributes.position.needsUpdate=sg.attributes.al.needsUpdate=true
  },
  clear(){pool.length=0;sp.fill(0);sg.attributes.position.needsUpdate=true},
  update(dt,cam,vel){
   let n=0
   for(let i=pool.length-1;i>=0;i--){let p=pool[i];p.life+=dt;if(p.life>=p.ttl){pool.splice(i,1);continue}
    let f=Math.exp(-p.drag*dt);p.vx*=f;p.vz*=f;p.vy=p.vy*f-p.fall*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt
    if(p.floor!==undefined&&p.y<p.floor){p.y=p.floor;p.vy*=-.4}}
   for(let p of pool){let u=p.life/p.ttl,o=n*4,al=p.kind===0?Math.min(1,u*9)*(1-u)*(1-u)*p.alpha:(1-u)*p.alpha
    A[o]=p.x;A[o+1]=p.y;A[o+2]=p.z;A[o+3]=p.size+p.grow*u;B[o]=p.r;B[o+1]=p.g;B[o+2]=p.b;B[o+3]=al
    if(p.kind===1){D[o]=p.vx;D[o+1]=p.vy;D[o+2]=p.vz}else{D[o]=u*(p.spin||0);D[o+1]=D[o+2]=0}D[o+3]=p.kind;n++}
   geo.instanceCount=n;ba.needsUpdate=bb.needsUpdate=bd.needsUpdate=true
   if(rain?.visible){rain.material.uniforms.cam.value.copy(cam);rain.material.uniforms.vel.value.copy(vel)}
  }
 }
}
