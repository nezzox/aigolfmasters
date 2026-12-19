/** Elderwild Highlands: original fantasy course. All playable relief is in
 * metres and shared by the client and the authoritative server. */
export const ELDERWILD_ID='elderwild-highlands';
// Name, par, forward metres, two turns, pin X, centreline heights above tee,
// fairway half-width. Heights are spaced at 0, .24, .50, .76 and 1 of the hole.
const cards=[
 ['The Old Gate',4,339,-17,13,9,[-7,-23,-14,-8],20],
 ['Pinefall',4,365,19,29,25,[-9,-25,-31,-35],20],
 ['Raven’s Drop',3,161,0,0,-8,[-8,-18,-29,-38],14],
 ['The Long Ascent',5,497,-29,-48,-32,[9,21,34,41],22],
 ['Warden’s Hollow',4,311,18,24,5,[-8,-25,-20,-7],19],
 ['The Crown Shelf',4,376,-18,14,30,[8,17,12,24],21],
 ['The Split Crag',3,142,0,0,7,[-4,-11,-6,9],13],
 ['Below the Firline',5,528,28,47,24,[-18,-35,-42,-23],23],
 ['Witchlight Clearing',4,336,-22,-12,9,[-5,8,7,-4],20],
 ['The Broken Keep',4,366,24,37,18,[4,13,23,29],20],
 ['Owl’s Perch',3,171,0,0,-10,[-10,-22,-28,-31],14],
 ['The Twin Valleys',5,523,-31,22,34,[-24,-8,-31,-16],22],
 ['Fernshadow',4,324,20,8,-17,[5,-10,-14,-20],18],
 ['The Regent’s Pass',4,382,-30,-44,-21,[8,23,18,13],20],
 ['Rune Circle',3,143,0,0,10,[-1,3,11,19],14],
 ['Into the Deepwood',4,348,24,36,19,[-13,-28,-34,-36],21],
 ['The Last Ridge',5,517,-29,-11,28,[10,22,16,35],23],
 ['The Elder Crown',4,385,16,-19,-10,[-12,-22,-13,6],22],
];
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const ease=t=>(t=clamp(t),t*t*(3-2*t));
const mix=(a,b,t)=>a+(b-a)*t;
const knots=[0,.24,.50,.76,1];
const pair=(...point)=>Object.freeze(point);
const ell=([a,b,u,v],x,z)=>((x-a)/u)**2+((z-b)/v)**2;
const wave=(x,z,a,b,u,v)=>Math.exp(-(((x-a)/u)**2+((z-b)/v)**2));
const random=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)|0)>>>0)/4294967296;

// Tangent-matched curves for level landing shelves, without abrupt ramps.
function spline(xs,ys,t){
 t=clamp(t,xs[0],xs.at(-1));
 let i=1;while(i<xs.length-1&&t>xs[i])i++;
 const a=i-1,p=Math.max(0,i-2),q=Math.min(xs.length-1,i+1),d=xs[i]-xs[a],u=(t-xs[a])/d;
 const m0=a===0?0:(ys[i]-ys[p])/(xs[i]-xs[p]);
 const m1=i===xs.length-1?0:(ys[q]-ys[a])/(xs[q]-xs[a]);
 return mix(ys[a],ys[i],ease(u))+d*u*(1-u)*(m0*(1-u)-m1*u);
}
function ring(e,offset){
 return Object.freeze(Array.from({length:48},(_,j)=>{
  const a=j*Math.PI/24,r=1+.075*Math.sin(3*a+offset)+.035*Math.cos(5*a-offset);
  return pair(e[0]+e[2]*r*Math.cos(a),e[1]+e[3]*r*Math.sin(a));
 }));
}
const polygon=(kind,id,outline)=>Object.freeze({kind,id,outline,holes:Object.freeze([])});

