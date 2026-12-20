export const STORMGLASS_ID='stormglass-abbey';

const CARD=[
 ['The Pilgrim’s Gate',4,305,[6,-14,-32,-18,1],[0,2,-5,-9,-3,3],6.9,1,0],
 ['Candlemere',4,329,[8,32,49,21,-4],[0,-4,-10,-15,-9,4],6.7,-1,.49],
 ['The Three Bells',3,147,[-1,-12,-15,-8,2],[0,1,-7,-13,-10,-7],6.0,-1,.66],
 ['The Scriptorium',5,449,[-13,-31,-14,31,53],[0,7,9,3,-8,2],7.2,1,0],
 ['The Widow’s Turn',4,318,[13,34,41,12,-14],[0,8,15,12,1,5],6.5,-1,0],
 ['Vesper Steps',3,142,[2,14,18,8,-2],[0,-5,-1,7,13,16],5.9,1,0],
 ['Slate Procession',4,334,[-10,-25,-33,-2,25],[0,-7,-12,-7,4,10],6.8,-1,0],
 ['The Long Vigil',5,470,[8,36,61,29,3],[0,-3,-12,-12,-1,7],7.1,1,.62],
 ['Saint’s Rest',4,349,[-6,-27,-51,-33,-11],[0,4,14,24,16,10],6.7,-1,0],
 ['Mistglass Crossing',4,307,[12,31,27,-16,-28],[0,5,-4,-12,-7,0],6.4,1,.46],
 ['The Sixteenth Chime',3,167,[-4,-13,-18,-11,-7],[0,-4,-10,-17,-22,-17],6.0,-1,0],
 ['Reliquary Ridge',5,485,[7,-23,-43,-8,42],[0,3,-4,-15,-1,10],6.9,1,0],
 ['The Hollow Cloister',4,317,[-8,-29,-38,-2,17],[0,-4,-18,-20,-7,1],6.6,-1,0],
 ['Obsidian Psalter',4,339,[10,32,48,54,30],[0,8,12,20,20,24],6.2,1,0],
 ['Choir of Stones',3,174,[0,15,25,15,0],[0,2,7,9,1,-4],5.9,1,.70],
 ['Blackwater Benediction',5,473,[-20,-51,-39,8,38],[0,-8,-16,-10,5,0],6.8,-1,.68],
 ['The Unlit Nave',4,355,[13,32,52,39,7],[0,3,14,10,-8,-3],6.0,1,0],
 ['The Final Toll',4,358,[-7,-23,-17,17,28],[0,-5,-16,-14,-9,4],6.2,-1,.51],
];
const DISTRICTS=['Pilgrim’s Reach','Vesper Rise','The Slate Moor','Reliquary Fen','The Broken Cloister','Blackwater Abbey'];
const SIZES={tower:[12,10,20.5],wall:[12,3.8,5.6],obelisk:[3.9,3.9,7.3],slate:[4.8,3.6,2.4],lantern:[1.05,1.05,2.5]};
const P=(...x)=>Object.freeze(x),TAU=Math.PI*2,STEP=TAU/48,SIN_STEP=Math.sin(STEP);
const mix=(a,b,t)=>a+(b-a)*t;
const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
const peak=(t,c,w)=>Math.exp(-(((t-c)/w)**2));
const poly=(id,kind,outline)=>Object.freeze({id,kind,outline,holes:P()});
const rand=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
const T=[0,.20,.40,.61,.82,1];
function spline(a,t){
 const j=t<=.20?1:t<=.40?2:t<=.61?3:t<=.82?4:5;
 return mix(a[j-1],a[j],ease((t-T[j-1])/(T[j]-T[j-1])));
}
function ring(e){
 return P(...Array.from({length:48},(_,j)=>{
  const a=TAU*j/48;return P(e.x+e.rx*Math.cos(a),e.z+e.rz*Math.sin(a));
 }));
}
const radius=(e,x,z)=>((x-e.x)/e.rx)**2+((z-e.z)/e.rz)**2;
function bins(map,a,b,p){
 for(let j=Math.floor(a/12);j<=Math.floor(b/12);j++){
  if(!map.has(j))map.set(j,[]);
  map.get(j).push(p);
 }
}

