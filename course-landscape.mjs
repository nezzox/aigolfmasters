import {paradeCourse} from './parade-profiles.mjs';
import {COPPER_SPIRES_ID} from './courses/copper-spires.mjs';
import {HANGAR_ID,POLAR_ID} from './courses/creative-venues.mjs';
import {drawElderwild} from './elderwild-art.mjs';
import {drawGranvikScenery} from './granvik-art.mjs';
import {drawSakuraTree,drawSakuraProps} from './sakura-art.mjs';
import {SAKURA_ID} from './courses/sakura-valley.mjs';
import {augustaCreekLevel,subdivideWater} from './augusta-12-art.mjs';
import {terrainPath,teeMarker,localCourseProps,footprintRoof} from './course-scenics.mjs';
import {architectureFacade,architecturePalette,footprintArea} from './course-architecture.mjs';
import {joinedStreamQuads} from './shore-detail.mjs';
/** Visual interpretation of survey-backed courses. Playing features are source
 * geometry. Habitat distribution, building heights/rooflines, materials and
 * surface motion are models, not surveyed trees or architectural drawings.
 * https://tpc.com/sawgrass/the-players-stadium-course/
 * https://gdi.dubaigolf.com/egc/golf/courses-and-academy/the-majlis-course/
 * https://www.royalmelbourne.com.au/courses/the-west-course/
 * https://www.royalmelbourne.com.au/heathland/
 * https://shop.masters.com/details.aspx?cat=24&pn=MSTRI096
 */
import {roofTriangles} from './pebble-world.mjs';
import {flightTreeEnvelope} from './course-flight.mjs';
import {TURNBERRY_LIGHT_GRID} from './course-registry.mjs';
import {crownUV,treeFinish,regionalUnderstory,roundedTimber,crownHabit,grownCrown} from './vegetation.mjs';

