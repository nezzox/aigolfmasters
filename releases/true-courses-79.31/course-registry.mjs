import {TILT_ARCADE_ID,createTiltArcade} from './courses/tilt-arcade.mjs';
import {STORMGLASS_ID,createStormglassAbbey} from './courses/stormglass-abbey.mjs';
import {PARADE} from './parade-profiles.mjs';
import {createZephyrCrown} from './courses/zephyr-crown.mjs';
import {createMyceliumDeep} from './courses/mycelium-deep.mjs';
import {createMeridianWorks} from './courses/meridian-works.mjs';
import {createVerdigrisBasin} from './courses/verdigris-basin.mjs';
import {RAGNAROK_ID,createRagnarok} from './courses/ragnarok.mjs';
import {ASHFALL_COUNTY_ID,createAshfallCounty} from './courses/ashfall-county.mjs';
import {LANTERN_DISTRICT_ID,createLanternDistrict} from './courses/lantern-district.mjs';
import {COPPER_SPIRES_ID,createCopperSpires} from './courses/copper-spires.mjs';
import {HANGAR_ID,POLAR_ID,createCreativeVenue} from './courses/creative-venues.mjs';
import {ELDERWILD_ID,createElderwildCourse} from './courses/elderwild.mjs';
import {GRANVIK_ID,createGranvikCourse} from './courses/granviksbanan.mjs';
import {SAKURA_ID,createSakuraCourse} from './courses/sakura-valley.mjs';
import {makeBarryBurn} from './course-streams.mjs';
import {makeReferenceHeight,makeModeledGreenRelief,makeModeledBunkerRelief,verifyReliefProfile} from './course-relief.mjs';

const paradeFactories={
 [TILT_ARCADE_ID]:createTiltArcade,
 [STORMGLASS_ID]:createStormglassAbbey,
 'zephyr-crown':createZephyrCrown,'mycelium-deep':createMyceliumDeep,
 'meridian-works':createMeridianWorks,'verdigris-basin':createVerdigrisBasin,
};

/** Stable course IDs are stored with solo rounds. This manifest separates
 * released layouts from imported surveys and research targets. */
export const OLD_COURSE_ID='st-andrews-old';
export const TRUE_COURSES_RELEASED=true;
export const COURSE_CATALOG=Object.freeze([
 [OLD_COURSE_ID,'St Andrews Old Course','Scotland','published'],
 ['augusta-national','Augusta National','Georgia, USA'],
 ['pebble-beach','Pebble Beach Golf Links','California, USA','survey'],
 ['abu-dhabi-national','Abu Dhabi National','United Arab Emirates'],
 ['bethpage-black','Bethpage Black','New York, USA'],
 ['cape-kidnappers','Cape Kidnappers','New Zealand'],
 ['carnoustie-championship','Carnoustie Championship','Scotland'],
 ['emirates-majlis','Emirates Majlis','United Arab Emirates'],
 ['oakmont','Oakmont Country Club','Pennsylvania, USA'],
 ['pine-valley','Pine Valley','New Jersey, USA'],
 ['pinehurst-no-2','Pinehurst No. 2','North Carolina, USA'],
 ['prestwick','Prestwick Golf Club','Scotland'],
 ['royal-county-down','Royal County Down Championship','Northern Ireland'],
 ['royal-melbourne-west','Royal Melbourne West','Australia'],
 ['shinnecock-hills','Shinnecock Hills','New York, USA'],
 ['torrey-pines-south','Torrey Pines South','California, USA'],
 ['tpc-sawgrass-stadium','TPC Sawgrass Stadium','Florida, USA'],
 ['turnberry-ailsa','Turnberry Ailsa','Scotland'],
 ['valderrama','Real Club Valderrama','Spain'],
 ['wentworth-west','Wentworth West','England'],
 ['ullna-golf-cc','Ullna Golf & Country Club','Åkersberga, Sweden','published'],
 ['ulriksdals-gk','Ulriksdals Golfklubb','Solna, Sweden','published',9],
 [SAKURA_ID,'Sakura Valley','Japan · Creative','published'],
 [GRANVIK_ID,'Granvik Golf Club','Sweden · Creative','published'],
 [ELDERWILD_ID,'Elderwild Highlands','Fantasy Highlands · Creative','published'],
 [HANGAR_ID,'Skyfoundry Championship','Indoor Hangars · Creative','published'],
 [POLAR_ID,'North Pole Open','North Pole · Creative','published'],
 [COPPER_SPIRES_ID,'Copper Spires','Red Rock Country · Creative','published'],
 [LANTERN_DISTRICT_ID,'Lantern District','City at Dusk · Creative','published'],
 [ASHFALL_COUNTY_ID,'Ashfall County','Retro Wasteland · Creative','published'],
 [RAGNAROK_ID,'Ragnarök','Volcanic Wasteland · Creative','published'],
 ...Object.entries(PARADE).map(([id,{name,place}])=>[id,name,place,'published'])
].map(([id,name,location,status='research',holeCount=18])=>Object.freeze({id,name,location,holeCount,status:TRUE_COURSES_RELEASED?'published':status,...([SAKURA_ID,GRANVIK_ID,ELDERWILD_ID,HANGAR_ID,POLAR_ID,COPPER_SPIRES_ID,LANTERN_DISTRICT_ID,ASHFALL_COUNTY_ID,RAGNAROK_ID].includes(id)||Object.hasOwn(PARADE,id)?{creative:true}:{})})));
const entries=new Map(COURSE_CATALOG.map(course=>[course.id,course]));
export const courseEntry=id=>entries.get(id)??null;

