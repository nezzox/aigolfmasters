import {MAT} from './world-art.mjs';

const CELL=7;
const cover=new Set([MAT.foliage,MAT.leafCard,MAT.treeLeaves,MAT.pine,MAT.bark,MAT.heather,MAT.gorse,MAT.coastalRock]);
const solid=new Set([MAT.stone,MAT.roof,MAT.glass,MAT.metal,MAT.coastalRock]);

// Index actual foliage/walls on the hole. Grass blades and road paint are
// intentionally excluded; making them opaque would upset the low putt camera.
export function makeShotOccluders(foliage=[],structures=[]){
 const bins=new Map(),vertices=[];
 for(const [mesh,accept] of [[foliage,cover],[structures,solid]])for(let i=0;i<mesh.length;i+=21){
  if(!accept.has(mesh[i+6]))continue;
  const ax=mesh[i],ay=mesh[i+1],az=mesh[i+2];
  const bx=mesh[i+7],by=mesh[i+8],bz=mesh[i+9];
  const cx=mesh[i+14],cy=mesh[i+15],cz=mesh[i+16];
  const minX=Math.floor(Math.min(ax,bx,cx)/CELL),maxX=Math.floor(Math.max(ax,bx,cx)/CELL);
  const minZ=Math.floor(Math.min(az,bz,cz)/CELL),maxZ=Math.floor(Math.max(az,bz,cz)/CELL);
  const id=vertices.length/9;
  vertices.push(ax,ay,az,bx-ax,by-ay,bz-az,cx-ax,cy-ay,cz-az);
  for(let x=minX;x<=maxX;x++)for(let z=minZ;z<=maxZ;z++){
   const k=x+':'+z;
   let bucket=bins.get(k);if(!bucket)bins.set(k,bucket=[]);
   bucket.push(id);
  }
 }
 const mesh=new Float32Array(vertices),seen=new Uint32Array(mesh.length/9);
 let tick=0;
 function ray(eye,point){
  const [x,y,z]=eye,dx=point[0]-x,dy=point[1]-y,dz=point[2]-z;
  const minX=Math.floor(Math.min(x,point[0])/CELL),maxX=Math.floor(Math.max(x,point[0])/CELL);
  const minZ=Math.floor(Math.min(z,point[2])/CELL),maxZ=Math.floor(Math.max(z,point[2])/CELL);
  if(++tick===0xffffffff){seen.fill(0);tick=1;}
  for(let ix=minX;ix<=maxX;ix++)for(let iz=minZ;iz<=maxZ;iz++){
   const bucket=bins.get(ix+':'+iz);if(!bucket)continue;
   for(const id of bucket){
    if(seen[id]===tick)continue;seen[id]=tick;
    const i=id*9;
    const ux=mesh[i+3],uy=mesh[i+4],uz=mesh[i+5];
    const vx=mesh[i+6],vy=mesh[i+7],vz=mesh[i+8];
    const hx=dy*vz-dz*vy,hy=dz*vx-dx*vz,hz=dx*vy-dy*vx;
    const det=ux*hx+uy*hy+uz*hz;
    if(Math.abs(det)<1e-8)continue;
    const px=x-mesh[i],py=y-mesh[i+1],pz=z-mesh[i+2];
    const a=(px*hx+py*hy+pz*hz)/det;
    if(a<0||a>1)continue;
    const qx=py*uz-pz*uy,qy=pz*ux-px*uz,qz=px*uy-py*ux;
    const b=(dx*qx+dy*qy+dz*qz)/det;
    if(b<0||a+b>1)continue;
    const t=(vx*qx+vy*qy+vz*qz)/det;
    if(t>0&&t<.985)return true;
   }
  }
  return false;
 }
 return {ray};
}

