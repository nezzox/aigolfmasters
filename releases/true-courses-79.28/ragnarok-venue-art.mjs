let kit, loading;
export function loadRagnarokAssets(){
 return loading??=import('./ragnarok-meshes.mjs').then(m=>{kit=m;}).catch(e=>{loading=null;throw e;});
}

export const LAVA=46,FLAME=47,VENT_ASH=48,BUBBLE=49;
const tau=Math.PI*2;
const randomFrom=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)|0)>>>0)/4294967296;

// Static, non-colliding visuals. Flame/ash use the color lanes as uv/phase
// data. The GPU animates both, avoiding per-frame CPU mesh uploads.
function ventCard(dst,x,y,z,w,h,angle,seed,material){
 const s=Math.sin(angle)*w/2,c=Math.cos(angle)*w/2;
 const vertices=[[x-c,y,z-s,0,0],[x+c,y,z+s,1,0],[x+c,y+h,z+s,1,1],[x-c,y+h,z-s,0,1]];
 for(const idx of [0,1,2,0,2,3])dst.push(...vertices[idx],seed,material);
}
function bubbleCard(dst,x,y,z,r,seed){
 const corners=[[-1,-1],[1,-1],[1,1],[-1,1]];
 for(const idx of [0,1,2,0,2,3]){
  const [u,v]=corners[idx];
  dst.push(x+u*r,y,z+v*r,(u+1)*.5,(v+1)*.5,seed,BUBBLE);
 }
}
function instance(dst,tri,p,ground,meshes,palette,bounds){
 const [x0,y0,z0,x1,y1,z1]=bounds[p.kind], [pos,groups]=meshes[p.kind];
 const centerX=(x0+x1)/2,centerZ=(z0+z1)/2;
 const cs=Math.cos(p.yaw??0),sn=Math.sin(p.yaw??0);
 const sx=p.w/(x1-x0),sz=p.d/(z1-z0),sy=p.height/(y1-y0);
 const y=ground(p.x,p.z),points=[];
 for(let i=0;i<pos.length;i+=3){
  const u=(pos[i]*.001-centerX)*sx,v=(pos[i+2]*.001-centerZ)*sz,h=(pos[i+1]*.001-y0)*sy;
  const x=p.x+u*cs-v*sn,z=p.z+u*sn+v*cs;
  const footing=h<.32?Math.min(0,ground(x,z)-y-.014)*(1-h/.32):0;
  points.push([x,y+h+footing,z]);
 }
 for(const [mat,indices] of groups){
  const [r,g,b,slot]=palette[mat],color=[r,g,b];
  for(let i=0;i<indices.length;i+=3)tri(dst,color,slot,points[indices[i]],points[indices[i+1]],points[indices[i+2]]);
 }
}
export function buildRagnarokArt({hole,ground,tri},assets=kit){
 const {ragnarokMeshes:meshes,ragnarokPalette:palette,ragnarokBounds:bounds}=assets;
 const grounded=[],shell=[],lights=[];
 for(const p of hole.volcanicProps)instance(grounded,tri,p,ground,meshes,palette,bounds);
 const rnd=randomFrom(hole.number*6831+31669);
 for(const pool of hole.lavaPools){
  const {outline,level,x,z}=pool;
  const centre=[x,level+.024,z], r=Math.max(pool.rx,pool.rz);
  // Authored radial contours share the exact same hazard area used by
  // the simulation. The outer ring ramps its luminance into cooled crust.
  const inside=.88;
  const heat=Math.min(1,.50+r*.029);
  const inner=outline.map(([a,b])=>[x+(a-x)*inside,level+.023,z+(b-z)*inside]);
  const outer=outline.map(([a,b])=>[a,level+.013,b]);
  for(let i=0;i<outline.length;i++){
   const j=(i+1)%outline.length;
   const C=[1,heat,0],E=[.20,heat,0];
   tri(shell,C,LAVA,centre,inner[i],inner[j]);
   for(const [pt,shade] of [[inner[i],C],[outer[i],E],[outer[j],E],[inner[i],C],[outer[j],E],[inner[j],C]])shell.push(...pt,...shade,LAVA);
  }
  lights.push([x,level+1.6,z,Math.min(1.0,Math.sqrt(pool.rx*pool.rz)/8)]);
  for(const [a,b] of pool.bubbles??[]){
   const seed=rnd(),h=.18+rnd()*.52;
   const radius=.20+h*.43,projected=radius*Math.SQRT2;
   if(hole.mappedAt(a-projected,b-projected)==='water'&&hole.mappedAt(a+projected,b-projected)==='water'&&
      hole.mappedAt(a-projected,b+projected)==='water'&&hole.mappedAt(a+projected,b+projected)==='water'){
    bubbleCard(shell,a,level+.038,b,radius,seed);
   }
   for(const tilt of [seed*tau,seed*tau+Math.PI*.5])ventCard(shell,a,level+.028,b,h*.95,h,tilt,seed,FLAME);
  }
 }
 for(const {x,z,y,size} of hole.emberVents??[]){
  const height=Math.max(.4,Math.min(size,2.4)),base=Number.isFinite(y)?y:ground(x,z),seed=rnd(),angle=seed*tau;
  for(const rot of [angle,angle+Math.PI*.5]){
   ventCard(shell,x,base+.008,z,height*.84,height,rot,seed,FLAME);
   ventCard(shell,x,base+height*.22,z,height*1.95,height*3.1,rot,seed,VENT_ASH);
  }
  lights.push([x,base+height*.45,z,.29+height*.13]);
 }
 return {grounded,shell,lights,boards:[]};
}
