export const LANTERN_DISTRICT_ID='lantern-district';

// Six neighborhoods in order of play. The boulevard loops back toward
// the station on the 18th. Distances are center-line metres, not straight
// tee-to-pin bearings. City blocks are axis-aligned in each local scene.
// name, par, forward run, lateral drift at .21/.39/.63/.82/1, width,
// style district (geometry remains authored regardless of theme art).
const card=Object.freeze([
 ['Lantern Avenue',4,342,[5,78,79,37,29],12.6,'Old Lantern Quarter'],
 ['The Brass Arcade',4,303,[-7,-66,-69,-42,-37],11.3,'Old Lantern Quarter'],
 ['Rainlight Square',3,139,[0,3,-4,-7,-9],9.2,'Old Lantern Quarter'],
 ['Night Market Loop',5,478,[38,91,-8,-72,-66],13.9,'Night Market'],
 ['Silk Row',4,336,[2,-73,-84,-51,-20],11.6,'Night Market'],
 ['Paper-Lantern Court',3,147,[1,7,9,10,9],8.9,'Night Market'],
 ['The Foundry Bend',4,356,[1,83,91,36,24],12.4,'Foundry Ward'],
 ['Crown and Chimney',5,496,[-2,-86,-95,5,50],13.3,'Foundry Ward'],
 ['Sparrow Passage',4,306,[9,67,84,66,21],10.7,'Foundry Ward'],
 ['The Museum Steps',4,333,[-5,-79,-66,-15,-9],11.8,'Museum Quarter'],
 ['Glasshouse Court',3,159,[-4,-3,3,7,10],9.5,'Museum Quarter'],
 ['After the Last Bell',5,500,[21,84,94,-8,-36],13.5,'Museum Quarter'],
 ['The Station Curve',4,351,[-4,-86,-88,-38,-24],12.2,'Union Station'],
 ['Platform Nine',4,322,[2,76,73,28,5],11.1,'Union Station'],
 ['Signal Lantern',3,165,[2,-4,-8,-13,-12],9.3,'Union Station'],
 ['The Riverfront Detour',5,492,[-25,-88,-94,32,55],13.0,'Theater District'],
 ['Marquee Mews',4,347,[3,85,86,55,18],11.4,'Theater District'],
 ['Last Tram Home',4,367,[-6,-83,-86,-45,-19],12.5,'Theater District'],
]);
const stations=[0,.21,.39,.63,.82,1];
const P=(...x)=>Object.freeze(x);
const clamp=(v,lo=0,hi=1)=>Math.min(hi,Math.max(lo,v));
const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
const mix=(a,b,t)=>a+(b-a)*t;
const poly=(kind,id,outline)=>Object.freeze({kind,id,outline:P(...outline),holes:P()});
const boundsOf=(x,z,w,d)=>[x-w*.5,x+w*.5,z-d*.5,z+d*.5];
function overlap(a,b,pad=0){
 return Math.abs(a.x-b.x)*2<a.w+b.w+pad*2&&Math.abs(a.z-b.z)*2<a.d+b.d+pad*2;
}
const rectPoints=(x,z,w,d)=>{
 const [x0,x1,z0,z1]=boundsOf(x,z,w,d);
 return P(P(x0,z0),P(x1,z0),P(x1,z1),P(x0,z1));
};
function buildHole([name,par,run,offsets,w,district],i){
 const n=i+1,key=4555000+n*400,ted=7,side=(i%2===0?1:-1);
 const end=ted+run,tee=P(0,ted),pin=P(offsets.at(-1),end);
 const offsetsFromTee=[0,...offsets];
 function section(z){
  const t=clamp((z-ted)/run);
  for(let j=1;j<stations.length;j++)if(t<=stations[j])return j;
  return stations.length-1;
 }
 function fairway(z){
  const j=section(z),t=(z-ted)/run,a=stations[j-1],b=stations[j];
  return mix(offsetsFromTee[j-1],offsetsFromTee[j],smooth((t-a)/(b-a)));
 }
 function width(z){
  const j=section(z),a=stations[j-1],b=stations[j],t=clamp(((z-ted)/run-a)/(b-a));
  const incline=6*t*(1-t)*(offsetsFromTee[j]-offsetsFromTee[j-1])/((b-a)*run);
  // Keep the true playable width through twists, but avoid oversized
  // asphalt crossings at the steepest curve.
  const townWidth=w+1.18*Math.sin(z*.038+i*.83)+.95*Math.sin(z*.013-i);
  return townWidth*Math.hypot(1,clamp(incline,-1.03,1.03));
 }
 const route=P(...Array.from({length:29},(_,j)=>{
  const z=ted+run*j/28;return P(fairway(z),z);
 }));
 const length=Math.round(route.slice(1).reduce((d,[x,z],k)=>d+Math.hypot(x-route[k][0],z-route[k][1]),0));
 const minX=Math.min(...offsetsFromTee),maxX=Math.max(...offsetsFromTee);
 const bounds=P(minX-104,maxX+104,-54,end+60);
 const pad=[0,ted,4.2+i%3*.42,7.4];
 const green=[pin[0],end,10.1+i%3*1.1,12.5+i%4*.75];
 const bunkers=[];
 const addSand=(z,s,rx,rz,inset)=>bunkers.push(P(fairway(z)+s*(width(z)-inset),z,rx,rz));
 addSand(end-13,side,4.1+(i%3)*.65,7.3+i%2,0);
 addSand(end-24,-side,3.8+(i%2)*.65,6.7+i%3,-1.6);
 if(par>3){
  addSand(ted+run*.27,-side,4.0+(i%4)*.32,7.9+i%3,1.1);
  addSand(ted+run*.70,side,4.0+(i%3)*.51,7.4+i%4,.9);
 }
 if(par===5)addSand(ted+run*.50,-side,4.6,9.3,1.4);
 const ellipse=(e,x,z)=>((x-e[0])/e[2])**2+((z-e[1])/e[3])**2;
 const rim=(e,x,z)=>{
  const u=(x-e[0])/e[2],v=(z-e[1])/e[3],r=u*u+v*v;
  if(r>1.45)return r;
  const ang=Math.atan2(v,u),edge=1+.088*Math.sin(3*ang+i)+.052*Math.cos(5*ang);
  return r/(edge*edge);
 };
 function span(x,z){
  const longitudinal=Math.max(0,ted-z,z-end);
  return Math.hypot(x-fairway(z),longitudinal);
 }
 function mappedAt(x,z){
  if(ellipse(pad,x,z)<1)return 'tee';
  if(ellipse(green,x,z)<1)return 'green';
  if(bunkers.some(e=>rim(e,x,z)<1))return 'sand';
  const d=span(x,z),W=width(z);
  if(z>ted+12&&z<end-8&&d<W)return 'fairway';
  if(d<W+4.9)return 'rough';
  if(d<W+8.1)return 'heavy';
  return 'out';
 }
 function surface(x,z){
  return x<bounds[0]||x>bounds[1]||z<bounds[2]||z>bounds[3]?'out':mappedAt(x,z);
 }
 function height(x,z){
  const u=x-fairway(z),d=Math.hypot(u,Math.max(0,ted-z,z-end)),W=width(z),dx=x-pin[0],dz=z-end;
  // City basements, curb tops and all foundations share grade y=0.
  // Gentle ridges and shallow grass swales are inside the greenway only.
  if(d>=W+8.1)return 0;
  let y=(Math.sin(z*.033+i*.7)*.72+Math.cos(z*.067+i*.6)*.18+u*.026*side)
   *(1-smooth((d-W+1.6)/9.7));
  const greenMix=1-smooth((Math.sqrt(ellipse(green,x,z))-.86)/.60);
  y=mix(y,.24+.013*dx*side+.010*dz+.00065*dx*dz,greenMix);
  y=mix(y,.006*(z-ted),1-smooth((Math.sqrt(ellipse(pad,x,z))-.64)/1.18));
  for(const e of bunkers)y-=.8*(1-smooth(rim(e,x,z)));
  return y;
 }
 const cityBlocks=[],cityRoads=[],cityProps=[];
 const layoutPoint=(x,z,margin=0)=>x>=bounds[0]+margin&&x<=bounds[1]-margin&&z>=bounds[2]+margin&&z<=bounds[3]-margin;
 // Sample the whole rectangle rather than trusting its center. This leaves
 // buffer around turf, accommodates bunker outlines, and proves level bases.
 function gradeFree(x,z,w,d,margin=1){
  const [x0,x1,z0,z1]=boundsOf(x,z,w+margin*2,d+margin*2);
  if(!layoutPoint(x0,z0)||!layoutPoint(x1,z1))return false;
  const xc=Math.max(1,Math.ceil((x1-x0)/2.8)),zc=Math.max(1,Math.ceil((z1-z0)/2.8));
  for(let j=0;j<=zc;j++){
   const tz=mix(z0,z1,j/zc),xx=fairway(tz),dt=Math.max(0,ted-tz,tz-end),ww=width(tz)+8.15;
   if(Math.hypot(Math.max(0,x0-xx,xx-x1),dt)<=ww)return false;
   for(let q=0;q<=xc;q++){
    const tx=mix(x0,x1,q/xc);
    if(mappedAt(tx,tz)!=='out'||Math.abs(height(tx,tz))>1e-8)return false;
   }
  }
  return true;
 }
 function building(x,z,w,d,height,role,variant){
  const item={id:key+40+cityBlocks.length,x,z,w,d,height,y:0,role,variant};
  if(!gradeFree(x,z,w,d,1.5)||cityBlocks.some(a=>overlap(a,item,2.4))||cityRoads.some(a=>overlap(a,item,1.2)))return false;
  cityBlocks.push(Object.freeze(item));return true;
 }
 function road(x,z,w,d,axis,kind='road'){
  const item={id:key+120+cityRoads.length,x,z,w,d,y:0,axis,kind};
  if(w<5||d<5||!gradeFree(x,z,w,d,.9)||cityBlocks.some(a=>overlap(a,item,.5)))return false;
  cityRoads.push(Object.freeze(item));return true;
 }
 function prop(kind,x,z,yaw,variant=0){
  const size=kind==='van'?5.9:kind==='car'?5.1:kind==='bench'?2.4:kind==='planter'?2.9:1;
  const item={id:key+200+cityProps.length,kind,x,z,y:0,yaw,variant,w:size,d:size};
  if(!gradeFree(x,z,size,size,.7)||cityBlocks.some(a=>overlap(a,item,.6))||cityProps.some(a=>overlap(a,item,1.15)))return false;
  if(kind!=='car'&&kind!=='van'&&cityRoads.some(a=>overlap(a,item,.42)))return false;
  cityProps.push(Object.freeze(item));return true;
 }
 // Put a real obstacle on the diagonal shortcut, not a decoration on the
 // playable line. For twin-turn holes, a second block guards another apex.
 if(par>3){
  const peaks=[.43,.57,.33,.68,.49,.59,.37,.73].map(t=>{
   const z=ted+run*t,x=mix(tee[0],pin[0],t);return {z,x,off:Math.abs(fairway(z)-x)};
  }).sort((a,b)=>b.off-a.off);
  for(const [w,d] of [[34,34],[29,27],[24,22],[19,19]]){
   if(peaks.some(({x,z,off})=>off>22&&building(x,z,w,d,61+i%5*5,'obstacle',i%5)))break;
  }
  if(par===5){
   const stops=cityBlocks.filter(b=>b.role==='obstacle');
   const alt=peaks.filter(p=>stops.every(b=>Math.abs(p.z-b.z)>run*.21));
   for(const [w,d] of [[31,31],[25,24],[19,19]]){
    if(alt.some(({x,z,off})=>off>22&&building(x,z,w,d,52+(i%4)*7,'obstacle',(i+2)%5)))break;
   }
  }
 }
 // The two perimeter boulevards and the front/back junction streets.
 const leftX=bounds[0]+38,rightX=bounds[1]-38;
 for(const x of [leftX,rightX])road(x,(end+7)*.5,13,end+84,'z');
 const roadW=rightX-leftX+13,crossX=(leftX+rightX)*.5;
 road(crossX,-23,roadW,12,'x');
 road(crossX,end+34,roadW,12,'x');
 // Cross streets terminate at the planted corridor rather than paving it.
 for(const t of par===3?[.54]:[.30,.64,.85]){
  const z=ted+run*t,d=10.6;
  for(const s of [-1,1]){
   const edgeSamples=[z-d/2,z,z+d/2].map(zz=>fairway(zz)+s*(width(zz)+11.3));
   const inner=s<0?Math.min(...edgeSamples):Math.max(...edgeSamples),edge=s<0?leftX:rightX;
   if((inner-edge)*s>=0)continue;
   road((inner+edge)*.5,z,Math.abs(inner-edge),d,'x');
  }
 }
 // Closest storefronts frame the tee and approach. The frontage set back
 // from the rough stays fully seated even when the greenway changes grade.
 const stationsZ=par===3?[15,49,85,end-13,end+18]:
  [17,45,79,ted+run*.34,ted+run*.45,ted+run*.56,ted+run*.69,ted+run*.79,end-24,end+14];
 for(const [j,z] of stationsZ.entries())for(const s of [-1,1]){
  const depth=21+((n*9+j*5+(s>0?4:0))%10),bw=22+((n*13+j*3)%9);
  const zs=[z-depth*.5-2,z-depth*.25,z,z+depth*.25,z+depth*.5+2];
  const edge=s<0?Math.min(...zs.map(zz=>fairway(zz)-(width(zz)+12.0))):
                Math.max(...zs.map(zz=>fairway(zz)+width(zz)+12.0));
  const x=edge+s*(bw*.5+4),hero=i===0&&j<3;
  const h=hero?(45+(j%3)*11+(s>0?9:0)):17+(n*11+j*7+(s>0?20:0))%40;
  for(const [xx,zz] of [[x,z],[x+s*4,z+3],[x+s*10,z-3]]){
   if(building(xx,zz,bw,depth,h,'frontage',(j+(s>0?1:0)+i)%5))break;
  }
 }
 // Distant staggered towers form the continuous skyline over nearby
 // storefront roofs. They are behind, not across, the working streets.
 for(const s of [-1,1]){
  const x=(s<0?leftX:rightX)+s*22;
  const steps=par===3?4:7;
  for(let j=0;j<steps;j++){
   const z=12+j*(end-11)/(steps-1);
   const shift=((n*19+j*11+(s<0?3:7))%11)-5;
   building(x+shift,z,19+(j+n)%8,24+(j*3+n)%9,37+((n*17+j*23+(s<0?8:0))%61),'skyline',(n+j*2+(s>0?1:0))%5);
  }
  // Fill the view ahead of the finishing green across the far street.
  const x2=pin[0]+s*(14+i%3*4);
  building(x2,end+51,19+i%3*2,15,32+(n*13+s*4)%30,'skyline',(n+(s>0?3:0))%5);
 }
 // Set the lamps close enough to illuminate grass, but outside every
 // grass/sand/tee/green footprint. Cars use marked streets, not fairways.
 for(const s of [-1,1]){
  for(let j=0,z=3+(s>0?9:0);z<end+9;z+=26,j++){
   const x=fairway(z)+s*(width(z)+10.4),yaw=s>0?-Math.PI/2:Math.PI/2;
   if(!prop('lamp',x,z,yaw,(i+j)%3))prop('lamp',x+s*2.7,z+1.2,yaw,(i+j)%3);
   if(j%3===0)prop(j%2?'bench':'planter',x+s*1.7,z+7,yaw,(i+j)%4);
  }
 }
 for(const [j,r] of cityRoads.entries()){
  const linear=r.axis==='x'?r.w:r.d;
  if(linear<21)continue;
  const start=Math.min(2+Math.floor(linear/82),5);
  for(let q=0;q<start;q++){
   const t=((q+.57)/start-.5)*(linear-11),s=(j+q)%2?1:-1;
   const offset=(r.axis==='x'?r.d:r.w)*.26*s;
   const x=r.x+(r.axis==='x'?t:offset),z=r.z+(r.axis==='x'?offset:t);
   const yaw=r.axis==='x'?s*Math.PI*.5:(s===1?Math.PI:0);
   prop((q+j+i)%5===0?'van':'car',x,z,yaw,(q+2*j+i)%5);
  }
 }
 const perimeter=(e,deform=false)=>P(...Array.from({length:44},(_,j)=>{
  const a=j*Math.PI/22,k=deform?1+.088*Math.sin(3*a+i)+.052*Math.cos(5*a):1;
  return P(e[0]+e[2]*k*Math.cos(a),e[1]+e[3]*k*Math.sin(a));
 }));
 function band(extra,z0,z1,rounded=false){
  if(rounded){
   // Find the two rounded limits of the same distance-field used in
   // mappedAt; the atlas must never paint rough over pavement.
   const cap=(centre,s)=>{
    let a=0,b=40;
    for(let i=0;i<24;i++){const m=(a+b)*.5;if(m<width(centre+s*m)+extra)a=m;else b=m;}
    return centre+s*(a+b)*.5;
   };
   z0=cap(ted,-1);z1=cap(end,1);
  }
  const segments=Math.max(119,Math.ceil((z1-z0)/1.8));
  const track=Array.from({length:segments+1},(_,j)=>mix(z0,z1,j/segments));
  const radius=z=>rounded?Math.sqrt(Math.max(0,(width(z)+extra)**2-Math.max(0,ted-z,z-end)**2)):width(z)+extra;
  return [-1,1].flatMap((side,k)=>(k?[...track].reverse():track).map(z=>P(fairway(z)+side*radius(z),z)));
 }
 const polygons=[poly('scrub',key+3,band(8.1,0,0,true)),poly('rough',key+4,band(4.9,0,0,true)),
  poly('fairway',key+2,band(0,ted+12,end-8)),poly('tee',key,perimeter(pad)),poly('green',key+1,perimeter(green)),
  ...bunkers.map((e,j)=>poly('sand',key+10+j,perimeter(e,true)))];
 const scenery=Object.freeze({points:P(),polygons:P(...polygons),lines:P()});
 const landmarks=P(...cityBlocks.filter(b=>b.role==='obstacle').map((b,j)=>P(j?'Corner block':'City block',b.x,b.z)));
 return Object.freeze({number:n,name,par,length,bearing:(38+i*22)%360,tee,pin,route,bounds,mapBounds:bounds,hasBurn:false,
  fairway,height,surveyHeight:height,sceneryHeight:height,surface,mappedAt,worldAt:(x,z)=>[x+n*1000,z],
  theme:'lantern-city',district,teeElevation:0,seaLevel:null,surveyResolution:null,terrainMode:'modeled',
  cityBlocks:P(...cityBlocks),cityRoads:P(...cityRoads),cityProps:P(...cityProps),
  cityFootprint:rectPoints,landmarks,bunkers:P(...bunkers),scenery:()=>scenery,sceneryPoints:()=>scenery.points
 });
}
export function createLanternDistrict(meta){
 return Object.freeze({...meta,id:LANTERN_DISTRICT_ID,terrainMode:'modeled',holes:P(...card.map(buildHole)),
  credits:P('Original city routing · Blender-built architecture and streetscape')});
}
