/** Two authored, deterministic competition venues. Units are metres. */
export const HANGAR_ID='skyfoundry-championship';
export const POLAR_ID='north-pole-open';

// Name, par, forward distance, centreline offsets at .33/.66/1, elevation at .28/.63/1, fairway half-width.
const hangar=[
 ['Rollout',4,352,12,24,10,[1,4,0],14],['Compressor',4,391,-12,-29,-23,[-1,3,7],13],
 ['The Rivet',3,162,0,0,9,[-1,1,5],9],['Redline',5,502,-29,26,38,[4,6,9],15],
 ['Forklift Bend',4,357,21,34,11,[5,-2,3],13],['Dock Ninety',4,375,-10,-20,-37,[1,5,8],14],
 ['Black Box',3,189,0,0,-12,[1,-3,-5],8],['Freight Loop',5,486,19,-28,-35,[3,-2,6],14],
 ['The Mezzanine',4,419,18,37,29,[0,3,11],11],['Bridge Crane',4,372,-26,-35,7,[2,-1,8],12],
 ['Weld Seam',3,134,0,0,6,[0,1,-2],9],['Long Haul',5,535,28,40,44,[5,6,12],15],
 ['Shift Change',4,365,-18,17,32,[2,6,4],11],['The Baffle',4,412,-25,-33,-9,[3,-4,-1],13],
 ['Viewfinder',3,174,0,0,17,[-2,2,7],8],['Pressure Drop',4,401,13,39,22,[8,2,-5],12],
 ['No-Go Zone',5,516,-31,-44,7,[-2,2,10],14],['Last Takeoff',4,421,26,-21,-31,[2,8,14],12],
];
const polar=[
 ['First Light',4,342,-7,-13,4,[-3,-7,4],19],['White Drift',4,361,18,28,25,[4,8,-2],18],
 ['The Snowman',3,143,0,0,-5,[-3,1,4],13],['Blue Ice Ridge',5,508,-28,-38,-27,[2,9,17],22],
 ['Polar Night',4,315,14,-7,-13,[-4,-13,-5],17],['Sledge Run',4,378,-10,19,30,[-8,-10,-16],18],
 ['Crystal Crown',3,161,0,0,8,[3,7,10],13],['Snow Lab',5,491,18,35,28,[4,-7,3],22],
 ['Igloo Village',4,363,-10,-25,-23,[-4,3,7],20],['North Star',4,377,11,-18,-20,[4,15,12],18],
 ['Glacier Steps',3,154,0,0,11,[-4,-8,-11],13],['Expedition Pass',5,519,-20,19,34,[5,14,18],22],
 ['Frost Pocket',4,329,10,22,12,[-3,-11,-4],18],['The Cornice',4,402,-21,-27,-34,[8,8,13],19],
 ['Ice Lanterns',3,171,0,0,5,[5,1,-7],14],['Frozen Saddle',4,389,25,36,18,[0,15,6],19],
 ['Last Compass',5,513,-24,18,31,[-5,-6,9],22],['Aurora Home',4,391,21,-21,-10,[-7,-1,5],20],
];
const min=(v,a=0,b=1)=>Math.max(a,Math.min(v,b));
const smooth=t=>(t=min(t),t*t*(3-2*t));
const blend=(a,b,t)=>a+(b-a)*t;
const point=(...values)=>Object.freeze(values);
const oval=([x,z,a,b],X,Z)=>((X-x)/a)**2+((Z-z)/b)**2;
const sample=(at,levels,t)=>{
 const q=min(t),i=Math.max(0,at.findIndex((a,k)=>k>0&&q<=a)-1);
 return blend(levels[i],levels[i+1],smooth((q-at[i])/(at[i+1]-at[i])));
};
function perimeter(e,seed,count=40){
 return Object.freeze(Array.from({length:count},(_,i)=>{
  const t=i*Math.PI*2/count,q=1+.09*Math.sin(t*3+seed)+.035*Math.cos(t*7-seed);
  return point(e[0]+Math.cos(t)*e[2]*q,e[1]+Math.sin(t)*e[3]*q);
 }));
}
const polygon=(kind,id,outline)=>Object.freeze({kind,id,outline,holes:Object.freeze([])});
export function hangarRoof(halfWidth,x){return 66+21*(1-min(Math.abs(x)/halfWidth)**2);}
function buildHole([name,par,run,a,b,c,levels,width],i,indoor){
 const number=i+1,key=(indoor?4400000:4500000)+100*number;
 const tee=point(0,4),pin=point(c,run+4),z0=tee[1],z1=pin[1];
 const fraction=z=>(z-z0)/run;
 const fairway=z=>par===3?min(fraction(z))*c:sample([0,.33,.66,1],[0,a,b,c],fraction(z));
 const route=Object.freeze((par===3?[0,1]:[0,.23,.33,.51,.66,.82,1]).map(t=>point(fairway(z0+run*t),z0+run*t)));
 const length=Math.round(route.slice(1).reduce((d,[x,z],k)=>d+Math.hypot(x-route[k][0],z-route[k][1]),0));
 const halfW=Math.max(59,Math.max(Math.abs(a),Math.abs(b),Math.abs(c))+width+21);
 const sectionLength=Math.ceil((run+68)/26)*26;
 const bounds=point(-halfW+2,halfW-2,-20,indoor?sectionLength-41:z1+58);
 const shell=indoor?Object.freeze({halfWidth:halfW,start:-38,sectionLength,bays:sectionLength/26}):null;
 const widthAt=z=>width+Math.sin(z*.038+i*.69)*2.1+(indoor?-4.6:2.8)*Math.exp(-((fraction(z)-.49)**2)/.013);
 const pinShape=[c,z1,indoor?8.7+i%3:11+i%4,indoor?10.3+i%5:13+i%4];
 const teeShape=[0,z0,4.2,8.5];
 const side=i%2?-1:1;
 const bunkers=[
  [c+side*(pinShape[2]+3.0),z1-4,5.1+i%3,6.8+i%4],
  [c-side*(pinShape[2]-.5),z1-15,4.5+i%2,7.6+i%4],
 ];
 if(par>3){
  for(const [j,t] of (indoor?[.26,.49,.73]:[.46,.69]).entries()){
   const z=z0+t*run,offset=(j%2?1:-1)*side*(widthAt(z)+(indoor?1.8:3.4));
   bunkers.push([fairway(z)+offset,z,(indoor?5.0:5.8)+i%3,(indoor?9.2:7)+i%5]);
  }
 }
 function radius(e,x,z){
  const u=(x-e[0])/e[2],v=(z-e[1])/e[3],q=u*u+v*v;
  if(q>1.3)return q;
  const t=Math.atan2(v,u),s=1+.09*Math.sin(3*t+i)+.035*Math.cos(7*t-i);
  return q/(s*s);
 }
 function mappedAt(x,z){
  if(radius(teeShape,x,z)<1)return 'tee';
  if(radius(pinShape,x,z)<1)return 'green';
  if(bunkers.some(e=>radius(e,x,z)<1))return 'sand';
  const d=Math.abs(x-fairway(z)),w=widthAt(z);
  if(z>15&&z<z1-10&&d<w)return 'fairway';
  const end=Math.max(0,13-z,z-z1+2);
  if(Math.hypot(d,end*.84)<w+6.9)return 'rough';
  if(Math.hypot(d,end*.78)<w+(indoor?16:17))return 'heavy';
  return 'out'; // snow beyond deep rough, or service apron under the hangar
 }
 function surface(x,z){
  if(x<bounds[0]||x>bounds[1]||z<bounds[2]||z>bounds[3])return 'out';
  return mappedAt(x,z);
 }
 function raw(x,z){
  const u=x-fairway(z),t=fraction(z);
  const grade=sample([0,.28,.63,1],[0,...levels],t);
  const drifts=(indoor?3.7:14.5)*smooth((Math.abs(u)-width+2)/26)*(0.61+.38*Math.cos(z*.051+u*.055+i));
  const apron=smooth((Math.abs(u)-width-5)/25);
  return grade*(indoor?1-.87*apron:1)+drifts+.74*Math.sin(z*.055+i)*Math.sin(u*.137)+.30*Math.cos(z*.093+u*.09);
 }
 const start=raw(...tee),top=raw(...pin);
 function height(x,z){
  let y=raw(x,z),dx=x-c,dz=z-z1;
  y=blend(y,top+(indoor?.032:.019)*side*dx+.009*(i%3-1)*dz+.00135*Math.sin(i+1)*dx*dz,1-smooth((Math.sqrt(oval(pinShape,x,z))-.5)/.80));
  y=blend(y,start+.006*(z-z0),1-smooth((Math.sqrt(oval(teeShape,x,z))-.5)/.77));
  for(const e of bunkers)y-=(indoor?1.0:.67)*(1-smooth(radius(e,x,z)));
  return y-start;
 }
 const markers=[];
 const add=(kind,x,z,tag={})=>markers.push(Object.freeze({id:key+60+markers.length,kind,location:point(x,z),tag:Object.freeze(tag)}));
 if(!indoor){
  if(number===1||number===9||number===18){
   // Frame a small expedition station beside the tee on opening and
   // turn holes. The mound and sculptures stay in the deep edge.
   const base=51,edge=fairway(base)-widthAt(base)-12.3;
   add('polar-snowman',edge,base,{yaw:.23,scale:1.75});
   add('polar-igloo',edge-6,base+17,{yaw:.40,scale:1.41});
   add('polar-crystals',edge-5,base+3,{yaw:2.6,scale:1.07});
  }
  for(const [j,t] of [.10,.40,.73,.92].entries()){
   const z=4+t*run,sgn=j%2?side:-side,x=fairway(z)+sgn*(widthAt(z)+22);
   add(j%2?'polar-igloo':'polar-snowman',x,z,{yaw:j%2?sgn*.55:-sgn*.2,scale:j%2?1+(i%3)*.10:.9+(i%4)*.12});
   add('polar-crystals',x+sgn*(6+j*2),z+(j%2?-8:2),{yaw:i*.74+j*.62,scale:1.28+j*.27});
  }
  for(const [j,z] of [5,36,run*.51,z1-4,z1+18].entries()){
   for(const s of [-1,1]){
    const x=fairway(z)+s*(widthAt(z)+28+3*(j%3));
    add('polar-marker',x,z,{yaw:.42*i,scale:1.25});
   }
  }
  for(const s of [-1,1]){
   for(let j=0;j<7;j++){
    const z=8+(z1+70)*j/6,x=s*(halfW+25+12*Math.sin(i+j*2.7));
    add('polar-icefield',x,z,{yaw:j+3*i,scale:1.1+(j%4)*.38});
   }
  }
 }
 const bank=[-1,1].flatMap(sign=>{
  const z=Array.from({length:58},(_,j)=>15+j*(z1-25)/57);
  if(sign===1)z.reverse();
  return z.map(v=>point(fairway(v)+sign*widthAt(v),v));
 });
 const polys=[polygon('tee',key,perimeter(teeShape,i)),polygon('green',key+1,perimeter(pinShape,i)),
  polygon('fairway',key+2,Object.freeze(bank)),...bunkers.map((e,j)=>polygon('sand',key+10+j,perimeter(e,i)))];
 const scenery=Object.freeze({points:Object.freeze(markers),polygons:Object.freeze(polys),lines:Object.freeze([])});
 return Object.freeze({number,name,par,length,bearing:(i*31+22)%360,tee,pin,route,bounds,mapBounds:bounds,hasBurn:false,
  fairway,height,surveyHeight:height,sceneryHeight:height,surface,mappedAt,worldAt:(x,z)=>[x+number*1000,z],
  theme:indoor?'hangar':'polar',shell,teeElevation:0,seaLevel:null,surveyResolution:null,terrainMode:'modeled',
  scenery:()=>scenery,sceneryPoints:()=>scenery.points,
 });
}
export function createCreativeVenue(meta){
 const indoor=meta.id===HANGAR_ID;
 return Object.freeze({...meta,terrainMode:'modeled',holes:Object.freeze((indoor?hangar:polar).map((card,i)=>buildHole(card,i,indoor))),
  credits:Object.freeze([indoor?'Original indoor championship · Blender arena':'Original polar course · Blender ice and snow'])});
}
