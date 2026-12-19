const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function oldTreeRandom(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/2**32;};}

// Small illustrative groves on the edge of the links. A tree has its own
// seed so changing branch/leaf detail cannot move its neighbours or its core.
export function oldCourseTrees(h){
 const {tee,pin,bounds,number}=h,other=number>2,dyke=number===2,position=oldTreeRandom(784121);
 const groves=other?[[bounds[0]-15,tee[1]-16,4,14],[bounds[0]-20,tee[1]+(pin[1]-tee[1])*.46,5,21],[bounds[1]+22,pin[1]+39,4,23]]:
  dyke?[[-92,-12,4,14],[-118,96,7,21],[-128,321,7,25],[114,-38,5,21]]:
  [[-94,26,4,10],[-106,126,5,16],[-121,239,6,16],[-138,341,4,19],[-100,-61,7,30],[12,-70,8,36],[113,-55,5,20],[122,260,5,13]];
 return groves.flatMap(([cx,cz,n,spread],g)=>Array.from({length:n},(_,i)=>{
  const a=i*2.39996+position()*.56,d=spread*(.18+position()*.82),x=cx+Math.cos(a)*d,z=cz+Math.sin(a)*d;
  const kind=(i+Math.floor(position()*3))%3;
  const H=(kind===0?3.2:kind===1?7.0:7.8)+position()*(kind===0?1.85:3.9);
  return {x,z,H,kind,id:'links:'+number+':'+g+':'+i,seed:Math.imul(number+519,103807)+g*6299+i*7247};
 }));
}
export function oldTreeRig({x,z,H,kind,seed},y){
 const r=oldTreeRandom(seed),lean=H*(.12+r()*.23),side=(r()-.53)*H*.16;
 const at=t=>[x+lean*t*t,y+t*H,z+side*t+.22*Math.sin(t*5.7)];
 return {r,at,R:H*(kind===0?.025:.031)};
}
// Match the analytic terrain used by the Old Course tree roots outside
// the playable strip. In-play terrain and shot ground height stay unchanged.
export function oldTreeGround(h,height,x,z){
 const [west,east,z0,z1]=h.bounds,south=z0-14,north=z1+14;
 const d=Math.max(0,west-x,x-east,south-z,z-north),v=Math.min(d/33,1);
 const land=height(clamp(x,west,east),clamp(z,south,north))*(1-v)+v*(-.68-d*.006+.84*Math.sin(x*.024+z*.004)+.62*Math.sin(z*.019));
 const legacy=h.number<3,a=(h.bearing??0)*Math.PI/180;
 const dir=legacy?[1,0]:[-Math.sin(a),Math.cos(a)],tangent=[-dir[1],dir[0]];
 const outer=Math.max(...[west,east].flatMap(x=>[south,north].map(z=>dir[0]*x+dir[1]*z)));
 const shore=legacy?229:outer+(h.theme==='estuary'?62:132);
 const along=x*tangent[0]+z*tangent[1],shoreAt=shore-(legacy?.057*Math.max(0,along):0)+12*Math.cos(along*.009)+5*Math.sin(along*.023);
 const b=x*dir[0]+z*dir[1]-shoreAt;
 const transition=clamp((b+52)/68,0,1),coastal=-5.85-4.9*clamp(b*.025,0,1)+.75*Math.sin(z*.019)*Math.exp(-b*b*.0019);
 return land*(1-transition*transition)+coastal*transition*transition;
}
export function oldCourseTreeCollision(h,height){
 return oldCourseTrees(h).map(tree=>{
   const {x,z,H,kind,id}=tree,base=oldTreeGround(h,height,x,z),{at,R}=oldTreeRig(tree,base);
   const times=[-.04,.123,.246,.369,.492,.615,.738,.861,.984],path=times.map(at);
   return {id,x,z,mapped:false,base,
     segments:path.slice(1).map((to,i)=>({from:path[i],to,radius:R*(.058+.87*Math.pow(1-times[i+1],.83))})),
     crowns:[{centre:at(kind===2?.69:.64),radii:[H*(kind===2?.203:.252),H*.21,H*(kind===2?.203:.252)],resistance:kind===2?.44:.37}]};
 });
}
