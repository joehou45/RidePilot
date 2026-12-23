// Shared shading: street-lamp light field, headlights, aerial perspective, sky and post-processing.
const V3=T.Vector3,C=(r,g,b)=>new T.Color(r,g,b)
const LOOKS={
 night:{sun:[-.4,.75,.5],sunC:[.10,.15,.26],hemiA:[.050,.075,.125],hemiB:[.045,.034,.030],env:.55,lamp:[1.0,.58,.26],lampPower:78,fog:[.020,.030,.046],fogSun:[.045,.035,.03],density:.0052,wet:1,rain:1,glow:1,exposure:1.18,sky:0,bloom:.95,
  tint:[1.03,.99,1.02],shadow:[-.004,.002,.012],contrast:1.06,saturation:1.10,shafts:0,cast:false},
 dusk:{sun:[-.90,.165,.36],sunC:[7.4,3.5,1.35],hemiA:[.50,.47,.56],hemiB:[.26,.17,.12],env:.85,lamp:[1.0,.70,.42],lampPower:5,fog:[.50,.34,.27],fogSun:[1.9,.86,.33],density:.00185,wet:.12,rain:0,glow:.6,exposure:1.12,sky:1,bloom:.62,
  tint:[1.05,.995,.94],shadow:[.004,-.001,.010],contrast:1.09,saturation:1.08,shafts:.55,cast:true},
 dawn:{sun:[.88,.25,-.40],sunC:[6.6,4.5,2.35],hemiA:[.42,.50,.62],hemiB:[.30,.28,.18],env:.85,lamp:[1,.85,.65],lampPower:0,fog:[.62,.60,.58],fogSun:[2.0,1.25,.66],density:.0034,wet:.42,rain:0,glow:.3,exposure:1.22,sky:2,bloom:.5,
  tint:[1.035,1.0,.965],shadow:[.0,.004,.008],contrast:1.10,saturation:1.18,shafts:.4,cast:true}
}
const shared={
 uTime:{value:0},uLampGap:{value:26},uLampU:{value:8},uLampC:{value:new V3()},uFogC:{value:new V3()},uFogS:{value:new V3()},uDensity:{value:.005},uSunDir:{value:new V3(0,1,0)},
 uHeadP:{value:new V3()},uHeadD:{value:new V3(1,0,0)},uHeadI:{value:0},uWet:{value:0},uGlow:{value:1},uMirror:{value:null},uMirrorVP:{value:new T.Matrix4()},uNoise:{value:null},uCube:{value:null},uCubeOn:{value:0},
 uGuide:{value:new T.Vector4(0,0,0,0)},uFlash:{value:0}
}
const GLSL_NOISE=`
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}`
const GLSL_LIGHT=`
uniform float uTime,uLampGap,uLampU,uDensity,uHeadI,uGlow;uniform vec3 uLampC,uFogC,uFogS,uSunDir,uHeadP,uHeadD;
// tc = (chainage, offset). Lamps are periodic along the circuit, so any number costs four evaluations.
vec3 lampField(vec2 tc,float h,vec3 n){
 float base=floor(tc.x/uLampGap-.5);float sum=0.;
 for(int k=-1;k<=2;k++){float j=base+float(k);float side=mod(j,2.)<.5?-1.:1.;
  vec3 L=vec3((j+.5)*uLampGap-tc.x,side*uLampU-tc.y,7.6-h);float d2=dot(L,L);
  sum+=max(0.,dot(normalize(L),n)*.86+.14)*(.35+.65*clamp(L.z/sqrt(d2),0.,1.))/(d2+5.);}
 return uLampC*sum;}
float lampSpec(vec2 tc,float h,vec3 n,vec3 view,float power){
 float base=floor(tc.x/uLampGap-.5);float sum=0.;
 for(int k=-1;k<=2;k++){float j=base+float(k);float side=mod(j,2.)<.5?-1.:1.;
  vec3 L=vec3((j+.5)*uLampGap-tc.x,side*uLampU-tc.y,7.6-h);float d2=dot(L,L);
  sum+=pow(max(0.,dot(normalize(normalize(L)+view),n)),power)*60./(d2+30.);}
 return sum;}
vec3 headField(vec3 wp,vec3 n){
 if(uHeadI<=0.)return vec3(0.);
 vec3 sum=vec3(0.);vec3 side=normalize(vec3(-uHeadD.z,0.,uHeadD.x));
 for(int k=0;k<2;k++){vec3 o=uHeadP+side*(k==0?-.68:.68);vec3 L=wp-o;float d=length(L);L/=d;
  float c=dot(L,normalize(uHeadD+side*(k==0?-.03:.03)));
  float beam=smoothstep(.86,.995,c)*.55+pow(max(c,0.),220.)*1.5;
  beam*=smoothstep(.10,-.03,L.y);
  sum+=vec3(1.,.95,.86)*beam*max(.10,dot(-L,n))/(1.+d*d*.0042)*smoothstep(95.,30.,d);}
 return sum*uHeadI;}
vec3 airField(vec3 col,vec3 wp,vec3 eye){
 vec3 ray=wp-eye;float d=length(ray);ray/=d;
 float low=mix(1.,.35,clamp((wp.y-8.)/50.,0.,1.));
 float f=1.-exp(-pow(d*uDensity*low,1.25));
 float g=pow(max(0.,dot(ray,uSunDir)),7.);
 return mix(col,mix(uFogC,uFogS,g),f);}`