const ids={
 'lantern-district':'lantern-city','ashfall-county':'ashfall','ragnarok':'ragnarok',
 [COPPER_SPIRES_ID]:'desert-canyon',[HANGAR_ID]:'hangar',[POLAR_ID]:'polar','elderwild-highlands':'elderwild',[SAKURA_ID]:'sakura','granvik-golf-club':'nordic','ullna-golf-cc':'nordic',
 'abu-dhabi-national':'desert','emirates-majlis':'desert','royal-melbourne-west':'sandbelt',
 'tpc-sawgrass-stadium':'wetland','augusta-national':'georgia','bethpage-black':'northeast',
 'pine-valley':'sandhills','pinehurst-no-2':'sandhills','oakmont':'open-park','ulriksdals-gk':'open-park',
 'shinnecock-hills':'links','carnoustie-championship':'links','prestwick':'links',
 'royal-county-down':'links','turnberry-ailsa':'links','cape-kidnappers':'cliffs',
 'torrey-pines-south':'cliffs','valderrama':'iberian','wentworth-west':'northeast'
};
const profiles=Object.freeze({
 ragnarok:{code:19,rough:[.319,.343,.215],heavy:[.277,.265,.208],sand:[.578,.491,.425],grass:[.364,.468,.231],wild:'none',bed:'arid',treeCap:0},
 ashfall:{code:18,rough:[.455,.421,.291],heavy:[.442,.367,.265],sand:[.747,.655,.489],grass:[.352,.428,.225],wild:'none',bed:'arid',treeCap:0},
 'lantern-city':{code:17,rough:[.270,.407,.275],heavy:[.225,.339,.251],sand:[.805,.704,.546],grass:[.32,.48,.29],wild:'none',bed:'open',treeCap:0},
 'desert-canyon':{code:16,rough:[.461,.461,.269],heavy:[.565,.444,.285],sand:[.891,.705,.465],grass:[.322,.482,.207],wild:'none',bed:'arid',treeCap:0},
 hangar:{code:15,rough:[.204,.352,.269],heavy:[.133,.239,.211],sand:[.739,.683,.587],grass:[.304,.475,.314],wild:'none',bed:'open',treeCap:0},
 polar:{code:14,rough:[.315,.490,.443],heavy:[.211,.369,.363],sand:[.763,.779,.730],grass:[.345,.491,.401],wild:'none',bed:'open',treeCap:0},
 elderwild:{code:13,rough:[.295,.416,.254],heavy:[.217,.331,.222],sand:[.807,.755,.650],grass:[.303,.449,.235],wild:'pine',bed:'wood',treeCap:188},
 nordic:{code:13,rough:[.344,.425,.255],heavy:[.255,.345,.216],sand:[.86,.80,.66],grass:[.330,.455,.241],wild:'pine',bed:'wood',treeCap:106},
 sakura:{code:12,rough:[.332,.435,.249],heavy:[.255,.373,.205],sand:[.934,.864,.716],grass:[.305,.472,.218],wild:'sakura',bed:'wood',treeCap:100},
 desert:{code:1,rough:[.646,.572,.431],heavy:[.612,.554,.408],sand:[.863,.766,.608],grass:[.322,.428,.221],wild:'palm',bed:'arid',treeCap:146},
 sandbelt:{code:2,rough:[.460,.430,.315],heavy:[.368,.403,.305],sand:[.850,.798,.692],grass:[.326,.404,.205],wild:'gum',bed:'heath',treeCap:150},
 wetland:{code:3,rough:[.325,.418,.213],heavy:[.300,.384,.215],sand:[.848,.807,.720],grass:[.301,.427,.207],wild:'live-oak',bed:'wet',treeCap:150},
 georgia:{code:4,rough:[.369,.438,.236],heavy:[.283,.355,.183],sand:[.920,.893,.815],grass:[.287,.426,.205],wild:'pine',bed:'wood',treeCap:175},
 northeast:{code:5,rough:[.360,.413,.225],heavy:[.302,.355,.203],sand:[.848,.799,.692],grass:[.313,.417,.218],wild:'oak',bed:'wood',treeCap:169},
 sandhills:{code:6,rough:[.500,.455,.338],heavy:[.429,.416,.304],sand:[.814,.759,.647],grass:[.340,.432,.222],wild:'pine',bed:'wiregrass',treeCap:166},
 'open-park':{code:7,rough:[.404,.445,.255],heavy:[.365,.401,.225],sand:[.844,.790,.682],grass:[.334,.428,.218],wild:'oak',bed:'open',treeCap:64},
 links:{code:8,rough:[.425,.410,.229],heavy:[.435,.415,.239],sand:[.807,.725,.544],grass:[.329,.405,.201],wild:'hawthorn',bed:'heath',treeCap:52},
 cliffs:{code:9,rough:[.387,.427,.237],heavy:[.360,.397,.222],sand:[.837,.790,.686],grass:[.342,.438,.230],wild:'cypress',bed:'heath',treeCap:110},
 iberian:{code:10,rough:[.438,.451,.279],heavy:[.357,.404,.264],sand:[.820,.769,.665],grass:[.337,.435,.229],wild:'cork-oak',bed:'heath',treeCap:156},
});
const paradeLand=Object.fromEntries(['zephyr-crown','mycelium-deep','meridian-works','verdigris-basin'].map(id=>{
 const p=paradeCourse(id);return [id,{code:p.code,rough:p.rough,heavy:p.heavy,sand:p.sand,grass:p.turf,wild:'none',bed:'open',treeCap:0}];
}));
export function landscapeProfile(id){return Object.hasOwn(paradeLand,id)?paradeLand[id]:profiles[ids[id]??'northeast'];}
const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const norm=a=>a.map(v=>v/(Math.hypot(...a)||1));
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const len=(a,b)=>Math.hypot(...sub(a,b));
const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const shade=(color,value)=>color.map(v=>clamp(v*value));
const TAU=Math.PI*2;
const inset=new Set(['tee','fairway','green','short-grass','sand','water','building']);
function random(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296;};}
const extents=r=>r.reduce(([a,b,c,d],[x,z])=>[Math.min(a,x),Math.max(b,x),Math.min(c,z),Math.max(d,z)],[Infinity,-Infinity,Infinity,-Infinity]);
function distanceSquared(r,x,z,limit=Infinity){
 let min=limit;
 for(let i=0,j=r.length-1;i<r.length;j=i++){
   const [a,b]=r[j],[c,d]=r[i];
   const dx=Math.max(0,Math.min(a,c)-x,x-Math.max(a,c)),dz=Math.max(0,Math.min(b,d)-z,z-Math.max(b,d));
   if(dx*dx+dz*dz>=min)continue;
   const u=c-a,v=d-b,t=clamp(((x-a)*u+(z-b)*v)/(u*u+v*v||1));
   min=Math.min(min,(x-a-u*t)**2+(z-b-v*t)**2);
 }
 return min;
}
// Signed bank lookups needed by the small tiles are local, even on a
// 500-vertex lake. Keep the polygon's original ray-crossing convention.
function bankIndex(rings){
 const strips=new Map(),edges=new Map(),row=8,cell=6,max=3.25;
 const add=(map,key,e)=>{
  let list=map.get(key);
  if(!list)map.set(key,list=[]);
  list.push(e);
 };
 for(const ring of rings)for(let i=0;i<ring.length;i++){
  const [ax,az]=ring[i],[bx,bz]=ring[(i+1)%ring.length],u=bx-ax,v=bz-az;
  const e={ax,az,bx,bz,u,v,len:u*u+v*v};
  if(v!==0)for(let j=Math.floor(Math.min(az,bz)/row);j<=Math.floor(Math.max(az,bz)/row);j++)add(strips,j,e);
  for(let j=Math.floor((Math.min(az,bz)-max)/cell);j<=Math.floor((Math.max(az,bz)+max)/cell);j++)
  for(let k=Math.floor((Math.min(ax,bx)-max)/cell);k<=Math.floor((Math.max(ax,bx)+max)/cell);k++)add(edges,j+':'+k,e);
 }
 return {
  within(x,z){
   const list=strips.get(Math.floor(z/row));
   if(!list)return false;
   let inside=false;
   for(const {ax,az,bz,u,v} of list)
    if((az>z)!==(bz>z)&&x<ax+u*(z-az)/v)inside=!inside;
   return inside;
  },
  distance(x,z,maxDistance){
   const list=edges.get(Math.floor(z/cell)+':'+Math.floor(x/cell));
   let min=maxDistance*maxDistance;
   if(list)for(const {ax,az,u,v,len} of list){
    const t=clamp(((x-ax)*u+(z-az)*v)/(len||1));
    min=Math.min(min,(x-ax-u*t)**2+(z-az-v*t)**2);
   }
   return Math.sqrt(min);
  }
 };
}
const pondCache=new WeakMap();
export function makeWaterTable(h,ground){
 const scenery=h.scenery();
 if(pondCache.has(scenery))return pondCache.get(scenery);
 const ponds=[];
 for(const p of scenery.polygons){
   if(p.kind!=='water')continue;
   const [x0,x1,z0,z1]=extents(p.outline),spanX=x1-x0,spanZ=z1-z0;
   if(spanX*spanZ<12)continue;
   const bankLookup=bankIndex([p.outline,...p.holes]),{within}=bankLookup;
   const test=(x,z)=>within(x,z)&&Math.min(distanceSquared(p.outline,x,z),...p.holes.map(r=>distanceSquared(r,x,z)))>4.0;
   const heights=[],bank=[],countX=Math.max(2,Math.min(14,Math.ceil(spanX/15))),countZ=Math.max(2,Math.min(14,Math.ceil(spanZ/15)));
   for(let j=0;j<countZ;j++)for(let i=0;i<countX;i++){
     const x=x0+(i+.50)*spanX/countX,z=z0+(j+.50)*spanZ/countZ;
     if(!test(x,z))continue;
     const value=h.surveyHeight?.(x,z);if(Number.isFinite(value))heights.push(value);
   }
   for(const [x,z] of p.outline.filter((_,i)=>!(i%3))){
    const y=h.surveyHeight?.(x,z)??ground(x,z);if(Number.isFinite(y))bank.push(y);
   }
   // The interior median / representative bank estimates a waterline, not a
   // dam. Cap it at the lowest retaining shoreline (including islands), so
   // real lows in the terrain cannot expose the underside of a flat lake.
   // Sample line segments, not just vertices: a long mapped edge can cross
   // a trough which is absent at either of its endpoints.
   let spill=Infinity;
   for(const ring of [p.outline,...p.holes])for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length],span=len(a,b),steps=Math.max(1,Math.ceil(span/1.6));
    for(let j=0;j<steps;j++){
     const [x,z]=lerp(a,b,j/steps),y=h.sceneryHeight?.(x,z)??ground(x,z);
     if(Number.isFinite(y))spill=Math.min(spill,y);
    }
   }
   const median=heights.sort((a,b)=>a-b)[heights.length>>1];
   const q=bank.sort((a,b)=>a-b)[Math.floor(bank.length*.23)];
   if(!Number.isFinite(median)&&!Number.isFinite(q))continue;
   const isModeled=h.terrainMode==='modeled';
   const raw=isModeled?(q??median)-.34:median??q-.22;
   const level=Math.min(raw+.052,spill-.12);
   const bedY=(x,z,y,rounded=false,waterline=level)=>{
    // The dry shoulder stays intact. The fine shore mesh follows a short
    // inward roll into the bed, instead of hiding metres of mapped water
    // beneath coarse ground facets.
    const bottom=waterline-.175;
    if(y<=bottom)return y;
    const blend=rounded?.56+.88*clamp(y-waterline-.30,0,2.8):.50+.32*clamp(y-level-.30,0,2.1);
    const pad=.10,t=clamp((bankLookup.distance(x,z,pad+blend)-pad)/blend);
    return y+(bottom-y)*t*t*(3-2*t);
   };
   ponds.push({...p,bounds:[x0,x1,z0,z1],within,level,bedY});
 }
 const tiles=new Map(),cell=34;
 for(const p of ponds){
   const [x0,x1,z0,z1]=p.bounds;
   for(let x=Math.floor(x0/cell);x<=Math.floor(x1/cell);x++)for(let z=Math.floor(z0/cell);z<=Math.floor(z1/cell);z++){
     const key=x+':'+z;
     if(!tiles.has(key))tiles.set(key,[]);
     tiles.get(key).push(p);
   }
 }
 const lakeAt=(x,z)=>{
   const list=tiles.get(Math.floor(x/cell)+':'+Math.floor(z/cell))??[];
   return list.find(p=>x>=p.bounds[0]&&x<=p.bounds[1]&&z>=p.bounds[2]&&z<=p.bounds[3]&&p.within(x,z))??null;
 };
 const result={ponds,lakeAt};pondCache.set(scenery,result);
 return result;
}

