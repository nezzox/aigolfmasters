// Axis-aligned collision comes from the same metres/roof elevation used
// to place the Blender facade kits. Radius expands the swept contact box.
export function cityBlockSweep(blocks,radius=0){
 const boxes=blocks.map(({id,x,y,z,w,d,height})=>({id,
  lo:[x-w/2-radius,y-radius,z-d/2-radius],
  hi:[x+w/2+radius,y+height+radius,z+d/2+radius]}));
 // Index short physics steps by depth. Keep insertion order so equal-time
 // contacts still resolve against the same facade. Long sweeps fall back.
 const depth=16,bands=new Map();
 for(const box of boxes){
  for(let row=Math.floor(box.lo[2]/depth);row<=Math.floor(box.hi[2]/depth);row++){
   if(!bands.has(row))bands.set(row,[]);
   bands.get(row).push(box);
  }
 }
 return (a,b,limit=1)=>{
  const minX=Math.min(a[0],b[0]),maxX=Math.max(a[0],b[0]),minY=Math.min(a[1],b[1]),maxY=Math.max(a[1],b[1]),minZ=Math.min(a[2],b[2]),maxZ=Math.max(a[2],b[2]);
  const first=Math.floor(minZ/depth),last=Math.floor(maxZ/depth);
  const candidates=first===last?bands.get(first):boxes;
  if(!candidates?.length)return null;
  let best=null,edge=Math.min(limit,1),motion;
  for(const {id,lo,hi} of candidates){
   if(minX>hi[0]||maxX<lo[0]||minY>hi[1]||maxY<lo[1]||minZ>hi[2]||maxZ<lo[2])continue;
   motion??=b.map((v,i)=>v-a[i]);
   let enter=0,exit=edge,axis=-1,sign=0;
   for(let i=0;i<3;i++){
    const v=motion[i];
    if(Math.abs(v)<1e-12){if(a[i]<lo[i]||a[i]>hi[i]){exit=-1;break;}continue;}
    const positive=v>0,near=((positive?lo:hi)[i]-a[i])/v,far=((positive?hi:lo)[i]-a[i])/v;
    if(near>=enter){enter=near;axis=i;sign=positive?-1:1;}
    exit=Math.min(exit,far);
    if(exit<enter)break;
   }
   if(axis<0||exit<enter||enter>edge)continue;
   const normal=[0,0,0];normal[axis]=sign;
   best={id,t:enter,normal,kind:'building'};edge=enter;
  }
  return best;
 };
}
export function cityWallRebound(velocity,normal){
 const toward=velocity.reduce((sum,v,i)=>sum+v*normal[i],0);
 if(toward>=0)return velocity;
 return velocity.map((v,i)=>(v-toward*normal[i])*.58-toward*normal[i]*.28);
}

// A narrow-phase test for rounded and bevelled Blender collision cores.
// Each edge is a plane through one side of the convex profile; expand the
// planes by the ball radius, rather than filling the empty bevel corners.
export function convexPrismSweep(ring,y,height,radius=0){
 const planes=ring.map(([x,z],i)=>{
  const [a,b]=ring[(i+1)%ring.length],d=Math.hypot(a-x,b-z)||1;
  const n=[(b-z)/d,0,(x-a)/d];return {n,max:x*n[0]+z*n[2]+radius};
 });
 planes.push({n:[0,1,0],max:y+height+radius},{n:[0,-1,0],max:-y+radius});
 return (a,b,limit=1)=>{
  let entry=0,exit=Math.min(1,limit),normal=null;
  for(const {n,max} of planes){
   const f=n[0]*a[0]+n[1]*a[1]+n[2]*a[2]-max;
   const move=n[0]*(b[0]-a[0])+n[1]*(b[1]-a[1])+n[2]*(b[2]-a[2]);
   if(Math.abs(move)<1e-12){if(f>0)return null;continue;}
   const t=-f/move;
   if(move<0){if(t>=entry){entry=t;normal=n;}}
   else exit=Math.min(exit,t);
   if(entry>exit)return null;
  }
  return normal?{t:entry,normal}:null;
 };
}
