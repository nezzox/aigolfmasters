import {crownUV,roundedTimber} from './vegetation.mjs';

// Original geometry, not an image overlay. Pebble Beach's official 18th green
// cam and Joann Dost's public resort gallery informed the open, wind-combed
// silhouettes and exposed bluff. No reference pixels are distributed.
const TAU=Math.PI*2;
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const scale=(a,k)=>a.map(v=>v*k);
const rand=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296;};

// Separate silhouettes: a low spreading fairway specimen and an older,
// suspended, crown-shy green-side one. Coordinates are fractions of height;
// only their above-ground art changes, not their measured OSM root points.
const fairway=[
 [.40,.36,.19,.39,.09,.16],[.35,-.65,.20,.43,.13,.16],
 [.49,1.30,.09,.39,.10,-.04],[.51,2.09,.12,.34,.12,.21],
 [.54,2.91,.05,.38,.16,-.05],[.56,3.55,.18,.43,.10,.19],
 [.61,4.77,-.03,.31,.16,-.05],[.66,5.62,.02,.35,.19,-.17],
 [.77,.92,-.015,.29,.12,.11],[.82,2.47,.012,.22,.11,.08],
 [.85,3.83,.012,.18,.09,.09],[.89,5.52,-.014,.14,.08,-.13],
];
const greenside=[
 [.38,.60,.14,.34,.11,.16],[.39,-.80,.16,.37,.11,-.15],
 [.47,1.31,.10,.36,.13,-.11],[.51,2.27,.065,.36,.13,.10],
 [.44,3.04,.18,.42,.13,-.11],[.57,3.75,.12,.37,.12,.16],
 [.58,4.95,.06,.33,.13,-.13],[.62,5.65,.07,.38,.14,-.12],
 [.73,1.02,.04,.30,.15,.13],[.77,3.15,.04,.29,.13,-.15],
 [.78,4.88,.018,.22,.15,.04],[.86,5.88,.008,.18,.11,-.12],
];
export const hasPebble18Cypress=id=>id===4006894718||id===7380891455;
export function sculptPebble18Cypress(out,MAT,path,H,R,lx,lz,id){
 const r=rand(id^247417),hero=id===7380891455,twist=Math.atan2(lz,lx)+(hero?.33:-.42);
 const bark=hero?[.337,.288,.235]:[.361,.304,.238];
 const barkColor=(f)=>scale(bark,f);
 const off=(p,a,l,h)=>[p[0]+Math.cos(a)*l,p[1]+h,p[2]+Math.sin(a)*l];
 const wood=(stations,sides,key,c=1,flare=0)=>roundedTimber(out,MAT.bark,stations,barkColor(c),sides,{seed:id^key,flare,knurl:.058});
 const trunk=[[-.05,1.13],[.015,.99],[.052,1.04],[.13,.87],[.23,.77],[.35,.67],[.48,.55],[.61,.44],[.71,.34],[.82,.20],[.91,.083],[.96,.015]];
 wood(trunk.map(([t,rad])=>[path(t),R*rad]),15,981,1,.26);
 function fan(base,angle,len,width,depth,tone){
   // Three interleaving curved, perforated sprays, oblique to one another.
   // Their rake runs along the branch, not in intersecting vertical billboard crosses.
   const palette=hero?[.216,.304,.168]:[.240,.328,.159];
   const p=(u,v,h)=>off(off(base,angle,u*len,h*depth),angle+Math.PI*.5,v*width,0);
   for(let j=0;j<3;j++){
    const sideways=(j-1)*(.28+r()*.2),shift=.03+r()*.07,slant=(r()-.5)*.49;
    const A=p(shift,-.43+sideways,-.48+slant),B=p(shift,.43+sideways,.13),C=p(.99,.33+sideways,.24-slant),D=p(1.02,-.40+sideways,-.15),O=p(.53,sideways,.60+slant);
    const v=j===1?2:1,flip=r()<.5?1:0,L=crownUV(v,flip),Q=crownUV(v,1-flip);
    for(const [a,b] of [[[A,L,1,.76],[B,Q,1,.83]],[[B,Q,1,.83],[C,Q,0,1.13]],[[C,Q,0,1.13],[D,L,0,1.02]],[[D,L,0,1.02],[A,L,1,.76]]]){
      for(const [P,U,V,t] of [a,b,[O,(L+Q)*.5,.51,1.03]])out.push(...P,U,V,t*tone,MAT.pine);
    }
   }
   // Layer little folded evergreen shoots on each spray. They are primary
   // geometry seen against the sky, not a row of spherical leaf clumps.
   for(let k=0;k<8;k++){
    const u=.10+.78*r(),v=(r()-.5)*.75,l=.095+.115*r(),w=.048+.051*r(),y=(r()-.5)*.70;
    const A=p(u-l*.22,v,y-.50),B=p(u+l*.31,v-w,y+.03),O=p(u+l*.44,v,y+.37),C=p(u+l*.30,v+w,y+.12),D=p(Math.min(1.05,u+l),v+w*.12,y+.28);
    const shade=(.73+.50*r())*(tone/.52);
    for(const [a,b,c,t] of [[A,B,O,.86],[A,O,C,.91],[B,D,O,.97],[O,D,C,1.075]])for(const P of [a,b,c])out.push(...P,...scale(palette,shade*t),MAT.foliage);
   }
 }
 const arms=hero?greenside:fairway;
 for(const [j,[t,angle,u,L,dy,sweep]] of arms.entries()){
  const a=angle+twist,len=L*H,y=H*(dy*.92),rise=u*H,root=R*(.57-.29*t)*(j<4?1:.86);
  const B=path(t),F=off(B,a-sweep*.40,len*.15,(y+rise)*.22),E=off(B,a,len*.42,(y+rise)*.48-H*.024),K=off(B,a+sweep,len*.76,(y+rise)*.68-H*.02),T=off(B,a+sweep*1.35,len,y+rise);
  wood([[B,root],[F,root*.89],[E,root*.66],[K,root*.33],[T,root*.052]],9,j+1167,.91+r()*.22);
  const side=j%2?1:-1;
  for(let k=0;k<7;k++){
   const t=k/6,anchor=t<.55?mix(E,K,t*1.72):mix(K,T,(t-.55)/.45*.99);
   const yaw=a+sweep*.82+(k===6?.06:(k%2?side:-side)*(1.02-.47*t+.35*r()));
   const reach=H*(.074+r()*.064)*(1-.18*t),twigRadius=root*(.23-.13*t),up=H*(.025+.039*r());
   const bend=off(anchor,yaw-.1*k/6,reach*.59,-up*.37),tip=off(anchor,yaw,reach,up*.83);
   wood([[anchor,twigRadius],[bend,twigRadius*.55],[tip,twigRadius*.055]],6,j*23+k+287,.90+r()*.19);
   for(let f=0;f<6;f++){
    const at=.34+f*.115,centre=at<.6?mix(anchor,bend,at/.6):mix(bend,tip,(at-.6)/.4);
    const turn=yaw+(f%2?1:-1)*(.48+r()*.85)+sweep,sz=H*(.055+.043*r())*(k===6?1.08:1);
    fan(centre,turn,sz,sz*(.82+.24*r()),sz*(.40+.21*r()),.445+.112*r()+t*.025);
   }
  }
 }
}

