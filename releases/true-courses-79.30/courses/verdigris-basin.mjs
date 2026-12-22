export const VERDIGRIS_BASIN_ID='verdigris-basin';

// Authored routes through six terraces. Runs, lateral stations and grades
// are in metres. Carries have a dry, wide layup where the old path meets water.
const CARD=[
 ['The Basin Gate',4,329,[8,36,22,-8,-16],[0,-4,-12,-15,-9,-5],8.3,1,.54],
 ['Hanging Roots',4,319,[-8,-34,-48,-27,2],[0,2,7,-4,-12,-6],7.9,-1,0],
 ['The Hidden Stair',3,153,[5,9,17,14,9],[0,-2,-9,-12,-5,-6],7.2,1,.47],
 ['The Fallen Procession',5,469,[-12,-36,-13,28,37],[0,10,5,-11,-20,-12],9.2,-1,.59],
 ['Echo Court',4,359,[4,20,47,51,25],[0,-12,-20,-11,-6,-2],8.1,1,0],
 ['Kapok Crossing',3,166,[-3,-7,-13,-10,-14],[0,0,-12,-18,-11,-14],7.5,-1,.46],
 ['Reedwater Turn',4,330,[4,26,43,23,6],[0,-13,-11,3,7,9],8.2,1,.52],
 ['The Lost Survey',5,477,[-11,-49,-39,-9,24],[0,6,12,10,-8,-4],9.4,-1,0],
 ['The Emerald Well',4,340,[3,38,43,14,-4],[0,-3,-9,-17,-8,2],8.0,1,.60],
 ['Under the Old Bridge',4,358,[-7,-31,-54,-35,-6],[0,-4,4,10,9,2],8.5,-1,0],
 ['Sunken Amphitheatre',3,158,[4,10,9,16,20],[0,-2,-16,-23,-17,-16],7.8,1,.43],
 ['Orchid Ravine',5,493,[10,32,1,-29,-42],[0,5,-5,-17,-7,4],9.4,1,.63],
 ['The Whispering Stones',4,318,[4,-25,-36,-8,13],[0,-12,-18,-10,-2,7],8.3,-1,0],
 ['Three Lantern Pools',4,342,[13,25,5,-23,-19],[0,-6,8,2,-11,-3],8.4,1,.56],
 ['The Painted Serpent',3,178,[-3,-13,-16,-8,4],[0,5,-6,-8,0,4],7.9,-1,0],
 ['Cascades of Gold',5,494,[6,-32,-53,-22,27],[0,-9,-16,-14,0,12],9.4,-1,.58],
 ['The Temple Steps',4,349,[-9,16,41,20,-7],[0,6,12,13,16,22],8.1,1,0],
 ['The Basin Remembers',4,368,[3,24,49,26,5],[0,-6,-14,-2,9,13],8.6,1,.53],
];
const DISTRICTS=['Fallen Gates','Pale Cascade','Reedwater','Orchid Vault','The Drowned Steps','The Crown Terrace'];
const T=[0,.18,.39,.61,.82,1], N=36, TAU=2*Math.PI;
const P=(...a)=>Object.freeze(a), mix=(a,b,t)=>a+(b-a)*t;
const ease=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t);};
const peak=(t,c,r)=>Math.exp(-((t-c)**2)/(r*r));
const radial=(x,z,c,a,b)=>((x-c[0])/a)**2+((z-c[1])/b)**2;
const poly=(id,kind,outline)=>Object.freeze({id,kind,outline:P(...outline),holes:P()});
const randomFrom=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
const dimensions={pyramid:[19,16,13],kapok:[12,11,14],fern:[4.1,3.8,2.1],fallwall:[21,5.6,11],lintel:[12,4.7,6.6],idol:[5.6,4.7,7.2],orchid:[3.0,3.0,2.1],rubble:[7,5.8,2.7]};

