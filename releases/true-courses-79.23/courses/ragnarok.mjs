export const RAGNAROK_ID='ragnarok';

// The eighteen routes are authored independently. Turns and grades are
// metre coordinates at 0/.20/.39/.60/.80/1 of down-course distance.
// Crossbanks lean in alternating directions; the marked staging shelves
// on long holes relax the bank enough to accept a conservative shot.
const CARD=[
 ['The Cinder Gate',4,316,[4,-22,-33,-17,0],[0,-3,-9,-3,3,7],6.1,'Cinder Gate',1],
 ['The Tilted Causeway',4,348,[0,18,44,25,11],[0,9,13,9,4,-3],5.3,'Cinder Gate',-1],
 ['Surtur’s Cup',3,141,[-4,-13,-10,-4,4],[0,-8,-14,-13,-10,-11],5.0,'Cinder Gate',1],
 ['The Ash March',5,459,[-10,-36,-8,27,42],[0,-14,-22,-12,-6,9],6.5,'Ash Forest',1],
 ['The Last Grove',4,305,[13,31,34,2,-15],[0,8,2,-8,-5,2],5.5,'Ash Forest',-1],
 ['The Slag Step',3,153,[0,7,10,3,-4],[0,4,0,-12,4,11],5.2,'Ash Forest',-1],
 ['The Ember Narrows',4,338,[-8,-31,-27,-1,22],[0,-6,-17,-10,2,5],5.4,'Basalt Narrows',1],
 ['Wolf’s Traverse',5,478,[6,37,32,-1,-31],[0,10,13,-13,-21,-8],6.0,'Basalt Narrows',-1],
 ['The Broken Crown',4,352,[6,29,53,34,15],[0,6,16,19,21,24],5.8,'Basalt Narrows',-1],
 ['Black Glass Bend',4,319,[-16,-39,-44,-19,-2],[0,-8,-20,-22,-14,-4],5.7,'Glass Basin',-1],
 ['The Molten Mirror',3,168,[4,18,18,14,10],[0,-5,-16,-12,1,7],4.9,'Glass Basin',1],
 ['Midgard’s Scar',5,477,[15,42,19,-28,-48],[0,-10,-21,-9,-13,4],6.4,'Glass Basin',1],
 ['The Red Traverse',4,326,[-13,-34,-32,-11,5],[0,10,16,8,1,13],5.3,'Red Rift',1],
 ['The Fire Ledge',4,345,[7,23,48,31,-3],[0,-10,-22,-19,-9,-1],5.5,'Red Rift',-1],
 ['The Caldera Eye',3,181,[2,-9,-17,-10,3],[0,-4,-12,-19,-20,-17],4.9,'Red Rift',-1],
 ['The Long Dusk',5,491,[-18,-52,-41,8,35],[0,-11,-16,0,9,14],6.2,'World’s End',-1],
 ['The Final Fault',4,368,[8,36,51,13,-8],[0,6,-5,14,25,29],5.6,'World’s End',1],
 ['After the Fire',4,382,[-2,-21,-28,-11,12],[0,-10,-25,-21,-13,-4],5.3,'World’s End',1]
];
const T=[0,.20,.39,.60,.80,1];
const SIZES={
 snag:[4.8,4,6.6],basalt:[5.8,5.2,5.4],cinder:[3.7,3,1.3],
 obsidian:[4.7,4.1,7.3],stump:[2.4,2.4,1.7],fissure:[5.3,3.5,.55]
};
const mix=(a,b,t)=>a+(b-a)*t;
const P=(...xs)=>Object.freeze(xs);
const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
const bandPeak=(t,x,w)=>Math.exp(-(((t-x)/w)**2));
const poly=(id,kind,outline)=>Object.freeze({id,kind,outline:P(...outline),holes:P()});
const randomFrom=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
const SAMPLES=32,ANGLE=2*Math.PI/SAMPLES,SIN_STEP=Math.sin(ANGLE);

