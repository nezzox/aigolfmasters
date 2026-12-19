/** Measured elevation + attributed horizontal survey geometry for course development.
 * No global hole state and no dependency on the current St Andrews renderer. */
import {scorecardFacts} from './scorecard-facts.mjs';

const finitePoint = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);

export function decodeElevation(file) {
 const g = file?.grid;
 const {step,width,height,scale,fill,data,start,codec} = g ?? {};
 const cells=width*height;
 if (file?.format!==1 || codec!=='zigzag-leb128-delta-rows' || !finitePoint(start) ||
   !Number.isInteger(width) || !Number.isInteger(height) || width<2 || height<2 ||
   cells>5_000_000 || !(step>0) || !(scale>0) || fill!==-32768 || typeof data!=='string') {
  throw new TypeError('Invalid course elevation grid');
 }
 const bytes=atob(data), grid=new Int16Array(cells);
 let i=0,valid=0;
 for(let y=0;y<height;y++){
  let previous=0;
  for(let x=0;x<width;x++){
   let word=0, shift=0, octet;
   do {
    if(i>=bytes.length || shift>=21)throw new TypeError('Truncated or oversized elevation delta');
    octet=bytes.charCodeAt(i++);
    word|=(octet&127)<<shift;
    shift+=7;
   }while(octet&128);
   previous+=word&1?-(word+1)/2:word/2;
   if(previous < -32768 || previous>32767)throw new TypeError('Elevation value outside format');
   grid[y*width+x]=previous;
   if(previous!==fill)valid++;
  }
 }
 if(i!==bytes.length || (Number.isInteger(g.valid)&&valid!==g.valid))throw new TypeError('Mismatched elevation grid length');
 const read=(x,y)=>x>=0&&y>=0&&x<width&&y<height?grid[y*width+x]:fill;
 function sample(x,y){
  const u=(x-start[0])/step,v=(y-start[1])/step;
  if(!Number.isFinite(u)||!Number.isFinite(v)||u<0||v<0||u>width-1||v>height-1)return null;
  const col=Math.min(width-2,Math.floor(u)),row=Math.min(height-2,Math.floor(v));
  const dx=u-col,dy=v-row;
  const weights=[(1-dx)*(1-dy),dx*(1-dy),(1-dx)*dy,dx*dy];
  const values=[read(col,row),read(col+1,row),read(col,row+1),read(col+1,row+1)];
  let metres=0;
  for(let j=0;j<4;j++){
   if(!weights[j])continue;
   if(values[j]===fill)return null;
   metres+=weights[j]*values[j]*scale;
  }
  return metres;
 }
 return {step,width,height,start,valid,sample};
}

export function pointInRing(ring,x,y){
 let inside=false;
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const [a,b]=ring[i],[c,d]=ring[j];
  if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)inside=!inside;
 }
 return inside;
}

export const SURFACE_ORDER=Object.freeze(['water','green','tee','sand','fairway','rough','beach','bare_rock','rock','wetland','heath','scrub','wood','grassland','short-grass','building']);
const BIN=64;
function extent(ring){
 let [w,s]=ring[0], e=w, n=s;
 for(const [x,y] of ring){w=Math.min(w,x);e=Math.max(e,x);s=Math.min(s,y);n=Math.max(n,y);}
 return [w,s,e,n];
}
function coastIndex(segments){
 if(!segments.length)return null;
 const split=items=>{
  const w=Math.min(...items.map(s=>s.w)),s=Math.min(...items.map(s=>s.s));
  const e=Math.max(...items.map(s=>s.e)),n=Math.max(...items.map(s=>s.n));
  if(items.length<=8)return {w,s,e,n,items};
  const axis=e-w>n-s?'cx':'cy';
  items.sort((a,b)=>a[axis]-b[axis]);
  const m=items.length>>1;
  return {w,s,e,n,left:split(items.slice(0,m)),right:split(items.slice(m))};
 };
 return split(segments.map(([[a,b],[c,d]])=>({a,b,u:c-a,v:d-b,q:(c-a)**2+(d-b)**2,len:Math.hypot(c-a,d-b),
   w:Math.min(a,c),s:Math.min(b,d),e:Math.max(a,c),n:Math.max(b,d),cx:(a+c)*.5,cy:(b+d)*.5})));
}
function boxDistance2(box,x,y){
 return (x<box.w?box.w-x:x>box.e?x-box.e:0)**2 + (y<box.s?box.s-y:y>box.n?y-box.n:0)**2;
}
function worldGeometry(data){
 if(data.format!==1 || data.license!=='ODbL-1.0' || !finitePoint(data.origin) || data.holeRoutes?.length!==(data.id==='ulriksdal'?9:18))
  throw new TypeError('Not a complete course routing source');
 const order=new Map(SURFACE_ORDER.map((t,i)=>[t,i]));
 const bins=new Map(), byId=new Map(), coast=[];
 for(const p of data.polygons){
  const [kind,id,outer,inner]=p;
  if(!order.has(kind))continue;
  const [w,s,e,n]=extent(outer);
  const x0=Math.floor(Math.max(w,data.bounds[0])/BIN),x1=Math.floor(Math.min(e,data.bounds[2])/BIN);
  const y0=Math.floor(Math.max(s,data.bounds[1])/BIN),y1=Math.floor(Math.min(n,data.bounds[3])/BIN);
  for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++){
   const key=x+':'+y;
   if(!bins.has(key))bins.set(key,[]);
   bins.get(key).push(p);
  }
  if(!byId.has(id))byId.set(id,[]);
  byId.get(id).push(p);
 }
 for(const values of bins.values())values.sort((a,b)=>order.get(a[0])-order.get(b[0]));
 for(const [name,,chain] of data.lines)if(name==='coastline')
  for(let i=1;i<chain.length;i++){
   const a=chain[i-1],b=chain[i];
   if(a[0]!==b[0]||a[1]!==b[1])coast.push([a,b]);
  }
 const polygonContains=([,,outer,inner],x,y)=>pointInRing(outer,x,y)&&!inner.some(ring=>pointInRing(ring,x,y));
 const coastTree=coastIndex(coast);
 function signedCoast(x,y){
  // OSM coastline convention: left side faces land. At a shared vertex
  // with a distance tie, prefer the larger signed perpendicular.
  let nearest=Infinity, side=null, strongest=0;
  function visit(node,d){
   if(!node||d>nearest+1e-8)return;
   if(node.items){
    for(const {a,b,u,v,q,len} of node.items){
     const t=Math.max(0,Math.min(1,((x-a)*u+(y-b)*v)/q));
     const dist=(x-a-u*t)**2+(y-b-v*t)**2;
     const cross=(u*(y-b)-v*(x-a))/len;
     if(dist<nearest-1e-8 || Math.abs(dist-nearest)<1e-8&&Math.abs(cross)>strongest){
      nearest=dist;side=Math.sign(cross);strongest=Math.abs(cross);
     }
    }
   }else{
    const left=boxDistance2(node.left,x,y),right=boxDistance2(node.right,x,y);
    if(left<=right){visit(node.left,left);visit(node.right,right);}
    else{visit(node.right,right);visit(node.left,left);}
   }
  }
  if(coastTree)visit(coastTree,0);
  return side===null?null:side*Math.sqrt(nearest);
 }
 const worldSurface=(x,y)=>(bins.get(Math.floor(x/BIN)+':'+Math.floor(y/BIN))??[]).find(p=>polygonContains(p,x,y))?.[0]??null;
 return {signedCoast,worldSurface,byId,polygonContains};
}

