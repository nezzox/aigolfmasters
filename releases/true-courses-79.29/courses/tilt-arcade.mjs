export const TILT_ARCADE_ID='tilt-arcade';
const P=(...x)=>Object.freeze(x),tau=Math.PI*2;
const mix=(a,b,t)=>a+(b-a)*t;
const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
const peak=(t,c,w)=>Math.exp(-(((t-c)/w)**2));
// Name, par, board run, half-board width, starting X, cup X, lane
// pivots, longitudinal grades, and a distinct manually laid obstacle pattern.
const CARD=[
 ['First Credit',3,63,26,0,-13,[10,13,-8],[0,-3,-5,-3,1],'gate'],
 ['Corner Pocket',3,74,25,-10,14,[-9,11,16],[0,2,-2,-6,0],'bank'],
 ['Double Trouble',4,154,30,7,-13,[15,-11,-16],[0,-6,5,0,-2],'fork'],
 ['Live Wire',3,46,22,10,-10,[10,-3,-9],[0,-4,-1,2,-2],'flips'],
 ['Tilt Warning',3,87,27,-11,11,[-14,6,14],[0,5,-4,-8,-4],'slalom'],
 ['The Long Return',4,168,31,-13,15,[-11,-17,13],[0,-5,-10,-3,3],'gutter'],
 ['Upper Deck',3,62,24,0,9,[-10,-9,6],[0,1,7,10,9],'bank'],
 ['Split Second',3,72,29,12,-16,[14,7,-13],[0,5,2,-2,1],'fork'],
 ['Three Credits',4,159,30,10,-12,[-12,9,-14],[0,-3,4,-6,0],'slalom'],
 ['Dead Flip',3,38,21,-8,8,[-11,1,7],[0,-3,0,-3,-1],'flips'],
 ['Undertow',3,76,25,11,-14,[13,-5,-17],[0,-9,-11,-4,-8],'gutter'],
 ['Backglass Bend',4,149,31,-15,14,[-9,-16,11],[0,6,0,-2,5],'gate'],
 ['Redline',3,80,26,-9,15,[-11,1,17],[0,-2,-7,-5,2],'slalom'],
 ['Ricochet Relay',3,56,25,12,-8,[12,4,-14],[0,1,-1,2,-1],'ricochet'],
 ['Overtime',4,177,30,8,-17,[13,-9,-13],[0,-4,-8,3,7],'bank'],
 ['Two-Way Ticket',3,53,24,-10,10,[-10,7,12],[0,4,0,-4,1],'fork'],
 ['Last Ball',3,68,25,0,-11,[11,13,-7],[0,-4,-7,-1,2],'gutter'],
 ['High Score',4,183,33,-12,13,[-16,11,17],[0,9,0,-11,-5],'final'],
];
const SIZES={
 bumper:[4.4,4.4,2.1],rail:[14,.97,1.14],target:[6.5,2.7,4.3],
 score:[8,3,14.4],flipper:[10.5,2.55,1.65],cabinet:[17,5.1,17.4],
};
const TRIAD=['Neon Launch','Voltage Run','Bonus Deck','After Hours','The Split Bank','Jackpot'];
const ellipse=(e,x,z)=>((x-e.x)/e.rx)**2+((z-e.z)/e.rz)**2;
const shape=(x,z,rx,rz)=>Object.freeze({x,z,rx,rz});
const polygon=(id,kind,outline)=>Object.freeze({id,kind,outline,holes:P()});
const circle=e=>P(...Array.from({length:48},(_,j)=>{
 const a=tau*j/48;return P(e.x+e.rx*Math.cos(a),e.z+e.rz*Math.sin(a));
}));
const lerp5=(row,t)=>{
 const q=Math.max(0,Math.min(4,t*4)),j=Math.min(3,Math.floor(q));
 return mix(row[j],row[j+1],ease(q-j));
};
function addBin(map,lo,hi,p){
 for(let j=Math.floor(lo/8);j<=Math.floor(hi/8);j++){
  if(!map.has(j))map.set(j,[]);
  map.get(j).push(p);
 }
}
function build(card,i){
 const [name,par,run,W,x0,x1,bends,grades,layout]=card;
 const n=i+1,key=9600000+n*1200,sector=Math.floor(i/3),side=i%2?-1:1;
 const start=10,end=start+run,front=-1,back=end+16;
 const tee=P(x0,start),pin=P(x1,end),bounds=P(-W-20,W+20,front-14,back+20);
 const center=[x0,...bends,x1],zAt=t=>start+t*run,frac=z=>(z-start)/run;
 const fairway=z=>lerp5(center,frac(z));
 const route=P(...Array.from({length:33},(_,j)=>{const z=zAt(j/32);return P(fairway(z),z);}));
 const length=Math.round(route.slice(1).reduce((a,p,j)=>a+Math.hypot(p[0]-route[j][0],p[1]-route[j][1]),0));
 const T=shape(x0,start,3.8,5.0),G=shape(x1,end,6.6+i%3*.6,7.3+i%4*.44);
 const edges=P(P(-W+5,front),P(W-5,front),P(W,front+5),P(W,back-5),P(W-5,back),P(-W+5,back),P(-W,back-5),P(-W,front+5));
 const onDeck=(x,z)=>Math.abs(x)<W&&z>front&&z<back&&Math.abs(x)+Math.max(front+5-z,0,z-(back-5))<W;
 const sand=[],traps=[],props=[],bins=new Map(),arrows=[];
 const openingX=z=>mix(x0,x1,frac(z));
 const trap=(x,z,rx,rz)=>{if(Math.abs(x)+rx<W-1&&z-rz>start+6&&z+rz<end-10)traps.push(shape(x,z,rx,rz));};
 const bunker=(x,z,rx,rz)=>{if(Math.abs(x)+rx<W-1&&z-rz>start+5&&z+rz<back-1)sand.push(shape(x,z,rx,rz));};
 // Recesses have clearly lit rims; a shot which lands in them is out.
 if(['gutter','final','fork'].includes(layout)){
   for(const [a,s] of [[.28,-side],[.65,side]]){
    const z=zAt(a);trap(s*(W-8),z,4.25,i%3+4.4);
   }
 }
 if(['bank','slalom','final'].includes(layout)){
   const z=zAt(.66);bunker(-side*(W-6.5),z,3.85,5.3+i%3);
 }
 bunker(x1+(x1>0?-1:1)*9.5,end-2.0,2.55,4.2);
 const pitAt=(x,z)=>traps.find(p=>ellipse(p,x,z)<1.02);
 const laneWidth=z=>7.9+3.1*peak(frac(z),.34,.14)+1.55*Math.cos(z*.105+i);
 const rawLie=(x,z)=>{
  if(!onDeck(x,z)||pitAt(x,z))return 'out';
  if(ellipse(T,x,z)<1)return 'tee';
  if(ellipse(G,x,z)<1)return 'green';
  if(sand.some(b=>ellipse(b,x,z)<1))return 'sand';
  const d=Math.abs(x-fairway(z));
  return d<laneWidth(z)?'fairway':d<laneWidth(z)+5.2?'rough':'heavy';
 };
 const boardHeight=(x,z)=>{
  const t=frac(z),xi=x/W,gd=Math.sqrt(ellipse(G,x,z)),td=Math.sqrt(ellipse(T,x,z));
  const laneSlope=(layout==='bank'||layout==='gutter'?.14:.080)*side*
      (peak(t,.34,.15)-.85*peak(t,.63,.17)+.64*peak(t,.84,.13));
  let y=lerp5(grades,t)+x*laneSlope*(1-ease((Math.abs(xi)-.70)/.30));
  if(gd<1.78){
   const u=x-x1,v=z-end,d=Math.hypot(u,v);
   const fromCup=ease((d-1.1)/3.45);
   const curve=.24*Math.sin((u+v*.45)*.34)+.18*Math.tanh((v-u*.44-2.3)*.51)+.022*u*side+.015*v;
   y=mix(grades.at(-1)+u*side*.014+v*.012+fromCup*curve,y,ease((gd-1.06)/.72));
  }
  if(td<1.61)y=mix((z-start)*.004,y,ease((td-.92)/.69));
  for(const b of sand)y-=.48*(1-ease(ellipse(b,x,z)));
  for(const p of traps){
    const q=Math.sqrt(ellipse(p,x,z));
    if(q<1.19)y-=2.2*(1-ease((q-.73)/.46));
  }
  if(!onDeck(x,z)){
   const d=Math.max(0,Math.abs(x)-W,z-back,front-z,Math.abs(x)+Math.max(front+5-z,0,z-(back-5))-W);
   y=mix(y,-11,ease((d+.05)/3.6));
  }
  return y;
 };
 function height(x,z){
  const list=bins.get(Math.floor(z/8));
  if(list)for(const p of list){
   const u=Math.abs((x-p.x)*p.cs+(z-p.z)*p.sn)-p.w*.5;
   const v=Math.abs(-(x-p.x)*p.sn+(z-p.z)*p.cs)-p.d*.5;
   const apron=.63;
   if(u<=apron&&v<=apron)return p.y;
   const d=Math.hypot(Math.max(0,u-apron),Math.max(0,v-apron));
   if(d<p.skirt-apron)return mix(p.y,boardHeight(x,z),ease(d/(p.skirt-apron)));
  }
  return boardHeight(x,z);
 }
 function place(kind,x,z,{sx=1,sz=sx,sy=sx,yaw=0,edge=false}={}){
  const s=SIZES[kind],w=s[0]*sx,d=s[1]*sz,h=s[2]*sy,skirt=edge?1.52:1.75;
  const cs=Math.cos(yaw),sn=Math.sin(yaw),wx=Math.abs(cs)*(w*.5+skirt)+Math.abs(sn)*(d*.5+skirt),
   wz=Math.abs(sn)*(w*.5+skirt)+Math.abs(cs)*(d*.5+skirt);
  if(props.some(p=>Math.abs(p.x-x)<p.wx+wx+.15&&Math.abs(p.z-z)<p.wz+wz+.15))return false;
  const nu=Math.ceil((w+2*skirt)/.65),nv=Math.ceil((d+2*skirt)/.65);
  for(let j=0;j<=nv;j++)for(let k=0;k<=nu;k++){
   const u=(w+2*skirt)*(k/nu-.5),v=(d+2*skirt)*(j/nv-.5),a=x+u*cs-v*sn,b=z+u*sn+v*cs;
   if(a<bounds[0]+1||a>bounds[1]-1||b<bounds[2]+1||b>bounds[3]-1||
      ['tee','green','sand'].includes(rawLie(a,b))||pitAt(a,b)||(!edge&&!onDeck(a,b)))return false;
  }
  const p=Object.freeze({id:key+80+props.length,kind,x,z,w,d,height:h,y:boardHeight(x,z),
   yaw,cs,sn,wx,wz,skirt,edge,inPlay:!edge});
  props.push(p);addBin(bins,z-wz,z+wz,p);return true;
 }
 function bumper(x,z,f=1){
  return place('bumper',x,z,{sx:f,sy:1.15*f})||place('bumper',x-side*3.2,z,{sx:f,sy:1.15*f});
 }
 const rail=(x,z,yaw=0,sx=1)=>place('rail',x,z,{sx,sz:1,sy:1,yaw});
 const flip=(x,z,yaw)=>place('flipper',x,z,{yaw});
 const target=(x,z,yaw=0)=>place('target',x,z,{sx:1,sy:1.28,yaw});
 // The obstacle layouts differ in which side gives the safer landing
 // and whether the short inside line asks for a bank or a high carry.
 const at=t=>openingX(zAt(t));
 if(layout==='gate'||layout==='final'){
  const z=start+(i===0?9:10);
  if(i===0)place('target',openingX(z),z,{sx:1.28,sz:1,sy:1.66,yaw:.08});
  else target(openingX(z),z,.09*side);
  bumper(side*13,zAt(.44),1.12);flip(-side*8,zAt(.61),side*.67);
 }else if(layout==='bank'){
  const z=start+15;
  rail(at(.30)-side*1.1,z,side*.54,1.03);
  bumper(side*14,zAt(.61),1.05);flip(-side*9,zAt(.73),side*.55);
 }else if(layout==='fork'){
  const z=start+17;target(openingX(z),z,side*.37);
  bumper(-side*9,zAt(.51),1.08);bumper(side*11,zAt(.68),.85);
 }else if(layout==='flips'){
  const z=start+11;flip(openingX(z),z,side*.35);
  flip(-side*8,zAt(.63),-side*.72);bumper(side*11,zAt(.57),.88);
 }else if(layout==='slalom'){
  for(const [j,t] of [.16,.42,.71].entries()){
   const z=zAt(t),s=j%2?side:-side;bumper(openingX(z)+s*(j===0?0:4.7),z,1.07);
  }
  target(side*15,zAt(.55),-.34*side);
 }else if(layout==='gutter'){
  const z=start+12;rail(openingX(z),z,side*.69,.88);
  bumper(at(.52)+side*4.9,zAt(.52),1.05);
  flip(-side*12,zAt(.76),side*.39);
 }else{
  const z=start+8.8;target(openingX(z),z,.28);
  flip(-side*12,zAt(.45),side*.65);bumper(side*12,zAt(.47),1.17);
 }
 for(const s of [-1,1]){
  const y=Math.PI*.5,x=s*(W-1.4);
  for(let z=front+11;z<back-7;z+=17.7)place('rail',x,z,{sx:1.02,sz:1,sy:1.08,yaw:y,edge:true});
  place('score',s*(W+7.5),front+6,{sx:1.12,sz:1,sy:1.12,yaw:s*.20,edge:true});
 }
 place('cabinet',0,back+6.6,{sx:1.63,sz:1.35,sy:1.15,edge:true});
 for(const t of [.20,.45,.69,.86]){
   const z=zAt(t),x=fairway(z);
   if(rawLie(x,z)==='fairway'&&!props.some(p=>Math.abs(p.x-x)<p.wx&&Math.abs(p.z-z)<p.wz))arrows.push(P(x,z,side));
 }
 const band=(extra,from,to)=>{
  const rows=Array.from({length:41},(_,j)=>mix(from,to,j/40));
  return P(...[-1,1].flatMap((s,j)=>(j?[...rows].reverse():rows)
   .map(z=>P(s===-1?Math.max(-W,fairway(z)-laneWidth(z)-extra):Math.min(W,fairway(z)+laneWidth(z)+extra),z))));
 };
 const scenery=Object.freeze({points:P(),polygons:P(
  polygon(key,'scrub',edges),polygon(key+1,'rough',band(5.2,front+3,back-3)),
  polygon(key+2,'fairway',band(0,front+3,back-3)),
  polygon(key+3,'tee',circle(T)),polygon(key+4,'green',circle(G)),
  ...sand.map((p,j)=>polygon(key+10+j,'sand',circle(p))),
  ...traps.map((p,j)=>polygon(key+30+j,'arcade-drain',circle(p)))
 ),lines:P()});
 return Object.freeze({number:n,name,par,length,bearing:(210+i*27)%360,theme:TILT_ARCADE_ID,district:TRIAD[sector],
  tee,pin,route,bounds,mapBounds:bounds,teeElevation:0,hasBurn:false,seaLevel:null,surveyResolution:null,terrainMode:'modeled',
  fairway,height,surveyHeight:height,sceneryHeight:height,surface:rawLie,mappedAt:rawLie,
  worldAt:(x,z)=>[x+n*1000,z],worldProps:P(...props),worldPools:P(),worldFalls:P(),
  arcadeCupMarks:P(tee,pin),arcadePits:P(...traps),arcadeDeck:edges,arcadeArrows:P(...arrows),
  bunkers:P(...sand.map(p=>P(p.x,p.z,p.rx,p.rz))),scenery:()=>scenery,sceneryPoints:()=>scenery.points});
}
let holes;
export function createTiltArcade(meta={}){
 return Object.freeze({...meta,id:TILT_ARCADE_ID,name:meta.name??'Tilt Arcade',terrainMode:'modeled',
  holes:holes??=P(...CARD.map(build)),credits:P('Original pinball golf layouts and Blender hardware')});
}
