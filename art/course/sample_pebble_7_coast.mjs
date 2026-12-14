import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {dirname} from 'node:path';
import {loadCourse,selectHole,currentHole,height,surface} from '../../course.mjs';
import {pacificTerrain} from '../../pebble-world.mjs';

const path=process.argv[2];if(!path)throw Error('Pass output JSON path.');
await loadCourse('pebble-beach',{fetchFile:async u=>new Response(await readFile(u))});
selectHole(7,'pebble-beach');
const h=currentHole,rect=[-278,44,-30,155],step=.52;
const [x0,x1,z0,z1]=rect,nx=Math.ceil((x1-x0)/step),nz=Math.ceil((z1-z0)/step);
const near=(x,z)=>x>=-78&&x<=47.19&&z>=53&&z<=162.2;
const ground=(x,z)=>near(x,z)?height(x,z):pacificTerrain(h,x,z);
const farPatches=[[-480,-78,-180,353],[47.19,400,-180,353],[-78,47.19,-180,53],[-78,47.19,162.2,353]];
// The backdrop uses four-metre triangles. Take their real interpolated height
// into account so the art shell doesn't unexpectedly disappear behind them.
function drawnGround(x,z,y){
 if(near(x,z))return y;
 const [a,b,c,d]=farPatches.find(([a,b,c,d])=>x>=a&&x<=b&&z>=c&&z<=d);
 const dx=(b-a)/Math.ceil((b-a)/4),dz=(d-c)/Math.ceil((d-c)/4);
 const u=(x-a)/dx,v=(z-c)/dz,i=Math.floor(u),j=Math.floor(v),px=a+i*dx,pz=c+j*dz,s=u-i,t=v-j;
 const A=ground(px,pz),B=ground(px+dx,pz),C=ground(px,pz+dz),D=ground(px+dx,pz+dz);
 return s+t<=1? A*(1-s-t)+B*s+C*t : D*(s+t-1)+C*(1-s)+B*(1-t);
}
const rows=[];
const playable=new Set(['green','fairway','tee','sand']);
for(let j=0;j<=nz;j++){
 const z=z0+(z1-z0)*j/nz,row=[];rows.push(row);
 for(let i=0;i<=nx;i++){
  const x=x0+(x1-x0)*i/nx,coast=h.coastDistance(x,z);
  if(coast===null||coast< -5||coast>23||h.surveyHeight(x,z)===null){row.push(null);continue;}
  const y=ground(x,z),above=y-h.seaLevel;
  if(above< -2||above>24){row.push(null);continue;}
  const dx=ground(x+.62,z)-ground(x-.62,z),dz=ground(x,z+.62)-ground(x,z-.62);
  const inlandX=(h.coastDistance(x+.75,z)??coast)-(h.coastDistance(x-.75,z)??coast);
  const inlandZ=(h.coastDistance(x,z+.75)??coast)-(h.coastDistance(x,z-.75)??coast);
  const grade=Math.max(0,(dx*inlandX+dz*inlandZ)/(1.24*Math.max(.2,Math.hypot(inlandX,inlandZ))));
  const keep=[0,.85,1.7].find(d=>[[d,0],[-d,0],[0,d],[0,-d]].some(([a,b])=>playable.has(surface(x+a,z+b))))??3;
  const edge=Math.min(x-x0,x1-x,z-z0,z1-z);
  row.push([x,z,y,drawnGround(x,z,y),coast,grade,keep,edge].map(n=>Math.round(n*1e4)/1e4));
 }
}
await mkdir(dirname(path),{recursive:true});
await writeFile(path,JSON.stringify({rows,sea:h.seaLevel}));
