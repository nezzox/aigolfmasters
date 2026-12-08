import {MOTION_BALL_RADIUS,PHYSICAL_BALL_RADIUS} from './golf.mjs';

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

// Retained for older renderer modules loaded during a Pages update. The
// camera alone affects apparent size; the ball uses its real world radius.
export function visibleBallRadius(){return PHYSICAL_BALL_RADIUS;}

const onSurface=frame=>['roll','contact','rest','cup'].includes(frame.phase);
// Feet and the ball on the turf sit on the rendered triangles. During
// flight, keep the vertical coordinate from the physics track instead of
// adding the shifting terrain-mesh discrepancy under the ball. Only
// blend the two near known contact times, not when crossing a cliff lip.
export function ballGroundWeight(frames,index){
 const end=frames.length-1,at=Math.max(0,Math.min(end,index));
 const i=Math.floor(at),j=Math.min(end,i+1);
 if(onSurface(frames[i])&&onSurface(frames[j]))return 1;
 const ti=frames[i].time??i,tj=frames[j].time??j,now=ti+(tj-ti)*(at-i);
 const blendSpan=5;
 let nearest=blendSpan;
 for(let k=i;k>=0;k--){
   const distance=now-(frames[k].time??k);
   if(distance>=nearest)break;
   if(k===0||onSurface(frames[k])){nearest=distance;break;}
 }
 for(let k=j;k<=end;k++){
   const distance=(frames[k].time??k)-now;
   if(distance>=nearest)break;
   if(onSurface(frames[k])){nearest=distance;break;}
 }
 const alpha=1-nearest/blendSpan;
 return alpha*alpha*(3-2*alpha);
}
export function displayedBallHeight(ball,physicsGround,renderedGround,groundWeight=1){
 const height=ball.y-MOTION_BALL_RADIUS+PHYSICAL_BALL_RADIUS;
 return groundWeight===0?height:height+(renderedGround(ball.x,ball.z)-physicsGround(ball.x,ball.z))*groundWeight;
}

const peerTints=[[.80,.71,1],[.98,.70,.42],[.42,.84,.99],[1,.59,.65],[.97,.94,.46],[.55,.91,.77]];
export const peerBallTint=number=>peerTints[((number-1)%peerTints.length+peerTints.length)%peerTints.length]??peerTints[0];
export const peerBallInk=number=>'rgb('+peerBallTint(number).map(v=>Math.round(v*255)).join(' ')+')';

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
  // Rotate by the travelled distance during a putt or slowing roll. At
  // faster speeds keep it below half a turn per sample to avoid apparent
  // backward rotation from temporal aliasing of the dimple pattern.
  const rise=(frame.y??0)-(prev.y??0);
  const theta=roll?Math.min(2.7,Math.hypot(step,rise)/radius):-(.27+spin*.0015)*Math.min(1,step/.04);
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
