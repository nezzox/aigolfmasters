import {SURFACE_ORDER} from './courses/source-terrain.mjs';
import {surveyTrees} from './course-landscape.mjs';
import {pacificTrees} from './pebble-world.mjs';
import {oldCourseTrees} from './old-course-trees.mjs';
import {OLD_COURSE_ID} from './course.mjs';
import {greenElevationRange,greenShade,greenPalette,cellContours} from './green-relief.mjs';

export const mapBoard='#101c2a';
const colors={
 out:['#182733','#43515c'],heavy:['#24483e','#112e31'],
 rough:['#395f49','#244735'],fairway:['#6d9460','#305e4e'],
 green:['#a1c88a','#335d4b'],tee:['#9cb995','#426e63'],
 water:['#356e88','#152f49'],sand:['#bd9965','#69513b'],
 gravel:['#78827b','#46514e'],building:['#75758b','#2d3146'],
};
const ashfallColors={
 ...colors,heavy:['#514938','#383729'],rough:['#595739','#45452c'],
 fairway:['#82945a','#3e5936'],sand:['#bd9b72','#775b43'],
};
const ragnarokColors={
 ...colors,heavy:['#2e2f26','#231d1c'],rough:['#41442e','#2f3025'],
 fairway:['#82945a','#3e5936'],sand:['#9e7b5d','#594436'],
};
const paradeInk={
 'zephyr-crown':{ground:'#353e59',water:'#549ab5',rim:'#9bd8e7'},
 'mycelium-deep':{ground:'#302841',water:'#226275',rim:'#44b0be'},
 'meridian-works':{ground:'#565042',water:'#487f83',rim:'#b1c8b3'},
 'verdigris-basin':{ground:'#303f34',water:'#3b8c81',rim:'#7cc1a4'},
};
const sourceCode={beach:'sand',bare_rock:'gravel',rock:'gravel',wetland:'heavy',
 heath:'heavy',scrub:'heavy',wood:'heavy',grassland:'rough','short-grass':'fairway'};
