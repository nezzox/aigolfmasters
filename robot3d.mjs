import {height,surface} from './course.mjs';

export const SWING_IMPACT=.67;
const EPS=1e-7;
const up=[0,1,0];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const add=(a,b)=>a.map((x,i)=>x+b[i]);
const mul=(a,s)=>a.map(x=>x*s);
const length=a=>Math.hypot(...a);
const unit=(a,fallback=up)=>{const d=length(a);return d>EPS?mul(a,1/d):fallback;};
const lerp=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
const sat=x=>Math.max(0,Math.min(1,x));
const turn=x=>[Math.sin(x),0,Math.cos(x)];

// Keyframes in the stance frame (x towards the ball, z along the target line).
// Head points are guides to the wrist hinge; the actual club is rigid-length.
const full=[
 [0,[-.458,.932,-.068],[0,.055,0]],
 [.105,[-.469,.921,-.093],[-.008,.055,-.09]],
 [.252,[-.479,1.008,-.390],[-.083,.309,-1.00]],
 [.380,[-.607,1.488,-.571],[-.512,1.65,-1.52]],
 [.489,[-.925,1.790,-.477],[-1.172,2.032,.432]],
 [.530,[-.942,1.788,-.458],[-1.172,2.028,.432]],
 [.55,[-.884,1.706,-.502],[-1.255,2.612,-.48]],
 [.572,[-.777,1.566,-.524],[-1.23,2.346,-.85]],
 [.620,[-.558,1.244,-.414],[-.378,1.158,-1.37]],
 [.645,[-.490,1.004,-.295],[-.076,.430,-.97]],
 [SWING_IMPACT,[-.458,.932,-.068],[0,.055,0]],
 [.704,[-.418,1.027,.240],[-.009,.466,.91]],
 [.766,[-.574,1.376,.512],[-.215,1.994,1.225]],
 [.824,[-.811,1.676,.491],[-.960,2.625,.678]],
 [.904,[-.928,1.738,.329],[-1.635,2.215,-.112]],
 [1,[-.909,1.704,.352],[-1.640,2.112,-.139]]
];
const putt=[
 [0,[-.460,.852,-.035],[0,.055,0]],
 [.12,[-.467,.843,-.048],[-.008,.055,-.022]],
 [.44,[-.462,.858,-.221],[-.004,.087,-.425]],
 [.53,[-.459,.859,-.227],[-.006,.095,-.438]],
 [SWING_IMPACT,[-.460,.852,-.035],[0,.055,0]],
 [.86,[-.452,.880,.216],[.002,.129,.474]],
 [1,[-.459,.888,.235],[-.004,.135,.504]]
];
const hipKeys=[
 [0,.015,0,0],[.30,.26,-.072,-.015],[.49,.62,-.11,-.037],[.535,.52,-.087,-.018],
 [.605,.04,.019,.016],[.67,-.49,.100,.022],[.768,-.95,.148,.037],[.91,-1.14,.167,.043],[1,-1.15,.167,.042]
];
const chestKeys=[
 [0,.025,0,0],[.29,.43,-.033,-.006],[.49,1.22,-.113,.011],[.535,1.20,-.111,.012],
 [.584,1.05,-.094,-.004],[.64,.49,-.007,-.021],[.67,.02,.040,-.020],[.739,-.88,.141,.028],
 [.86,-1.53,.168,.111],[1,-1.64,.176,.118]
];

