import {courseEntry} from '../course.mjs';

export function previewSelection(search){
 const query=new URLSearchParams(search);
 const explicit=courseEntry(query.get('course'));
 const id=explicit?.id??'pebble-beach';
 const hole=Number(query.get('hole'));
 const number=Number.isInteger(hole)&&hole>=1&&hole<=18?hole:explicit&&id!=='pebble-beach'?1:7;
 return {id,number,pilot:id==='pebble-beach'&&number===7};
}

export function puttingPoint(hole,surface){
 const [x,z]=hole.pin,[tx,tz]=hole.tee;
 const start=Math.atan2(tz-z,tx-x);
 // Prefer the normal approach side, but stay within the real putting polygon.
 for(const radius of [8.6,7.1,5.6,4.2,3,2.1])for(const offset of [0,.32,-.32,.68,-.68,1.02,-1.02,1.57,-1.57,2.1,-2.1,Math.PI]){
  const a=start+offset,p=[x+radius*Math.cos(a),z+radius*Math.sin(a)];
  if(surface(...p)==='green'&&[[.26,0],[-.26,0],[0,.26],[0,-.26]].every(([dx,dz])=>surface(p[0]+dx,p[1]+dz)==='green'))
   return p;
 }
 throw new Error('No safe preview putt for hole '+hole.number);
}

function axis(low,centre,high){
 const values=[low];
 for(const [end,step] of [[centre-92,5.4],[centre-32,2.2],[centre+32,.31],[centre+92,2.2],[high,5.4]]){
  const next=Math.min(end,high),from=values.at(-1),n=Math.ceil((next-from)/step);
  for(let i=1;i<=n;i++)values.push(from+(next-from)*i/n);
 }
 return values;
}

/** One continuous nonuniform grid, so coarse terrain cannot crack at a tile seam. */
export function flightPatches(h,anchor){
 const [minX,maxX,minZ,maxZ]=h.bounds;
 const [x,z]=anchor,x0=minX-190,x1=maxX+190,z0=minZ-185,z1=maxZ+205;
 const xs=axis(x0,x,x1),zs=axis(z0,z,z1),nx=xs.length-1,nz=zs.length-1;
 return [{x0,z0,nx,nz,dx:(x1-x0)/nx,dz:(z1-z0)/nz,xs,zs}];
}
