export const PARADE_WATER=50,PARADE_FALL=51,PARADE_MIST=52,PARADE_MOTE=53,PARADE_CEILING=54,PARADE_GLOW=55,ARCADE_INK=56;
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
 const grounded=[],shell=[],waterVapor=[],backdrop=[],lights=[];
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
 if(theme==='tilt-arcade'){
  const colors=[[.15,.88,.92],[.79,.31,1.],[1.,.51,.19],[.48,.32,.99],[.20,1.,.64],[1.,.24,.62]];
  const tint=colors[Math.floor((hole.number-1)/3)],pink=[1.,.18,.52],white=[.725,.91,.98];
  const xy=(x,z,lift)=>[x,ground(x,z)+.065+lift,z];
  const stripe=(a,b,w,ink,lift=0)=>{
   const dx=b[0]-a[0],dz=b[1]-a[1],d=Math.hypot(dx,dz)||1,u=-dz/d*w/2,v=dx/d*w/2;
   const n=Math.max(1,Math.ceil(d/.42));
   for(let j=0;j<n;j++){
    const t=j/n,q=(j+1)/n;
    const cols=[xy(a[0]+dx*t+u,a[1]+dz*t+v,lift),xy(a[0]+dx*t-u,a[1]+dz*t-v,lift),
     xy(a[0]+dx*q-u,a[1]+dz*q-v,lift),xy(a[0]+dx*q+u,a[1]+dz*q+v,lift)];
    tri(shell,ink,ARCADE_INK,cols[0],cols[1],cols[2]);tri(shell,ink,ARCADE_INK,cols[0],cols[2],cols[3]);
   }
  };
  const frame=hole.arcadeDeck.map(([x,z])=>[x*.952,z<7?z+.97:z-.97]);
  for(let j=0;j<frame.length;j++)stripe(frame[j],frame[(j+1)%frame.length],.21,tint);
  for(const p of hole.arcadePits){
   const outline=Array.from({length:44},(_,j)=>{
    const a=j*Math.PI/22;return [p.x+1.025*p.rx*Math.cos(a),p.z+1.025*p.rz*Math.sin(a)];
   });
   for(let j=0;j<outline.length;j++){
    stripe(outline[j],outline[(j+1)%outline.length],.42,[.20,.099,.24]);
    if(j%4<2)stripe(outline[j],outline[(j+1)%outline.length],.16,pink,.016);
   }
  }
  for(const [x,z,s] of hole.arcadeArrows)for(const d of [0,.82]){
   stripe([x-1.18,z-.54+d],[x+s*.22,z+.51+d],.12,tint);
   stripe([x+s*.22,z+.51+d],[x+1.18,z-.54+d],.12,tint);
  }
  for(const p of hole.worldProps){
   if(p.kind==='bumper'&&p.inPlay){
    const R=p.w*.56;
    for(let i=0;i<24;i++)if(i%4!==3){
     const u=i*Math.PI/12,v=(i+1)*Math.PI/12;
     stripe([p.x+R*Math.cos(u),p.z+R*Math.sin(u)],[p.x+R*Math.cos(v),p.z+R*Math.sin(v)],.13,tint);
    }
   }
  }
  for(const [x,z] of hole.arcadeCupMarks)for(let i=0;i<16;i++){
   const a=i*Math.PI/8,b=(i+1)*Math.PI/8,r=1.03;
   stripe([x+r*Math.cos(a),z+r*Math.sin(a)],[x+r*Math.cos(b),z+r*Math.sin(b)],.064,white);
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
  if(theme==='mycelium-deep'){
   // A narrow source opens into a folded curtain with drifting edges. It uses
   // the exact existing fall and pool locations; nothing here changes the lie.
   const levels=[0,.12,.29,.49,.69,.86,1],shape=[1.29,1.18,1.05,.95,.89,.83,.76];
   for(let sheet=0;sheet<2;sheet++){
    const angle=heading+sheet*1.04,c=Math.cos(angle),s=Math.sin(angle);
    const edge=(side,i)=>{
     const v=levels[i],w=width*shape[i]*(sheet===0?.52:.32);
     const shift=Math.sin(v*5.2+seed*3)*Math.sin(Math.PI*v)*width*.15,flow=sheet*.18+Math.sin(v*6)*.18;
     return [x+c*(shift+side*w)-s*flow,bottom-.04+(h+.04)*v,z+s*(shift+side*w)+c*flow];
    };
    for(let i=0;i<levels.length-1;i++){
     const a=edge(-1,i),b=edge(1,i),c=edge(1,i+1),d=edge(-1,i+1),lo=levels[i],hi=levels[i+1];
     for(const [p,u,v] of [[a,0,lo],[b,1,lo],[c,1,hi],[a,0,lo],[c,1,hi],[d,0,hi]])waterVapor.push(...p,u,v,seed+sheet,PARADE_FALL);
    }
   }
   for(let i=0;i<3;i++){
    const a=heading+i*Math.PI/3,dx=Math.cos(a)*width*.93,dz=Math.sin(a)*width*.93,y=bottom+.035,high=width*(.63+i*.13);
    card(waterVapor,PARADE_MIST,[x-dx,y,z-dz],[x+dx,y,z+dz],[x+dx,y+high,z+dz],[x-dx,y+high,z-dz],seed+i*.29);
   }
   const r=width*.95,y=bottom-.050;
   card(waterVapor,PARADE_MIST,[x-r,y,z-r],[x+r,y,z-r],[x+r,y,z+r],[x-r,y,z+r],-1-seed);
   continue;
  }
  if(theme==='verdigris-basin'){
   // Water follows the existing spillway from the masonry lip to its pool.
   // Use one continuous curtain so the old seams cannot show between lanes.
   const levels=[0,.11,.26,.45,.65,.82,.94,1],shape=[1.22,1.08,.96,.91,.89,.92,.97,1];
   const lipX=f.fromX??x,lipZ=f.fromZ??z;
   const point=(u,i)=>{
    const v=levels[i],a=2*u-1;
    const spread=width*.50*shape[i],bow=(1-a*a)*Math.sin(Math.PI*v)*.36;
    const ripple=.12*Math.sin(u*17+v*5+seed*9)*Math.sin(Math.PI*v);
    return pt(a*spread,bottom+(h+.035)*v-.035,-bow+ripple).map((w,k)=>w+(k===0?(lipX-x)*v:k===2?(lipZ-z)*v:0));
   };
   for(let i=0;i<levels.length-1;i++)for(let j=0;j<6;j++){
    const u=j/6,q=(j+1)/6,v=levels[i],w=levels[i+1];
    const a=point(u,i),b=point(q,i),c=point(q,i+1),d=point(u,i+1);
    for(const [p,U,V] of [[a,u,v],[b,q,v],[c,q,w],[a,u,v],[c,q,w],[d,u,w]])waterVapor.push(...p,U,V,seed,PARADE_FALL);
   }
   for(let i=0;i<2;i++){
    const a=heading+i*Math.PI/2,dx=Math.cos(a)*width*.86,dz=Math.sin(a)*width*.86,y=bottom+.035,high=width*.38;
    card(waterVapor,PARADE_MIST,[x-dx,y,z-dz],[x+dx,y,z+dz],[x+dx,y+high,z+dz],[x-dx,y+high,z-dz],seed+i*.29);
   }
   const y=bottom+.061;
   card(waterVapor,PARADE_MIST,pt(-width*.73,y,-width*.30),pt(width*.73,y,-width*.30),
    pt(width*.73,y,width*.40),pt(-width*.73,y,width*.40),-1-seed);
   continue;
  }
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
 return {grounded,shell,waterVapor,backdrop,lights,boards:[]};
}