// Staggered shelves exposed along Stillwater Cove. Seeded artwork shades the
// measured shoreline without substituting a fictional coast or collision.
export function sculptPebble18Shore({h,built,tri,groundHeight,MAT,nearPlay}){
 const open=new Set([null,'bare_rock','rock','beach','grassland','scrub','rough']);
 const coast=(x,z)=>h.coastDistance(x,z)??1000;
 const grade=(x,z)=>groundHeight(x,z);
 const sea=h.seaLevel, shore=[];
 for(let z=9;z<509;z+=2.35){
   let x=-86;
   while(x<54&&coast(x,z)<.40)x+=.60;
   shore.push([x,z]);
 }
 const n=shore.length, r=rand(47823423);
 for(let i=2;i<n-2;i++){
  const [x,z]=shore[i],a=shore[i-1],b=shore[i+1];
  if(x>=54||Math.abs(b[0]-a[0])>7.5||!open.has(h.mappedAt(x+1.6,z))||nearPlay(x+1.1,z,2.65))continue;
  const d=Math.hypot(b[1]-a[1],b[0]-a[0]),t=[(b[0]-a[0])/d,(b[1]-a[1])/d],nn=[t[1],-t[0]];
  const p=(along,inland)=>[x+t[0]*along+nn[0]*inland,z+t[1]*along+nn[1]*inland];
  const segment=(Math.sin(z*.097+.9)+1)*.5,join=(Math.sin(z*.57)*.5+.5);
  const buildShelf=(setback,y0,w,len,skew,baseC)=>{
   const P=(u,v)=>p(u*len+v*skew,setback+v*w);
   const ring=[[-.66,.35],[-.58,-.06],[-.35,-.37],[-.02,-.64],[.21,-.57],[.40,-.64],[.63,-.33],[.76,-.09],[.71,.30],[.38,.68],[.14,.72],[-.42,.61]];
   const points=ring.map(([u,v])=>P(u,v));
   const [cx,cz]=P(.06,.17),centerGround=grade(cx,cz);
   if(points.some(([X,Z])=>!open.has(h.mappedAt(X,Z))||nearPlay(X,Z,.50)))return;
   // Use a single embedded base and gently domed top, not floating
   // plates with each corner vertically snapped to opposite cliff levels.
   const ground=points.map(([X,Z])=>grade(X,Z));
   if(setback>0&&Math.max(...ground)-Math.min(...ground)>1.37)return;
   const cap=Math.min(y0,Math.max(sea+.09,centerGround+.20));
   const face=points.map(([X,Z],k)=>[X,cap-.045+w*.065*Math.sin(k*1.57+i),Z]);
   const base=face.map(([X,Y,Z],k)=>[X+nn[0]*(.18+w*.14),Math.min(Y-(w*.19+.22),ground[k]-.12),Z+nn[1]*(.18+w*.14)]);
   const peak=[cx,cap+w*.085,cz],root=[cx,Math.min(...base.map(v=>v[1]))-.17,cz];
   if(face.every(([X,Y,Z])=>Y<grade(X,Z)-.12))return;
   for(let k=0;k<face.length;k++){
     const next=(k+1)%face.length,faceC=scale(baseC,.86+r()*.14),sideC=scale(baseC,.61+r()*.13);
     tri(built,faceC,MAT.coastalRock,face[k],face[next],peak);
     tri(built,sideC,MAT.coastalRock,face[k],base[k],base[next]);
     tri(built,sideC,MAT.coastalRock,face[k],base[next],face[next]);
     tri(built,sideC,MAT.coastalRock,base[next],base[k],root);
   }
  };
  if(join>.09){
   const e0=grade(...p(.04,1.8)),e1=grade(...p(.07,.65));
   buildShelf(1.37,Math.min(e0+.21,Math.max(e1+.58,sea+.44)),1.09+r()*.78,1.95+r()*1.97,.65*segment,[.446,.405,.333]);
   if(e1>sea+.58)buildShelf(.26,e1+.17,.78+r()*.70,1.45+r()*1.84,.46,[.429,.378,.299]);
   if(segment>.22)buildShelf(-.97-segment*.98,sea+.11+.19*join,1.14+r()*1.37,1.25+r()*2.13,.70,[.338,.314,.271]);
   if(segment>.66&&r()>.32)buildShelf(-2.20-segment*1.92,sea+.07+.09*r(),.66+r()*.93,1.07+r()*1.63,.65,[.316,.296,.250]);
  }
 }
}