export function shotSightBlocked(eye,point,ground,occlusion){
 if(occlusion?.ray(eye,point))return true;
 const [x,y,z]=eye,dx=point[0]-x,dy=point[1]-y,dz=point[2]-z;
 const segments=Math.max(2,Math.ceil(Math.hypot(dx,dz)/.75));
 for(let step=0;step<segments;step++){
  const t=step/segments,clearance=step===0?.34:.045*(1-t);
  if(y+dy*t<ground(x+dx*t,z+dz*t)+clearance)return true;
 }
 return false;
}

const offsets=[[0,.7,0],[-.75,.28,0],[.75,.28,0],[0,.32,1],
 [-1.6,.65,0],[1.6,.65,0],[0,1.58,.65],[-1.28,.97,1.5],[1.28,.97,1.5],
 [0,.90,2.1],[-2.65,1.1,.72],[2.65,1.1,.72],[0,2.65,1.1],
 [-3.45,2.0,1.1],[3.45,2.0,1.1],[0,1.9,3.8],[-1.65,1.65,3.55],[1.65,1.65,3.55],
 [0,4.0,1.1],[-4.7,2.7,.45],[4.7,2.7,.45],[-2.95,2.6,3],[2.95,2.6,3],
 [0,5.8,1.3],[0,4.1,5.3],[-4.2,4.2,3],[4.2,4.2,3],[0,5.2,6]];

// The aim line stays unchanged. Move the lens up, sideways or closer, in
// that order of cost, rather than deleting scenery or pivoting 180 degrees.
export function clearShotEye(eye,subjects,ground,occlusion,prefer=null){
 if(!subjects.length)return eye;
 const cost=at=>subjects.reduce((n,p,i)=>n+(shotSightBlocked(at,p,ground,occlusion)?(i===0?2:1):0),0);
 let score=cost(eye),best=eye;
 if(!score)return eye;
 if(prefer&&!cost(prefer))return prefer;
 const [x,,z]=eye,[tx,,tz]=subjects[0];
 const d=Math.hypot(tx-x,tz-z),dx=d>.05?(tx-x)/d:0,dz=d>.05?(tz-z)/d:1;
 for(const [flank,height,forward] of offsets){
  const advance=Math.min(Math.max(0,d-1.6),forward);
  const px=x+dx*advance+dz*flank,pz=z+dz*advance-dx*flank;
  const test=[px,Math.max(eye[1]+height,ground(px,pz)+.55),pz];
  const hit=cost(test);
  if(hit<score){best=test;score=hit;if(!score)break;}
 }
 return best;
}

export function gameplayCameraGuard(occlusion,ground){
 let correction=[0,0,0],lastClock=null;
 return (eye,subjects,clock)=>{
  const dt=lastClock===null?16:Math.max(8,Math.min(90,clock-lastClock));
  lastClock=clock;
  const previous=eye.map((v,i)=>v+correction[i]);
  const preferred=correction.some(x=>Math.abs(x)>.04)?previous:null;
  const goal=clearShotEye(eye,subjects,ground,occlusion,preferred);
  const ease=1-Math.exp(-dt/(goal===eye?165:48));
  const eased=previous.map((v,i)=>v+(goal[i]-v)*ease);
  const moved=subjects.some(p=>shotSightBlocked(eased,p,ground,occlusion))?goal:eased;
  correction=moved.map((v,i)=>v-eye[i]);
  return moved;
 };
}

export function shotProtectionTargets(ball,robot,aim,ground,phase,pickupProgress=null){
 const [x,z]=robot;
 if(phase==='flight'&&Math.hypot(ball[0]-x,ball[2]-z)>4)return [ball];
 const dx=(aim?.[0]??x)-x,dz=(aim?.[1]??z+1)-z,d=Math.hypot(dx,dz)||1;
 const left=dz/d||0,back=-dx/d||0;
 const step=pickupProgress===null?0:Math.sin(Math.PI*pickupProgress)**2;
 const rx=x-.77*left-dx/d*step*1.1,rz=z-.77*back-dz/d*step*1.1;
 const y=ground(rx,rz);
 return [ball,[rx,y+1.40,rz],[rx,y+.91,rz]];
}
