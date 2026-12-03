import {height} from './course.mjs';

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
// Wrist directions are keyed independently of the grip: the shaft continues
// to set while the player's center has already started back towards the pin.
const full=[
 [0,[-.464,.940,-.087],[.464,-.883,.011],-.025],
 [.057,[-.468,.934,-.066],[.465,-.873,-.027],-.039],
 [.127,[-.471,.939,-.142],[.455,-.877,-.128],-.11],
 [.241,[-.480,1.023,-.356],[.36,-.63,-.69],-.39],
 [.345,[-.567,1.310,-.510],[.03,.04,-1],-.75],
 [.418,[-.681,1.520,-.500],[-.28,.84,-.39],-.90],
 [.485,[-.782,1.653,-.401],[-.49,.53,.67],-1.07],
 [.518,[-.796,1.665,-.391],[-.55,.47,.70],-1.10],
 [.560,[-.750,1.561,-.464],[-.54,.75,.39],-1.05],
 [.587,[-.693,1.440,-.475],[-.29,.89,-.35],-.94],
 [.620,[-.552,1.236,-.408],[.19,.33,-.92],-.76],
 [.645,[-.484,1.023,-.236],[.43,-.46,-.73],-.32],
 [SWING_IMPACT,[-.492,.916,.023],[.492,-.861,-.023],0],
 [.708,[-.420,1.044,.250],[.45,-.58,.65],.48],
 [.761,[-.540,1.382,.484],[.30,.50,.81],.88],
 [.822,[-.747,1.649,.507],[-.13,.91,.40],1.29],
 [.890,[-.904,1.651,.363],[-.65,.68,-.31],1.82],
 [.952,[-.931,1.595,.291],[-.79,.44,-.48],2.04],
 [1,[-.927,1.576,.289],[-.76,.41,-.49],2.00]
];
const putt=[
 [0,[-.463,.864,-.043],[.463,-.809,-.016],0],
 [.18,[-.470,.866,-.071],[.465,-.807,-.074],-.013],
 [.46,[-.468,.871,-.210],[.466,-.781,-.245],-.040],
 [.52,[-.466,.871,-.224],[.465,-.778,-.263],-.041],
 [SWING_IMPACT,[-.460,.852,-.035],[.460,-.797,.035],0],
 [.87,[-.461,.881,.203],[.460,-.754,.306],.027],
 [1,[-.465,.890,.217],[.460,-.744,.326],.034]
];
const hipKeys=[
 [0,.015,0,0],[.067,-.022,.031,-.010],[.161,.126,-.040,-.010],[.28,.24,-.064,-.021],[.47,.56,-.094,-.046],[.515,.47,-.067,-.050],
 [.571,.16,-.007,-.048],[.617,-.21,.058,-.017],[.67,-.55,.114,.021],
 [.768,-.97,.146,.039],[.89,-1.23,.158,.056],[1,-1.18,.151,.050]
];
const chestKeys=[
 [0,.012,0,0],[.078,.049,-.015,-.017],[.28,.43,-.034,-.012],[.475,1.12,-.111,-.024],[.523,1.18,-.116,-.024],
 [.576,.98,-.096,-.015],[.625,.52,-.046,-.017],[.67,-.13,.050,-.012],
 [.751,-.89,.143,.050],[.86,-1.57,.156,.121],[.936,-1.67,.175,.147],[1,-1.62,.165,.135]
];

// A velocity-clamped cubic fits the poses with continuous acceleration. It
// does not brake x, y and z independently each time a joint changes direction.
function motionCurve(keys,values){
 const times=keys.map(k=>k[0]), rows=keys.map(values),n=rows.length,last=n-1;
 const dt=times.slice(1).map((t,i)=>t-times[i]);
 const second=rows[0].map((_,axis)=>{
   const diag=Array(n), rhs=Array(n);
   for(let i=0;i<n;i++){
     const a=dt[i-1]??0,b=dt[i]??0;
     const previous=a?(rows[i][axis]-rows[i-1][axis])/a:0;
     const next=b?(rows[i+1][axis]-rows[i][axis])/b:0;
     const w=i?a/diag[i-1]:0;
     diag[i]=2*(a+b)-w*a;
     rhs[i]=6*(next-previous)-(i?w*rhs[i-1]:0);
   }
   const out=Array(n);
   for(let i=last;i>=0;i--)out[i]=(rhs[i]-(i<last?dt[i]*out[i+1]:0))/diag[i];
   return out;
 });
 return t=>{
   if(t<=0)return rows[0];
   if(t>=1)return rows[last];
   let i=0;
   while(i<last-1&&t>times[i+1])i++;
   const b=sat((t-times[i])/dt[i]),a=1-b,weight=dt[i]**2/6;
   return rows[i].map((v,j)=>a*v+b*rows[i+1][j]+weight*((a*a*a-a)*second[j][i]+(b*b*b-b)*second[j][i+1]));
 };
}
const smooth=(a,b,t)=>{
 const x=sat((t-a)/(b-a));
 return x*x*x*(x*(x*6-15)+10);
};
const hips=motionCurve(hipKeys,k=>k.slice(1)),chestMotion=motionCurve(chestKeys,k=>k.slice(1));
const balance=motionCurve([
 // Pelvis depth, chest depth, shaft-side shoulder tilt, head counter-rotation.
 [0,0,0,.018,0],[.073,.016,.006,.035,.004],[.241,-.012,-.018,-.13,.027],
 [.475,-.020,-.022,-.237,.061],[.542,-.012,-.007,-.191,.062],[.610,.017,.007,-.041,.033],
 [.67,.037,.014,.142,.006],[.752,.018,-.041,.198,.001],[.84,-.016,-.140,.092,-.008],
 [.923,-.030,-.203,-.038,-.014],[1,-.016,-.186,-.017,-.008]
],k=>k.slice(1));
function joint(a,b,hint,l1,l2){
 const delta=sub(b,a),line=unit(delta,[1,0,0]),reach=length(delta);
 // Actual geometric two-bone solution. The tiny resilience allowance at
 // full extension keeps the elbow stable on very steep or uneven ground.
 const extension=Math.max(1,(reach+.001)/(l1+l2));
 l1*=extension;l2*=extension;
 const d=Math.max(reach,Math.abs(l1-l2)+.001);
 const along=(l1*l1-l2*l2+d*d)/(2*d);
 const h=Math.sqrt(Math.max(0,l1*l1-along*along));
 const pole=unit(sub(hint,mul(line,dot(hint,line))),[0,0,1]);
 return add(add(a,mul(line,along)),mul(pole,h));
}
function reject(v,normal){return sub(v,mul(normal,dot(v,normal)));}
function twist(v,axis,a){
 const c=Math.cos(a);
 return add(add(mul(v,c),mul(cross(axis,v),Math.sin(a))),mul(axis,dot(axis,v)*(1-c)));
}

