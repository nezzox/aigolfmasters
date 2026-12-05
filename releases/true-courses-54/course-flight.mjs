const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi));
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const smooth=t=>t*t*(3-2*t);
const fade=(lo,hi,t)=>smooth(clamp((t-lo)/(hi-lo),0,1));
const direction=(a,b,fallback=[0,1])=>{
 const d=distance(a,b);
 return d<1e-6?fallback:[(b[0]-a[0])/d,(b[1]-a[1])/d];
};

// Soften an authored dogleg without cutting away from the mapped hole.
// Quadratic corners are joined by tangent-matched chords, then the flight
// is measured by metres along this rounded path rather than source indices.
function roundedRoute(route){
 const points=[route[0]];
 for(let i=1;i<route.length-1;i++){
   const prev=route[i-1],p=route[i],next=route[i+1];
   const a=distance(prev,p),b=distance(p,next);
   const r=Math.min(a*.36,b*.36,17);
   const start=mix(p,prev,r/a),end=mix(p,next,r/b);
   points.push(start);
   for(let j=1;j<=6;j++){
     const t=j/6;points.push(mix(mix(start,p,t),mix(p,end,t),t));
   }
 }
 points.push(route.at(-1));
 const marks=[0];
 for(let i=1;i<points.length;i++)marks[i]=marks[i-1]+distance(points[i-1],points[i]);
 const tangents=points.map((p,i)=>direction(points[Math.max(0,i-1)],points[Math.min(points.length-1,i+1)],
   direction(p,points[Math.min(points.length-1,i+1)])));
 const total=marks.at(-1);
 function at(d){
   if(d<=0)return points[0].map((v,i)=>v+tangents[0][i]*d);
   if(d>=total)return points.at(-1).map((v,i)=>v+tangents.at(-1)[i]*(d-total));
   let lo=0,hi=marks.length-1;
   while(hi-lo>1){const mid=(lo+hi)>>1;if(marks[mid]<=d)lo=mid;else hi=mid;}
   const l=marks[hi]-marks[lo],t=(d-marks[lo])/Math.max(1e-8,l),t2=t*t,t3=t2*t;
   const q0=2*t3-3*t2+1,q1=t3-2*t2+t,q2=-2*t3+3*t2,q3=t3-t2;
   return points[lo].map((v,i)=>q0*v+q1*l*tangents[lo][i]+q2*points[hi][i]+q3*l*tangents[hi][i]);
 }
 return {at,total};
}

const STEPS=240;
function filtered(values,spread){
 const weights=Array.from({length:spread*2+1},(_,i)=>(1+Math.cos(Math.PI*(i-spread)/(spread+1)))*.5);
 const total=weights.reduce((a,b)=>a+b,0),last=values.length-1;
 return values.map((_,j)=>weights.reduce((y,w,i)=>y+w*values[clamp(j+i-spread,0,last)],0)/total);
}
function interpolate(values,t){
 const i=Math.min(values.length-2,Math.floor(t)),p=t-i;
 const a=values[i],b=values[i+1],before=values[i-1]??a,after=values[i+2]??b;
 return (2*p**3-3*p*p+1)*a+(p**3-2*p*p+p)*(b-before)*.5+
   (-2*p**3+3*p*p)*b+(p**3-p*p)*(after-a)*.5;
}
function foregroundFloor(eye,look,ground){
 const [x,,z]=eye,dx=look[0]-x,dz=look[2]-z;
 let y=Math.max(ground(x,z),ground(x-1,z),ground(x+1,z),ground(x,z-1),ground(x,z+1))+2.7;
 const end=Math.min(.73,23/Math.max(1,Math.hypot(dx,dz)));
 for(let j=1;j<=10;j++){
   const t=end*j/10;
   y=Math.max(y,(ground(x+dx*t,z+dz*t)+.85-look[1]*t)/(1-t));
 }
 return y;
}
function compileFlight(at,ground,obstacles){
 const raw=Array.from({length:STEPS+1},(_,i)=>at(i/STEPS));
 const eyeBase=filtered(raw.map(p=>p.eye[1]),10),lookY=filtered(raw.map(p=>p.look[1]),12);
 const safe=raw.map(({eye,look},i)=>{
   const target=[look[0],lookY[i],look[2]];
   return Math.max(foregroundFloor(eye,target,ground),clearFlyoverEye([eye[0],eyeBase[i],eye[2]],target,obstacles)[1]);
 });
 // Build the climb before reaching any obstacle. Precomputed clearance is
 // independent of frame time, so later frames cannot abruptly push the lens
 // upward, or drop it the moment a canopy exits the camera's foreground.
 const delta=safe.map((y,i)=>Math.max(0,y-eyeBase[i]));
 const sigma=15;
 const envelope=delta.map((_,i)=>{
   let lift=0;
   for(let j=Math.max(0,i-45);j<=Math.min(STEPS,i+45);j++){
     const d=(j-i)/sigma;lift=Math.max(lift,delta[j]*Math.exp(-.5*d*d));
   }
   return lift;
 });
 const soft=filtered(envelope,8),y=eyeBase.map((base,i)=>base+soft[i]);
 const margin=Math.max(0,...y.map((v,i)=>safe[i]-v))+.22;
 const axes=(side)=>[0,2].map(n=>raw.map(p=>p[side][n]));
 const [ex,ez]=axes('eye'),[lx,lz]=axes('look');
 return progress=>{
   const t=clamp(progress,0,1)*STEPS;
   return {eye:[interpolate(ex,t),interpolate(y,t)+margin,interpolate(ez,t)],
     look:[interpolate(lx,t),interpolate(lookY,t),interpolate(lz,t)]};
 };
}

