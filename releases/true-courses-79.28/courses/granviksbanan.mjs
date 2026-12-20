/** Granvik is a fictional Swedish woodland club. Local metres, common to
 * graphics and both simulators. The front six thread forest and pasture,
 * holes 7–12 loop around Granviken, then the back six climb home. */
export const GRANVIK_ID='granvik-golf-club';
/* name, par, length, first bend, second bend, pin x, grade, character, width */
const cards=[
 ['The Red Cottage',4,332,-11,-19,-9,4,'meadow',21],
 ['Birch Lane',4,361,18,25,11,1,'grove',17],
 ['The High Pine',3,147,0,0,-12,8,'ridge',13],
 ['Lingonberry Hill',5,496,-33,-48,-22,14,'ridge',19],
 ['The Stone Wall',4,318,22,18,-15,-3,'meadow',22],
 ['Into the Valley',4,394,-29,-10,24,-10,'hollow',22],
 ['Long Water',3,157,0,0,12,-5,'crossing',12],
 ['Granviken',5,510,9,35,43,-2,'left-shore',23],
 ['Boat House Bend',4,373,23,41,20,2,'left-shore',18],
 ['The Narrow Sound',4,350,-12,-29,-10,-2,'right-shore',18],
 ['The Jetty',3,166,0,0,10,1,'left-shore',13],
 ['Twin Bays',5,522,-37,-20,-28,-1,'bays',21],
 ['Cloudberry Rise',4,345,12,23,30,10,'hollow',20],
 ['The Old Logging Road',4,404,17,-22,-9,5,'grove',18],
 ['Granite Crown',3,137,0,0,-7,4,'ridge',14],
 ['Fox Glade',4,309,-19,-35,-16,-4,'meadow',23],
 ['Back Through the Pines',5,533,30,48,17,13,'ridge',19],
 ['Home to Granvik',4,383,-18,-9,8,-6,'grove',22],
];
const clamp=v=>Math.min(1,Math.max(0,v));
const smooth=v=>(v=clamp(v),v*v*(3-2*v));
const mix=(a,b,t)=>a+(b-a)*t;
const inside=([cx,cz,rx,rz],x,z)=>((x-cx)/rx)**2+((z-cz)/rz)**2;
const ring=([cx,cz,rx,rz],n=44,edge=()=>1)=>Object.freeze(Array.from({length:n},(_,i)=>{
 const a=i*Math.PI*2/n,r=edge(a);
 return Object.freeze([cx+rx*r*Math.cos(a),cz+rz*r*Math.sin(a)]);
}));
const polygon=(kind,id,outline,holes=[])=>Object.freeze({kind,id,outline,holes:Object.freeze(holes)});
const makeRng=n=>()=>((n=(Math.imul(n,1664525)+1013904223)|0)>>>0)/4294967296;

