let buildings,street,ready;
export function loadCityAssets(){
 return ready??=(Promise.all([import('./city-buildings-meshes.mjs'),import('./city-street-meshes.mjs')])
  .then(([architecture,details])=>{buildings=architecture;street=details;})
  .catch(error=>{ready=null;throw error;}));
}

export const CITY_MATERIAL_GLOW=45;
const kinds={lamp:'streetlamp',car:'sedan',van:'delivery',bench:'bench',planter:'planter',kiosk:'kiosk',bollard:'bollard',signal:'signal'};
const blockKeys=['brickMercantile','ivoryExchange','slateTower','glassNeedle','jadeCrown','amberCorner'];
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const footprint=(spec,u,v)=>[spec.x+u*Math.cos(spec.yaw)-v*Math.sin(spec.yaw),spec.z+u*Math.sin(spec.yaw)+v*Math.cos(spec.yaw)];
const stepSamples=[[-1,-1],[0,-1],[1,-1],[-1,0],[0,0],[1,0],[-1,1],[0,1],[1,1]];
const groundAt=(ground,positions)=>Math.min(...positions.map(([x,z])=>ground(x,z)));
const safeLie=lie=>lie==='out'||lie==='gravel';
function append(tri,dst,asset,palette,offset,{sx=1,sy=1,sz=1,yaw=0,grade=null,bury=null}={}){
 if(!asset)return;
 const [pos,groups]=asset,pts=[],c=Math.cos(yaw),s=Math.sin(yaw);
 const [x,y,z]=offset;
 for(let i=0;i<pos.length;i+=3){
  const u=pos[i]*sx*.001,v=pos[i+2]*sz*.001,h=pos[i+1]*sy*.001;
  const X=x+u*c-v*s,Z=z+u*s+v*c;
  // Foundations follow the visible terrain only along their bottom rows.
  // Never warp foundations above doors or carry this adjustment up facades.
  const floor=grade?grade(X,Z)+y:y;
  const sink=bury?(Math.min(0,bury.sample(X,Z)-y)-.018)*(1-clamp(h/bury.depth,0,1)):0;
  pts.push([X,floor+sink+h,Z]);
 }
 for(const [m,idx] of groups){
  const [r,g,b,mat]=palette[m],color=[r,g,b];
  for(let j=0;j<idx.length;j+=3)tri(dst,color,mat,pts[idx[j]],pts[idx[j+1]],pts[idx[j+2]]);
 }
}
export function cityDressing(hole,ground){
 const {cityStreetMeshes,cityStreetBounds}=street;
 const blocks=hole.cityBlocks??[],placements=[];
 for(const p of hole.cityProps??[]){
  let key=kinds[p.kind]??p.kind;
  if(p.kind==='car'&&Number(p.variant)%3===1&&cityStreetMeshes.taxi)key='taxi';
  if(!cityStreetBounds[key])continue;
  const [x0,,z0,x1,,z1]=cityStreetBounds[key],yaw=p.yaw??0,spec={...p,key,yaw};
  const patch=stepSamples.map(([u,v])=>footprint(spec,(x0+x1+(x1-x0)*u)/2,(z0+z1+(z1-z0)*v)/2));
  // Check the whole visible asset, including lamp arms and park benches,
  // not just the origin. Corner overlap is checked against building bounds.
  if(patch.some(([x,z])=>!safeLie(hole.mappedAt(x,z))||blocks.some(b=>Math.abs(x-b.x)<b.w/2+.18&&Math.abs(z-b.z)<b.d/2+.18)))continue;
  const y=groundAt(ground,patch);
  if(!Number.isFinite(y))continue;
  placements.push({...spec,y,patch});
 }
 return placements;
}
function cityStreets({hole,ground,tri,dst}){
 const {cityStreetMeshes,cityStreetPalette}=street;
 for(const road of hole.cityRoads??[]){
  const long=road.axis==='x'?road.w:road.d,wide=road.axis==='x'?road.d:road.w;
  const parts=Math.max(1,Math.ceil(long/8)),step=long/parts;
  const plaza=road.kind==='plaza',roadKey=plaza?'plaza':'road';
  for(let i=0;i<parts;i++){
   const dis=(i+.5)*step-long/2;
   const x=road.x+(road.axis==='x'?dis:0),z=road.z+(road.axis==='x'?0:dis);
   const w=road.axis==='x'?step:wide,d=road.axis==='x'?wide:step;
   // Authoring polygons are checked again against the actual in-game lie.
   if(!stepSamples.every(([u,v])=>safeLie(hole.mappedAt(x+u*w*.501,z+v*d*.501))))continue;
   const layer=plaza?.045:road.axis==='x'?.025:.019;
   append(tri,dst,cityStreetMeshes[roadKey],cityStreetPalette,[x,layer,z],{sx:w,sz:d,grade:ground});
   const junction=hole.cityRoads.some(r=>r!==road&&r.axis!==road.axis&&Math.abs(x-r.x)<r.w/2+w/2&&Math.abs(z-r.z)<r.d/2+d/2);
   if(!plaza&&road.kind!=='sidewalk'&&!junction){
    const a=road.axis==='x',yaw=a?Math.PI/2:0;
    append(tri,dst,cityStreetMeshes.roadline,cityStreetPalette,[x,.042,z],{sx:.12,sz:step*.41,yaw,grade:ground});
    if(i>0&&i===parts-2&&wide>=6)append(tri,dst,cityStreetMeshes.crosswalk,cityStreetPalette,[x,.044,z],{sx:wide*.75,sz:Math.min(2.6,step*.42),yaw,grade:ground});
   }
  }
 }
}
export function buildCityArt({hole,ground,tri}){
 const {cityBuildingPalette,cityBuildingMeshes,cityBuildingLods,cityBuildingBounds}=buildings;
 const {cityStreetMeshes,cityStreetLods,cityStreetPalette,cityStreetLights}=street;
 const shell=[],grounded=[],lights=[];
 cityStreets({hole,ground,tri,dst:grounded});
 for(const [i,b] of (hole.cityBlocks??[]).entries()){
  const key=cityBuildingMeshes[b.variant]?b.variant:
   b.role==='frontage'&&i%7===4?'amberCorner':blockKeys[Math.abs(Number.isInteger(b.variant)?b.variant:i)%blockKeys.length];
  const [w,d,h]=cityBuildingBounds[key];
  append(tri,shell,b.role==='skyline'&&cityBuildingLods?cityBuildingLods[key]:cityBuildingMeshes[key],cityBuildingPalette,[b.x,b.y,b.z],{
   sx:b.w/w,sz:b.d/d,sy:b.height/h,yaw:(i%3===0?Math.PI:0),
   bury:{depth:.5,sample:ground}
  });
 }
 for(const {key,x,y,z,yaw} of cityDressing(hole,ground)){
  const far=hole.route.every(([a,b])=>(a-x)**2+(b-z)**2>37**2);
  append(tri,grounded,far&&cityStreetLods?.[key]||cityStreetMeshes[key],cityStreetPalette,[x,y,z],{yaw});
  if(key!=='streetlamp')continue;
  for(const [u,v,w] of cityStreetLights[key]??[]){
   const [X,Z]=footprint({x,z,yaw},u,w);
   lights.push([X,y+v,Z,1]);
  }
 }
 return {shell,grounded,lights,boards:[]};
}
// Keep the light loop bounded on mobile; prioritise the lamps around the
// ball and camera. Background windows are self-lit Blender materials.
export function cityLightsFor(lights,eye,target,maximum=16){
 const distance=(l,p)=>(l[0]-p[0])**2+(l[2]-p[2])**2;
 const list=lights.map((l,i)=>({l,i,key:Math.min(distance(l,eye),distance(l,target))}))
  .sort((a,b)=>a.key-b.key||a.i-b.i).slice(0,maximum).map(x=>x.l);
 return new Float32Array(list.flat());
}