function species(env,tag,seed){
 const r=random(seed),wild=env.wild;
 if(/palm|phoenix/i.test(tag??''))return 'palm';
 if(/pine|pinus/i.test(tag??''))return 'pine';
 if(/birch|betula/i.test(tag??''))return 'birch';
 if(env===profiles.elderwild&&tag==='oak')return 'oak';
 if(wild==='sakura')return 'sakura';
 if(/eucalypt/i.test(tag??''))return 'gum';
 if(wild==='pine'&&r()<.23)return 'oak';
 if(wild==='live-oak'&&r()<.45)return 'pine';
 if(wild==='cypress'&&r()<.29)return 'pine';
 return wild;
}
function tall(kind,seed){
 const r=random(seed^38125);
 return kind==='birch'?8.1+7.0*r():kind==='sakura'?5.5+5.0*r():kind==='palm'?5.0+7.6*r():kind==='pine'?12.4+9.6*r():kind==='gum'?7.9+10.6*r():kind==='hawthorn'?2.9+3.3*r():kind==='cork-oak'?5.9+6.6*r():kind==='cypress'?6.9+6.1*r():6.7+8.8*r();
}
function distanceToRoute(h,x,z){
 const line=h.route??[h.tee,h.pin];
 return Math.min(...line.slice(1).map(([b,d],i)=>{
    const [a,c]=line[i],u=b-a,v=d-c,t=clamp(((x-a)*u+(z-c)*v)/(u*u+v*v||1));
    return Math.hypot(x-a-u*t,z-c-v*t);
 }));
}
function lineSamples(h){
 const pts=[],line=h.route??[h.tee,h.pin];
 for(let k=1;k<line.length;k++){
  const a=line[k-1],b=line[k],N=Math.max(1,Math.min(11,Math.floor(len(a,b)/36)));
  for(let j=0;j<N;j++)pts.push(lerp(a,b,(j+.58)/N));
 }
 return pts;
}
function treeRig(x,z,Y,H,kind,seed){
 const r=random(seed);
 if(kind==='palm'){
  const lean=H*(r()-.47)*.34,twist=(r()-.5)*H*.09;
  return {r,at:t=>[x+lean*t*t,Y+H*t,z+twist*t],R:H*.024};
 }
 const lean=H*(r()-.48)*(kind==='cypress'?.54:.22);
 const scale=kind==='gum'?.018:['hawthorn','cork-oak'].includes(kind)?.038:kind==='pine'?.026:.033;
 return {r,at:t=>[x+lean*t*t,Y+H*t,z+H*.045*Math.sin(t*4.4)],R:H*scale};
}
function sourceTrees(h,env){
 const [x0,x1,z0,z1]=h.bounds;
 return (h.sceneryPoints?.()??h.scenery().points).flatMap(({kind,id,tag,location:[x,z]})=>{
  if(kind!=='tree'||x<x0-32||x>x1+32||z<z0-32||z>z1+32||['water','green','tee','building'].includes(h.mappedAt(x,z)))return [];
  const tree=species(env,tag,id);
  return [{x,z,id,tree,mapped:true,dist:distanceToRoute(h,x,z),H:tall(tree,id)}];
 }).sort((a,b)=>a.dist-b.dist||a.id-b.id).slice(0,env.treeCap);
}
// The renderer and simulation consume the same deterministic mapped and
// inferred-tree placement, without building meshes on the server.
const treePlacementCache=new Map();
export function surveyTrees(h,env=landscapeProfile(h.courseId)){
 const key=h.sceneryPoints??h.scenery;
 if(treePlacementCache.has(key)){
   const cached=treePlacementCache.get(key);
   treePlacementCache.delete(key);treePlacementCache.set(key,cached);
   return cached;
 }
 const [x0,x1,z0,z1]=h.bounds;
 const clear=(x,z,pad)=>[[x-pad,z],[x+pad,z],[x,z-pad],[x,z+pad]].every(p=>!inset.has(h.mappedAt(...p)));
 const inView=(x,z,pad)=>x>=x0-pad&&x<=x1+pad&&z>=z0-pad&&z<=z1+pad;
 const space=h.worldAt;
 const base=space(0,0),ux=sub(space(1,0),base),uz=sub(space(0,1),base);
 const local=(e,n)=>[(e-base[0])*ux[0]+(n-base[1])*ux[1],(e-base[0])*uz[0]+(n-base[1])*uz[1]];
 const [xEmin,xEmax,xNmin,xNmax]=extents([[x0-39,z0-37],[x1+39,z0-37],[x0-39,z1+46],[x1+39,z1+46]].map(p=>space(...p)));
 const mapped=sourceTrees(h,env),trees=[];
 // The creative course has intentionally positioned cherry groves.
 if(h.courseId===SAKURA_ID||['swedish-woodland','elderwild','desert-canyon'].includes(h.theme))return mapped;
 const nearRoute=(x,z)=>distanceToRoute(h,x,z);
 const poles=new Map(),poleSize=5;
 for(const {x,z} of mapped)poles.set(Math.floor(x/poleSize)+':'+Math.floor(z/poleSize),true);
 const step=env.code===1?15:env.code===8?15:10.4;
 const wantsPalms=env.code===1&&mapped.length<30;
 for(let e=Math.floor(xEmin/step);e<=Math.ceil(xEmax/step);e++)for(let n=Math.floor(xNmin/step);n<=Math.ceil(xNmax/step);n++){
   const seed=Math.imul(e+276,186917)+Math.imul(n-425,117737),r=random(seed);
   const [x,z]=local(step*(e+r()),step*(n+r())),key=Math.floor(x/poleSize)+':'+Math.floor(z/poleSize);
   if(!inView(x,z,23)||poles.has(key))continue;
   const area=h.mappedAt(x,z);
   // Forests are filled only in mapped woods. A few decorative oasis palms
   // may grow by the irrigated edge when no source trees were mapped there.
   if(area!=='wood'&&!(wantsPalms&&area==='rough'&&r()<.36&&nearRoute(x,z)<48)||!clear(x,z,2.1))continue;
   const tree=species(env,'',seed);trees.push({x,z,id:seed,tree,mapped:false,dist:nearRoute(x,z),H:tall(tree,seed)});
   poles.set(key,true);
 }
 trees.sort((a,b)=>a.dist-b.dist||a.id-b.id);
 const placement=mapped.concat(trees.slice(0,env.treeCap-mapped.length));
 treePlacementCache.set(key,placement);
 if(treePlacementCache.size>16)treePlacementCache.delete(treePlacementCache.keys().next().value);
 return placement;
}

/** Tight tapered cores follow the rendered trunk. An inset leaf mass can
 * shed ball speed, but is not a solid extension of the bark. */
