export const ZEPHYR_CROWN_ID='zephyr-crown';
const TITLE='Zephyr Crown';

// Metre-scale sky islands are authored independently from the Blender art.
// The intermediate shelves (which improve recovery) are much shorter than
// the larger staging islands and do not provide a flat, straight route.
const CARD=[
 ['The Morning Stair',4,310,[-12,-34,11,26],[0,-5,3,7,9], [0.26,0.51,0.74], 'Dawn Terraces'],
 ['Orchard in the Air',4,332,[15,35,20,-7],[0,9,14,9,5], [0.29,0.52,0.77], 'Dawn Terraces'],
 ['The Lavender Bell',3,126,[-13,3],[0,3,-7], [0.51], 'Dawn Terraces'],
 ['The Gilded Gap',5,442,[-23,-39,8,36,14],[0,4,-4,-14,-2,7], [0.19,0.40,0.62,0.82], 'Gilded Pass'],
 ['Where the Wind Turns',4,314,[22,40,9,-18],[0,5,-12,-4,4], [0.24,0.51,0.77], 'Gilded Pass'],
 ['A Thousand Bells',3,146,[7,-9],[0,-4,6], [0.45], 'Gilded Pass'],
 ['The Pearl Traverse',4,341,[-7,-31,-40,-10],[0,-11,-6,9,15], [0.24,0.51,0.73], 'Pearl Ramparts'],
 ['The Aqueduct Vaults',5,467,[11,36,23,-25,-33],[0,-6,11,14,18,1], [0.17,0.38,0.64,0.82], 'Pearl Ramparts'],
 ['Edge of the Harp',4,324,[-17,18,34,41],[0,11,15,2,-9], [0.28,0.52,0.76], 'Pearl Ramparts'],
 ['The Wayfarer’s Dock',4,308,[20,6,-21,-31],[0,8,3,-7,8], [0.25,0.50,0.75], 'Mist Harbours'],
 ['Whitewater Halo',3,163,[-9,9],[0,-8,-14], [0.51], 'Mist Harbours'],
 ['Windward Reach',5,477,[-24,-42,-23,14,29],[0,12,16,6,-11,-5], [0.17,0.38,0.64,0.81], 'Mist Harbours'],
 ['The Broken Arch',4,338,[11,32,-2,-22],[0,-10,-11,11,18], [0.24,0.51,0.74], 'Storm Galleries'],
 ['The Hushed Garden',4,325,[-14,-39,-18,0],[0,12,3,9,-9], [0.26,0.52,0.78], 'Storm Galleries'],
 ['The Dawn Chime',3,162,[7,14],[0,-3,9], [0.51], 'Storm Galleries'],
 ['Spires of the Upper Wind',5,461,[10,32,1,-29,-14],[0,-12,-9,4,19,9], [0.19,0.40,0.65,0.82], 'Crown of the Zephyr'],
 ['The Queen’s Balcony',4,348,[14,35,44,12],[0,5,-9,-18,3], [0.25,0.52,0.79], 'Crown of the Zephyr'],
 ['The Celestial Crown',4,339,[-12,-33,2,27],[0,-10,-2,13,16], [0.25,0.53,0.77], 'Crown of the Zephyr'],
];
const F=Object.freeze,P=(...v)=>F(v),clamp=(v,l=0,h=1)=>Math.min(h,Math.max(l,v));
const ease=t=>(t=clamp(t),t*t*(3-2*t)), mix=(a,b,t)=>a+(b-a)*t;
const R=Math.PI*2;

const kits={
 arch:[10.8,4.7,10.4], spire:[5.6,5.5,12], villa:[12.3,9,8.5],
 aqueduct:[16,5.6,8.6], garden:[4.9,4.3,2.1], orchard:[6.5,5.6,7.5],
 moor:[4.8,4.4,6.6], pavilion:[8.2,8.2,7], bells:[5.1,5.1,8.3],
 airship:[18,36,15],
};
function randomFrom(seed){return ()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;}
const ellipse=(p,x,z)=>((x-p.x)/p.rx)**2+((z-p.z)/p.rz)**2;
const polygon=(id,kind,outline)=>F({id,kind,outline:P(...outline),holes:P()});
const circle=(p,sx=1,sz=1,n=48)=>Array.from({length:n},(_,i)=>P(p.x+p.rx*sx*Math.cos(i*R/n),p.z+p.rz*sz*Math.sin(i*R/n)));