function segment(keys,t){
 let i=0;
 while(i<keys.length-2&&t>keys[i+1][0])i++;
 return [i,sat((t-keys[i][0])/(keys[i+1][0]-keys[i][0]))];
}
// Use monotone component slopes, with flat tangents on direction changes.
function spline(keys,t,v){
 const [i,s]=segment(keys,t), j=i+1, a=v(keys[i]), b=v(keys[j]), dt=keys[j][0]-keys[i][0];
 const slope=(k,n)=>{
  if(k===0||k===keys.length-1)return 0;
  const d0=(v(keys[k])[n]-v(keys[k-1])[n])/(keys[k][0]-keys[k-1][0]);
  const d1=(v(keys[k+1])[n]-v(keys[k])[n])/(keys[k+1][0]-keys[k][0]);
  return d0*d1>0?2*d0*d1/(d0+d1):0;
 };
 const s2=s*s,s3=s2*s;
 return a.map((q,n)=>(2*s3-3*s2+1)*q+(s3-2*s2+s)*dt*slope(i,n)+(-2*s3+3*s2)*b[n]+(s3-s2)*dt*slope(j,n));
}
const smooth=(a,b,t)=>{const s=sat((t-a)/(b-a));return s*s*(3-2*s);};
function elbow(a,b,hint,l1,l2){
 const line=unit(sub(b,a),[1,0,0]),reach=length(sub(b,a));
 const d=Math.min(l1+l2-.001,Math.max(reach,Math.abs(l1-l2)+.001));
 const along=(l1*l1-l2*l2+d*d)/(2*d);
 const height=Math.sqrt(Math.max(0,l1*l1-along*along));
 const pole=unit(sub(hint,mul(line,dot(hint,line))),[0,0,1]);
 return add(lerp(a,b,along/d),mul(pole,height));
}

export function robotPose({robot,aim,swingProgress=0,swingClub='full'}){
 const t=sat(swingProgress),isPutt=swingClub==='putt';
 // Display distances in local metres without flattening the slope under the feet.
 const f=unit([aim[0]-robot[0],0,aim[1]-robot[1]],[0,0,1]),xAxis=[f[2],0,-f[0]];
 const y0=height(...robot),base=[robot[0],y0,robot[1]];
 const at=(x,y,z)=>add(base,add(mul(xAxis,x),add(mul(up,y),mul(f,z))));
 const vec=v=>add(mul(xAxis,v[0]),add(mul(up,v[1]),mul(f,v[2])));
 const key=isPutt?putt:full;
 const grip=at(...spline(key,t,k=>k[1]));
 const hint=at(...spline(key,t,k=>k[2]));
 const shaft=unit(sub(hint,grip),[0,-1,0]),shaftLength=length(sub(key[0][1],key[0][2]));
 const clubHead=add(grip,mul(shaft,shaftLength));
 const [hipYaw,hipZ,hipY]=isPutt?[.014,.016*Math.sin((t-.67)*2),0]:spline(hipKeys,t,k=>k.slice(1));
 const [chestYaw,chestZ,chestY]=isPutt?[.083*Math.sin((t-.67)*4),.048*Math.sin((t-.67)*3),.007]:spline(chestKeys,t,k=>k.slice(1));
 const hipLine=vec(turn(hipYaw)),chestLine=vec(turn(chestYaw));
 const hip=at(-.825,.877+hipY,hipZ),chest=at(-.641-.178*smooth(.70,1,t),1.346+chestY,chestZ);
 const torsoUp=unit(sub(chest,hip)),torsoSide=unit(sub(chestLine,mul(torsoUp,dot(chestLine,torsoUp))),f);
 const torsoFront=unit(cross(torsoUp,torsoSide),xAxis);
 const neck=add(chest,mul(torsoUp,.158));
 const head=add(neck,add(mul(up,.112),mul(xAxis,.033)));
 const gaze=unit(lerp(unit(sub(at(.04,.053,.035),head)),vec([.50,-.015,.82]),smooth(.70,.92,t)));
 const headSide=unit(cross(gaze,up),f);
 const headUp=unit(cross(headSide,gaze),up);
 const stance=isPutt?.234:.266;
 const arms=[],legs=[];
 for(const sign of [1,-1]){
   const sb=add(chest,add(mul(torsoSide,sign*.205),mul(torsoUp,.019)));
   const hand=add(grip,mul(shaft,sign===1?-.039:.051));
   const pole=add(mul(torsoSide,sign*(sign===1?.44:.79)),mul(torsoFront,sign===1?.11:-.22));
   const eb=elbow(sb,hand,add(pole,mul(up,sign===1?-.35:-.42)),.344,.337);
   arms.push({shoulder:sb,elbow:eb,hand});
   const toe=at(-.674,0,stance*sign);
   toe[1]=height(toe[0],toe[2])+.055;
   const lift=sign===1?0:.184*smooth(.57,.84,t)*(isPutt?0:1);
   const roll=sign===1?0:.41*smooth(.62,.95,t)*(isPutt?0:1);
   const heel=add(toe,vec([-.229*Math.cos(roll),0,-.229*Math.sin(roll)]));
   heel[1]=height(heel[0],heel[2])+.062+lift;
   const ankle=add(lerp(toe,heel,.61),mul(up,.076));
   const socket=add(hip,mul(hipLine,sign*.119));
   const knee=elbow(socket,ankle,add(mul(xAxis,1),mul(f,sign*.27)),.405,.402);
   legs.push({hip:socket,knee,ankle,heel,toe});
 }
 return {grip,shaft,shaftLength,clubHead,hip,chest,neck,head,arms,legs,
  hipYaw,chestYaw,torsoUp,torsoSide,torsoFront,gaze,headSide,headUp,xAxis,f};
}

