import {writeFile,readFile,mkdir} from 'node:fs/promises';
import {dirname} from 'node:path';
import {loadCourse,selectHole,height,surface,currentCourse,pin} from '../../course.mjs';

const output=process.argv[2];if(!output)throw new Error('Pass output JSON path.');
await loadCourse('pebble-beach',{fetchFile:async u=>new Response(await readFile(u))});
selectHole(7,'pebble-beach');
const hole=currentCourse.holes[6];
// Exactly the boundary of the existing render patch; original data is read-only.
const rect=[-78,47.19,53,162.20],nx=501,nz=437;
const [x0,x1,z0,z1]=rect;
const palette=['green','fairway','tee','rough','heavy','sand','water','gravel','out'];
const grid=[],lies=[];
for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
 const x=x0+(x1-x0)*i/nx,z=z0+(z1-z0)*j/nz;
 grid.push(Math.round(height(x,z)*1e5)/1e5);
 const lie=palette.indexOf(surface(x,z));lies.push(lie<0?8:lie);
}
const contours=hole.scenery().polygons
 .filter(a=>['green','fairway','rough','tee','sand'].includes(a.kind))
 .filter(a=>a.outline.every(([x,z])=>x>x0+.15&&x<x1-.15&&z>z0+.15&&z<z1-.15))
 .map(({kind,outline,holes})=>({kind,outline,holes}));
const exact=[[-4,98.3180353274767],pin,[1.7061223977763007,107.59859605010531]].map(p=>[...p,height(...p)]);
await mkdir(dirname(output),{recursive:true});
await writeFile(output,JSON.stringify({rect,nx,nz,grid,lies,palette,contours,exact,sea:hole.seaLevel,credits:currentCourse.credits}));
console.log(`${contours.length} original survey contours, ${grid.length} sampled heights`);
