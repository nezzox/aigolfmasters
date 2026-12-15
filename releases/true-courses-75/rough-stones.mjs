// Fixed world positions shared by the GPU cover worker and shot simulation.
// Only prominent stones are solid. Tiny grit in the cover is cosmetic.
export const STONE_TILE_SIZE=12;
export const SOLID_STONE_MIN=.25;
const TAU=2*Math.PI;
const fract=x=>x-Math.floor(x);
const f=Math.fround;
const rockLies=new Set(['rough','heavy','desert']);
const randFrom=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296;};

export function roughStones(col,row,lieAt,prevalence){
 const rng=randFrom(Math.imul(col^0x3e17b21,0x535961)+Math.imul(row^0x145cb23,0xccab47));
 const stones=[];
 for(let i=0;i<4;i++){
  // Stratification prevents adjacent collision volumes from overlapping.
  const x=f(col*STONE_TILE_SIZE+(i%2)*6+1+4*rng());
  const z=f(row*STONE_TILE_SIZE+Math.floor(i/2)*6+1+4*rng());
  const size=f(.255+.205*rng()),spin=f(rng()),chance=rng();
  if(!rockLies.has(lieAt(x,z))||chance>Math.min(.83,.20+2.35*prevalence))continue;
  if(![[-.60,0],[.60,0],[0,-.60],[0,.60]].every(([dx,dz])=>rockLies.has(lieAt(x+dx,z+dz))))continue;
  stones.push({id:col+':'+row+':'+i,x,z,size,spin});
 }
 return stones;
}

// The shader uses these same axes. An inset fits inside the octagonal
// render shell, so brushes at the very edge don't hit empty space.
function stoneVolume(stone,height,radius){
 const {id,x,z,size,spin}=stone,angle=spin*TAU;
 return {id,x,z,y:f(height(x,z)-.009),c:Math.cos(angle),s:Math.sin(angle),
  rx:size*(.95+.15*spin)*.91+radius,
  ry:size*(.47+.16*fract(spin*17))*.91+radius,
  rz:size*(.68+.21*fract(spin*21))*.91+radius};
}
export function makeStoneSweep(lieAt,height,prevalence,ballRadius){
 const tiles=new Map();
 function get(col,row){
  const key=col+':'+row;
  let found=tiles.get(key);
  if(found){tiles.delete(key);tiles.set(key,found);return found;}
  found=roughStones(col,row,lieAt,prevalence).map(stone=>stoneVolume(stone,height,ballRadius));
  tiles.set(key,found);
  if(tiles.size>256)tiles.delete(tiles.keys().next().value);
  return found;
 }
 return function sweep(a,b,limit=1){
  if(limit<=0)return null;
  const [dx,dy,dz]=b.map((v,i)=>v-a[i]);
  if(dx*dx+dy*dy+dz*dz<1e-12)return null;
  // Golf's simulation samples the terrain before each call. If the ball
  // is well above both ends of this short segment, no low stone can hit.
  if(a[1]-height(a[0],a[2])>.63&&b[1]-height(b[0],b[2])>.63)return null;
  let first=null;
  for(let i=Math.floor(Math.min(a[0],b[0])/STONE_TILE_SIZE);i<=Math.floor(Math.max(a[0],b[0])/STONE_TILE_SIZE);i++){
   for(let j=Math.floor(Math.min(a[2],b[2])/STONE_TILE_SIZE);j<=Math.floor(Math.max(a[2],b[2])/STONE_TILE_SIZE);j++){
    for(const {id,x,y,z,c,s,rx,ry,rz} of get(i,j)){
     const qx=a[0]-x,qz=a[2]-z;
     const px=(qx*c+qz*s)/rx,py=(a[1]-y)/ry,pz=(qz*c-qx*s)/rz;
     const vx=(dx*c+dz*s)/rx,vy=dy/ry,vz=(dz*c-dx*s)/rz;
     const A=vx*vx+vy*vy+vz*vz,B=px*vx+py*vy+pz*vz,C=px*px+py*py+pz*pz-1;
     const discriminant=B*B-A*C;
     if(A<1e-12||B>=0||C<-1e-8||discriminant<=0)continue;
     const t=Math.max(0,(-B-Math.sqrt(discriminant))/A);
     if(t>=(first?.t??limit))continue;
     const nx=(px+t*vx)/rx,ny=(py+t*vy)/ry,nz=(pz+t*vz)/rz,norm=Math.hypot(nx,ny,nz);
     first={t,kind:'stone',id,normal:[(nx*c-nz*s)/norm,ny/norm,(nx*s+nz*c)/norm]};
    }
   }
  }
  return first;
 };
}

export function reboundFromStone(v,normal){
 const into=Math.min(0,v.reduce((sum,n,i)=>sum+n*normal[i],0));
 // Harder than bark, but neither an elastic spring nor a speed boost.
 return v.map((n,i)=>(n-into*normal[i])*.81-into*normal[i]*.52);
}
