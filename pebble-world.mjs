import {terrainPath,teeMarker,localCourseProps} from './course-scenics.mjs';
import {crownUV,regionalUnderstory,roundedTimber,crownHabit,grownCrown} from './vegetation.mjs';
import {flightTreeEnvelope} from './course-flight.mjs';
import {hasPebble18Cypress,sculptPebble18Cypress,sculptPebble18Shore,sculptPebble18Architecture} from './pebble-18-art.mjs';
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

export function buildPacificWorld({tri,quad,box,bar,groundHeight=()=>0,h,MAT,replaced}){
 const built=[],teeMarks=[],foliage=[],water=[],flightTrees=[],omit={building:[],tree:[]};
 const filtered=h.scenery();
 const [x0,x1,z0,z1]=h.bounds;
 const point=(p,y)=>[p[0],y,p[1]];
 const wall=(color,material,a,b,baseA,baseB,rim)=>quad(built,color,material,point(a,baseA),point(b,baseB),point(b,rim),point(a,rim));
 const nearPlay=(x,z,r=2.2)=>[[x,z],[x+r,z],[x-r,z],[x,z+r],[x,z-r]].some(p=>golfLand.has(h.mappedAt(...p)));
 const toWorld=h.worldAt;
 const base=toWorld(0,0), ex=sub(toWorld(1,0),base), ez=sub(toWorld(0,1),base);
 const fromWorld=(e,n)=>[(e-base[0])*ex[0]+(n-base[1])*ex[1],(e-base[0])*ez[0]+(n-base[1])*ez[1]];
 const at=(x,z,o=0)=>[x,groundHeight(x,z)+o,z];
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
  // The actual Lodge faces the 18th green, including when seen across the
  // property from a different hole. Keep the same facade in world space.
  if(sculptPebble18Architecture({id,r,holes:(holes??[]).map(simplify).filter(r=>r.length>=3),groundHeight,pin:fromWorld(84.9,1121.3),tri,quad,built,MAT,roofTriangles}))return;
  const t=seeded(id),base=r.map(p=>groundHeight(...p)-.30);
  const grade=base.slice().sort((a,b)=>a-b)[base.length>>1];
  const civic=area>480,approach=area>110,level=area<28?1:area<130?(t()<.48?1:2):area<420?2:2+Number(t()>.4);
  const stories=level*2.64+.24,top=Math.max(Math.max(...base)+.64,grade+stories);
  const stucco=approach?tint(civic?[.802,.764,.674]:[.753,.709,.621],.91+t()*.14):tint(civic?[.814,.791,.729]:t()<.76?[.792,.755,.662]:[.637,.602,.524],.90+t()*.16);
  const roof=approach?tint(civic?[.236,.212,.176]:[.267,.232,.183],.90+t()*.18):tint(civic?[.327,.292,.239]:t()<.52?[.337,.315,.285]:[.371,.265,.206],.86+t()*.20);
  for(let i=0;i<r.length;i++){
   const j=(i+1)%r.length,[a,b]=[r[i],r[j]];
   const len=Math.hypot(...sub(b,a));
   wall(stucco,MAT.stone,a,b,base[i],base[j],top);
   const normal=[(b[1]-a[1])/len,(a[0]-b[0])/len];
   const p=(u,y,v=.028)=>[a[0]+(b[0]-a[0])*u+normal[0]*v,y,a[1]+(b[1]-a[1])*u+normal[1]*v];
   const face=(material,col,u,v,y,dy,depth)=>quad(built,col,material,p(u,y,depth),p(v,y,depth),p(v,y+dy,depth),p(u,y+dy,depth));
   face(MAT.paint,tint(stucco,.79),0,1,top-.24,.19,.042);
   // Illustrative lodge-like articulation inside the source buildings’
   // existing footprints and heights. Not a replica of the resort facade.
   const timber=[.311,.271,.216],cream=[.86,.815,.698];
   if(approach&&len>3.7){
    const baseTop=Math.max(...[base[i],base[j]])+.57;
    face(MAT.coastalRock,[.453,.418,.355],0,1,baseTop-.21,.64,.06);
    face(MAT.paint,timber,0,1,top-.31,.26,.082);
    face(MAT.paint,cream,0,1,top-.38,.07,.092);
    if(civic)for(let f=1;f<level;f++){
     const floor=top-stories+f*2.64+.35;
     if(floor>baseTop+.3)face(MAT.paint,timber,0,1,floor,.107,.076);
    }
   }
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
      const trim=approach?cream:tint(stucco,1.18),glass=approach?[.085+t()*.063,.132+t()*.072,.138+t()*.073]:[.19,.25,.25];
      face(MAT.paint,trim,c-w*.58,c+w*.58,y-.06,1.46,.050);
      face(MAT.glass,glass,c-w*.50,c+w*.50,y,1.29,.063);
      face(MAT.paint,[.77,.76,.66],c-.022/len,c+.022/len,y,.1+1.24,.073);
      if(approach){
       face(MAT.paint,trim,c-w*.64,c+w*.64,y-.12,.105,.110);
       face(MAT.paint,trim,c-w*.55,c+w*.55,y+.74,.040,.082);
       if(civic&&len/panels>2.65){
        const pier=c-.49/panels;
        face(MAT.paint,timber,pier-.071/len,pier+.071/len,y-.36,1.94,.075);
       }
      }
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
 for(const p of filtered.polygons)if(p.kind==='building'){
  const at=built.length;building(p);
  if(replaced?.buildingIds.has(p.id)&&built.length>at)omit.building.push([at,built.length]);
 }
 const blocked=new Set(['green','sand','tee','building','water']);
 for(const {kind,chain,id} of filtered.lines)if(kind==='cartpath')terrainPath({
  chain,code:11,ground:groundHeight,quad,built,MAT,seed:id,
  allowed:(x,z)=>x>x0-40&&x<x1+40&&z>z0-40&&z<z1+40&&(h.coastDistance(x,z)??100)>=.3&&!blocked.has(h.mappedAt(x,z))
 });
 for(const x of [h.tee[0]-1.6,h.tee[0]+1.6])
  teeMarker({arr:teeMarks,x,z:h.tee[1],ground:groundHeight,tri,quad,MAT,code:11});
 function tree(x,z,H,kind,seed){
  const {r,R,lx,lz,at:path}=treeRig(h,x,z,groundHeight(x,z),H,kind,seed);
  const bark=crownHabit(kind,seed).bark;
  if(hasPebble18Cypress(seed))sculptPebble18Cypress(foliage,MAT,path,H,R,lx,lz,seed);
  else grownCrown(foliage,MAT.bark,kind==='oak'?MAT.treeLeaves:MAT.pine,path,H,R,kind,seed,1);
  for(let j=0;j<4;j++){
   const a=j*TAU/4+r()*.9,L=R*(2.5+r()*1.25),X=x+Math.sin(a)*L,Z=z+Math.cos(a)*L;
   roundedTimber(foliage,MAT.bark,[[path(.035),R*.53],[at(X,Z,-.045),R*.082]],bark,7,{seed:seed+j});
  }
 }
 function plantTree(x,z,H,kind,seed){
  const start=foliage.length;tree(x,z,H,kind,seed);
  flightTrees.push(flightTreeEnvelope(foliage,start,x,z));
  if(replaced?.treeIds.has(seed))omit.tree.push([start,foliage.length]);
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
 if(h.number===18)sculptPebble18Shore({h,built,tri,groundHeight,MAT,nearPlay});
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
 // Small decorative planted beds around the mapped lodge footprints;
 // never add tall, unverified obstacles or a fictional forest backdrop.
 if(h.number===18){
  const blockedArea=new Set(['fairway','green','short-grass','sand','tee','building','water']);
  const lay=seeded(1916811),scenic=(x,z,r)=>h.surveyHeight(x,z)!==null&&
    [[x,z],[x-r,z-r],[x+r,z-r],[x-r,z+r],[x+r,z+r]].every(([X,Z])=>
     !blockedArea.has(h.mappedAt(X,Z))&&(h.coastDistance(X,Z)??-1)>10);
  for(let baseZ=370;baseZ<592;baseZ+=7.8)for(let baseX=71;baseX<173;baseX+=6.8){
   const x=baseX+lay()*5,z=baseZ+lay()*5;
   if(.6*Math.sin(x*.128-z*.067)+.4*Math.cos(x*.167+z*.035)<-.13||!scenic(x,z,2.1))continue;
   const H=.55+lay()*1.08,R=.9+lay()*1.55,angle=lay()*TAU;
   for(let j=0;j<13;j++){
    const yaw=angle+j*2.399963,reach=R*Math.sqrt(lay()),X=x+Math.cos(yaw)*reach,Z=z+Math.sin(yaw)*reach;
    if(!scenic(X,Z,.50))continue;
    const s=H*(.51+.63*lay())*(1-.38*reach/R),material=lay()<.27?MAT.fescue:MAT.leafCard;
    card(X,groundHeight(X,Z)-.042,Z,s*.46,s,lay()*TAU,.36+lay()*.21,material,s*.05);
   }
  }
 }
 const nativeGround=new Set(['rough','scrub','wood','heath','grassland']);
 localCourseProps({out:foliage,tri,quad,MAT,code:11,number:h.number,route:h.route??[h.tee,h.pin],ground:groundHeight,
  allowed:(x,z,pad)=>(h.coastDistance(x,z)??120)>.7+pad&&nativeGround.has(h.mappedAt(x,z))&&!nearPlay(x,z,pad)});
 return {built,teeMarks,foliage,water,flightTrees,omit,flex:new Float32Array(foliage.length/7*4)};
}
