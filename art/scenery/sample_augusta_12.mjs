import {readFile} from 'node:fs/promises';
import {loadCourse,selectHole,height,surface} from '../../course.mjs';
import {makeWaterTable} from '../../course-landscape.mjs';
import {augustaCreekLevel} from '../../augusta-12-art.mjs';

await loadCourse('augusta-national',{fetchFile:async url=>new Response(await readFile(url))});
const hole=selectHole(12,'augusta-national');
const pond=makeWaterTable(hole,height).lakeAt(2,135);
let seed=12115;
const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const sites=[];
const ring=pond.outline;
for(let i=0;i<ring.length;i++){
 const a=ring[i], b=ring[(i+1)%ring.length], dx=b[0]-a[0], dz=b[1]-a[1], span=Math.hypot(dx,dz);
 if(span<.3||Math.min(a[1],b[1])<117||Math.max(a[1],b[1])>171)continue;
 for(let d=(.35+rand()*.85);d<span-.16;d+=.70+rand()*1.37){
  const x=a[0]+dx*d/span,z=a[1]+dz*d/span;
  if(Math.abs(x-5)>43||Math.hypot(x-5,z-143)>48)continue;
  const u=dx/span,v=dz/span,t=pond.within(x-v*.35,z+u*.35)?1:-1;
  const nx=-v*t,nz=u*t,gx=x-nx*.68,gz=z-nz*.68;
  const shore=surface(gx,gz), rise=height(gx,gz)-augustaCreekLevel(pond.level,x,z);
  if(!['fairway','rough','heavy','out'].includes(shore)||rise<.18||rise>2.05)continue;
  const shift=.54+rand()*.53, sx=x+nx*shift,sz=z+nz*shift;
  const width=.23+rand()*.56, depth=.22+rand()*.20;
  // Do not cover dry playing lies. Leave intermittent open gaps.
  const patch=.53+.24*Math.sin(x*.31+z*.16)+.20*Math.sin(x*.67-z*.25);
  if(rand()>patch||![-1,0,1].every(k=>[.12,depth].every(j=>pond.within(sx+k*u*width-nx*j,sz+k*v*width-nz*j))))continue;
  const level=augustaCreekLevel(pond.level,sx,sz);
  sites.push({x:sx,z:sz,y:level,angle:Math.atan2(v,u),width,depth,
   rise:Math.min(rise,.68),grass:rand()<.76,wetX:nx,wetZ:nz});
 }
}
console.log(JSON.stringify(sites));
