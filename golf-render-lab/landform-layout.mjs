import {makeWaterTable} from '../course-landscape.mjs';

const terrainRough=new Set(['rough','heavy','grassland','heath','scrub','wetland','short-grass']);
const vegetationForbidden=new Set(['water','sand','green','tee','building','gravel','out']);
const rockLies=new Set(['rough','heavy','grassland','heath','scrub','beach','rock','bare_rock']);
const ring=[[-1,0],[1,0],[0,-1],[0,1]];
const range=(min,max,n)=>Math.max(min,Math.min(max,n));
const finite=Number.isFinite;
const fallback=()=>null;
const surfaceFor=(hole,options)=>options.surface??hole.surface??hole.mappedAt??fallback;
const overlapBox=([x0,x1,z0,z1],x,z,r)=>x1>x-r&&x0<x+r&&z1>z-r&&z0<z+r;

export function makeLandformBed(hole,ground,options={}){
 const {ponds,lakeAt}=hole.scenery?makeWaterTable(hole,ground):{ponds:[],lakeAt:fallback};
 const coast=finite(hole.seaLevel)&&typeof hole.coastDistance==='function';
 const surface=surfaceFor(hole,options);
 const stream=hole.stream;
 const legacyCenter=options.burnZ??hole.burnAt;
 const legacyHalf=hole.hasBurn?1.85:hole.water?.[1]??0;
 function height(x,z){
  const y=ground(x,z);
  if(!finite(y))return y;
  const lake=lakeAt(x,z);
  if(lake)return lake.bedY(x,z,y);
  const shore=coast?hole.coastDistance(x,z):null;
  if(finite(shore)&&shore<-.45&&surface(x,z)==='water'){
   const t=range(0,1,(-shore-.45)/2.8);
   return y+(Math.min(y,hole.seaLevel-.35)-y)*t;
  }
  return y;
 }
 return {height,ponds,lakeAt,coast,surface,stream,legacyCenter,legacyHalf};
}

export function landformLayout(hole,ground,options={}){
 const anchor=options.anchor??hole.pin??[0,0];
 const [ax,az]=anchor;
 const radius=range(8,160,finite(options.radius)?options.radius:65);
 const bed=options.bed??makeLandformBed(hole,ground,options);
 const {ponds,lakeAt,surface,coast,stream,legacyCenter,legacyHalf}=bed;
 const seed=String(hole.courseId??hole.name??'golf')+'-'+(hole.number??1);
 let state=2166136261;
 for(const c of seed)state=Math.imul(state^c.charCodeAt(0),16777619);
 const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
 const fescue=[],rocks=[];
 const isDry=hole.theme==='desert-oasis'||hole.theme==='sandbelt';
 const isWet=(x,z)=>Boolean(lakeAt(x,z))||surface(x,z)==='water';
 const cliffTheme=hole.theme==='maritime-cliffs'||hole.theme==='pacific-coast';
 const spacing=Math.max(.56,radius/74);
 for(let z=az-radius;z<az+radius;z+=spacing)for(let x=ax-radius;x<ax+radius;x+=spacing){
  const px=x+random()*spacing,pz=z+random()*spacing,d=Math.hypot(px-ax,pz-az);
  if(d>=radius||!terrainRough.has(surface(px,pz)))continue;
  const probability=(d<18?.42:d<36?.22:.11)*(isDry?.16:1);
  if(random()>probability||ring.some(([i,j])=>vegetationForbidden.has(surface(px+i*.34,pz+j*.34))))continue;
  const y=ground(px,pz),grade=ring.map(([i,j])=>ground(px+i*.45,pz+j*.45));
  if(!finite(y)||!grade.every(finite)||Math.hypot(grade[1]-grade[0],grade[3]-grade[2])>.63)continue;
  const color=.71+random()*.29,scale=(isDry?.46:.68)*(.67+random()*.64);
  fescue.push({x:px,y:y-.016,z:pz,scale,color,rot:random()*Math.PI*2,index:Math.floor(random()*8),d});
 }
 for(let z=az-radius;z<az+radius;z+=2.65)for(let x=ax-radius;x<ax+radius;x+=2.65){
  const px=x+random()*2.65,pz=z+random()*2.65,d=Math.hypot(px-ax,pz-az),lie=surface(px,pz);
  if(d>=radius||!rockLies.has(lie)||isWet(px,pz))continue;
  const shore=coast?hole.coastDistance(px,pz):null;
  const bank=ring.map(([i,j])=>({dx:i,dz:j,x:px+i*2.35,z:pz+j*2.35})).find(p=>isWet(p.x,p.z));
  const coastal=finite(shore)&&shore>=0&&shore<=6.5;
  if(!bank&&!coastal)continue;
  const y=ground(px,pz);if(!finite(y))continue;
  const slope=Math.hypot(ground(px+1.6,pz)-ground(px-1.6,pz),ground(px,pz+1.6)-ground(px,pz-1.6))/3.2;
  const cliff=Boolean(cliffTheme&&coastal&&finite(slope)&&slope>=.62&&y-hole.seaLevel>=2);
  if(!cliff&&random()>.34)continue;
  if(ring.some(([i,j])=>['green','tee','fairway','sand','building'].includes(surface(px+i*.85,pz+j*.85))))continue;
  const scale=cliff?.88+random()*1.08:.18+random()*.36;
  rocks.push({x:px,y:y-(cliff?.28:.06),z:pz,scale,cliff,
   rot:Math.atan2(bank?.dx??1,bank?.dz??0)+random()*.9,
   color:.70+random()*.27,index:Math.floor(random()*3),d});
 }
 return {bed,
  ponds:ponds.filter(p=>finite(p.level)&&overlapBox(p.bounds,ax,az,radius+20)),
  stream,legacyCenter,legacyHalf,coast,
  fescue:fescue.sort((a,b)=>a.d-b.d).slice(0,1350),
  rocks:rocks.sort((a,b)=>a.d-b.d).slice(0,96),
  anchor:[ax,az],radius,
 };
}
