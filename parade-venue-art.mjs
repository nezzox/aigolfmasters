export const PARADE_WATER=50,PARADE_FALL=51,PARADE_MIST=52,PARADE_MOTE=53,PARADE_CEILING=54,PARADE_GLOW=55;
const libraries=new Map(),loads=new Map();
export function loadParadeAssets(theme){
 if(!loads.has(theme)){
  const request=import('./'+theme+'-meshes.mjs').then(kit=>{libraries.set(theme,kit);return kit;})
   .catch(err=>{loads.delete(theme);throw err;});
  loads.set(theme,request);
 }
 return loads.get(theme);
}
const clamp=v=>Math.max(0,Math.min(1,v));
const randomFrom=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)|0)>>>0)/4294967296;

function card(dst,m,a,b,c,d,seed){
 for(const [pt,u,v] of [[a,0,0],[b,1,0],[c,1,1],[a,0,0],[c,1,1],[d,0,1]])dst.push(...pt,u,v,seed,m);
}
function distanceToRoute([x,z],route){
 let nearest=Infinity;
 for(let j=1;j<route.length;j++){
  const [a,b]=route[j-1],[u,v]=route[j],dx=u-a,dz=v-b;
  const t=clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1));
  nearest=Math.min(nearest,Math.hypot(x-a-dx*t,z-b-dz*t));
 }
 return nearest;
}
function instance(dst,tri,p,ground,meshes,palette,bounds,lod){
 const [x0,y0,z0,x1,y1,z1]=bounds[p.kind], [pos,groups]=lod??meshes[p.kind];
 const centerX=(x0+x1)/2,centerZ=(z0+z1)/2,angle=p.yaw??0;
 const cs=Math.cos(angle),sn=Math.sin(angle);
 const sx=p.w/(x1-x0),sz=p.d/(z1-z0),sy=p.height/(y1-y0);
 const fixed=p.anchor==='fixed',y=fixed?p.y:ground(p.x,p.z),points=[];
 for(let i=0;i<pos.length;i+=3){
  const u=(pos[i]*.001-centerX)*sx,v=(pos[i+2]*.001-centerZ)*sz,h=(pos[i+1]*.001-y0)*sy;
  const x=p.x+u*cs-v*sn,z=p.z+u*sn+v*cs;
  const footing=fixed?0:Math.min(0,ground(x,z)-y-.014)*(1-clamp(h/.32));
  points.push([x,y+h+footing,z]);
 }
 for(const [mat,indices] of groups){
  const [r,g,b,slot]=palette[mat],color=[r,g,b];
  for(let i=0;i<indices.length;i+=3){
   const a=indices[i],b=indices[i+1],c=indices[i+2];
   // In Zephyr Crown the terrain mesh already closes the playable islands.
   // Their flat Blender lids can cover dips in the fairway or bunker floor.
   // Keep the sidewalls and the caps of distant, non-playable scenery.
   if(p.support&&p.kind==='island'&&[a,b,c].every(j=>Math.abs(pos[j*3+1]*.001-y1)<1e-8))continue;
   tri(dst,color,slot,points[a],points[b],points[c]);
  }
 }
}
export function buildParadeArt({hole,ground,tri},kit=libraries.get(hole.theme)){
 const {worldMeshes:meshes,worldPalette:palette,worldBounds:bounds,worldLods:lods}=kit;
 const grounded=[],shell=[],backdrop=[],lights=[];
 const {theme}=hole;
 const rnd=randomFrom(43169+hole.number*14939+theme.charCodeAt(1)*337);
 for(const p of hole.worldProps){
  const far=lods?.[p.kind]&&distanceToRoute([p.x,p.z],hole.route)>(theme==='verdigris-basin'?24:36)+Math.max(p.w,p.d)*.18;
  instance(p.noShadow?backdrop:grounded,tri,p,ground,meshes,palette,bounds,far?lods[p.kind]:null);
  if(theme==='mycelium-deep'&&p.light&&p.anchor!=='fixed'){
   lights.push([p.x,p.y+p.height*.48,p.z,Math.max(.38,Math.min(1.25,p.height*.088))]);
   // Spore motes float inside the forest, low enough to read as part of the vegetation.
   if(lights.length<=24){
    for(let i=0;i<3;i++){
     const x=p.x+(rnd()-.5)*Math.max(2,p.w),z=p.z+(rnd()-.5)*Math.max(2,p.d);
     const y=ground(x,z)+.45+rnd()*3,h=.14+rnd()*.16,s=rnd();
     card(shell,PARADE_MOTE,[x-h,y,z],[x+h,y,z],[x+h,y+h*2,z],[x-h,y+h*2,z],s);
     card(shell,PARADE_MOTE,[x,y,z-h],[x,y,z+h],[x,y+h*2,z+h],[x,y+h*2,z-h],s);
    }
   }
  }
 }
 for(const pool of hole.worldPools??[]){
  const {x,z,level,outline}=pool;
  const C=[1,.5,0],E=[.24,.5,0];
  const inner=outline.map(([a,b])=>[x+(a-x)*.88,level+.026,z+(b-z)*.88]);
  const outer=outline.map(([a,b])=>[a,level+.024,b]);
  for(let i=0;i<outline.length;i++){
   const j=(i+1)%outline.length;
   tri(shell,C,PARADE_WATER,[x,level+.026,z],inner[i],inner[j]);
   for(const [pt,shade] of [[inner[i],C],[outer[i],E],[outer[j],E],[inner[i],C],[outer[j],E],[inner[j],C]])shell.push(...pt,...shade,PARADE_WATER);
  }
 }
 for(const f of hole.worldFalls??[]){
  const {x,z,top,bottom,width,heading=0}=f;
  if(![x,z,top,bottom,width,heading].every(Number.isFinite)||top<=bottom||width<=0)continue;
  const cs=Math.cos(heading),sn=Math.sin(heading),seed=rnd(),h=top-bottom;
  const pt=(u,y,v)=>[x+u*cs-v*sn,y,z+u*sn+v*cs];
  // Three slightly staggered stepped sheets rather than a single flat stripe.
  for(let lane=0;lane<3;lane++){
   const a=(lane/3-.5)*width,b=a+width*.335,depth=.10*Math.sin(lane*1.9);
   const crest=(u,y,v)=>{
    const q=pt(u,y,v);q[0]+=Number.isFinite(f.fromX)?f.fromX-x:0;q[2]+=Number.isFinite(f.fromZ)?f.fromZ-z:0;return q;
   };
   card(shell,PARADE_FALL,pt(a,bottom,depth+.19),pt(b,bottom,depth+.19),
    crest(b,top-lane*.09,depth),crest(a,top-lane*.09,depth),seed+lane*.18);
  }
  const mist=Math.max(.55,Math.min(3.9,h*.16+width*.13));
  card(shell,PARADE_MIST,pt(-width*.73,bottom,0),pt(width*.73,bottom,0),pt(width*.73,bottom+mist,0),pt(-width*.73,bottom+mist,0),seed);
  card(shell,PARADE_MIST,pt(0,bottom,-width*.50),pt(0,bottom,width*.50),pt(0,bottom+mist,width*.50),pt(0,bottom+mist,-width*.50),seed);
 }
 return {grounded,shell,backdrop,lights,boards:[]};
}
