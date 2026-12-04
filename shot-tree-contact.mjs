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

// Crowns aren't walls: this smaller leaf volume applies one directional
// drag event per tree and per stroke. Hollow space between crowns remains
// untouched, and low scrub/brush is deliberately not included.
function makeCrownSweep(trees){
 const tiles=new Map();
 for(const {id,crowns=[]} of trees)for(const {centre,radii,resistance} of crowns){
  if(!finiteVector(centre)||!finiteVector(radii)||radii.some(r=>r<=0)||!Number.isFinite(resistance)||resistance<=0)continue;
  const item={id,centre,radii,resistance};
  for(let i=Math.floor((centre[0]-radii[0])/CELL);i<=Math.floor((centre[0]+radii[0])/CELL);i++){
   for(let j=Math.floor((centre[2]-radii[2])/CELL);j<=Math.floor((centre[2]+radii[2])/CELL);j++){
    const key=i+':'+j,list=tiles.get(key);
    if(list)list.push(item);else tiles.set(key,[item]);
   }
  }
 }
 if(!tiles.size)return null;
 return (a,b,limit,passed)=>{
  let first=null;
  for(let i=Math.floor(Math.min(a[0],b[0])/CELL);i<=Math.floor(Math.max(a[0],b[0])/CELL);i++){
   for(let j=Math.floor(Math.min(a[2],b[2])/CELL);j<=Math.floor(Math.max(a[2],b[2])/CELL);j++){
    const list=tiles.get(i+':'+j);
    if(!list)continue;
    for(const {id,centre,radii,resistance} of list){
     if(passed?.has(id))continue;
     const o=a.map((v,k)=>(v-centre[k])/radii[k]),d=b.map((v,k)=>(v-a[k])/radii[k]);
     const aa=dot(d,d),bb=dot(o,d),cc=dot(o,o)-1;
     const discr=bb*bb-aa*cc;
     if(aa<EPSILON||discr<=EPSILON||discr/aa<.012)continue; // leave a glancing leaf edge playable
     const root=Math.sqrt(discr),exit=(-bb+root)/aa,t=Math.max(0,(-bb-root)/aa);
     if(exit<=EPSILON||t>=(first?.t??limit))continue;
     const normal=o.map((v,k)=>(v+d[k]*t)/radii[k]),norm=Math.hypot(...normal)||1;
     first={id,t,normal:normal.map(v=>v/norm),kind:'crown',resistance:Math.min(.62,resistance)*(.66+.34*Math.min(1,Math.sqrt(discr/aa)))};
    }
   }
  }
  return first;
 };
}

export function makeTreeSweep(trunks,ballRadius){
 const bark=makeTrunkSweep(trunks,ballRadius),leaves=makeCrownSweep(trunks);
 if(!bark&&!leaves)return null;
 return (a,b,limit=1,passed=null)=>{
  const core=bark?.(a,b,limit)??null;
  return (passed&&leaves?.(a,b,core?.t??limit,passed))||core;
 };
}

export function respondToCrown(v,normal,resistance){
 // Branch tips bias the flight away from the contact, without reversing
 // the carry direction or adding energy. Wind and gravity continue after it.
 const inward=Math.min(0,dot(v,normal)),retained=1-resistance;
 return v.map((p,i)=>(p-inward*normal[i]*.19)*retained);
}