function blendRow(row,t){
 const j=t<=.20?1:t<=.39?2:t<=.60?3:t<=.80?4:5;
 return mix(row[j-1],row[j],ease((t-T[j-1])/(T[j]-T[j-1])));
}
function buildHole([name,par,run,bends,grades,baseWidth,district,side],i){
 const n=i+1,key=7330000+n*1000,start=7,end=start+run,sector=Math.floor(i/3);
 const fractions=[0,...bends],tee=P(0,start),pin=P(bends.at(-1),end);
 const fairway=z=>blendRow(fractions,(z-start)/run);
 const bounds=P(Math.min(...fractions)-103,Math.max(...fractions)+103,-54,end+59);
 const green=[pin[0],end,6.4+.46*(i%3),8.0+.54*(i%4)],pad=[0,start,3.8,6.7];
 const stations=t=>start+run*t, frac=z=>(z-start)/run;
 const route=P(...Array.from({length:41},(_,j)=>{
  const z=stations(j/40);return P(fairway(z),z);
 }));
 const length=Math.round(route.slice(1).reduce((sum,p,j)=>sum+Math.hypot(p[0]-route[j][0],p[1]-route[j][1]),0));
 const halfWidth=z=>{
  const t=frac(z),landing=1.42*bandPeak(t,.36,.069)+1.23*bandPeak(t,.76,.062);
  const pinch=.64*bandPeak(t,.56,.06)+.47*bandPeak(t,.17,.045);
  return baseWidth+landing-pinch+.32*Math.sin(z*.068+i*.7);
 };
 const bankAt=z=>{
  const t=frac(z),f=1- .65*bandPeak(t,.38,.077)-.62*bandPeak(t,.76,.066);
  return side*f*(.235*bandPeak(t,.26,.092)-.195*bandPeak(t,.53,.105)+.234*bandPeak(t,.86,.097));
 };
 const ellipse=([x,z,a,b],xx,zz)=>((xx-x)/a)**2+((zz-z)/b)**2;
 const bunkers=[];
 const trap=(t,s,rx,rz,inset)=>{const z=stations(t);bunkers.push(P(fairway(z)+s*(halfWidth(z)+inset),z,rx,rz));};
 trap(.947,side,3.0+(i%3)*.2,4.8+i%2,1.8);
 trap(.882,-side,2.6+(i%2)*.24,5.2+i%3,1.6);
 if(par>3)trap(.30,-side,2.9,6.0+i%4,2.2);
 if(par===5)trap(.665,side,3.1,6.9+i%3,1.8);
 const sandWave=a=>1+.055*Math.sin(3*a+i*.6)+.045*Math.cos(5*a-i*.4);
 function bunkerR(e,x,z){
  const u=(x-e[0])/e[2],v=(z-e[1])/e[3],q=u*u+v*v;
  return q>1.3?q:q/sandWave(Math.atan2(v,u))**2;
 }
 const scalarDistance=(x,z)=>Math.hypot(x-fairway(z),Math.max(0,start-z,z-end));
 function groundKind(x,z){
  if(ellipse(pad,x,z)<1)return 'tee';
  if(ellipse(green,x,z)<1)return 'green';
  if(bunkers.some(e=>bunkerR(e,x,z)<1))return 'sand';
  const d=scalarDistance(x,z),w=halfWidth(z);
  if(z>start+8&&z<end-6&&d<w)return 'fairway';
  if(d<w+2.55)return 'rough';
  if(d<w+5.9)return 'heavy';
  return 'out';
 }
 function gradeAt(t){
  // Wide staging points are near-stationary shelves on a climb.
  const j=t<=.20?1:t<=.39?2:t<=.60?3:t<=.80?4:5;
  return mix(grades[j-1],grades[j],ease((t-T[j-1])/(T[j]-T[j-1])));
 }
 function rawHeight(x,z){
  const t=frac(z),u=x-fairway(z),d=Math.abs(u),w=halfWidth(z);
  const flank=ease((d-w-4)/13),caldera=ease((d-w-20)/44);
  const fractured=.70*Math.sin(u*.146+z*.114)+1.26*Math.cos(z*.095-u*.113+i*.7)+.63*Math.sin(u*.218-z*.137);
  const wall=u*side>0?6.6+sector*.85:-4.7+(sector%3)*2.1;
  const bench=caldera*(wall+4.4*Math.cos(z*.022+i*.9))* (.88+.12*Math.sin(u*.11+z*.054));
  let y=gradeAt(t)+bankAt(z)*Math.max(-w-4,Math.min(w+4,u))+
   .19*Math.sin(z*.083+u*.16+i)+flank*(fractured-1.6)+bench;
  const gx=x-pin[0],gz=z-end;
  y=mix(y,grades.at(-1)+gx*(.019+i%3*.004)*side+gz*.016+.00082*gx*gz,
   1-ease((Math.sqrt(ellipse(green,x,z))-.84)/.70));
  y=mix(y,(z-start)*.004,1-ease((Math.sqrt(ellipse(pad,x,z))-.70)/.83));
  for(const e of bunkers)y-=.80*(1-ease(bunkerR(e,x,z)));
  return y;
 }
 const rng=randomFrom(77047+n*28477),pools=[],poolRows=new Map(),props=[],pads=new Map(),vents=[];
 // Store only the row bins that can overlap an individual pool or pad;
 // normal fairway shot simulation need not loop over the whole scenery.
 const bins=(index,z0,z1,item)=>{
  for(let bin=Math.floor(z0/12);bin<=Math.floor(z1/12);bin++){
   if(!index.has(bin))index.set(bin,[]);
   index.get(bin).push(item);
  }
 };
 function poolAt(x,z,skirt=false){
  const bucket=poolRows.get(Math.floor(z/12));
  if(!bucket)return null;
  for(const p of bucket){
   const v=(z-p.z)/p.rz,u=(x-p.x-(z-p.z)*p.shear)/p.rx,reach=skirt?1.43:1.19;
   if(Math.abs(v)>reach||Math.abs(u)>reach||u*u+v*v>reach*reach)continue;
   const theta=(Math.atan2(v,u)+2*Math.PI)%(2*Math.PI),k=theta/ANGLE,j=Math.floor(k),a=(k-j)*ANGLE;
   const r0=p.radii[j],r1=p.radii[(j+1)%SAMPLES];
   // Exact radial intersection with the exported polygon's straight edge.
   const polygonEdge=r0*r1*SIN_STEP/(r1*Math.sin(ANGLE-a)+r0*Math.sin(a));
   const radial=Math.hypot(u,v)/polygonEdge;
   if(radial<1||(skirt&&radial<p.skirt))return {p,radial};
  }
  return null;
 }
 function addPool(x,z,rx,rz,shear,kind){
  const seed=rng()*Math.PI*2;
  const radii=P(...Array.from({length:SAMPLES},(_,j)=>{
   const a=j*ANGLE;return 1+.08*Math.sin(3*a+seed)+.065*Math.cos(5*a-i)+.037*Math.sin(7*a-seed*.4);
  }));
  const skew=Math.abs(shear)*rz,bx=(rx+skew)*1.23,bz=rz*1.23;
  if(x-bx<bounds[0]+2||x+bx>bounds[1]-2||z-bz<bounds[2]+2||z+bz>bounds[3]-2)return false;
  if(pools.some(p=>Math.abs(p.x-x)<p.bx+bx+.55&&Math.abs(p.z-z)<p.bz+bz+.55))return false;
  const project=(u,v)=>P(x+u*rx+v*rz*shear,z+v*rz);
  const outline=P(...radii.map((r,j)=>project(r*Math.cos(j*ANGLE),r*Math.sin(j*ANGLE))));
  const skirt=1.22;
  // Verify a slightly expanded convex envelope rather than testing only
  // a centre. This ensures ash banks do not eat into a green or fairway.
  const nx=Math.ceil(bx*2/.85),nz=Math.ceil(bz*2/.85);
  for(let row=0;row<=nz;row++){
   const zz=z-bz+2*bz*row/nz,v=(zz-z)/rz;
   for(let col=0;col<=nx;col++){
    const xx=x-bx+2*bx*col/nx,u=(xx-x-(zz-z)*shear)/rx;
    if(u*u+v*v<1.46**2&&groundKind(xx,zz)!=='out')return false;
   }
  }
  const floor=Math.min(rawHeight(x,z),...outline.map(q=>rawHeight(...q)));
  const level=floor-(kind==='flow'?.46:.29);
  const bubbles=P(...Array.from({length:kind==='flow'?11:3},()=>{
   const r=.77*Math.sqrt(rng()),a=rng()*2*Math.PI;return project(Math.cos(a)*r,Math.sin(a)*r);
  }));
  const p=Object.freeze({id:key+80+pools.length,x,z,rx,rz,shear,bx,bz,kind,level,outline,radii,skirt,bubbles});
  pools.push(p);bins(poolRows,z-rz*1.43,z+rz*1.43,p);
  return true;
 }
 function mappedAt(x,z){
  const ground=groundKind(x,z);
  return ground!=='out'?ground:poolAt(x,z)?'water':'out';
 }
 function surface(x,z){
  return x<bounds[0]||x>bounds[1]||z<bounds[2]||z>bounds[3]?'out':mappedAt(x,z);
 }
 function gradePool(x,z){
  const base=rawHeight(x,z),pool=poolAt(x,z,true);
  if(!pool)return base;
  const {p,radial}=pool;
  // The simulator pays the normal hazard penalty at contact. Geometry
  // sits just below the molten surface, with a bank rising through its
  // rim. This keeps painted turf, rolling contact and the art in sync.
  const bed=p.level-(p.kind==='flow'?.36:.29);
  return radial<=1.03?bed:mix(bed,base,ease((radial-1.03)/(p.skirt-1.03)));
 }
 function height(x,z){
  const near=pads.get(Math.floor(z/12));
  if(near)for(const p of near){
   const u=Math.abs(x-p.x)-p.w/2,v=Math.abs(z-p.z)-p.d/2;
   if(u<=0&&v<=0)return p.y;
   if(u<p.skirt&&v<p.skirt){
    const dist=Math.hypot(Math.max(0,u),Math.max(0,v));
    if(dist<p.skirt)return mix(p.y,gradePool(x,z),ease(dist/p.skirt));
   }
  }
  return gradePool(x,z);
 }
 function addProp(kind,x,z,scale=1){
  const [ww,dd,hh]=SIZES[kind],w=ww*scale,d=dd*scale,height=hh*scale,s=1.28;
  if(x-w/2-s<bounds[0]+1||x+w/2+s>bounds[1]-1||z-d/2-s<bounds[2]+1||z+d/2+s>bounds[3]-1||
   props.some(p=>Math.abs(p.x-x)<(p.w+w)/2+p.skirt+s&&Math.abs(p.z-z)<(p.d+d)/2+p.skirt+s))return false;
  const nx=Math.ceil((w+2*s)/.65),nz=Math.ceil((d+2*s)/.65);
  for(let j=0;j<=nz;j++)for(let k=0;k<=nx;k++){
   const xx=x+(w+2*s)*(k/nx-.5),zz=z+(d+2*s)*(j/nz-.5);
   if(groundKind(xx,zz)!=='out'||poolAt(xx,zz,true))return false;
  }
  const p=Object.freeze({id:key+155+props.length,kind,x,z,w,d,height,y:rawHeight(x,z),yaw:rng()<.5?0:Math.PI,skirt:s});
  props.push(p);bins(pads,z-d/2-s,z+d/2+s,p);
  if(kind==='fissure')vents.push(Object.freeze({x,z,y:p.y+.22,size:1.15*scale}));
  return true;
 }
 // Broad lava reaches run beside, never across, the narrow grass.
 // Most holes have one close reach near the opening camera and several
 // smaller pools stepping along both banks at different depths.
 for(const [j,t] of (par===3?[.20,.69]:[.16,.49,.79]).entries()){
  const z=stations(t),s=j%2?-side:side,rz=par===3?17+j*4:20+j*4,rx=10+(i+j)%4*1.75;
  const shear=(fairway(z+rz*.75)-fairway(z-rz*.75))/(rz*1.5);
  for(const extra of [23,29,38,47]){
   if(addPool(fairway(z)+s*(halfWidth(z)+rx+extra),z,rx,rz,shear,'flow'))break;
  }
 }
 for(let j=0;j<(par===3?28:43);j++){
  const z=stations(.02+.99*rng())+(rng()-.5)*8,s=j%2?-side:side;
  const rx=2.3+4.0*rng(),rz=2.55+5.8*rng(),offset=11+31*rng();
  addPool(fairway(z)+s*(halfWidth(z)+rx+offset),z,rx,rz,(rng()-.5)*.49,'pocket');
 }
 // Blackened trunks lead into a basin of basalt columns and obsidian.
 // Foreground silhouettes are explicitly routed out of playable turf.
 const motifs=['snag','basalt','cinder','obsidian','stump','fissure'];
 for(const [j,kind] of ['snag','stump','basalt','fissure','obsidian','snag','cinder','stump'].entries()){
  const z=start+5+j*4.6,s=j%2?-side:side;
  for(const extra of [12,16,21,29,40]){
   if(addProp(kind,fairway(z)+s*(halfWidth(z)+extra),z,.9+rng()*.32))break;
  }
 }
 for(let j=0;j<(par===3?51:87);j++){
  const z=stations(-.09+1.23*rng()),s=j%2?-1:1,offset=10+53*rng();
  const kind=motifs[(j+sector)%motifs.length];
  const scale=kind==='basalt'||kind==='obsidian'?.7+rng()*1.28:.67+rng()*.69;
  addProp(kind,fairway(z)+s*(halfWidth(z)+offset),z,scale);
 }
 const ring=(e,distort=false)=>Array.from({length:48},(_,j)=>{
  const a=j*Math.PI/24,k=distort?sandWave(a):1;
  return P(e[0]+e[2]*k*Math.cos(a),e[1]+e[3]*k*Math.sin(a));
 });
 const band=(extra,rounded)=>{
  let z0=start+8,z1=end-6;
  if(rounded){
   const cap=(centre,s)=>{
    let a=0,b=20;
    for(let j=0;j<20;j++){const m=(a+b)*.5;if(m<halfWidth(centre+s*m)+extra)a=m;else b=m;}
    return centre+s*(a+b)*.5;
   };
   z0=cap(start,-1);z1=cap(end,1);
  }
  const count=Math.ceil((z1-z0)/1.4),rows=Array.from({length:count+1},(_,j)=>mix(z0,z1,j/count));
  const radius=z=>rounded?Math.sqrt(Math.max(0,(halfWidth(z)+extra)**2-Math.max(0,start-z,z-end)**2)):halfWidth(z);
  return [-1,1].flatMap((s,j)=>(j?[...rows].reverse():rows).map(z=>P(fairway(z)+s*radius(z),z)));
 };
 const polygons=P(poly(key+1,'scrub',band(5.9,true)),poly(key+2,'rough',band(2.55,true)),
  poly(key+3,'fairway',band(0,false)),poly(key+4,'tee',ring(pad)),poly(key+5,'green',ring(green)),
  ...bunkers.map((b,j)=>poly(key+12+j,'sand',ring(b,true))));
 const scenery=Object.freeze({points:P(),polygons,lines:P()});
 return Object.freeze({number:n,name,par,length,bearing:(258+i*28)%360,theme:'ragnarok',district,
  tee,pin,route,bounds,mapBounds:bounds,teeElevation:0,hasBurn:false,seaLevel:null,surveyResolution:null,terrainMode:'modeled',
  fairway,height,surveyHeight:height,sceneryHeight:height,surface,mappedAt,worldAt:(x,z)=>[x+n*1000,z],
  lavaPools:P(...pools),volcanicProps:P(...props),emberVents:P(...vents),bunkers:P(...bunkers),
  scenery:()=>scenery,sceneryPoints:()=>scenery.points});
}
let holes;
export function createRagnarok(meta={}){
 return Object.freeze({...meta,id:RAGNAROK_ID,name:meta.name??'Ragnarök',terrainMode:'modeled',
  holes:holes??=P(...CARD.map(buildHole)),credits:P('Original Ragnarök routing and volcanic environment')});
}
