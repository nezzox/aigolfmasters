import {test} from 'node:test';
import assert from 'node:assert/strict';
import {COURSE_CATALOG,loadCourse,selectHole} from '../course.mjs';
import {HANGAR_ID,POLAR_ID,hangarRoof} from '../courses/creative-venues.mjs';
import {buildCreativeArt,confineIndoorCamera,liveVenueBoard,placeArenaBoards} from '../creative-venue-art.mjs';
import {weatherForHole,weatherForVenue} from '../weather.mjs';
import {shopClubs,starterClubs} from '../equipment.mjs';
import {simulate} from '../golf.mjs';

test('both new Creative Courses have 18 separate real playing layouts and par 72',async()=>{
 for(const id of [HANGAR_ID,POLAR_ID]){
  assert.equal(COURSE_CATALOG.find(c=>c.id===id).creative,true);
  const c=await loadCourse(id);
  assert.equal(c.holes.length,18);
  assert.equal(c.holes.reduce((n,h)=>n+h.par,0),72);
  assert.equal(new Set(c.holes.map(h=>h.name)).size,18);
  assert.equal(new Set(c.holes.map(h=>JSON.stringify(h.route))).size,18);
  for(const h of c.holes){
   assert.equal(h.surface(...h.tee),'tee');
   assert.equal(h.surface(...h.pin),'green');
   assert.ok(h.length>125&&h.length<560);
   assert.ok(h.scenery().polygons.filter(p=>p.kind==='sand').length>=2);
   for(const [x,z] of h.route)assert.notEqual(h.surface(x,z),'out',h.name);
   if(id===HANGAR_ID){
    const c=confineIndoorCamera([200,100,1000],h);
    assert.ok(c[0]>0&&c[0]<h.shell.halfWidth&&c[1]<hangarRoof(h.shell.halfWidth,c[0])&&c[2]<h.shell.start+h.shell.sectionLength);
    assert(h.scenery().polygons.filter(p=>p.kind==='sand').length>=(h.par===3?2:5));
    assert.deepEqual(new Set(placeArenaBoards(h,h.height).map(b=>b.key)),new Set(['arena_promo','arena_live']));
   }else{
    const z=h.pin[1]*.6,x=h.fairway(z);
    const outward=Array.from({length:60},(_,dx)=>h.mappedAt(x+dx,z));
    assert(outward.includes('fairway')&&outward.includes('heavy')&&outward.at(-1)==='out');
    assert(h.sceneryPoints().some(p=>p.kind==='polar-snowman'));
    assert(h.sceneryPoints().some(p=>p.kind==='polar-igloo'));
   }
  }
 }
});

test('Blender structures remain separate from play and the hangar boards track real inputs',async()=>{
 for(const id of [HANGAR_ID,POLAR_ID]){
  const h=(await loadCourse(id)).holes[0], arts=buildCreativeArt({tri:(out,col,mat,...p)=>out.push(...p.flat(),...col,mat),
   quad:(out,col,mat,...p)=>out.push(...p.flat(),...col,mat),box:(out,x,y,z,w,H,d,col,mat)=>out.push(x,y,z,w,H,d,...col,mat),hole:h,ground:h.height});
  assert.ok(arts.grounded.length>10000&&arts.grounded.every(Number.isFinite));
  assert.equal(arts.shell.length>0,id===HANGAR_ID);
  assert.ok(arts.shell.every(Number.isFinite));
  if(id===HANGAR_ID){
   const f=(ball,peers=[])=>{
    const out=[];
    const push=(dst,col,M,...p)=>dst.push(...p.flat(),...col,M);
    liveVenueBoard({tri:push,quad:push,out,hole:h,boards:arts.boards,eye:[0,1.8,0],robot:h.tee,clock:50,ball,peers});
    return out;
   };
   assert.ok(f({x:0,z:30,y:0}).length>0);
   assert.notDeepEqual(f({x:0,z:30,y:0}),f({x:4,z:50,y:14},[{ball:[11,53]}]));
  }
 }
});