function makeHole([name,par,length,turn,entry,end,grade,character,baseWidth],i){
 const number=i+1,tee=Object.freeze([0,5]),p=5+length,pin=Object.freeze([end,p]);
 const bends=par===3?[tee,pin]:[tee,[turn,5+length*.43],[entry,5+length*.74],pin];
 const route=Object.freeze(bends.map(Object.freeze));
 const xAt=z=>{
  if(z<=5)return 0;
  if(z>=p)return end;
  const slot=bends.findIndex(([,s])=>s>=z),[x0,z0]=bends[slot-1],[x1,z1]=bends[slot];
  const t=(z-z0)/(z1-z0),m0=(x1-bends[Math.max(0,slot-2)][0])/(z1-bends[Math.max(0,slot-2)][1]),
   m1=(bends[Math.min(bends.length-1,slot+1)][0]-x0)/(bends[Math.min(bends.length-1,slot+1)][1]-z0);
  // Cubic centerline with continuous tangent through the landing zones.
  return mix(x0,x1,smooth(t))+(z1-z0)*(m0*t*(1-t)**2-m1*t*t*(1-t));
 };
 const width=z=>baseWidth+Math.sin(z*.035+i)*2.1+3.1*Math.exp(-(((z-length*.58)/39)**2));
 const green=[end,p,13+i%4,14+(i+1)%5],pad=[0,5,4.4,8.2];
 const bank=character==='left-shore'||character==='right-shore';
 const side=i%2?-1:1, shoreSide=character==='right-shore'?1:-1;
 const sand=[[end+side*22,p-7,8,11],[end-side*20,p-21,6,9]];
 if(par>3){
  const z=5+length*.47;
  sand.push([xAt(z)-side*(baseWidth+1),z,8+i%4,11+i%6]);
  if(par===5)sand.push([xAt(z+98)+side*(baseWidth+3),z+98,8,13]);
 }
 const pools=[];
 if(bank){
  const z=par===3?p*.63:5+length*(number===9?.57:.62);
  pools.push([xAt(z)+shoreSide*(par===3?40:61),z,par===3?25:44,par===3?47:69+i%8*8]);
 }
 if(character==='crossing')pools.push([5,p*.61,48,23]);
 if(character==='bays'){
  pools.push([xAt(length*.42)+61,length*.42,36,73]);
  pools.push([xAt(length*.79)-49,length*.79,33,44]);
 }
 const waters=pools.map((shape,k)=>{
  const edge=a=>1+.11*Math.sin(3*a+i*.62+k)+.046*Math.cos(5*a-i*.48)+.018*Math.cos(7*a);
  const radius=(x,z)=>{
   const u=(x-shape[0])/shape[2],v=(z-shape[1])/shape[3];
   const r2=u*u+v*v;
   // Most terrain samples are far from an individual bay.
   return r2>1.8?Math.sqrt(r2):Math.sqrt(r2)/edge(Math.atan2(v,u));
  };
  return {shape,radius,ring:ring(shape,88,edge)};
 });
 const margin=bank||character==='bays'?115:100;
 const bounds=Object.freeze([Math.min(0,turn,entry,end)-margin,Math.max(0,turn,entry,end)+margin,-43,p+66]);
 const boulderBanks=character==='ridge'?[
  [xAt(length*.43)+side*(baseWidth+21),length*.43,15,28],
  [xAt(length*.78)-side*(baseWidth+34),length*.78,13,22],
 ]:[];
 const woodsAt=(x,z,d,w)=>d>w+14+3.2*Math.sin(z*.073+x*.083+i)-(character==='grove'?5:0);
 function mappedAt(x,z){
  if(inside(pad,x,z)<1)return 'tee';
  if(waters.some(w=>w.radius(x,z)<1))return 'water';
  if(inside(green,x,z)<1)return 'green';
  if(sand.some(e=>inside(e,x,z)<1))return 'sand';
  if(boulderBanks.some(e=>inside(e,x,z)<1))return 'rock';
  const d=Math.abs(x-xAt(z)),w=width(z);
  if(z>22&&z<p-10&&d<w)return 'fairway';
  return woodsAt(x,z,d,w)?'wood':d>w+5.5?'heavy':'rough';
 }
 function surface(x,z){
  if(x<bounds[0]||x>bounds[1]||z<bounds[2]||z>bounds[3])return 'out';
  const k=mappedAt(x,z);return k==='wood'?'heavy':k==='rock'?'gravel':k;
 }
 const bump=(x,z,c,a,w=1)=>a*Math.exp(-inside(c,x,z)*w);
 const ridgeA=[side*53,length*.42,29,81],ridgeB=[-side*70,length*.77,43,92];
 const base=(x,z)=>grade*clamp((z-5)/length)+
  .61*Math.sin(z*.037+i)*Math.cos(x*.043)+.49*Math.sin(x*.058-z*.023+i*.31)+
  bump(x,z,ridgeA,character==='ridge'?13:5.7)+bump(x,z,ridgeB,character==='hollow'?11:8)+
  (character==='crossing'?3.4*Math.exp(-(((z-13)/39)**2)):0);
 const pinY=base(...pin),teeY=base(...tee);
 for(const w of waters)w.level=Math.min(base(...w.shape)-1.4,pinY-1.6);
 function shapedHeight(x,z){
  let y=base(x,z);
  for(const w of waters){
   const f=w.radius(x,z);
   if(f<1.24)y=mix(y,w.level-.92+1.49*smooth((f-.72)/.28),1-smooth((f-1.012)/.228));
  }
  for(const e of boulderBanks)y+=bump(x,z,e,1.43,2.1);
  const skirt=1-smooth((Math.sqrt(inside(green,x,z))-.84)/.46);
  const dx=x-end,dz=z-p;
  const putting=pinY+.014*dx+(i%3-1)*.012*dz+.0010*dx*dz+.096*Math.sin(dx*.16)*Math.cos(dz*.13);
  y=mix(y,putting,skirt);
  y=mix(y,teeY+.009*(z-5),1-smooth((Math.sqrt(inside(pad,x,z))-.8)/.57));
  for(const e of sand)y-=.63*(1-smooth(inside(e,x,z)));
  return y-teeY;
 }
 const height=(x,z)=>shapedHeight(x,z);
 const sceneryHeight=(x,z)=>{
  const d=Math.max(0,Math.abs(x-xAt(z))-53,z-(p+18),-z-30);
  const backdrop=(9+5.6*Math.sin(x*.019+z*.023+i)+3.6*Math.sin(x*.047-z*.009+i*.39))*smooth(d/63);
  const dryRise=waters.reduce((f,w)=>f*smooth((w.radius(x,z)-1.10)/.32),1);
  return height(x,z)+backdrop*dryRise;
 };
 const ids=2500000+number*1000,points=[];
 const add=(kind,x,z,tag={})=>points.push(Object.freeze({kind,id:ids+points.length,tag:Object.freeze(tag),location:Object.freeze([x,z])}));
 const cottageZ=number===18?p+24:number===1?17:number%2?34:p+21;
 const cottageSide=number===1?-1:side;
 add('swedish-cottage',xAt(cottageZ)+cottageSide*(width(cottageZ)+12),cottageZ,{yaw:.13*side});
 if(number===1)add('swedish-cottage',30,-14,{yaw:-.34,scale:.82});
 if(number===18)add('swedish-cottage',end+33,p-8,{yaw:.36,scale:.83});
 for(const w of waters){
  const [x,z,rx,rz]=w.shape;
  // At the approach-side bank, face the piers toward the water along +Z.
  const approachX=xAt(z)<x?-1:1,lx=x+approachX*rx*.43;
  const bankZ=z-rz*Math.sqrt(1-.43**2),lz=bankZ-11;
  add('swedish-boathouse',lx-approachX*6,lz,{yaw:.22*approachX,scale:.73});
  add('swedish-pier',lx,bankZ+1.5,{yaw:0,length:13,width:2.1});
 }
 for(const [x,z,rx,rz] of boulderBanks)add('swedish-outcrop',x,z,{yaw:.2+side*.17,length:rz*.58,width:rx*.74,height:2.0});
 const rand=makeRng(24612+number*4973),safe=(x,z)=>['rough','heavy','wood','rock'].includes(mappedAt(x,z));
 function tree(x,z,tag,minGap){
  if(!safe(x,z)||points.some(p=>Math.hypot(x-p.location[0],z-p.location[1])<(p.kind==='tree'?minGap:6)))return;
  add('tree',x,z,tag);
 }
 // Blotches of birch beside water and meadow; denser, taller pines above them.
 for(const s of [-1,1])for(let n=0;n<28;n++){
  const z=12+n*(p-3)/26+(rand()-.5)*8, x=xAt(z)+s*(width(z)+(character==='meadow'?7:4)+8*rand());
  const birch=(character==='meadow'||bank||number===2) ? .55 : .18;
  tree(x,z,rand()<birch?'birch':'pine',3.65);
 }
 for(let row=0;row<3;row++)for(const s of [-1,1])for(let n=0;n<19;n++){
  const z=-9+n*(p+25)/18+(rand()-.5)*17;
  tree(xAt(z)+s*(width(z)+21+row*14+12*rand()),z,rand()<.13?'birch':'pine',4.45);
 }
 const sides=[-1,1].flatMap(sign=>{
  const zs=Array.from({length:64},(_,i)=>22+i*(p-32)/63);
  if(sign===1)zs.reverse();
  return zs.map(z=>Object.freeze([xAt(z)+sign*width(z),z]));
 });
 const patches=[
  polygon('tee',ids+241,ring(pad)),polygon('green',ids+242,ring(green)),
  polygon('fairway',ids+243,Object.freeze(sides)),
  ...sand.map((e,j)=>polygon('sand',ids+244+j,ring(e))),
  ...boulderBanks.map((e,j)=>polygon('rock',ids+250+j,ring(e))),
  ...waters.map((w,j)=>polygon('water',ids+254+j,w.ring)),
 ];
 const sceneryData=Object.freeze({points:Object.freeze(points),polygons:Object.freeze(patches),lines:Object.freeze([])});
 const worldAt=(x,z)=>[x+8200+number*890,z+11000+number*605];
 return Object.freeze({number,name,par,length,bearing:(22+i*23+(i%3)*16)%360,
  tee,pin,bounds,mapBounds:bounds,route,fairway:xAt,hasBurn:false,theme:'swedish-woodland',
  teeElevation:0,seaLevel:null,surveyResolution:null,terrainMode:'modeled',
  height,surface,mappedAt,worldAt,surveyHeight:height,sceneryHeight,
  scenery:()=>sceneryData,sceneryPoints:()=>sceneryData.points,
 });
}
export function createGranvikCourse(meta){
 return Object.freeze({...meta,terrainMode:'modeled',holes:Object.freeze(cards.map(makeHole)),
  credits:Object.freeze(['Original fictional course · Swedish woodland routing'])});
}
