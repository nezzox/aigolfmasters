const TAU=Math.PI*2;
const bounded=(value,lo,hi)=>Math.max(lo,Math.min(hi,value));
const finite=value=>Number.isFinite(value)?value:0;
export const grassSmooth=(lo,hi,value)=>{
 const t=bounded((value-lo)/(hi-lo),0,1);
 return t*t*(3-2*t);
};
const wrap=value=>value>=TAU?value-TAU:value;

/** Visual wind only. Rates are integrated over frames, never multiplied by
 * absolute page time. Every independent sine wraps at its own full period. */
export function createGrassMotion(){
 let last=null;
 const state={time:0,windX:0,windZ:0,phase:new Float32Array(4)};
 const angles=[0,0,0,0];
 return (timestamp,x,z)=>{
  const now=finite(timestamp), targetX=finite(x),targetZ=finite(z);
  if(last===null){
   state.windX=targetX;state.windZ=targetZ;last=now;
   return state;
  }
  // A background tab should resume near its last pose rather than jump
  // several seconds of motion at once. A duplicate/backdated render holds.
  const dt=bounded((now-last)/1000,0,.115);
  if(now>last)last=now;
  if(!dt)return state;
  const previous=Math.hypot(state.windX,state.windZ);
  const a=1-Math.exp(-dt/.48);
  state.windX+=(targetX-state.windX)*a;
  state.windZ+=(targetZ-state.windZ)*a;
  const wind=(previous+Math.hypot(state.windX,state.windZ))*.5;
  const coverRate=.75+.27*Math.min(15,wind);
  angles[0]=wrap(angles[0]+1.39*dt);
  angles[1]=wrap(angles[1]+2.3*dt);
  angles[2]=wrap(angles[2]+coverRate*dt);
  angles[3]=wrap(angles[3]+coverRate*1.94*dt);
  state.phase.set(angles);
  state.time+=dt;
  return state;
 };
}

export const coverDetail=distance=>1-grassSmooth(18,34,distance);
export const coverAltitude=(above,survey)=>1-grassSmooth(survey?20:30,survey?27:42,above);
export const coverBirth=age=>grassSmooth(0,.29,age);

// Tile instances are stored with their original layer first. Supplemental
// tufts have a tagged seed and can share one compact GPU buffer without
// a second classification pass or a full scan on the drawing thread.
export function baseGrassCount(instances){
 let lo=0,hi=instances.length/6;
 while(lo<hi){
  const m=(lo+hi)>>1;
  if(instances[m*6+4]<1)lo=m+1;
  else hi=m;
 }
 return lo;
}
