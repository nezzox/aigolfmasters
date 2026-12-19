import {desertMeshes,desertPalette} from './desert-canyon-meshes.mjs';

export const DESERT_ART_KINDS=Object.freeze({
 'desert-saguaro':'saguaro','desert-barrel':'barrel','desert-yucca':'yucca',
 'desert-spire':'spire','desert-mesa':'mesa','desert-arch':'arch','desert-slab':'slab',
});
const tallRock=new Set(['spire','mesa','arch','slab']);
const clamp=(x,low,high)=>Math.min(high,Math.max(low,x));
const limit=(value,low,high,fallback)=>Number.isFinite(value)?clamp(value,low,high):fallback;
function distanceToPlay(x,z,route){
 let distance=Infinity;
 for(let i=1;i<route.length;i++){
  const [a,b]=route[i-1],[c,d]=route[i],u=c-a,v=d-b,l=u*u+v*v;
  const t=l>0?clamp(((x-a)*u+(z-b)*v)/l,0,1):0;
  distance=Math.min(distance,Math.hypot(x-a-t*u,z-b-t*v));
 }
 return distance;
}

/** Scenery only. Ground the lower 1–3 m of large geology to the visible
 * terrain so ledges and landmarks are not floating over steep slopes.
 * Coordinates and lie/collision tests remain the course author's input.
 */
export function appendDesertArt({tri,ground,grounded,points,route=[]}){
 for(const [index,marker] of points.entries()){
  const family=DESERT_ART_KINDS[marker.kind];
  if(!family||!marker.location?.every(Number.isFinite))continue;
  const [x,z]=marker.location,{tag={}}=marker;
  const yaw=limit(tag.yaw,-Math.PI*16,Math.PI*16,0),scale=limit(tag.scale,.18,12,1),width=limit(tag.width,.55,2.7,1);
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const rock=tallRock.has(family),variants=desertMeshes[family];
  const id=Number.isSafeInteger(marker.id)?marker.id:index;
  const select=Number.isInteger(tag.variant)?clamp(tag.variant,0,variants.length-1):
    ((Math.imul(id^(id>>>17),0x45d9f3b)>>>0)%variants.length);
  const distant=distanceToPlay(x,z,route);
  const lod=Number(distant>(rock?98:51)*Math.min(scale,1.3));
  const [positions,groups]=variants[select][lod],root=ground(x,z);
  if(!Number.isFinite(root))continue;

  const coords=[];
  for(let i=0;i<positions.length;i+=3){
   const relativeX=positions[i]*scale*.001*width,H=positions[i+1]*scale*.001,relativeZ=positions[i+2]*scale*.001;
   const X=x+relativeX*c-relativeZ*s,Z=z+relativeX*s+relativeZ*c;
   // Small flora sits nearly upright. Only its buried roots conform.
   // Mesa/arch feet extend under the slope without resampling upper beds.
   const footing=scale*(family==='mesa'?2.9:family==='arch'?2.2:rock?1.05:.30);
   const v=1-clamp(H/footing,0,1);
   const washed=v*v*(3-2*v);
   const under=v>.001?ground(X,Z):root;
   const settled=Number.isFinite(under)?under:root;
   coords.push([X,root+H+(settled-root)*washed,Z]);
  }
  for(const [material,indices] of groups){
   const [r,g,b,mat]=desertPalette[material],color=[r,g,b];
   for(let j=0;j<indices.length;j+=3)
    tri(grounded,color,mat,coords[indices[j]],coords[indices[j+1]],coords[indices[j+2]]);
  }
 }
}