// Extend a standard material. world: vertex attribute trk supplies track space. car: uniform frame does.
function dress(mat,{car=null,head='',color='',surface='',light='',end='',uniforms={},vary='',vert='',mask=1}={}){
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,shared,uniforms,car?{uTrk:car}:{})
  s.vertexShader=`varying vec3 vWp;${car?'':'attribute vec4 trk;attribute float glow;varying vec4 vTrk;varying float vGlow;'}\n${vary}\n`+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
   vec4 gpw=vec4(transformed,1.);
   #ifdef USE_INSTANCING
    gpw=instanceMatrix*gpw;
   #endif
   vWp=(modelMatrix*gpw).xyz;${car?'':'vTrk=trk;vGlow=glow;'}\n${vert}`)
  s.fragmentShader=`varying vec3 vWp;${car?'uniform mat4 uTrk;':'varying vec4 vTrk;varying float vGlow;'}\n${vary}\n${GLSL_LIGHT}\n${GLSL_NOISE}\n${head}\n`+s.fragmentShader
   .replace('#include <color_fragment>',`#include <color_fragment>\n${car?`vec4 TR=vec4(uTrk[0][0]+dot(vWp.xz-uTrk[1].xy,uTrk[0].zw),uTrk[0][1]+dot(vWp.xz-uTrk[1].xy,vec2(-uTrk[0][3],uTrk[0][2])),uTrk[0].zw);`:'vec4 TR=vTrk;'}
    vec3 wetGloss=vec3(0.);${color}`)
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>\n${surface}`)
   .replace('#include <opaque_fragment>',`
    vec3 wN=normalize((vec4(normal,0.)*viewMatrix).xyz);
    vec3 tN=vec3(dot(wN.xz,TR.zw),dot(wN.xz,vec2(-TR.w,TR.z)),wN.y);
    vec3 eyeW=normalize(cameraPosition-vWp);
    vec3 tE=vec3(dot(eyeW.xz,TR.zw),dot(eyeW.xz,vec2(-TR.w,TR.z)),eyeW.y);
    float gH=vWp.y-${car?'uTrk[1][2]':'0.'};
    outgoingLight+=diffuseColor.rgb*(lampField(TR.xy,gH${car?'':'-4.'},tN)+headField(vWp,wN));
    ${light}
    outgoingLight=airField(outgoingLight,vWp,cameraPosition);
    ${end}
    #include <opaque_fragment>
    gl_FragColor.a*=${mask.toFixed(1)};`)
 }
 let tag=[head,color,surface,light,end,vary,vert,mask,!!car].join('|')
 mat.customProgramCacheKey=()=>'gp'+tag
 return mat
}
const SKY=`${GLSL_NOISE}
uniform float uKind,uTime,uSoft;uniform vec3 uSunDir;
vec3 skyColor(vec3 d){
 float y=d.y;float az=atan(d.z,d.x);vec3 c;float s=max(0.,dot(d,uSunDir));
 vec2 p=d.xz/(max(y,.0)+.14);
 // The Alishan range lies to the east (+x).
 float ridge=.018+.060*fbm(vec2(az*3.2,1.))*smoothstep(1.7,.2,abs(az));
 float ridge2=.010+.038*fbm(vec2(az*6.+4.,3.))*smoothstep(2.0,.4,abs(az));
 if(uKind<.5){
  c=mix(vec3(.050,.045,.052),vec3(.006,.010,.022),smoothstep(-.05,.42,y));
  float n=fbm(p*1.3+uTime*.004);
  c+=vec3(.060,.036,.030)*smoothstep(.35,.8,n)*exp(-max(y,0.)*3.2);
  c+=vec3(.10,.055,.030)*exp(-abs(y)*13.);
 }else if(uKind<1.5){
  c=mix(vec3(1.05,.42,.15),vec3(.48,.27,.30),smoothstep(0.,.16,y));
  c=mix(c,vec3(.12,.17,.33),smoothstep(.10,.55,y));
  c+=vec3(1.4,.55,.16)*pow(s,5.)*.75+vec3(2.4,1.2,.45)*pow(s,40.);
  float n=fbm(p*vec2(.55,1.25)+vec2(uTime*.002,0.)),m=fbm(p*vec2(1.6,3.2)+7.);
  float cl=smoothstep(.44,.78,n*.78+m*.26);
  vec3 lit=mix(vec3(.24,.17,.24),vec3(2.0,.72,.27),pow(s*.5+.5,3.2))*(.55+.75*m);
  c=mix(c,lit,cl*.86*smoothstep(.0,.10,y));
  c+=vec3(60.,30.,11.)*smoothstep(.99935,.99972,s)*(1.-uSoft);
 }else{
  c=mix(vec3(1.10,.76,.50),vec3(.52,.62,.72),smoothstep(0.,.17,y));
  c=mix(c,vec3(.09,.25,.54),smoothstep(.08,.50,y));
  c+=vec3(1.1,.62,.28)*pow(s,8.)*.8+vec3(2.1,1.45,.8)*pow(s,60.);
  float n=fbm(p*vec2(.8,.8)+vec2(uTime*.003,3.)),m=fbm(p*2.6+2.);
  float cl=smoothstep(.50,.80,n*.76+m*.28);
  c=mix(c,mix(vec3(.60,.66,.74),vec3(1.55,1.2,.9),pow(s*.5+.5,2.))*(.7+.5*m),cl*.62*smoothstep(.02,.16,y));
  c+=vec3(55.,38.,22.)*smoothstep(.99935,.99972,s)*(1.-uSoft);
 }
 if(uKind>.5){
  vec3 haze=uKind<1.5?vec3(.46,.26,.25):vec3(.60,.66,.72);
  float a=smoothstep(ridge+.002,ridge-.002,y),b=smoothstep(ridge2+.002,ridge2-.002,y);
  c=mix(c,mix(haze*.72,c,.35),a);c=mix(c,haze*.52,b*.7);
  c=mix(c,haze*1.1,smoothstep(.012,-.02,y));
 }
 return c;}`
