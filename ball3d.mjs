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
export function visibleBallRadius(distance,phase){
 return phase==='flight'?Math.min(.075,Math.max(.049,distance*.0073)):.048;
}