// The official venue map locates the Lodge complex, including the restaurant
// and greenside terrace. The Stillwater address point falls inside OSM
// 259485342; the Lodge shop point is inside 648832902. Nearby footprints
// use anonymous lodging treatments rather than guessing building names.
// https://www.pebblebeach.com/content/uploads/2023-USWO-Hospitality-Venues.pdf
// https://www.pebblebeach.com/dining/the-bench/
// https://www.pebblebeach.com/dining/stillwater/
const facadeProfiles=new Map([
 [259485342,{group:'terrace',base:4.08,roof:2.22,roofT:[.244,.234,.210],wall:[.795,.774,.696],stone:[.488,.455,.379]}],
 [648832902,{group:'main',base:5.72,roof:3.26,roofT:[.254,.224,.183],wall:[.817,.799,.734],stone:[.474,.441,.368]}],
 [244867971,{group:'suites',base:4.40,roof:1.75,roofT:[.252,.221,.180],wall:[.720,.665,.559],stone:[.462,.414,.332]}],
 [99144244,{group:'suites',base:4.25,roof:2.13,roofT:[.274,.231,.182],wall:[.775,.729,.646],stone:[.491,.448,.371]}],
 [99144223,{group:'suites',base:4.81,roof:2.05,roofT:[.281,.242,.184],wall:[.784,.738,.646],stone:[.490,.444,.380]}],
 [99144228,{group:'suites',base:4.66,roof:2.20,roofT:[.273,.233,.192],wall:[.768,.722,.636],stone:[.481,.437,.357]}],
 [99144241,{group:'suites',base:4.81,roof:1.92,roofT:[.229,.200,.171],wall:[.728,.695,.619],stone:[.458,.417,.352]}],
 [99144250,{group:'suites',base:4.61,roof:1.81,roofT:[.267,.237,.197],wall:[.795,.739,.646],stone:[.491,.451,.359]}],
 [99144258,{group:'suites',base:4.21,roof:2.20,roofT:[.263,.227,.180],wall:[.738,.696,.611],stone:[.472,.422,.343]}],
 [99144260,{group:'suites',base:4.78,roof:2.10,roofT:[.252,.216,.175],wall:[.780,.732,.647],stone:[.471,.427,.360]}],
 [244867949,{group:'cottages',base:3.12,roof:2.42,roofT:[.271,.240,.190],wall:[.779,.751,.668],stone:[.480,.437,.357]}],
 [244867954,{group:'cottages',base:3.25,roof:2.46,roofT:[.302,.253,.199],wall:[.749,.724,.634],stone:[.483,.431,.355]}],
 [244867957,{group:'cottages',base:3.47,roof:2.49,roofT:[.283,.237,.190],wall:[.760,.720,.636],stone:[.479,.432,.350]}],
 [648832893,{group:'cottages',base:5.80,roof:2.15,roofT:[.303,.215,.165],wall:[.763,.728,.647],stone:[.492,.453,.369]}],
 [648832894,{group:'cottages',base:5.63,roof:2.05,roofT:[.299,.212,.165],wall:[.779,.738,.639],stone:[.484,.449,.378]}],
 [648832895,{group:'cottages',base:5.76,roof:2.10,roofT:[.293,.217,.177],wall:[.787,.750,.664],stone:[.478,.431,.353]}],
]);
export const hasPebble18Architecture=id=>facadeProfiles.has(id);
export function sculptPebble18Architecture({id,r,holes,groundHeight,pin,tri,quad,built,MAT,roofTriangles}){
 const profile=facadeProfiles.get(id);
 if(!profile)return false;
 const {group,base,roof,roofT,wall,stone}=profile,RNG=rand(id^283309),lodge=group==='terrace'||group==='main',suites=group==='suites';
 const sides=r.map((a,i)=>[a,r[(i+1)%r.length]]),length=([a,b])=>Math.hypot(b[0]-a[0],b[1]-a[1]);
 const [p0,p1]=sides.reduce((a,b)=>length(a)>length(b)?a:b),L=length([p0,p1]),U=p1.map((v,i)=>(v-p0[i])/L);
 const s=p=>(p[0]-p0[0])*U[0]+(p[1]-p0[1])*U[1];
 const span=r.map(s),lo=Math.min(...span),hi=Math.max(...span),along=p=>(s(p)-lo)/Math.max(1,hi-lo);
 const grounds=r.map(p=>groundHeight(...p)).sort((a,b)=>a-b),mid=grounds[grounds.length>>1];
 const plinth=p=>groundHeight(...p)-.25;
 const roofBase=(p)=>{
  const t=along(p),g=groundHeight(...p),step=g-mid;
  if(group==='terrace') return mid+base+Math.max(-1.3,Math.min(1.3,step*.55))+1.68*Math.max(0,1-Math.abs(t-.34)*4.2);
  if(group==='main') return mid+base+.41*step+1.26*Math.max(0,1-Math.abs(t-.68)*4.1);
  return mid+base+.54*(g-mid)+(.27+.68*Math.sin(t*TAU*(suites?2.45:1.83)+id*.006));
 };
 // A connected set of roof volumes, derived from (and clipped to) the raw
 // footprint, so its halls, courtyards and wings are never filled or moved.
 const rings=[r,...holes];
 const dist=p=>rings.reduce((near,ring)=>ring.reduce((min,a,i)=>{
  const b=ring[(i+1)%ring.length],u=b[0]-a[0],v=b[1]-a[1],t=Math.min(1,Math.max(0,((p[0]-a[0])*u+(p[1]-a[1])*v)/(u*u+v*v||1)));
  return Math.min(min,Math.hypot(p[0]-a[0]-t*u,p[1]-a[1]-t*v));
 },near),Infinity);
 const roofY=p=>{
  const run=along(p),joint=(.72+.28*Math.abs(Math.sin(run*Math.PI*(group==='main'?3:4)+.5)));
  return roofBase(p)+Math.min(roof*joint,dist(p)*(suites?.43:lodge?.38:.62));
 };
 const P=(p,y)=>[p[0],y,p[1]],T=(c,m,...pts)=>tri(built,c,m,...pts),Q=(c,m,...pts)=>quad(built,c,m,...pts);
 const timber=[.230,.195,.149],cream=[.895,.860,.754],shade=[.286,.249,.191],iron=[.154,.148,.118];
 const panels=roofTriangles(r,holes);
 for(const [a,b,c] of panels){
  const centre=[(a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3];
  const list=[a,mix(a,b,.33),mix(a,b,.66),b,mix(b,c,.33),mix(b,c,.66),c,mix(c,a,.33),mix(c,a,.66)];
  for(let i=0;i<list.length;i++){
   const AO=list[i],BO=list[(i+1)%list.length],A=P(AO,roofY(AO)),B=P(BO,roofY(BO)),C=P(centre,roofY(centre));
   const D=P(mix(AO,centre,.49),roofY(mix(AO,centre,.49))),E=P(mix(BO,centre,.49),roofY(mix(BO,centre,.49)));
   const color=scale(roofT,.91+RNG()*.17);
   Q(color,MAT.roof,A,B,E,D);T(scale(color,.95+RNG()*.1),MAT.roof,D,E,C);
  }
 }
 // The two public wings step up behind their terrace rather than sharing a
 // single apartment-block roof. These pavilions are illustrative masses,
 // fitted wholly inside the surveyed roof outline by the samples below.
 if(lodge){
  const V=[-U[1],U[0]],frame=(a,b)=>[p0[0]+U[0]*a+V[0]*b,p0[1]+U[1]*a+V[1]*b];
  const localV=p=>(p[0]-p0[0])*V[0]+(p[1]-p0[1])*V[1];
  const across=r.map(localV),v0=Math.min(...across),v1=Math.max(...across);
  const contains=(ring,[x,z])=>ring.reduce((odd,[a,b],i)=>{
   const [c,d]=ring[(i+1)%ring.length];return (b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a?!odd:odd;
  },false);
  const fit=p=>contains(r,p)&&!holes.some(q=>contains(q,p))&&dist(p)>.35;
  const sections=group==='terrace'?[[.28,19,8.0,1.26],[.71,12,7.2,1.10]]:[[.24,17,7.2,1.24],[.69,22,9.3,1.66]];
  function pavilion(a,b,l,w,dy,index){
   const lut=[[-l/2,-w/2],[l/2,-w/2],[l/2,w/2],[-l/2,w/2]],sample=(u,v)=>frame(a+u,b+v);
   for(let j=0;j<=4;j++)for(let k=0;k<=4;k++)if(!fit(sample(l*(j/4-.5),w*(k/4-.5))))return false;
   const corners=lut.map(([u,v])=>sample(u,v)),height=corners.map(roofY),root=Math.min(...height)-.65;
   const deck=Math.max(...height)+dy,lead=.27,halfW=w/2+lead,halfL=l/2+lead;
   const [A,B,C,D]=[[-halfL,-halfW],[halfL,-halfW],[halfL,halfW],[-halfL,halfW]].map(([u,v])=>sample(u,v));
   if(![A,B,C,D].every(fit))return false;
   const halfRidge=l*(index%2?.418:.5)+lead, ridge=deck+w*(index%2?.29:.38),p=sample(-halfRidge,0),q=sample(halfRidge,0),paint=scale(cream,.91+.045*(index%3));
   Q(scale(roofT,.92),MAT.roof,P(A,deck),P(B,deck),P(q,ridge),P(p,ridge));
   Q(scale(roofT,1.05),MAT.roof,P(D,deck),P(p,ridge),P(q,ridge),P(C,deck));
   T(index%2?scale(roofT,.86):paint,index%2?MAT.roof:MAT.stone,P(D,deck),P(A,deck),P(p,ridge));
   T(index%2?scale(roofT,.95):paint,index%2?MAT.roof:MAT.stone,P(B,deck),P(C,deck),P(q,ridge));
   for(const [j,h] of corners.entries()){
    const k=corners[(j+1)%4],roofEdge=[A,B,C,D];
    const d=Math.hypot(k[0]-h[0],k[1]-h[1]),ox=(k[1]-h[1])/d,oz=(h[0]-k[0])/d;
    const vv=(t,ry,v=0)=>P([h[0]+(k[0]-h[0])*t+ox*v,h[1]+(k[1]-h[1])*t+oz*v],ry);
    Q(paint,MAT.stone,vv(0,root),vv(1,root),vv(1,deck),vv(0,deck));
    Q(cream,MAT.paint,P(roofEdge[j],deck-.15),P(roofEdge[(j+1)%4],deck-.15),P(roofEdge[(j+1)%4],deck),P(roofEdge[j],deck));
    const glassTop=deck-.44,glassY=Math.max(...height)+.19;
    if(glassTop<=glassY+.34)continue;
    const n=Math.max(2,Math.round(d/2.39));
    for(let i=0;i<n;i++){
     const x=(i+.50)/n,span=(j%2?.48:.73)/n;
     Q(timber,MAT.paint,vv(x-span*.54,glassY-.047,.07),vv(x+span*.54,glassY-.047,.07),vv(x+span*.54,glassTop+.04,.07),vv(x-span*.54,glassTop+.04,.07));
     Q([.112,.139,.133],MAT.glass,vv(x-span*.5,glassY,.091),vv(x+span*.5,glassY,.091),vv(x+span*.5,glassTop,.091),vv(x-span*.5,glassTop,.091));
     Q(paint,MAT.paint,vv(x-.020/d,glassY,.107),vv(x+.020/d,glassY,.107),vv(x+.020/d,glassTop,.107),vv(x-.020/d,glassTop,.107));
    }
   }
   return true;
  }
  for(const [index,[t,l,w,dy]] of sections.entries()){
   const ideal=lo+(hi-lo)*t,attempts=[];
   for(let a=ideal-8;a<=ideal+8;a+=2.2)for(let b=v0+4;b<v1-3;b+=1.8){
    const p=frame(a,b);if(fit(p))attempts.push([a,b,Math.abs(a-ideal)*.9+Math.abs(b-(v0+v1)*.5)*.11]);
   }
   attempts.sort((a,b)=>a[2]-b[2]);
   attempts.find(([a,b])=>pavilion(a,b,l,w,dy,index));
  }
 }
 for(const ring of rings)for(const [a,b] of ring.map((p,i)=>[p,ring[(i+1)%ring.length]])){
  const size=length([a,b]);if(size<.02)continue;
  const n=[(b[1]-a[1])/size,(a[0]-b[0])/size],midpoint=mix(a,b,.5);
  const facesGreen=ring===r&&(n[0]*(pin[0]-midpoint[0])+n[1]*(pin[1]-midpoint[1]))>5;
  const bayCount=Math.max(1,Math.round(size/(lodge?4.05:3.45))),nearLawn=facesGreen&&size>=5.4;
  const pos=(u,y,v=.01)=>[a[0]+(b[0]-a[0])*u+n[0]*v,y,a[1]+(b[1]-a[1])*u+n[1]*v];
  const at=(u,fn,v)=>pos(u,fn(mix(a,b,u)),v),front=(c,m,x,y,w,h,d)=>Q(c,m,pos(x,y,d),pos(x+w,y,d),pos(x+w,y+h,d),pos(x,y+h,d));
  const beam=(c,m,x,y,w,h,d,thk)=>{
   const A=pos(x,y,d),B=pos(x+w,y,d),C=pos(x+w,y+h,d),D=pos(x,y+h,d),E=pos(x,y,d+thk),F=pos(x+w,y,d+thk),G=pos(x+w,y+h,d+thk),H=pos(x,y+h,d+thk);
   Q(c,m,E,F,G,H);Q(scale(c,.75),m,A,E,H,D);Q(scale(c,.85),m,F,B,C,G);
   Q(scale(c,.74),m,A,B,F,E);Q(scale(c,1.04),m,H,G,C,D);
  };
  for(let k=0;k<bayCount;k++){
   const u=k/bayCount,v=(k+1)/bayCount,A=mix(a,b,u),B=mix(a,b,v),M=mix(A,B,.52);
   const yA=plinth(A),yB=plinth(B),hA=Math.max(roofBase(A),yA+.34),hB=Math.max(roofBase(B),yB+.34);
   const wallColor=scale(wall,.967+RNG()*.07);
   Q(wallColor,MAT.stone,pos(u,yA,0),pos(v,yB,0),pos(v,hB,0),pos(u,hA,0));
   Q(stone,MAT.stone,pos(u,yA-.055,.035),pos(v,yB-.055,.035),pos(v,Math.min(hB,yB+.62),.035),pos(u,Math.min(hA,yA+.62),.035));
   const reach=ring===r?(nearLawn?.52:.32):.11;
   Q(scale(roofT,.78),MAT.roof,pos(u,hA-.16,0),pos(v,hB-.16,0),pos(v,hB-.16,reach),pos(u,hA-.16,reach));
   Q(cream,MAT.paint,pos(u,hA-.16,reach),pos(v,hB-.16,reach),pos(v,hB+.025,reach),pos(u,hA+.025,reach));
   Q(roofT,MAT.roof,pos(u,hA+.025,reach),pos(v,hB+.025,reach),pos(v,hB,0),pos(u,hA,0));
   const ground=groundHeight(...M),top=Math.min(hA,hB),shell=top-ground;
   if(size<2.1||shell<1.6)continue;
   const colsHi=nearLawn&&(lodge||suites),x=(k+.5)/bayCount;
   for(let floor=0;floor<(shell>5.78?3:shell>3.76?2:1);floor++){
    const floorY=top-(floor+1)*(floor===0&&shell<3.35?2.14:2.24)+.08;
    if(floorY<ground-.24||floorY+.65>top)continue;
    const terrace=group==='terrace'&&nearLawn&&(floor===0||shell<4.6);
    const openRail=terrace||suites&&(k%4!==2||floor===0)||group==='main'&&(k+floor)%3!==1;
    const high=terrace?1.83:colsHi?(floor===0?1.76:1.56):1.24;
    const w=Math.min(size/bayCount*.72,terrace?3.14:colsHi?2.35:1.57)/size;
    const y=Math.max(ground+.058,floorY+(terrace?.06:colsHi?.19:.36));
    if(y+high>top-.16)continue;
    const variant=RNG(),glass=variant<.27?[.102,.115,.106]:variant<.61?[.135,.173,.166]:[.176,.214,.198];
    const q=.082/size;
    beam(cream,MAT.paint,x-w*.57,y-.08,w*1.14,high+.16,.018,.105);
    front(glass,MAT.glass,x-w*.5,y,w,high,.141);
    if(terrace||w*size>1.8){
     for(const g of [-.167,.167])front(timber,MAT.paint,x+w*g-q*.55,y,q*1.10,high,.157);
    }else front(cream,MAT.paint,x-q*.42,y,q*.84,high,.156);
    front(cream,MAT.paint,x-w*.505,y+high*.72,w*1.01,.047,.157);
    beam(cream,MAT.paint,x-w*.61,y-.1,w*1.22,.10,.018,.22);
    if(colsHi&&openRail){
     const balconyWidth=Math.min((v-u)*.93,w*1.39),depth=terrace?1.10:suites?.89:.69;
     const deckY=y-(terrace?.12:.235);
     if(deckY>ground+.12||terrace){
      const railY=deckY+.83,railX=x-balconyWidth/2;
      beam(terrace?stone:cream,MAT.stone,railX,deckY-.14,balconyWidth,.18,.015,depth);
      beam(iron,MAT.paint,railX,railY,balconyWidth,.054,depth-.08,.078);
      const balusters=Math.max(2,Math.min(9,Math.ceil(balconyWidth*size/.36)));
      for(let f=0;f<=balusters;f++){
       const point=railX+balconyWidth*f/balusters;
       front(iron,MAT.paint,point-.026/size,deckY,.052/size,.85,depth-.04);
       if(f===0||f===balusters)Q(iron,MAT.paint,pos(point,deckY,depth-.11),pos(point,deckY,depth-.04),pos(point,deckY+.85,depth-.04),pos(point,deckY+.85,depth-.11));
      }
      if(!terrace)for(const v of [-1,1]){
       const corner=x+v*balconyWidth*.47;
       beam(iron,MAT.paint,corner-.037/size,railY,.074/size,.061,.159,depth-.194);
      }
     }
     if(terrace){
      const postX=u+.064/size;
      beam(cream,MAT.paint,postX,y-.16,.16/size,high+.23,.08,.91);
      beam(scale(timber,.80),MAT.paint,u,y+high+.06,v-u,.181,.113,.84);
     }
    }else if(!lodge&&variant>.57){
     for(const edge of [x-w*.68,x+w*.53])beam(shade,MAT.paint,edge,y,w*.15,high,.062,.047);
    }
   }
  }
 }
 return true;
}