// Parallel-transport the face around the actual swing path. Reconstructing it
// directly from aim crosses a singularity when the shaft lines up with aim.

function transport(side,a,b){
 const axis=cross(a,b), turning=length(axis);
 return turning<EPS?side:twist(side,mul(axis,1/turning),Math.atan2(turning,dot(a,b)));
}
function clubTrack(keys){
 const impact=keys.find(k=>k[0]===SWING_IMPACT)[2],count=200,mid=Math.round(SWING_IMPACT*count);
 const points=motionCurve(keys,k=>[...k[1],...k[2],k[3]]);
 const shaftAt=t=>unit(points(t).slice(3,6),[0,-1,0]);
 const shafts=Array.from({length:count+1},(_,i)=>shaftAt(i/count));
 const sides=Array(count+1);
 sides[mid]=unit(cross(mul(shafts[mid],-1),[0,0,1]),[1,0,0]);
 for(const step of [-1,1]){
   for(let i=mid+step;i>=0&&i<=count;i+=step)sides[i]=transport(sides[i-step],shafts[i-step],shafts[i]);
 }
 return {impact,count,shafts,sides,points};
}
const driverTrack=clubTrack(full),putterTrack=clubTrack(putt);

export function robotPose({robot,aim,swingProgress=0,swingClub='full',studio=false,groundHeight=height}){
 const t=sat(swingProgress),isPutt=swingClub==='putt';
 // Display distances in local metres without flattening the slope under the feet.
 const f=unit([aim[0]-robot[0],0,aim[1]-robot[1]],[0,0,1]),xAxis=[f[2],0,-f[0]];
 const y0=height(...robot),base=[robot[0],y0,robot[1]];
 const at=(x,y,z)=>add(base,add(mul(xAxis,x),add(mul(up,y),mul(f,z))));
 const vec=v=>add(mul(xAxis,v[0]),add(mul(up,v[1]),mul(f,v[2])));
 const track=isPutt?putterTrack:driverTrack;
 const samplePose=track.points(t);
 const grip=at(samplePose[0],samplePose[1],samplePose[2]);
 const localShaft=unit(samplePose.slice(3,6),[0,-1,0]),shaft=vec(localShaft),shaftLength=length(track.impact);
 const clubHead=add(grip,mul(shaft,shaftLength));
 const clubUp=mul(shaft,-1),sample=Math.round(t*track.count);
 const neutralSide=transport(track.sides[sample],track.shafts[sample],localShaft);
 const clubSide=vec(twist(neutralSide,mul(localShaft,-1),samplePose[6]));
 const clubFace=cross(clubSide,clubUp);
 // The ideal impact is the center of the face; the actual shaft meets the
 // heel of the head. All hand contact points use that same visible shaft.
 const bladeUp=twist(clubUp,clubSide,isPutt?-.025:-.135),bladeF=cross(clubSide,bladeUp);
 const shaftTip=add(clubHead,add(mul(clubSide,-.044),add(mul(bladeUp,.023),mul(bladeF,-.048))));
 const handleAxis=unit(sub(shaftTip,grip),shaft);
 const handleSide=unit(reject(clubSide,handleAxis),clubSide);
 const stroke=samplePose[2]+.043;
 const [hipYaw,hipZ,hipY]=isPutt?[.014,.009*stroke,0]:hips(t);
 const [chestYaw,chestZ,chestY]=isPutt?[.36*stroke,.109*stroke,.007]:chestMotion(t);
 const [hipDepth,chestDepth,shoulderPitch,headCounter]=isPutt?[0,0,.29*stroke,0]:balance(t);
 const hipLine=vec(turn(hipYaw)),chestLine=vec(turn(chestYaw));
 const hip=studio?at(-.77,.91,0):at(-.825+hipDepth,.874+hipY,hipZ);
 const chest=studio?at(-.76,1.395,0):at(-.630+chestDepth,1.348+chestY,chestZ);
 const torsoUp=unit(sub(chest,hip)),hipFront=unit(cross(up,hipLine),xAxis);
 const shoulderLine=unit(add(chestLine,mul(up,shoulderPitch)));
 const torsoSide=unit(reject(shoulderLine,torsoUp),f);
 const torsoFront=unit(cross(torsoUp,torsoSide),xAxis);
 const neck=add(chest,mul(torsoUp,.179));
 const head=add(neck,add(mul(up,.110),add(mul(xAxis,.018),mul(f,headCounter))));
 const tracking=at(.04,.053,.035);
 const eyesDown=unit(sub(tracking,head));
 const lookDelay=isPutt?smooth(.78,1,t)*.34:smooth(.715,1,t);
 const eyesUp=vec([.41,.054,.91]);
 // The neck follows the shot separately from the shoulder turn. Interpolate
 // a rotation, not a straight normalized blend, to avoid a fast head snap.
 const viewAxis=unit(cross(eyesDown,eyesUp),xAxis);
 const gaze=studio?unit(vec([.998,.043,.039])):twist(eyesDown,viewAxis,
  lookDelay*Math.atan2(length(cross(eyesDown,eyesUp)),dot(eyesDown,eyesUp)));
 const headSide=unit(cross(gaze,up),f);
 const headUp=unit(cross(headSide,gaze),up);
 const stance=isPutt?.234:.266, footGround=studio?height:groundHeight;
 const arms=[],legs=[];
 for(const sign of [1,-1]){
   const carry=isPutt||studio?0:smooth(.12,.44,t)*(1-smooth(.53,.70,t));
   const crossOver=isPutt||studio?0:smooth(.686,.86,t);
   // Shoulder blades slide independently as the lead arm crosses the chest,
   // then trade places after release instead of moving as a rigid crossbar.
   const glide=sign===1?.021*carry-.014*crossOver:-.012*carry+.027*crossOver;
   const sb=add(chest,add(mul(torsoSide,sign*(.205-.007*carry)),add(mul(torsoUp,.019+.009*carry),mul(torsoFront,glide))));
   const hand=studio?at(-.697,.78,sign*.282):add(grip,mul(handleAxis,sign===1?-.034:.039));
   const palm=studio?xAxis:twist(handleSide,handleAxis,sign===1?1.54:-1.66);
   const wrist=studio?hand:add(add(hand,mul(palm,.042)),mul(handleAxis,sign===1?-.017:.012));
   const addressAmount=studio?0:isPutt?1:1-.95*smooth(.068,.27,t)*(1-smooth(.60,.662,t))-.85*smooth(.680,.80,t);
   // At address let the elbows hang in front of the ribs instead of flaring
   // sideways. Blend to a more open elbow pole only as the torso is turning.
   const swingPole=add(mul(torsoSide,sign*(sign===1?.34-.13*carry:.72-.17*carry)),
     mul(torsoFront,sign===1?.14+.08*carry-.18*crossOver:-.20-.21*carry+.21*crossOver));
   const quietPole=add(mul(torsoSide,sign*(sign===1?.10:.16)),mul(torsoFront,.63));
   const pole=lerp(swingPole,quietPole,addressAmount);
   const elbow=joint(sb,wrist,add(pole,mul(up,sign===1?-.66+.16*crossOver:-.55-.18*carry)),.350,.346);
   arms.push({shoulder:sb,elbow,hand,wrist,palm});
   const toe=at(studio?-.688:-.674,0,(studio?.189:stance)*sign);
   toe[1]=footGround(toe[0],toe[2])+.055;
   const lift=sign===1||isPutt||studio?0:.224*smooth(.593,.865,t)-.014*smooth(.899,1,t);
   const roll=sign===1||isPutt||studio?0:.548*smooth(.624,.935,t);
   const heel=add(toe,vec([-.229*Math.cos(roll),0,-.229*Math.sin(roll)]));
   heel[1]=footGround(heel[0],heel[2])+.062+lift;
   const ankle=add(lerp(toe,heel,.61),mul(up,.076));
   const socket=add(hip,mul(hipLine,sign*.119));
   const kneeTurn=isPutt||studio?0:(sign===1?.21:.50)*smooth(.58,.88,t);
   const knee=joint(socket,ankle,add(mul(xAxis,1),mul(f,sign*.31+kneeTurn)),.413,.414);
   legs.push({hip:socket,knee,ankle,heel,toe});
 }
 return {grip,shaft,shaftLength,clubHead,hip,chest,neck,head,arms,legs,
  hipYaw,chestYaw,hipLine,hipFront,torsoUp,torsoSide,torsoFront,gaze,headSide,headUp,xAxis,f,clubUp,clubSide,clubFace,bladeUp,bladeF,shaftTip,handleAxis};
}