function interpolate(seq,t){
 const j=t<=.18?1:t<=.39?2:t<=.61?3:t<=.82?4:5;
 return mix(seq[j-1],seq[j],ease((t-T[j-1])/(T[j]-T[j-1])));
}
function buildHole([name,par,run,bends,grades,baseWidth,side,carry],i){
 const n=i+1,key=8400000+n*1400,start=7,end=start+run,sector=Math.floor(i/3),seq=[0,...bends];
 const zAt=t=>start+t*run, frac=z=>(z-start)/run;
 const fairway=z=>interpolate(seq,frac(z));
 const tee=P(0,start), pin=P(bends.at(-1),end);
 const bounds=P(Math.min(...seq)-85,Math.max(...seq)+85,-42,end+56);
 const route=P(...Array.from({length:45},(_,j)=>{const z=zAt(j/44);return P(fairway(z),z);}));
 const length=Math.round(route.slice(1).reduce((sum,p,j)=>sum+Math.hypot(p[0]-route[j][0],p[1]-route[j][1]),0));
 const halfWidth=z=>{
  const t=frac(z),landing=1.55*peak(t,.37,.11)+1.4*peak(t,.75,.095);
  const lip=carry?2.45*peak(t,carry-.077,.05):0;
  return baseWidth+landing+lip-.79*peak(t,.86,.04)+.31*Math.sin(z*.092+i*.9);
 };
 const gr=P(pin,8.5+(i%3)*.52,10.4+(i%4)*.45), pad=P(tee,4.2,7.3);
 const bunkers=[];
 const trap=(t,s,ex,ez,dx)=>{const z=zAt(t);bunkers.push(P(fairway(z)+s*(halfWidth(z)+dx),z,ex,ez));};
 trap(.96,-side,2.65,.043*run>8?8:5.2,1.8);
 if(par>3)trap(.36,side,3.15,5.1+i%3,.9);
 if(par===5)trap(.80,-side,3.25,8.0,1.65);
 const irregular=a=>1+.044*Math.sin(3*a+i*.6)+.044*Math.cos(5*a-i*.4);
 function bunkerAt(e,x,z,pad=0){
  const u=(x-e[0])/(e[2]+pad),v=(z-e[1])/(e[3]+pad),r=u*u+v*v;
  return r>1.3?r:r/irregular(Math.atan2(v,u))**2;
 }
 function dryLie(x,z){
  if(radial(x,z,...pad)<1)return 'tee';
  if(radial(x,z,...gr)<1)return 'green';
  if(bunkers.some(e=>bunkerAt(e,x,z)<1))return 'sand';
  const d=Math.hypot(x-fairway(z),Math.max(0,start-z,z-end)),w=halfWidth(z);
  if(z>start+8&&z<end-7&&d<w)return 'fairway';
  return d<w+3.45?'rough':d<w+8.1?'heavy':'out';
 }
 function rawHeight(x,z){
  const t=frac(z),u=x-fairway(z),d=Math.abs(u),w=halfWidth(z);
  const grade=interpolate(grades,t);
  const shelf=side*(.08*peak(t,.265,.09)-.095*peak(t,.57,.09)+.109*peak(t,.85,.07))*
   (1-.65*peak(t,.37,.089))*(1-.63*peak(t,.75,.068));
  const jungle=ease((d-w-4.9)/21);
  const crag=ease((d-w-25)/35);
  const valley=side*u>0?-7.7+sector*.85:-2.2+(sector%3)*.91;
  let y=grade+shelf*Math.max(-w-4,Math.min(w+4,u))+.12*Math.sin(z*.092+.16*u+i)
      +jungle*((.91*Math.sin(.165*u+.08*z)+1.45*Math.cos(.105*z-.163*u+i)+.63*Math.sin(.208*u+.125*z+i))-1.28)
      +crag*(valley+8.65*Math.cos(z*.036+i*.8)*(.86+.14*Math.sin(.111*u+.1*z)));
  const gx=x-pin[0],gz=z-end;
  y=mix(y,grades.at(-1)+gx*(.016+.002*(i%3))*side+gz*.016+.00056*gx*gz,
    1-ease((Math.sqrt(radial(x,z,...gr))-.86)/.86));
  y=mix(y,.005*(z-start),1-ease((Math.sqrt(radial(x,z,...pad))-.73)/.96));
  for(const e of bunkers)y-=.76*(1-ease(bunkerAt(e,x,z)));
  return y;
 }
 const worldPools=[],worldProps=[],worldFalls=[],pRows=new Map(),dRows=new Map(),random=randomFrom(2204065+n*171573);
 const addBins=(map,min,max,e)=>{for(let r=Math.floor(min/14);r<=Math.floor(max/14);r++){if(!map.has(r))map.set(r,[]);map.get(r).push(e);}};
 const A=TAU/N, sinA=Math.sin(A);
 function poolAt(x,z,skirt=false){
  const b=pRows.get(Math.floor(z/14));
  if(!b)return null;
  for(const p of b){
   const u=(x-p.x)/p.rx,v=(z-p.z)/p.rz,limit=skirt?p.skirt*1.05:1.04,r=u*u+v*v;
   if(r>limit**2)continue;
   const a=(Math.atan2(v,u)+TAU)%TAU/A;
   const j=Math.floor(a),delta=(a-j)*A,r0=p.radii[j],r1=p.radii[(j+1)%N];
   const edge=r0*r1*sinA/(r1*Math.sin(A-delta)+r0*Math.sin(delta));
   const q=Math.sqrt(r)/edge;
   if(q<1||(skirt&&q<p.skirt))return {p,q};
  }
  return null;
 }
 function pool(x,z,rx,rz,type){
  const skirt=type==='crossing'?1.32:1.43,bx=rx*skirt*1.05,bz=rz*skirt*1.05;
  if(x-bx<bounds[0]+1||x+bx>bounds[1]-1||z-bz<bounds[2]+1||z+bz>bounds[3]-1||
      worldPools.some(b=>Math.abs(x-b.x)<bx+b.bx+.5&&Math.abs(z-b.z)<bz+b.bz+.5))return null;
  if(type!=='crossing'){
   for(let v=-1;v<=1.00001;v+=.06)for(let u=-1;u<=1.00001;u+=.06){
    if(u*u+v*v<1&&dryLie(x+bx*u,z+bz*v)!=='out')return null;
   }
  }
  const phase=random()*TAU;
  // Plunge walls are placed before scattered ponds. A later wet edge or
  // its terrain skirt must not undermine a previously leveled support.
  if(worldProps.some(p=>Math.abs(p.x-x)<p.w*.5+p.skirt+bx&&Math.abs(p.z-z)<p.d*.5+p.skirt+bz))return null;
  const radii=P(...Array.from({length:N},(_,k)=>{
   const a=k*A;return 1+.028*Math.sin(a*3+phase)+.019*Math.cos(a*5-phase);
  }));
  const outline=P(...radii.map((r,j)=>P(x+r*rx*Math.cos(j*A),z+r*rz*Math.sin(j*A))));
  const level=Math.min(rawHeight(x,z),...outline.map(q=>rawHeight(...q)))-(type==='crossing'?.49:.66);
  const p=Object.freeze({id:key+80+worldPools.length,x,z,rx,rz,bx,bz,outline,level,type,skirt,radii});
  worldPools.push(p);addBins(pRows,z-bz,z+bz,p);return p;
 }
 function mappedAt(x,z){return poolAt(x,z)?'water':dryLie(x,z);}
 const surface=(x,z)=>x<bounds[0]||x>bounds[1]||z<bounds[2]||z>bounds[3]?'out':mappedAt(x,z);
 function basinGrade(x,z){
  const base=rawHeight(x,z),p=poolAt(x,z,true);
  if(!p)return base;
  const bed=p.p.level-(p.p.type==='plunge'?1.15:.58);
  return p.q<=1.025?bed:mix(bed,base,ease((p.q-1.025)/(p.p.skirt-1.025)));
 }
 function height(x,z){
  for(const p of dRows.get(Math.floor(z/14))??[]){
   const u=Math.abs(x-p.x)-p.w*.5,v=Math.abs(z-p.z)-p.d*.5;
   if(u<=0&&v<=0)return p.y;
   if(u<p.skirt&&v<p.skirt){
    const dist=Math.hypot(Math.max(0,u),Math.max(0,v));
    if(dist<p.skirt)return mix(p.y,basinGrade(x,z),ease(dist/p.skirt));
   }
  }
  return basinGrade(x,z);
 }
 function prop(kind,x,z,scale=1,yaw=0){
  const dim=dimensions[kind],w=dim[0]*scale,d=dim[1]*scale,height=dim[2]*scale,skirt=1.42;
  if(x-w/2-skirt<bounds[0]+2||x+w/2+skirt>bounds[1]-2||z-d/2-skirt<bounds[2]+2||z+d/2+skirt>bounds[3]-2||
   worldProps.some(p=>Math.abs(p.x-x)<(p.w+w)/2+p.skirt+skirt&&Math.abs(p.z-z)<(p.d+d)/2+p.skirt+skirt))return null;
  const nx=Math.ceil((w+2*skirt)/.65),nz=Math.ceil((d+2*skirt)/.65);
  for(let j=0;j<=nz;j++)for(let k=0;k<=nx;k++){
   const a=x+(w+2*skirt)*(k/nx-.5),b=z+(d+2*skirt)*(j/nz-.5);
   if(dryLie(a,b)!=='out'||poolAt(a,b,true))return null;
  }
  const p=Object.freeze({id:key+198+worldProps.length,kind,x,z,w,d,height,y:basinGrade(x,z),yaw,skirt});
  worldProps.push(p);addBins(dRows,z-d/2-skirt,z+d/2+skirt,p);return p;
 }
 if(carry){
  const z=zAt(carry),x=fairway(z)+side*.6;
  pool(x,z,par===3?17.1:20.9,par===3?6.8:7.6,'crossing');
 }
 for(const [j,t] of (par===3?[.20,.71]:[.15,.48,.78]).entries()){
  const z=zAt(t),dir=j%2===0?side:-side;let plunge=null;
  for(const ax of [31,36,43,49,56]){
   plunge=pool(fairway(z)+dir*(halfWidth(z)+ax),z,7.8+(i+j)%3*.8,10.6+(i+2*j)%4*.6,'plunge');
   if(plunge)break;
  }
  if(!plunge)continue;
  // The wall is placed on ordinary dry ground beyond the graded bank. The
  // sheet starts at the lip and leans negligibly over its pool, never mid-air.
  const Q=plunge;
  const rear=z+Q.bz+4.4;
  const wall=prop('fallwall',Q.x,rear,par===3?.89:1);
  if(wall){
   const spillZ=z+Q.rz*.86;
   worldFalls.push(Object.freeze({x:Q.x,z:spillZ,fromZ:wall.z-wall.d*.42,top:wall.y+wall.height*.91,bottom:Q.level,width:6.1+(i+j)%3*.84,heading:0}));
  }
 }
 for(let j=0;j<20;j++){
  const t=.05+.92*random(),z=zAt(t),s=j%2===0?-side:side;
  const o=halfWidth(z)+22+random()*36;
  pool(fairway(z)+s*o,z,2.5+random()*3.7,3.3+random()*5.6,'pond');
 }
 for(const [j,k] of ['kapok','idol','pyramid','lintel','kapok','orchid'].entries()){
  const t=[.026,.064,.125,.203,.269,.35][j],z=zAt(t),s=j%2===0?-side:side;
  for(const off of [16,20,26,32,43]){
   if(prop(k,fairway(z)+s*(halfWidth(z)+off+dimensions[k][0]*.37),z,.92+random()*.23,j%3===1?Math.PI:0))break;
  }
 }
 for(let j=0;j<(par===3?68:98);j++){
  const t=-.075+1.23*random(),z=zAt(t),s=j%2===0?-1:1;
  const k=['fern','kapok','orchid','rubble','kapok','fern','idol','lintel','pyramid','kapok','fern'][(j+i*3)%11];
  const offset=halfWidth(z)+10.6+45.4*random()+dimensions[k][0]*.29;
  prop(k,fairway(z)+s*offset,z,.57+random()*.71,random()<.58?0:Math.PI);
 }
 const circle=(e,distort=false)=>P(...Array.from({length:48},(_,j)=>{
  const a=j*TAU/48,k=distort?irregular(a):1;
  return distort?P(e[0]+e[2]*k*Math.cos(a),e[1]+e[3]*k*Math.sin(a)):
   P(e[0][0]+e[1]*Math.cos(a),e[0][1]+e[2]*Math.sin(a));
 }));
 const band=(extra,rounded)=>{
  let min=start+8,max=end-7;
  if(rounded){
   const cap=(centre,s)=>{
    let a=0,b=25;
    for(let i=0;i<24;i++){const m=(a+b)*.5;if(m<halfWidth(centre+s*m)+extra)a=m;else b=m;}
    return centre+s*(a+b)*.5;
   };
   min=cap(start,-1);max=cap(end,1);
  }
  const steps=Math.ceil((max-min)/1.5),row=Array.from({length:steps+1},(_,j)=>mix(min,max,j/steps));
  const radius=z=>rounded?Math.sqrt(Math.max(0,(halfWidth(z)+extra)**2-Math.max(0,start-z,z-end)**2)):halfWidth(z);
  return P(...[-1,1].flatMap((s,j)=>(j?[...row].reverse():row).map(z=>P(fairway(z)+s*radius(z),z))));
 };
 const scenery=Object.freeze({points:P(),polygons:P(
  poly(key,'scrub',band(8.10,true)),poly(key+1,'rough',band(3.45,true)),poly(key+2,'fairway',band(0,false)),
  poly(key+3,'tee',circle(pad)),poly(key+4,'green',circle(gr)),...bunkers.map((e,j)=>poly(key+10+j,'sand',circle(e,true)))),lines:P()});
 return Object.freeze({number:n,name,par,length,bearing:(207+i*39)%360,theme:'verdigris-basin',district:DISTRICTS[sector],
  tee,pin,route,bounds,mapBounds:bounds,teeElevation:0,hasBurn:false,seaLevel:null,surveyResolution:null,terrainMode:'modeled',
  fairway,height,surveyHeight:height,sceneryHeight:height,surface,mappedAt,worldAt:(x,z)=>[x+n*1000,z],
  worldPools:P(...worldPools),worldProps:P(...worldProps),worldFalls:P(...worldFalls),bunkers:P(...bunkers),
  scenery:()=>scenery,sceneryPoints:()=>scenery.points});
}
let holes;
export function createVerdigrisBasin(meta={}){
 return Object.freeze({...meta,id:VERDIGRIS_BASIN_ID,name:meta.name??'Verdigris Basin',terrainMode:'modeled',holes:holes??=P(...CARD.map(buildHole)),
  credits:P('Original Verdigris Basin routes and Blender environments')});
}
