// Barry Burn centerlines from OpenStreetMap. The 3 m wet strip/6.4 m bank
// envelope is modeled from local DTM transects, not a surveyed water width.
export const BARRY_BURN_IDS=new Set([22468271,1279183454]);
const HALF=1.5,BANK=3.2,CELL=10;
const clamp=t=>Math.max(0,Math.min(1,t));
export function makeBarryBurn(lines,transform,ground,bounds){
 const [x0,x1,z0,z1]=bounds,bins=new Map(),chains=[];
 function add(seg){
  for(let i=Math.floor((Math.min(seg.a[0],seg.b[0])-BANK)/CELL);i<=Math.floor((Math.max(seg.a[0],seg.b[0])+BANK)/CELL);i++)
  for(let j=Math.floor((Math.min(seg.a[1],seg.b[1])-BANK)/CELL);j<=Math.floor((Math.max(seg.a[1],seg.b[1])+BANK)/CELL);j++){
   const k=i+':'+j;if(!bins.has(k))bins.set(k,[]);bins.get(k).push(seg);
  }
 }
 for(const [kind,id,raw] of lines){
  if(kind!=='river'||!BARRY_BURN_IDS.has(id))continue;
  const source=raw.map(p=>transform(...p)),segments=[];
  for(let i=1;i<source.length;i++){
   const a=source[i-1],b=source[i],d=Math.hypot(b[0]-a[0],b[1]-a[1]);
   if(d<.04||Math.min(a[0],b[0])>x1+52||Math.max(a[0],b[0])<x0-52||
      Math.min(a[1],b[1])>z1+52||Math.max(a[1],b[1])<z0-52)continue;
   const side=[(b[1]-a[1])/d,(a[0]-b[0])/d],y=(p)=>{
    const ys=[-.95,0,.95].map(k=>ground(p[0]+side[0]*k,p[1]+side[1]*k)).filter(Number.isFinite);
    return ys.length?Math.min(...ys)-.27:null;
   };
   const n=Math.ceil(d/2.5);
   for(let j=0;j<n;j++){
    const p=a.map((v,k)=>v+(b[k]-v)*j/n),q=a.map((v,k)=>v+(b[k]-v)*(j+1)/n);
    const y0=y(p),y1=y(q);
    if(y0===null||y1===null)continue;
    const length=d/n,seg={a:p,b:q,y0,y1,side,length,id};
    segments.push(seg);add(seg);
   }
  }
  if(segments.length)chains.push({id,segments});
 }
 if(!chains.length)return null;
 function at(x,z){
  const cell=bins.get(Math.floor(x/CELL)+':'+Math.floor(z/CELL));
  if(!cell)return null;
  let found=null,nearest=BANK;
  for(const s of cell){
   const u=s.b[0]-s.a[0],v=s.b[1]-s.a[1],t=clamp(((x-s.a[0])*u+(z-s.a[1])*v)/(s.length*s.length));
   const distance=Math.hypot(x-s.a[0]-u*t,z-s.a[1]-v*t);
   if(distance<nearest){
    nearest=distance;found={distance,y:s.y0+(s.y1-s.y0)*t,id:s.id};
   }
  }
  return found;
 }
 function lower(x,z,original){
  const sample=at(x,z);
  if(!sample||original===null)return original;
  const t=clamp((sample.distance-HALF)/(BANK-HALF)),fade=1-t*t*(3-2*t);
  return original+(Math.min(original,sample.y-.22)-original)*fade;
 }
 return {at,lower,halfWidth:HALF,chains};
}