export const TURNBERRY_LIGHT_GRID=Object.freeze([155.5,1756.1]);

const terrainAliases={water:'water',green:'green',tee:'tee',sand:'sand',fairway:'fairway',rough:'rough',
 beach:'sand',bare_rock:'gravel',rock:'gravel',wetland:'heavy',heath:'heavy',
 scrub:'heavy',wood:'heavy',grassland:'rough','short-grass':'fairway',building:'out'};
function sceneryLoader(geometry,fromWorld,bounds){
 let cached,cachedPoints;
 const [x0,x1,z0,z1]=bounds, fringe=64;
 const local=point=>Object.freeze(fromWorld(...point));
 const visible=outline=>{
  let a=Infinity,b=-Infinity,c=Infinity,d=-Infinity;
  for(const [x,z] of outline){a=Math.min(a,x);b=Math.max(b,x);c=Math.min(c,z);d=Math.max(d,z);}
  return b>=x0-fringe&&a<=x1+fringe&&d>=z0-fringe&&c<=z1+fringe;
 };
 // The authoritative server needs tree points but must not cache every
 // transformed building, bunker, edge and path on all 360 holes.
 const sceneryPoints=()=>{
  if(!cachedPoints)cachedPoints=Object.freeze((geometry.points??[]).map(([kind,id,p,tag])=>Object.freeze({kind,id,location:local(p),tag})).filter(p=>visible([p.location])));
  return cachedPoints;
 };
 const scenery=()=>{
  const ready=cached?.deref();
  if(ready)return ready;
  const polygons=[];
  for(const [kind,id,outer,inner] of geometry.polygons){
   const outline=outer.map(local);
   if(visible(outline))polygons.push(Object.freeze({kind,id,outline:Object.freeze(outline),
    holes:Object.freeze(inner.map(ring=>Object.freeze(ring.map(local))))}));
  }
  const lines=geometry.lines.map(([kind,id,chain])=>Object.freeze({kind,id,chain:Object.freeze(chain.map(local))})).filter(l=>visible(l.chain));
  const result=Object.freeze({polygons:Object.freeze(polygons),lines:Object.freeze(lines),points:sceneryPoints()});
  cached=new WeakRef(result);
  return result;
 };
 return {scenery,sceneryPoints};
}
// The OSM route starts on the edge of this tee rather than at its centre.
// Keep the source projection and survey polygon fixed; only change where
// a fresh shot starts and where the shared pair of markers is placed.
function correctedTee(survey,h){
 if(survey.id!=='royal-melbourne'||h.number!==6)return h.tee;
 const mapped=survey.geometry.polygons.find(([kind,id])=>kind==='tee'&&id===747778962);
 if(!mapped)return h.tee;
 const ring=mapped[2].map(p=>h.fromWorld(...p));
 let twiceArea=0,x=0,z=0;
 for(let i=0;i<ring.length;i++){
  const [a,b]=ring[i],[c,d]=ring[(i+1)%ring.length],cross=a*d-b*c;
  twiceArea+=cross;x+=(a+c)*cross;z+=(b+d)*cross;
 }
 if(Math.abs(twiceArea)<1)return h.tee;
 const centre=[x/(3*twiceArea),z/(3*twiceArea)];
 const [cx,cz]=centre;
 return [-1.72,0,1.72].every(dx=>[cz-.15,cz+.15].every(dz=>h.mappedSurface(cx+dx,dz)==='tee'))?centre:h.tee;
}
function makeSourcedHole(survey,no,{seaHeight=null,theme='survey',profile=null,bunkerRelief=null}){
 const surveyed=survey.toHole(no),tee=correctedTee(survey,surveyed);
 const h={...surveyed,tee},modeled=Boolean(profile),teeElevation=modeled?0:h.height(...tee);
 const teeLie=h.mappedSurface(...h.tee),modeledTee=teeLie!=='tee';
 if(![3,4,5].includes(h.par)||!Number.isFinite(teeElevation)||!modeled&&!Number.isFinite(h.height(...h.pin))||
    ['water','building','sand'].includes(teeLie)||h.mappedSurface(...h.pin)!=='green'){
  throw new TypeError('Incomplete tee, green, par or elevation for hole '+no);
 }
 const route=Object.freeze(h.relative.map((p,i)=>Object.freeze((i?p:tee).slice())));
 const estimatedHeight=modeled?makeReferenceHeight(surveyed.relative,profile.grade):null;
 const positions=route.concat(h.greenPolygon??[]);
 const x=positions.map(p=>p[0]),z=positions.map(p=>p[1]);
 const bounds=Object.freeze([Math.floor(Math.min(...x)-115),Math.ceil(Math.max(...x)+115),
  Math.floor(Math.min(...z)-54),Math.ceil(Math.max(...z)+74)]);
 const tileLims=survey.bounds;
 const worldAt=h.toWorld; // easting/northing offsets relative to the source file's origin
 const mappedAt=(x,z)=>{
  const sample=stream?.at(x,z);
  return sample&&sample.distance<=stream.halfWidth?'water':h.mappedSurface(x,z);
 };
 const coastDistance=(x,z)=>survey.coastDistance(...worldAt(x,z)); // positive points landward
 const rawHeight=(x,z)=>{
  if(modeled)return estimatedHeight(x,z);
  const measured=h.height(x,z);
  return measured===null?null:measured-teeElevation;
 };
 const stream=survey.id==='carnoustie'?makeBarryBurn(survey.geometry.lines,h.fromWorld,rawHeight,bounds):null;
 // Five-metre elevation cells cannot resolve hole-scale grades. A mapped
 // pin can inherit an unsafe, steep grade from a bank in a neighboring
 // cell. Retain the surveyed height at the pin; gently reduce that grade
 // on the central putting surface and ease back to raw grade at its edge.
 const [px,pz]=h.pin,pinY=rawHeight(px,pz),d=.45;
 const gx=((rawHeight(px+d,pz)??pinY)-(rawHeight(px-d,pz)??pinY))/(2*d);
 const gz=((rawHeight(px,pz+d)??pinY)-(rawHeight(px,pz-d)??pinY))/(2*d);
 const greenSlope=Math.hypot(gx,gz),greenOutline=h.greenPolygon;
 const puttingRelief=makeModeledGreenRelief(h.pin,greenOutline,route,profile?.greenRelief);
 // A cliff-like cell edge can sit several metres from a flatter pin.
 // Screen nearby green points before accepting the source grid grade.
 let nearbyGreenGrade=greenSlope;
 if(survey.dem?.step>=4){
  for(const r of [2,3.8])for(let i=0;i<8;i++){
   const a=i*Math.PI/4,x=px+r*Math.cos(a),z=pz+r*Math.sin(a);
   if(mappedAt(x,z)!=='green')continue;
   const g=(xx,zz)=>rawHeight(xx,zz)??pinY;
   const sx=(g(x+d,z)-g(x-d,z))/(2*d),sz=(g(x,z+d)-g(x,z-d))/(2*d);
   nearbyGreenGrade=Math.max(nearbyGreenGrade,Math.hypot(sx,sz));
  }
 }
 const normalizeGreen=(greenSlope>.075||nearbyGreenGrade>.14)&&greenOutline?.length>=3;
 const slopeScale=greenSlope>.042?.042/greenSlope:1;
 const ramp=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
 function playableHeight(x,z){
  const y=rawHeight(x,z),dx=x-px,dz=z-pz;
  if(y===null)return y;
  if(puttingRelief){
   const relief=puttingRelief(x,z);
   if(relief&&mappedAt(x,z)==='green')return y+relief;
  }
  if(bunkerRelief){
   const depression=bunkerRelief(...worldAt(x,z));
   if(depression&&mappedAt(x,z)==='sand')return y+depression;
  }
  if(puttingRelief||!normalizeGreen||dx*dx+dz*dz>=64||mappedAt(x,z)!=='green')return y;
  let edge=Infinity;
  for(let i=0,j=greenOutline.length-1;i<greenOutline.length;j=i++){
   const a=greenOutline[j],b=greenOutline[i],u=b[0]-a[0],v=b[1]-a[1],q=u*u+v*v;
   if(q<1e-8)continue;
   const f=Math.max(0,Math.min(1,((x-a[0])*u+(z-a[1])*v)/q));
   edge=Math.min(edge,Math.hypot(x-a[0]-f*u,z-a[1]-f*v));
  }
  const fade=(1-ramp((Math.hypot(dx,dz)-2.4)/5.6))*ramp(edge/1.30);
  const adjusted=pinY+slopeScale*(gx*dx+gz*dz);
  return y+(adjusted-y)*fade;
 }
 const surveyHeight=(x,z)=>{
  const [e,n]=worldAt(x,z);
  if(e<tileLims[0]||e>tileLims[2]||n<tileLims[1]||n>tileLims[3])return null;
  const y=playableHeight(x,z);
  return stream?stream.lower(x,z,y):y;
 };
 const [e0,n0]=survey.dem?.start??tileLims;
 const e1=modeled?tileLims[2]:e0+survey.dem.step*(survey.dem.width-1),n1=modeled?tileLims[3]:n0+survey.dem.step*(survey.dem.height-1);
 const corners=[[e0,n0],[e0,n1],[e1,n0],[e1,n1]].map(p=>h.fromWorld(...p));
 const east=corners.map(p=>p[0]),north=corners.map(p=>p[1]);
 // This is a local-axis bounding box, not the rotated tile polygon or a
 // guarantee of a valid sample at the corners. For that use surveyHeight.
 const mapBounds=Object.freeze([Math.min(...east),Math.max(...east),Math.min(...north),Math.max(...north)]);
 function surface(x,z){
  if(x<bounds[0]||x>bounds[1]||z<bounds[2]||z>bounds[3])return 'out';
  const [e,n]=h.toWorld(x,z);
  if(e<tileLims[0]||e>tileLims[2]||n<tileLims[1]||n>tileLims[3])return 'out';
  const label=mappedAt(x,z);
  // Some maps survey the fairway but omit the tee-pad polygon. The first
  // mapped route point still locates the tee; use a clearly modeled pad.
  if(modeledTee&&!['water','building','sand','green'].includes(label)&&((x-h.tee[0])/3.4)**2+((z-h.tee[1])/6.0)**2<1)return 'tee';
  if(label&&Object.hasOwn(terrainAliases,label))return terrainAliases[label];
  // Far from the shoreline a directed coastline edge is not a land mask.
  // Limit ocean classification to low survey cells at the surveyed coast.
  const elevation=modeled?estimatedHeight(x,z):survey.dem.sample(e,n);
  if(elevation===null)return 'out';
  const coast=seaHeight!==null&&elevation<=seaHeight+3?survey.coastDistance(e,n):null;
  if(coast!==null&&coast<0)return 'water';
  return 'rough';
 }
 function height(x,z){
  const playable=surveyHeight(x,z);
  if(playable!==null)return playable;
  if(modeled)return estimatedHeight(x,z);
  // Keep the measured grade and a stable vertical origin per hole.
  // Clamp outside the raster only for scenery; such shots are out of play.
  const [e,n]=h.toWorld(x,z);
  const a=Math.max(tileLims[0],Math.min(tileLims[2],e));
  const b=Math.max(tileLims[1],Math.min(tileLims[3],n));
  return (survey.dem.sample(a,b)??teeElevation)-teeElevation;
 }
 // Extend the edge grade for graphics only. The DEM rectangle usually
 // crosses the local view diagonally, so the hole's bounds cannot be used to
 // decide where the surveyed ground ends without leaving an artificial step.
 function sceneryHeight(x,z){
  const playable=surveyHeight(x,z);
  if(playable!==null)return playable;
  if(modeled)return puttingRelief||bunkerRelief?playableHeight(x,z):estimatedHeight(x,z);
  const [e,n]=worldAt(x,z);
  const a=Math.max(e0,Math.min(e1,e)),b=Math.max(n0,Math.min(n1,n));
  const edge=survey.dem.sample(a,b);
  if(edge===null)return height(x,z);
  const fade=ramp(Math.hypot(e-a,n-b)/225);
  return (edge-teeElevation)*(1-fade)-fade*.42;
 }
 function fairway(z){
  for(let i=1;i<route.length;i++){
   const [px,pz]=route[i-1],[qx,qz]=route[i];
   if((z>=pz&&z<=qz)||(z<=pz&&z>=qz))return px+(qx-px)*(z-pz)/((qz-pz)||1);
  }
  return z<h.tee[1]?h.tee[0]:h.pin[0];
 }
 return Object.freeze({number:no,name:h.name||'Hole '+no,par:h.par,length:Math.round(h.distance),
  scorecardMeters:h.scorecardMeters,bearing:h.bearing,bounds,tee:Object.freeze(h.tee),pin:Object.freeze(h.pin),hasBurn:false,
  theme,route,teeElevation,modeledTee,seaLevel:seaHeight===null?null:seaHeight-teeElevation,surveyResolution:survey.dem?.step??null,terrainMode:modeled?'modeled':'measured',
  fairway,height,surface,worldAt,mappedAt,coastDistance,surveyHeight,sceneryHeight,mapBounds,stream,
  flightLandmark:survey.id==='turnberry'&&no===9?Object.freeze(h.fromWorld(...TURNBERRY_LIGHT_GRID)):null,
  ...sceneryLoader(survey.geometry,h.fromWorld,bounds)});
}
const terrainById=new Map([
 ['pebble-beach',['pebble','pacific-coast',1.25,'USGS 3DEP elevation · 5 m grid']],
 ['augusta-national',['augusta','wooded-park',null,'USGS 3DEP elevation · 5 m grid']],
 ['abu-dhabi-national',['abu-dhabi','desert-oasis']],
 ['bethpage-black',['bethpage','wooded-park',null,'USGS 3DEP elevation · 5 m grid']],
 ['cape-kidnappers',['cape-kidnappers','maritime-cliffs',0,'LINZ Hawke’s Bay elevation · 5 m grid']],
 ['carnoustie-championship',['carnoustie','links',null,'Scottish LiDAR terrain · 5 m grid']],
 ['emirates-majlis',['emirates','desert-oasis']],
 ['oakmont',['oakmont','wooded-park',null,'USGS 3DEP elevation · 5 m grid']],
 ['pine-valley',['pine-valley','wooded-park',null,'USGS 3DEP elevation · 5 m grid']],
 ['pinehurst-no-2',['pinehurst','carolina-sandhills',null,'USGS 3DEP elevation · 5 m grid']],
 ['prestwick',['prestwick','links',0,'Scottish LiDAR terrain · 5 m grid']],
 ['royal-county-down',['royal-county-down','links']],
 ['royal-melbourne-west',['royal-melbourne','sandbelt']],
 ['shinnecock-hills',['shinnecock','links',null,'USGS 3DEP elevation · 5 m grid']],
 ['torrey-pines-south',['torrey-pines','maritime-cliffs',1.25,'USGS 3DEP elevation · 5 m grid']],
 ['tpc-sawgrass-stadium',['sawgrass','wetland-park',null,'USGS 3DEP elevation · 5 m grid']],
 ['turnberry-ailsa',['turnberry','links',0,'Scottish LiDAR terrain · 5 m grid']],
 ['valderrama',['valderrama','mediterranean',null,'Spain IGN elevation · 5 m grid']],
 ['wentworth-west',['wentworth','wooded-park',null,'Environment Agency LiDAR · 5 m grid']],
 ['ulriksdals-gk',['ulriksdal','open-park']],
 ['ullna-golf-cc',['ullna','lakeside',null,'Copernicus WorldDEM-30 · modeled course detail']],
]);

