const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));

const visualKeys=['side','tail','rain','wet'];
const ease=t=>t*t*(3-2*t);
export function visualReveal(now,startedAt,duration){
 return ease(clamp((now-startedAt)/duration,0,1));
}

// Only the appearance is interpolated as the new hole is introduced.
// Shot physics and the wind readout always use the exact sampled snapshot.
export function makeWeatherPresentation(initial,duration=1500){
 let prior=initial,target=initial,startedAt=0;
 function sample(now){
   if(prior===target)return target;
   const mix=visualReveal(now,startedAt,duration);
   if(mix>=1){prior=target;return target;}
   return Object.fromEntries(visualKeys.map(k=>[k,prior[k]+(target[k]-prior[k])*mix]));
 }
 return {
   sample,
   set(next,now,transition){
     prior=transition?sample(now):next;target=next;startedAt=now;
   },
 };
}


// Cap geometry across screen ratios. Rain is purely a visual intensity from
// the round; this does not alter weather timing, shot physics or the mixer.
export function rainDrawPlan(rain,width,height){
 if(![rain,width,height].every(Number.isFinite)||rain<=.018||width<=0||height<=0)return null;
 const x=clamp((rain-.018)/.982,0,1);
 const amount=x*x*(3-2*x);
 const aspect=width/height;
 const density=clamp(Math.sqrt(aspect/1.6),.62,1.30);
 return {amount,aspect,count:Math.round(density*(92+176*amount))};
}

const vertex=`#version 300 es
precision highp float;
uniform float time,rain,tilt;
uniform vec2 screen;
out vec2 streak;
flat out float amount;
float random(float x){
 vec3 p=fract(vec3(x)*vec3(.1031,.11369,.13787));
 p+=dot(p,p.yzx+19.19);
 return fract((p.x+p.y)*p.z);
}
void main(){
 float id=float(gl_InstanceID)+1.;
 float a=random(id*2.013),b=random(id*15.37),c=random(id*41.7),d=random(id*63.9);
 bool close=mod(id,4.)<1.;
 vec2 Q=vec2(float(gl_VertexID&1),float((gl_VertexID>>1)&1));
 float speed=close?mix(.64,.94,a):mix(.74,1.28,a);
 float fall=fract(c+time*speed);
 float x=fract(b+fall*tilt*(close?.34:.24));
 vec2 center=vec2(x*2.16-1.08,1.28-fall*2.56);
 float len=(close?mix(.043,.087,d):mix(.021,.051,d))*(.92+.19*rain);
 float width=(close?mix(1.05,1.8,b):mix(.66,1.22,b))*clamp(screen.y/700.,.78,1.30);
 vec2 down=normalize(vec2(tilt,-1.));
 vec2 across=vec2(-down.y,down.x);
 vec2 p=down*(Q.y-.5)*len+across*(Q.x-.5)*width*4./screen.y;
 p.x*=screen.y/screen.x;
 float aperture=mix(.81,1.,smoothstep(.18,.72,length(center*vec2(1.,.85))));
 amount=mix(.16,close?.48:.31,rain)*(.66+.34*a)*aperture*smoothstep(.018,.28,rain);
 streak=vec2(Q.x*2.-1.,Q.y);
 gl_Position=vec4(center+p,0.,1.);
}`;
const fragment=`#version 300 es
precision highp float;
in vec2 streak;
flat in float amount;
out vec4 color;
void main(){
 float tapered=mix(.36,1.,smoothstep(.05,.70,streak.y));
 float streakEdge=1.-smoothstep(.16*tapered,.94*tapered,abs(streak.x));
 float tail=smoothstep(0.,.35,streak.y)*(1.-smoothstep(.78,1.,streak.y));
 color=vec4(.76,.87,.94,amount*streakEdge*tail);
}`;

export function createRainOverlay(gl,makeProgram){
 const p=makeProgram(gl,vertex,fragment),vao=gl.createVertexArray();
 const loc=Object.fromEntries(['time','rain','tilt','screen'].map(k=>[k,gl.getUniformLocation(p,k)]));
 return ({width,height,rain,clock,crosswind})=>{
  const plan=rainDrawPlan(rain,width,height);
  if(!plan)return;
  gl.useProgram(p);
  gl.bindVertexArray(vao);
  gl.uniform2f(loc.screen,width,height);
  gl.uniform1f(loc.time,Math.max(0,Number.isFinite(clock)?clock/1000:0));
  gl.uniform1f(loc.rain,Math.max(0,Math.min(1,rain)));
  gl.uniform1f(loc.tilt,clamp((Number.isFinite(crosswind)?crosswind:0)*.063,-.61,.61));
  gl.disable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,plan.count);
  gl.disable(gl.BLEND);
 };
}