function build([name,par,run,bends,grades,base,side,cross],i){
 const n=i+1,key=9100000+n*1200,seq=[0,...bends],start=7,end=start+run;
 const tee=P(0,start),pin=P(bends.at(-1),end);
 const bound=P(Math.min(...seq)-85,Math.max(...seq)+85,-42,end+54);
 const zAt=t=>start+t*run,frac=z=>(z-start)/run,fairway=z=>spline(seq,frac(z));
 const route=P(...Array.from({length:49},(_,j)=>{const z=zAt(j/48);return P(fairway(z),z);}));
 const length=Math.round(route.slice(1).reduce((a,p,j)=>a+Math.hypot(p[0]-route[j][0],p[1]-route[j][1]),0));
 const half=z=>{
  const t=frac(z);
  return base+2.35*peak(t,par===5?.35:.44,.10)+1.55*peak(t,.735,.078)-
   .92*peak(t,.59,.071)-.59*peak(t,.874,.044)+.22*Math.sin(z*.09+i);
 };
 const gr={x:pin[0],z:end,rx:7.45+.53*(i%4),rz:10.1+.63*(i%3)},pad={x:0,z:start,rx:4.15,rz:6.7};
 const sand=[];
 function trap(t,s,xz,zz,off){
  const z=zAt(t);sand.push(Object.freeze({x:fairway(z)+s*(half(z)+off),z,rx:xz,rz:zz}));
 }
 trap(.973,side,2.65+i%3*.38,5.75,2.55);
 trap(.93,-side,2.65,5.7+i%4*.55,1.25);
 if(par>3)trap(.40+(i%3)*.035,-side,2.65,7.15,1.45);
 if(par===5)trap(.78,side,3.8,7.8,1.7);
 function dry(x,z){
  if(radius(pad,x,z)<1)return 'tee';
  if(radius(gr,x,z)<1)return 'green';
  if(sand.some(p=>radius(p,x,z)<1))return 'sand';
  const d=Math.hypot(x-fairway(z),Math.max(0,start-z,z-end)),w=half(z);
  if(z>start+8&&z<end-7&&d<w)return 'fairway';
  return d<w+2.65?'rough':d<w+7.0?'heavy':'out';
 }
 const shift=.54+(.023*(i%6)), tilt=(i%2?.37:-.35)+.12*Math.sin(i*.9);
 const gc=Math.cos(tilt),gs=Math.sin(tilt);
 function greenY(x,z){
  const u=x-gr.x,v=z-gr.z,s=(gc*u+gs*v)*side/gr.rx,t=(-gs*u+gc*v)/gr.rz;
  // A diagonal two-tier ridge, cupped back shelf and side slope; slope
  // immediately at the pin is scaled down, not the rest of the green.
  const blend=ease(Math.hypot(u,v)/3.2);
  const a=.43*(Math.tanh((s+t*.63-shift)*3.1)-Math.tanh(-shift*3.1));
  const b=.36*(Math.tanh((t-s*.30+.43)*2.65)-Math.tanh(.43*2.65));
  const wave=.105*Math.sin(s*3.5-t*2.4)+.094*Math.sin(t*4.2+s*1.25);
  return grades.at(-1)+u*side*.021+v*(.013+.003*(i%3))+blend*.60*(a+b+wave);
 }
 function raw(x,z){
  const t=frac(z),u=x-fairway(z),w=half(z),d=Math.abs(u);
  const bank=side*(.142*peak(t,.25,.093)-.133*peak(t,.58,.108)+.139*peak(t,.85,.079));
  const moor=ease((d-w-4)/18),rim=ease((d-w-11)/32);
  const folds=1.6*Math.sin(x*.13+z*.051+i*.91)+1.35*Math.cos(x*.062-z*.10+i*.18)+.64*Math.sin(z*.19-x*.325);
  const high=5.1+3.4*Math.cos(z*.024+i*.73)+2.8*Math.sin(x*.042+z*.013-i);
  let y=spline(grades,t)+bank*Math.max(-w-2,Math.min(w+2,u))+.12*Math.sin(z*.081+u*.16+i)+moor*(folds-1.6)+rim*high;
  const g=Math.sqrt(radius(gr,x,z)),p=Math.sqrt(radius(pad,x,z));
  if(g<1.6)y=mix(greenY(x,z),y,ease((g-1.025)/.575));
  if(p<1.68)y=mix((z-start)*.004,y,ease((p-.83)/.85));
  for(const s of sand)if(g>1.015)y-=.9*(1-ease(radius(s,x,z)))*ease((g-1.015)/.14);
  return y;
 }
 const worldProps=[],worldPools=[],padRows=new Map(),poolRows=new Map(),r=rand(22349+n*43759);
 function pool(x,z,rx,rz,type){
  const skirt=1.26,e={x,z,rx,rz};
  const bx=rx*skirt,bz=rz*skirt;
  if(x-bx<bound[0]+1||x+bx>bound[1]-1||z-bz<bound[2]+1||z+bz>bound[3]-1||
      worldPools.some(p=>Math.abs(p.x-x)<p.rx*p.skirt+bx+1&&Math.abs(p.z-z)<p.rz*p.skirt+bz+1))return false;
  for(let j=0;j<=16;j++)for(let k=0;k<=16;k++){
   const u=2*k/16-1,v=2*j/16-1;if(u*u+v*v>1.05)continue;
   const lie=dry(x+bx*u,z+bz*v);
   if(type==='carry'?['green','tee','sand'].includes(lie):lie!=='out')return false;
  }
  const outline=ring(e),level=Math.min(raw(x,z),...outline.map(q=>raw(...q)))-.43;
  const p=Object.freeze({id:key+40+worldPools.length,...e,skirt,type,outline,level});
  worldPools.push(p);bins(poolRows,z-bz,z+bz,p);return true;
 }
 function poolAt(x,z,skirt=false){
  for(const p of poolRows.get(Math.floor(z/12))??[]){
   const u=(x-p.x)/p.rx,v=(z-p.z)/p.rz,q0=u*u+v*v;
   if(q0>=(skirt?p.skirt**2:1))continue;
   const a=(Math.atan2(v,u)+TAU)%STEP;
   const edge=SIN_STEP/(Math.sin(a)+Math.sin(STEP-a));
   const q=q0/(edge*edge);
   if(q<(skirt?p.skirt**2:1))return {p,q};
  }
  return null;
 }
 function mappedAt(x,z){return poolAt(x,z)?'water':dry(x,z);}
 const surface=(x,z)=>x<bound[0]||x>bound[1]||z<bound[2]||z>bound[3]?'out':mappedAt(x,z);
 function wetBase(x,z){
  const mat=poolAt(x,z,true),base=raw(x,z);if(!mat)return base;
  return mix(mat.p.level-.51,base,ease((Math.sqrt(mat.q)-1.015)/(mat.p.skirt-1.015)));
 }
 function height(x,z){
  for(const p of padRows.get(Math.floor(z/12))??[]){
   const dx=x-p.x,dz=z-p.z;
   const u=Math.abs(dx*p.cs+dz*p.sn)-p.w*.5,v=Math.abs(-dx*p.sn+dz*p.cs)-p.d*.5;
   const apron=p.kind==='tower'||p.kind==='wall'?.95:.85;
   if(u<=apron&&v<=apron)return p.y;
   const dist=Math.hypot(Math.max(0,u-apron),Math.max(0,v-apron));
   if(dist<p.skirt-apron)return mix(p.y,wetBase(x,z),ease(dist/(p.skirt-apron)));
  }
  return wetBase(x,z);
 }
 function prop(kind,x,z,scale,yaw){
  const [ww,dd,hh]=SIZES[kind],w=ww*scale,d=dd*scale,tall=hh*scale,skirt=kind==='tower'?4.1:kind==='wall'?3.55:2.55;
  const cs=Math.cos(yaw),sn=Math.sin(yaw);
  const a=w/2+skirt,b=d/2+skirt,ax=Math.abs(cs)*a+Math.abs(sn)*b,az=Math.abs(sn)*a+Math.abs(cs)*b;
  if(x-ax<bound[0]+1||x+ax>bound[1]-1||z-az<bound[2]+1||z+az>bound[3]-1||
    worldProps.some(p=>Math.abs(x-p.x)<ax+p.ax+.45&&Math.abs(z-p.z)<az+p.az+.45))return false;
  const nx=Math.ceil(2*a/.55),nz=Math.ceil(2*b/.55),baseY=wetBase(x,z);
  for(let j=0;j<=nz;j++)for(let k=0;k<=nx;k++){
   const u=2*a*(k/nx-.5),v=2*b*(j/nz-.5),xx=x+cs*u-sn*v,zz=z+sn*u+cs*v;
   if(dry(xx,zz)!=='out'||poolAt(xx,zz,true)||Math.abs(wetBase(xx,zz)-baseY)>(kind==='tower'?4.4:kind==='wall'?3.7:2.85))return false;
  }
  const p=Object.freeze({id:key+100+worldProps.length,kind,x,z,w,d,height:tall,y:baseY,yaw,cs,sn,ax,az,skirt});
  worldProps.push(p);bins(padRows,z-az,z+az,p);return true;
 }
 if(cross){const z=zAt(cross);pool(fairway(z),z,par===3?17:19,par===3?5.7:7.2,'carry');}
 for(const [j,t] of [.24,.65,.90].entries()){
  const z=zAt(t),s=j%2?-side:side,rx=9+r()*8,rz=8+r()*10;
  for(const off of [24,31,42])if(pool(fairway(z)+s*(half(z)+rx+off),z,rx,rz,'tarn'))break;
 }
 // Select silhouettes with composition in mind; they frame the playable
 // corridor without turning into forced blind flyovers.
 const station=(kind,z,s,scale,yaw,near=12)=>{
  for(let j=0;j<7;j++)if(prop(kind,fairway(z)+s*(half(z)+near+j*6.8),z,scale,yaw))return true;
  return false;
 };
 station('tower',zAt(.21),side,1.04+(i%3)*.08,(i%4-.9)*.34,23);
 station('tower',end+1,-side,.86+(i%4)*.07,(i%3-1)*.52,25);
 station('wall',start+23,-side,1.04,(i%4-1.7)*.29,17);
 station('wall',zAt(.76),side,1.22,side*.4,18);
 for(const [j,t] of [.06,.26,.45,.6,.81,1.03].entries()){
  if(j===0)station('lantern',zAt(t),-side,1.15,.06,10.8);
  station(j%2?'wall':'obelisk',zAt(t),j%2?-side:side,.70+r()*.48,(r()-.5)*Math.PI,j%2?25:16);
 }
 for(let j=0;j<(par===3?36:55);j++){
  const z=zAt(-.075+1.20*r()),s=j%2?1:-1,off=12+48*r();
  const kind=j%13===0?'obelisk':j%7===0?'lantern':'slate';
  prop(kind,fairway(z)+s*(half(z)+off),z,.61+r()*.98,r()*TAU);
 }
 const band=(extra,from,to)=>{
  const k=Math.ceil((to-from)/1.35);
  const rows=Array.from({length:k+1},(_,j)=>mix(from,to,j/k));
  return P(...[-1,1].flatMap((s,j)=>(j?[...rows].reverse():rows).map(z=>P(fairway(z)+s*(half(z)+extra),z))));
 };
 const scenery=Object.freeze({points:P(),polygons:P(
  poly(key,'scrub',band(7,start-7,end+7)),poly(key+1,'rough',band(2.65,start-4,end+4)),
  poly(key+2,'fairway',band(0,start+8,end-7)),poly(key+3,'tee',ring(pad)),poly(key+4,'green',ring(gr)),
  ...sand.map((p,j)=>poly(key+10+j,'sand',ring(p)))),lines:P()});
 return Object.freeze({number:n,name,par,length,bearing:(238+i*29)%360,theme:STORMGLASS_ID,district:DISTRICTS[Math.floor(i/3)],
  tee,pin,route,bounds:bound,mapBounds:bound,teeElevation:0,hasBurn:false,seaLevel:null,surveyResolution:null,terrainMode:'modeled',
  fairway,height,surveyHeight:height,sceneryHeight:height,surface,mappedAt,worldAt:(x,z)=>[x+n*1000,z],
  worldPools:P(...worldPools),worldProps:P(...worldProps),worldFalls:P(),bunkers:P(...sand.map(p=>P(p.x,p.z,p.rx,p.rz))),
  scenery:()=>scenery,sceneryPoints:()=>scenery.points});
}
let holes;
export function createStormglassAbbey(meta={}){
 return Object.freeze({...meta,id:STORMGLASS_ID,name:meta.name??'Stormglass Abbey',terrainMode:'modeled',
   holes:holes??=P(...CARD.map(build)),credits:P('Original golf routing and Blender scenery')});
}
