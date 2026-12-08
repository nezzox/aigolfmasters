// Short gearmotor loads rather than a rotor that stays spinning. These
// windows follow the rig: lift, unload at reversal, drive just before .67
// impact, then two brief movements as the arms and wrists settle.
const profiles={
 full:[
  [0,0,180],[.07,0,180],[.13,.15,217],[.20,0,188],
  [.23,0,188],[.32,.42,248],[.39,.14,214],[.45,0,180],[.52,0,180],
  [.585,.37,230],[.633,1,344],[.661,.63,288],[.69,0,190],
  [.72,0,190],[.76,.29,256],[.82,.15,205],[.87,0,180],
  [.90,0,180],[.923,.07,205],[.96,0,180],[1,0,180],
 ],
 putt:[
  [0,0,170],[.15,0,170],[.27,.13,192],[.40,.11,183],[.46,0,170],
  [.53,0,170],[.61,.12,200],[.65,.24,227],[.67,.11,200],[.71,0,170],
  [.77,0,170],[.81,.08,186],[.88,0,170],[1,0,170],
 ],
 pickup:[
  [0,0,165],[.29,0,165],[.37,.17,206],[.46,0,165],
  [.49,0,165],[.57,.25,235],[.64,.13,193],[.71,0,165],
  [.84,0,165],[.88,.12,200],[.94,0,165],[1,0,165],
 ],
};
export function servoProfile(phase,progress){
 const keys=Object.hasOwn(profiles,phase)?profiles[phase]:null;
 if(!keys||!Number.isFinite(progress)||progress<=0||progress>=1)return {level:0,hz:180};
 let i=1;while(keys[i][0]<progress)i++;
 const [a,low,slow]=keys[i-1],[b,high,fast]=keys[i],u=(progress-a)/(b-a);
 const t=u*u*(3-2*u);
 return {level:low+(high-low)*t,hz:slow+(fast-slow)*t};
}

export function makeRobotServo(ctx,output,noiseBuffer){
 let voice=null;
 function gain(value,to){
  const n=ctx.createGain();n.gain.value=value;n.connect(to);return n;
 }
 function startup(t,hz){
  const volume=gain(0,output);
  const motor=ctx.createOscillator(),mesh=ctx.createBiquadFilter(),brush=ctx.createBufferSource();
  // One quiet pitched component, with no propeller-like modulation or
  // separate high-pitched oscillator. Most of the sound is gear texture.
  const real=new Float32Array(5),imag=new Float32Array([0,.76,.14,.045,.02]);
  motor.setPeriodicWave(ctx.createPeriodicWave(real,imag));
  motor.frequency.value=hz;
  motor.connect(gain(.17,volume));
  mesh.type='bandpass';mesh.frequency.value=460+hz*1.7;mesh.Q.value=1.35;
  brush.buffer=noiseBuffer;brush.loop=true;brush.connect(mesh);
  mesh.connect(gain(.82,volume));
  const sources=[motor,brush];
  for(const s of sources)s.start(t);
  return {volume,motor,mesh,sources,last:-Infinity};
 }
 function stop(t=ctx.currentTime){
  if(!voice)return;
  const last=voice;voice=null;
  const g=last.volume.gain;
  if(g.cancelAndHoldAtTime)g.cancelAndHoldAtTime(t);else g.cancelScheduledValues(t);
  g.setTargetAtTime(0,t,.013);
  for(const source of last.sources)source.stop(t+.075);
  last.sources.at(-1).onended=()=>last.volume.disconnect();
 }
 function tick(phase,progress){
  if(ctx.state!=='running')return;
  const profile=servoProfile(phase,progress),t=ctx.currentTime;
  if(!Object.hasOwn(profiles,phase)||!Number.isFinite(progress)||progress>=1){stop(t);return;}
  if(!voice){
   if(profile.level<.009)return;
   voice=startup(t,profile.hz);
  }
  if(t-voice.last<.014)return;
  voice.last=t;
  const {volume,motor,mesh}=voice,g=volume.gain;
  if(g.cancelAndHoldAtTime)g.cancelAndHoldAtTime(t);else g.cancelScheduledValues(t);
  g.setTargetAtTime(profile.level*.207,t,profile.level===0?.011:.018);
  // Decay naturally on a long frame or when the tab stops rendering.
  g.setTargetAtTime(0,t+.09,.025);
  motor.frequency.setTargetAtTime(profile.hz,t,.018);
  mesh.frequency.setTargetAtTime(460+profile.hz*1.7,t,.028);
 }
 return {tick,stop};
}
