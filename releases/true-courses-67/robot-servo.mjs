// Motor demand follows the authored rig's normalized timeline. The reversal
// around .52 precedes the fast downswing, with club strike at .67.
const profiles={
 full:[
  [0,0,168],[.045,.14,191],[.16,.35,254],[.32,.56,335],[.45,.42,294],[.515,.13,220],
  [.57,.58,355],[.635,1,548],[.666,.81,478],[.705,.59,402],[.78,.44,338],[.875,.27,257],[.95,.07,190],[1,0,168],
 ],
 putt:[
  [0,0,165],[.13,.052,181],[.27,.13,219],[.44,.20,264],[.52,.055,176],
  [.59,.20,252],[.65,.35,332],[.685,.23,276],[.81,.18,224],[.93,.035,174],[1,0,164],
 ],
 pickup:[
  [0,0,158],[.22,0,158],[.33,.16,220],[.40,.28,281],[.48,.07,184],
  [.55,.32,285],[.66,.25,244],[.75,.08,167],[.87,.15,217],[.96,0,164],[1,0,164],
 ],
};
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
export function servoProfile(phase,progress){
 const keys=Object.hasOwn(profiles,phase)?profiles[phase]:null;
 if(!keys||!Number.isFinite(progress)||progress<=0||progress>=1)return {level:0,rpm:168};
 let i=1;while(keys[i][0]<progress)i++;
 const [a,low,slow]=keys[i-1],[b,high,fast]=keys[i],u=(progress-a)/(b-a);
 const t=u*u*(3-2*u);
 return {level:low+(high-low)*t,rpm:slow+(fast-slow)*t};
}

// One voice for the whole motion, rather than a fresh pitch sweep on every
// animation key. Harmonics model the rotating motor and reduction gear;
// quiet band-limited noise and commutation ripple restore the mechanical edge.
export function makeRobotServo(ctx,output,noiseBuffer){
 let voice=null;
 function gain(value,to){
  const n=ctx.createGain();n.gain.value=value;n.connect(to);return n;
 }
 function startup(t){
  const volume=gain(0,output),ripple=gain(.86,volume),body=ctx.createBiquadFilter();
  body.type='lowpass';body.frequency.value=2950;body.Q.value=.34;body.connect(ripple);
  const motor=ctx.createOscillator(),gear=ctx.createOscillator(),pulse=ctx.createOscillator(),hiss=ctx.createBufferSource();
  const motorAmps=new Float32Array([0,.66,.30,.15,.07,.07,.022,.035,.01]);
  motor.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(motorAmps.length),motorAmps));
  gear.type='triangle';gear.connect(gain(.16,body));motor.connect(gain(.61,body));
  const pulseMix=ctx.createGain();pulseMix.gain.value=.105;pulseMix.connect(ripple.gain);pulse.connect(pulseMix);
  const air=ctx.createBiquadFilter();air.type='bandpass';air.frequency.value=1740;air.Q.value=.71;
  air.connect(gain(.20,ripple));hiss.buffer=noiseBuffer;hiss.loop=true;hiss.connect(air);
  const sources=[motor,gear,pulse,hiss];
  for(const source of sources)source.start(t);
  return {volume,motor,gear,pulse,air,sources,last:-Infinity};
 }
 function stop(t=ctx.currentTime){
  if(!voice)return;
  const last=voice;voice=null;
  const g=last.volume.gain;
  if(g.cancelAndHoldAtTime)g.cancelAndHoldAtTime(t);else g.cancelScheduledValues(t);
  g.setTargetAtTime(0,t,.024);
  for(const source of last.sources)source.stop(t+.13);
  last.sources.at(-1).onended=()=>last.volume.disconnect();
 }
 function tick(phase,progress){
  if(ctx.state!=='running')return;
  const profile=servoProfile(phase,progress),t=ctx.currentTime;
  if(!phase||progress>=1){stop(t);return;}
  if(!voice){
   if(profile.level<.009)return;
   voice=startup(t);
   voice.motor.frequency.value=profile.rpm;
   voice.gear.frequency.value=profile.rpm*3.13;
   voice.pulse.frequency.value=42;
  }
  if(t-voice.last<.014)return;
  voice.last=t;
  const {volume,motor,gear,pulse,air}=voice;
  const g=volume.gain;
  if(g.cancelAndHoldAtTime)g.cancelAndHoldAtTime(t);else g.cancelScheduledValues(t);
  g.setTargetAtTime(profile.level*.149,t,.017);
  // Fade if the animation pauses or the browser stops providing frames.
  g.setTargetAtTime(0,t+.15,.037);
  motor.frequency.setTargetAtTime(profile.rpm,t,.024);
  gear.frequency.setTargetAtTime(profile.rpm*3.13+11,t,.026);
  pulse.frequency.setTargetAtTime(36+profile.rpm*.069,t,.067);
  air.frequency.setTargetAtTime(1140+profile.rpm*1.95,t,.051);
 }
 return {tick,stop};
}
