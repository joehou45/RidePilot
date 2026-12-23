// Synthesised engines, tyres, impacts, crowd and a sequenced score. No recorded samples.
function makeAudio(){
 const ctx=new (window.AudioContext||window.webkitAudioContext)(),rate=ctx.sampleRate,now=()=>ctx.currentTime
 const master=ctx.createGain(),comp=ctx.createDynamicsCompressor(),sfx=ctx.createGain(),music=ctx.createGain()
 comp.threshold.value=-14;comp.ratio.value=5;comp.attack.value=.004;comp.release.value=.2
 sfx.connect(comp);music.connect(comp);comp.connect(master);master.connect(ctx.destination);master.gain.value=.8;music.gain.value=.34
 const noise=ctx.createBuffer(1,rate*2,rate);{let d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}
 const filt=(type,f,q=1)=>{let b=ctx.createBiquadFilter();b.type=type;b.frequency.value=f;b.Q.value=q;return b}
 const gain=v=>{let g=ctx.createGain();g.gain.value=v;return g}
 const drive=k=>{let w=ctx.createWaveShaper(),c=new Float32Array(1024);for(let i=0;i<1024;i++){let x=i/511.5-1;c[i]=Math.tanh(x*k)}w.curve=c;return w}
 // One engine cycle rendered as individual exhaust pulses. Uneven spacing gives each layout its voice.
 const LAYOUT={six:{n:6,jit:.10,dec:9,ring:[2.3,5.1],bank:.08},four:{n:4,jit:.05,dec:7,ring:[1.7,3.4],bank:.34},ten:{n:10,jit:.05,dec:14,ring:[3.1,7.2],bank:.10}}
 function cycle(voice,hard){
  let {n,jit,dec,ring,bank}=LAYOUT[voice],cycles=8,base=rate/40,len=Math.round(base*cycles),b=ctx.createBuffer(1,len,rate),d=b.getChannelData(0),r=dice(n*7+hard)
  for(let c=0;c<cycles;c++)for(let k=0;k<n;k++){
   let at=(c+(k+(k%2?bank:0))/n)*base,amp=(1-(k%2)*.16)*(1+(r()-.5)*jit*2),period=base/n
   for(let i=0;i<period*3.2;i++){let t=i/period,x=Math.exp(-t*(hard?dec*.32:dec*.5))*(Math.sin(t*6.283*ring[0]*.5)*.8+Math.sin(t*6.283*ring[1]*.5+k)*(hard?.62:.2)+(r()-.5)*(hard?.42:.12));d[Math.round(at+i)%len]+=x*amp*Math.min(1,i/6)}
  }
  let peak=0;for(let v of d)peak=Math.max(peak,Math.abs(v));for(let i=0;i<len;i++)d[i]/=peak;return b
 }
 function engine(voice,level,far){
  let out=gain(0),low=ctx.createBufferSource(),high=ctx.createBufferSource(),gl=gain(.7),gh=gain(0),tone=filt('lowpass',900,.6),body=filt('peaking',170,1),sh=drive(2.2),pan=ctx.createStereoPanner?.()
  low.buffer=cycle(voice,0);high.buffer=cycle(voice,1);low.loop=high.loop=true;body.gain.value=7
  low.connect(gl);high.connect(gh);gl.connect(sh);gh.connect(sh);sh.connect(body);body.connect(tone);if(pan){tone.connect(out);out.connect(pan);pan.connect(sfx)}else{tone.connect(out);out.connect(sfx)}low.start();high.start()
  return {set(rpm,load,vol,side=0,doppler=1){let t=now(),r=Math.max(.2,rpm/2/60/40*doppler)
    low.playbackRate.setTargetAtTime(r,t,.025);high.playbackRate.setTargetAtTime(r,t,.025);gl.gain.setTargetAtTime(.75-.3*load,t,.05);gh.gain.setTargetAtTime(.10+.72*load,t,.05)
    tone.frequency.setTargetAtTime((far?500:700)+rpm*(.18+.62*load),t,.05);out.gain.setTargetAtTime(vol*level,t,.05);pan?.pan.setTargetAtTime(Math.max(-1,Math.min(1,side)),t,.06)},stop(){low.stop();high.stop();out.disconnect();pan?.disconnect()}}
 }
 function loop(type,f,q){let s=ctx.createBufferSource(),b=filt(type,f,q),g=gain(0);s.buffer=noise;s.loop=true;s.connect(b);b.connect(g);g.connect(sfx);s.start(0,Math.random());return {b,g}}
 const wind=loop('bandpass',600,.5),roll=loop('lowpass',260,.4),rain=loop('highpass',2600,.3),crowd=loop('bandpass',900,.7)
 // Tyre squeal: narrow resonances over noise, detuned against each other.
 const squeal=gain(0);squeal.connect(sfx);const sq=[760,1130,1540].map(f=>{let s=ctx.createBufferSource(),b=filt('bandpass',f,16),g=gain(2.2);s.buffer=noise;s.loop=true;s.connect(b);b.connect(g);g.connect(squeal);s.start(0,Math.random());return b})
 const whistle=ctx.createOscillator(),wg=gain(0);whistle.type='sine';whistle.connect(wg);wg.connect(sfx);whistle.start()
 function burst(f0,f1,len,vol,type='lowpass',q=1,dest=sfx){let s=ctx.createBufferSource(),b=filt(type,f0,q),g=gain(vol),t=now();s.buffer=noise;s.connect(b);b.connect(g);g.connect(dest);b.frequency.exponentialRampToValueAtTime(f1,t+len);g.gain.exponentialRampToValueAtTime(.0008,t+len);s.start(t,Math.random());s.stop(t+len)}
 function tone(f,len,vol,type='square',f1=f,at=now(),dest=sfx){let o=ctx.createOscillator(),g=gain(0);o.type=type;o.frequency.setValueAtTime(f,at);o.frequency.exponentialRampToValueAtTime(f1,at+len);g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(vol,at+.008);g.gain.exponentialRampToValueAtTime(.0006,at+len);o.connect(g);g.connect(dest);o.start(at);o.stop(at+len+.02)}
 let mine=null,others=[]
 // Score: 146 bpm, minor, four sections. Layers follow race intensity.
 const lead=filt('lowpass',2400,.8),bassF=filt('lowpass',500,7),duck=gain(1);lead.connect(duck);bassF.connect(duck);duck.connect(music)
 const delay=ctx.createDelay(1),fb=gain(.34),wet=gain(.28);delay.delayTime.value=60/146*.75;lead.connect(delay);delay.connect(fb);fb.connect(delay);delay.connect(wet);wet.connect(music)
 let next=0,stepN=0,playing=false,heat=.4
 const midi=n=>440*2**((n-69)/12),roots=[38,38,34,36,38,41,34,33],arp=[0,7,12,15,12,7,14,10],penta=[0,3,5,7,10,12,15,17]
 function voice(f,at,len,vol,type,dest,det=0){let o=ctx.createOscillator(),g=gain(0);o.type=type;o.frequency.value=f;o.detune.value=det;g.gain.setValueAtTime(vol,at);g.gain.exponentialRampToValueAtTime(.0005,at+len);o.connect(g);g.connect(dest);o.start(at);o.stop(at+len+.01)}
 function hit(at,f,len,vol,type,q=1){let s=ctx.createBufferSource(),b=filt(type,f,q),g=gain(vol);s.buffer=noise;s.connect(b);b.connect(g);g.connect(music);g.gain.setValueAtTime(vol,at);g.gain.exponentialRampToValueAtTime(.0005,at+len);s.start(at,Math.random());s.stop(at+len)}
 function sequence(){
  if(!playing)return
  let sec=60/146/4
  while(next<now()+.18){
   let i=stepN%16,bar=Math.floor(stepN/16),root=roots[bar%8],phase=Math.floor(bar/8)%4,t=next
   if(heat>.3&&(i%4===0||heat>.8&&bar%4===3&&i===14)){tone(150,.20,.95,'sine',42,t,music);duck.gain.setValueAtTime(.38,t);duck.gain.linearRampToValueAtTime(1,t+.19)}
   if(heat>.3&&i%8===4){hit(t,1900,.17,.55,'bandpass',.7);tone(210,.09,.22,'triangle',130,t,music)}
   if(heat>.45)hit(t,8200,i%4===2?.10:.035,i%4===2?.22:.10,'highpass')
   if(i%2===0||heat>.7){bassF.frequency.setTargetAtTime(280+heat*900*(.5+.5*Math.sin(stepN*.05)),t,.03);voice(midi(root+(i%8===6?12:0)),t,.16,.34,'sawtooth',bassF);voice(midi(root),t,.16,.24,'square',bassF,-9)}
   if(phase!==0||heat<.5){let n=root+24+arp[(i+bar)%8];if(i%2===0)for(let d of [-7,8])voice(midi(n),t,.20,.055+.02*heat,'sawtooth',lead,d)}
   if(phase>=2&&heat>.4&&[0,3,6,10,12].includes(i)){let n=62+penta[(bar*3+i*5+phase)%8];for(let d of [-12,0,11])voice(midi(n),t,.34,.05,'square',lead,d)}
   if(i===0&&bar%2===0)for(let q of [0,3,7,10])for(let d of [-8,8])voice(midi(root+24+q),t,3.0,.026,'sawtooth',lead,d)
   next+=sec;stepN++
  }
 }
 setInterval(sequence,50)
 return {ctx,master,music,
  volume(m,s){music.gain.setTargetAtTime(m*.42,now(),.05);sfx.gain.setTargetAtTime(s,now(),.05)},
  play(on,h){heat=h??heat;if(on&&!playing){playing=true;next=now()+.06;stepN=0}if(!on)playing=false},
  start(spec,rivals,quiet){this.stop();mine=engine(spec.voice,.52,false);if(!quiet)others=rivals.slice(0,3).map(()=>engine(['six','ten','four'][others.length%3],.42,true))},
  stop(){mine?.stop();mine=null;others.forEach(o=>o.stop());others=[];for(let q of [wind,roll,rain,crowd])q.g.gain.setTargetAtTime(0,now(),.1);squeal.gain.setTargetAtTime(0,now(),.05);wg.gain.setTargetAtTime(0,now(),.05)},
  update(car,near,state){
   if(!mine)return
   let t=now(),v=car.v,load=car.shift>.03?.1:car.gas,slip=Math.min(1,Math.abs(car.beta)*1.9)*(car.v>7?1:0)+(car.brake>.6&&v>18?.32:0)+(Math.abs(car.steer)>.85&&v>25&&!car.drift?.25:0)
   mine.set(car.rpm,load,.62+.38*load)
   wind.g.gain.setTargetAtTime((v/80)**2*.34,t,.1);wind.b.frequency.setTargetAtTime(380+v*13,t,.1);roll.g.gain.setTargetAtTime(Math.min(1,v/45)*.32*(1+(car.rough||0)),t,.1)
   squeal.gain.setTargetAtTime(slip*(state.wet?.10:.42),t,.05);sq.forEach((b,i)=>b.frequency.setTargetAtTime([760,1130,1540][i]*(.86+v*.004+Math.abs(car.beta)*.2),t,.08))
   rain.g.gain.setTargetAtTime(state.wet?.075+v*.0012:0,t,.2);crowd.g.gain.setTargetAtTime(state.crowd*.20,t,.25)
   whistle.frequency.setTargetAtTime(2600+car.rpm*.75,t,.08);wg.gain.setTargetAtTime(car.boost>0?.035:car.gas*Math.max(0,car.rpm/car.spec.redline-.5)*.018,t,.1)
   others.forEach((o,i)=>{let n=near[i];if(n)o.set(n.rpm,n.gas,Math.min(1,7/(4+n.dist)),n.side,1-Math.max(-.12,Math.min(.12,n.rate/340)));else o.set(1500,0,0)})
  },
  shift(up){if(up){burst(2400,300,.13,.5);burst(700,120,.18,.35)}else burst(1300,260,.12,.28)},
  hit(k){burst(1500,90,.42,Math.min(1.3,.3+k*.08));tone(95,.26,Math.min(.9,.2+k*.05),'triangle',38);burst(5200,1500,.2,.24,'bandpass',2)},
  scrape(){burst(3800,2600,.09,.12,'bandpass',4)},
  boost(){burst(300,3800,.75,.8,'bandpass',.8);tone(70,.7,.6,'sine',170)},
  lamp(go){tone(go?1046:523,go?.7:.24,.34,'square');tone(go?1568:784,go?.7:.2,.14,'sine')},
  ui(k){tone(k?880:620,.06,.12,'triangle',k?1320:560)},
  cheer(){burst(700,1500,1.6,.5,'bandpass',.6);burst(1300,900,1.9,.4,'bandpass',.8)},
  fanfare(win){(win?[62,66,69,74,78,81]:[62,65,69,72]).forEach((n,i)=>{for(let d of [-6,6]){let o=now()+i*.11;voice(midi(n),o,.9,.10,'sawtooth',lead,d)}})}
 }
}