export function makeSurveyFlyover(points,ground,seaLevel=null,landmark=null,obstacles=[]){
 const route=[],lengths=[];
 for(const point of points){
   if(route.length&&distance(route.at(-1),point)<.10)continue;
   lengths.push(route.length?lengths.at(-1)+distance(route.at(-1),point):0);
   route.push(point.slice());
 }
 if(route.length<2)throw new RangeError('A flyover needs distinct tee and green points.');
 const {at:along,total:pathLength}=roundedRoute(route);
 const first=route[0],last=route.at(-1),total=lengths.at(-1);
 const grade=(x,z)=>Math.max(ground(x,z),seaLevel??-Infinity);
 const pose=compileFlight(u=>{
   // Mild acceleration at departure and deceleration near the green.
   const t=.77*u+.23*smooth(u),preview=Math.sin(Math.PI*t);
   const d=-21+(pathLength+11)*t;
   const p=along(d),behind=along(d-12),ahead=along(d+12);
   const [dx,dz]=direction(behind,ahead,direction(first,last));
   const reveal=landmark?fade(.38,.72,t)*(1-fade(.83,1,t)):0;
   const lateral=(10+9*Math.sin(Math.PI*1.46*t))*preview**2+3.2*reveal;
   const x=p[0]+dz*lateral,z=p[1]-dx*lateral;
   // Maintain a forward target even at the finish. Capping the aim at the
   // cup while the eye overtakes it can reverse yaw around the last frames.
   const target=along(d+34+13*preview-19*fade(.73,1,t));
   const [fx,fz]=landmark?mix(target,landmark,.30*reveal):target;
   return {eye:[x,grade(x,z)+8.4+22*preview+9*reveal,z],
     look:[fx,grade(fx,fz)+1.2+5*reveal,fz]};
 },grade,obstacles);
 return Object.assign(pose,{total,first,last});
}

export function makeOldCourseFlyover(tee,pin,ground,fairway=null,obstacles=[]){
 const length=distance(tee,pin);
 if(!fairway||Math.abs(pin[1]-tee[1])<35)return makeSurveyFlyover([tee,pin],ground,null,null,obstacles);
 const n=Math.max(4,Math.ceil(length/32));
 const route=Array.from({length:n+1},(_,i)=>{
   const t=i/n,[x,z]=mix(tee,pin,t);
   // Preserve the actual tee and pin even where the wide fairway has an
   // intentionally offset centreline.
   const interior=fade(0,.15,t)*(1-fade(.85,1,t));
   const mid=fairway(z);
   return [Number.isFinite(mid)?x+(mid-x)*interior*.94:x,z];
 });
 return makeSurveyFlyover(route,ground,null,null,obstacles);
}

// Building and wall outlines are baked from the same world triangles the
// viewer sees. Small trim, pebbles and turf are not flight obstructions.
export function flightStructureVolumes(mesh,ground,solid){
 const cells=new Map(),cell=6;
 for(let i=0;i<mesh.length;i+=21){
   if(!solid.has(mesh[i+6]))continue;
   const x=[mesh[i],mesh[i+7],mesh[i+14]], z=[mesh[i+2],mesh[i+9],mesh[i+16]];
   const top=Math.max(mesh[i+1],mesh[i+8],mesh[i+15]);
   const a=Math.floor(Math.min(...x)/cell),b=Math.floor(Math.max(...x)/cell);
   const c=Math.floor(Math.min(...z)/cell),d=Math.floor(Math.max(...z)/cell);
   for(let j=c;j<=d;j++)for(let k=a;k<=b;k++){
     const key=k+':'+j,old=cells.get(key);
     if(!old||old.top<top)cells.set(key,{x:(k+.5)*cell,z:(j+.5)*cell,top,radius:cell*.73});
   }
 }
 return [...cells.values()].filter(q=>q.top>=ground(q.x,q.z)+1.8);
}

// Derive a clearance envelope from each tree's actual rendered mesh, including
// procedural woodland. These are camera-only volumes, not ball collisions.
export function flightTreeEnvelope(mesh,start,x,z){
 let radius2=0,top=-Infinity;
 for(let i=start;i<mesh.length;i+=7){
  const dx=mesh[i]-x,dz=mesh[i+2]-z;
  radius2=Math.max(radius2,dx*dx+dz*dz);
  top=Math.max(top,mesh[i+1]);
 }
 return {x,z,top,radius:Math.sqrt(radius2),firstVertex:start/7,endVertex:mesh.length/7};
}

export function clearFlyoverEye(eye,look,trees=[]){
 const dx=look[0]-eye[0],dz=look[2]-eye[2],d2=dx*dx+dz*dz;
 const near=d2>0?Math.min(.45,15/Math.sqrt(d2)):0;
 let y=eye[1];
 for(const {x,z,top,radius} of trees){
  const rx=x-eye[0],rz=z-eye[2];
  if(Math.abs(rx)>radius+27||Math.abs(rz)>radius+27)continue;
  const t=d2>0?clamp((rx*dx+rz*dz)/d2,0,near):0;
  const edge=Math.hypot(rx-dx*t,rz-dz*t)-radius;
  const weight=smooth(clamp((12-edge)/10,0,1));
  if(!weight)continue;
  const above=(top+2.2-look[1]*t)/(1-t);
  y=Math.max(y,eye[1]+(above-eye[1])*weight);
 }
 return y===eye[1]?eye:[eye[0],y,eye[2]];
}
