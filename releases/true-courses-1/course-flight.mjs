const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi));
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const smooth=t=>t*t*(3-2*t);

// Arc-length sampling follows real doglegs at a steady speed instead of
// flying straight from the tee to the flag or orienting to local grid axes.
export function makeSurveyFlyover(points,ground,seaLevel=null,landmark=null){
 const route=[], lengths=[];
 for(const point of points){
  if(route.length&&distance(route.at(-1),point)<.10)continue;
  const length=route.length?lengths.at(-1)+distance(route.at(-1),point):0;
  route.push(point.slice());lengths.push(length);
 }
 if(route.length<2)throw new RangeError('A flyover needs distinct tee and green points.');
 const total=lengths.at(-1);
 const first=route[0],last=route.at(-1);
 function along(d){
  let i=lengths.findIndex(length=>length>d)-1;
  if(d<0)i=0;
  if(d>=total)i=route.length-2;
  const fraction=(d-lengths[i])/(lengths[i+1]-lengths[i]);
  return mix(route[i],route[i+1],fraction);
 }
 function pose(progress){
  const u=clamp(progress,0,1),t=u*.75+smooth(u)*.25;
  const d=-19+(total+33)*t;
  // Average a short range along the route for a stable yaw at map vertices.
  const behind=along(d-13),ahead=along(d+13);
  const chord=distance(behind,ahead)||1;
  const [dx,dz]=ahead.map((v,i)=>(v-behind[i])/chord);
  const p=along(d),preview=Math.sin(Math.PI*t);
  const lateral=9*preview+20*Math.sin(Math.PI*1.65*t)*preview;
  // Ease toward a wider establishing shot over a documented off-axis
  // landmark, allowing the flag and tower to share the same composition.
  const reveal=landmark?smooth(clamp((t-.43)/.28,0,1))*(1-smooth(clamp((t-.84)/.16,0,1))):0;
  const [x,z]=[p[0]+dz*lateral-dx*43*reveal,p[1]-dx*lateral-dz*43*reveal];
  const advance=clamp(d+36+16*preview,10,total+6);
  const aheadPoint=along(advance);
  const [fx,fz]=landmark?mix(aheadPoint,landmark,.43*reveal):aheadPoint;
  const y=Math.max(ground(x,z),seaLevel??-Infinity)+7+23*preview+15*reveal;
  const elevation=Math.max(ground(...aheadPoint),seaLevel??-Infinity)+.8+9*reveal;
  return {eye:[x,y,z],look:[fx,elevation,fz]};
 }
 return Object.assign(pose,{total,first,last});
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
 return {x,z,top,radius:Math.sqrt(radius2)};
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
