const subtract=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const norm=a=>{const n=Math.hypot(...a)||1;return a.map(v=>v/n);};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];

export function lookAxes(eye,look,mapAligned=false){
 const k=norm(subtract(eye,look)),ordinaryRight=norm(cross([0,1,0],k));
 const u=cross(k,ordinaryRight);
 // Courses use x = map-right and z = up the hole. For a camera looking
 // into +z, an ordinary GL basis would put +x on the left of the screen.
 // Reflect the view X only. The gameplay renderer also swaps winding.
 const r=mapAligned?ordinaryRight.map(v=>-v):ordinaryRight;
 const v=[r[0],u[0],k[0],0,r[1],u[1],k[1],0,r[2],u[2],k[2],0,-dot(r,eye),-dot(u,eye),-dot(k,eye),1];
 return {v,k,r,u};
}

// Keep the planning camera down the map's fixed hole axis. Adjusting aim,
// or panning the sketch, does not orbit the camera around the ball.
export function planningCamera([x,z],ballY,ground,mobile=false,portrait=false){
 const back=mobile?6.6:5.7,y=Math.max(ballY+2.15,ground(x,z-back)+1.55);
 // A portrait handset gives the planner its own lower panel. Aim closer
 // so the ball and golfer both sit safely inside the upper 3D panel.
 const focus=portrait?8.6:mobile?12.4:10.4;
 return {eye:[x,y,z-back],look:[x,ballY+(portrait?.28:.35),z+focus]};
}

const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
// A single long frame (or backgrounded tab) must not use up the camera
// path. Adapt to a sustained lower refresh rate so replays don't turn into
// slow motion on slower devices.
export function cinematicFrameDelta(clock,now){
 const previous=clock.previous;
 clock.previous=now;
 if(!Number.isFinite(previous)||!Number.isFinite(now))return 0;
 const dt=Math.max(0,now-previous);
 const expected=clock.cadence??16.67,limit=Math.max(50,expected*1.32);
 if(dt>=750){
  const comparable=clock.lastLong&&dt<clock.lastLong*1.6&&dt>clock.lastLong*.62;
  clock.longRun=comparable?clock.longRun+1:1;
  clock.lastLong=dt;
  if(clock.longRun>=3){
   // A steady very slow renderer is different from one lost frame.
   clock.cadence=expected+(Math.min(1600,dt)-expected)*.61;
   return Math.min(dt,Math.max(limit,240));
  }
 }else{
  clock.longRun=0;clock.lastLong=0;
  if(dt>0)clock.cadence=expected+(dt-expected)*(dt>expected?.26:.18);
 }
 return Math.min(limit,dt);
}
export function addressCamera(robot,aim,ballY,t=0,compact=false,side=1){
 const dx=aim[0]-robot[0],dz=aim[1]-robot[1],d=Math.hypot(dx,dz)||1;
 const along=[dx/d,dz/d],across=[side*dz/d,-side*dx/d];
 const wide=!compact;
 const orbit=smooth(t)*.38;
 const top=smooth((t-.12)/.28)*(1-smooth((t-.46)/.33));
 // Keep the rear camera aligned with the map through impact. An orbit
 // aligned to the aim can make an inward shot appear to go outward.
 const forwardShot=along[1]>.33;
 const cameraAlong=forwardShot?[0,1]:along,cameraAcross=forwardShot?[1,0]:across;
 const outside=forwardShot?0:(wide?1.38:1.55)+orbit*.55+top*.24;
 const behind=(wide?4.6:5.8)-orbit+top*.28;
 const focusX=forwardShot?0:-.34,focusY=ballY+.72+top*.18,focusZ=forwardShot?8.8:1.35;
 return {
  eye:[robot[0]+cameraAcross[0]*outside-cameraAlong[0]*behind,ballY+1.65+top*.20,robot[1]+cameraAcross[1]*outside-cameraAlong[1]*behind],
  look:[robot[0]+cameraAlong[0]*focusZ+cameraAcross[0]*focusX,focusY,robot[1]+cameraAlong[1]*focusZ+cameraAcross[1]*focusX],
  along,across
 };
}

const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
function smoothMax(a,b,width){
 const feather=Math.max(0,1-Math.abs(a-b)/width);
 return Math.max(a,b)+width*.25*feather*feather;
}
const sampleAxis=(frames,t,key)=>{
 const index=clamp(t,0,frames.length-1),i=Math.floor(index),j=Math.min(i+1,frames.length-1);
 return frames[i][key]+(frames[j][key]-frames[i][key])*(index-i);
};
// Dampen orbit and terrain corrections, not the movement of the subject.
// Filtering absolute world coordinates makes a fast ball surge ahead of the
// camera on long refresh intervals and drift back on short ones.
export function smoothTrackingView(previous,eye,look,ball,dt,follow){
 const anchor=[ball.x,ball.y,ball.z];
 if(!previous)return {eye,look,anchor};
 const response=1-Math.exp(-dt/64);
 const correction=(prior,next)=>next.map((value,i)=>{
   const translated=prior[i]+(previous.anchor?(anchor[i]-previous.anchor[i])*follow:0);
   return translated+(value-translated)*response;
 });
 return {eye:correction(previous.eye,eye),look:correction(previous.look,look),anchor};
}
// Follow the physical ball for framing, but guide the rig with a wider
// tangent and a soft vertical rail. Small bounces and low-speed reversals
// never change the facing by an instant half-turn.
export function ballChasePose(frames,t,ball,heading,dt,ground,putt=false,side=1,toIndex=null){
 const at=Math.min(frames.length-1,Math.floor(toIndex?toIndex(frames,t):t));
 const indexAt=offset=>toIndex?toIndex(frames,t+offset):t+offset;
 const before=indexAt(-8),after=indexAt(9);
 const delta=key=>sampleAxis(frames,after,key)-sampleAxis(frames,before,key);
 const vx=delta('x'),vz=delta('z'),speed=Math.hypot(vx,vz);
 let [dx,dz]=heading;
 if(speed>(putt?.045:.15)&&frames[at].phase!=='cup'){
  const angle=Math.atan2(dx*vz-dz*vx,dx*vx+dz*vz);
  // A putt rolling back down a slope is clearer from the same side.
  if(!(Math.abs(angle)>2.35&&speed<(putt?.30:1.55))){
   const turn=clamp(angle*(1-Math.exp(-dt/145)),-dt*.0024,dt*.0024);
   const sin=Math.sin(turn),cos=Math.cos(turn);
   [dx,dz]=[dx*cos-dz*sin,dx*sin+dz*cos];
  }
 }
 const h0=offset=>sampleAxis(frames,indexAt(offset),'y');
 const h=(h0(-6)+2*h0(-3)+4*ball.y+2*h0(3)+h0(6))/10;
 const y=ball.y+clamp(h-ball.y,-.32,.32),groundY=ground(ball.x,ball.z);
 const air=smooth((y-groundY-.13)/6),trail=putt?2.45:5.25+2.35*air,flank=putt?.64:.91;
 const x=ball.x-dx*trail+side*dz*flank,z=ball.z-dz*trail-side*dx*flank;
 const chaseHeight=groundY+(y-groundY)*(.58+.42*air)+(putt?1.16:1.75+1.15*air);
 const eye=[x,smoothMax(ground(x,z)+.85,chaseHeight,.7),z];
 const lead=putt?.25:.52+.94*air;
 return {eye,look:[ball.x+dx*lead,y-(putt?.012:.080+.22*air),ball.z+dz*lead],heading:[dx,dz]};
}