test('the hangars stay dry and calm; polar weather is dry and retains outdoor wind',async()=>{
 const hangar=(await loadCourse(HANGAR_ID)).holes[3],polar=(await loadCourse(POLAR_ID)).holes[3];
 const prior={side:3,tail:2,gust:.2,rain:.72,wet:.66};
 assert.deepEqual(weatherForVenue(hangar,83,64000,prior),{side:0,tail:0,gust:0,rain:0,wet:0});
 assert.deepEqual(weatherForVenue(polar,83,64000,prior),{...prior,rain:0,wet:0});
 assert.deepEqual(weatherForVenue({bearing:31},1000,460000),weatherForHole(1000,460000,31));
});

test('authored roof rises over all sanctioned tee shots in the indoor venue',async()=>{
 const {holes}=await loadCourse(HANGAR_ID);
 const clubs=[...starterClubs,...shopClubs].filter(c=>c.loft);
 const maxLoft=clubs.sort((a,b)=>b.loft-a.loft)[0];
 try{
  for(const h of holes){
   selectHole(h.number,HANGAR_ID);
   const shot=simulate({from:h.tee,target:h.route[1],club:maxLoft,curve:0,spin:100,
    weather:{side:0,tail:0,wet:0},outcomeIndex:0,skills:{power:200,control:200,curve:200,spin:200}});
   assert(shot.frames.every(f=>f.y<hangarRoof(h.shell.halfWidth,f.x)),h.name);
  }
 }finally{selectHole(1);}
});

test('all Skyfoundry advert and data-board footprints stay off playable lies',async()=>{
 const {holes}=await loadCourse(HANGAR_ID);
 for(const h of holes){
  const boards=placeArenaBoards(h,h.height);
  assert(boards.some(b=>b.key==='arena_promo')&&boards.some(b=>b.key==='arena_live'),h.name);
  for(const {x,z,yaw,scale} of boards){
   assert(scale*29<=11,h.name);
   const s=Math.sin(yaw),c=Math.cos(yaw);
   for(let u=-14.5;u<=14.5;u+=.5)for(let v=-.855;v<=2.015;v+=.25){
    const U=x+(u*c-v*s)*scale,V=z+(u*s+v*c)*scale;
    assert.equal(h.mappedAt(U,V),'out',h.name);
    assert(Math.abs(U)<h.shell.halfWidth-7,h.name);
   }
  }
 }
});

test('all polar icefields and sign feet intersect snow even across steep hills',async()=>{
 const {holes}=await loadCourse(POLAR_ID);
 for(const h of holes){
  for(const p of h.sceneryPoints().filter(p=>['polar-icefield','polar-marker'].includes(p.kind))){
   const vertices=buildCreativeArt({
    tri:(out,_col,_mat,...p)=>out.push(...p),
    hole:{...h,sceneryPoints:()=>[p]},ground:h.height
   }).grounded;
   const buried=vertices.filter(([x,y,z])=>y<h.height(x,z)-.12);
   assert(buried.length>30,h.name+' '+p.kind);
   if(p.kind==='polar-icefield'){
    const [x0,z0]=p.location;
    for(const side of [-1,1]){
     assert(buried.some(([x,,z])=>(x-x0)*side>6&&Math.abs(z-z0)>2),h.name);
    }
    assert(vertices.some(([x,y,z])=>y>h.height(x,z)+3),h.name);
   }else{
    const [x0,z0]=p.location,{yaw,scale}=p.tag;
    const c=Math.cos(yaw),s=Math.sin(yaw);
    for(const side of [-1,1]){
     assert(buried.filter(([x,y,z])=>
      ((x-x0)*c+(z-z0)*s)*side>.35*scale&&Math.abs(y-h.height(x,z)+.2*scale)<.001
     ).length>=10,h.name+' both sign posts');
    }
   }
  }
 }
});