const armorBase=[.150,.176,.183],seal=[.075,.089,.092],metal=[.56,.63,.64],darkMetal=[.245,.288,.305];
const glow=[.34,.66,.82],lens=[.025,.060,.074];
const mix=(a,b,t)=>lerp(a,b,t);
const hex=(s,fallback)=>/^#[0-9a-f]{6}$/i.test(s??'')?s.slice(1).match(/../g).map(x=>parseInt(x,16)/255):fallback;
const defaults=['#101820','#17232a','#dbe3e6','#293641'];
const keys=['head','arms','torso','legs'];
// Ten deliberately shaped chassis per slot, with five real armor treatments
// layered on those chassis. The full 0–49 index stays stable in saved golfers.
const helmets=[
 // width, height, depth, roundness, brow, visor taper, earpad radius
 [.104,.132,.119,.86,.052,.044,.055], // round pilot
 [.134,.104,.116,.63,.038,.010,.038], // wide wedge
 [.092,.151,.108,1.08,.059,.041,.046], // tall drop
 [.112,.116,.138,.42,.043,.018,.048], // boxed
 [.081,.118,.145,.83,.032,.056,.037], // long beak
 [.144,.121,.100,1.18,.053,.025,.040], // flattened oval
 [.108,.149,.111,.52,.064,.012,.048], // heavy faceted
 [.097,.104,.117,.64,.027,.009,.055], // low recon
 [.127,.135,.124,1.03,.061,.027,.052], // dome
 [.139,.145,.115,.48,.054,.042,.045], // broad armored
];
function style(parts,i){
 const p=Array.isArray(parts)?parts[i]:parts?.[keys[i]];
 const id=Math.max(0,Math.min(49,Number(p?.model)||0))|0;
 const hue=hex(p?.color,hex(defaults[i]));
 return {profile:id%10,trim:Math.floor(id/10),hue,sheen:mix(hue,[.88,.94,.96],.36),shadow:mix(hue,seal,.62)};
}

// Component templates are shared by all poses; the per-frame work is only
// to move the cached points and smooth normals into each articulated frame.
const templates=new Map();
function shellTemplate(r,lat,lon,power){
 const key=[...r.map(v=>v.toFixed(5)),lat,lon,power].join();
 if(templates.has(key))return templates.get(key);
 const exponent=2/power-1;
 const signed=(x,e)=>Math.sign(x)*Math.abs(x)**e;
 const shape=Array.from({length:lat+1},(_,j)=>{
   const h=Math.PI*j/lat;
   return Array.from({length:lon},(_,i)=>{
     const a=Math.PI*2*i/lon,q=[Math.sin(h)*Math.cos(a),Math.cos(h),Math.sin(h)*Math.sin(a)];
     const xyz=q.map(v=>signed(v,power));
     return {p:xyz.map((v,k)=>v*r[k]),n:unit(xyz.map((v,k)=>signed(v,exponent)/r[k]))};
   });
 });
 // Default wearables are reused constantly; don't grow with successive
 // customized robots or very small dimension changes during a swing.
 if(templates.size<256)templates.set(key,shape);
 return shape;
}

