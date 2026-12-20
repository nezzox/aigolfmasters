let kit, loading;
export function loadAshfallAssets(){
 return loading??=import('./ashfall-meshes.mjs')
  .then(m=>{kit=m;}).catch(e=>{loading=null;throw e;});
}

// Asset and collision dimensions share one authored envelope in the
// course data. Set the asset to the visible terrain rather than a nearby
// sampled point, and allow only the model's lowest foundation to skirt
// sub-centimetre mesh/terrain-tessellation seams.
export function buildAshfallArt({hole,ground,tri},assets=kit){
 const {ashfallMeshes:meshes,ashfallPalette:palette,ashfallBounds:bounds,ashfallLods:lods}=assets;
 const grounded=[],shell=[];
 function append(dst,key,spec,road=false,detail=true){
  const [x0,y0,z0,x1,y1,z1]=bounds[key];
  const [positions,groups]=(!detail&&lods?.[key])||meshes[key];
  const {x,z,w,d}=spec;
  const cx=(x0+x1)/2,cz=(z0+z1)/2,angle=spec.yaw??0,c=Math.cos(angle),s=Math.sin(angle);
  const sx=w/(x1-x0),sz=d/(z1-z0),sy=road?1:(spec.height??y1-y0)/(y1-y0);
  const y=ground(x,z),points=[];
  for(let i=0;i<positions.length;i+=3){
   const u=(positions[i]*.001-cx)*sx,v=(positions[i+2]*.001-cz)*sz;
   const X=x+u*c-v*s,Z=z+u*s+v*c,h=(positions[i+1]*.001-y0)*sy;
   const Y=road?ground(X,Z)+.029+h:
    y+h+(h<.35?Math.min(0,ground(X,Z)-y-.018)*(1-h/.35):0);
   points.push([X,Y,Z]);
  }
  for(const [m,idx] of groups){
   const [r,g,b,mat]=palette[m],color=[r,g,b];
   for(let j=0;j<idx.length;j+=3)tri(dst,color,mat,points[idx[j]],points[idx[j+1]],points[idx[j+2]]);
  }
 }
 for(const b of hole.cityBlocks)append(shell,b.variant,b,false,b.role!=='skyline');
 for(const p of hole.cityProps){
  const near=hole.route.some(([x,z])=>(p.x-x)**2+(p.z-z)**2<43**2);
  append(grounded,p.kind,p,false,near);
 }
 for(const r of hole.cityRoads){
  const axis=r.axis==='x',length=axis?r.w:r.d,count=Math.ceil(length/8),step=length/count;
  for(let j=0;j<count;j++){
   const shift=step*(j+.5-count/2);
   append(grounded,'road',{x:r.x+(axis?shift:0),z:r.z+(axis?0:shift),
    w:axis?r.d:r.w,d:step,yaw:axis?Math.PI/2:0},true);
  }
 }
 return {grounded,shell,boards:[]};
}
