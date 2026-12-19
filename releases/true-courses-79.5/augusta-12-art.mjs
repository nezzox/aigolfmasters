// Display-only elevation for Rae's Creek beside Golden Bell. The mapped
// polygon, hazard tests and physical terrain are never changed.
export function augustaCreekLevel(level,x,z){
 const t=Math.max(0,Math.min(1,(87-Math.hypot(x-6,z-139))/49));
 return level+Math.max(0,-4.98-level)*t*t*(3-2*t);
}

// Conforming subdivision: adjacent faces get the same edge samples.
export function subdivideWater(a,b,c,detail,emit){
 if(!detail){emit(a,b,c);return;}
 const mid=(p,q)=>[(p[0]+q[0])*.5,(p[1]+q[1])*.5];
 const ab=mid(a,b),bc=mid(b,c),ca=mid(c,a);
 subdivideWater(a,ab,ca,detail-1,emit);
 subdivideWater(ab,b,bc,detail-1,emit);
 subdivideWater(ca,bc,c,detail-1,emit);
 subdivideWater(ab,bc,ca,detail-1,emit);
}
