import {PHYSICAL_BALL_RADIUS} from './golf.mjs';

// Outward triangle list for a smooth spherical silhouette even in a close shot.
export function ballSphere(segments=40,rings=20){
 const circle=Array.from({length:segments},(_,j)=>{
  const angle=j*2*Math.PI/segments;
  return [Math.cos(angle),Math.sin(angle)];
 });
 const bands=Array.from({length:rings-1},(_,i)=>{
  const theta=(i+1)*Math.PI/rings, y=Math.cos(theta),r=Math.sin(theta);
  return circle.map(([x,z])=>[x*r,y,z*r]);
 });
 const top=[0,1,0],bottom=[0,-1,0],vertices=[];
 for(let j=0;j<segments;j++){
  const k=(j+1)%segments;
  vertices.push(top,bands[0][k],bands[0][j]);
  for(let i=0;i<bands.length-1;i++){
   const a=bands[i][j],b=bands[i][k],c=bands[i+1][j],d=bands[i+1][k];
   vertices.push(a,b,c,b,d,c);
  }
  vertices.push(bottom,bands.at(-1)[j],bands.at(-1)[k]);
 }
 return vertices;
}

// Keep the small ball readable in the follow camera, without changing simulation.
export function visibleBallRadius(distance,phase,distanceToCup=Infinity){
 const readable=phase==='flight'?Math.min(.075,Math.max(.049,distance*.0073)):.048;
 const t=Math.max(0,Math.min(1,(distanceToCup-.65)/2.0)),mix=t*t*(3-2*t);
 // At the lip, the picture must show exactly the same ball/cup proportions
 // as capture physics. Only distant shots get the readability boost.
 return PHYSICAL_BALL_RADIUS+(readable-PHYSICAL_BALL_RADIUS)*mix;
}

export const STILL_BALL=Object.freeze([0,0,0,1]);
const normalize=q=>{const n=Math.hypot(...q)||1;return q.map(v=>v/n);};

// Store paint-space orientation on the trajectory. The renderer can sample
// at any refresh rate without showing reverse roll when frames are dropped.
export function ballRotationTrack(frames,spin=0,radius=.055){
 const track=[STILL_BALL];
 for(let i=1;i<frames.length;i++){
  const prev=frames[i-1],frame=frames[i],q=track[i-1];
  const dx=frame.x-prev.x,dz=frame.z-prev.z,step=Math.hypot(dx,dz);
  if(step<.00001||frame.phase==='cup'||frame.phase==='rest'){track.push(q);continue;}
  const roll=frame.phase==='roll'||prev.phase==='roll'&&frame.phase!=='air'&&frame.phase!=='bounce';
  // Limit visible spin of the dimple pattern to avoid temporal aliasing.
  const theta=roll?Math.min(1.05,step/radius):-(.27+spin*.0015)*Math.min(1,step/.04);
  const x=dz/step*Math.sin(theta*.5),z=-dx/step*Math.sin(theta*.5),w=Math.cos(theta*.5);
  const [a,b,c,d]=q;
  track.push(normalize([w*a+x*d-z*b,w*b+z*a-x*c,w*c+x*b+z*d,w*d-x*a-z*c]));
 }
 return track;
}

export function interpolatedBallRotation(track,i,t){
 const a=track[i]??STILL_BALL,b=track[i+1]??a;
 const sign=a.reduce((sum,v,j)=>sum+v*b[j],0)<0?-1:1;
 return normalize(a.map((v,j)=>v+(sign*b[j]-v)*t));
}