const armorBase=[.150,.176,.183],seal=[.075,.089,.092],metal=[.56,.63,.64],darkMetal=[.245,.288,.305];
const glow=[.25,1.37,1.09],lens=[.054,.129,.143];
const mix=(a,b,t)=>lerp(a,b,t);
const hex=(s,fallback)=>/^#[0-9a-f]{6}$/i.test(s??'')?s.slice(1).match(/../g).map(x=>parseInt(x,16)/255):fallback;
const defaults=['#101820','#17232a','#dbe3e6','#293641'];
const keys=['head','arms','torso','legs'];
function style(parts,i){
 const p=Array.isArray(parts)?parts[i]:parts?.[keys[i]];
 const id=Math.max(0,Math.min(49,Number(p?.model)||0))|0;
 const hue=hex(p?.color,hex(defaults[i]));
 return {profile:id%10,trim:Math.floor(id/10),hue,sheen:mix(hue,[.88,.94,.96],.36),shadow:mix(hue,seal,.62)};
}

export function drawRobot(arr,state,{tri}){
 const p=robotPose(state);
 const [hs,as,ts,ls]=[0,1,2,3].map(i=>style(state.parts,i));
 const face=(c,a,b,d,e)=>{tri(arr,c,a,b,d);if(e)tri(arr,c,a,d,e);};
 const offset=(frame,du,dv,dw)=>add(frame[0],add(mul(frame[1],du),add(mul(frame[2],dv),mul(frame[3],dw))));
 function chamber(o,u,v,w,x,y,z,c,cut=.28){
   const f=[o,u,v,w];
   const edge=[
     [-x*(1-cut),-z],[x*(1-cut),-z],[x,-z*(1-cut)],[x,z*(1-cut)],
     [x*(1-cut),z],[-x*(1-cut),z],[-x,z*(1-cut)],[-x,-z*(1-cut)]
   ];
   const rings=[[-y,.79],[-y*.77,1],[y*.77,1],[y,.79]]
      .map(([h,s])=>edge.map(([a,b])=>offset(f,a*s,h,b*s)));
   for(let j=0;j<3;j++)for(let i=0;i<8;i++){
     const n=(i+1)%8,a=rings[j],b=rings[j+1];
     const tone=j===0?mix(c,seal,.23):j===2?mix(c,metal,.09):c;
     face(tone,a[i],a[n],b[n],b[i]);
   }
   for(const [j,sign] of [[0,-1],[3,1]]){
     const center=offset(f,0,y*sign,0);
     for(let i=0;i<8;i++)face(sign>0?mix(c,metal,.04):mix(c,seal,.25),center,rings[j][i],rings[j][(i+1)%8]);
   }
 }
 // Rounded enamel surfaces, in contrast to the machined joint housings.
 function bubble(frame,center,radii,color,lat=9,lon=18,square=1){
   const f=[offset(frame,...center),frame[1],frame[2],frame[3]];
   const power=v=>Math.sign(v)*Math.abs(v)**square;
   const rings=Array.from({length:lat+1},(_,j)=>{
     const h=Math.PI*j/lat;
     return Array.from({length:lon},(_,i)=>{
       const a=Math.PI*2*i/lon;
       return offset(f,radii[0]*power(Math.sin(h)*Math.cos(a)),radii[1]*power(Math.cos(h)),radii[2]*power(Math.sin(h)*Math.sin(a)));
     });
   });
   for(let j=0;j<lat;j++)for(let i=0;i<lon;i++){
     const n=(i+1)%lon,a=rings[j],b=rings[j+1];
     if(j===0)face(color,a[i],b[n],b[i]);
     else if(j===lat-1)face(color,a[i],a[n],b[i]);
     else face(color,a[i],a[n],b[n],b[i]);
   }
 }
 function stem(a,b,ra,rb,c,side=8){
   const ax=unit(sub(b,a),up),u=unit(cross(ax,Math.abs(ax[1])>.86?[1,0,0]:up),p.f),v=cross(ax,u);
   const tp=Array.from({length:side},(_,i)=>add(mul(u,Math.cos(i*2*Math.PI/side)),mul(v,Math.sin(i*2*Math.PI/side))));
   for(let i=0;i<side;i++){
     const j=(i+1)%side,g=tp[i],h=tp[j];
     const pa=add(a,mul(g,ra)),qa=add(a,mul(h,ra)),pb=add(b,mul(g,rb)),qb=add(b,mul(h,rb));
     face(c,pa,qa,qb,pb);face(c,a,pa,qa);face(c,b,pb,qb);
   }
 }
 function capsule(a,b,w,d,c,rollHint=p.xAxis){
   const v=unit(sub(b,a)),u=unit(cross(v,rollHint),p.f),n=cross(v,u);
   chamber(lerp(a,b,.5),u,v,n,w,length(sub(a,b))*.50,d,c,.38);
   return n;
 }
 function gear(o,axis,r,t){
   const a=add(o,mul(axis,-t)),b=add(o,mul(axis,t));
   stem(a,b,r,r,armorBase);
   for(const sign of [-1,1]){
     const inner=add(o,mul(axis,sign*(t-.008))),outer=add(o,mul(axis,sign*(t+.010)));
     stem(inner,outer,r*.66,r*.68,metal);
     stem(outer,add(outer,mul(axis,sign*.004)),r*.39,r*.32,seal,6);
   }
 }
 function panel(frame,pos,sz,c,ch=.28){
   chamber(offset(frame,...pos),frame[1],frame[2],frame[3],...sz,c,ch);
 }
 const torsoF=[p.chest,p.torsoSide,p.torsoUp,p.torsoFront];
 const width=.181+ts.profile*.004, depth=.141+ts.trim*.005;
 const carbon=[.065,.085,.097],obsidian=[.049,.066,.079],alloy=[.70,.77,.79];
 // Rounded waist bites into the white armor, leaving a separate polished rib
 // cage and a narrow flexible belly between pelvis and upper body.
 bubble(torsoF,[0,-.344,.002],[.117,.210,.108],carbon,9,16,.91);
 bubble(torsoF,[0,-.421,.012],[.153,.103,.119],ts.shadow,8,16,.87);
 bubble(torsoF,[0,-.069,-.010],[width,.254,depth],carbon,11,20,.89);
 bubble(torsoF,[0,.016,.051],[width*1.03,.187,depth*.77],ts.hue,12,22,.86);
 bubble(torsoF,[0,-.152,-.036],[.104,.126,.133],carbon,8,16);
 for(const sign of [-1,1]){
   const v=sign*(width*.69);
   panel(torsoF,[v,-.066,-depth-.008],[.026,.080,.012],seal,.30);
   for(let i=0;i<3+(ts.trim%3);i++)panel(torsoF,[v,-.115+i*.018,-depth-.019],[.020,.003,.004],metal);
   panel(torsoF,[v,.090,-depth+.006],[.028,.004,.004],glow);
 }
 const medallion=offset(torsoF,0,.019,.051+depth*.77);
 for(const [a,b,r,c] of [[-.007,.003,.043,seal],[.001,.006,.035,alloy],[.006,.010,.030,obsidian],[.009,.013,.012,glow]])
   stem(add(medallion,mul(p.torsoFront,a)),add(medallion,mul(p.torsoFront,b)),r,r,c,16);
 stem(lerp(p.chest,p.neck,.38),p.neck,.060,.052,carbon);
 stem(p.neck,add(p.neck,mul(up,.042)),.054,.041,metal);
 const headF=[p.head,p.headSide,p.headUp,p.gaze];
 const hw=.098+hs.profile*.005,hh=.140+hs.trim*.004,hd=.113;
 bubble(headF,[0,-.004,-.011],[hw,hh,hd],hs.hue,14,24,.87);
 // The smoked continuous faceplate follows the lower curvature, instead of
 // looking like a flat screen screwed on top of a rectangular head.
 bubble(headF,[0,-.016,.031],[hw*.86,hh*.81,hd*.77],mix(hs.hue,obsidian,.77),13,24,.87);
 for(const sign of [-1,1]){
   const atSide=d=>offset(headF,sign*(hw+d),-.015,-.020);
   stem(atSide(-.025),atSide(.015),.052,.049,darkMetal,16);
   stem(atSide(.015),atSide(.019),.048,.046,alloy,18);
   stem(atSide(.019),atSide(.024),.042,.039,lens,18);
   stem(atSide(.024),atSide(.026),.025,.024,hs.shadow,14);
   const accent=hs.trim*.002;
   stem(atSide(.026),atSide(.028),.008+accent,.008+accent,glow,10);
 }
 if(hs.trim>=2){
   const a=offset(headF,-hw*.51,hh*.8,-.095),b=offset(headF,-hw*.70,hh*.92+hs.trim*.023,-.117);
   stem(a,b,.008,.006,metal,6);
   stem(b,add(b,mul(up,.012)),.008,.007,glow,6);
 }
 for(let i=0;i<2;i++){
   const a=p.arms[i], sign=i===0?1:-1;
   const tr=as.trim*.002;
   gear(a.shoulder,p.torsoSide,.083,.047);
   const axisUpper=unit(sub(a.elbow,a.shoulder)), uUpper=unit(cross(axisUpper,p.torsoFront),p.torsoSide);
   const upper=[lerp(a.shoulder,a.elbow,.24),uUpper,axisUpper,cross(uUpper,axisUpper)];
   bubble(upper,[0,0,0],[.078+as.profile*.0022,.128,.077],mix(as.hue,obsidian,.33),10,16,.90);
   stem(lerp(a.shoulder,a.elbow,.22),lerp(a.shoulder,a.elbow,.91),.046,.041,armorBase);
   bubble(upper,[0,.087,0],[.062,.085,.065+tr],as.hue,8,14,.91);
   const axis=unit(cross(sub(a.elbow,a.shoulder),sub(a.hand,a.elbow)),p.torsoSide);
   gear(a.elbow,axis,.055,.043);
   stem(a.elbow,a.hand,.041,.028,armorBase);
   const coverStart=lerp(a.elbow,a.hand,.20),coverEnd=lerp(a.elbow,a.hand,.76);
   const side=capsule(coverStart,coverEnd,.066+tr,.050+as.profile*.0018,mix(as.hue,obsidian,.30));
   const b0=add(coverStart,mul(side,.040)),b1=add(coverEnd,mul(side,.041));
   stem(lerp(b0,b1,.32),lerp(b0,b1,.81),.007,.006,glow,5);
   const handAxis=unit(sub(a.hand,a.elbow));
   const handSide=unit(cross(handAxis,p.shaft),p.xAxis),handFront=cross(handSide,handAxis);
   chamber(a.hand,handSide,p.shaft,unit(cross(handSide,p.shaft),handFront),.033,.036,.035,darkMetal,.45);
   stem(add(a.hand,mul(handSide,sign*.033)),add(a.hand,mul(handSide,sign*.035)),.023,.022,as.sheen,7);
   const leg=p.legs[i];
   gear(leg.hip,p.torsoSide,.066,.049);
   stem(leg.hip,leg.knee,.057,.048,armorBase);
   capsule(lerp(leg.hip,leg.knee,.11),lerp(leg.hip,leg.knee,.84),.086+ls.profile*.002,.092,ls.hue);
   const kAxis=unit(cross(sub(leg.knee,leg.hip),sub(leg.ankle,leg.knee)),p.torsoSide);
   gear(leg.knee,kAxis,.068,.060);
   stem(leg.knee,leg.ankle,.055,.039,armorBase);
   const guardTop=lerp(leg.knee,leg.ankle,.22),guardBottom=lerp(leg.knee,leg.ankle,.84);
   const shin=capsule(guardTop,guardBottom,.075,.069+ls.trim*.004,ls.sheen);
   const piston=mul(shin,-.055);
   stem(add(lerp(guardTop,guardBottom,.28),piston),add(guardBottom,piston),.014,.011,metal,6);
   gear(leg.ankle,p.torsoSide,.048,.045);
   const shoe=lerp(leg.heel,leg.toe,.52),shoeF=unit(sub(leg.toe,leg.heel));
   const shoeS=unit(cross(shoeF,up),p.f),shoeUp=unit(cross(shoeS,shoeF),up);
   chamber(shoe,shoeS,shoeUp,shoeF,.081,.027,.154,seal,.33);
   chamber(add(shoe,mul(shoeUp,.047)),shoeS,shoeUp,shoeF,.074,.035,.128,ls.shadow,.45);
   chamber(add(leg.toe,mul(shoeUp,.043)),shoeS,shoeUp,shoeF,.061,.024,.063,ls.sheen,.4);
   const strip=add(leg.toe,add(mul(shoeUp,.036),mul(shoeF,.063)));
   chamber(strip,shoeS,shoeUp,shoeF,.042,.005,.006,glow,.5);
 }
 const shaftTip=add(p.clubHead,mul(p.f,-.037));
 const handleTop=add(p.grip,mul(p.shaft,-.141));
 stem(handleTop,shaftTip,state.swingClub==='putt'?.008:.009,.006,metal);
 stem(handleTop,add(p.grip,mul(p.shaft,.123)),.015,.014,seal);
 stem(handleTop,add(handleTop,mul(p.shaft,.013)),.014,.014,glow);
 // The hitting face is tangent to the shot line as the sole crosses the ball.
 const bladeUp=unit(lerp(up,mul(p.shaft,-1),.28));
 const bladeSide=unit(cross(bladeUp,p.f),p.xAxis);
 const bladeF=unit(cross(bladeSide,bladeUp),p.f);
 const head=add(p.clubHead,mul(bladeF,-.038));
 const putter=state.swingClub==='putt';
 if(putter)chamber(head,bladeSide,bladeUp,bladeF,.064,.020,.032,seal,.46);
 else bubble([head,bladeSide,bladeUp,bladeF],[0,0,-.013],[.073,.035,.059],obsidian,7,10,.88);
 chamber(add(head,mul(bladeF,putter?.024:.036)),bladeSide,bladeUp,bladeF,.059,.022,.005,metal,.35);
 // Small divot only for a full shot on turf, not a driver clipped off a tee.
 const elapsed=(state.swingProgress-SWING_IMPACT)*2.45;
 if(!putter&&state.phase==='flight'&&elapsed>0&&elapsed<.54&&['fairway','rough','heavy'].includes(surface(...state.robot))){
   const [x,z]=state.robot;
   const dirt=[.24,.19,.085],blade=[.27,.34,.12];
   for(let i=0;i<13;i++){
     const a=((i*43)%17-8)/8,b=((i*19+3)%14+2)/16;
     const h=elapsed*(1.12+b*2.9)-elapsed*elapsed*(4.9+b*1.3);
     if(h<=0)continue;
     const local=add([x,height(x,z)+h,z],add(mul(p.f,elapsed*(2.5+b*5)),mul(p.xAxis,elapsed*a*.9)));
     const tip=add(local,add(mul(up,.029+Math.sin(elapsed*31+i)*.021),mul(p.f,.060*b)));
     face(i%3===0?dirt:blade,local,tip,add(local,mul(p.xAxis,.017+a*.005)));
   }
 }
}
