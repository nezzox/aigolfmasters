import {paradeColliderOrigins} from './parade-collider-origins.mjs';
import {cityBlockSweep,convexPrismSweep} from './city-collision.mjs';

// Collision parts in the original Zephyr Blender coordinates: x,z center,
// base y, width, depth and height. Leave windows and walk-throughs open.
const part=(x,z,y,w,d,h)=>[x,z,y,w,d,h];
const columns=(radius,n,y,h,width,angle=0)=>Array.from({length:n},(_,i)=>{
 const a=angle+i/n*Math.PI*2;
 return part(radius*Math.cos(a),radius*Math.sin(a),y,width,width,h);
});
const forms={
 arch:{parts:[
  part(0,-1.7,0,9.6,.43,.20),part(0,-1.28,0,9.38,.43,.36),part(0,-.86,0,9.16,.43,.52),
  ...[-1,1].flatMap(side=>[part(side*3.35,.50,0,1.44,1.44,5.02),
   part(side*3.35,.54,.76,1.02,1.02,4.91),part(side*2.35,0,5.02,1.38,1.56,1.55),
   part(side*1.77,0,6.37,1.37,1.56,.86)]),
  part(0,0,7.23,2.77,1.56,.71)
 ]},
 spire:{parts:[part(0,0,0,4.37,4.37,.46),part(0,0,.46,3.55,3.55,.72),
  part(0,0,1.18,2.88,2.88,4.69),part(0,0,5.87,3.46,3.46,.63),part(0,0,6.5,2.94,2.94,1.12),
  part(0,0,7.62,1.70,1.70,1.2),part(0,0,8.82,.38,.38,1.31)]},
 villa:{parts:[
  part(0,0,0,11.8,8.1,.19),part(0,0,.19,11.35,7.7,.32),
  part(0,2.87,.42,10.1,.62,4.57),
  ...[-1,1].map(side=>part(4.83*side,.60,.42,.51,4.8,4.59)),
  ...[-4.2,-1.4,1.4,4.2].map(x=>part(x,-2.16,.41,.76,.76,4.21)),
  part(0,0,5.21,10.58,6.72,.60),part(0,0,5.81,10.5,6.90,.32),
  part(0,0,6.13,7.82,5.60,.55),part(0,0,6.68,4.86,4.45,.54),part(0,0,7.22,2.15,3.4,.51)
 ]},
 aqueduct:{parts:[
  ...[-6.6,-2.2,2.2,6.6].map(x=>part(x,0,0,1.17,1.30,4.48)),
  ...[-4.4,0,4.4].flatMap(x=>[part(x-1.44,0,3.72,.61,1.82,1.19),part(x+1.44,0,3.72,.61,1.82,1.19),part(x,0,4.91,2.27,1.82,.88)]),
  part(0,0,5.96,15.2,2.28,.51),
  part(0,1.09,6.47,14.6,.14,.53),part(0,-1.09,6.47,14.6,.14,.53)
 ]},
 pavilion:{parts:[
  part(0,0,0,5.85,5.85,.54),...columns(2.92,8,.47,3.86,.75,Math.PI/8),
  part(0,0,4.26,5.26,5.26,.68),part(0,0,4.94,4.26,4.26,.72),part(0,0,5.66,2.8,2.8,.7),part(0,0,6.36,1.07,1.07,.72)
 ]},
 moor:{parts:[part(0,0,0,3.8,3.8,.46),part(0,0,.46,1.42,1.42,3.33),part(0,0,3.79,.93,.93,1.46)]},
 bells:{parts:[
  part(0,0,0,3.68,3.68,.46),...columns(1.50,6,.52,5.4,.48),
  part(0,0,3.17,1.4,1.4,.54),part(0,0,3.71,.89,.89,.64),
  part(0,0,5.92,3.19,3.19,.55),part(0,0,6.47,1.96,1.96,.72),part(0,0,7.19,.67,.67,.85)
 ]},
};
export const zephyrStructureKinds=Object.freeze(Object.keys(forms));

export const zephyrStructureSweep=(props,ground,radius)=>placedPropSweep(props,ground,radius,forms,'zephyr-crown');

export function placedPropSweep(props,ground,radius,assets,theme){
 const shapes=props.flatMap(p=>{
  const shape=assets[p.kind];if(!shape)return [];
  const {[p.kind]:frame}=paradeColliderOrigins[theme];
  const [w,h,d]=frame.size,[cx,cy,cz]=frame.origin,sx=p.w/w,sz=p.d/d,sy=p.height/h;
  const c=Math.cos(p.yaw??0),s=Math.sin(p.yaw??0);
  const base=p.anchor==='fixed'?p.y:ground(p.x,p.z);
  const distance=Math.hypot(p.w,p.d)*.5+radius;
  const transform=([x,y,z])=>[(x-p.x)*c+(z-p.z)*s,y-base,-(x-p.x)*s+(z-p.z)*c];
  const boxes=cityBlockSweep(shape.parts.map(([x,z,y,w0,d0,h0])=>({
   id:p.id,x:(x-cx)*sx,z:(z-cz)*sz,y:Math.max(0,y-cy)*sy,w:w0*sx,d:d0*sz,height:h0*sy
  })),radius);
  const prisms=shape.prisms?.map(q=>convexPrismSweep(q.ring.map(([x,z])=>[(x-cx)*sx,(z-cz)*sz]),(q.y-cy)*sy,q.h*sy,radius));
  const sweep=prisms?(a,b,limit)=>{
   let best=boxes(a,b,limit);
   for(const prism of prisms){
    const hit=prism(a,b,best?.t??limit);
    if(hit)best={...hit,id:p.id};
   }
   return best;
  }:boxes;
  return [{p,base,c,s,distance,transform,sweep,kind:shape.contact??'building'}];
 });
 return (a,b,limit=1)=>{
  const left=Math.min(a[0],b[0]),right=Math.max(a[0],b[0]),near=Math.min(a[2],b[2]),far=Math.max(a[2],b[2]);
  const low=Math.min(a[1],b[1]),high=Math.max(a[1],b[1]);
  let best=null,edge=limit;
  for(const q of shapes){
   const {p,base,c,s,distance,transform,sweep}=q;
   if(p.x+distance<left||p.x-distance>right||p.z+distance<near||p.z-distance>far||base-radius>high||base+p.height+radius<low)continue;
   const hit=sweep(transform(a),transform(b),edge);
   if(hit){const [x,y,z]=hit.normal;best={...hit,kind:q.kind,normal:[x*c-z*s,y,x*s+z*c]};edge=hit.t;}
  }
  return best;
 };
}