export function drawRobot(arr,state,{tri,triSurface}){
 const p=robotPose(state);
 const [hs,as,ts,ls]=[0,1,2,3].map(i=>style(state.parts,i));
 const emit=(c,finish,ps,ns)=>{
   if(triSurface){
     const n=ns?null:unit(cross(sub(ps[1],ps[0]),sub(ps[2],ps[0])));
     triSurface(arr,c,finish,ps,ns??[n,n,n]);
   }else tri(arr,c,...ps);
 };
 const face=(c,a,b,d,e,finish='metal')=>{
   emit(c,finish,[a,b,d]);if(e)emit(c,finish,[a,d,e]);
 };
 const quadSmooth=(c,finish,a,b,d,e)=>{
   emit(c,finish,[a.p,b.p,d.p],[a.n,b.n,d.n]);
   emit(c,finish,[a.p,d.p,e.p],[a.n,d.n,e.n]);
 };
 const offset=([o,u,v,w],a,b,c)=>[o[0]+u[0]*a+v[0]*b+w[0]*c,o[1]+u[1]*a+v[1]*b+w[1]*c,o[2]+u[2]*a+v[2]*b+w[2]*c];
 function chamber(o,u,v,w,x,y,z,c,cut=.28,finish='metal'){
   const f=[o,u,v,w];
   const edge=[
     [-x*(1-cut),-z],[x*(1-cut),-z],[x,-z*(1-cut)],[x,z*(1-cut)],
     [x*(1-cut),z],[-x*(1-cut),z],[-x,z*(1-cut)],[-x,-z*(1-cut)]
   ];
   const rings=[[-y,.79],[-y*.77,1],[y*.77,1],[y,.79]]
      .map(([h,q])=>edge.map(([a,b])=>offset(f,a*q,h,b*q)));
   for(let j=0;j<3;j++)for(let i=0;i<8;i++){
     const n=(i+1)%8,a=rings[j],b=rings[j+1];
     const tone=j===0?mix(c,seal,.23):j===2?mix(c,metal,.09):c;
     face(tone,a[i],a[n],b[n],b[i],finish);
   }
   for(const [j,sign] of [[0,-1],[3,1]]){
     const center=offset(f,0,y*sign,0);
     for(let i=0;i<8;i++)face(sign>0?mix(c,metal,.04):mix(c,seal,.25),center,rings[j][i],rings[j][(i+1)%8],null,finish);
   }
 }
 // Analytic vertex normals keep a highlight continuous across shell facets.
 function bubble(frame,center,radii,color,lat=9,lon=18,square=1,finish='lacquer'){
   const f=[offset(frame,...center),frame[1],frame[2],frame[3]],basis=[[0,0,0],...frame.slice(1)];
   const rings=shellTemplate(radii,lat,lon,square).map(ring=>ring.map(({p,n})=>({
     p:offset(f,p[0],p[1],p[2]),n:offset(basis,n[0],n[1],n[2])
   })));
   for(let j=0;j<lat;j++)for(let i=0;i<lon;i++){
     const n=(i+1)%lon,a=rings[j],b=rings[j+1];
     if(j===0)emit(color,finish,[a[i].p,b[n].p,b[i].p],[a[i].n,b[n].n,b[i].n]);
     else if(j===lat-1)emit(color,finish,[a[i].p,a[n].p,b[i].p],[a[i].n,a[n].n,b[i].n]);
     else quadSmooth(color,finish,a[i],a[n],b[n],b[i]);
   }
 }
 function stem(a,b,ra,rb,c,side=8,finish='metal',closed=true){
   const axis=unit(sub(b,a),up),u=unit(cross(axis,Math.abs(axis[1])>.86?[1,0,0]:up),p.f),v=cross(axis,u);
   const tp=Array.from({length:side},(_,i)=>add(mul(u,Math.cos(i*2*Math.PI/side)),mul(v,Math.sin(i*2*Math.PI/side))));
   const beveled=mul(axis,(ra-rb)/Math.max(.001,length(sub(b,a))));
   const reverse=mul(axis,-1);
   for(let i=0;i<side;i++){
     const j=(i+1)%side,g=tp[i],h=tp[j];
     const pa=add(a,mul(g,ra)),qa=add(a,mul(h,ra)),pb=add(b,mul(g,rb)),qb=add(b,mul(h,rb));
     const gn=unit(add(g,beveled)),hn=unit(add(h,beveled));
     quadSmooth(c,finish,{p:pa,n:gn},{p:qa,n:hn},{p:qb,n:hn},{p:pb,n:gn});
     if(closed){emit(c,finish,[a,pa,qa],[reverse,reverse,reverse]);emit(c,finish,[b,pb,qb],[axis,axis,axis]);}
   }
 }
 function shell(a,b,w,d,c,rollHint=p.xAxis,finish='ceramic'){
   const v=unit(sub(b,a)),u=unit(cross(v,rollHint),p.f),n=cross(v,u);
   bubble([lerp(a,b,.5),u,v,n],[0,0,0],[w,length(sub(a,b))*.62,d],c,8,14,.72,finish);
 }
 function gear(o,axis,r,t){
   const a=add(o,mul(axis,-t)),b=add(o,mul(axis,t));
   stem(a,b,r*.97,r*.97,armorBase,14,'rubber');
   for(const sign of [-1,1]){
     const cap=u=>add(o,mul(axis,sign*(t+u)));
     stem(cap(-.012),cap(.003),r,r*.94,darkMetal,12,'metal',false);
     stem(cap(.003),cap(.008),r*.76,r*.72,metal,12);
     stem(cap(.008),cap(.011),r*.59,r*.51,seal,10,'rubber');
     stem(cap(.011),cap(.017),r*.32,r*.30,metal,8);
   }
 }
 function panel(frame,pos,sz,c,ch=.28,finish='metal'){
   chamber(offset(frame,...pos),frame[1],frame[2],frame[3],...sz,c,ch,finish);
 }
 function traced(points,r,color,finish='metal'){
   for(let i=1;i<points.length;i++)stem(points[i-1],points[i],r,r,color,5,finish,false);
 }
 const torsoF=[p.chest,p.torsoSide,p.torsoUp,p.torsoFront],pelvisF=[p.hip,p.hipLine,up,p.hipFront];
 const carbon=[.042,.057,.070],obsidian=[.025,.038,.057],alloy=[.65,.74,.79],porcelain=mix(ts.hue,[.88,.94,.96],.12);
 // Common waist and neck anchor points let every torso work with every other part.
 bubble(pelvisF,[0,-.035,.008],[.166,.098,.128],ts.shadow,8,14,.73,'ceramic');
 const spineBase=add(p.hip,mul(p.torsoUp,.071));
 const spineTop=add(p.chest,mul(p.torsoUp,-.176));
 shell(spineBase,spineTop,.101,.091,seal,p.torsoFront,'rubber');
 for(let i=0;i<4;i++){
   const f=[lerp(spineBase,spineTop,.16+.22*i),p.torsoSide,p.torsoUp,p.torsoFront];
   bubble(f,[0,0,.005],[.104+.005*i,.022,.103+.004*i],i%2===0?carbon:armorBase,5,12,.75,'rubber');
 }
 bubble(torsoF,[0,-.043,-.021],[.167,.205,.135],carbon,9,16,.82,'rubber');
 bubble(torsoF,[0,.005,.033],[.133,.146,.119],seal,8,14,.75,'rubber');
 const chestPlate=(x,y,z,w,h,d,c=porcelain,sq=.72)=>bubble(torsoF,[x,y,z],[w,h,d],c,9,16,sq,'ceramic');
 const hardChest=(x,y,z,w,h,d,c=porcelain)=>panel(torsoF,[x,y,z],[w,h,d],c,.32,'ceramic');
 switch(ts.profile){
   case 0: chestPlate(0,.026,.072,.191,.166,.096);break;
   case 1:
     hardChest(0,.034,.080,.217,.117,.079);
     hardChest(0,-.104,.070,.137,.037,.057,ts.shadow);
     break;
   case 2:
     for(const side of [-1,1])chestPlate(side*.103,.016,.093,.090,.178,.070,porcelain,.56);
     break;
   case 3:
     hardChest(0,.047,.079,.119,.147,.079);
     for(const side of [-1,1])hardChest(side*.134,.097,.022,.086,.055,.092,porcelain);
     break;
   case 4:
     chestPlate(0,.039,.096,.139,.149,.086,porcelain,1.18);
     for(const side of [-1,1])hardChest(side*.151,-.049,.030,.055,.106,.064,ts.shadow);
     break;
   case 5:
     for(const side of [-1,1])for(let i=0;i<3;i++)
       hardChest(side*(.091+i*.016),.114-i*.067,.075,.096-i*.010,.031,.072,porcelain);
     break;
   case 6:
     hardChest(0,.020,.071,.089,.192,.079);
     for(const side of [-1,1])chestPlate(side*.127,-.043,.061,.071,.134,.069,ts.shadow,.84);
     break;
   case 7:
     hardChest(0,-.059,.110,.174,.104,.075);
     for(const side of [-1,1])chestPlate(side*.131,.089,.050,.066,.094,.084,ts.sheen,.88);
     break;
   case 8:
     chestPlate(0,.073,.072,.189,.111,.083,porcelain,.40);
     chestPlate(0,-.081,.067,.112,.081,.078,ts.shadow,.58);
     break;
   case 9:
     hardChest(-.060,.050,.067,.131,.152,.083);
     for(let i=0;i<3;i++)hardChest(.100+i*.013,.107-i*.078,.058,.081,.032,.081,ts.shadow);
     break;
 }
 // Bolted accessories extend from the shell rather than floating off its surface.
 switch(ts.trim){
   case 0:
     stem(offset(torsoF,0,.035,.119),offset(torsoF,0,.035,.160),.030,.029,seal,14);
     stem(offset(torsoF,0,.035,.158),offset(torsoF,0,.035,.163),.026,.018,alloy,14);
     stem(offset(torsoF,0,.035,.161),offset(torsoF,0,.035,.165),.007,.007,glow,10,'emissive');
     break;
   case 1:
     hardChest(0,.086,.128,.145,.044,.054,ts.shadow);
     hardChest(0,.082,.186,.087,.019,.015,alloy);
     break;
   case 2:
     for(const side of [-1,1]){
       hardChest(side*.116,-.073,.089,.040,.093,.076,ts.shadow);
       hardChest(side*.116,-.067,.169,.022,.079,.016,alloy);
     }
     break;
   case 3:
     hardChest(0,-.116,.122,.110,.057,.058,ts.shadow);
     traced([[-.173,.05,.058],[-.143,-.052,.124],[-.068,-.143,.189],[.068,-.143,.189],[.143,-.052,.124],[.173,.05,.058]]
       .map(k=>offset(torsoF,...k)),.017,alloy);
     break;
   case 4:
     hardChest(-.084,.049,.127,.067,.083,.073,ts.shadow);
     for(let i=0;i<3;i++)hardChest(-.078,.005+i*.037,.205,.048,.009,.010,alloy);
     break;
 }
 stem(lerp(p.chest,p.neck,.38),p.neck,.059,.050,carbon,12,'rubber');
 for(let j=0;j<3;j++){
   const a=add(p.neck,mul(up,(j-1)*.017)),b=add(a,mul(up,.006));
   stem(a,b,.054-j*.004,.052-j*.004,j===1?darkMetal:seal,12);
 }
 const headF=[p.head,p.headSide,p.headUp,p.gaze];
 const [w0,h0,d0,q0,brow,taper,ear]=helmets[hs.profile];
 const hw=w0*[1,.92,1.15,1.03,1.03][hs.trim],hh=h0*[1,1.00,1.10,.86,1.08][hs.trim];
 const hd=d0*[1,.98,.89,1.17,1.08][hs.trim],helmetPower=q0*[1,.94,1.21,.83,.94][hs.trim],helmetExp=2/helmetPower;
 bubble(headF,[0,-.004,-.010],[hw,hh,hd],hs.hue,12+hs.profile%4,24+hs.profile%3*2,helmetPower);
 const visor=[];
 const glass=mix(hs.hue,[.033,.061,.096],.64);
 const xyz=(x,y,z)=>offset(headF,x,y,z);
 const direction=(x,y,z)=>unit(offset([[0,0,0],...headF.slice(1)],x,y,z));
 const signed=v=>Math.sign(v)*Math.abs(v)**(helmetExp-1);
 const visorHalf=.78+(hs.profile%4)*.03,visorDepth=.036+(hs.profile%5)*.010;
 for(let i=0;i<=18;i++){
   const k=i/9-1,m=Math.abs(k),top=brow-taper*m*m,bottom=-visorDepth+taper*.80*m*m,x=k*hw*visorHalf;
   const band=Array.from({length:6},(_,j)=>{
     const y=bottom+(top-bottom)*j/5,a=x/hw,b=(y+.004)/hh;
     const c=Math.max(0,1-Math.abs(a)**helmetExp-Math.abs(b)**helmetExp)**(1/helmetExp);
     return {p:xyz(x,y,-.010+hd*c+.004),n:direction(signed(a)/hw,signed(b)/hh,signed(c)/hd)};
   });
   if(i)for(let j=1;j<band.length;j++){
     const a=visor[i-1],t=j===5?mix(glass,hs.sheen,.12):glass;
     quadSmooth(t,'lacquer',a[j-1],a[j],band[j],band[j-1]);
   }
   visor.push(band);
 }
 for(const sign of [-1,1]){
   const atSide=d=>xyz(sign*(hw+d),-.013,-.024);
   stem(atSide(-.025),atSide(.011),ear,ear*.94,seal,14,'rubber');
   stem(atSide(.011),atSide(.017),ear*.94,ear*.89,alloy,14);
   stem(atSide(.017),atSide(.024),ear*.75,ear*.70,darkMetal,12);
   stem(atSide(.024),atSide(.027),ear*.47,ear*.40,lens,12,'lacquer');
 }
 if(hs.profile===8){
   panel(headF,[0,hh*.81,-hd*.24],[.036,.040,.075],hs.sheen,.48,'ceramic');
 }
 switch(hs.trim){
   case 0: break;
   case 1:
     for(const side of [-1,1])
       panel(headF,[side*hw*.55,hh*.90,-.021],[.023,.062,.081],hs.sheen,.30,'ceramic');
     break;
   case 2:
     stem(xyz(-hw*.40,hh*.68,-hd*.37),xyz(-hw*.70,hh+.132,-hd*.68),.016,.008,alloy,8);
     stem(xyz(-hw*.70,hh+.125,-hd*.68),xyz(-hw*.72,hh+.146,-hd*.70),.011,.010,hs.sheen,8);
     break;
   case 3:
     panel(headF,[0,hh*.57,hd*.80],[hw*.94,.031,.067],hs.sheen,.38,'ceramic');
     break;
   case 4:
     for(const side of [-1,1]){
       stem(xyz(side*hw*.55,-hh*.34,.021),xyz(side*hw*.98,-hh*.55,.079),.031,.020,darkMetal,8);
       stem(xyz(side*hw*.98,-hh*.55,.079),xyz(side*hw*.77,-hh*.72,hd*.97+.036),.020,.016,alloy,8);
     }
     break;
 }
 const bone=(a,b,hint=p.xAxis)=>{
   const v=unit(sub(b,a)),w=unit(reject(hint,v),p.torsoFront),u=unit(cross(v,w),p.torsoSide);
   return [lerp(a,b,.5),u,v,w];
 };
 const trimArm=mix(as.hue,alloy,.40+.055*as.trim),armShell=mix(as.hue,obsidian,.29);
 const legShell=ls.hue,lightBoot=mix(ls.hue,alloy,.45);
 for(let i=0;i<2;i++){
   const a=p.arms[i], sign=i===0?1:-1;
   const u=bone(a.shoulder,a.elbow,unit(add(p.torsoFront,mul(p.torsoSide,sign*1.5))));
   gear(a.shoulder,p.torsoSide,.066,.037);
   stem(lerp(a.shoulder,a.elbow,.05),lerp(a.shoulder,a.elbow,.96),.045,.039,armorBase,10,'rubber');
   const elbowAxis=unit(cross(sub(a.elbow,a.shoulder),sub(a.wrist,a.elbow)),p.torsoSide);
   gear(a.elbow,elbowAxis,.053,.041);
   const v=bone(a.elbow,a.wrist,unit(add(mul(p.torsoSide,sign),mul(p.torsoFront,.43))));
   stem(a.elbow,a.wrist,.037,.025,seal,9,'rubber');
   const armRound=(f,y,z,w,h,d,c=armShell,q=.72)=>bubble(f,[0,y,z],[w,h,d],c,8,14,q,'ceramic');
   const armHard=(f,x,y,z,w,h,d,c=as.hue)=>panel(f,[x,y,z],[w,h,d],c,.30,'ceramic');
   switch(as.profile){
     case 0:
       armRound(u,-.064,.022,.073,.118,.068,as.hue);
       armRound(v,-.017,.027,.057,.127,.053);
       break;
     case 1:
       armHard(u,0,-.076,.023,.078,.099,.063);
       armHard(v,0,-.028,.036,.048,.125,.043,armShell);
       break;
     case 2:
       armRound(u,-.112,.022,.094,.069,.083,as.hue,.88);
       for(const side of [-1,1])armHard(v,side*.037,-.020,.025,.022,.118,.030,trimArm);
       break;
     case 3:
       for(let j=0;j<3;j++)armHard(u,0,-.102+j*.071,.026,.057-j*.005,.032,.054);
       armRound(v,-.031,.057,.083,.087,.038,as.hue,.92);
       break;
     case 4:
       armRound(u,-.039,.014,.050,.127,.052,trimArm,1.04);
       armHard(v,0,-.006,.032,.074,.129,.054);
       armHard(v,0,-.073,.089,.056,.031,.017,as.shadow);
       break;
     case 5:
       for(const side of [-1,1]){
         traced([offset(u,side*.041,-.137,.023),offset(u,side*.060,-.039,.041),offset(u,side*.036,.097,.020)],.017,trimArm);
         armHard(v,side*.044,.006,.029,.026,.086,.038,as.hue);
       }
       armHard(v,0,-.103,.030,.072,.036,.037);
       break;
     case 6:
       armHard(u,sign*.028,-.071,.025,.065,.093,.064);
       for(let j=0;j<3;j++)armRound(v,-.092+j*.076,.039,.065,.041,.045,j%2===0?as.hue:trimArm,.57);
       break;
     case 7:
       armRound(u,-.020,.028,.081,.132,.066,armShell,.49);
       armHard(v,0,-.048,.043,.067,.088,.050);
       armHard(v,0,.063,.045,.040,.026,.034,trimArm);
       break;
     case 8:
       for(let j=0;j<2;j++)armRound(u,-.106+j*.125,.023,.070,.062,.060,j?armShell:as.hue);
       armRound(v,-.028,.021,.081,.116,.061,as.hue,1.17);
       break;
     case 9:
       armHard(u,0,-.087,.040,.085,.067,.068,as.shadow);
       armHard(u,0,.013,.036,.055,.048,.052);
       armHard(v,0,-.014,.042,.053,.111,.069);
       armHard(v,sign*.045,-.046,.048,.048,.044,.058,trimArm);
       break;
   }
   switch(as.trim){
     case 0: break;
     case 1:
       armHard(u,0,-.093,.082,.068,.041,.043,trimArm);
       break;
     case 2:
       armHard(u,0,-.109,.087,.034,.049,.054,as.shadow);
       for(let j=0;j<3;j++)armHard(u,0,-.139+j*.027,.146,.027,.004,.014,trimArm);
       break;
     case 3:
       armHard(v,0,-.054,.070,.047,.063,.049,as.shadow);
       traced([[0,-.116,.081],[.042,-.067,.119],[.042,.016,.105],[0,.049,.069]].map(k=>offset(v,...k)),.011,trimArm);
       break;
     case 4:
       armHard(v,sign*.062,-.015,.057,.051,.076,.043,trimArm);
       armHard(v,sign*.061,.034,.081,.039,.021,.027,as.shadow);
       break;
   }
   stem(lerp(a.elbow,a.wrist,.86),a.wrist,.034,.026,darkMetal,10);
   // The grip is shared by both hands. The leading glove is above the
   // trailing glove; their thumbs point down the shaft instead of outwards.
   const palmAxis=state.studio?unit(sub(a.wrist,a.elbow)):p.handleAxis;
   const palmFront=state.studio?unit(reject(p.xAxis,palmAxis),p.clubSide):a.palm;
   const across=unit(cross(palmFront,palmAxis),p.clubFace);
   const handF=[a.hand,across,palmAxis,palmFront];
   const palmBase=offset(handF,0,i===0?-.009:.010,.027);
   if(!state.studio)stem(a.wrist,palmBase,.021,.022,seal,8,'rubber');
   bubble(handF,[0,0,.026],[.023,.031,.015],seal,7,12,.64,'rubber');
   bubble(handF,[0,0,.034],[.0185,.025,.008],trimArm,6,12,.65,'ceramic');
   for(let finger=0;finger<4;finger++){
     const y=-.021+finger*.014,r=.022+(finger===3?-.002:0);
     const knuckle=(theta,radius=r)=>offset(handF,sign*Math.sin(theta)*radius,y,Math.cos(theta)*radius);
     const points=[knuckle(.12,.029),knuckle(.79,.026),knuckle(1.47,.023),knuckle(2.24,.021),knuckle(2.92,.022)];
     for(let q=1;q<points.length;q++)stem(points[q-1],points[q],.0079-q*.0007,.007-q*.0006,q===1?trimArm:darkMetal,6,q===1?'ceramic':'metal',q===points.length-1);
   }
   const thumb=[[0,-.019,.032],[-sign*.020,-.006,.025],[-sign*.026,.016,.015],[-sign*.021,.035,.008]]
     .map(k=>offset(handF,...k));
   traced(thumb,.0075,trimArm);
   const leg=p.legs[i],thigh=bone(leg.hip,leg.knee,add(p.xAxis,mul(p.f,sign*.55)));
   gear(leg.hip,p.hipLine,.062,.039);
   stem(leg.hip,leg.knee,.057,.043,armorBase,10,'rubber');
   const kAxis=unit(cross(sub(leg.knee,leg.hip),sub(leg.ankle,leg.knee)),p.torsoSide);
   gear(leg.knee,kAxis,.064,.045);
   const calf=bone(leg.knee,leg.ankle,add(p.xAxis,mul(p.f,sign*.31)));
   stem(leg.knee,leg.ankle,.048,.037,armorBase,10,'rubber');
   const legRound=(f,x,y,z,w,h,d,c=legShell,q=.72)=>bubble(f,[x,y,z],[w,h,d],c,9,15,q,'ceramic');
   const legHard=(f,x,y,z,w,h,d,c=legShell)=>panel(f,[x,y,z],[w,h,d],c,.30,'ceramic');
   switch(ls.profile){
     case 0:
       legRound(thigh,0,-.038,.023,.074,.155,.069);
       legRound(calf,0,.012,.030,.062,.151,.056);
       break;
     case 1:
       legHard(thigh,0,-.036,.025,.079,.141,.064);
       legHard(calf,0,.022,.033,.075,.150,.055);
       break;
     case 2:
       legRound(thigh,0,-.080,.025,.098,.110,.081,legShell,.96);
       for(const side of [-1,1])legHard(calf,side*.049,.013,.021,.024,.138,.049,lightBoot);
       break;
     case 3:
       for(let j=0;j<3;j++)legHard(thigh,0,-.131+j*.086,.036,.063,.039,.074);
       legRound(calf,0,-.017,.040,.082,.134,.061,legShell,.49);
       break;
     case 4:
       legRound(thigh,0,-.039,.026,.064,.149,.061,legShell,1.08);
       legHard(calf,0,.018,.036,.093,.134,.064);
       legHard(calf,0,-.082,.099,.066,.038,.017,lightBoot);
       break;
     case 5:
       for(const f of [thigh,calf])for(const side of [-1,1]){
         traced([[side*.047,-.144,.028],[side*.071,-.042,.038],[side*.062,.087,.038],[side*.046,.137,.018]]
           .map(k=>offset(f,...k)),.017,lightBoot);
       }
       legHard(thigh,0,-.123,.013,.072,.037,.062);
       legHard(calf,0,.092,.014,.072,.037,.062);
       break;
     case 6:
       legHard(thigh,sign*.022,-.076,.020,.080,.102,.069);
       for(let j=0;j<3;j++)legRound(calf,0,-.089+j*.082,.033,.069,.044,.054,j%2?lightBoot:legShell,.62);
       break;
     case 7:
       legRound(thigh,0,-.027,.023,.085,.141,.069,legShell,.49);
       legHard(calf,sign*.027,-.034,.041,.070,.104,.060);
       legHard(calf,0,.100,.033,.044,.043,.045,lightBoot);
       break;
     case 8:
       for(let j=0;j<2;j++)legRound(thigh,0,-.107+j*.128,.027,.073,.071,.068,j?lightBoot:legShell);
       legRound(calf,0,.032,.037,.084,.144,.065,legShell,1.05);
       break;
     case 9:
       legHard(thigh,0,-.112,.035,.086,.074,.067);
       legHard(thigh,sign*.013,.002,.033,.058,.052,.059,lightBoot);
       legHard(calf,0,.005,.046,.069,.132,.051);
       legHard(calf,sign*.055,.034,.035,.048,.067,.054,lightBoot);
       break;
   }
   switch(ls.trim){
     case 0: break;
     case 1:
       legHard(thigh,0,-.105,.091,.090,.051,.050,lightBoot);
       break;
     case 2:
       legHard(thigh,0,-.091,.102,.049,.054,.062,ls.shadow);
       for(let j=0;j<3;j++)legHard(thigh,0,-.122+j*.033,.167,.039,.006,.011,lightBoot);
       break;
     case 3:
       legHard(calf,0,-.060,.073,.046,.064,.046,ls.shadow);
       traced([[-.055,.046,.066],[-.050,-.046,.126],[0,-.107,.145],[.050,-.046,.126],[.055,.046,.066]]
         .map(k=>offset(calf,...k)),.013,lightBoot);
       break;
     case 4:
       legHard(calf,sign*.047,.017,.058,.054,.083,.041,lightBoot);
       legHard(calf,sign*.073,.054,.079,.045,.029,.025,ls.shadow);
       break;
   }
   gear(leg.ankle,p.torsoSide,.048,.045);
   const shoe=lerp(leg.heel,leg.toe,.52),shoeF=unit(sub(leg.toe,leg.heel));
   const shoeS=unit(cross(shoeF,up),p.f),shoeUp=unit(cross(shoeS,shoeF),up);
   const foot=[shoe,shoeS,shoeUp,shoeF];
   bubble(foot,[0,-.026,-.010],[.073,.030,.132],seal,8,16,.56,'rubber');
   bubble(foot,[0,.034,-.037],[.068,.043,.098],legShell,9,16,.67,'ceramic');
   bubble(foot,[0,.033,.039],[.071,.032,.081],lightBoot,9,16,.67,'ceramic');
   // The loaded toe plate remains horizontal as the trail heel leaves grass.
   const toeF=unit(reject(shoeF,up),p.xAxis), toeSide=cross(toeF,up);
   const toeFrame=[leg.toe,toeSide,up,toeF];
   bubble(toeFrame,[0,-.029,.013],[.066,.024,.054],seal,7,14,.60,'rubber');
   bubble(toeFrame,[0,.012,.015],[.058,.023,.047],lightBoot,7,14,.70,'ceramic');
   traced([[-.036,.016,.051],[0,.017,.063],[.036,.016,.051]].map(k=>offset(toeFrame,...k)),.0025,ls.sheen);
 }
 if(state.studio)return;
 const putter=state.swingClub==='putt';
 const {bladeUp,bladeF,shaftTip,handleAxis}=p;
 // Put the striking surface at the back skin, not through the ball's center.
 const head=add(p.clubHead,mul(bladeF,-.027));
 const clubF=[head,p.clubSide,bladeUp,bladeF];
 const handleTop=add(p.grip,mul(handleAxis,-.126));
 stem(handleTop,shaftTip,putter?.008:.009,.006,[.34,.40,.45],12);
 stem(handleTop,add(p.grip,mul(handleAxis,.115)),.016,.014,seal,12,'rubber');
 stem(handleTop,add(handleTop,mul(handleAxis,.013)),.014,.014,[.71,.76,.71],12,'ceramic');
 stem(lerp(shaftTip,p.grip,.02),lerp(shaftTip,p.grip,.091),.012,.0095,alloy,9);
 if(putter){
   panel(clubF,[0,-.004,-.027],[.064,.018,.032],obsidian,.49,'lacquer');
   panel(clubF,[0,.017,-.030],[.0024,.003,.0225],alloy);
 }else{
   bubble(clubF,[.003,-.002,-.046],[.070,.033,.049],obsidian,9,16,.74);
   bubble(clubF,[.006,-.013,-.038],[.065,.024,.044],darkMetal,7,14,.76);
 }
 panel(clubF,[0,0,0],[.060,.020,.005],alloy,.30);
 for(let i=0;i<4;i++)panel(clubF,[0,-.010+i*.0068,.0053],[.045,.0007,.0007],seal,.30,'rubber');
}
