const clamp=(t,max=1)=>Math.max(0,Math.min(max,t));
const mix=(a,b,t)=>a+(b-a)*t;

/** A few extra terrain samples on either side of mapped banks, not a
 * whole-course increase in mesh density. Polygon holes supply inner banks. */
export function shorelineSegments(ponds,stream){
 const lines=[];
 for(const p of ponds)for(const ring of [p.outline,...p.holes])
  for(let i=0;i<ring.length;i++)lines.push([ring[i],ring[(i+1)%ring.length],1.70]);
 for(const {segments} of stream?.chains??[])for(const {a,b} of segments)lines.push([a,b]);
 return lines;
}
export function localShorePatches(xs,zs,points,segments,terrain,steps=5){
 const across=xs.length-1,along=zs.length-1,detail=new Set(),patches=new Map();
 if(!segments.length)return patches;
 function cell(axis,value){
  let lo=0,hi=axis.length-1;
  while(hi-lo>1){const mid=(lo+hi)>>1;if(value<axis[mid])hi=mid;else lo=mid;}
  return lo;
 }
 // Index short pieces instead of the bounding square of a long diagonal.
 for(const [a,b,p=3.0] of segments){
  const count=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/2.3));
  for(let j=0;j<count;j++){
   const x=mix(a[0],b[0],(j+.5)/count),z=mix(a[1],b[1],(j+.5)/count);
   for(let v=cell(zs,z-p),last=cell(zs,z+p);v<=last;v++)
   for(let u=cell(xs,x-p),end=cell(xs,x+p);u<=end;u++){
    // The distant 13 m apron is outside the detailed playable terrain.
    // Avoid allocating dense geometry along a remote lake's whole perimeter.
    if(xs[u+1]-xs[u]<=3&&zs[v+1]-zs[v]<=3)detail.add(v*across+u);
   }
  }
 }
 const blend=(a,b,t)=>({
  x:mix(a.x,b.x,t),z:mix(a.z,b.z,t),geo:mix(a.geo,b.geo,t),raw:mix(a.raw??a.geo,b.raw??b.geo,t),
  clr:a.clr.map((v,k)=>mix(v,b.clr[k],t)),normal:a.normal.map((v,k)=>mix(v,b.normal[k],t)),
  irregular:mix(a.irregular,b.irregular,t)
 });
 for(const key of detail){
  const i=key%across,j=Math.floor(key/across);
  const a=points[j][i],b=points[j+1][i],c=points[j+1][i+1],d=points[j][i+1];
  const grid=Array.from({length:steps+1},(_,v)=>Array.from({length:steps+1},(_,u)=>{
   const top=v===0,bottom=v===steps,left=u===0,right=u===steps;
   if((top||bottom)&&(left||right))return top?(left?a:d):(left?b:c);
   const x=u/steps,z=v/steps;
   const p=blend(blend(a,b,z),blend(d,c,z),x);
   // Where a detailed tile borders a coarse tile, every added vertex
   // sits exactly on its original edge. No T-junction at either bank.
   const coarse=top&&(j===0||!detail.has(key-across))||bottom&&(j===along-1||!detail.has(key+across))||
    left&&(i===0||!detail.has(key-1))||right&&(i===across-1||!detail.has(key+1));
   if(!coarse)p.geo=terrain(p.x,p.z,p.raw);
   return p;
  }));
  // Prefer one shared gradient at tile edges; measure new detail from
  // adjacent fine vertices so the terrain sampler runs only once.
  for(let v=1;v<steps;v++)for(let u=1;u<steps;u++){
   const L=grid[v][u-1],R=grid[v][u+1],A=grid[v-1][u],B=grid[v+1][u];
   const dx=(L.geo-R.geo)/(R.x-L.x),dz=(A.geo-B.geo)/(B.z-A.z);
   const length=Math.hypot(dx,1,dz);
   grid[v][u].normal=[dx/length,1/length,dz/length];
  }
  patches.set(key,grid);
 }
 return patches;
}

export function interpolatedGround(grid,u,v){
 const n=grid.length-1,uu=clamp(u)*n,vv=clamp(v)*n;
 const x=Math.min(n-1,Math.floor(uu)),z=Math.min(n-1,Math.floor(vv));
 const a=grid[z][x].geo,b=grid[z+1][x].geo,c=grid[z+1][x+1].geo,d=grid[z][x+1].geo;
 const i=uu-x,j=vv-z;
 return a*(1-Math.max(i,j))+c*Math.min(i,j)+(j>i?b*(j-i):d*(i-j));
}

/** One shared cross-section at each connected survey centerline point. */
export function joinedStreamQuads(segments,halfWidth){
 const connected=(a,b)=>a&&b&&Math.hypot(a.b[0]-b.a[0],a.b[1]-b.a[1])<.001;
 const section=(p,y,side,other)=>{
  let [x,z]=side,m=halfWidth;
  if(other){
   const u=x+other[0],v=z+other[1],d=Math.hypot(u,v);
   if(d>.15){
    x=u/d;z=v/d;
    m*=Math.min(1.20,1/Math.max(.5,x*side[0]+z*side[1]));
   }
  }
  return [[p[0]+m*x,y,p[1]+m*z],[p[0]-m*x,y,p[1]-m*z]];
 };
 const quads=[];
 let last;
 for(let i=0;i<segments.length;i++){
  const s=segments[i],next=segments[i+1];
  const start=connected(segments[i-1],s)?last:section(s.a,s.y0,s.side);
  const same=connected(s,next);
  last=section(s.b,same?Math.min(s.y1,next.y0):s.y1,s.side,same?next.side:null);
  quads.push([start[0],start[1],last[1],last[0]]);
 }
 return quads;
}
