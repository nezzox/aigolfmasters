/** Cosmetic, metre-scale off-play fixtures. All locations are generated once
 * per hole; the simulator only sees its original surface and collisions. */
export const COURSE_PROP_FOOTPRINTS=Object.freeze({
 Tee_Sign:[.35,.10],Ball_Washer:[.25,.25],Lidded_Bin:[.27,.25],Shoe_Brush:[.30,.22],
 Parking_Rail:[.65,.11],Yard_Bench:[.40,1.01],Golf_Cart:[.72,1.35],
});
const safe=new Set(['rough','gravel','out']),ornamental=new Set(['rough','gravel','out','grassland','bare_rock','rock','cartpath','path']);
const siteLongitude=[7,12.5,2.5,17,-1.7,-5.7,23,-10.8,-16,32,-22,-29];
const siteOffset=[8,10.5,13,16,19,23,27,32,38,45];
const walkOnly=new Set(['st-andrews-old','carnoustie-championship','prestwick','royal-county-down','turnberry-ailsa']);
const warm=new Set(['abu-dhabi-national','emirates-majlis','torrey-pines-south','royal-melbourne-west','valderrama']);
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
function distSeg(x,z,a,b){
 const dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1),0,1);
 return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz);
}
function distPoly(x,z,ring){
 let inside=false,best=Infinity;
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const a=ring[j],b=ring[i];
  if((a[1]>z)!==(b[1]>z)&&x<a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1]))inside=!inside;
  best=Math.min(best,distSeg(x,z,a,b));
 }
 return inside?0:best;
}
function identity(hole){
 let seed=hole.number;
 for(const c of hole.courseId??'st-andrews-old')seed=(Math.imul(seed,31)+c.charCodeAt(0))>>>0;
 return seed;
}
function lineAt(route,i){
 const [x,z]=route[i],other=route[i+(i===route.length-1?-1:1)];
 const sign=i===route.length-1?-1:1;
 const len=Math.hypot(other[0]-x,other[1]-z)||1;
 const dx=(other[0]-x)*sign/len,dz=(other[1]-z)*sign/len;
 return {x,z,dx,dz,rx:dz,rz:-dx};
}
export function coursePropLayout(hole,ground,lie,{buildings=[],yards=[],trees=[],scenery=hole.scenery?.(),haveKit=true,haveYard=true}={}){
 const route=hole.route?.length>1?hole.route:[hole.tee,hole.pin];
 const seed=identity(hole),used=yards.flatMap(y=>y.items??[]),props=[];
 const bounds=hole.bounds??[-100,100,-45,600];
 const buildingRings=buildings.map(b=>b.outer);
 const polygons=[];
 for(const p of scenery?.polygons??[]){
  if(!['building','water','sand','wetland','green','tee','fairway','wood','heath','scrub'].includes(p.kind)||!p.outline?.length)continue;
  const [a,b,c,d]=p.outline.reduce(([a,b,c,d],[x,z])=>[Math.min(a,x),Math.max(b,x),Math.min(c,z),Math.max(d,z)],[Infinity,-Infinity,Infinity,-Infinity]);
  if(p.kind==='building'&&!buildingRings.includes(p.outline))buildingRings.push(p.outline);
  polygons.push({outline:p.outline,a,b,c,d});
 }
 const obstructions=trees.map(p=>p.location??[p.x,p.z]).concat((scenery?.points??[]).filter(p=>p.kind==='tree').map(p=>p.location));
 const shoulders=(scenery?.lines??[]).filter(l=>/path|track|road|service/i.test(l.kind)).flatMap(l=>l.chain.slice(1).map((b,i)=>[l.chain[i],b]));
 const style=warm.has(hole.courseId)?'warm':walkOnly.has(hole.courseId)?'links':'park';
 const maxProps=7;
 function add(kind,x,z,yaw,site,frame){
  if(props.length>=maxProps)return null;
  const [w,l]=COURSE_PROP_FOOTPRINTS[kind],rad=Math.hypot(w,l);
  const xcos=Math.cos(yaw),zsin=Math.sin(yaw);
  const margin=rad+.85;
  if(x<bounds[0]+margin||x>bounds[1]-margin||z<bounds[2]+margin||z>bounds[3]-margin)return null;
  if([hole.tee,hole.pin].some(p=>Math.hypot(x-p[0],z-p[1])<7+rad))return null;
  if(used.some(p=>Math.hypot(x-p.x,z-p.z)<rad+(p.rad??.4)+.48))return null;
  if(obstructions.some(p=>p&&Math.abs(x-p[0])<rad+1.9&&Math.abs(z-p[1])<rad+1.9&&Math.hypot(x-p[0],z-p[1])<rad+1.9))return null;
  for(let i=1;i<route.length;i++)if(distSeg(x,z,route[i-1],route[i])<rad+5.25)return null;
  const terrainPoints=[[-1,-1],[-1,0],[-1,1],[0,-1],[0,0],[0,1],[1,-1],[1,0],[1,1]].map(([u,v])=>
   [x+w*u*xcos+l*v*zsin,z-w*u*zsin+l*v*xcos]);
  if(terrainPoints.some(([a,b])=>{
   const live=lie(a,b),mapped=hole.mappedAt?.(a,b);
   return !safe.has(live)||(mapped&&!ornamental.has(mapped))||(hole.coastDistance?.(a,b)??4)<2.9;
  }))return null;
  if(polygons.some(p=>x>=p.a-margin&&x<=p.b+margin&&z>=p.c-margin&&z<=p.d+margin&&distPoly(x,z,p.outline)<margin))return null;
  // Include hand-authored building outlines which do not come from the survey.
  if(buildingRings.some(p=>distPoly(x,z,p)<rad+.6))return null;
  const y=ground(x,z),dx=ground(x+.5,z)-ground(x-.5,z),dz=ground(x,z+.5)-ground(x,z-.5);
  if(![y,dx,dz].every(Number.isFinite)||Math.hypot(dx,dz)>(kind==='Golf_Cart'?.13:.245))return null;
  if(terrainPoints.some(([a,b])=>Math.abs(ground(a,b)-y-(a-x)*dx-(b-z)*dz)>(kind==='Golf_Cart'?.092:.145)))return null;
  // A parked cart goes on gravel/a path shoulder, never beside an isolated tee at random.
  if(kind==='Golf_Cart'&&lie(x,z)!=='gravel'&&!shoulders.some(([a,b])=>distSeg(x,z,a,b)<3.15))return null;
  const row={kind,x,y,z,yaw,normal:[-dx,1,-dz],rad,site,style,number:hole.number,side:frame?.side};
  used.push(row);props.push(row);return row;
 }
 function placement(origin,kind,site,behind=false){
  const shift=seed&1?1:-1;
  for(const oblique of siteOffset)for(const along of siteLongitude)for(const side of [shift,-shift]){
   const x=origin.x+origin.dx*(behind?-along:along)+origin.rx*oblique*side;
   const z=origin.z+origin.dz*(behind?-along:along)+origin.rz*oblique*side;
   const yaw=Math.atan2(origin.x-x,origin.z-z);
   const p=add(kind,x,z,yaw,site,{side});
   if(p)return p;
  }
  return null;
 }
 function surround(anchor,origin,kind,offsets){
  if(!anchor)return null;
  for(const [a,b] of offsets){
   const x=anchor.x+origin.dx*a+origin.rx*b*anchor.side,z=anchor.z+origin.dz*a+origin.rz*b*anchor.side;
   const p=add(kind,x,z,anchor.yaw,anchor.site,anchor);
   if(p)return p;
  }
  return null;
 }
 const tee=lineAt(route,0),green=lineAt(route,route.length-1);
 const first=placement(tee,haveKit?'Tee_Sign':'Yard_Bench','tee');
 if(haveKit){
  surround(first,tee,'Ball_Washer',[[1.04,.80],[-1.10,1.06],[1.45,-.49],[-1.48,-.47],[2.65,.44],[0,1.49]]);
  if(seed%4!==1)surround(first,tee,seed%5===3?'Shoe_Brush':'Lidded_Bin',[[-1.32,.52],[1.29,1.49],[-2.15,1],[.55,2.4],[2.21,-.37]]);
 }
 if(haveYard&&(seed%4!==1||!first))placement(green,'Yard_Bench','green-approach',true);
 if(haveYard&&!walkOnly.has(hole.courseId)&&!(hole.courseId==='pebble-beach'&&hole.number===7)&&seed%4!==2&&!used.some(row=>row.kind==='Golf_Cart')){
  const cart=placement(tee,'Golf_Cart','parking');
  if(haveKit)surround(cart,tee,'Parking_Rail',[[2.9,-.35],[-2.9,.25],[2.97,.92],[-3.35,.4],[3.75,.65],[4.4,-.4],[-4.5,-.4],[0,2.85],[0,-2.85]]);
 }
 return props;
}
