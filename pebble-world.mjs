import {crownUV,treeFinish,regionalUnderstory} from './vegetation.mjs';
import {flightTreeEnvelope} from './course-flight.mjs';
/** Pebble Beach artwork. OSM horizontal features + USGS 3DEP grade come from
 * the development survey. Trees' species, buildings' heights/facades, rock
 * detail and wave action are illustrative, not additional surveyed records.
 * Reference only (no copied artwork):
 * https://www.pebblebeach.com/golf/pebble-beach-golf-links/
 * https://www.pebblebeach.com/golf/pebble-beach-golf-links/live-golf-cams/the-18th-green-at-pebble-beach-golf-links/
 * https://home.nps.gov/articles/000/pore-monterey-cypress-plant-story.htm
 */
const TAU=Math.PI*2;
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const tint=(a,k)=>a.map(v=>Math.max(0,Math.min(1,v*k)));
const clamp=(v,l=0,h=1)=>Math.max(l,Math.min(h,v));
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const norm=a=>a.map(v=>v/(Math.hypot(...a)||1));
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const signedFace=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
const openLand=new Set(['bare_rock','rock','beach','grassland','scrub','rough',null]);
const golfLand=new Set(['fairway','green','tee','sand','short-grass']);
function seeded(a){
 let seed=a|0;
 return ()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296;};
}
function signedArea(r){
 return r.reduce((a,p,i)=>{const q=r[(i+1)%r.length];return a+p[0]*q[1]-q[0]*p[1];},0)*.5;
}
function simplify(ring){
 const r=ring.filter((p,i)=>Math.hypot(...sub(p,ring[(i+ring.length-1)%ring.length]))>.019);
 let n=r.length;
 while(n>3){
  const at=r.findIndex((p,i)=>{
   const a=r[(i+n-1)%n],b=r[(i+1)%n];
   return Math.abs(signedFace(a,b,p))<.021*Math.hypot(...sub(b,a));
  });
  if(at<0)break;
  r.splice(at,1);n--;
 }
 return signedArea(r)<0?r.reverse():r;
}
function inRing(ring,x,z){
 let hit=false;
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const [a,b]=ring[i],[c,d]=ring[j];
  if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)hit=!hit;
 }
 return hit;
}
function crosses(a,b,c,d){
 return signedFace(a,b,c)*signedFace(a,b,d)<-1e-8&&signedFace(c,d,a)*signedFace(c,d,b)<-1e-8;
}
export function roofTriangles(outline,voids=[]){
 const outer=simplify(outline),holes=voids.map(r=>simplify(r).reverse()).filter(r=>r.length>=3);
 let ring=outer.slice();
 for(const h of holes){
  const n=h.reduce((i,p,j)=>p[0]>h[i][0]?j:i,0),b=h[n];
  const candidates=ring.map((a,i)=>({i,d:Math.hypot(...sub(a,b))})).sort((a,b)=>a.d-b.d);
  const bridge=candidates.find(({i})=>{
   const a=ring[i],m=mix(a,b,.5);
   if(!inRing(outer,...m)||holes.some(r=>inRing(r,...m)))return false;
   for(const r of [ring,...holes])for(let j=0;j<r.length;j++)
    if(crosses(a,b,r[j],r[(j+1)%r.length]))return false;
   return true;
  });
  if(!bridge)return [];
  const {i}=bridge,chain=h.slice(n).concat(h.slice(0,n+1));
  ring=ring.slice(0,i+1).concat(chain,[ring[i]],ring.slice(i+1));
 }
 const remaining=ring.slice(),out=[];
 while(remaining.length>3){
  const k=remaining.findIndex((b,i)=>{
   const n=remaining.length,a=remaining[(i+n-1)%n],c=remaining[(i+1)%n];
   const matches=(p,q)=>p===q||Math.abs(p[0]-q[0])<1e-7&&Math.abs(p[1]-q[1])<1e-7;
   return signedFace(a,b,c)>1e-7&&!remaining.some(p=>!matches(p,a)&&!matches(p,b)&&!matches(p,c)&&
      signedFace(a,b,p)>=-1e-7&&signedFace(b,c,p)>=-1e-7&&signedFace(c,a,p)>=-1e-7);
  });
  if(k<0)return [];
  const n=remaining.length;
  out.push([remaining[(k+n-1)%n],remaining[k],remaining[(k+1)%n]]);remaining.splice(k,1);
 }
 if(remaining.length===3&&signedArea(remaining)>1e-7)out.push(remaining);
 return out;
}
export function pacificTerrain(h,x,z,coast=h.coastDistance(x,z)){
 const sea=h.seaLevel;
 if(coast!==null&&coast<=0){
   // The supplied DEM tiles set open ocean to the reference datum rather
   // than measuring bathymetry. Sink that raster under the water surface.
   // Preserve the photographed cliff profile on the landward side.
   return sea-.23-Math.min(7,-coast*.28);
 }
 const actual=h.surveyHeight(x,z);
 if(actual!==null)return actual;
 const fringe=h.mapBounds??h.bounds;
 const [x0,x1,z0,z1]=fringe;
 const d=Math.max(0,x0-x,x-x1,z0-z,z-z1);
 // No duplicated Scottish hills beyond the survey. Fade the fringe toward
 // a low relief shelf instead of relabelling it as measured course terrain.
 return sea+Math.max(1.05,Math.min(12,2.1+(coast??28)*.14)-d*.017);
}

