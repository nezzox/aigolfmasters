export const COPPER_SPIRES_ID='copper-spires';

// Each row is an original routing: name, par, forward distance (m),
// centre-line turns, elevations along play (m), width and named landform.
// Elevation samples are 0/.20/.43/.68/.86/1 of the way from tee to cup.
const card=[
 ['The Overlook',4,358,[-12,14,9],[0,-24,-39,-12,-25,-14],15,'west-wall'],
 ['Dry Crossing',4,370,[8,36,23],[0,10,-16,-35,-16,11],13,'wash'],
 ['The Sundial',3,139,[-4,-13,-10],[0,-3,-18,-34,-22,-25],12,'island'],
 ['Chimney Run',5,495,[-12,-36,-5],[0,-37,-16,9,-14,8],14,'spires'],
 ['Red Switchback',4,383,[18,-19,-29],[0,13,31,9,-16,-8],14,'east-wall'],
 ['Split Rock',3,155,[10,18,14],[0,-8,-22,-17,9,16],12,'island'],
 ['Saguaro March',5,470,[5,23,37],[0,-27,-51,-20,1,-17],16,'west-wall'],
 ['The Counterbank',4,326,[-16,-24,14],[0,2,24,7,-21,-29],12,'wash'],
 ['Copper Gate',4,392,[-5,25,11],[0,-21,-43,3,-4,-1],14,'arch'],
 ['Echo Shelf',4,345,[17,37,29],[0,9,-16,-37,-25,19],14,'east-wall'],
 ['The Long Mesa',5,493,[-17,11,45],[0,-34,-52,-21,4,25],17,'mesa'],
 ['Vulture Drop',3,172,[-5,-15,-19],[0,-10,-38,-56,-46,-39],12,'spires'],
 ['Jackrabbit Turn',4,338,[11,-18,-15],[0,18,27,-4,-19,10],13,'west-wall'],
 ['Sunset Steps',4,377,[-17,-36,-31],[0,21,5,-25,-41,-34],14,'east-wall'],
 ['The Window',3,146,[7,22,17],[0,-4,-24,-30,-7,7],12,'arch'],
 ['Canyon Floor',5,510,[20,41,20],[0,-25,-57,-34,-11,-20],17,'wash'],
 ['Claret Rim',4,353,[-7,21,-8],[0,-11,11,28,5,21],12,'mesa'],
 ['Last Light',4,400,[14,-12,-23],[0,-27,-48,-16,4,23],15,'spires']
];
const tGrid=[0,.20,.43,.68,.86,1],xGrid=[0,.30,.68,1];
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
const mix=(a,b,t)=>a+(b-a)*t;
const P=(...p)=>Object.freeze(p);
const blendCurve=(grid,values,t)=>{
 for(let i=1;i<grid.length;i++)if(t<=grid[i])return mix(values[i-1],values[i],smooth((t-grid[i-1])/(grid[i]-grid[i-1])));
 return values.at(-1);
};
const poly=(kind,id,outline)=>Object.freeze({kind,id,outline:Object.freeze(outline),holes:Object.freeze([])});
const sampleRng=initial=>{let s=initial|0;return ()=>((s=Math.imul(s,1664525)+1013904223|0)>>>0)/4294967296;};
function buildHole([name,par,run,[a,b,c],grades,w,feature],i){
 const n=i+1,key=4550000+n*1000,side=i%2?-1:1,tee=P(0,4),pin=P(c,run+4);
 const fraction=z=>(z-4)/run;
 const fairway=z=>blendCurve(xGrid,[0,a,b,c],fraction(z));
 const targetZ=run+4;
 const width=z=>w+1.25*Math.sin(z*.033+i)-2.5*Math.exp(-((fraction(z)-.62)**2)/.013);
 const route=P(...[0,.21,.33,.51,.68,.83,1].map(t=>P(fairway(4+run*t),4+run*t)));
 const length=Math.round(route.slice(1).reduce((d,[x,z],k)=>d+Math.hypot(x-route[k][0],z-route[k][1]),0));
 const halfW=Math.max(101,Math.max(Math.abs(a),Math.abs(b),Math.abs(c))+w+75);
 const bounds=P(-halfW,halfW,-27,targetZ+65);
 const green=[c,targetZ,9.3+i%3,11.0+i%4],pad=[0,4,4.6,8.2];
 const bunkers=[
  [c+side*(green[2]+3.6),targetZ-5,5.1+i%3,7.3+i%3],
  [c-side*(green[2]+1.6),targetZ-15,4.8+i%2,7+i%4]
 ];
 if(par>3)for(const [j,t] of (par===5?[.30,.52,.76]:[.34,.66]).entries()){
  const z=4+t*run;
  bunkers.push([fairway(z)+side*(j%2?-1:1)*(width(z)+3.6),z,4.1+(i+j)%3,8.5+(j+i)%4]);
 }
 const ellipse=(e,x,z)=>{
  const u=(x-e[0])/e[2],v=(z-e[1])/e[3];
  return u*u+v*v;
 };
 function rim(e,x,z){
  const u=(x-e[0])/e[2],v=(z-e[1])/e[3],r=u*u+v*v;
  if(r>1.45)return r;
  const ang=Math.atan2(v,u),edge=1+.09*Math.sin(3*ang+i)+.055*Math.cos(5*ang);
  return r/(edge*edge);
 }
 function perimeter(e,deform){
  return Array.from({length:48},(_,j)=>{
   const a=j*Math.PI/24,k=deform?1+.09*Math.sin(3*a+i)+.055*Math.cos(5*a):1;
   return P(e[0]+e[2]*k*Math.cos(a),e[1]+e[3]*k*Math.sin(a));
  });
 }
 function mappedAt(x,z){
  if(ellipse(pad,x,z)<1)return 'tee';
  if(ellipse(green,x,z)<1)return 'green';
  if(bunkers.some(e=>rim(e,x,z)<1))return 'sand';
  const d=Math.abs(x-fairway(z)),W=width(z),end=Math.max(0,14-z,z-targetZ+1);
  if(z>19&&z<targetZ-7&&d<W)return 'fairway';
  if(Math.hypot(d,end*.82)<W+6.6)return 'rough';
  if(Math.hypot(d,end*.72)<W+14)return 'heavy';
  return 'out';
 }
 function surface(x,z){
  return x<bounds[0]||x>bounds[1]||z<bounds[2]||z>bounds[3]?'out':mappedAt(x,z);
 }
 function base(x,z){
  const t=fraction(z),fx=fairway(z),u=x-fx,abs=Math.abs(u),W=width(z);
  const grade=blendCurve(tGrid,grades,t);
  const wide=Math.sin((z+i*71)*.016),stepped=.88+.16*Math.cos(z*.013+i*.63);
  const escarp=feature==='west-wall'?-1:feature==='east-wall'?1:side;
  const wall=x*escarp>=fx*escarp;
  const f1=smooth((abs-W-(wall?13:15))/17),f2=smooth((abs-W-(wall?33:37))/18);
  const shale=wall?f1*(13+5*wide)+f2*(24+8*wide):f1*(-11+5*wide)+f2*(6+2*wide);
  const ledges=shale*stepped*(.87+.13*Math.cos(u*.105+z*.071));
  // The cut itself rolls gently across the slope. Outside it the wash
  // and high wall have a very different topography, not just red paint.
  const cross=clamp(u/Math.max(W,1),-2,2)*(1.12*side+.6*Math.sin(z*.021+i));
  const rough=smooth((abs-W-1)/13)*(Math.sin(z*.17+u*.121)*.92+Math.cos(u*.219-z*.083)*1.48);
  const rimEnd=smooth((z-targetZ-16)/65)*(11+.8*wide);
  return grade+cross+ledges+rough+rimEnd;
 }
 const hi=base(...pin),lo=base(...tee);
 function height(x,z){
  let y=base(x,z),dx=x-c,dz=z-targetZ;
  // Putting surface is an engineered shelf: visible shoulder outside,
  // readable subtle grade at the flag, not a sixty-metre sloped green.
  const greenMix=1-smooth((Math.sqrt(ellipse(green,x,z))-.88)/.56);
  y=mix(y,hi+dx*(.019+i%3*.004)*side+dz*.013+dx*dz*.00097,greenMix);
  y=mix(y,lo+(z-4)*.009,1-smooth((Math.sqrt(ellipse(pad,x,z))-.65)/.59));
  for(const e of bunkers)y-=1.33*(1-smooth(rim(e,x,z)));
  return y-lo;
 }
 const points=[],r=sampleRng(302731+i*983);
 const place=(kind,x,z,scale=1,width=1)=>{
  const radius=(kind==='desert-mesa'?14:kind==='desert-arch'?7:kind==='desert-spire'?3.5:kind==='desert-slab'?2.0:1.75)*scale*Math.max(1,width);
  if(x-radius<bounds[0]+1||x+radius>bounds[1]-1||z-radius<bounds[2]+1||z+radius>bounds[3]-1||
     ![[0,0],[1,0],[-1,0],[0,1],[0,-1],[.71,.71],[-.71,.71],[.71,-.71],[-.71,-.71]].every(([u,v])=>mappedAt(x+radius*u,z+radius*v)==='out'))return;
  points.push(Object.freeze({id:key+200+points.length,kind,location:P(x,z),tag:Object.freeze({scale,width,yaw:(r()-.5)*Math.PI*2})}));
 };
 const margin=(z,s,extra)=>fairway(z)+s*(width(z)+extra);
 // A signature rock form on every hole and smaller motifs at opposite
 // distances. No scenic object is planted on the playing corridor.
 for(const [j,t] of [.16,.40,.65,.90].entries()){
  const z=4+run*t,s=j%2?-side:side;
  const kind=(feature==='arch'&&j===0)?'desert-arch':(j===0&&feature==='spires')?'desert-spire':j===1||j===3?'desert-mesa':'desert-spire';
  place(kind,margin(z,s,j%2?40:32),z,(j===1?1.09:1.0)+r()*.32);
  if(j===0||j===2)place('desert-spire',margin(z,-s,38),z+12,.70+r()*.44);
 }
 for(let j=0;j<28;j++){
  const z=8+(targetZ+35)*j/27+(r()-.5)*5.5;
  for(const s of [-1,1]){
   const x=margin(z,s,18.3+r()*15.7),v=r();
   place(v<.40?'desert-saguaro':v<.66?'desert-barrel':v<.86?'desert-yucca':'desert-slab',x,z,.64+r()*.65);
  }
 }
 for(const s of [-1,1]){
  place('desert-saguaro',margin(17,s,18.5),17,1.35);
  place('desert-barrel',margin(10,s,20),10,1.05);
  place('desert-yucca',margin(25,s,21),25,1.18);
 }
 const band=(pad,z0,z1)=>{
  const track=Array.from({length:90},(_,j)=>mix(z0,z1,j/89));
  return [-1,1].flatMap((side,i)=>(i?[...track].reverse():track).map(z=>P(margin(z,side,pad),z)));
 };
 const polygons=[poly('scrub',key+3,band(14,12,targetZ+3)),poly('rough',key+4,band(6.6,13,targetZ+2)),
  poly('fairway',key+2,band(0,19,targetZ-7)),poly('tee',key,perimeter(pad,false)),poly('green',key+1,perimeter(green,false)),
  ...bunkers.map((e,j)=>poly('sand',key+10+j,perimeter(e,true)))];
 const scenery=Object.freeze({points:Object.freeze(points),polygons:P(...polygons),lines:P()});
 return Object.freeze({number:n,name,par,length,bearing:(247+i*19)%360,tee,pin,route,bounds,mapBounds:bounds,hasBurn:false,
  fairway,height,surveyHeight:height,sceneryHeight:height,surface,mappedAt,worldAt:(x,z)=>[x+n*1000,z],
  theme:'desert-canyon',landform:feature,teeElevation:0,seaLevel:null,surveyResolution:null,terrainMode:'modeled',
  scenery:()=>scenery,sceneryPoints:()=>scenery.points
 });
}
export function createCopperSpires(meta){
 return Object.freeze({...meta,terrainMode:'modeled',holes:P(...card.map(buildHole)),
  credits:P('Original desert routing · Blender canyon scenery')});
}