/** Combine layers without inventing features absent from the source. */
export function combineCourseSources(geometry,elevation=null){
 // In this extract the cups are mapped, but two greens have no mapped outline.
 // Add only game surfaces to the in-memory copy; do not alter the ODbL import.
 if(geometry.id==='ulriksdal'){
  const polygons=[...geometry.polygons];
  const holeRoutes=geometry.holeRoutes.map(hole=>{
   if(hole.greenId!==null||![2,7].includes(hole.number))return hole;
   const greenId=-2000000000-hole.number,[x,z]=hole.line.at(-1),[tx,tz]=hole.line.at(-2);
   const yaw=Math.atan2(z-tz,x-tx),c=Math.cos(yaw),s=Math.sin(yaw),a=hole.number===2?10:9,b=hole.number===2?8:7;
   const ring=Array.from({length:32},(_,i)=>{
    const t=i*Math.PI/16,r=1+.065*Math.sin(t*3+hole.number),u=a*r*Math.cos(t),v=b*r*Math.sin(t);
    return [x+c*u-s*v,z+s*u+c*v];
   });
   polygons.push(['green',greenId,ring,[]]);
   return {...hole,greenId};
  });
  geometry={...geometry,polygons,holeRoutes};
 }
 const {id,bounds,holeRoutes}=geometry;
 if(elevation&&(elevation.id!==id||elevation.crs!==geometry.crs))throw new TypeError('Course source projection mismatch');
 const land=worldGeometry(geometry),dem=elevation?decodeElevation(elevation):null;
 if(holeRoutes.some((hole,i)=>hole.number!==i+1 || !hole.line.every(finitePoint) || hole.line.length<2))
  throw new TypeError('Course hole routing is incomplete');
 function toHole(number){
  const route=holeRoutes[number-1];
  if(!route)throw new RangeError('Unknown hole');
  const tee=route.line[0],pin=route.pin??route.line.at(-1),delta=[pin[0]-tee[0],pin[1]-tee[1]],span=Math.hypot(...delta);
  if(!span)throw new TypeError('Course hole endpoints are identical');
  const [east,north]=delta.map(v=>v/span);
  const toWorld=(x,z)=>[tee[0]+east*(z-10)+north*x,tee[1]+north*(z-10)-east*x];
  const fromWorld=(x,y)=>[(x-tee[0])*north-(y-tee[1])*east,10+(x-tee[0])*east+(y-tee[1])*north];
  const relative=route.line.map(p=>fromWorld(...p));
  const green=land.byId.get(route.greenId)?.find(p=>land.polygonContains(p,...pin));
  return {...route,...scorecardFacts(id,route),span,relative,tee:[0,10],pin:[0,10+span],toWorld,fromWorld,
    bearing:(Math.atan2(east,north)*180/Math.PI+360)%360,
    greenPolygon:green?.[2].map(p=>fromWorld(...p))??null,
    height:(x,z)=>dem?.sample(...toWorld(x,z))??null,
    mappedSurface:(x,z)=>land.worldSurface(...toWorld(x,z))};
 }
 return {id,bounds,count:holeRoutes.length,geometry,dem,toHole,
   mappedSurface:land.worldSurface,coastDistance:land.signedCoast};
}

export async function loadCourseSources(id,{terrain=true, fetchFile=fetch}={}){
 if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id))throw new TypeError('Invalid course id');
 const get=async suffix=>{
  const response=await fetchFile(new URL('../../../courses/'+id+suffix,import.meta.url));
  if(!response.ok)throw new Error('Course source unavailable: '+id+suffix);
  return response.json();
 };
 const [geometry,elevation]=await Promise.all([get('.geo.json'),terrain?get('.height.json'):null]);
 return combineCourseSources(geometry,elevation);
}
