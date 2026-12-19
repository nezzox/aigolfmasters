export const ASHFALL_COUNTY_ID='ashfall-county';

// An original route through six forgotten roadside settlements. Each hole has
// an authored plan and elevation profile, not a reskinned city or desert hole.
// name / par / downrange m / left-right bends / relative elevations / fairway half-width
const card=[
 ['The County Line',4,328,[-16,-52,-58,-19,7],[0,-4,-15,-11,2,7],9.4],
 ['Last Chance Diner',4,359,[15,67,66,21,-4],[0,-11,-19,1,7,3],8.3],
 ['Radio Silence',3,154,[1,7,14,9,10],[0,-8,-21,-17,-9,-18],7.9],
 ['Dead Mile',5,478,[-28,-71,-30,43,69],[0,-16,-35,-22,-9,4],10.1],
 ['No Vacancy',4,324,[14,55,43,-17,-33],[0,6,16,6,-6,-2],8.5],
 ['Gaslight Cut',3,172,[-1,-6,-14,-9,-12],[0,6,7,-7,11,19],7.3],
 ['Ash Hopper',4,340,[-15,-61,-50,0,9],[0,-16,-29,-11,4,0],8.1],
 ['The Cooling Yard',5,484,[26,63,6,-70,-53],[0,9,21,-4,-25,-7],10.1],
 ['Sulfur Shelf',4,369,[4,43,62,38,33],[0,11,20,5,21,24],8.6],
 ['The Mudline',4,350,[-13,-55,-46,17,29],[0,-17,-33,-31,-17,-12],9.2],
 ['Fallen Span',3,161,[4,12,24,17,19],[0,-7,-13,4,15,12],7.9],
 ['River Without Water',5,472,[31,69,20,-68,-41],[0,-8,-25,-38,-24,-10],9.4],
 ['Dust School',4,316,[-16,-54,-52,-12,1],[0,5,8,2,-14,-1],8.4],
 ['The Bus Turn',4,354,[18,62,70,21,-6],[0,-11,1,19,10,16],8.8],
 ['All Clear',3,181,[-1,-8,-14,-2,7],[0,-11,-22,-30,-24,-19],7.5],
 ['Shelter County',5,493,[-17,-70,-58,51,43],[0,16,6,-15,-29,-5],9.8],
 ['The Siren',4,374,[12,56,63,21,17],[0,-14,-4,12,23,26],8.0],
 ['Tomorrowland Ruins',4,381,[-11,-58,-71,-22,4],[0,6,-9,-19,-4,13],8.5],
];
const districts=['County Line','Motor Court','Ash Works','The Dry River','The Last Town','Shelter Ridge'];
const variants=[
 ['diner','service','overpass'], ['service','diner','shack'], ['silo','service','shack'],
 ['overpass','shelter','silo'], ['shack','diner','service'], ['shelter','silo','shack'],
];
const sizes={
 diner:[20,12,7],service:[21,13,6.7],silo:[13,13,20],overpass:[22,11,8],shelter:[13,10,6],
 shack:[9,7,5],wreck:[2.5,5.6,1.5],bus:[3.5,10,3.3],pylon:[4.8,4.5,12],deadTree:[4.2,3.6,6.4],debris:[4.2,3.4,1.05]
};
const tKnots=[0,.18,.38,.57,.78,1];
const P=(...xs)=>Object.freeze(xs);
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const mix=(a,b,t)=>a+(b-a)*t;
const ease=t=>{t=clamp(t);return t*t*(3-2*t);};
const near=(a,b,gap=0)=>Math.abs(a.x-b.x)*2<a.w+b.w+2*gap&&Math.abs(a.z-b.z)*2<a.d+b.d+2*gap;
const measure=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const contour=(id,kind,outline)=>Object.freeze({id,kind,outline:P(...outline),holes:P()});
const randomFrom=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
function pathSection(t){
 return t<=.18?1:t<=.38?2:t<=.57?3:t<=.78?4:5;
}
function glide(series,t){
 const j=pathSection(t),f=ease((t-tKnots[j-1])/(tKnots[j]-tKnots[j-1]));
 return mix(series[j-1],series[j],f);
}
function boxLine(a,b,r,margin=0){
 let lo=0,hi=1;
 for(const [p,q,c,w] of [[a[0],b[0],r.x,r.w],[a[1],b[1],r.z,r.d]]){
  const half=w*.5+margin;
  if(p===q){if(Math.abs(p-c)>half)return false;continue;}
  const t=(c-half-p)/(q-p),u=(c+half-p)/(q-p);
  lo=Math.max(lo,Math.min(t,u));hi=Math.min(hi,Math.max(t,u));
  if(lo>hi)return false;
 }
 return true;
}
function buildHole([name,par,run,bends,grades,baseWidth],i){
 const n=i+1,key=4950000+n*1000,start=6,end=start+run,district=Math.floor(i/3),side=i%2?-1:1;
 const ross=[0,...bends],tee=P(0,start),pin=P(bends.at(-1),end);
 const fairway=z=>glide(ross,(z-start)/run);
 const profile=z=>glide(grades,(z-start)/run);
 function halfWidth(z){
  const t=(z-start)/run,j=pathSection(t),a=tKnots[j-1],b=tKnots[j],u=clamp((t-a)/(b-a));
  const across=6*u*(1-u)*(ross[j]-ross[j-1])/((b-a)*run);
  const flare=2.35*Math.exp(-((t-.36)**2)/.003)+1.55*Math.exp(-((t-.76)**2)/.0025);
  const pinch=1.15*Math.exp(-((t-.56)**2)/.003);
  return (baseWidth+flare-pinch+.51*Math.sin(z*.038+i)) * Math.hypot(1,clamp(across,-.83,.83));
 }
 const route=P(...Array.from({length:37},(_,j)=>{
  const z=start+run*j/36;
  return P(fairway(z),z);
 }));
 const length=Math.round(route.slice(1).reduce((sum,p,j)=>sum+measure(p,route[j]),0));
 const bounds=P(Math.min(...ross)-87,Math.max(...ross)+87,-43,end+54);
 const [gx,gz]=pin,green=[gx,gz,7.45+.73*(i%3),9.35+.66*(i%4)],pad=[0,start,4.1,7.2];
 const bunkers=[];
 function trap(z,s,rx,rz,inset=0){
  bunkers.push(P(fairway(z)+s*(halfWidth(z)+inset),z,rx,rz));
 }
 trap(end-11,side,4.2+i%2*.9,6.8+i%3,.9);
 trap(end-21,-side,4.6+i%3*.45,8.1,-.15);
 if(par===3)trap(start+run*.70,side,4.5,10.2,-1.7);
 else {
  trap(start+run*.27,side,4.05,9.3,.3);
  trap(start+run*.65,-side,4.4+i%2,10.8,-.4);
  if(par===5)trap(start+run*.82,side,4.45,8.1,-.6);
 }
 const ellipse=(e,x,z)=>((x-e[0])/e[2])**2+((z-e[1])/e[3])**2;
 const wave=a=>1+.09*Math.sin(3*a+i*.6)+.06*Math.cos(5*a-i*.4);
 function bunkerR(e,x,z){
  const [u,v]=[(x-e[0])/e[2],(z-e[1])/e[3]],q=u*u+v*v;
  return q>1.33?q:q/wave(Math.atan2(v,u))**2;
 }
 const scalarDistance=(x,z)=>Math.hypot(x-fairway(z),Math.max(0,start-z,z-end));
 const horizonSide=(district%2?1:-1)*side;
 const layoutSide=z=>fairway(z);
 function rawHeight(x,z){
  const c=layoutSide(z),u=x-c,w=halfWidth(z),d=Math.abs(u),s=u<0?-1:1;
  const grade=profile(z);
  const turf=(Math.sin(z*.043+i*.83)*.22+clamp(u/w,-2,2)*(side*.71+.30*Math.sin(z*.025+i)));
  const far=ease((d-w-6)/22);
  const mesa=ease((d-w-24)/38);
  const broken=1.05*Math.sin(u*.116+z*.098)+.91*Math.cos(z*.135-u*.153);
  const sediment=(district===3?-6.5:district===5?9:4.7);
  const rim=s===horizonSide?mesa*(sediment+7.6+3*Math.sin(z*.018+i)):mesa*(sediment*.33+4.4*Math.cos(z*.024+i));
  const waste=far*(-1.8+broken+3.1*Math.sin(z*.029+u*.026+i*.4))+rim;
  let y=grade+turf+waste;
  y=mix(y,grades.at(-1)+(x-gx)*(.012+.003*(i%3))*side+(z-gz)*.014+(x-gx)*(z-gz)*.00072,
   1-ease((Math.sqrt(ellipse(green,x,z))-.88)/.65));
  y=mix(y,(z-start)*.004,1-ease((Math.sqrt(ellipse(pad,x,z))-.64)/1.14));
  for(const b of bunkers)y-=(1.03+.23*(i%3))*(1-ease(bunkerR(b,x,z)));
  return y;
 }
 function mappedAt(x,z){
  if(ellipse(pad,x,z)<1)return 'tee';
  if(ellipse(green,x,z)<1)return 'green';
  if(bunkers.some(e=>bunkerR(e,x,z)<1))return 'sand';
  const d=scalarDistance(x,z),w=halfWidth(z);
  if(z>start+9&&z<end-6&&d<w)return 'fairway';
  if(d<w+4.2)return 'rough';
  if(d<w+8.8)return 'heavy';
  return 'out';
 }
 const surface=(x,z)=>x<bounds[0]||x>bounds[1]||z<bounds[2]||z>bounds[3]?'out':mappedAt(x,z);
 const cityBlocks=[],cityRoads=[],cityProps=[],occupied=[],pads=new Map();
 function height(x,z){
  const nearby=pads.get(Math.floor(z/16));
  if(nearby)for(const p of nearby){
   const u=Math.abs(x-p.x)-p.w*.5,v=Math.abs(z-p.z)-p.d*.5;
   if(u<=0&&v<=0)return p.y;
   if(u<p.skirt&&v<p.skirt){
    const dist=Math.hypot(Math.max(0,u),Math.max(0,v));
    if(dist<p.skirt)return mix(p.y,rawHeight(x,z),ease(dist/p.skirt));
   }
  }
  return rawHeight(x,z);
 }
 function place(target,spec,padding){
  const {x,z,w,d}=spec;
  const x0=x-w/2-padding,x1=x+w/2+padding,z0=z-d/2-padding,z1=z+d/2+padding;
  if(x0<bounds[0]+2||x1>bounds[1]-2||z0<bounds[2]+2||z1>bounds[3]-2||
   occupied.some(a=>near(a,spec,a.skirt+padding+.12)))return null;
  const nx=Math.ceil(x1-x0),nz=Math.ceil(z1-z0);
  for(let j=0;j<=nz;j++){
   const tz=mix(z0,z1,j/nz),f=fairway(tz),n=Math.max(0,start-tz,tz-end);
   if(Math.hypot(Math.max(0,x0-f,f-x1),n)<halfWidth(tz)+9.1)return null;
   for(let q=0;q<=nx;q++)if(mappedAt(mix(x0,x1,q/nx),tz)!=='out')return null;
  }
  const item=Object.freeze({...spec,id:key+100+occupied.length,y:rawHeight(x,z),skirt:padding});
  for(let j=Math.floor(z0/16);j<=Math.floor(z1/16);j++){
   if(!pads.has(j))pads.set(j,[]);
   pads.get(j).push(item);
  }
  target.push(item);occupied.push(item);
  return item;
 }
 const draw=randomFrom(347231+i*9837);
 const districtModels=variants[district];
 function block(variant,x,z,role='frontage',scale=1,tall=1){
  const [w,d,h]=sizes[variant];
  const b={x,z,w:w*scale,d:d*scale,height:h*tall,role,variant};
  // Every direct short-hop along the authored route remains clear of the
  // full collision box. On par threes this also guarantees a clear tee line.
  if((par===3&&boxLine(tee,pin,b,3))||
     route.slice(1).some((p,j)=>boxLine(route[j],p,b,5)))return null;
  return place(cityBlocks,b,3.35);
 }
 function prop(kind,x,z,scale=1){
  const [w,d,h]=sizes[kind];
  return place(cityProps,{kind,variant:kind,x,z,w:w*scale,d:d*scale,height:h*scale,yaw:draw()<.5?0:Math.PI},1.42);
 }
 const station=t=>start+run*t;
 function shoulder(z,s,offset,w=0,d=0){
  const f=z=>fairway(z)+s*(halfWidth(z)+offset);
  const samples=[z-d/2,z-d/4,z,z+d/4,z+d/2].map(f);
  return (s>0?Math.max(...samples):Math.min(...samples))+s*w/2;
 }
 // One signature structure guards the corner cut. The wide point at .36
 // is the placement-shot landing area with a clear view of the next leg.
 if(par>3){
  const hazards=par===5?['silo','silo']:['silo','service'];
  for(const [r,range] of (par===5?[[.38,.43,.48,.51],[.72,.76,.80,.83]]:[[.44,.50,.55,.59]]).entries()){
   const candidates=range.map(t=>[t,Math.abs(fairway(station(t))-gx*t)]).sort((a,b)=>b[1]-a[1]);
   for(const [t,gap] of candidates){
    if(gap>29&&block(hazards[r],gx*t,station(t),'obstacle',r===0?1.26:1.04,r===0?1.63:1.34))break;
   }
  }
 }
 // Open sky behind the tee leads into a substantial village/facility; its
 // closer faces have places to read and shelters that don't dominate the view.
 const clusters=par===3?[.13,.53,.85]:[.085,.27,.54,.75,.93];
 for(const [j,t] of clusters.entries())for(const s of [-1,1]){
  const z=station(t)+(s===1?4:-5),model=districtModels[(j+(s===1?0:1)+i)%3];
  const [w,d]=sizes[model];
  const scale=j===0?1:(.85+draw()*.23),margin=15+draw()*7;
  const x=shoulder(z,s,margin,w*scale,d*scale);
  if(!block(model,x,z,'frontage',scale,j===0?1.12:1))block(model,x+s*10,z+4,'frontage',scale);
 }
 for(const s of [-1,1]){
  // Derelict asphalt strips and lots. These follow the broken stretches
  // of old highway, and stop entirely before they cross the golf corridor.
  for(const [j,t] of (par===3?[.025,.66]:[.04,.43,.70]).entries()){
   const z=station(t)+4,w=7.6+(j%2),d=20+17*draw();
   const x=shoulder(z,s,34+14*draw(),w,d);
   place(cityRoads,{kind:'road',x,z,w,d,axis:'z'},2.3);
  }
  const z=end+23,mod=districtModels[(i+(s>0?1:0))%3];
  block(mod,shoulder(z,s,15,sizes[mod][0],sizes[mod][1]),z,'skyline',1,1.26);
 }
 // Avoid sloping prop feet or unexpected collisions with tiny decoration.
 // Rows are deterministic, sparse, and set behind the heavy-rough edge.
 const accents=['wreck','deadTree','debris','bus','pylon','deadTree','wreck','debris'];
 for(let j=0;j<(par===3?14:22);j++)for(const s of [-1,1]){
  const t=(j+.37)/ (par===3?14:22),z=station(t)+(draw()-.5)*8-(j===0?9:0);
  const kind=accents[(i*3+j+(s<0?2:0))%accents.length];
  const [w,d]=sizes[kind],scale=.78+draw()*.38;
  const x=shoulder(z,s,12+18*draw(),w*scale,d*scale);
  if(!prop(kind,x,z,scale)&&j%2===0)prop(kind,x+s*12,z+3,scale);
 }
 const band=(extra,rounded)=>{
  const cap=(centre,s)=>{
   let a=0,b=25;
   for(let j=0;j<20;j++){const m=(a+b)*.5;if(m<halfWidth(centre+s*m)+extra)a=m;else b=m;}
   return centre+s*(a+b)*.5;
  };
  const z0=rounded?cap(start,-1):start+9,z1=rounded?cap(end,1):end-6;
  const slices=Math.ceil((z1-z0)/1.8),rows=Array.from({length:slices+1},(_,j)=>mix(z0,z1,j/slices));
  const rim=z=>rounded?Math.sqrt(Math.max(0,(halfWidth(z)+extra)**2-Math.max(0,start-z,z-end)**2)):halfWidth(z);
  return [-1,1].flatMap((s,j)=>(j?[...rows].reverse():rows).map(z=>P(fairway(z)+s*rim(z),z)));
 };
 const ring=(e,distort=false)=>Array.from({length:48},(_,j)=>{
  const a=j*Math.PI/24,k=distort?wave(a):1;
  return P(e[0]+e[2]*k*Math.cos(a),e[1]+e[3]*k*Math.sin(a));
 });
 const polygons=P(contour(key+2,'scrub',band(8.8,true)),contour(key+3,'rough',band(4.2,true)),
  contour(key+4,'fairway',band(0,false)),contour(key,'tee',ring(pad)),contour(key+1,'green',ring(green)),
  ...bunkers.map((b,j)=>contour(key+10+j,'sand',ring(b,true))));
 const scenery=Object.freeze({points:P(),polygons,lines:P()});
 const landmarks=P(...cityBlocks.filter(b=>b.role==='obstacle').map((b,j)=>P(j?'Back silo':'Ash tower',b.x,b.z)));
 return Object.freeze({number:n,name,par,length,bearing:(288+i*37)%360,theme:'ashfall',district:districts[district],
  tee,pin,route,bounds,mapBounds:bounds,teeElevation:0,hasBurn:false,seaLevel:null,surveyResolution:null,terrainMode:'modeled',
  fairway,height,surveyHeight:height,sceneryHeight:height,surface,mappedAt,worldAt:(x,z)=>[x+n*1000,z],
  cityBlocks:P(...cityBlocks),cityRoads:P(...cityRoads),cityProps:P(...cityProps),bunkers:P(...bunkers),landmarks,
  scenery:()=>scenery,sceneryPoints:()=>scenery.points});
}
let holes;
export function createAshfallCounty(meta={}){
 return Object.freeze({...meta,id:ASHFALL_COUNTY_ID,terrainMode:'modeled',holes:holes??=P(...card.map(buildHole)),
  credits:P('Original Ashfall County routing · Original Blender-built derelict roadside assets')});
}