function makeSky(){
 const mat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{uKind:{value:0},uTime:shared.uTime,uSunDir:shared.uSunDir,uSoft:{value:0}},
  vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}',
  fragmentShader:`varying vec3 v;${SKY}\nvoid main(){gl_FragColor=vec4(skyColor(normalize(v)),1.);}`})
 let m=new T.Mesh(new T.SphereGeometry(100,48,24),mat);m.frustumCulled=false;m.renderOrder=-10
 return m
}
// HDR scene -> bloom pyramid, sun shafts, per-pixel motion blur, lens and film grade.
function makePost(renderer){
 const hf={type:T.HalfFloatType,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false}
 let main,levels=[],shaft,W=0,H=0
 const cam=new T.OrthographicCamera(-1,1,1,-1,0,1),geo=new T.BufferGeometry(),tri=new T.Mesh(geo),scene=new T.Scene()
 geo.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));tri.frustumCulled=false;scene.add(tri)
 const vs='varying vec2 q;void main(){q=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}'
 const pass=(fs,uniforms,extra={})=>new T.ShaderMaterial({vertexShader:vs,fragmentShader:'varying vec2 q;\n'+fs,uniforms,depthTest:false,depthWrite:false,...extra})
 const down=pass(`uniform sampler2D t;uniform vec2 px;uniform float first;
  vec3 S(vec2 o){vec3 c=min(texture2D(t,q+o*px).rgb,vec3(60.));if(first>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.75,2.2,l)/(1.+l*.06);}return c;}
  void main(){vec3 c=S(vec2(0.))*.125;
  c+=(S(vec2(-1,-1))+S(vec2(1,-1))+S(vec2(-1,1))+S(vec2(1,1)))*.125;
  c+=(S(vec2(-2,-2))+S(vec2(2,-2))+S(vec2(-2,2))+S(vec2(2,2)))*.03125;
  c+=(S(vec2(-2,0))+S(vec2(2,0))+S(vec2(0,2))+S(vec2(0,-2)))*.0625;gl_FragColor=vec4(c,1.);}`,{t:{value:null},px:{value:new T.Vector2()},first:{value:0}})
 const up=pass(`uniform sampler2D t;uniform vec2 px;uniform float k;void main(){vec3 c=texture2D(t,q).rgb*4.;
  for(int i=0;i<4;i++){float s=i<2?-1.:1.,r=mod(float(i),2.)<.5?-1.:1.;c+=texture2D(t,q+vec2(s,r)*px).rgb;c+=2.*texture2D(t,q+(i<2?vec2(s*(i==0?1.:-1.),0.):vec2(0.,i==2?1.:-1.))*px).rgb;}
  gl_FragColor=vec4(c/16.*k,1.);}`,{t:{value:null},px:{value:new T.Vector2()},k:{value:1}},{blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,transparent:true})
 const rays=pass(`uniform sampler2D t,d;uniform vec2 sun;uniform float on;void main(){vec3 c=vec3(0.);vec2 v=(sun-q)/28.*.8;vec2 p=q;float w=1.;
  for(int i=0;i<28;i++){p+=v;float sky=step(.9999,texture2D(d,p).r);c+=min(texture2D(t,p).rgb,vec3(3.))*sky*w;w*=.955;}gl_FragColor=vec4(c/28.*on,1.);}`,{t:{value:null},d:{value:null},sun:{value:new T.Vector2()},on:{value:0}})
 const final=pass(`uniform sampler2D t,d,b,sh;uniform mat4 inv,prev;uniform vec2 res;uniform float blur,exposure,bloom,time,contrast,saturation,speed,fade,drops,shots;uniform vec3 tint,shadow;
  ${GLSL_NOISE}
  vec3 aces(vec3 v){v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081;v=a/b;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.);}
  void main(){
   vec2 uv=q;vec2 c0=q-.5;
   if(drops>.01){ // Beads of rain sliding over the lens.
    for(int k=0;k<2;k++){float s=k==0?13.:23.;vec2 g=vec2(q.x*res.x/res.y,q.y)*s;g.y+=time*(.25+.3*h21(vec2(floor(g.x),float(k))))*(k==0?1.:.4);vec2 id=floor(g),f=fract(g)-.5;float r=h21(id+float(k)*9.);
     vec2 o=vec2(r-.5,h21(id+3.)-.5)*.6;float dd=length((f-o)*vec2(1.2,.85));float m=smoothstep(.15*r,.0,dd)*step(.80,r)*drops;uv-=(f-o)*m*.055;}}
   float z=texture2D(d,uv).r;vec4 base=texture2D(t,uv);
   vec4 w=inv*vec4(vec3(uv,z)*2.-1.,1.);w/=w.w;vec4 pv=prev*w;vec2 vel=(uv-(pv.xy/pv.w*.5+.5))*blur;
   float far=smoothstep(.06,.34,length(c0*vec2(1.,.9)));
   vel*=mix(.35,1.,far);float l=length(vel);vel*=min(1.,.045/max(l,1e-5));
   float jit=h21(gl_FragCoord.xy+fract(time)*61.)-.5;vec3 col=base.rgb;float n=1.;
   if(base.a>.5&&l>.0006)for(int i=0;i<10;i++){vec2 p=uv+vel*((float(i)+jit+.5)/10.-.5);vec4 s=texture2D(t,p);float m=step(.5,s.a);col+=s.rgb*m;n+=m;}
   col/=n;
   float ca=(.0012+.0032*speed)*dot(c0,c0)*2.;float still=base.a*.8*smoothstep(.0022,.0004,l);
   col.r=mix(col.r,texture2D(t,uv-c0*ca).r,still);col.b=mix(col.b,texture2D(t,uv+c0*ca).b,still);
   col+=texture2D(b,uv).rgb*bloom+texture2D(sh,uv).rgb*shots;
   col*=exposure*tint;col=aces(col);
   col=pow(col,vec3(1./2.2));
   col=(col-.5)*contrast+.5+shadow*(1.-col);float y=dot(col,vec3(.2126,.7152,.0722));col=mix(vec3(y),col,saturation);
   col*=1.-dot(c0,c0)*(.62+.35*speed);
   col+=(h21(gl_FragCoord.xy*.71+fract(time)*97.)-.5)*.021;
   gl_FragColor=vec4(clamp(col,0.,1.)*fade,1.);}`,
  {t:{value:null},d:{value:null},b:{value:null},sh:{value:null},inv:{value:new T.Matrix4()},prev:{value:new T.Matrix4()},res:{value:new T.Vector2()},blur:{value:1},exposure:{value:1},bloom:{value:.8},time:{value:0},contrast:{value:1},saturation:{value:1},tint:{value:new V3(1,1,1)},shadow:{value:new V3()},speed:{value:0},fade:{value:1},drops:{value:0},shots:{value:0}})
 const vp=new T.Matrix4();let fresh=true
 function draw(mat,target){tri.material=mat;renderer.setRenderTarget(target);renderer.render(scene,cam)}
 return {
  final:final.uniforms,
  get target(){return main},
  cut(){fresh=true},
  size(w,h,samples){
   if(w===W&&h===H&&main?.samples===samples)return
   W=w;H=h;main?.dispose();main?.depthTexture?.dispose();levels.forEach(l=>l.dispose());shaft?.dispose()
   main=new T.WebGLRenderTarget(w,h,{...hf,depthBuffer:true,samples});main.depthTexture=new T.DepthTexture(w,h,T.UnsignedIntType)
   levels=[];for(let i=1;i<=6;i++)levels.push(new T.WebGLRenderTarget(Math.max(2,w>>i),Math.max(2,h>>i),hf))
   shaft=new T.WebGLRenderTarget(Math.max(2,w>>2),Math.max(2,h>>2),hf);final.uniforms.res.value.set(w,h);fresh=true
  },
  render(world,camera,look,sun){
   renderer.setRenderTarget(main);renderer.clear();renderer.render(world,camera)
   let src=main.texture
   levels.forEach((l,i)=>{down.uniforms.t.value=src;down.uniforms.first.value=+(i===0);down.uniforms.px.value.set(1/(i?levels[i-1].width:W),1/(i?levels[i-1].height:H));draw(down,l);src=l.texture})
   renderer.autoClear=false
   for(let i=levels.length-1;i>0;i--){up.uniforms.t.value=levels[i].texture;up.uniforms.px.value.set(1/levels[i].width,1/levels[i].height);up.uniforms.k.value=.92;draw(up,levels[i-1])}
   renderer.autoClear=true
   let u=final.uniforms,p=sun.clone().multiplyScalar(1000).add(camera.position).project(camera),front=camera.getWorldDirection(new V3()).dot(sun)
   rays.uniforms.on.value=look.shafts&&front>0?sat(front*1.6)*sat(1.7-Math.max(Math.abs(p.x),Math.abs(p.y))):0
   if(rays.uniforms.on.value){rays.uniforms.t.value=main.texture;rays.uniforms.d.value=main.depthTexture;rays.uniforms.sun.value.set(p.x*.5+.5,p.y*.5+.5);draw(rays,shaft)}
   else{renderer.setRenderTarget(shaft);renderer.clear()}
   vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
   if(fresh){u.prev.value.copy(vp);fresh=false}
   u.inv.value.copy(vp).invert();u.t.value=main.texture;u.d.value=main.depthTexture;u.b.value=levels[0].texture;u.sh.value=shaft.texture
   u.shots.value=look.shafts;u.exposure.value=look.exposure;u.bloom.value=look.bloom*.30;u.contrast.value=look.contrast;u.saturation.value=look.saturation;u.tint.value.set(...look.tint);u.shadow.value.set(...look.shadow)
   draw(final,null);u.prev.value.copy(vp)
  }
 }
}
