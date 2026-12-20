export const MERIDIAN_WORKS_ID='meridian-works';

// Independent routes over six garden courts. Numbers record down-course
// length, the five centre-line offsets, six terraces, half-width, canal
// station(s), and the side of the grand observatory.
const CARD=[
 ['The Prime Meridian',4,314,[-7,-23,-10,11,14],[0,2,2,7,7,3],9.0,[.48],-1],
 ['The Pendulum Walk',4,346,[11,32,31,9,-12],[0,-4,-1,4,0,-4],8.3,[.27],1],
 ['Hours of Gold',3,139,[0,3,-4,-8,-13],[0,-3,-5,-5,-1,2],7.4,[.51],1],
 ['The Orrery Run',5,458,[-9,-28,3,33,23],[0,4,5,12,8,2],10.0,[.35,.72],-1],
 ['The Solstice Steps',4,321,[10,26,16,-14,-25],[0,4,8,11,9,15],8.8,[.52],1],
 ['The Small Hours',3,152,[1,7,6,4,0],[0,-5,-5,-3,-8,-9],7.8,[.54],-1],
 ['Equinox Court',4,336,[-13,-30,-24,-4,8],[0,-6,-6,-10,-6,2],8.5,[.50],-1],
 ['The Long Escapement',5,487,[18,33,4,-34,-44],[0,1,7,2,14,9],9.9,[.31,.65],1],
 ['Copper Moon',4,354,[7,22,32,19,-9],[0,8,8,3,-2,-1],8.0,[.26,.78],1],
 ['The Astronomer’s Crown',4,329,[-4,-28,-37,-16,11],[0,-8,-2,7,12,15],8.8,[.49],-1],
 ['Venus in Transit',3,162,[1,10,14,13,16],[0,1,4,3,7,8],7.7,[.60],1],
 ['A Thousand Teeth',5,473,[-17,-36,-13,28,44],[0,-6,-11,-7,-13,-5],9.3,[.31,.70],-1],
 ['The Lemon Arcade',4,309,[7,18,11,-11,-18],[0,3,4,3,7,10],8.4,[.55],1],
 ['The Water Clock',4,354,[-5,-18,-28,-17,0],[0,9,9,2,2,-3],8.3,[.29,.70],-1],
 ['The Quiet Dial',3,171,[-1,-6,-7,-2,0],[0,-4,-7,-9,-11,-10],7.5,[.56],1],
 ['The Grand Complication',5,482,[10,39,33,-7,-30],[0,7,12,10,1,5],9.6,[.30,.72],1],
 ['Last Light Observatory',4,355,[-11,-26,-13,15,34],[0,1,-2,6,1,8],8.6,[.54],-1],
 ['Return to Noon',4,374,[12,29,30,7,-24],[0,-6,-6,1,6,11],9.0,[.33,.75],1],
];
const FRACTIONS=[0,.18,.38,.59,.79,1];
const DISTRICTS=['Meridian Court','Solstice Gardens','Equinox Court','Celestial Foundry','Dial Gardens','High Observatory'];
const SIZES={
 armillary:[14.5,13,14], observatory:[22,19,21], clock:[13,11.8,20],
 topiary:[2.8,2.7,3.8], terrace:[8.4,3.6,2.4], arcade:[11.2,5.1,7.2],
 lamp:[1.45,1.45,4.2], astrolabe:[5.6,5.4,6.3], hedge:[2.3,12.4,1.7],walk:[6.5,14.4,.31],
};
const p=(...x)=>Object.freeze(x);
const mix=(a,b,t)=>a+(b-a)*t;
const clamp=t=>Math.max(0,Math.min(1,t));
const ease=t=>{t=clamp(t);return t*t*(3-2*t);};
const rngFrom=n=>()=>((n=(Math.imul(n,1664525)+1013904223)|0)>>>0)/4294967296;
const interpolate=(ys,t)=>{
 const j=t<=.18?1:t<=.38?2:t<=.59?3:t<=.79?4:5;
 return mix(ys[j-1],ys[j],ease((t-FRACTIONS[j-1])/(FRACTIONS[j]-FRACTIONS[j-1])));
};
const ellipse=(e,x,z)=>((x-e[0])/e[2])**2+((z-e[1])/e[3])**2;
const ring=(e,skew=0)=>p(...Array.from({length:48},(_,j)=>{
 const a=j*Math.PI/24,k=1+skew*Math.sin(a*3);
 return p(e[0]+e[2]*Math.cos(a)*k,e[1]+e[3]*Math.sin(a)*k);
}));
function buildHole([name,par,run,bends,grades,baseWidth,canals,side],i){
 const n=i+1,key=7980000+n*1000,start=7,end=start+run,district=DISTRICTS[Math.floor(i/3)];
 const f=z=>(z-start)/run,zAt=t=>start+run*t,offsets=[0,...bends],fairway=z=>interpolate(offsets,f(z));
 const tee=p(0,start),pin=p(bends.at(-1),end);
 const bounds=p(Math.min(...offsets)-104,Math.max(...offsets)+104,-46,end+64);
 const pad=[0,start,4.3,7.2],green=[pin[0],end,10.0+.45*(i%3),11.4+.72*(i%4)];
 const width=z=>{
  const t=f(z),bump=(where,w)=>Math.exp(-((t-where)**2)/w);
  const ledges=1.48*bump(.34,.0035)+1.62*bump(.77,.0024);
  return baseWidth+ledges-.86*bump(.59,.0058)+.54*Math.sin(z*.038+i);
 };
 const route=p(...Array.from({length:41},(_,j)=>{const z=zAt(j/40);return p(fairway(z),z);}));
 const length=Math.round(route.slice(1).reduce((a,v,j)=>a+Math.hypot(v[0]-route[j][0],v[1]-route[j][1]),0));
 const traps=[];
 const trap=(t,s,w,d,offset)=>{const z=zAt(t);traps.push(p(fairway(z)+s*(width(z)+offset),z,w,d));};
 trap(.933,side,4.05,7.6,1.7);
 trap(.882,-side,3.4,7.3,1.2);
 if(par>3)trap(.67,side,3.8,7.4,1.5);
 if(par===5)trap(.41,-side,3.4,8.0,1.2);
 const pathDistance=(x,z)=>Math.hypot(x-fairway(z),Math.max(0,start-z,z-end));
 function groundKind(x,z){
  if(ellipse(pad,x,z)<1)return 'tee';
  if(ellipse(green,x,z)<1)return 'green';
  if(traps.some(e=>ellipse(e,x,z)<1))return 'sand';
  const d=pathDistance(x,z),w=width(z);
  if(z>start+9&&z<end-7&&d<w)return 'fairway';
  return d<w+4?'rough':d<w+7?'heavy':'out';
 }
 const rng=rngFrom(723401+i*2796),pools=[],props=[],poolIndex=new Map(),padIndex=new Map(),blocks=[];
 function insert(idx,z,half,row){
  for(let j=Math.floor((z-half)/12);j<=Math.floor((z+half)/12);j++){
   if(!idx.has(j))idx.set(j,[]);
   idx.get(j).push(row);
  }
 }
 // Smooth broad terraces descend between deliberately raised landing shelves.
 function rawHeight(x,z){
  const u=x-fairway(z),a=Math.abs(u),y=interpolate(grades,f(z));
  const apron=ease((a-14)/15),outer=ease((a-31)/37);
  let h=y+(.24*Math.sin(z*.047+i)+u*(.038*side+.025*Math.cos(z*.035+i)))*(1-apron);
  h+=apron*(-1.6+.5*Math.sin(z*.074+x*.081))+outer*(2.7+1.6*Math.sin(z*.025+i));
  const dx=x-pin[0],dz=z-end;
  h=mix(h,grades.at(-1)+dx*(side*.012)+dz*.016+.00031*dx*dz,1-ease((Math.sqrt(ellipse(green,x,z))-.84)/.71));
  h=mix(h,(z-start)*.004,1-ease((Math.sqrt(ellipse(pad,x,z))-.69)/.99));
  for(const b of traps)h-=.71*(1-ease(ellipse(b,x,z)));
  return h;
 }
 function rounded(x,z,P){
  const dz=z-P.z,dx=x-P.x-dz*P.shear;
  if(Math.abs(dz)>P.rz+1.7||Math.abs(dx)>P.rx+1.7)return Infinity;
  return (Math.abs(dx/P.rx)**4+Math.abs(dz/P.rz)**4)**.25;
 }
 function poolAt(x,z,skirt=false){
  for(const r of poolIndex.get(Math.floor(z/12))??[]){
   const d=rounded(x,z,r);
   if(d<(skirt?1+r.skirt:1))return {r,d};
  }
  return null;
 }
 function pool(t,x,rx,rz,shear,kind){
  const z=zAt(t),skirt=.135;
  const place=(a)=>{
   const c=Math.cos(a),s=Math.sin(a),dz=rz*Math.sign(s)*Math.sqrt(Math.abs(s));
   return p(x+rx*Math.sign(c)*Math.sqrt(Math.abs(c))+dz*shear,z+dz);
  };
  if(z-rz<start+12||z+rz>end-14)return false;
  const outline=p(...Array.from({length:64},(_,j)=>place(j*Math.PI/32)));
  const level=Math.min(rawHeight(x,z),...outline.map(q=>rawHeight(...q)))-.25;
  const q=Object.freeze({id:key+101+pools.length,x,z,rx,rz,shear,skirt,kind,level,outline});
  if(pools.some(o=>Math.abs(o.x-x)<o.rx+rx+Math.abs(o.shear)*o.rz+Math.abs(shear)*rz+1.8&&Math.abs(o.z-z)<o.rz+rz+2.2))return false;
  pools.push(q);insert(poolIndex,z,rz*(1+skirt)+2,q);return true;
 }
 for(const [j,t] of canals.entries()){
  const z=zAt(t),facing=j%2===0?side:-side;
  const shear=facing*(.18+i%3*.17);
  pool(t,fairway(z)+facing*(par<=3?4:3+i%3),23+i%4*2.7,4.4+i%3*1.1,shear,'canal');
 }
 for(const [j,t] of [ [0,.16],[1,.36],[2,.53],[3,.82] ]){
  const z=zAt(t), s=j%2===0?side:-side,x=fairway(z)+s*(width(z)+17.5+i%3*1.9);
  pool(t,x,5.0+j%2*1.3,7.8+j%3*1.8,.18*s,'reflecting');
 }
 function mappedAt(x,z){return poolAt(x,z)?'water':groundKind(x,z);}
 function surface(x,z){return x<bounds[0]||x>bounds[1]||z<bounds[2]||z>bounds[3]?'out':mappedAt(x,z);}
 function grade(x,z){
  const h=rawHeight(x,z),q=poolAt(x,z,true);
  if(!q)return h;
  const bed=q.r.level-.35;
  return mix(bed,h,ease((q.d-1.012)/q.r.skirt));
 }
 function height(x,z){
  for(const q of padIndex.get(Math.floor(z/12))??[]){
   const dx=Math.abs(x-q.x)-q.w/2,dz=Math.abs(z-q.z)-q.d/2;
   if(dx<=0&&dz<=0)return q.y;
   const d=Math.hypot(Math.max(0,dx),Math.max(0,dz));
   if(d<q.skirt)return mix(q.y,grade(x,z),ease(d/q.skirt));
  }
  return grade(x,z);
 }
 function add(kind,x,z,scale=1,tall=scale){
  const [ww,dd,hh]=SIZES[kind],w=ww*scale,d=dd*scale,h=hh*tall,skirt=w>10?1.6:1.04;
  const x0=x-w/2-skirt,z0=z-d/2-skirt,x1=x+w/2+skirt,z1=z+d/2+skirt;
  if(x0<bounds[0]||x1>bounds[1]||z0<bounds[2]||z1>bounds[3]||
      props.some(q=>Math.abs(q.x-x)<(q.w+w)/2+q.skirt+skirt&&Math.abs(q.z-z)<(q.d+d)/2+q.skirt+skirt))return false;
  const nx=Math.ceil(x1-x0),nz=Math.ceil(z1-z0);
  for(let j=0;j<=nz;j++)for(let k=0;k<=nx;k++){
   const xx=mix(x0,x1,k/nx),zz=mix(z0,z1,j/nz);
   if(mappedAt(xx,zz)!=='out'||poolAt(xx,zz,true))return false;
  }
  const q=Object.freeze({id:key+220+props.length,kind,x,z,w,d,height:h,y:grade(x,z),yaw:rng()<.5?0:Math.PI,skirt});
  props.push(q);insert(padIndex,z,d/2+skirt,q);
  // Collision follows the masonry rather than the bounding box of the
  // roof silhouette. Arcade arches are deliberately open below the lintel.
  let seq=0;
  const solid=(ox,oy,oz,bw,bd,bh)=>{
   const facing=q.yaw===0?1:-1;
   blocks.push(Object.freeze({id:q.id*100+seq++,propId:q.id,kind,
    x:x+ox*w*facing,z:z+oz*d*facing,y:q.y+oy*h,w:bw*w,d:bd*d,height:bh*h}));
  };
  if(kind==='observatory'){
   for(let j=-4;j<=4;j++){
    const u=j/9,k=Math.sqrt(1-(2*u)**2);
    solid(0,0,u,.94*k,.108,.65);
    solid(0,.65,u,.68*k,.108,.21);
   }
   solid(0,.86,0,.32,.34,.095);
  }else if(kind==='clock'){
   solid(0,0,0,.98,.98,.069);
   solid(0,.069,0,.74,.85,.58);
   solid(0,.648,0,.76,.76,.135);
   solid(0,.777,0,.49,.50,.120);
   solid(0,.893,0,.23,.25,.057);
  }else if(kind==='arcade'){
   solid(0,0,0,.98,.98,.104);
   for(const u of [-.402,-.137,.137,.402])
    for(const v of [-.338,.338])solid(u,.104,v,.087,.19,.53);
   for(const v of [-.338,.338])solid(0,.825,v,.92,.16,.098);
   solid(0,.928,0,.86,.84,.042);
  }
  return true;
 }
 const sideX=(z,sign,kind,margin)=>fairway(z)+sign*(width(z)+margin+SIZES[kind][0]/2);
 function sceneryAt(kind,t,sign,scale,margin){
  const z=zAt(t);
  for(const d of [0,5,12,21,34]){
   if(add(kind,sideX(z,sign,kind,margin+d),z,scale))return;
  }
 }
 // Monumental silhouettes frame each tee; smaller pieces lead the eye
 // along each playable shelf. The design reads from a low tee camera.
 const heroes=['armillary','clock','observatory','arcade','astrolabe','observatory'];
 sceneryAt(heroes[Math.floor(i/3)],.138,side,1.20,11);
 sceneryAt(i%2===0?'observatory':'armillary',.26,-side,1.0,15);
 sceneryAt('clock',.55,side,.94,16);
 sceneryAt('armillary',.79,-side,.86,13);
 sceneryAt('observatory',1.045,side,1.25,12);
 for(const [j,t] of [.02,.10,.21,.33,.41,.49,.59,.66,.76,.85,.94].entries()){
  sceneryAt(j%3===0?'terrace':'topiary',t,j%2?-1:1,.8+j%3*.12,9.3);
  sceneryAt(j%3===1?'arcade':'lamp',t,j%2?1:-1,.74+j%3*.16,10.6);
  if(j%2===0)sceneryAt('topiary',t+.035,1,.75+rng()*.23,21+rng()*17);
 }
 // The formal near-course walks stay outside heavy rough. Staggered
 // clipped hedge rows and parquet courts visually tie the isolated towers
 // together, without introducing invisible obstacles or changing shot lies.
 const phases=par===3?[.05,.23,.47,.71,.88]:[.04,.16,.28,.40,.52,.64,.76,.88];
 for(const [j,t] of phases.entries()){
  const z=zAt(t),x=fairway(z),w=width(z),s=j%2===0?side:-side;
  for(const direction of [s,-s]){
   for(const margin of [12,16,22,29])
    if(add('hedge',x+direction*(w+margin),z,.82+j%3*.08,1.05))break;
  }
  for(const margin of [24,31,42])
   if(add('walk',x+s*(w+margin),z+3,.92+j%2*.16))break;
 }
 function band(extra,roundedEnds){
  const a=roundedEnds?start-width(start)-extra:start+9,b=roundedEnds?end+width(end)+extra:end-7;
  const num=Math.ceil((b-a)/1.4);
  return [-1,1].flatMap((s,sideIndex)=>Array.from({length:num+1},(_,j)=>{
   const z=mix(a,b,(sideIndex?num-j:j)/num),d=roundedEnds?Math.max(0,start-z,z-end):0;
   return p(fairway(z)+s*Math.sqrt(Math.max(0,(width(z)+extra)**2-d*d)),z);
  }));
 }
 const poly=(q,kind,outline)=>Object.freeze({id:key+q,kind,outline:p(...outline),holes:p()});
 const polygons=p(poly(1,'scrub',band(7,true)),poly(2,'rough',band(4,true)),poly(3,'fairway',band(0,false)),
  poly(4,'tee',ring(pad)),poly(5,'green',ring(green)),...traps.map((e,j)=>poly(20+j,'sand',ring(e))));
 const scenery=Object.freeze({points:p(),polygons,lines:p()});
 return Object.freeze({number:n,name,par,length,bearing:(205+i*31)%360,theme:'meridian-works',district,tee,pin,route,bounds,mapBounds:bounds,
  teeElevation:0,hasBurn:false,seaLevel:null,surveyResolution:null,terrainMode:'modeled',fairway,height,surveyHeight:height,sceneryHeight:height,
  surface,mappedAt,worldAt:(x,z)=>[x+n*1000,z],worldPools:p(...pools),worldProps:p(...props),cityBlocks:p(...blocks),cityRoads:p(),
  bunkers:p(...traps),scenery:()=>scenery,sceneryPoints:()=>scenery.points});
}
let holes;
export function createMeridianWorks(meta={}){
 return Object.freeze({...meta,id:MERIDIAN_WORKS_ID,name:meta.name??'The Meridian Works',terrainMode:'modeled',
  holes:holes??=p(...CARD.map(buildHole)),credits:p('Original observatory gardens, Blender scenery and course design')});
}
