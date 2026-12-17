// Reference-built terrain is a model, not replacement surveying data.
// Height cues are estimates relative to the tee and only affect the corridor.
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const smooth=t=>t*t*(3-2*t);
const finitePoint=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const greenShapes=new Set(['roll','backstop','tier','bowl']);
const validGreen=p=>Array.isArray(p)&&p.length===6&&greenShapes.has(p[0])&&p.slice(1).every(Number.isFinite)&&
 Math.abs(p[1])<=180&&Math.hypot(p[2],p[3])<=.045&&p[4]>=0&&p[4]<=.35&&Math.abs(p[5])<=12;
const validUrl=s=>typeof s==='string'&&/^https:\/\//.test(s);
export function verifyReliefProfile(profile,id,holeCount=18){
 if(profile?.id!==id||profile.status!=='modeled'||!Array.isArray(profile.sources)||!profile.sources.length||
    !profile.sources.every(s=>validUrl(s?.url)&&typeof s.title==='string'&&s.title.trim())||
    !Array.isArray(profile.holes)||profile.holes.length!==holeCount)throw new TypeError('Invalid modeled course relief');
 const sources=new Set(profile.sources.map(s=>s.url));
 for(const [i,h] of profile.holes.entries()){
  const grades=h?.grade;
  if(h?.greenRelief!==undefined&&!validGreen(h.greenRelief))throw new TypeError('Invalid modeled green for hole '+(i+1));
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

function compileRing(outline){
 const bounds=[Infinity,-Infinity,Infinity,-Infinity],segments=[];
 for(let i=0;i<outline.length;i++){
  const [x,z]=outline[i],[nx,nz]=outline[(i+1)%outline.length],u=nx-x,v=nz-z,span=u*u+v*v;
  if(span>1e-10)segments.push({x,z,u,v,span});
  bounds[0]=Math.min(bounds[0],x);bounds[1]=Math.max(bounds[1],x);
  bounds[2]=Math.min(bounds[2],z);bounds[3]=Math.max(bounds[3],z);
 }
 return {bounds,segments};
}
function ringDepthSquared(r,x,z,limit=Infinity){
 const [x0,x1,z0,z1]=r.bounds;
 if(x<=x0||x>=x1||z<=z0||z>=z1)return -1;
 let inside=false,best=limit;
 for(const s of r.segments){
  if((s.z>z)!==(s.z+s.v>z)&&x<s.x+s.u*(z-s.z)/s.v)inside=!inside;
  const f=clamp(((x-s.x)*s.u+(z-s.z)*s.v)/s.span,0,1);
  best=Math.min(best,(x-s.x-f*s.u)**2+(z-s.z-f*s.v)**2);
 }
 return inside?best:-1;
}

/** Modeled putting contour only, in metres relative to the unchanged cup.
 * Tuple: type, bearing clockwise from the final approach, along and across
 * grades, feature amplitude (m), feature offset (m). Neither these estimates
 * nor the underlying corridor imply a measured green. */
export function makeModeledGreenRelief(pin,outline,route,shape){
 if(!validGreen(shape)||outline?.length<3)return null;
 const [kind,angle,along,across,amplitude,offset]=shape;
 const prior=route.slice(0,-1).reverse().find(p=>Math.hypot(p[0]-pin[0],p[1]-pin[1])>4)??route[0];
 const a=Math.atan2(pin[0]-prior[0],pin[1]-prior[1])+angle*Math.PI/180,ux=Math.sin(a),uz=Math.cos(a);
 const ring=compileRing(outline);
 const scale=outline.reduce((max,[x,z])=>Math.max(max,Math.hypot(x-pin[0],z-pin[1])),0);
 const radius=clamp(scale*.67,11,23),blend=clamp(radius*.49,7.2,10.5);
 const feature=(u,v)=>{
  const t=(u-offset)/radius,k=v/radius;
  if(kind==='tier')return Math.tanh(t*2.7+.23*k);
  if(kind==='bowl')return (t*t+.78*k*k)/(1+t*t+.78*k*k);
  if(kind==='backstop')return Math.exp(-1.7*((t-.10)**2+(.53*k-.24)**2));
  // A single, broad rolling feature plus a rotated shelf makes diagonal
  // putts respond to grade without introducing repeating corrugations.
  return Math.sin(t*2.0+.78*k)*Math.exp(-.32*(t*t+k*k));
 };
 const atPin=feature(0,0);
 return (x,z)=>{
  const best=ringDepthSquared(ring,x,z,blend*blend);
  if(best<=0)return 0;
  const dx=x-pin[0],dz=z-pin[1],u=dx*ux+dz*uz,v=dx*uz-dz*ux;
  // Ease to the unchanged fringe with zero first derivative so the lip
  // cannot behave like a curb. Soft limits keep longer greens playable.
  const taper=smooth(Math.sqrt(best)/blend);
  const tilt=along*u+across*v,rolled=tilt+amplitude*(feature(u,v)-atPin);
  return .46*Math.tanh(rolled/.46)*taper;
 };
}

/** Model bunkers right inside each mapped sand outline. Depth is tied to
 * local footprint width, not the length of a winding or scalloped bunker.
 * World coordinates make a shared bunker the same shape from either hole. */
export function makeModeledBunkerRelief(polygons){
 const cell=30,index=new Map();
 for(const [kind,id,outline,holes] of polygons){
  if(kind!=='sand'||outline.length<3)continue;
  const ring=compileRing(outline),islands=holes.map(compileRing);
  const [x0,x1,z0,z1]=ring.bounds;
  const edge=(x,z)=>{
   let d=ringDepthSquared(ring,x,z);
   if(d<=0)return 0;
   for(const a of islands){
    if(ringDepthSquared(a,x,z)>=0)return 0;
    for(const s of a.segments){
     const f=clamp(((x-s.x)*s.u+(z-s.z)*s.v)/s.span,0,1);
     d=Math.min(d,(x-s.x-f*s.u)**2+(z-s.z-f*s.v)**2);
    }
   }
   return Math.sqrt(d);
  };
  let inner=0;
  const nx=Math.max(5,Math.min(24,Math.ceil((x1-x0)/1.4)));
  const nz=Math.max(5,Math.min(24,Math.ceil((z1-z0)/1.4)));
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
   inner=Math.max(inner,edge(x0+(i+.5)*(x1-x0)/nx,z0+(j+.5)*(z1-z0)/nz));
  }
  if(inner<.10)continue;
  const seed=Math.abs(Math.imul(Number(id),2654435761))%101/100;
  const depth=clamp(.19+inner*(.10+seed*.035),.20,1.30);
  const shoulder=clamp(inner*(.64+seed*.08),.18,5.25);
  for(let i=Math.floor(x0/cell);i<=Math.floor(x1/cell);i++)for(let j=Math.floor(z0/cell);j<=Math.floor(z1/cell);j++){
   const k=i+':'+j;if(!index.has(k))index.set(k,[]);
   index.get(k).push({edge,depth,shoulder});
  }
 }
 return (x,z)=>{
  const candidates=index.get(Math.floor(x/cell)+':'+Math.floor(z/cell));
  if(!candidates)return 0;
  let amount=0;
  for(const a of candidates){
   const d=a.edge(x,z);
   if(d>0)amount=Math.max(amount,a.depth*smooth(clamp(d/a.shoulder,0,1)));
  }
  return -amount||0;
 };
}