const blend=(a,b,t)=>Math.round(a+(b-a)*t);
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
const toPixels=Object.fromEntries(Object.entries(colors).map(([k,v])=>[k,v.map(rgb)]));
const kinds=Object.keys(colors), kcode=Object.fromEntries(kinds.map((k,i)=>[k,i]));
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi));
function layer(ext,pixelsPerMetre,maxSize){
 const [x0,x1,z0,z1]=ext,dx=x1-x0,dz=z1-z0,ppu=Math.min(pixelsPerMetre,maxSize/Math.max(dx,dz));
 const canvas=document.createElement('canvas');
 canvas.width=Math.max(1,Math.ceil(dx*ppu));canvas.height=Math.max(1,Math.ceil(dz*ppu));
 return {canvas,ctx:canvas.getContext('2d'),x0,x1,z0,z1,sx:canvas.width/dx,sz:canvas.height/dz};
}
const northUp=(r,ctx=r.ctx)=>ctx.setTransform(r.sx,0,0,-r.sz,-r.x0*r.sx,r.z1*r.sz);
const samplePosition=(r,x,y)=>[r.x0+(x+.5)/r.sx,r.z1-(y+.5)/r.sz];
const pathRings=(ctx,rings)=>{
 ctx.beginPath();
 for(const ring of rings){
  if(ring.length<3)continue;
  for(let i=0;i<ring.length;i++){const [x,z]=ring[i];i?ctx.lineTo(x,z):ctx.moveTo(x,z);}
  ctx.closePath();
 }
};
const isPriority=new Set(['fairway','green','tee','sand','water','short-grass','building']);
function coastInk(ctx,h,x0,x1,z0,z1){
 const n=Math.max(2,Math.ceil((x1-x0)/4)),m=Math.max(2,Math.ceil((z1-z0)/4));
 const grids=Array.from({length:m+1},(_,j)=>Array.from({length:n+1},(_,i)=>{
  const x=x0+(x1-x0)*i/n,z=z0+(z1-z0)*j/m,d=h.coastDistance(x,z);
  return [x,z,Number.isFinite(d)?d:1];
 }));
 ctx.fillStyle=colors.water[0];ctx.beginPath();
 // Interpolate the real signed shoreline between coarse samples. The
 // inked coastline is smooth without repeated costly lie queries.
 for(let j=1;j<=m;j++){
  let run=-1;
  for(let i=1;i<=n+1;i++){
   const a=grids[j-1][i-1],b=grids[j-1][i],c=grids[j][i],d=grids[j][i-1];
   const edge=i<=n?[a,b,c,d]:null;
   if(edge&&edge.every(p=>p[2]<=0)){
    if(run<0)run=i-1;
    continue;
   }
   if(run>=0){ctx.rect(grids[j-1][run][0],a[1],a[0]-grids[j-1][run][0],d[1]-a[1]);run=-1;}
   if(!edge||edge.every(p=>p[2]>0))continue;
   for(const tri of [[a,b,c],[a,c,d]]){
    const wet=[];
    for(let k=0;k<3;k++){
     const p=tri[k],q=tri[(k+1)%3],has=p[2]<=0,next=q[2]<=0;
     if(has)wet.push([p[0],p[1]]);
     if(has!==next){
      const t=p[2]/(p[2]-q[2]);
      wet.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]);
     }
    }
    if(wet.length<3)continue;
    ctx.moveTo(...wet[0]);for(let k=1;k<wet.length;k++)ctx.lineTo(...wet[k]);ctx.closePath();
   }
  }
 }
 ctx.fill();
}
function paintVector(r,h,surface){
 const {ctx}=r,[x0,x1,z0,z1]=h.bounds,{polygons}=h.scenery();
 ctx.save();northUp(r);
 ctx.beginPath();ctx.rect(x0,z0,x1-x0,z1-z0);ctx.clip();
 ctx.lineJoin='round';
 const arcade=h.theme==='tilt-arcade';
 const style=arcade?{...colors,heavy:['#3b2856','#764ca2'],rough:['#433367','#7f5695'],
   fairway:['#2e6172','#43a3b6'],tee:['#3b7494','#7bd8e2'],green:['#317e76','#67d8a7'],
   sand:['#9f6350','#e39969']}:h.theme==='ragnarok'?ragnarokColors:h.theme==='ashfall'?ashfallColors:colors;
 const themeInk=paradeInk[h.theme];
 ctx.fillStyle=arcade?'#1e1637':themeInk?themeInk.ground:h.theme==='ragnarok'?'#392c30':h.theme==='ashfall'?'#544237':h.theme==='desert-canyon'?'#6c4833':colors.rough[0];ctx.fillRect(x0,z0,x1-x0,z1-z0);
 if(Number.isFinite(h.seaLevel)&&typeof h.coastDistance==='function'){
  const left=Math.max(x0,r.x0),right=Math.min(x1,r.x1),bottom=Math.max(z0,r.z0),top=Math.min(z1,r.z1);
  if(left<right&&bottom<top)coastInk(ctx,h,left,right,bottom,top);
 }
 const byKind=new Map(SURFACE_ORDER.map(k=>[k,[]]));
 for(const p of polygons)byKind.get(p.kind)?.push(p);
 for(const kind of [...SURFACE_ORDER].reverse()){
  const entry=style[sourceCode[kind]??kind];
  if(!entry)continue;
  ctx.fillStyle=entry[0];ctx.strokeStyle=entry[1];
  for(const p of byKind.get(kind)){
   pathRings(ctx,[p.outline,...p.holes]);
   ctx.fill('evenodd');
   if(!isPriority.has(kind))continue;
   ctx.lineWidth=kind==='water'?1.22:kind==='fairway'?1.12:.9;ctx.stroke();
   if(kind==='sand'||kind==='green'||kind==='water'){
    // A restrained rim, on the inside only, makes the material bands
    // feel inked without moving the actual survey boundary.
    ctx.save();ctx.clip('evenodd');
    ctx.strokeStyle=kind==='sand'?'#f0d09199':kind==='green'?'#d8e9a978':'#86abc075';
    ctx.lineWidth=2.55;ctx.stroke();
    ctx.restore();
   }
  }
 }
 const pools=h.lavaPools??h.worldPools;
 if(pools){
  for(const {outline} of pools){
   pathRings(ctx,[outline]);ctx.fillStyle=themeInk?.water??'#bd4624';ctx.strokeStyle=themeInk?.rim??'#ffab56';ctx.lineWidth=.85;
   ctx.fill();ctx.stroke();
  }
 }
 if(arcade){
  pathRings(ctx,[h.arcadeDeck]);ctx.lineWidth=.85;ctx.strokeStyle='#8c73d3';ctx.stroke();
  for(const p of h.arcadePits){
   ctx.beginPath();ctx.ellipse(p.x,p.z,p.rx,p.rz,0,0,Math.PI*2);
   ctx.fillStyle='#171028';ctx.strokeStyle='#ed628b';ctx.lineWidth=.67;ctx.fill();ctx.stroke();
  }
  for(const p of h.worldProps){
   ctx.save();ctx.translate(p.x,p.z);ctx.rotate(p.yaw);ctx.beginPath();
   if(p.kind==='bumper')ctx.ellipse(0,0,p.w*.5,p.d*.5,0,0,Math.PI*2);
   else ctx.rect(-p.w*.5,-p.d*.5,p.w,p.d);
   const hard=p.kind==='target'||p.kind==='cabinet'||p.kind==='score';
   ctx.fillStyle=hard?'#5e3b71':'#664183';
   ctx.strokeStyle=hard?'#ffbd77':'#77e4f0';ctx.lineWidth=.47;
   ctx.fill();ctx.stroke();ctx.restore();
  }
 }
 // Show the actual floating island boundary in overviews and high zoom.
 if(h.islandOutlines?.length){
  ctx.strokeStyle='#b9cced';ctx.lineWidth=.75;
  for(const outline of h.islandOutlines){pathRings(ctx,[outline]);ctx.stroke();}
 }
 if(h.modeledTee){
  // Respect any surveyed bunker, building or water overlapping the pad.
  // Only this tiny region needs the exact gameplay surface sampler.
  const [tx,tz]=h.tee,step=.32;
  ctx.fillStyle=colors.tee[0];ctx.beginPath();
  for(let z=tz-6;z<tz+6;z+=step)for(let x=tx-3.4;x<tx+3.4;x+=step)
   if(surface(x+step*.5,z+step*.5)==='tee')ctx.rect(x,z,step+.003,step+.003);
  ctx.fill();
 }
 if(h.stream){
  ctx.lineCap='round';ctx.lineJoin='round';
  for(const {segments} of h.stream.chains){
   ctx.beginPath();
   let last=null;
   for(const {a,b} of segments){
    if(!last||a[0]!==last[0]||a[1]!==last[1])ctx.moveTo(...a);
    ctx.lineTo(...b);last=b;
   }
   ctx.lineWidth=h.stream.halfWidth*2+.9;ctx.strokeStyle=colors.water[1];ctx.stroke();
   ctx.lineWidth=h.stream.halfWidth*2;ctx.strokeStyle=colors.water[0];ctx.stroke();
  }
 }
 ctx.restore();
}
function paintSamples(r,surface){
 const {ctx,canvas:{width:w,height:h}}=r;
 // Classify once in world-space. A pan/zoom thereafter only draws an image;
 // the original used a fresh terrain query for every 2x2 viewport block.
 const samples=new Uint8Array(w*h),pixel=ctx.createImageData(w,h);
 if(!pixel?.data)return;
 const data=pixel.data;
 for(let j=0,k=0;j<h;j++)for(let i=0;i<w;i++,k++){
  const kind=surface(...samplePosition(r,i,j));
  samples[k]=kcode[kind]??kcode.out;
 }
 for(let j=0,k=0;j<h;j++)for(let i=0;i<w;i++,k++){
  const kind=kinds[samples[k]],color=toPixels[kind];
  let edge=0;
  if(kind!=='out'&&(kind==='green'||kind==='sand'||kind==='water'||kind==='fairway')){
   edge=Number(i>0&&samples[k-1]!==samples[k])+Number(j>0&&samples[k-w]!==samples[k])+
        Number(i+1<w&&samples[k+1]!==samples[k])+Number(j+1<h&&samples[k+w]!==samples[k]);
  }
  const tone=Math.min(.76,edge*.33),idx=k*4;
  for(let c=0;c<3;c++)data[idx+c]=blend(color[0][c],color[1][c],tone);
  data[idx+3]=255;
 }
 ctx.putImageData(pixel,0,0);
}
// Only replace a cached overview when it would visibly magnify its pixels.
// Keep the new sheet around the visible viewport, not the entire hole.
export function detailMapBounds(sheet,inverse,w,h,scale){
 if(!sheet||scale<=1.28*Math.min(sheet.sx,sheet.sz))return null;
 const [left,top]=inverse([-2,-2]),[right,bottom]=inverse([w+2,h+2]);
 const ext=[Math.max(sheet.x0,left),Math.min(sheet.x1,right),Math.max(sheet.z0,bottom),Math.min(sheet.z1,top)];
 return ext[1]>ext[0]&&ext[3]>ext[2]?ext:null;
}
export function courseSheet(layout,surface,detail=null){
 const [x0,x1,z0,z1]=layout.bounds,ext=detail?.extent??[x0-20,x1+20,z0-20,z1+20];
 const vector=typeof layout.scenery==='function',r=layer(ext,detail?.scale??(vector?2.36:1.04),detail?768:1440);
 r.ctx.fillStyle=mapBoard;r.ctx.fillRect(0,0,r.canvas.width,r.canvas.height);
 if(!vector)paintSamples(r,surface);
 else paintVector(r,layout,surface);
 return r;
}
export function blitMapSheet(ctx,r,project){
 const [x,y]=project([r.x0,r.z1]),[right,bottom]=project([r.x1,r.z0]);
 ctx.drawImage(r.canvas,x,y,right-x,bottom-y);
}
export function plannerTreePlacements(layout){
 const trees=layout.courseId===OLD_COURSE_ID?oldCourseTrees(layout):
   layout.theme==='pacific-coast'?pacificTrees(layout):surveyTrees(layout);
 // No guessed tree positions: expose the same exact roots and IDs that
 // the 3D builders and ball collision receive.
 return trees.map(t=>({...t,symbol:(t.tree??t.type??t.kind)==='palm'?'palm':
   ['pine','cypress',2].includes(t.tree??t.type??t.kind)?'pine':'leaf'}));
}
function treeSprite(type){
 const sprite=document.createElement('canvas');sprite.width=sprite.height=36;
 const ctx=sprite.getContext('2d');
 ctx.translate(18,18);ctx.lineJoin='round';ctx.lineCap='round';ctx.lineWidth=2.2;
 if(type==='pine'){
  ctx.beginPath();ctx.moveTo(-1,-14);ctx.lineTo(13,10);ctx.lineTo(2,8);ctx.lineTo(-1,15);ctx.lineTo(-13,10);ctx.closePath();
  ctx.fillStyle='#336459';ctx.strokeStyle='#13292c';ctx.fill();ctx.stroke();
  ctx.beginPath();ctx.moveTo(-1,-11);ctx.lineTo(1,7);ctx.lineTo(-10,9);ctx.closePath();
  ctx.fillStyle='#629374';ctx.fill();
 }else if(type==='palm'){
  for(let i=0;i<6;i++){
   ctx.save();ctx.rotate(i*Math.PI/3);ctx.beginPath();
   ctx.moveTo(0,2);ctx.quadraticCurveTo(8,-5,1,-14);ctx.quadraticCurveTo(-3,-8,-2,0);
   ctx.closePath();ctx.fillStyle=i<3?'#88ac79':'#5e8a70';ctx.fill();ctx.strokeStyle='#243a3a';ctx.stroke();ctx.restore();
  }
 }else{
  ctx.beginPath();ctx.moveTo(-5,-13);ctx.bezierCurveTo(1,-17,9,-14,9,-9);ctx.bezierCurveTo(16,-9,16,0,12,4);
  ctx.bezierCurveTo(15,10,5,14,1,11);ctx.bezierCurveTo(-6,16,-14,8,-11,4);ctx.bezierCurveTo(-17,0,-14,-8,-9,-8);
  ctx.quadraticCurveTo(-10,-13,-5,-13);ctx.closePath();
  ctx.fillStyle='#47755d';ctx.strokeStyle='#172e30';ctx.fill();ctx.stroke();
  ctx.beginPath();ctx.moveTo(-11,1);ctx.quadraticCurveTo(-12,-7,-6,-8);ctx.quadraticCurveTo(-4,-14,4,-12);
  ctx.quadraticCurveTo(4,-3,-5,4);ctx.closePath();ctx.fillStyle='#7fa575';ctx.fill();
 }
 // Centre pin is the actual trunk; do not offset it to improve spacing.
 ctx.fillStyle='#e2d5a5';ctx.beginPath();ctx.arc(0,0,2.4,0,Math.PI*2);ctx.fill();
 return sprite;
}
export function treeInk(ctx,placements,project,w,h,scale,sprites){
 let visible=0;
 for(const {x,z,H,symbol} of placements){
  const [u,v]=project([x,z]),r=clamp(H*scale*(symbol==='pine'?.25:.31),3.0,12.5);
  if(u+r<0||u-r>w||v+r<0||v-r>h)continue;
  sprites[symbol]??=treeSprite(symbol);
  ctx.drawImage(sprites[symbol],u-r,v-r,2*r,2*r);visible++;
 }
 return visible;
}

