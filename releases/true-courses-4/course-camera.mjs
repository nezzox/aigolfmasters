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
