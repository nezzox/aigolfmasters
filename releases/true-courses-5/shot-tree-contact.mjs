const CELL=12,EPSILON=1e-10;
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const subtract=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const finiteVector=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite);

// Index only explicit solid trunk cores shared with the artist. Broad phase
// uses the entire sample segment, not just the cells of both endpoints.
export function makeTrunkSweep(trunks,ballRadius){
 const tiles=new Map();
 for(const tree of trunks){
   const parts=tree.segments??[{
     from:[tree.x,tree.base,tree.z],to:[tree.topX??tree.x,tree.top,tree.topZ??tree.z],radius:tree.radius,
   }];
   for(const {from,to,radius} of parts){
     if(!finiteVector(from)||!finiteVector(to)||!Number.isFinite(radius)||radius<=0)continue;
     const delta=subtract(to,from),length=Math.hypot(...delta);
     if(length<EPSILON)continue;
     const axis=delta.map(v=>v/length),r=radius+ballRadius;
     const cylinder={id:tree.id,from,axis,length,r};
     for(let i=Math.floor((Math.min(from[0],to[0])-r)/CELL);i<=Math.floor((Math.max(from[0],to[0])+r)/CELL);i++){
       for(let j=Math.floor((Math.min(from[2],to[2])-r)/CELL);j<=Math.floor((Math.max(from[2],to[2])+r)/CELL);j++){
         const key=i+':'+j,list=tiles.get(key);
         if(list)list.push(cylinder);else tiles.set(key,[cylinder]);
       }
     }
   }
 }
 if(!tiles.size)return null;
 return function sweep(a,b,limit=1){
   if(limit<=0)return null;
   const move=subtract(b,a);
   if(dot(move,move)<EPSILON)return null;
   let first=null;
   for(let i=Math.floor(Math.min(a[0],b[0])/CELL);i<=Math.floor(Math.max(a[0],b[0])/CELL);i++){
     for(let j=Math.floor(Math.min(a[2],b[2])/CELL);j<=Math.floor(Math.max(a[2],b[2])/CELL);j++){
       const list=tiles.get(i+':'+j);
       if(!list)continue;
       for(const cylinder of list){
         const hit=crossCylinder(a,move,cylinder,first?.t??limit);
         if(hit)first=hit;
       }
     }
   }
   return first;
 };
}

function crossCylinder(a,move,{id,from,axis,length,r},limit){
 const relative=subtract(a,from),u=dot(relative,axis),du=dot(move,axis);
 const offset=relative.map((v,i)=>v-u*axis[i]),travel=move.map((v,i)=>v-du*axis[i]);
 const aa=dot(travel,travel),bb=dot(offset,travel),cc=dot(offset,offset)-r*r;
 let radialIn=-Infinity,radialOut=Infinity;
 if(aa<EPSILON){
   if(cc>0)return null;
 }else{
   const disc=bb*bb-aa*cc;
   if(disc<=0)return null; // a tangent brushes, rather than deflecting the ball
   const root=Math.sqrt(disc);
   radialIn=(-bb-root)/aa;radialOut=(-bb+root)/aa;
 }
 // Deliberately don't inflate segment ends: exported cores end well inside
 // the real mesh and a ball above the solid envelope may play over the tree.
 let axialIn=-Infinity,axialOut=Infinity;
 if(Math.abs(du)<EPSILON){
   if(u<0||u>length)return null;
 }else{
   const p=-u/du,q=(length-u)/du;
   axialIn=Math.min(p,q);axialOut=Math.max(p,q);
 }
 const t=Math.max(radialIn,axialIn);
 if(t<-EPSILON||t>=limit||t>Math.min(radialOut,axialOut))return null;
 // Contact at the finite end only occurs while entering the core. Internal
 // overlaps allow a ball that starts inside an adjacent core to leave.
 const normal=axialIn>radialIn?axis.map(v=>du>0?-v:v):offset.map((v,i)=>(v+travel[i]*t)/r);
 if(dot(move,normal)>=-EPSILON)return null;
 return {id,t:Math.max(0,t),normal};
}

// Reverse the component into bark while losing energy in the tangential
// slide, too. No new or seeded velocity is added at an impact.
export function reboundFromTrunk(v,normal){
 const toSurface=Math.min(0,dot(v,normal));
 return v.map((p,i)=>(p-toSurface*normal[i])*.57-toSurface*normal[i]*.32);
}
