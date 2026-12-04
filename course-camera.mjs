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
export function planningCamera([x,z],ballY,ground,mobile=false){
 const back=mobile?6.6:5.7,y=Math.max(ballY+2.15,ground(x,z-back)+1.55);
 const focus=mobile?12.4:10.4;
 return {eye:[x,y,z-back],look:[x,ballY+.35,z+focus]};
}

const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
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