/** Draft courses remain hidden in production. The development entry point
 * must opt in explicitly to unpublished elevation and reference profiles. */
export async function fetchSurveyCourse(id,options={}){
 if(Object.hasOwn(paradeFactories,id))return paradeFactories[id](courseEntry(id));
 if(id===RAGNAROK_ID)return createRagnarok(courseEntry(id));
 if(id===ASHFALL_COUNTY_ID)return createAshfallCounty(courseEntry(id));
 if(id===LANTERN_DISTRICT_ID)return createLanternDistrict(courseEntry(id));
 if(id===COPPER_SPIRES_ID)return createCopperSpires(courseEntry(id));
 if(id===HANGAR_ID||id===POLAR_ID)return createCreativeVenue(courseEntry(id));
 if(id===SAKURA_ID)return createSakuraCourse(courseEntry(id));
 if(id===ELDERWILD_ID)return createElderwildCourse(courseEntry(id));
 if(id===GRANVIK_ID)return createGranvikCourse(courseEntry(id));
 const meta=courseEntry(id),settings=terrainById.get(id);
 if(!settings||(!['survey','published'].includes(meta?.status)&&!options.allowDraft))throw new RangeError('No playable survey for course: '+id);
 const [sourceId,theme,seaHeight=null,terrainCredit]=settings,modeled=!terrainCredit;
 const {loadCourseSources}=await import('./courses/source-terrain.mjs');
 const relief=async()=>{
  if(!modeled)return null;
  const response=await (options.fetchFile??fetch)(new URL('../../courses/'+id+'.relief.json',import.meta.url));
  if(!response.ok)throw new Error('Missing reference terrain for '+id);
  return verifyReliefProfile(await response.json(),id,meta.holeCount);
 };
 const [survey,profile]=await Promise.all([loadCourseSources(sourceId,{...options,terrain:!modeled}),relief()]);
 if(survey.id!==sourceId||(!modeled&&!survey.dem)||survey.count!==meta.holeCount)throw new TypeError('Course routing and terrain do not match the catalog');
 const bunkerRelief=['abu-dhabi-national','ulriksdals-gk','ullna-golf-cc'].includes(id)?makeModeledBunkerRelief(survey.geometry.polygons):null;
 const holes=Object.freeze(Array.from({length:survey.count},(_,i)=>makeSourcedHole(survey,i+1,{theme,seaHeight,profile:profile?.holes[i],bunkerRelief})));
 const modeledCredit=profile?.holes.some(h=>h.greenRelief)
   ?'Modeled terrain · estimated green contours and bunker depths':'Modeled elevation · course guide references';
 return Object.freeze({...meta,holes,terrainMode:modeled?'modeled':'measured',
  credits:Object.freeze([terrainCredit??modeledCredit,survey.geometry.credit]),sourceReferences:profile?.sources??null});
}