const featuredCypress=new Map([[4006894718,13.2],[7380891455,25.9]]);
function sourceTrees(h){
 return (h.sceneryPoints?.()??h.scenery().points).flatMap(({kind,id,tag,location:[x,z]})=>{
  if(kind!=='tree'||h.surveyHeight(x,z)===null||(h.coastDistance(x,z)??100)<.55||['green','tee','building','water'].includes(h.mappedAt(x,z)))return [];
  const r=seeded(id),type=featuredCypress.has(id)||/cypress/i.test(tag)?'cypress':/pine/i.test(tag)||r()>.31?'pine':'oak';
  return [{id,x,z,type,H:featuredCypress.get(id)??(type==='cypress'?8+r()*5:type==='pine'?10.5+r()*8:5.7+r()*4.6)}];
 });
}
function treeRig(h,x,z,Y,H,type,seed){
 const r=seeded(seed),world=h.worldAt(0,0),xAxis=sub(h.worldAt(1,0),world),zAxis=sub(h.worldAt(0,1),world);
 const upwind=norm([xAxis[0]*.90+xAxis[1]*.32,zAxis[0]*.90+zAxis[1]*.32]);
 const lean=(type==='cypress'?.17:type==='pine'?.065:.093)*H*(.74+r()*.41),width=H*(type==='cypress'?.37:type==='pine'?.27:.36);
 const a0=(r()-.5)*1.1;
 const lx=upwind[0]*Math.cos(a0)-upwind[1]*Math.sin(a0),lz=upwind[0]*Math.sin(a0)+upwind[1]*Math.cos(a0);
 return {r,width,lx,lz,R:H*(type==='cypress'?.036:.024),at:t=>[x+lx*lean*t*t,Y+H*t,z+lz*lean*t*t]};
}
export function pacificTrees(h){
 const [x0,x1,z0,z1]=h.bounds;
 const nearPlay=(x,z,r)=>[[x,z],[x+r,z],[x-r,z],[x,z+r],[x,z-r]].some(p=>golfLand.has(h.mappedAt(...p)));
 const toWorld=h.worldAt;
 const base=toWorld(0,0),ex=sub(toWorld(1,0),base),ez=sub(toWorld(0,1),base);
 const fromWorld=(e,n)=>[(e-base[0])*ex[0]+(n-base[1])*ex[1],(e-base[0])*ez[0]+(n-base[1])*ez[1]];
 const points=sourceTrees(h),nearest=points.map(({x,z})=>[x,z]);
 // Stable grove population in source-space cells: adjacent holes see the
 // same trees, on surveyed wood polygons only. No fictional tree barrier.
 const corners=[[x0-48,z0-42],[x0-48,z1+56],[x1+48,z0-42],[x1+48,z1+56]].map(p=>toWorld(...p));
 const [minE,maxE,minN,maxN]=[Math.min(...corners.map(p=>p[0])),Math.max(...corners.map(p=>p[0])),
 Math.min(...corners.map(p=>p[1])),Math.max(...corners.map(p=>p[1]))];
 const woods=[];
 for(let e=Math.floor(minE/11);e<=Math.ceil(maxE/11);e++)for(let n=Math.floor(minN/11);n<=Math.ceil(maxN/11);n++){
   const seed=Math.imul(e+177,117869)+Math.imul(n-331,194767),r=seeded(seed);
   const [x,z]=fromWorld(e*11+11*r(),n*11+11*r());
   if(x<x0-48||x>x1+48||z<z0-42||z>z1+56||h.mappedAt(x,z)!=='wood'||
      h.surveyHeight(x,z)===null||nearPlay(x,z,4.4)||nearest.some(p=>Math.hypot(p[0]-x,p[1]-z)<6.8))continue;
   const coast=h.coastDistance(x,z)??260,kind=r()<(coast<95?.49:.18)?'cypress':r()<.86?'pine':'oak';
   woods.push({x,z,seed,kind,height:kind==='cypress'?8.1+r()*5.6:kind==='pine'?10.5+r()*7.9:5.7+r()*4.8});
 }
 woods.sort((a,b)=>Math.abs(a.x)-Math.abs(b.x));
 return points.map(p=>({...p,mapped:true})).concat(woods.slice(0,96).map(({x,z,seed,kind,height})=>({id:seed,x,z,type:kind,H:height,mapped:false})));
}
function pacificTreeShapes(h,groundHeight,trees){
 return trees.map(({x,z,id,type,H,mapped=true})=>{
  const base=groundHeight(x,z),{at,R,width}=treeRig(h,x,z,base,H,type,id);
  const ts=[-.026,.15,.34,.51,.69,.84,.97],points=ts.map(at),endpoint=at(.36);
  const pine=type==='pine';
  return {id,x,z,mapped,base,top:endpoint[1],topX:endpoint[0],topZ:endpoint[2],radius:R*.45,
    segments:points.slice(1).map((to,i)=>({from:points[i],to,radius:R*(.97-.81*ts[i+1])})),
    crowns:[{centre:at(pine?.70:.74),radii:[width*.68,H*(pine?.215:.17),width*.68],resistance:pine?.46:.39}]};
 });
}
export function pebbleTreeTrunks(h,groundHeight){
 if(typeof h.scenery!=='function')return [];
 return pacificTreeShapes(h,groundHeight,sourceTrees(h));
}
export function pacificTreeCollision(h,groundHeight){
 if(typeof h.scenery!=='function')return [];
 return pacificTreeShapes(h,groundHeight,pacificTrees(h));
}

