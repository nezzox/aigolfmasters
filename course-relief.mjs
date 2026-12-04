// Reference-built terrain is a model, not replacement surveying data.
// Height cues are estimates relative to the tee and only affect the corridor.
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const smooth=t=>t*t*(3-2*t);
const finitePoint=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const validUrl=s=>typeof s==='string'&&/^https:\/\//.test(s);
export function verifyReliefProfile(profile,id){
 if(profile?.id!==id||profile.status!=='modeled'||!Array.isArray(profile.sources)||!profile.sources.length||
    !profile.sources.every(s=>validUrl(s?.url)&&typeof s.title==='string'&&s.title.trim())||
    !Array.isArray(profile.holes)||profile.holes.length!==18)throw new TypeError('Invalid modeled course relief');
 const sources=new Set(profile.sources.map(s=>s.url));
 for(const [i,h] of profile.holes.entries()){
  const grades=h?.grade;
  if(h?.number!==i+1||!['high','medium','low'].includes(h.confidence)||typeof h.notes!=='string'||
     !Array.isArray(h.evidence)||!h.evidence.every(u=>sources.has(u))||
     (h.confidence!=='low'&&!h.evidence.length)||!Array.isArray(grades)||grades.length<2||
     grades[0]?.t!==0||grades[0]?.y!==0||grades.at(-1)?.t!==1||
     !grades.every((g,j)=>Number.isFinite(g?.t)&&Number.isFinite(g?.y)&&Math.abs(g.y)<=150&&
        (!j||g.t>grades[j-1].t)))throw new TypeError('Invalid reference grade for hole '+(i+1));
 }
 return profile;
}

export function makeReferenceHeight(route,grade,{fringe=95,base=()=>0}={}){
 if(!Array.isArray(route)||route.length<2||!route.every(finitePoint))throw new TypeError('A continuous hole route is required');
 const sections=[];
 let length=0;
 for(let i=1;i<route.length;i++){
  const [x,z]=route[i-1],[u,v]=[route[i][0]-x,route[i][1]-z];
  const d=Math.hypot(u,v);
  if(d>.15){sections.push({x,z,u,v,d,start:length});length+=d;}
 }
 if(!length)throw new RangeError('A continuous hole route is required');
 return (x,z)=>{
  let min=Infinity,at=0;
  for(const s of sections){
   const f=clamp(((x-s.x)*s.u+(z-s.z)*s.v)/(s.d*s.d),0,1);
   const off=Math.hypot(x-s.x-s.u*f,z-s.z-s.v*f);
   if(off<min){min=off;at=s.start+s.d*f;}
  }
  const along=clamp(at/length,0,1);
  let i=1;while(i<grade.length-1&&along>grade[i].t)i++;
  const a=grade[i-1],b=grade[i],t=smooth(clamp((along-a.t)/(b.t-a.t),0,1));
  const y=a.y+(b.y-a.y)*t;
  const weight=1-smooth(clamp((min-fringe*.36)/(fringe*.64),0,1));
  return y*weight+base(x,z)*(1-weight);
 };
}
