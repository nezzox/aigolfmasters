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
   const hand=studio?at(-.697,.78,sign*.282):add(grip,mul(shaft,sign===1?-.039:.051));
   const palm=studio?xAxis:twist(clubSide,shaft,sign===1?1.64:-1.64);
   const wrist=studio?hand:add(hand,mul(palm,.018));
   const pole=add(mul(torsoSide,sign*(sign===1?.34-.13*carry:.72-.17*carry)),
     mul(torsoFront,sign===1?.14+.08*carry-.18*crossOver:-.20-.21*carry+.21*crossOver));
   const eb=joint(sb,wrist,add(pole,mul(up,sign===1?-.66+.16*crossOver:-.55-.18*carry)),.365,.355);
   arms.push({shoulder:sb,elbow:eb,hand,wrist,palm});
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
  hipYaw,chestYaw,hipLine,hipFront,torsoUp,torsoSide,torsoFront,gaze,headSide,headUp,xAxis,f,clubUp,clubSide,clubFace};
}

const armorBase=[.150,.176,.183],seal=[.075,.089,.092],metal=[.56,.63,.64],darkMetal=[.245,.288,.305];
const glow=[.18,.87,.75],lens=[.025,.060,.074];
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
 const width=.185+ts.profile*.0035, depth=.137+ts.trim*.005;
 const carbon=[.042,.057,.070],obsidian=[.025,.038,.057],alloy=[.65,.74,.79],porcelain=mix(ts.hue,[.88,.94,.96],.12);
 // Separate pelvic and thoracic assemblies follow their own rotations. The
 // dark midsection is made from layered flexible ribs instead of a solid block.
 bubble(pelvisF,[0,-.035,.008],[.173,.102,.136],ts.shadow,9,16,.73,'ceramic');
 bubble(pelvisF,[0,.005,.066],[.136,.056,.104],carbon,7,14,.78);
 const spineBase=add(p.hip,mul(p.torsoUp,.071));
 const spineTop=add(p.chest,mul(p.torsoUp,-.176));
 shell(spineBase,spineTop,.106,.093,seal,p.torsoFront,'rubber');
 for(let i=0;i<5;i++){
   const o=lerp(spineBase,spineTop,.15+.17*i);
   const f=[o,p.torsoSide,p.torsoUp,p.torsoFront];
   bubble(f,[0,0,.005],[.104+.005*i,.022,.103+.004*i],i%2===0?carbon:armorBase,5,14,.75,'rubber');
 }
 bubble(torsoF,[0,-.060,-.031],[width*.96,.217,depth*.93],carbon,11,20,.84,'rubber');
 bubble(torsoF,[0,.018,.055],[width*1.04,.178,depth*.68],seal,12,24,.82,'rubber');
 bubble(torsoF,[0,.026,.072],[width,.166,depth*.70],porcelain,16,32,.78,'ceramic');
 for(const sign of [-1,1]){
   const v=sign*(width*.69);
   panel(torsoF,[v,-.060,-depth-.012],[.028,.069,.012],seal,.30,'rubber');
   for(let i=0;i<4;i++)panel(torsoF,[v,-.102+i*.018,-depth-.025],[.019,.0029,.003],darkMetal);
   panel(torsoF,[v,.060,-depth-.016],[.028,.004,.004],glow,.30,'emissive');

 }
 // Fine registration marks and breathing slits are laid directly onto
 // the contour, leaving the porcelain panel as one intact clean shell.
 const panelExp=2/.78;
 const chestFront=(x,y,n=0)=>.072+depth*.70*Math.max(0,
  1-Math.abs(x/width)**panelExp-Math.abs((y-.026)/.166)**panelExp)**(1/panelExp)+n;
 const chestPoint=(x,y,n)=>offset(torsoF,x,y,chestFront(x,y,n));
 for(const side of [-1,1]){
   traced([[.091,.108],[.118,.104],[.136,.089],[.153,.070]]
    .map(([x,y])=>chestPoint(side*x,y,.003)),.0018,mix(ts.shadow,alloy,.32));
   for(let j=0;j<3;j++){
     const x=side*(.097+j*.010),y=-.042-j*.007;
     stem(chestPoint(x,y,.0028),chestPoint(x+side*.012,y+.027,.0026),.0019,.0019,darkMetal,5,'rubber',false);
   }
 }
 const medallion=offset(torsoF,0,.026,.073+depth*.70);
 for(const [a,b,r,c,finish] of [[-.007,.003,.035,seal,'rubber'],[.001,.007,.031,alloy,'metal'],[.006,.010,.025,obsidian,'lacquer'],[.009,.013,.008,glow,'emissive']])
   stem(add(medallion,mul(p.torsoFront,a)),add(medallion,mul(p.torsoFront,b)),r,r,c,16,finish);
 stem(lerp(p.chest,p.neck,.38),p.neck,.059,.050,carbon,12,'rubber');
 for(let j=0;j<3;j++){
   const a=add(p.neck,mul(up,(j-1)*.017)),b=add(a,mul(up,.006));
   stem(a,b,.054-j*.004,.052-j*.004,j===1?darkMetal:seal,12);
 }
 const headF=[p.head,p.headSide,p.headUp,p.gaze];
 const hw=.104+hs.profile*.0038,hh=.132+hs.trim*.004,hd=.119,crest=hs.profile*.002;
 const helmetPower=.86,helmetExp=2/helmetPower;
 bubble(headF,[0,-.004,-.010],[hw,hh,hd],hs.hue,15,28,helmetPower);
 // The piece follows the parent shell through its whole width. A finer
 // curved patch prevents the chord from cutting through the rounded helmet.
 const visor=[];
 const glass=mix(hs.hue,[.033,.061,.096],.64);
 const xyz=(x,y,z)=>offset(headF,x,y,z);
 const direction=(x,y,z)=>unit(offset([[0,0,0],...headF.slice(1)],x,y,z));
 const signed=v=>Math.sign(v)*Math.abs(v)**(helmetExp-1);
 for(let i=0;i<=22;i++){
   const k=i/11-1,m=Math.abs(k),top=.050-.035*m*m+crest,bottom=-.085+.059*m*m,x=k*hw*.84;
   const band=Array.from({length:7},(_,j)=>{
     const y=bottom+(top-bottom)*j/6,a=x/hw,b=(y+.004)/hh;
     const c=Math.max(0,1-Math.abs(a)**helmetExp-Math.abs(b)**helmetExp)**(1/helmetExp);
     return {p:xyz(x,y,-.010+hd*c+.005),n:direction(signed(a)/hw,signed(b)/hh,signed(c)/hd)};
   });
   if(i)for(let j=1;j<band.length;j++){
     const a=visor[i-1],t=j===6?mix(glass,hs.sheen,.09):glass;
     quadSmooth(t,'lacquer',a[j-1],a[j],band[j],band[j-1]);
   }
   visor.push(band);
 }
 for(const sign of [-1,1]){
   const atSide=d=>offset(headF,sign*(hw+d),-.013,-.024);
   stem(atSide(-.025),atSide(.011),.056,.053,seal,18,'rubber');
   stem(atSide(.011),atSide(.017),.051,.049,alloy,20);
   stem(atSide(.017),atSide(.023),.043,.042,darkMetal,18);
   stem(atSide(.023),atSide(.026),.035,.032,lens,18,'lacquer');
   stem(atSide(.026),atSide(.028),.018,.015,hs.shadow,14,'lacquer');
   stem(atSide(.028),atSide(.030),.0035+hs.trim*.001,.0035+hs.trim*.001,glow,10,'emissive');
   traced([[-.020,-.063],[-.039,-.062],[-.058,-.052]].map(([y,z])=>offset(headF,sign*(hw-.019),y,z-.052)),.003,darkMetal);
 }
 if(hs.trim>=2){
   const a=offset(headF,-hw*.51,hh*.8,-.095),b=offset(headF,-hw*.70,hh*.92+hs.trim*.023,-.117);
   stem(a,b,.007,.005,metal,6);
   stem(b,add(b,mul(p.headUp,.010)),.007,.006,glow,6,'emissive');
 }
 const bone=(a,b,hint=p.xAxis)=>{
   const v=unit(sub(b,a)),w=unit(reject(hint,v),p.torsoFront),u=unit(cross(v,w),p.torsoSide);
   return [lerp(a,b,.5),u,v,w];
 };
 const trimArm=mix(as.hue,alloy,.40+.055*as.trim),armShell=mix(as.hue,obsidian,.29);
 const legShell=ls.hue,lightBoot=mix(ls.hue,alloy,.45);
 for(let i=0;i<2;i++){
   const a=p.arms[i], sign=i===0?1:-1;
   const tr=as.trim*.002;
   const u=bone(a.shoulder,a.elbow,unit(add(p.torsoFront,mul(p.torsoSide,sign*1.5))));
   gear(a.shoulder,p.torsoSide,.072,.045);
   stem(lerp(a.shoulder,a.elbow,.05),lerp(a.shoulder,a.elbow,.96),.047,.042,armorBase,10,'rubber');
   bubble(u,[0,-.081,.018],[.076+as.profile*.0018,.116,.070],as.hue,10,16,.76);
   bubble(u,[0,.031,.011],[.055,.111,.051+tr],armShell,8,14,.83);
   traced([[0,-.142,.077],[.016,-.095,.087],[.025,-.054,.084],[.029,-.021,.074]]
     .map(k=>offset(u,...k)),.0030,trimArm);
   const elbowAxis=unit(cross(sub(a.elbow,a.shoulder),sub(a.wrist,a.elbow)),p.torsoSide);
   gear(a.elbow,elbowAxis,.056,.046);
   const v=bone(a.elbow,a.wrist,unit(add(mul(p.torsoSide,sign),mul(p.torsoFront,.43))));
   stem(a.elbow,a.wrist,.039,.027,seal,9,'rubber');
   bubble(v,[0,-.026,.039],[.060+tr,.126,.046+as.profile*.0014],armShell,11,18,.69,'ceramic');
   traced([[.014,-.086,.086],[.023,-.067,.090],[.024,.028,.080],[.014,.055,.073]]
     .map(k=>offset(v,...k)),.0031,trimArm);
   const status=offset(v,.013,-.064,.092),statusEnd=offset(v,.014,-.034,.093);
   stem(status,statusEnd,.0024,.0024,glow,6,'emissive');
   stem(lerp(a.elbow,a.wrist,.83),lerp(a.elbow,a.wrist,.95),.038,.033,darkMetal,12);
   // Both hands physically wrap around the same handle. Keep the four
   // articulated knuckles and opposed thumb guided by the forearm direction.
   const palmAxis=state.studio?unit(sub(a.wrist,a.elbow)):p.shaft;
   const palmFront=state.studio?unit(reject(p.xAxis,palmAxis),p.clubSide):a.palm;
   const across=unit(cross(palmFront,palmAxis),p.clubFace);
   const handF=[a.hand,across,palmAxis,palmFront];
   bubble(handF,[0,.002,.025],[.025,.035,.021],seal,7,12,.72,'rubber');
   bubble(handF,[0,-.001,.040],[.0245,.026,.008],trimArm,6,12,.62,'ceramic');
   for(let finger=0;finger<4;finger++){
     const y=-.024+finger*.0157,r=.022+(finger===3?-.002:0);
     const knuckle=(theta,radius=r)=>offset(handF,sign*Math.sin(theta)*radius,y,Math.cos(theta)*radius);
     const points=[knuckle(.10,.033),knuckle(.74,.033),knuckle(1.47,.026),knuckle(2.35,.025),knuckle(2.94,.024)];
     for(let q=1;q<points.length;q++)stem(points[q-1],points[q],.0078-q*.0007,.007-q*.0007,q===1?trimArm:darkMetal,6,q===1?'ceramic':'metal',q===points.length-1);
   }
   const thumb=[[0,-.020,.039],[-sign*.022,-.032,.024],[-sign*.027,-.027,-.005],[-sign*.015,-.017,-.022]].map(k=>offset(handF,...k));
   traced(thumb,.008,trimArm);
   const leg=p.legs[i],thigh=bone(leg.hip,leg.knee,add(p.xAxis,mul(p.f,sign*.55)));
   gear(leg.hip,p.hipLine,.064,.045);
   stem(leg.hip,leg.knee,.057,.044,armorBase,10,'rubber');
   bubble(thigh,[0,-.038,.023],[.074+ls.profile*.002,.161,.075],legShell,11,16,.70,'ceramic');
   bubble(thigh,[sign*.021,-.011,.070],[.035,.112,.029],mix(ls.hue,alloy,.22),8,12,.69,'ceramic');
   traced([[sign*.037,-.102,.088],[sign*.046,-.016,.091],[sign*.031,.065,.078]].map(k=>offset(thigh,...k)),.003,seal,'rubber');
   const kAxis=unit(cross(sub(leg.knee,leg.hip),sub(leg.ankle,leg.knee)),p.torsoSide);
   gear(leg.knee,kAxis,.068,.053);
   const calf=bone(leg.knee,leg.ankle,add(p.xAxis,mul(p.f,sign*.31)));
   stem(leg.knee,leg.ankle,.050,.038,armorBase,10,'rubber');
   bubble(calf,[0,-.173,.073],[.057,.069,.031],mix(legShell,alloy,.48),8,13,.75,'ceramic');
   bubble(calf,[0,.012,.030],[.062+ls.trim*.004,.163,.052],legShell,11,17,.67,'ceramic');
   bubble(calf,[0,.047,.067],[.042,.104,.024],mix(ls.hue,alloy,.36),8,14,.65,'ceramic');
   for(const side of [-.033,.033]){
     stem(offset(calf,side,-.11,-.041),offset(calf,side,.109,-.051),.013,.009,metal,8);
     stem(offset(calf,side,-.096,-.049),offset(calf,side,.030,-.058),.017,.015,darkMetal,8);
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
 const loft=putter?.025:.135;
 const bladeUp=twist(p.clubUp,p.clubSide,-loft),bladeF=cross(p.clubSide,bladeUp);
 // Put the striking surface at the back skin, not through the ball's center.
 const head=add(p.clubHead,mul(bladeF,-.027));
 const clubF=[head,p.clubSide,bladeUp,bladeF];
 const shaftTip=offset(clubF,-.047,.023,-.021);
 const handleTop=add(p.grip,mul(p.shaft,-.141));
 stem(handleTop,shaftTip,putter?.008:.009,.006,[.34,.40,.45],12);
 stem(handleTop,add(p.grip,mul(p.shaft,.123)),.015,.014,seal,12,'rubber');
 stem(handleTop,add(handleTop,mul(p.shaft,.013)),.014,.014,[.71,.76,.71],12,'ceramic');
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