export function buildPacificWorld({tri,quad,box,bar,groundHeight=()=>0,h,MAT}){
 const built=[],teeMarks=[],foliage=[],water=[],flightTrees=[];
 const filtered=h.scenery();
 const [x0,x1,z0,z1]=h.bounds;
 const point=(p,y)=>[p[0],y,p[1]];
 const wall=(color,material,a,b,baseA,baseB,rim)=>quad(built,color,material,point(a,baseA),point(b,baseB),point(b,rim),point(a,rim));
 const nearPlay=(x,z,r=2.2)=>[[x,z],[x+r,z],[x-r,z],[x,z+r],[x,z-r]].some(p=>golfLand.has(h.mappedAt(...p)));
 const toWorld=h.worldAt;
 const base=toWorld(0,0), ex=sub(toWorld(1,0),base), ez=sub(toWorld(0,1),base);
 const fromWorld=(e,n)=>[(e-base[0])*ex[0]+(n-base[1])*ex[1],(e-base[0])*ez[0]+(n-base[1])*ez[1]];
 const at=(x,z,o=0)=>[x,groundHeight(x,z)+o,z];
 function tube(arr,a,b,ra,rb,color,material,sides=7){
  const d=norm(sub(b,a)),u=norm(cross(d,Math.abs(d[1])>.9?[1,0,0]:[0,1,0])),v=cross(d,u);
  const ring=(q,r,i)=>q.map((p,j)=>p+r*(u[j]*Math.cos(i*TAU/sides)+v[j]*Math.sin(i*TAU/sides)));
  for(let i=0;i<sides;i++)quad(arr,tint(color,.90+i%3*.081),material,ring(a,ra,i),ring(a,ra,i+1),ring(b,rb,i+1),ring(b,rb,i));
 }
 function card(x,y,z,half,height,a,tone,material,lean=0,variant=null){
  const dx=Math.cos(a)*half,dz=Math.sin(a)*half;
  const A=[x-dx,y,z-dz],B=[x+dx,y,z+dz],C=[x+dx+lean,y+height,z+dz+lean*.33],D=[x-dx+lean,y+height,z-dz+lean*.33];
  const flip=variant!==null&&Math.sin(a*23)>.05;
  const u=variant===null?0:crownUV(variant,Number(flip)),v=variant===null?1:crownUV(variant,Number(!flip));
  foliage.push(...A,u,1,tone,material,...B,v,1,tone,material,...C,v,0,tone,material,
               ...A,u,1,tone,material,...C,v,0,tone,material,...D,u,0,tone,material);
 }
 function building({id,outline,holes}){
  const r=simplify(outline),area=signedArea(r);
  if(area<7||r.length>112||r.every(p=>h.surveyHeight(...p)===null))return;
  const t=seeded(id),base=r.map(p=>groundHeight(...p)-.30);
  const grade=base.slice().sort((a,b)=>a-b)[base.length>>1];
  const civic=area>480,level=area<28?1:area<130?(t()<.48?1:2):area<420?2:2+Number(t()>.4);
  const stories=level*2.64+.24,top=Math.max(Math.max(...base)+.64,grade+stories);
  const stucco=tint(civic?[.814,.791,.729]:t()<.76?[.792,.755,.662]:[.637,.602,.524],.90+t()*.16);
  const roof=tint(civic?[.327,.292,.239]:t()<.52?[.337,.315,.285]:[.371,.265,.206],.86+t()*.20);
  for(let i=0;i<r.length;i++){
   const j=(i+1)%r.length,[a,b]=[r[i],r[j]];
   const len=Math.hypot(...sub(b,a));
   wall(stucco,MAT.stone,a,b,base[i],base[j],top);
   const normal=[(b[1]-a[1])/len,(a[0]-b[0])/len];
   const p=(u,y,v=.028)=>[a[0]+(b[0]-a[0])*u+normal[0]*v,y,a[1]+(b[1]-a[1])*u+normal[1]*v];
   const face=(material,col,u,v,y,dy,depth)=>quad(built,col,material,p(u,y,depth),p(v,y,depth),p(v,y+dy,depth),p(u,y+dy,depth));
   face(MAT.paint,tint(stucco,.79),0,1,top-.24,.19,.042);
   if(civic&&len>5.8){
     face(MAT.paint,tint(stucco,.92),0,1,top-.44,.085,.040);
     for(const u of [.025,.975])face(MAT.paint,tint(stucco,1.07),u-.08/len,u+.08/len,Math.max(...[base[i],base[j]])+.20,Math.max(.5,top-Math.max(base[i],base[j])-.38),.052);
   }
   if(len>2.65){
    const panels=Math.min(15,Math.round(len/(civic?3.5:2.9)));
    for(let s=0;s<level;s++)for(let q=0;q<panels;q++){
      const c=(q+.51)/panels, w=Math.min(len/panels*.64,civic?1.54:1.10)/len;
      const y=top-stories+s*2.64+.89;
      if(y<Math.max(base[i],base[j])+.28)continue;
      face(MAT.paint,tint(stucco,1.18),c-w*.58,c+w*.58,y-.06,1.46,.050);
      face(MAT.glass,[.19,.25,.25],c-w*.50,c+w*.50,y,1.29,.063);
      face(MAT.paint,[.77,.76,.66],c-.022/len,c+.022/len,y,.1+1.24,.073);
    }
   }
  }
  // California shingle and tile silhouettes: true pitched roof for a
  // simple rectangular footprint; preserve all turns of irregular outlines.
  const extent=Math.max(...r.flatMap((p,i)=>r.slice(i+1).map(q=>Math.hypot(...sub(p,q)))));
  const rectangle=r.length===4&&r.every((p,i)=>{
   const u=norm(sub(r[(i+3)%4],p)),v=norm(sub(r[(i+1)%4],p));return Math.abs(u[0]*v[0]+u[1]*v[1])<.15;
  });
  if(rectangle&&!holes?.length){
   const start=Math.hypot(...sub(r[1],r[0]))>Math.hypot(...sub(r[2],r[1]))?0:1;
   const [a,b,c,d]=Array.from({length:4},(_,i)=>r[(start+i)%4]);
   const w=Math.min(Math.hypot(...sub(a,d)),Math.hypot(...sub(b,c)));
   const peak=top+Math.min(3.2,w*(.29+t()*.16));
   const u=point(mix(a,d,.5),peak),v=point(mix(b,c,.5),peak);
   quad(built,roof,MAT.roof,point(a,top),point(b,top),v,u);
   quad(built,tint(roof,.90),MAT.roof,u,v,point(c,top),point(d,top));
   tri(built,stucco,MAT.stone,point(a,top),u,point(d,top));
   tri(built,stucco,MAT.stone,point(b,top),point(c,top),v);
  }else{
   const eave=top+.17,maxRise=Math.min(civic?2.45:2.1,extent*.12);
   const inner=(holes??[]).map(simplify).filter(r=>r.length>=3);
   const walls=[r,...inner];
   const roofAt=p=>{
    let nearest=Infinity;
    for(const r of walls)for(let i=0;i<r.length;i++){
     const a=r[i],b=r[(i+1)%r.length],delta=sub(b,a),from=sub(p,a);
     const t=clamp((from[0]*delta[0]+from[1]*delta[1])/(delta[0]**2+delta[1]**2));
     nearest=Math.min(nearest,Math.hypot(...sub(p,mix(a,b,t))));
    }
    return point(p,eave+Math.min(maxRise,nearest*.49));
   };
   for(const points of roofTriangles(r,inner)){
    const [a,b,c]=points,ap=mix(a,b,.5),bp=mix(b,c,.5),cp=mix(c,a,.5);
    const fill=tint(roof,.94+t()*.11),centre=points.reduce((d,p)=>[d[0]+p[0]/3,d[1]+p[1]/3],[0,0]);
    const patch=[a,ap,b,bp,c,cp].map(roofAt),peak=roofAt(centre);
    for(let i=0;i<patch.length;i++)tri(built,fill,MAT.roof,patch[i],patch[(i+1)%6],peak);
   }
   for(const part of walls)for(let i=0;i<part.length;i++){
    const a=part[i],b=part[(i+1)%part.length];
    const y=part===r?top-.067:Math.min(groundHeight(...a),groundHeight(...b))-.15;
    wall(tint(stucco,1.02),MAT.stone,a,b,y,y,eave);
   }
  }
 }
 for(const p of filtered.polygons)if(p.kind==='building')building(p);
 for(const {kind,chain} of filtered.lines){
  if(kind!=='cartpath')continue;
  for(let i=1;i<chain.length;i++){
   const a=chain[i-1],b=chain[i],d=Math.hypot(...sub(b,a));if(d<.12||d>85)continue;
   const [dx,dz]=[(b[1]-a[1])/d*.87,(a[0]-b[0])/d*.87], subdivisions=Math.ceil(d/2.5);
   for(let j=0;j<subdivisions;j++){
    const [x,z]=mix(a,b,j/subdivisions),[u,v]=mix(a,b,(j+1)/subdivisions);
    if([h.mappedAt(x,z),h.mappedAt(u,v)].some(s=>['green','sand','tee','building'].includes(s)))continue;
    if(Math.min(h.coastDistance(x,z)??100,h.coastDistance(u,v)??100)<.3)continue;
    quad(built,[.37,.362,.329],MAT.asphalt,at(x+dx,z+dz,.032),at(x-dx,z-dz,.032),at(u-dx,v-dz,.032),at(u+dx,v+dz,.032));
   }
  }
 }
 const markerZ=h.tee[1];
 for(const x of [h.tee[0]-1.6,h.tee[0]+1.6]){
  const y=groundHeight(x,markerZ);
  box(teeMarks,x,y+.049,markerZ,.15,.095,.15,[.25,.331,.408],MAT.paint);
  box(teeMarks,x,y+.098,markerZ,.136,.019,.136,[.91,.89,.82],MAT.paint);
 }
 function tree(x,z,H,kind,seed){
  const shore=h.coastDistance(x,z)??180;
  const {r,width,lx,lz,R,at:path}=treeRig(h,x,z,groundHeight(x,z),H,kind,seed);
  const finish=treeFinish(kind,seed);
  const bark=tint(kind==='cypress'?[.302,.269,.213]:kind==='pine'?[.361,.270,.187]:[.33,.291,.214],finish.bark);
  for(let j=0;j<5;j++)tube(foliage,path(j*.196-.027),path((j+1)*.196),R*(1.11-j*.20),R*(.91-j*.174),bark,MAT.bark,7);
  for(let j=0;j<4;j++){
   const a=j*TAU/4+r()*.9,L=R*(2.5+r()*1.25),X=x+Math.sin(a)*L,Z=z+Math.cos(a)*L;
   tube(foliage,path(.035),at(X,Z,-.045),R*.53,R*.082,bark,MAT.bark,5);
  }
  const arms=kind==='cypress'?10:kind==='pine'?10:8;
  const plantMat=kind==='oak'?MAT.treeLeaves:MAT.pine;
  for(let j=0;j<arms;j++){
   const p=j/(arms-1),a=j*2.39996+r()*.75,q=kind==='cypress'?.47+p*.37:kind==='pine'?.35+p*.56:.49+p*.39;
   const start=path(q),L=width*(.63+r()*.44)*(kind==='pine'?1-p*.71:.81+.30*Math.sin(p*3.1));
   const end=[start[0]+Math.cos(a)*L+lx*L*.13,start[1]+H*(kind==='cypress'?.10:.05)+H*.058*r(),start[2]+Math.sin(a)*L+lz*L*.13];
   const elbow=mix(start,end,.56);elbow[1]-=H*(kind==='pine'?.057:.028);
   const rootR=R*(.40-.26*p);
   tube(foliage,start,elbow,rootR,rootR*.54,bark,MAT.bark,5);
   tube(foliage,elbow,end,rootR*.54,rootR*.14,bark,MAT.bark,5);
   for(let k=0;k<6;k++){
    const u=.49+r()*.64,s=L*(kind==='cypress'?.39:.43)*(.74+.56*r());
    const b=a+k*2.39996,w=kind==='cypress'?s*.78:kind==='pine'?s*.85:s*1.1;
    const P=mix(elbow,end,u);P[0]+=Math.cos(b)*s;P[2]+=Math.sin(b)*s;
    P[1]-=w*.32+r()*w*.18;
    const clr=((kind==='cypress'?.43:.47)+r()*.22-(shore<18?.035:0))*finish.tint;
    card(P[0],P[1],P[2],s*1.17*finish.width,w,b,clr,plantMat,lx*.19*w,finish.crown);
    card(P[0],P[1]-.08*w,P[2],s*.97*finish.width,w*.96,b+1.55,clr*.93,plantMat,lx*.15*w,finish.crown);
    if(kind==='cypress'&&k%2===0)card(P[0],P[1]+w*.11,P[2],s*1.23*finish.width,w*.88,b+.66,clr*1.055,plantMat,lx*.24*w,finish.crown);
   }
  }
 }
 function plantTree(x,z,H,kind,seed){
  const start=foliage.length;tree(x,z,H,kind,seed);
  flightTrees.push(flightTreeEnvelope(foliage,start,x,z));
 }
 for(const {id,x,z,type,H} of pacificTrees(h))plantTree(x,z,H,type,id);
 const corners=[[x0-48,z0-42],[x0-48,z1+56],[x1+48,z0-42],[x1+48,z1+56]].map(p=>toWorld(...p));
 const [minE,maxE,minN,maxN]=[Math.min(...corners.map(p=>p[0])),Math.max(...corners.map(p=>p[0])),
 Math.min(...corners.map(p=>p[1])),Math.max(...corners.map(p=>p[1]))];
 function rock(x,z,broad,high,r){
  const y=groundHeight(x,z)-high*.18,foot=[],shoulder=[],cap=[];
  const sides=6+Math.floor(r()*3),angle=r()*TAU,ore=[.493,.437,.356];
  for(let i=0;i<sides;i++){
   const a=angle+i/sides*TAU,k=broad*(.68+.46*r()),dx=Math.cos(a)*k,dz=Math.sin(a)*k;
   foot.push([x+dx,y+high*.04*r(),z+dz]);
   shoulder.push([x+dx*.79+high*.12,y+high*(.43+.09*r()),z+dz*.75-high*.078]);
   cap.push([x+dx*.53+high*.23,y+high*(.72+.24*r()),z+dz*.61-high*.12]);
  }
  const top=[x+high*.34,y+high*.94,z-high*.089];
  for(let i=0;i<sides;i++){
    const j=(i+1)%sides,c=tint(ore,.82+r()*.32);
    quad(built,tint(c,.86),MAT.coastalRock,foot[i],foot[j],shoulder[j],shoulder[i]);
    quad(built,c,MAT.coastalRock,shoulder[i],shoulder[j],cap[j],cap[i]);
    tri(built,tint(c,1.10),MAT.coastalRock,cap[i],cap[j],top);
  }
 }
 // Tiny rock spurs occupy the shore side of the measured cliff. Sample in
 // fixed world coordinates so neighbouring flyovers agree on silhouettes.
 for(let e=Math.floor(minE/4);e<=Math.ceil(maxE/4);e++)for(let n=Math.floor(minN/4);n<=Math.ceil(maxN/4);n++){
   const seed=Math.imul(e-271,97333)+Math.imul(n+73,58363),r=seeded(seed);
   const [x,z]=fromWorld((e+r())*4,(n+r())*4),d=h.coastDistance(x,z)??200;
   if(d<-.59||d>3.9||r()<.48||!openLand.has(h.mappedAt(x,z))||nearPlay(x,z,1.1))continue;
   const grade=groundHeight(x,z)-h.seaLevel;
   if(grade<-.26||grade>6.25)continue;
   const anchored=[[x+.43,z],[x-.43,z],[x,z+.43],[x,z-.43]].map(v=>groundHeight(...v));
   if(Math.max(...anchored)-Math.min(...anchored)>1.24)continue;
   const rockScale=.24+r()*1.13;
   rock(x,z,rockScale*(.72+r()*.74),rockScale*(.40+r()*.51),r);
 }
 // Creeping low coastal scrub stays back from every playing surface.
 const brush=seeded(5484+h.number*93);
 const scrubMaterial={grass:MAT.grassCard,leaf:MAT.leafCard,fescue:MAT.fescue,heather:MAT.heather,gorse:MAT.gorse};
 for(let i=0;i<2860;i++){
   const x=x0+(x1-x0)*brush(),z=z0+(z1-z0)*brush(),v=h.mappedAt(x,z);
   const land=h.coastDistance(x,z)??120;
   if(land<.6||v==='building'||nearPlay(x,z,.58)||(!v&&land>35&&brush()<.75)||
      !['rough','scrub','wood','grassland',null].includes(v))continue;
   const substrate=land<16?1:0,patch=.53+.30*Math.sin(x*.52+z*.088)+.17*Math.cos(z*.49-x*.014);
   if(brush()>patch&&v!=='scrub')continue;
   const s=.18+brush()*(substrate?.62:.87);
   for(let j=0;j<3;j++){
    const a=brush()*TAU,d=s*.43*brush();
    const [X,Z]=[x+Math.cos(a)*d,z+Math.sin(a)*d];
    const dry=substrate&&brush()>.26;
    const speciesRoll=seeded(Math.imul(Math.floor(X*10),10337)^Math.imul(Math.floor(Z*10),41579))();
    const material=dry?MAT.fescue:scrubMaterial[regionalUnderstory(11,false,v==='wood',speciesRoll)];
    card(X,groundHeight(X,Z)-.027,Z,s*.63,s*(.54+brush()*.50),a,brush()*.26+.39,material,s*.13);
   }
 }
 return {built,teeMarks,foliage,water,flightTrees,flex:new Float32Array(foliage.length/7*4)};
}