// Cache the local green's true elevation and isolines in world space.
// Relayout/pan/zoom never pay for the height sampler a second time.
function greenSamples(r,height,isGreen,step=6){
 const w=r.canvas.width,h=r.canvas.height,n=Math.ceil(w/step)+1,m=Math.ceil(h/step)+1;
 const grid=Array.from({length:m},(_,j)=>Array.from({length:n},(_,i)=>{
  const p=samplePosition(r,i*step,j*step);return {p,y:height(...p),green:Number(isGreen(...p))};
 }));
 return {grid,step,n,m};
}
function contours({grid,n,m},isGreen,{interval,datum},sheet){
 const native=typeof Path2D==='function',paths=native?[new Path2D(),new Path2D()]:[[],[]];
 for(let y=1;y<m;y++)for(let x=1;x<n;x++){
  const corners=[grid[y-1][x-1],grid[y-1][x],grid[y][x],grid[y][x-1]];
  if(!corners.some(p=>p.green))continue;
  const points=corners.map(v=>v.p),values=corners.map(v=>v.y);
  const a=Math.ceil((Math.min(...values)-datum)/interval),b=Math.floor((Math.max(...values)-datum)/interval);
  for(let k=a,end=Math.min(a+18,b);k<=end;k++)for(const [p,q] of cellContours(points,values,datum+k*interval)){
   const x=(p[0]+q[0])*.5,z=(p[1]+q[1])*.5;
   if(x<sheet.x0+sheet.rim||x>sheet.x1-sheet.rim||z<sheet.z0+sheet.rim||z>sheet.z1-sheet.rim||!isGreen(x,z))continue;
   const dest=paths[k%4===0?1:0];
   if(native){dest.moveTo(...p);dest.lineTo(...q);}else dest.push([p,q]);
  }
 }
 return {native,paths};
}
const gradeRGBA=greenPalette.map(x=>x.match(/\d+/g).map(Number));
export function greenSheet(from,pin,height,isGreen){
 const [x,z]=pin.map((v,i)=>(v+from[i])*.5),distance=Math.hypot(pin[0]-from[0],pin[1]-from[1]);
 const range=greenElevationRange(pin,height,isGreen,{centre:[x,z],radius:Math.max(1.05,Math.min(45,distance*1.10+.55))});
 // Keep a detailed patch under short putts, while retaining the whole
 // remainder of a large green in the lower-detail overview beneath it.
 const radius=clamp(distance*1.35+3.8,5.6,58);
 const g=layer([x-radius,x+radius,z-radius,z+radius],Math.max(7,180/radius),440);
 const samples=greenSamples(g,height,isGreen);
 paintGreenShading(g,samples,range,g,2);
 return {...g,relief:range,...contours(samples,isGreen,range,{...g,rim:radius*.08})};
}
// Keep the same elevation colors and feather at the original patch edge;
// the view-dependent recrop only adds pixels, not a new contour datum.
export function greenDetailSheet(original,extent,scale,height,isGreen){
 const g=layer(extent,scale,768);
 paintGreenShading(g,greenSamples(g,height,isGreen,3),original.relief,original,1);
 return g;
}
function paintGreenShading(g,{grid,step},range,original,pixelStep){
 const {ctx,canvas:{width:w,height:h}}=g,img=ctx.createImageData(w,h);
 if(!img?.data)return;
 const values=img.data;
 for(let j=0;j<h;j+=pixelStep)for(let i=0;i<w;i+=pixelStep){
  const u=(i+.5)/step,v=(j+.5)/step,c0=Math.floor(u),r0=Math.floor(v),fx=u-c0,fy=v-r0;
  const a=grid[r0][c0],b=grid[r0][c0+1],c=grid[r0+1][c0],d=grid[r0+1][c0+1];
  const weight=key=>(a[key]*(1-fx)+b[key]*fx)*(1-fy)+(c[key]*(1-fx)+d[key]*fx)*fy;
  const coverage=weight('green');
  if(coverage<.65)continue;
  const [red,green,blue]=gradeRGBA[greenShade(weight('y'),range)];
  const x=g.x0+(i+.5)/g.sx,z=g.z1-(j+.5)/g.sz;
  const footprint=Math.max(Math.abs((x-original.x0)*2/(original.x1-original.x0)-1),
    Math.abs((z-original.z0)*2/(original.z1-original.z0)-1));
  const alpha=Math.round(255*clamp((1-footprint)/.20,0,1)*clamp((coverage-.65)/.30,0,1));
  for(let dy=0;dy<pixelStep&&j+dy<h;dy++)for(let dx=0;dx<pixelStep&&i+dx<w;dx++){
   const idx=((j+dy)*w+i+dx)*4;
   values[idx]=red;values[idx+1]=green;values[idx+2]=blue;values[idx+3]=alpha;
  }
 }
 ctx.putImageData(img,0,0);
}
export function paintGreenLines(ctx,g,scale,project){
 ctx.save();
 const [x,y]=project([0,0]);
 if(g.native)ctx.setTransform(scale,0,0,-scale,x,y);
 const f=g.native?1/scale:1;
 for(let i=0;i<2;i++){
  const path=g.paths[i];
  if(!path)continue;
  if(!g.native){
   ctx.beginPath();for(const [a,b] of path){ctx.moveTo(...project(a));ctx.lineTo(...project(b));}
  }
  ctx.lineWidth=(i?2.35:1.55)*f;ctx.strokeStyle='#c9f8d96b';g.native?ctx.stroke(path):ctx.stroke();
  ctx.lineWidth=(i?1.12:.69)*f;ctx.strokeStyle=i?'#162b40e8':'#172f4299';g.native?ctx.stroke(path):ctx.stroke();
 }
 ctx.restore();
}