function makeHole([name,par,run,b1,b2,px,levels,w],i){
 const n=i+1,pz=run+5,s=n%2?-1:1,tee=pair(0,5),pin=pair(px,pz);
 const frac=z=>(z-5)/run;
 const fairway=z=>par===3?px*clamp(frac(z)):spline([0,.42,.71,1],[0,b1,b2,px],frac(z));
 const route=Object.freeze((par===3?[0,1]:[0,.21,.42,.59,.71,.86,1]).map(t=>pair(fairway(5+run*t),5+run*t)));
 const length=Math.round(route.slice(1).reduce((d,[x,z],k)=>d+Math.hypot(x-route[k][0],z-route[k][1]),0));
 const width=z=>w+2.4*Math.sin(z*.033+i*.52)+3.6*Math.exp(-((frac(z)-.62)**2)/.017);
 const teePad=[0,5,4.6,8.5],green=[px,pz,12.5+i%4,14+(i+1)%5];
 const bunkerPositions=[[px+s*20,pz-5,6.6,10.8],[px-s*21,pz-22,5.6,8.8]];
 if(par>3){
  const z=5+run*.48;
  bunkerPositions.push([fairway(z)-s*(width(z)+3.6),z,6.5+i%4,12.4]);
 }
 const redge=a=>1+.075*Math.sin(3*a+i)+.035*Math.cos(5*a-i);
 const radius=(e,x,z)=>{
  const r=ell(e,x,z);
  return r>1.5?r:r/redge(Math.atan2((z-e[1])/e[3],(x-e[0])/e[2]))**2;
 };
 const bounds=Object.freeze([Math.min(0,b1,b2,px)-116,Math.max(0,b1,b2,px)+116,-52,pz+71]);
 const key=3170000+n*1000;
 const woods=(x,z)=>Math.abs(x-fairway(z))>width(z)+11+4*Math.sin(z*.065+x*.055+i)||
  (z>pz+24||z< -11)&&Math.hypot(x-fairway(z),(z>pz?z-pz:z-5)*.8)>18;
 const outcrops=[
  [fairway(run*.42)+s*(w+36),run*.42,9+i%5,16+i%8],
  [fairway(run*.77)-s*(w+39),run*.77,13+i%4,23],
 ];
 function mappedAt(x,z){
  if(radius(teePad,x,z)<1)return 'tee';
  if(radius(green,x,z)<1)return 'green';
  if(bunkerPositions.some(e=>radius(e,x,z)<1))return 'sand';
  if(outcrops.some(e=>ell(e,x,z)<1))return 'rock';
  const d=Math.abs(x-fairway(z)),a=width(z);
  if(z>18&&z<pz-10&&d<a)return 'fairway';
  return woods(x,z)?'wood':d>a+6?'heavy':'rough';
 }
 function surface(x,z){
  if(x<bounds[0]||x>bounds[1]||z<bounds[2]||z>bounds[3])return 'out';
  const lie=mappedAt(x,z);return lie==='wood'?'heavy':lie==='rock'?'gravel':lie;
 }
 const profile=[0,...levels];
 const sideA=5+run*(.31+i%4*.095),sideB=5+run*(.78-i%3*.09);
 function ground(x,z){
  const dx=x-fairway(z),v=Math.abs(dx),side=Math.sign(dx)*s;
  const grade=spline(knots,profile,frac(z));
  const rough=ease((v-12)/46);
  const surface=.66*Math.sin(z*.038+i)*Math.cos(dx*.031)+.58*Math.sin(dx*.063-z*.024);
  const ridge=rough*((side>0?51:31)*wave(v,z,68,side>0?sideA:sideB,42,run*.51)+
    (side>0?26:47)*wave(v,z,92,side>0?sideB:sideA,39,run*.39)+
    (3+5*Math.sin(z*.028+v*.083+i))*ease((v-28)/25));
  const far=(88*wave(x,z,245*s,pz+115,103,200)+118*wave(x,z,-245*s,pz+222,132,180)+
    66*wave(x,z,180*s,-80,115,142)+38*Math.sin(z*.018+x*.012+i)*Math.cos(x*.023))*ease((v-98)/70);
  return grade+surface+ridge+far;
 }
 const start=ground(0,5),end=ground(px,pz);
 function height(x,z){
  let y=ground(x,z);
  const dx=x-px,dz=z-pz;
  const close=1-ease((Math.sqrt(ell(green,x,z))-.78)/.53);
  y=mix(y,end+.015*dx+(i%3-1)*.012*dz+.00065*dx*dz+.075*Math.sin(dx*.16)*Math.cos(dz*.13),close);
  y=mix(y,start+.009*(z-5),1-ease((Math.sqrt(ell(teePad,x,z))-.83)/.58));
  for(const e of bunkerPositions)y-=.78*(1-ease(radius(e,x,z)));
  return y-start;
 }
 const points=[],rng=random(32972+n*3917);
 const add=(kind,x,z,tag)=>points.push(Object.freeze({id:key+points.length,kind,tag,location:pair(x,z)}));
 const prop=(kind,z,sign,d)=>add(kind,fairway(z)+sign*(width(z)+d),z,Object.freeze({yaw:sign*(.23+i%4*.12)}));
 if(n===1||n===18)prop('elderwild-gate',n===1?58:pz-19,n===1?-1:1,8);
 if([4,8,10,14,17,18].includes(n))prop('elderwild-keep',run*(n===10?.37:.64),s,19);
 if([2,4,7,9,12,15,16,18].includes(n)){
  const z=n===15?pz+7:run*.57,x=fairway(z)-s*(width(z)+17);
  for(let j=0;j<5;j++){
   const a=j*Math.PI*.4;
   add('elderwild-rune',x+Math.cos(a)*4.4,z+Math.sin(a)*5.5,Object.freeze({yaw:a,scale:.66+.38*rng()}));
  }
 }
 for(const [x,z,u,v] of outcrops)add('elderwild-outcrop',x,z,Object.freeze({yaw:s*.28,width:u*.71,length:v*.71}));
 const plant=(x,z)=>{
  if(x<bounds[0]-8||x>bounds[1]+8||!woods(x,z)||mappedAt(x,z)!=='wood'||
     points.some(p=>Math.hypot(p.location[0]-x,p.location[1]-z)<(p.kind==='tree'?4.7:8)))return;
  add('tree',x,z,rng()<.13?'birch':rng()<.22?'oak':'pine');
 };
 for(const sign of [-1,1]){
  for(let row=0;row<5;row++){
   const step=9.5+row*1.6;
   for(let z=-24+row*2;z<pz+50;z+=step){
    const zz=z+(rng()-.5)*8,d=width(zz)+12+row*16+8*rng()+3*Math.sin(zz*.061+row);
    plant(fairway(zz)+sign*d,zz);
   }
  }
  for(let j=0;j<8;j++){
   const x=px+sign*(9+j*8),z=pz+30+14*rng();
   plant(x,z);
  }
 }
 const bank=[-1,1].flatMap(sign=>{
  const z=Array.from({length:62},(_,j)=>18+j*(pz-28)/61);
  if(sign===1)z.reverse();
  return z.map(a=>pair(fairway(a)+sign*width(a),a));
 });
 const polygons=[polygon('tee',key+601,ring(teePad,i)),polygon('green',key+602,ring(green,i)),
  polygon('fairway',key+603,Object.freeze(bank)),...bunkerPositions.map((e,j)=>polygon('sand',key+610+j,ring(e,i)))];
 const scenery=Object.freeze({points:Object.freeze(points),polygons:Object.freeze(polygons),lines:Object.freeze([])});
 return Object.freeze({number:n,name,par,length,bearing:(33+i*29)%360,tee,pin,route,bounds,mapBounds:bounds,
  fairway,height,surveyHeight:height,sceneryHeight:height,surface,mappedAt,worldAt:(x,z)=>[x+38800+n*1200,z+26000+n*620],
  flightLandmark:points.find(p=>p.kind==='elderwild-keep'||p.kind==='elderwild-gate')?.location,
  teeElevation:0,seaLevel:null,surveyResolution:null,terrainMode:'modeled',theme:'elderwild',hasBurn:false,
  scenery:()=>scenery,sceneryPoints:()=>scenery.points,
 });
}
export function createElderwildCourse(meta){
 return Object.freeze({...meta,terrainMode:'modeled',holes:Object.freeze(cards.map(makeHole)),
  credits:Object.freeze(['Original fantasy course · Authored highland terrain'])});
}
