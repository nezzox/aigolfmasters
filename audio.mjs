import {recordings} from './audio-samples.mjs';
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
export function createGolfAudio(){
 let ctx,master,fx,amb,wetLoop,windSource,windGain,muted=false,loading;
 let weatherState={side:0,tail:0,wet:0};
 const samples={};
 function gainBus(volume,target){
  const g=ctx.createGain();g.gain.value=volume;g.connect(target);return g;
 }
 function noise(seconds,pink=false){
  const b=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*seconds),ctx.sampleRate),d=b.getChannelData(0);
  let brown=0;
  for(let i=0;i<d.length;i++){
   const w=Math.random()*2-1;
   brown=.985*brown+.015*w;d[i]=pink?brown*4:w;
  }
  return b;
 }
 function bed(buffer,volume,band,freq){
  const s=ctx.createBufferSource(),g=gainBus(volume,amb);
  s.loop=true;s.buffer=buffer;
  if(band){
   const f=ctx.createBiquadFilter();f.type=band;f.frequency.value=freq;f.Q.value=.45;s.connect(f);f.connect(g);
  }else s.connect(g);
  s.start();
  return {s,g};
 }
 function updateWeather(){
  if(!ctx)return;
  const {side=0,tail=0,wet=0,rain=wet,gust=0}=weatherState,windSpeed=Math.hypot(side,tail);
  const a=.09+clamp((windSpeed+.7*gust)/10,0,1)*.54;
  windGain?.gain.setTargetAtTime(a,ctx.currentTime,.7);
  wetLoop?.gain.setTargetAtTime(clamp(rain,0,1)*.24,ctx.currentTime,.85);
 }
 function unlock(){
  if(!ctx){
   const C=globalThis.AudioContext||globalThis.webkitAudioContext;if(!C)return Promise.resolve();
   try{
    ctx=new C();master=gainBus(muted?0:.74,ctx.destination);
    const limiter=ctx.createDynamicsCompressor();limiter.threshold.value=-14;limiter.ratio.value=5;limiter.connect(master);
    fx=gainBus(.85,limiter);amb=gainBus(.52,limiter);
    const w=bed(noise(5,true),0,'lowpass',310);windSource=w.s;windGain=w.g;
    wetLoop=bed(noise(3.2),0,'bandpass',1970).g;
    loading=Promise.all(Object.entries(recordings).map(async ([key,b64])=>{
     try{
      const bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
      samples[key]=await ctx.decodeAudioData(bytes.buffer);
      if(key==='wind'){
       const w=bed(samples.wind,0);
       windGain.gain.setTargetAtTime(0,ctx.currentTime,.35);
       const old=windSource;old.stop(ctx.currentTime+1.6);
       windSource=w.s;windGain=w.g;updateWeather();
      }
     }catch{/* An unavailable clip uses a local procedural fallback. */}
    }));
    updateWeather();
   }catch{return Promise.resolve();}
  }
  if(ctx.state==='suspended')ctx.resume().catch(()=>{});
  return loading??Promise.resolve();
 }
 function mute(yes){
  muted=Boolean(yes);
  if(master) master.gain.setTargetAtTime(muted?0:.74,ctx.currentTime,.06);
 }
 function weather(w){weatherState=w??{};updateWeather();}
 function sample(key,vol=1,rate=1,delay=0){
  if(!ctx||ctx.state!=='running'||!samples[key])return false;
  const a=ctx.createBufferSource();a.buffer=samples[key];a.playbackRate.value=rate;
  const level=gainBus(vol,fx);a.connect(level);a.onended=()=>{a.disconnect();level.disconnect();};a.start(ctx.currentTime+delay);
  return true;
 }
 function burst({vol=.2,time=.12,freq=900,q=.8,type='bandpass',delay=0,attack=.005}={}){
  if(!ctx||ctx.state!=='running')return;
  const start=ctx.currentTime+delay;
  const s=ctx.createBufferSource();s.buffer=noise(time);
  const f=ctx.createBiquadFilter();f.type=type;f.frequency.value=freq;f.Q.value=q;
  const a=gainBus(.001,fx);s.connect(f);f.connect(a);
  a.gain.setValueAtTime(.001,start);a.gain.exponentialRampToValueAtTime(Math.max(.002,vol),start+attack);
  a.gain.exponentialRampToValueAtTime(.001,start+time);s.onended=()=>{s.disconnect();f.disconnect();a.disconnect();};s.start(start);
 }
 function tone({vol=.1,time=.1,freq=400,end=105,delay=0,type='sine'}={}){
  if(!ctx||ctx.state!=='running')return;
  const start=ctx.currentTime+delay,o=ctx.createOscillator(),g=gainBus(.001,fx);o.type=type;
  o.frequency.setValueAtTime(freq,start);o.frequency.exponentialRampToValueAtTime(end,start+time);
  o.connect(g);g.gain.setValueAtTime(.001,start);g.gain.exponentialRampToValueAtTime(vol,start+.007);
  g.gain.exponentialRampToValueAtTime(.001,start+time);o.start(start);o.stop(start+time+.01);o.onended=()=>{o.disconnect();g.disconnect();};
 }
 function shot(kind){
  if(kind==='putt'){
   burst({vol:.25,time:.045,freq:2300,q:1.55});
   tone({vol:.09,time:.065,freq:590,end:280});
  }else if(!sample('strike',.82,.97+Math.random()*.06)){
   burst({vol:.66,time:.055,freq:2200,q:.6});
   tone({vol:.23,time:.07,freq:680,end:210});
  }
 }
 function impact(s,speed=10){
  const v=clamp(speed/22,.16,1);
  if(s==='cup'){
   if(!sample('cup',.71)) for(let i=0;i<3;i++)tone({freq:790-i*105,end:200,vol:.15/(i+1),delay:i*.051});
  }else if(s==='water'){
   if(!sample('splash',.62*(.45+.55*v)))burst({vol:.33,time:.56,freq:1700,q:.43,attack:.032});
  }else{
   const soft=s==='rough'||s==='heavy'||s==='sand',green=s==='green';
   burst({vol:(soft?.28:green?.13:.24)*v,time:soft?.22:.11,freq:soft?440:green?1080:810,q:.82});
   if(!soft)tone({vol:.065*v,time:.073,freq:185,end:62});
  }
 }
 function cue(name){
  if(name==='servo'){
   tone({vol:.027,time:.32,freq:191,end:115,type:'triangle'});
   burst({vol:.042,time:.45,freq:830,q:.55,attack:.05});
  }else if(name==='whoosh'){
   if(!sample('swoosh',.27))burst({vol:.31,time:.24,freq:1030,q:.5,attack:.08});
  }
 }
 return {unlock,mute,weather,shot,impact,cue};
}