function build([name,par,length,offs,heights,steps,district],idx){
 const n=idx+1,start=7,end=start+length,seed=8666000+n*10000,rng=randomFrom(seed), side=idx%2?1:-1;
 const states=[0,...steps,1],lateral=[0,...offs];
 const tee=P(0,start),pin=P(offs.at(-1),end),deck=[],props=[],falls=[],pools=[],padRows=new Map();
 function shelf(j){
  const t=states[j], z=start+length*t, x=lateral[j], y=heights[j];
  const first=j===0,last=j===states.length-1, prev=j>0?length*(t-states[j-1]):0, next=!last?length*(states[j+1]-t):0;
  let rz=first?24+idx%4:last?27-n%3:Math.min(prev,next)*(.368+(idx+j)%4*.019);
  let rx=first?35+idx%4:last?34+n%4:27+(idx*3+j*5)%9;
  if(par===3&&j===1){rx=20+idx%4;rz=18+idx%4;}
  return F({id:seed+j,x,z,y,rx,rz,j,first,last,
   lean:(Math.sin(idx+j*1.72)*.04+.03*side)*(first||last?.33:1),
   run:(Math.cos(idx*.8-j*1.26)*.042)*(last?.52:1)});
 }
 for(let j=0;j<states.length;j++)deck.push(shelf(j));
 const bounds=P(Math.min(0,...offs)-145,Math.max(0,...offs)+145,start-55,end+68);
 const mapBounds=P(Math.min(0,...offs)-60,Math.max(0,...offs)+60,start-38,end+43);
 function voidDistance(x,z){
  let edge=-Infinity;
  for(const d of deck){
   const u=(x-d.x)/d.rx,v=(z-d.z)/d.rz;
   edge=Math.max(edge,(1-Math.hypot(u,v))*Math.min(d.rx,d.rz));
  }
  return edge;
 }
 const voidAt=(x,z)=>voidDistance(x,z)<0;
 function owner(x,z){
  for(const d of deck){
   if(Math.abs(x-d.x)<=d.rx&&Math.abs(z-d.z)<=d.rz&&ellipse(d,x,z)<1)return d;
  }
  return null;
 }
 const teePad=F({x:tee[0],z:tee[1]-1,rx:4.7,rz:7.6});
 const green=F({x:pin[0],z:pin[1],rx:9.55+(idx%4)*.42,rz:10.4+(idx%3)*1.01});
 const patches=deck.map(d=>F({x:d.x+(d.first||d.last?0:Math.sin(d.j+idx)*2.8),z:d.z,
   rx:d.first?10:d.last?11:12+(d.j+idx)%4*1.15,rz:d.rz*.77}));
 const sand=[];
 for(const d of deck){
  if(d.first)continue;
  const u=(n+d.j)%2?1:-1;
  sand.push(F({x:d.x+u*(8.9+(n+d.j)%4*.88),z:d.z+d.rz*.19,
   rx:3.26+idx%3*.38,rz:4.4+d.j%3*.47}));
  if(d.last)sand.push(F({x:d.x-u*10.4,z:d.z-7.9,rx:3.5,rz:4.9}));
 }
 function mappedAt(x,z){
  const d=owner(x,z);
  if(!d)return 'out';
  if(ellipse(teePad,x,z)<1)return 'tee';
  if(ellipse(green,x,z)<1)return 'green';
  if(sand.some(p=>ellipse(p,x,z)<1))return 'sand';
  const p=patches[d.j];
  if(ellipse(p,x,z)<1)return 'fairway';
  // Grounds under architecture are real land, but playing through them
  // is deliberately forbidden: use the landing shelf, not the ledge.
  if(ellipse({x:p.x,z:p.z,rx:p.rx+4.4,rz:p.rz+3.1},x,z)<1)return 'rough';
  if(ellipse({x:p.x,z:p.z,rx:p.rx+7.7,rz:p.rz+5.0},x,z)<1)return 'heavy';
  return 'out';
 }
 function grade(d,x,z){
  const r=Math.sqrt(ellipse(d,x,z)),dx=x-d.x,dz=z-d.z;
  let relief=(d.lean*dx+d.run*dz+.24*Math.sin(z*.09+idx)*Math.sin(dx*.10))*(1-ease((r-.61)/.39));
  if(d.first)relief*=ease((Math.sqrt(ellipse(teePad,x,z))-.84)/.52);
  if(d.last){
   const f=1-ease((Math.sqrt(ellipse(green,x,z))-.88)/.80);
   relief=mix(relief,.013*dx*side+.017*dz+.00072*dx*dz,f);
  }
  for(const p of sand)if(ellipse(p,x,z)<1)relief-=.82*(1-ease(ellipse(p,x,z)));
  return d.y+relief;
 }
 function height(x,z,render=false){
  for(const p of padRows.get(Math.floor(z/16))??[]){
   const u=Math.abs(x-p.x)-p.w/2,v=Math.abs(z-p.z)-p.d/2;
   if(u<=0&&v<=0)return p.y;
   const d=Math.hypot(Math.max(0,u),Math.max(0,v));
   if(d<1.6){
    const decklet=owner(x,z);
    if(decklet)return mix(p.y,grade(decklet,x,z),ease(d/1.6));
   }
  }
  const d=owner(x,z);
  if(d)return grade(d,x,z);
  // A short fade beyond the rock lip lets triangles clip the actual side
  // cleanly, and keeps any sphere descending off the shelf resolvable.
  let nearest=deck[0],distance=Infinity;
  for(const s of deck){
   const r=(Math.sqrt(ellipse(s,x,z))-1)*Math.min(s.rx,s.rz);
   if(r<distance){distance=r;nearest=s;}
  }
  // Render samples beyond the ellipse also contribute to interpolated rim
  // normals. Keep them on the shelf plane until the alpha-clipped edge
  // has passed; never stretch render triangles down toward the hazard.
  const skirt=render?4.6:0;
  return mix(nearest.y,-49,ease((distance-skirt)/4.0));
 }
 function pad(kind,x,z,scale=1){
  const [ww,dd,hh]=kits[kind],w=ww*scale,d=dd*scale,h=hh*scale;
  const near=owner(x,z);
  if(!near)return false;
  const testX=w/2+1.66,testZ=d/2+1.66;
  for(let dz=-testZ;dz<=testZ+.01;dz+=.58)for(let dx=-testX;dx<=testX+.01;dx+=.58){
   const a=x+Math.min(dx,testX-.001),b=z+Math.min(dz,testZ-.001);
   if(ellipse(near,a,b)>.985||mappedAt(a,b)!=='out')return false;
  }
  if([[1,1],[1,-1],[-1,1],[-1,-1]].some(([u,v])=>ellipse(near,x+u*testX,z+v*testZ)>.985))return false;
  if(props.some(p=>!p.anchor&&Math.abs(p.x-x)<(p.w+w)/2+1.7&&Math.abs(p.z-z)<(p.d+d)/2+1.7))return false;
  const y=grade(near,x,z),p=F({id:seed+1000+props.length,kind,x,z,w,d,height:h,y,yaw:(n+props.length)%2?0:Math.PI});
  props.push(p);
  for(let r=Math.floor((z-testZ)/16);r<=Math.floor((z+testZ)/16);r++){
   if(!padRows.has(r))padRows.set(r,[]);
   padRows.get(r).push(p);
  }
  return true;
 }

 for(const d of deck){
  const h=21+(d.j*3+idx)%15;
  props.push(F({id:d.id,kind:'island',x:d.x,z:d.z,y:d.y-h-.1,
   w:d.rx*1.985,d:d.rz*1.985,height:h,anchor:'fixed',yaw:0,support:true}));
  // A few hand-composed 'hero' structures per island. Reducing the
  // scale yields a sensible seated option on the narrower shelves.
  for(const kind of (d.first?[[side,'arch'],[-side,'orchard']]:
    d.last?[[side,idx%2?'pavilion':'villa'],[-side,'bells']]:
    [[side,(n+d.j)%3===0?'aqueduct':(n+d.j)%3===1?'villa':'spire'],[-side,'garden']])){
   const [s,k]=kind;
   for(const [u,v,scale] of [[.80,-.17,.92],[.79,.16,.82],[.70,-.34,.72],[.79,.27,.68],[.83,0,.61]]){
    if(pad(k,d.x+s*d.rx*u,d.z+d.rz*v,scale))break;
   }
  }
  for(let j=0;j<19;j++){
   const kind=['garden','orchard','moor','garden','garden'][j%5];
   const a=rng()*R,rr=.79+rng()*.13;
   pad(kind,d.x+Math.cos(a)*d.rx*rr,d.z+Math.sin(a)*d.rz*rr,.50+rng()*.46);
  }
  if((d.j+n)%2===0||d.last){
   const s=(d.j+n)%2?1:-1,z=d.z+7;
   const x=d.x+s*d.rx*.996*Math.sqrt(1-(7/d.rz)**2);
   falls.push(F({x,z,top:d.y+.04,bottom:d.y-21-(n+d.j)%12,width:3.8+(n+d.j)%4,heading:s*Math.PI/2}));
  }
 }
 function fixed(kind,x,z,y,w,d,h,yaw=0){
  props.push(F({id:seed+4000+props.length,kind,x,z,y,w,d,height:h,anchor:'fixed',yaw,backdrop:true}));
 }
 // Sculpted distant isles and anchored architectural silhouettes create
 // depth against the sky. Ships float deliberately, unlike tee decor.
 for(let j=0;j<12;j++){
  const s=j%2?1:-1,z=start-32+j*length*.102,x=s*(78+rng()*37)+offs[Math.min(offs.length-1,Math.floor(j*offs.length/12))]*.45;
  const h=18+rng()*18,y=-17+rng()*9-j%4*2;
  const w=17+rng()*26,d=15+rng()*20;
  // Keep the open flight lane free even on the outside of a hard turn.
  fixed('isle',x,z,y-h,w,d,h,0);
  if(j%3!==1)fixed(j%2?'spire':'villa',x,z,y-.13,Math.min(w*.49,9),Math.min(d*.49,8),8+j%4*2,j%2?0:Math.PI);
 }
 // Each group has a recognisable profile outside the fairway. The final
 // districts add towering belvederes, while the Ramparts show aqueducts.
 const landmark=deck[Math.min(2,deck.length-1)], leeward=landmark.x>0?-1:1;
 const margins=[20,23,27,25,24,29],districtIndex=Math.floor(idx/3);
 const lo=leeward*(70+margins[districtIndex]+idx%3*3),lz=landmark.z+13,ly=landmark.y-6;
 fixed('isle',lo,lz,ly-24,42+idx%3*5,25,24);
 const landmarkKind=['pavilion','bells','aqueduct','villa','spire','arch'][districtIndex];
 fixed(landmarkKind,lo,lz,ly-.13,[13,12,34,22,12,24][districtIndex],9,[12,15,14,12,24,18][districtIndex],leeward*.36);
 if(districtIndex>1){
  const el=lo+leeward*20,ez=lz+34;
  fixed('isle',el,ez,ly-27,36,26,26);
  fixed(districtIndex===2?'aqueduct':'spire',el,ez,ly-1.13,districtIndex===2?27:9,7,districtIndex===2?12:17,-leeward*.2);
 }
 const airSide=idx%2?1:-1;
 const airX=airSide*(74+rng()*14),airZ=start+Math.floor(length*.24),airY=8+idx%7*3;
 fixed('airship',airX,airZ,airY,17.4,35.6,17.4,airSide*.65);
 fixed('airship',-airX*1.5,end+37,8+(idx%5)*4,19.5,34.5,18.3,-airSide*.35);

 const polygons=[];
 for(const d of deck){
  // The colored strokes match the logical ellipses; the cloud mask is
  // separate so an OB gap never reads as playable turf on the map.
  polygons.push(polygon(seed+20+d.j,'gravel',circle(d)));
  const p=patches[d.j];
  const full=(f,g)=>circle({x:p.x,z:p.z,rx:p.rx+f,rz:p.rz+g});
  polygons.push(polygon(seed+40+d.j,'scrub',full(7.7,5)));
  polygons.push(polygon(seed+60+d.j,'rough',full(4.4,3.1)));
  polygons.push(polygon(seed+80+d.j,'fairway',circle(p)));
 }
 for(let j=0;j<sand.length;j++)polygons.push(polygon(seed+110+j,'sand',circle(sand[j])));
 polygons.push(polygon(seed+150,'tee',circle(teePad)),polygon(seed+151,'green',circle(green)));
 const scenery=F({points:P(),polygons:P(...polygons),lines:P()});
 const route=P(...deck.flatMap((d,j)=>j===0?[tee]:j===deck.length-1?[pin]:[P(d.x,d.z)]));
 return F({number:n,name,par,length,bearing:(40+n*17)%360,theme:'zephyr-crown',district,
  tee,pin,route,bounds,mapBounds,hasBurn:false,seaLevel:null,surveyResolution:null,terrainMode:'modeled',
  teeElevation:0,height,surveyHeight:(x,z)=>height(x,z,true),sceneryHeight:(x,z)=>height(x,z,true),mappedAt,surface:mappedAt,voidAt,voidDistance,
  worldAt:(x,z)=>[x+n*1000,z],islandOutlines:P(...deck.map(d=>P(...circle(d,1,1,80)))),
  fairway:z=>{const a=deck.reduce((a,b)=>Math.abs(a.z-z)<Math.abs(b.z-z)?a:b);return a.x;},
  worldProps:P(...props),worldPools:P(...pools),worldFalls:P(...falls),skyIslands:P(...deck),
  landmarks:P(...deck.slice(1,-1).map(d=>P(d.j%2?'Landing shelf':'Cloud terrace',d.x,d.z))),
  bunkers:P(...sand.map(p=>P(p.x,p.z,p.rx,p.rz))),
  scenery:()=>scenery,sceneryPoints:()=>scenery.points});
}
let holes;
export function createZephyrCrown(meta={}){
 return F({...meta,id:ZEPHYR_CROWN_ID,name:meta.name??TITLE,terrainMode:'modeled',
  holes:holes??=P(...CARD.map(build)),credits:P('Original Zephyr Crown routing, cloud gardens and Blender sky-island scenery')});
}
