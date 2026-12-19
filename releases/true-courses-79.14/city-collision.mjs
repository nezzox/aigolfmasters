// Axis-aligned collision comes from the same metres/roof elevation used
// to place the Blender facade kits. Radius expands the swept contact box.
export function cityBlockSweep(blocks,radius=0){
 const boxes=blocks.map(({id,x,y,z,w,d,height})=>({id,
  lo:[x-w/2-radius,y-radius,z-d/2-radius],
  hi:[x+w/2+radius,y+height+radius,z+d/2+radius]}));
 return (a,b,limit=1)=>{
  const motion=b.map((v,i)=>v-a[i]);
  let best=null,edge=Math.min(limit,1);
  for(const {id,lo,hi} of boxes){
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
