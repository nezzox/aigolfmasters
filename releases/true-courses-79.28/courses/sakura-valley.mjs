/** Original fictional routing. Each row gives the architect's distance,
 * bends (landing zone and approach), final offset and water/landmark plan.
 * Coordinates are metres, shared by the solo and multiplayer simulation. */
export const SAKURA_ID='sakura-valley';
const cards=[
 ['The Blossom Gate',4,346, 14,24,17,'left','torii'],
 ['Lantern Walk',4,382,-27,-13,-5,'none','lantern'],
 ['Mirror Pond',3,154, 0,0,9,'front','bridge'],
 ['The Cedar Turn',5,503, 34,43,23,'right','pavilion'],
 ['Hillside Orchard',4,316,-16,-35,-24,'none','lantern'],
 ['Koi Garden',4,400, 15,33,8,'left','bridge'],
 ['The Tea House',3,173, 0,0,-13,'right','pavilion'],
 ['Twin Ridges',5,517,-32,-6,38,'none','torii'],
 ['Petal Terrace',4,365, 25,37,42,'right','pavilion'],
 ['Red Bridge',4,361,-25,-31,5,'front','bridge'],
 ['This Side of Spring',4,331, 10,-23,-24,'none','lantern'],
 ['The Reflection',3,129, 0,0,-5,'left','torii'],
 ['Moon Gate Bend',5,527, 26,48,31,'right','torii'],
 ['Willow Bank',4,396,-34,-47,-26,'left','bridge'],
 ['Bamboo Hollow',4,343, 22,14,-17,'none','lantern'],
 ['Garden Island',3,165, 0,0,8,'island','bridge'],
 ['The Long Ascent',5,542,-40,-62,-42,'none','torii'],
 ['Sakura Promenade',4,387, 8,35,19,'right','pavilion'],
];
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const smooth=v=>(v=clamp(v),v*v*(3-2*v));
const mix=(a,b,t)=>a+(b-a)*t;
const inside=([cx,cz,rx,rz],x,z)=>((x-cx)/rx)**2+((z-cz)/rz)**2;
const ring=(e,n=40,edge=()=>1)=>Object.freeze(Array.from({length:n},(_,i)=>{
 const a=i*Math.PI*2/n,r=edge(a);return Object.freeze([e[0]+r*e[2]*Math.cos(a),e[1]+r*e[3]*Math.sin(a)]);
}));
const point=(kind,id,x,z,tag='')=>Object.freeze({kind,id,tag,location:Object.freeze([x,z])});
const face=(kind,id,outline,holes=[])=>Object.freeze({kind,id,outline,holes:Object.freeze(holes)});
function makeHole([name,par,length,bend,approach,end,waterKind,landmark],i){
 const number=i+1,tee=Object.freeze([0,5]),pin=Object.freeze([end,5+length]),p=pin[1];
 const par3=par===3,wide=par===5?22:17+(number%4)*1.5;
 const path=[tee,[bend,5+length*.44],[approach,5+length*.73],pin];
 const centers=par3?[tee,pin]:path;
 const route=Object.freeze(centers.map(Object.freeze));
 const midpointLerp=(z)=>{for(let k=1;k<route.length;k++){const a=route[k-1],b=route[k];if(z<=b[1])return mix(a[0],b[0],clamp((z-a[1])/(b[1]-a[1])));}return end;};
 const fairway=z=>midpointLerp(z)+Math.sin(clamp((z-5)/length)*Math.PI*2)*(par3?0:4.5);
 const width=z=>wide+(par3?-6:0)+Math.sin(z*.037+i)*3.2;
 const green=[end,p,13+(number%3),15+(number%4)],teePad=[0,5,4.7,7.8],side=number%2?1:-1;
 const landing=5+length*.53;
 const bunkers=[[end+side*22,p-12,9,13],[end-side*20,p-22,7,10]];
 if(!par3)bunkers.push([fairway(landing)+side*(wide+2),landing,10,15],[fairway(landing)-side*(wide+8),landing+25,7,9]);
 let lake=null,island=null;
 if(waterKind==='left'||waterKind==='right'){
  const z=par3?p-20:5+length*(number%2?.56:.70),dir=waterKind==='left'?-1:1;
  lake=[fairway(z)+dir*(par3?30:47),z,par3?17:24,par3?23:43];
 }else if(waterKind==='front')lake=[fairway(p*.62),p*.62,par3?29:53,par3?13:14];
 else if(waterKind==='island'){
  lake=[end,p-12,47,45];island=[end,p,22,22];
 }
 const edge=a=>1+.083*Math.sin(3*a+i*.79)+.047*Math.cos(5*a-i*.51);
 const lakeRadius=(x,z)=>{
  const u=(x-lake[0])/lake[2],v=(z-lake[1])/lake[3];
  return Math.hypot(u,v)/edge(Math.atan2(v,u));
 };
 const water=(x,z)=>lake&&lakeRadius(x,z)<1&&(!island||inside(island,x,z)>=1);
 const boxes=[Math.min(0,bend,approach,end)-96,Math.max(0,bend,approach,end)+96,-37,p+57];
 const bounds=Object.freeze(boxes),mapBounds=bounds;
 function mappedAt(x,z){
  if(inside(teePad,x,z)<1)return 'tee';
  if(water(x,z))return 'water';
  if(inside(green,x,z)<1)return 'green';
  if(bunkers.some(e=>inside(e,x,z)<1))return 'sand';
  const d=Math.abs(x-fairway(z)),w=width(z);
  if(z>22&&z<p-10&&d<w)return 'fairway';
  return d>w+28?'wood':d>w+8?'heavy':'rough';
 }
 function surface(x,z){
  if(x<bounds[0]||x>bounds[1]||z<bounds[2]||z>bounds[3])return 'out';
  const k=mappedAt(x,z);return k==='wood'?'heavy':k;
 }
 const bump=(x,z,c,a,w)=>(a*Math.exp(-inside(c,x,z)*w));
 const grade=[2,-2,-3,8,12,-4,4,9,-3,-5,2,-7,7,-4,-1,-5,18,1][i];
 const hillA=[side*63,p*.48,34+(i%4)*7,72],hillB=[-side*70,p*.78,39,65];
 const base=(x,z)=>grade*clamp((z-5)/length,-.20,1.15)+
  .86*Math.sin(z*.035+i)*Math.cos(x*.054)+.51*Math.sin(x*.09+z*.023+i*.31)+
  bump(x,z,hillA,9+i%5,1.05)+bump(x,z,hillB,7+i%4,.89);
 const waterY=lake?base(...lake)-1.5:0,pinY=number===16?waterY+1.35:base(...pin);
 function height(x,z){
  let y=base(x,z);
  if(lake){
   const f=lakeRadius(x,z),bank=smooth((1.26-f)/.48);
   const inner=island?smooth((Math.sqrt(inside(island,x,z))-.78)/.38):1;
   y=mix(y,waterY-.68+smooth((f-.72)/.34)*1.2,bank*inner);
  }
  if(island)y=mix(y,pinY-.07,1-smooth((Math.sqrt(inside(island,x,z))-.82)/.28));
  const greenAmount=1-smooth((Math.sqrt(inside(green,x,z))-.87)/.48);
  const tilt=(.012+i%3*.004)*(x-end)+.013*(z-p)+.035*Math.sin((x-end)*.39)*Math.sin((z-p)*.33);
  y=mix(y,pinY+tilt,greenAmount);
  const teeAmount=1-smooth((Math.sqrt(inside(teePad,x,z))-.8)/.5);
  y=mix(y,base(...tee)+.009*(z-5),teeAmount);
  for(const e of bunkers)y-=.64*(1-smooth(inside(e,x,z)));
  return y;
 }
 const ids=100000*number;
 const points=[];
 const add=(kind,x,z,tag)=>points.push(point(kind,ids+points.length,x,z,tag));
 const landmarkX=number===1?-22:side*(landmark==='pavilion'?36:25);
 if(landmark==='bridge'&&lake){
  const [x,z,r]=lake;
  // Off the intended shot line. This bridge is a scenery landmark, not a shortcut.
  if(waterKind==='front')add('bridge',x+side*r*.93,z,{yaw:0,length:waterKind==='front'&&par3?10:14});
  else add('bridge',x+side*r*.92,z-3,{yaw:0,length:16});
 }else{
  add(landmark,landmarkX,number===18?p-10:number===1?32:24,side>0?'right':'left');
 }
 if(number===1||number===18)add('pavilion',-side*40,number===1?73:p+21,'');
 for(const d of [14,31,50])add('lantern',landmarkX*.78+d*.05,d+5,'');
 for(let n=0;n<65;n++){
  const z=2+(n%29)/28*(p+21)+4*Math.sin(n*2.7+i);
  const s=n%2?1:-1,near=n<50,x=fairway(z)+s*(width(z)+(near?5:34)+8*(.5+.5*Math.cos(n*4.3+i))+(n>=55?15:0));
  if(!['rough','heavy','wood'].includes(mappedAt(x,z)))continue;
  if(points.some(q=>Math.hypot(x-q.location[0],z-q.location[1])<4.2))continue;
  add('tree',x,z,n>=50&&n%3===0?'pine':'sakura');
 }
 const greenOutline=ring(green),fairwayRing=[];
 for(const sign of [-1,1]){
  const steps=Array.from({length:42},(_,n)=>22+n*(p-32)/41);
  if(sign>0)steps.reverse();
  for(const z of steps)fairwayRing.push(Object.freeze([fairway(z)+sign*width(z),z]));
 }
 const polygons=[
  face('tee',ids+100,ring(teePad)),face('green',ids+101,greenOutline),
  face('fairway',ids+102,Object.freeze(fairwayRing)),
  ...bunkers.map((e,j)=>face('sand',ids+103+j,ring(e))),
 ];
 if(lake)polygons.push(face('water',ids+120,ring(lake,72,edge),island?[ring(island)]:[]));
 const treePoints=Object.freeze(points);
 const sceneryData=Object.freeze({points:treePoints,polygons:Object.freeze(polygons),lines:Object.freeze([])});
 // Unique deterministic world offset keeps non-gameplay scatter distinct.
 const worldAt=(x,z)=>[x+number*900,z+number*617];
 const sceneryHeight=(x,z)=>{
  const beyond=Math.max(0,Math.abs(x-fairway(z))-56,z-(p+20),-z-24);
  const roll=8+6*Math.sin(x*.021+z*.016+i)+4.8*Math.sin(x*.031-z*.008+i*.35);
  return height(x,z)+smooth(beyond/67)*roll;
 };
 return Object.freeze({number,name,par,length,bearing:(32+i*29+(i%3)*13)%360,
  tee,pin,bounds,mapBounds,route,fairway,hasBurn:false,theme:'sakura-garden',
  teeElevation:0,seaLevel:null,surveyResolution:null,terrainMode:'modeled',
  height,surface,mappedAt,worldAt,surveyHeight:height,sceneryHeight,
  scenery:()=>sceneryData,sceneryPoints:()=>treePoints,
 });
}
export function createSakuraCourse(meta){
 return Object.freeze({...meta,terrainMode:'modeled',holes:Object.freeze(cards.map(makeHole)),
  credits:Object.freeze(['Original fictional course · Hand-designed terrain'])});
}