function surveyTreeShapes(h,groundHeight,trees){
 return trees.map(({x,z,id,tree,H,mapped})=>{
  const Y=groundHeight(x,z),{at,R}=treeRig(x,z,Y,H,tree,id);
  const ts=tree==='palm'?[-.02,.16,.34,.54,.73,.92,1.005]:[-.018,.16,.34,.52,.70,.85,.96];
  const points=ts.map(at),endpoint=at(.36);
  const taper=t=>tree==='palm'?1.04-.37*t:.98-.81*t;
  const palm=tree==='palm',pine=tree==='pine',centre=at(palm?1.055:pine?.74:.70);
  const branch=H*(palm?.155:pine?.17:.245);
  return {id,x,z,mapped,base:Y,top:endpoint[1],topX:endpoint[0],topZ:endpoint[2],radius:R*.49,
    segments:points.slice(1).map((to,i)=>({from:points[i],to,radius:R*taper(ts[i+1])})),
    crowns:[{centre,radii:[branch,H*(palm?.12:pine?.225:.17),branch],resistance:palm?.31:pine?.45:.40}]};
 });
}
export function mappedTreeTrunks(h,groundHeight){
 if(typeof h.scenery!=='function')return [];
 return surveyTreeShapes(h,groundHeight,sourceTrees(h,landscapeProfile(h.courseId)));
}
export function surveyTreeCollision(h,groundHeight){
 if(typeof h.scenery!=='function')return [];
 return surveyTreeShapes(h,groundHeight,surveyTrees(h));
}

