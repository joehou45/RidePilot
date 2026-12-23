// Driftway V6 engine, wind and boost sound.
function audioSetup(){
 let ctx=new AudioContext(),master=ctx.createGain();master.gain.value=.0001;master.connect(ctx.destination);
 let motor=ctx.createOscillator(),harmonic=ctx.createOscillator(),vol=ctx.createGain();
 motor.type='triangle';harmonic.type='sine';motor.connect(vol);harmonic.connect(vol);vol.connect(master);
 motor.start();harmonic.start();
 let buf=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),arr=buf.getChannelData(0);
 for(let i=0;i<arr.length;i++)arr[i]=Math.random()*2-1;
 let hiss=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),wind=ctx.createGain();
 hiss.buffer=buf;hiss.loop=true;filter.type='lowpass';hiss.connect(filter);filter.connect(wind);wind.connect(master);hiss.start();
 return {ctx,on:false,update(){
   const t=ctx.currentTime,p=dw,speed=dw.v;
   master.gain.setTargetAtTime(this.on&&dw.active&&ride&&mode!=="pause"?.33:0,t,.045);
   let hz=p.kind==='tesla'?73+speed*3.6:43+speed*1.84;
   motor.frequency.setTargetAtTime(hz,t,.13);harmonic.frequency.setTargetAtTime(hz*2.015,t,.12);
   vol.gain.setTargetAtTime((.034+speed*.0018)*(p.kind==='tesla'?.31:1),t,.2);
   wind.gain.setTargetAtTime(.001+speed*.008+p.lift*.046,t,.15);filter.frequency.setTargetAtTime(355+speed*28+p.lift*128,t,.15)
 },jet(){
   const src=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain(),osc=ctx.createOscillator(),tone=ctx.createGain(),t=ctx.currentTime;
   src.buffer=buf;src.connect(f);f.connect(g);g.connect(master);
   f.type='lowpass';f.frequency.setValueAtTime(380,t);
   f.frequency.exponentialRampToValueAtTime(2700,t+.29);
   f.frequency.exponentialRampToValueAtTime(120,t+1.46);
   g.gain.setValueAtTime(.01,t);g.gain.exponentialRampToValueAtTime(.75,t+.17);
   g.gain.exponentialRampToValueAtTime(.001,t+1.53);
   osc.connect(tone);tone.connect(master);
   osc.frequency.setValueAtTime(95,t);osc.frequency.exponentialRampToValueAtTime(520,t+.55);
   tone.gain.setValueAtTime(.14,t);tone.gain.exponentialRampToValueAtTime(.001,t+.82);
   osc.start(t);osc.stop(t+.85);src.start(t);src.stop(t+1.54)
 },hit(p,strength){
   let src=ctx.createBufferSource(),gain=ctx.createGain(),f=ctx.createBiquadFilter(),t=ctx.currentTime;
   src.buffer=buf;f.type='lowpass';f.frequency.value=p.event==='rail'?2050:780;src.connect(f);f.connect(gain);gain.connect(master);
   gain.gain.setValueAtTime(clamp(strength*.18,.35,2.6),t);gain.gain.exponentialRampToValueAtTime(.0001,t+.47);
   src.start();src.stop(t+.48)
 }}
}