export function buildSurveyWorld({tri,quad,box,bar,groundHeight,h,MAT,lakes=makeWaterTable(h,groundHeight),replaced,augustaReference=false,waterlines,shoreFinish}){
 const omit={building:[],tree:[]};
 const built=[],teeMarks=[],foliage=[],water=[],flightTrees=[],bankShale=[];
 const shape=h.scenery(),env=landscapeProfile(h.courseId),{rough,sand,wild,bed}=env;
 const [x0,x1,z0,z1]=h.bounds;
 const at=(x,z,d=0)=>[x,groundHeight(x,z)+d,z];
 const xz=(x,z,y)=>[x,y,z];
 const clear=(x,z,pad=1.1)=>[[x,z],[x-pad,z],[x+pad,z],[x,z-pad],[x,z+pad]].every(p=>!inset.has(h.mappedAt(...p)));
 const inView=(x,z,pad=0)=>x>=x0-pad&&x<=x1+pad&&z>=z0-pad&&z<=z1+pad;
 const space=h.worldAt;
 const base=space(0,0),ux=sub(space(1,0),base),uz=sub(space(0,1),base);
 const local=(e,n)=>[(e-base[0])*ux[0]+(n-base[1])*ux[1],(e-base[0])*uz[0]+(n-base[1])*uz[1]];
 function tube(arr,a,b,ra,rb,color,material,sides=6){
   const d=norm(sub(b,a)),u=norm(cross(d,Math.abs(d[1])>.9?[1,0,0]:[0,1,0])),v=cross(d,u);
   const p=(o,R,j)=>o.map((q,i)=>q+R*(Math.cos(j*TAU/sides)*u[i]+Math.sin(j*TAU/sides)*v[i]));
   for(let i=0;i<sides;i++)quad(arr,shade(color,.87+i%4*.075),material,p(a,ra,i),p(a,ra,i+1),p(b,rb,i+1),p(b,rb,i));
 }
 function sprig([x,y,z],width,height,a,tone,material,lean=0,variant=null){
   const dx=Math.cos(a)*width,dz=Math.sin(a)*width;
   const A=[x-dx,y,z-dz],B=[x+dx,y,z+dz],C=[x+dx+lean,y+height,z+dz+lean*.53],D=[x-dx+lean,y+height,z-dz+lean*.53];
   // Out-of-play can mean land on an island or empty sky between islands.
   // Skip unsupported cards without reseeding the vegetation on dry ground.
   if(h.voidAt&&[A,B,C,D].some(([u,,v])=>h.voidAt(u,v)))return;
   const flip=variant!==null&&Math.sin(a*23)>.05;
   const lo=variant===null?0:crownUV(variant,Number(flip)),hi=variant===null?1:crownUV(variant,Number(!flip));
   foliage.push(...A,lo,1,tone,material,...B,hi,1,tone,material,...C,hi,0,tone,material,
                ...A,lo,1,tone,material,...C,hi,0,tone,material,...D,lo,0,tone,material);
 }
 // Put small irregular slabs on the wet side only. These are rendered
 // in the original scenic batch, never in the ground or collision inputs.
 let bankDetails=0;
 function addBankShale(lake,waterline){
   if(h.terrainMode==='modeled'&&env.code===1)return;
   const seed=random(h.number*1319+lake.outline.length*163);
   const max=26;
   for(const ring of [lake.outline,...lake.holes])for(let i=0;i<ring.length&&bankDetails<max;i++){
     const a=ring[i],b=ring[(i+1)%ring.length],span=len(a,b);
     if(span<1.6)continue;
     const count=Math.ceil(span/4.2),dx=(b[0]-a[0])/span,dz=(b[1]-a[1])/span;
     for(let j=0;j<count&&bankDetails<max;j++){
       if(seed()>.62)continue;
       const [x,z]=lerp(a,b,(j+.18+seed()*.64)/count);
       if(len([x,z],h.pin)>58||h.courseId==='tpc-sawgrass-stadium'&&h.number===17&&len([x,z],h.pin)<33)continue;
       const side=lake.within(x-dz*.32,z+dx*.32)?1:-1,nx=-dz*side,nz=dx*side;
       const level=waterline?waterline(x,z):lake.level;
       const dry=h.sceneryHeight?.(x-nx*.38,z-nz*.38)??groundHeight(x-nx*.38,z-nz*.38);
       if(dry-level<.24||dry-level>1.85)continue;
       const cx=x+nx*.65,cz=z+nz*.65,w=.24+.50*seed(),d=.16+.18*seed(),rise=.07+.30*seed();
       const base=Array.from({length:6},(_,k)=>{
         const angle=k*TAU/6,u=Math.cos(angle)*w,v=Math.sin(angle)*d;
         return [cx+dx*u+nx*v,cz+dz*u+nz*v];
       });
       if(!base.every(([u,v])=>lake.within(u,v)))continue;
       const high=base.map(([u,v])=>[cx+(u-cx)*.74,level+rise*(.62+seed()*.49),cz+(v-cz)*.74]);
       const low=base.map(([u,v])=>[u,level-.08,v]);
       const palette=shade(shoreFinish.edge,.81+seed()*.36);
       for(let k=0;k<6;k++){
         const q=(k+1)%6;quad(bankShale,palette,MAT.coastalRock,low[k],low[q],high[q],high[k]);
         if(k>0&&k<5)tri(bankShale,shade(palette,1.17),MAT.coastalRock,high[0],high[k],high[q]);
       }
       bankDetails++;
     }
   }
 }
 function extraWater(){
   for(const lake of lakes.ponds){
    const y=lake.level;
    const geometry=roofTriangles(lake.outline,lake.holes);
    // Keep islands and peninsulas above water. Analytic waves are only a
    // material; mapped pond boundaries are real vector polygons.
    const creek=augustaReference&&lake.within(2,135);
    const waterline=creek?(x,z)=>augustaCreekLevel(y,x,z):waterlines?.get(lake);
    const vertex=([x,z])=>[x,waterline?waterline(x,z):y,z];
    const emit=(a,b,c)=>tri(water,[.245,.346,.332],MAT.pond,vertex(a),vertex(b),vertex(c));
    // Bound the detailed mesh: smaller inland ponds reach a short
    // wave-bank transition at 2-3 subdivisions; Augusta keeps its proof.
    const level=creek?4:waterline?geometry.length<=235?3:2:0;
    for(const [a,b,c] of geometry)if(level)subdivideWater(a,b,c,level,emit);else emit(a,b,c);
    if(shoreFinish&&!creek)addBankShale(lake,waterline);
    if(h.courseId==='tpc-sawgrass-stadium'&&h.number===17){
     const ring=lake.outline,center=h.pin;
     // Low timbers inspired by the documented bulkhead. Only install beside
     // the mapped island, not across the path or around the whole lake.
     for(const chain of [ring,...lake.holes])for(let i=0;i<chain.length;i++){
      const a=chain[i],b=chain[(i+1)%chain.length],p=lerp(a,b,.5);
      if(len(p,center)>33||len(a,b)>13||len(a,b)<.16||groundHeight(...p)-y>2.65)continue;
      const A=xz(...a,Math.max(y+.17,Math.min(y+1.15,groundHeight(...a)+.15)));
      const B=xz(...b,Math.max(y+.17,Math.min(y+1.15,groundHeight(...b)+.15)));
      const pad=[.328,.252,.175];
      quad(built,pad,MAT.bark,xz(...a,y-.12),xz(...b,y-.12),B,A);
      tube(built,A,B,.09,.08,shade(pad,1.26),MAT.bark,5);
      const n=Math.max(1,Math.ceil(len(a,b)/1.8));
      for(let j=0;j<n;j++){
       const p=lerp(A,B,j/n);tube(built,[p[0],y-.15,p[2]],[p[0],p[1]+.075,p[2]],.084,.078,shade(pad,.86),MAT.bark,5);
      }
     }
    }
   }
 }
 extraWater();
 if(h.stream){
  for(const {segments} of h.stream.chains)
  for(const corners of joinedStreamQuads(segments,h.stream.halfWidth))quad(water,[.256,.349,.32],MAT.pond,...corners);
 }
 const noRoute=new Set(['green','tee','sand','building','water']);
 for(const path of shape.lines){
   if(h.stream?.chains.some(s=>s.id===path.id))continue;
   const {kind,chain}=path;
   if(kind==='cartpath'){
    terrainPath({chain,code:env.code,ground:groundHeight,
      allowed:(x,z)=>inView(x,z,40)&&!noRoute.has(h.mappedAt(x,z)),quad,built,MAT,seed:path.id});
    continue;
   }
   if(!['stream','ditch','canal','river'].includes(kind))continue;
   for(let i=1;i<chain.length;i++){
    const a=chain[i-1],b=chain[i],d=len(a,b);
    if(d<.09||d>90)continue;
    const m=kind==='river'?1.5:kind==='canal'?1.15:kind==='stream'?.65:.40;
    const x=(b[1]-a[1])/d*m,z=(a[0]-b[0])/d*m;
    const n=Math.ceil(d/2.5);
    for(let j=0;j<n;j++){
      const p=lerp(a,b,j/n),q=lerp(a,b,(j+1)/n),v=lerp(p,q,.5);
      if(!inView(...v,40)||noRoute.has(h.mappedAt(...v)))continue;
      const P=[at(p[0]+x,p[1]+z,.032),at(p[0]-x,p[1]-z,.032),at(q[0]-x,q[1]-z,.032),at(q[0]+x,q[1]+z,.032)];
      quad(water,[.303,.363,.308],MAT.pond,...P);
    }
   }
 }
 // The two custom forms are tied to the source-named footprint, not
 // invented landmarks. Architectural shape is illustrative, referencing the
 // operator photos; no images or models of the real buildings are shipped.
 function clubLandmark(p){
   const falcon=h.courseId==='abu-dhabi-national'&&p.id===91207505;
   const majlis=h.courseId==='emirates-majlis'&&p.id===359502861;
   if(!falcon&&!majlis)return false;
   const world=h.worldAt(0,0),xAxis=sub(h.worldAt(1,0),world),zAxis=sub(h.worldAt(0,1),world);
   const v=falcon?[-.47,-.88]:[.99,-.10];
   const front=norm([v[0]*xAxis[0]+v[1]*xAxis[1],v[0]*zAxis[0]+v[1]*zAxis[1]]);
   const across=[-front[1],front[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
   const sh=p.outline.map(q=>[dot(q,across),dot(q,front)]),[s0,s1,f0,f1]=extents(sh);
   const centre=[(s0+s1)*.5*across[0]+(f0+f1)*.5*front[0],(s0+s1)*.5*across[1]+(f0+f1)*.5*front[1]];
   if(!inView(...centre,109))return true;
   const origin=groundHeight(...centre);
   const W=(s1-s0)*.5,D=(f1-f0)*.5;
   const P=(u,y,v)=>[centre[0]+u*W*across[0]+v*D*front[0],origin+y,centre[1]+u*W*across[1]+v*D*front[1]];
   const lime=[.822,.774,.667],canvas=[.902,.877,.798],shadedGlass=[.173,.336,.349];
   const base=falcon?2.54:1.55;
   for(let i=0;i<p.outline.length;i++){
    const a=p.outline[i],b=p.outline[(i+1)%p.outline.length];
    quad(built,lime,MAT.stone,xz(...a,groundHeight(...a)-.20),xz(...b,groundHeight(...b)-.20),xz(...b,origin+base),xz(...a,origin+base));
   }
   for(const a of roofTriangles(p.outline,p.holes))tri(built,lime,MAT.stone,...a.map(v=>xz(...v,origin+base)));
   if(falcon){
     // Outstretched wings, tea-green glass and warm travertine cornices.
     const band=[[.05,9.45],[.31,11.52],[.49,12.55],[.73,10.15],[.96,7.19]];
     for(const side of [-1,1])for(let i=1;i<band.length;i++){
       const [p,h0]=band[i-1],[q,h1]=band[i],a=side*p,b=side*q;
       const back=x=>-.48+.29*x,facade=x=>.51-.25*x;
       const fa=facade(p),fb=facade(q);
       quad(built,shade(canvas,1-i*.031),MAT.paint,P(a,h0,fa),P(b,h1,fb),P(b,h1-1.42,back(q)),P(a,h0-1.42,back(p)));
       quad(built,lime,MAT.stone,P(a,base,back(p)),P(b,base,back(q)),P(b,h1-1.47,back(q)),P(a,h0-1.47,back(p)));
       const pieces=Math.max(2,Math.round((q-p)*W/2.34));
       for(let j=0;j<pieces;j++){
         const A=j/pieces,B=(j+1)/pieces,at=(t,y,depth=0)=>P(a+(b-a)*t,y,fa+(fb-fa)*t+depth);
         const yy=t=>h0+(h1-h0)*t;
         quad(built,shade(shadedGlass,.88+.13*(j%4)/3),MAT.glass,at(A,base+.5),at(B,base+.5),at(B,yy(B)-.22),at(A,yy(A)-.22));
         tube(built,at(A,base+.49,.005),at(A,yy(A)-.24,.006),.051,.051,lime,MAT.metal,4);
       }
       tube(built,P(a,h0-.09,fa+.012),P(b,h1-.09,fb+.012),.22,.19,canvas,MAT.paint,5);
       tube(built,P(a,base+.26,fa+.03),P(b,base+.26,fb+.03),.17,.16,lime,MAT.paint,5);
       if(i===band.length-1)
        quad(built,lime,MAT.stone,P(b,base,fb),P(b,base,back(q)),P(b,h1-1.42,back(q)),P(b,h1,fb));
     }
     // The central light tower and rounded entry read as the head and ball
     // from across the lake, without claiming as-built architectural detail.
     for(let k=0;k<8;k++){
       const a=k*TAU/8,b=(k+1)*TAU/8;
       const ball=(q,y,s)=>P(Math.cos(q)*.102*s,y,.55+Math.sin(q)*.183*s);
       quad(built,shade(lime,.91+.11*(k%4)/3),MAT.stone,ball(a,2.4,.72),ball(b,2.4,.72),ball(b,5.1,1),ball(a,5.1,1));
       quad(built,shade(lime,.98+.11*(k%3)/2),MAT.stone,ball(a,5.1,1),ball(b,5.1,1),ball(b,7.3,.57),ball(a,7.3,.57));
     }
     const spine=[[0,6.5],[.13,7.9],[.18,13.3],[.09,15.1],[-.045,14.4],[-.08,11.2]];
     for(const side of [-1,1])for(let k=1;k+1<spine.length;k++){
       const q=i=>P(spine[i][0]*.39,spine[i][1],.36+.19*side*(1-i*.095));
       tri(built,shade(canvas,side===1?1.04:.86),MAT.paint,q(0),q(k),q(k+1));
     }
   }else{
     // Repeated pale peaks over glazed arched tent fronts. Dimensions and
     // counts are modelled; position and outer plinth are source geometry.
     const tents=[[-.69,.06,.24,.43,8.9],[-.30,-.10,.28,.52,11.3],[.16,-.05,.34,.58,13.2],[.62,-.13,.25,.46,9.9],[.80,-.34,.16,.37,7.6]];
     for(const [x,z,r,d,H] of tents){
       const ring=(y,scale,j)=>{const a=j*TAU/12+TAU/24;return P(x+Math.cos(a)*r*scale,y,z+Math.sin(a)*d*scale);};
       for(let i=0;i<12;i++){
         const q=i+1,c=shade(canvas,.85+(i%6)*.026);
         const t=ring(base+.31,1,i),u=ring(base+.31,1,q),v=ring(H*.65,.72,i),w=ring(H*.65,.72,q);
         quad(built,c,MAT.paint,t,u,w,v);
         tri(built,shade(canvas,1.04),MAT.paint,v,w,P(x+.014,H,z-.06));
         const wy=H*.49,g1=ring(base+.53,1.006,i),g2=ring(base+.53,1.006,q),
          g3=ring(wy,.898,i),g4=ring(wy,.898,q);
         const middle=lerp(g3,g4,.5);middle[1]+=H*.072;
         const A=lerp(g1,g2,.15),B=lerp(g1,g2,.85),C=lerp(g3,g4,.77),D=lerp(g3,g4,.23);
         tri(built,shadedGlass,MAT.glass,A,B,middle);
         tri(built,shadedGlass,MAT.glass,A,middle,D);
         tri(built,shadedGlass,MAT.glass,B,C,middle);
       }
       tube(built,P(x+.014,H-.07,z-.06),P(x+.014,H+.48,z-.06),.08,.025,canvas,MAT.metal,4);
     }
   }
   return true;
 }

 let facadeBudget=env.code===1?11600:8200;
 function building(p,bounds,routeDist){
   if(clubLandmark(p))return;
   const a=p.outline,size=footprintArea(a);
   if(size<12||a.length>105)return;
   const centre=[(bounds[0]+bounds[1])*.5,(bounds[2]+bounds[3])*.5],r=random(p.id),past=centre[2]<z0-32||centre[2]>z1+43;
   if(!inView(...centre,55)||routeDist>186||past&&routeDist>67&&r()<.63)return;
   const levels=size>185&&r()>.29?2:1,desert=env.code===1;
   const lowest=a.map(v=>groundHeight(...v)),roofY=Math.max(
    lowest.slice().sort((a,b)=>a-b)[lowest.length>>1]+levels*(desert?2.68:2.49)+.31,Math.max(...lowest)+.47);
   const pStyle=architecturePalette(env.code,h.courseId,p.id);
   const detail=facadeBudget>380&&routeDist<(desert?66:54)?2:facadeBudget>80&&routeDist<(desert?124:106)?1:0;
   const start=built.length;
   architectureFacade({out:built,quad,MAT,outline:a,floor:lowest,eave:roofY,storeys:levels,profile:pStyle,detail,seed:p.id});
   if(detail)facadeBudget-=Math.max(0,(built.length-start)/21-a.length*2);
   footprintRoof({out:built,outline:a,holes:p.holes,tri,quad,triangulate:roofTriangles,MAT,y:roofY,
    code:env.code,color:pStyle.roof,seed:p.id,finish:detail===2||desert&&detail?pStyle.finish:null});
 }
 const builtPolys=shape.polygons.filter(p=>p.kind==='building').map(p=>{
   const b=extents(p.outline),dist=distanceToRoute(h,(b[0]+b[1])*.5,(b[2]+b[3])*.5);
   return {p,b,dist};
 });
 // Nearby scenery receives the bounded detail budget before silhouettes
 // beyond the fairway. Selection does not depend on camera or frame.
 builtPolys.sort((a,b)=>a.dist-b.dist||a.p.id-b.p.id);
 for(const {p,b,dist} of builtPolys){
  const at=built.length;building(p,b,dist);
  if(replaced?.buildingIds.has(p.id)&&built.length>at)omit.building.push([at,built.length]);
 }
 // The Northern Lighthouse Board publishes the Turnberry light's
 // position and 29 m tower. The lantern and masonry are authored art.
 if(h.courseId==='turnberry-ailsa'){
  const [x,z]=local(...TURNBERRY_LIGHT_GRID);
  if(inView(x,z,165)&&h.coastDistance(x,z)>0){
   const y=groundHeight(x,z),axis=d=>[x,y+d,z];
   const chalk=[.91,.889,.806],trim=[.27,.259,.228],metal=[.25,.25,.23],lantern=[.598,.680,.666];
   const round=(lo,hi,r1,r2,color,material=MAT.paint)=>tube(built,axis(lo),axis(hi),r1,r2,color,material,20);
   round(-.55,.65,2.77,2.77,trim,MAT.stone);
   round(.54,23.5,2.55,1.81,chalk);
   round(23.45,24.32,1.81,2.24,chalk);
   round(24.28,24.67,2.37,2.37,trim,MAT.metal);
   round(24.62,27.05,1.54,1.54,lantern,MAT.glass);
   round(26.99,27.26,1.70,1.65,metal,MAT.metal);
   round(27.24,28.96,1.65,.16,metal,MAT.metal);
   const p=(a,r,d)=>[x+Math.cos(a)*r,y+d,z+Math.sin(a)*r];
   for(let j=0;j<20;j++){
    const a=TAU*j/20,b=TAU*(j+1)/20;
    tube(built,p(a,2.19,24.66),p(a,2.19,25.39),.035,.035,metal,MAT.metal,4);
    tube(built,p(a,2.19,25.39),p(b,2.19,25.39),.034,.034,metal,MAT.metal,4);
    if(j%2===0)tube(built,p(a,1.55,24.64),p(a,1.55,27.10),.047,.047,metal,MAT.metal,4);
   }
   for(const [a,d] of [[.27,5.25],[3.42,11.50],[.29,17.35]]){
    const r=2.57-(d/23.5)*.75;
    quad(built,trim,MAT.glass,p(a-.091,r,d-.59),p(a+.091,r,d-.59),p(a+.091,r-.037,d+.59),p(a-.091,r-.037,d+.59));
   }
  }
 }
 for(const x of [h.tee[0]-1.6,h.tee[0]+1.6])
  teeMarker({arr:teeMarks,x,z:h.tee[1],ground:groundHeight,tri,quad,MAT,code:env.code});
 function palm(x,z,seed,H,distance){
   const {r,at:p,R:rad}=treeRig(x,z,groundHeight(x,z),H,'palm',seed);
   const accent=treeFinish('palm',seed),habit=crownHabit('palm',seed),bark=habit.bark;
   roundedTimber(foliage,MAT.bark,Array.from({length:10},(_,i)=>{
    const t=i/9;
    return [p(-.025+1.025*t),rad*(1.11-.42*t+.032*Math.sin(t*56))];
   }),bark,distance<42?12:8,{seed,flare:.092,knurl:.017});
   const top=p(1.005);
   for(let j=0;j<(distance<30?12:10);j++){
    const a=j*2.39996+r()*.33,d=H*(.265+.135*r())*(.86+.25*Math.sin(a+habit.turn)**2)*(j>=10?.78:1),u=Math.cos(a),v=Math.sin(a),s=[-v,u],k=H*(.14+.15*r());
    const w=shade(j%4===0?[.393,.445,.229]:j%3===1?[.194,.380,.203]:[.254,.463,.236],accent.tint);
    const spine=t=>[top[0]+u*d*t,top[1]+k*Math.sin(Math.PI*t)*.72-k*t*t*.61,top[2]+v*d*t];
    // Flat rachis ribbons leave enough vertices for finer leaflets without
    // growing the model or the shadow pass. Weathered tips keep their seed.
    const rib=(t,f)=>{
     const p=spine(t),w=rad*(.16*(1-t)+.014);
     return [p[0]+s[0]*w*f,p[1],p[2]+s[1]*w*f];
    };
    for(const [a,b] of [[0,.44],[.44,1]])quad(foliage,shade(w,.76),MAT.foliage,rib(a,-1),rib(a,1),rib(b,1),rib(b,-1));
    const tint=random(seed^Math.imul(j+22,117737));
    for(let i=0;i<13;i++){
     const t=(i+1)/15,p0=spine(t),p1=spine(t+.046),W=d*.237*(1-t*.59)*(.62+.38*Math.sin(Math.PI*t));
     for(const f of [-1,1]){
       const width=W*(.89+.15*tint()),advance=d*(.125+.09*(1-t));
       const end=[p0[0]+s[0]*width*f+u*advance,p0[1]-width*(.37+.20*t),p0[2]+s[1]*width*f+v*advance];
       const tone=shade(w,.84+tint()*.33);
       if(distance<24&&i%2===0){
        const fold=lerp(p0,end,.49);fold[1]+=width*.13;
        const edge=lerp(p1,end,.53);edge[1]-=width*.027;
        quad(foliage,tone,MAT.foliage,p0,p1,edge,fold);
        tri(foliage,shade(tone,.92),MAT.foliage,fold,edge,end);
       }else tri(foliage,tone,MAT.foliage,p0,p1,end);
     }
    }
    for(let n=0;n<14;n++)r(); // Preserve the established seeded frond layout.
   }
 }
 const placements=surveyTrees(h,env);
 // In dense woods, spend the branch budget on the trees beside play,
 // not on the distant edge of the same stand. Keep all existing trees.
 const distances=placements.filter(t=>t.tree!=='palm').map(t=>t.dist).sort((a,b)=>a-b);
 const mediumRange=Math.min(53,distances[99]??53),nearRange=Math.min(22,distances[43]??22);
 function nativeTree(x,z,seed,H,species,distance){
   const detail=distance<mediumRange,close=distance<nearRange;
   if(species==='palm'){palm(x,z,seed,H,distance);return;}
   const {at:track,R}=treeRig(x,z,groundHeight(x,z),H,species,seed);
   if(species==='sakura'){drawSakuraTree({tri,quad,foliage,MAT,track,H,R,seed,detail:close?2:detail?1:0});return;}
   const mat=species==='pine'||species==='cypress'?MAT.pine:MAT.treeLeaves;
   grownCrown(foliage,MAT.bark,mat,track,H,R,species,seed,close?2:detail?1:0);
 }
 const nearRoute=(x,z)=>distanceToRoute(h,x,z);
 for(const {x,z,id,H,tree,dist} of placements){
  const start=foliage.length;nativeTree(x,z,id,H,tree,dist);
  flightTrees.push(flightTreeEnvelope(foliage,start,x,z));
  if(replaced?.treeIds.has(id))omit.tree.push([start,foliage.length]);
 }
 // Distinct near-ground ecosystems in mapped rough margins. Decorative
 // shrub beds never replace a tee, green, fairway, bunker, path lake or house.
 const scatter=random((h.number??1)*34177+env.code*131);
 const understory={grass:MAT.grassCard,leaf:MAT.leafCard,fescue:MAT.fescue,heather:MAT.heather,gorse:MAT.gorse};
 const localPlantRoll=(x,z)=>random(Math.imul(Math.floor(x*11),283703)^Math.imul(Math.floor(z*11),12553))();
 const lowerPlant=(k,roll)=>understory[regionalUnderstory(env.code,bed==='wet'&&k!=='wood',k==='wood',roll)];
 const spread=bed==='arid'?950:1275;
 for(let j=0;j<spread;j++){
   const x=x0+(x1-x0)*scatter(),z=z0+(z1-z0)*scatter(),k=h.mappedAt(x,z);
   if(!clear(x,z,.49)||k==='beach'||k==='bare_rock'||(scatter()>.29&&k!=='rough'&&k!=='scrub'&&k!=='wood'))continue;
   if(bed==='arid'&&k!=='scrub'&&scatter()<.70)continue;
   const d=nearRoute(x,z);
   if(d>87)continue;
   const H=bed==='arid'?.10+scatter()*.31:bed==='heath'?.21+scatter()*.65:.14+scatter()*.57;
   const a=scatter()*TAU,m=lowerPlant(k,bed==='wood'?scatter():localPlantRoll(x,z));
   const P=at(x,z,-.022);
   sprig(P,H*.34,H,a,.39+scatter()*.27,m,H*.17);
   sprig(P,H*.36,H*.85,a+1.48,.41+scatter()*.26,m,H*.12);
 }
 // Low ground-level details stay inside their mapped lies. Dense turf
 // strands are foreground-only; distant fairway has the GPU-painted mowing
 // pattern instead, avoiding a carpet of bright geometry or costly LOD.
 const grassSeed=random(53246+h.number*31+env.code*119);
 for(const [x,z,r,L] of [[h.tee[0],h.tee[1],10.5,1450],[h.pin[0],h.pin[1],16,1450],
                         ...lineSamples(h).map(([x,z])=>[x,z,10.6,275])]){
   for(let j=0;j<L;j++){
     const a=grassSeed()*TAU,d=r*Math.sqrt(grassSeed()),X=x+Math.sin(a)*d,Z=z+Math.cos(a)*d,lie=h.mappedAt(X,Z);
     if(lie!=='tee'&&lie!=='fairway'&&lie!=='short-grass')continue;
     if([[X-.13,Z],[X+.13,Z],[X,Z-.13],[X,Z+.13]].some(q=>['green','sand','water'].includes(h.mappedAt(...q))))continue;
     const Y=groundHeight(X,Z)-.003,v=grassSeed(),H=.014+(.035-v*.019)*grassSeed(),B=.004+grassSeed()*.005;
     const c=shade(env.grass,.83+grassSeed()*.39);
     const dx=Math.cos(a)*B,dz=Math.sin(a)*B;
     tri(foliage,c,MAT.grassBlade,[X-dx,Y,Z-dz],[X+dx,Y,Z+dz],[X+H*.22,Y+H,Z+H*.18]);
   }
 }
 // The surveyed rough corridor is allowed to be lush at foot level while
 // dunes and woodland paths outside it keep their own lower vegetation.
 const tufts=bed==='arid'?17:bed==='heath'?26:bed==='wiregrass'?34:38;
 for(const [x,z,r] of [[h.tee[0],h.tee[1],21],[h.pin[0],h.pin[1],24],...lineSamples(h).map(p=>[p[0],p[1],17])]){
   for(let j=0;j<tufts;j++){
     const a=grassSeed()*TAU,d=r*(.48+.65*grassSeed()),X=x+Math.cos(a)*d,Z=z+Math.sin(a)*d;
     const area=h.mappedAt(X,Z);
     if(!clear(X,Z,.61)||bed==='arid'&&!['rough','scrub'].includes(area))continue;
     const kind=lowerPlant(area,bed==='wet'||bed==='wood'?localPlantRoll(X,Z):grassSeed());
     const H=.18+grassSeed()*(bed==='heath'?.52:.37),count=5+Math.floor(grassSeed()*4);
     for(let k=0;k<count;k++){
       const angle=grassSeed()*TAU,R=H*.78*Math.sqrt(grassSeed()),u=X+Math.cos(angle)*R,v=Z+Math.sin(angle)*R;
       if(!clear(u,v,Math.max(.18,H*.77)))continue;
       const P=at(u,v,-.015);
       sprig(P,H*.59,H*(.57+grassSeed()*.46),angle,.35+grassSeed()*.31,kind,H*.13);
       if(k%2===0)sprig(P,H*.47,H*.88,angle+1.57,.39+grassSeed()*.27,kind,H*.17);
     }
   }
 }
 if(env.code===4&&[6,13,16].includes(h.number)){
  // Seasonal accents at documented azalea/dogwood holes, outside the
  // mapped putting complexes. Not a claimed plant-level survey.
  for(let j=0;j<290;j++){
   const a=scatter()*TAU,d=15+scatter()*32,x=h.pin[0]+Math.cos(a)*d,z=h.pin[1]+Math.sin(a)*d;
   if(!clear(x,z,1.3)||scatter()<.24)continue;
   const Y=groundHeight(x,z),H=.31+scatter()*.48;
   for(let k=0;k<4;k++){
    const a=scatter()*TAU,s=scatter()*.5,X=x+Math.sin(a)*s,Z=z+Math.cos(a)*s;
    const c=j%4?[.735,.239,.417]:[.876,.823,.730];
    const P=[X,Y+H*.48,Z],U=[X+s*.37,Y+H*.77,Z+s*.23],V=[X-s*.21,Y+H*.83,Z+s*.32];
    sprig([X,Y-.026,Z],.27,H,a,.51+scatter()*.26,MAT.leafCard,.03);
    tri(foliage,c,MAT.foliage,P,U,V);
   }
  }
 }
 if(h.courseId===SAKURA_ID){
  drawSakuraProps({tri,quad,box,bar,built,MAT,groundHeight,points:shape.points});
  // A sparse carpet of fallen petals stays under the cherry crowns. It
  // is rendered geometry only, not a change to the physical lie.
  for(const {x,z,tree,dist,id} of placements){
   if(tree!=='sakura'||dist>31)continue;
   const r=random(id^872617),colors=[[.94,.61,.77],[.99,.79,.85],[.82,.38,.59]];
   for(let j=0;j<39;j++){
    const a=r()*TAU,d=4*Math.sqrt(r()),px=x+Math.cos(a)*d,pz=z+Math.sin(a)*d;
    if(inset.has(h.mappedAt(px,pz)))continue;
    const w=.026+r()*.053,v=.03+r()*.058;
    const p0=at(px-w,pz,.021),p1=at(px,pz-v,.026),p2=at(px+w,pz,.023),p3=at(px,pz+v,.026);
    quad(foliage,colors[j%3],MAT.sakuraBlossom,p0,p1,p2,p3);
   }
  }
 }
 if(h.theme==='elderwild')drawElderwild({tri,quad,bar,built,MAT,groundHeight,points:shape.points});
 if(h.theme==='swedish-woodland')drawGranvikScenery({tri,quad,bar,built,MAT,groundHeight,points:shape.points,
  waterAt:(x,z)=>{const pond=lakes.lakeAt(x,z);return pond?(waterlines?.get(pond)?.(x,z)??pond.level):null;}});
 const habitatLie=new Set(['rough','heavy','scrub','heath','wood','grassland','bare_rock','rock']);
 if(!paradeCourse(h.theme)&&!['hangar','polar','lantern-city','ashfall','ragnarok'].includes(h.theme))localCourseProps({out:foliage,tri,quad,MAT,code:env.code,number:h.number,route:h.route??[h.tee,h.pin],
  ground:groundHeight,allowed:(x,z,pad)=>{
    const k=h.mappedAt(x,z);
    return inView(x,z)&&clear(x,z,pad)&&(habitatLie.has(k)||k===null&&env.code===1);
  }});
 return {built,teeMarks,water,foliage,flightTrees,omit,bankShale,bankDetails,flex:new Float32Array(foliage.length/7*4)};
}
