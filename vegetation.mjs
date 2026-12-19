const TAU=Math.PI*2;
const mix=(a,b,t)=>a+(b-a)*t;
const limit=(n,a,b)=>Math.max(a,Math.min(b,n));
const random=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296;};

/** Texture variants are in four padded columns of either current material
 * half, within the existing leaf shader UV layout. Vertical UVs are untouched
 * so the established wind anchoring and shadow silhouettes remain aligned. */
export function crownUV(variant,edge){
 return (limit(variant|0,0,3)+limit(edge,0,1))*.25;
}
export function treeFinish(kind,seed){
 const p=random((seed|0)^0x6a264a13),a=p(),b=p(),c=p();
 const crown=kind==='gum'?a<.87?1:0:
  kind==='oak'||kind==='sycamore'||kind==='live-oak'?a<.78?0:a<.93?2:3:
  kind==='cork-oak'?a<.82?2:0:kind==='hawthorn'?a<.76?3:2:
  kind==='pine'?a<.53?0:a<.84?2:3:kind==='cypress'?a<.84?1:2:0;
 const tint=(kind==='gum'?.94:1)*(.87+b*.255);
 return {crown,tint,bark:.86+c*.29,width:.83+a*.17};
}
export function regionalUnderstory(code,wetEdge,wood,roll){
 if(code===1||code===16)return roll<.76?'fescue':'grass'; // Low dry tufts, no continuous forest floor.
 if(wetEdge)return roll<.67?'grass':roll<.89?'leaf':'fescue';
 if(code===8)return roll<.34?'heather':roll<.53?'gorse':roll<.77?'grass':'fescue';
 if(code===2||code===9||code===11)return roll<.27?'heather':roll<.48?'leaf':roll<.74?'fescue':'grass';
 if(code===10)return roll<.37?'leaf':roll<.48?'gorse':roll<.79?'fescue':'grass';
 if(code===6)return roll<.15?'leaf':roll<.76?'fescue':'grass';
 if(wood||code===4||code===5)return roll<.64?'leaf':roll<.88?'grass':'fescue';
 return roll<.40?'leaf':roll<.75?'grass':'fescue';
}

const minus=(a,b)=>a.map((v,i)=>v-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>a.map(v=>v/(Math.hypot(...a)||1));

// Loft a single connected tube through the control rings rather than placing
// a stack of disconnected cones. A transported frame avoids sudden twists.
// Bark normals travel in the existing color slots (material 26 only), so
// neither the foliage vertex stride nor the shadow buffer gets bigger.
export function roundedTimber(out,material,stations,color,sides,{seed=0,flare=0,knurl=.036}={}){
 const r=random(seed^0x04ab917d),az=r()*TAU,oval=.94+r()*.12,rings=[];
 let radial;
 for(let j=0;j<stations.length;j++){
  const [p,radius]=stations[j],lo=stations[Math.max(0,j-1)],hi=stations[Math.min(stations.length-1,j+1)];
  const dir=unit(minus(hi[0],lo[0]));
  const guess=radial??cross(dir,Math.abs(dir[1])>.93?[1,0,0]:[0,1,0]);
  radial=unit(guess.map((v,k)=>v-dot(guess,dir)*dir[k]));
  const other=cross(dir,radial);
  const t=j/(stations.length-1),slope=(hi[1]-lo[1])/Math.max(.01,Math.hypot(...minus(hi[0],lo[0])));
  rings.push(Array.from({length:sides},(_,i)=>{
   const a=i*TAU/sides+az,u=Math.cos(a),v=Math.sin(a);
   const wobble=1+knurl*Math.cos(3*a+1.8*t)+flare*Math.pow(1-t,3)*Math.max(0,Math.sin(4*a+.7));
   const n=unit(radial.map((q,k)=>u*q+v*other[k]/oval-slope*dir[k]));
   const point=p.map((q,k)=>q+radius*wobble*(u*radial[k]+v*other[k]*oval));
   // Leave a margin either side of the fractional channel for float32.
   const rgb=color.map((c,k)=>2+(Math.floor(limit(c,0,1)*255)+.50+n[k]*.375)/256);
   return [point,rgb];
  }));
 }
 // Each corner carries a different normal, so write the same packed
 // position/color/material format as the ordinary world builders.
 for(let j=1;j<rings.length;j++)for(let i=0;i<sides;i++){
  const k=(i+1)%sides,a=rings[j-1][i],b=rings[j-1][k],c=rings[j][k],d=rings[j][i];
  for(const [p,n] of [a,b,c,a,c,d])out.push(...p,...n,material);
 }
}

export function crownHabit(kind,seed){
 const r=random((seed|0)^0x58ab9173),a=r(),b=r(),c=r(),d=r(),e=r();
 // Similar overall envelopes, with very different split silhouettes.
 const width=kind==='cypress' ? 1.07+.22*a:kind==='pine' ? .86+.28*a:kind==='gum' ? .90+.22*a:1+.18*a;
 const tall=kind==='gum'?.96+.26*b:kind==='cypress'?.71+.22*b:kind==='pine'?.91+.26*b:.77+.34*b;
 const palette=kind==='birch'?[.77,.76,.696]:kind==='gum'?[.59,.57,.46]:kind==='pine'?[.37,.28,.21]:kind==='cypress'?[.34,.30,.24]:
   kind==='palm'?[.45,.36,.25]:kind==='sycamore'?[.43,.414,.36]:kind==='cork-oak'?[.312,.259,.196]:[.36,.326,.248];
 return {width,tall,bias:(c-.5)*.34,turn:d*TAU,fork:e<.48?1:-1,bark:palette.map((v,i)=>v*(.90+.19*a)+.014*(c-.5)*(i===0?1:-1))};
}

// Small, clumped beds, not another full foliage population. Candidate
// centres and plant footprints must both stay outside maintained surfaces.
export function understoryBeds(route,seed,region,allowed){
 const r=random((seed|0)^0x72ae8635),arid=region===1,entries=[];
 const randomPatch=(x,z)=>Math.sin(x*.17+z*.074)*.54+Math.cos(z*.127-x*.054)*.46;
 for(let k=1;k<route.length;k++){
  const [x0,z0]=route[k-1],[x1,z1]=route[k],dx=x1-x0,dz=z1-z0,d=Math.hypot(dx,dz);
  if(d<1)continue;
  const n=Math.max(2,Math.min(32,Math.ceil(d/10)));
  for(let i=0;i<n;i++)for(const side of [-1,1]){
   const t=(i+.18+.60*r())/n,baseX=mix(x0,x1,t),baseZ=mix(z0,z1,t),span=arid?45:37;
   for(let j=0;j<4;j++){
    const edge=(arid?19:14)+r()*span,x=baseX+side*dz/d*edge,z=baseZ-side*dx/d*edge;
    if(randomPatch(x,z)<-.42||!allowed(x,z,1.35))continue;
    const spread=.65+r()*(arid?1.06:2.55),amount=arid?4+Math.floor(r()*3):8+Math.floor(r()*7);
    const v=r(),kind=region===8?(v<.35?'gorse':v<.63?'heather':'fescue'):
      arid?'fescue':region===9||region===10||region===11?(v<.37?'gorse':v<.60?'heather':'leaf'):
      region===3&&v>.66?'grass':v>.74?'fescue':'leaf';
    const high=kind==='gorse'?.83:kind==='leaf'?1.0:kind==='grass'?.58:.53;
    for(let k=0;k<amount;k++){
     const a=r()*TAU,s=Math.sqrt(r())*spread,fx=x+Math.cos(a)*s,fz=z+Math.sin(a)*s;
     const h=high*(.39+r()*.77)*(1-.32*s/spread),w=h*(.38+r()*.20);
     if(allowed(fx,fz,w*1.35))entries.push({x:fx,z:fz,h,w,a,tone:.36+r()*.34,kind});
    }
    break;
   }
  }
 }
 return entries.slice(0,940);
}

// Keep existing plant beds plus two independently scattered layers. The
// underlying footprint guard is identical for all three layers.
export function denseUnderstoryBeds(route,seed,region,allowed){
 const base=understoryBeds(route,seed,region,allowed);
 if(region===1)return base; // Dry sand and desert retain their natural gaps.
 return base.concat(understoryBeds(route,seed^5436971,region,allowed),
   understoryBeds(route,seed^14387384,region,allowed));
}

// One connected scaffold for each species. Forks originate inside their
// parent limb and end inside an overlapping lobe, rather than exposing bare
// poles with independently suspended foliage. All dimensions scale with H.
export function grownCrown(out,timber,foliage,track,H,R,kind,seed,detail=1){
 const r=random(seed^0x2d844fb1),habit=crownHabit(kind,seed),finish=treeFinish(kind,seed);
 const pine=kind==='pine',gum=kind==='gum',cypress=kind==='cypress',small=kind==='hawthorn'||kind==='cork-oak';
 const cap=pine?.985:cypress?.83:gum?.866:.80;
 const theta=r()*TAU, reach=(pine?.28:cypress?.36:small?.36:gum?.29:.345)*H*habit.width;
 const bark=habit.bark;
 const at=(p,a,lift,yaw)=>[p[0]+Math.cos(a)*lift,p[1]+yaw,p[2]+Math.sin(a)*lift];
 const join=(p,q,t)=>p.map((v,i)=>mix(v,q[i],t));
 const stations=detail===2?7:detail===1?5:4;
 const trunk=Array.from({length:stations},(_,i)=>{
  const t=i/(stations-1);
  return [track(mix(-.035,cap,t)),R*(.028+.89*(1-t)**1.02+.27*Math.exp(-t*18))];
 });
 roundedTimber(out,timber,trunk,bark,detail===2?12:detail===1?8:6,{seed,flare:gum?.07:.17});
 // Layer differently tilted sprays through the branch tip. A single
 // large cross reads as flat cardboard on a low shot camera; alternating
 // open and denser fans keep irregular, breathing gaps at play distance.
 function lobe(p,a,w,h,tone,index,count){
  const rr=random(seed^Math.imul(index+19,417731));
  for(let i=0;i<count;i++){
   const layered=detail>0&&count>1;
   const yaw=a+(i===0?-.41:i===1?1.26:2.52)+(rr()-.5)*(layered?.69:.49);
   const ux=Math.cos(yaw),uz=Math.sin(yaw),vx=-uz,vz=ux;
   const ww=w*(layered?(i===0?.91:i===1?.71:.73):(i?.84:1))*(.87+rr()*.24);
   const hh=h*(layered?(i===0?.88:i===1?.87:.65):(i?.89:1));
   const depth=layered?(i===0?-.21:i===1?.28:.12):(i===0?-.13:.12);
   const cx=p[0]+vx*ww*depth+ux*w*(layered&&i===1?.18:0);
   const cz=p[2]+vz*ww*depth+uz*w*(layered&&i===1?.18:0);
   const cy=p[1]+h*(layered?(i===0?-.055:i===1?.18:.30):(i===2?.22:0));
   const slope=(rr()-.50)*(layered?.46:.29),lean=layered?
    (i===0?1.30:i===1?.70:1.04)*(pine?1.10:gum?.81:1):
    i===0?.89:i===1?1.18:.57;
   const point=(u,v,bend)=>[cx+ux*u*ww+vx*(v*lean+bend)*hh,cy+hh*(v+u*slope-bend*.42),cz+uz*u*ww+vz*(v*lean+bend)*hh];
   // Give both halves a curved spine. The hinge bends with the twig, not
   // independently on the wind, since all vertices retain tree ownership.
   const swing=layered?(i%2===0?.12:-.14):0;
   const A=point(-1,-.60,-.04),B=point(1,-.57,.06),C=point(.88,.52,-.08+swing),D=point(-.83,.56,.05-swing),E=point(.04,-.015,layered?.26:.18);
   const variant=(finish.crown+Number(i>0&&rr()<.21))%4,mirror=Number(rr()<.5);
   const lo=crownUV(variant,mirror),hi=crownUV(variant,1-mirror),mid=(lo+hi)*.5;
   const light=tone*(.87+.22*rr()), vert=(pt,u,v,k)=>out.push(...pt,u,v,light*k,foliage);
   const corners=[[A,lo,1,.77],[B,hi,1,.83],[C,hi,0,1.08],[D,lo,0,1.02]];
   for(let j=0;j<4;j++){vert(...corners[j]);vert(...corners[(j+1)%4]);vert(E,mid,.50,.925);}
  }
 }
 function closeShoot(base,azimuth,size,index){
   const rr=random(seed^Math.imul(index+29,428531)),foliageSolid=4;
   const palette=pine?[.236,.346,.182]:gum?[.351,.426,.321]:cypress?[.271,.391,.274]:[.292,.417,.235];
   const angle=azimuth+(rr()-.5)*.8,side=[-Math.sin(angle),0,Math.cos(angle)];
   const d=base.map((v,i)=>v+side[i]*size*.19);
   const axis=[Math.cos(angle),pine?.19:.36,Math.sin(angle)];
   const corner=(a,b,h)=>d.map((v,i)=>v+axis[i]*size*a+side[i]*size*b+(i===1?h*size:0));
   const A=corner(0,0,0),B=corner(.37,-.28,.25),M=corner(.49,.04,.32),C=corner(.40,.27,.15),D=corner(1,0,.07);
   for(const [a,b,c,k] of [[A,B,M,.93],[A,M,C,1.07],[B,D,M,.96],[M,D,C,1.12]]){
    const color=palette.map(x=>limit(x*.94*k,0,1));
    out.push(...a,...color,foliageSolid,...b,...color,foliageSolid,...c,...color,foliageSolid);
   }
 }
 const limbs=pine?10:small?8:cypress?9:8;
 const count=detail===0?limbs-4:limbs;
 for(let j=0;j<count;j++){
  const t=(j+.21+r()*.54)/count;
  const a=theta+j*2.399963+(r()-.5)*.74;
  const base=(pine?.35:gum?.49:small?.27:.37)+t*(pine?.565:gum?.31:small?.47:cypress?.37:.36);
  const start=track(base);
  const profile=pine?(.94-.77*t**1.12):cypress?(.68+.38*Math.sin(t*2.90)):gum?(.71+.30*Math.sin(t*2.80)):(.74+.30*Math.sin(t*3.35));
  const len=reach*profile*(.73+r()*.44)*(1+habit.bias*Math.cos(a-habit.turn));
  const rise=H*((pine?.037:gum?.167:cypress?.101:.135)+(.043+r()*.054)*(1-t*.27));
  const sweep=(r()-.42)*.70+(cypress?.19:0);
  const elbow=at(start,a,len*.43,rise*(pine?-.15:.24));
  const hand=at(start,a+sweep,len*.79,rise*.62);
  const end=at(start,a+sweep*1.16,len,rise);
  const root=R*(pine?.46:.58)*(1-.68*t);
  const rings=[[start,root],[elbow,root*.66],[hand,root*.29],[end,root*.046]];
  roundedTimber(out,timber,detail===0?[rings[0],rings[3]]:rings,bark,detail===0?3:4,{seed:seed+j});
  const limbs2=detail===0?2:3;
  for(let k=0;k<limbs2;k++){
   const sign=(j+k)%2?-1:1,seg=k===0?join(elbow,hand,.29):k===1?join(hand,end,.31):join(elbow,hand,.79);
   const wing=(pine?.97:.81)+r()*.47;
   const tip=at(seg,a+sweep*.55+wing*sign,len*(.18+r()*.32),H*((pine?.037:gum?.082:.057)+r()*.028)*(1-t*.31));
   if(detail===2&&k<2||detail===1&&k===1)
    roundedTimber(out,timber,[[seg,root*(k===0?.30:.20)],[tip,root*.040]],bark,3,{seed:seed+j*11+k});
   const sz=H*(pine?.112:cypress?.143:gum?.118:small?.154:.159)*(pine?.48+.52*profile:.78+.22*profile)*(.78+.36*r());
   const tone=(pine?.53:gum?.57:.55)*finish.tint*(.82+.29*r())*(.87+.15*t);
   lobe(tip,a+sweep+sign*.82,sz*(pine?1.25:1.04),sz*(pine?.90:gum?1.05:1.16)*habit.tall,tone,j*7+k,detail>0&&k===0?2:1);
  }
  const sz=H*(pine?.105:cypress?.137:gum?.110:.143)*(pine?.52+.48*profile:.9+.1*profile)*(.91+.24*r());
  lobe(end,a+sweep,sz*(pine?1.26:1.10),sz*(pine?.88:gum?1.07:1.20),(.51+.12*r())*finish.tint,j*7+6,detail===0?1:2);
  // Folded, opaque shoots break the sheet silhouette only on the nearest
  // several branches. They share the original canopy LOD and anchor.
  if(detail===2&&j%2===0)closeShoot(at(end,a+sweep,sz*.16,sz*.14),a+sweep,Math.min(.46,sz*.37),j);
 }
 const top=track(pine?.977:cypress?.89:gum?.945:.93);
 const topWidth=H*(pine?.058:cypress?.129:gum?.085:.143)*habit.width;
 lobe(top,theta,topWidth,topWidth*(pine?1.61:1.10),.64*finish.tint,204,3);
 lobe(track(cap-(pine?.103:.069)),theta+1.01,topWidth*1.36,topWidth*.97,.505*finish.tint,211,detail===0?1:2);
}

// Variation in geometry *within* a card, from its twig scaffold down to
// individual leaves/needles. The roots/trunks and golf collision are not
// generated here. These are stylized foliage families, not plant-level surveys.
const broad=[
 {base:[37,57,24],tip:[126,151,72],wood:'#695a3b',lean:-.06,width:.92,lift:.30,leaf:'lobed',crowd:43},
 {base:[42,66,47],tip:[125,147,111],wood:'#7c7858',lean:.15,width:.73,lift:-.16,leaf:'narrow',crowd:48},
 {base:[39,56,30],tip:[112,134,92],wood:'#504533',lean:.05,width:.90,lift:.18,leaf:'waxy',crowd:55},
 {base:[37,53,24],tip:[138,145,73],wood:'#5d4c37',lean:-.11,width:.82,lift:.32,leaf:'tuft',crowd:45}
];
const needle=[
 {base:[24,45,24],tip:[94,127,70],wood:'#68523a',lean:-.045,width:.85,lift:.14,leaf:'pine',crowd:44},
 {base:[22,47,38],tip:[101,129,89],wood:'#534d3c',lean:.23,width:.98,lift:-.12,leaf:'cypress',crowd:47},
 {base:[31,58,27],tip:[115,140,68],wood:'#6c5034',lean:.06,width:.79,lift:.23,leaf:'long',crowd:42},
 {base:[36,51,28],tip:[111,125,81],wood:'#65573d',lean:-.10,width:.76,lift:.32,leaf:'open',crowd:39}
];
const rgb=(lo,hi,t)=>'rgb('+lo.map((x,i)=>Math.round(mix(x,hi[i],t))).join(',')+')';
function stem(ctx,a,b,c,width,color){
 ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='round';
 ctx.beginPath();ctx.moveTo(...a);ctx.quadraticCurveTo(...b,...c);ctx.stroke();
}
function broadLeaf(ctx,x,y,r,w,angle,style,color,vein){
 ctx.save();ctx.translate(x,y);ctx.rotate(angle);
 ctx.fillStyle=color;ctx.beginPath();
 if(style==='lobed'){
  ctx.moveTo(-r*.86,0);
  ctx.bezierCurveTo(-r*.65,-w*.86,-r*.52,-w*.98,-r*.31,-w*.75);
  ctx.bezierCurveTo(-r*.09,-w*1.30,r*.13,-w*.98,r*.24,-w*.69);
  ctx.bezierCurveTo(r*.63,-w*.99,r*.74,-w*.50,r,0);
  ctx.bezierCurveTo(r*.66,w*.69,r*.37,w*.88,r*.20,w*.63);
  ctx.bezierCurveTo(-r*.13,w*1.14,-r*.51,w*.83,-r*.86,0);
 }else if(style==='narrow'){
  ctx.moveTo(-r,0);ctx.quadraticCurveTo(r*.03,-w*1.56,r,-w*.25);
  ctx.quadraticCurveTo(r*.51,w*.35,-r*.12,w*.61);ctx.quadraticCurveTo(-r*.72,w*.48,-r,0);
 }else{
  ctx.moveTo(-r,0);ctx.bezierCurveTo(-r*.64,-w*1.07,r*.52,-w*1.07,r,0);
  ctx.bezierCurveTo(r*.52,w*1.03,-r*.58,w*1.10,-r,0);
 }
 ctx.closePath();ctx.fill();
 if(vein){
  ctx.strokeStyle=style==='narrow'?'rgba(181,196,149,.29)':'rgba(190,193,111,.25)';ctx.lineWidth=.85;
  ctx.beginPath();ctx.moveTo(-r*.85,0);ctx.quadraticCurveTo(0,-w*.13,r*.79,0);ctx.stroke();
 }
 ctx.restore();
}
function pineSpray(ctx,x,y,r,angle,style,color){
 const ux=Math.cos(angle),uy=Math.sin(angle),vx=-uy,vy=ux;
 const w=style==='cypress'?r*.27:style==='long'?r*.073:r*.116;
 ctx.fillStyle=color;
 ctx.beginPath();ctx.moveTo(x-vx*w*.28,y-vy*w*.28);
 ctx.quadraticCurveTo(x+ux*r*.43-vx*w,y+uy*r*.43-vy*w,x+ux*r,y+uy*r);
 ctx.quadraticCurveTo(x+ux*r*.57+vx*w*.58,y+uy*r*.57+vy*w*.58,x+vx*w*.61,y+vy*w*.61);
 ctx.closePath();ctx.fill();
}
function paintCrown(ctx,p,conifer,seed){
 const r=random(seed);
 // All these marks are small sprays, not a repeated full-tree silhouette.
 // Irregular overlapping patches form the main outline; light around the
 // edge and through occasional gaps keeps the crown from becoming a blob.
 const pockets=Array.from({length:19},(_,i)=>{
  const a=i*2.39996+r()*.66,dist=Math.sqrt((i+.38)/19),lift=p.lift*37;
  return {x:250+Math.cos(a)*dist*(175+28*r())*p.width+lift*dist,y:247+Math.sin(a)*dist*(151+35*r()),
   w:35+r()*49,h:31+r()*35,tone:r()*.24};
 });
 const narrow=p.leaf==='narrow',needle=conifer&&p.leaf!=='cypress';
 for(const [j,g] of pockets.entries()){
  const angle=(j*2.39996+.93*r()),dx=Math.cos(angle),dy=Math.sin(angle);
  const start=[g.x-dx*g.w*.53,g.y-dy*g.h*.50],end=[g.x+dx*g.w*.80,g.y+dy*g.h*.77];
  stem(ctx,start,[g.x-6,g.y+4],end,1.1+r()*.62,p.wood);
  const amount=Math.round(p.crowd*(conifer?3.08:3.88));
  for(let i=0;i<amount;i++){
   const t=Math.sqrt(r()),a=r()*TAU,fade=1-(((g.x-250)/226)**2+((g.y-250)/215)**2)*.42;
   const v=(.12+r()*.49+g.tone+(1-t)*.16)*(.69+fade*.31)+(g.y<240?.073:0);
   const x=g.x+Math.cos(a)*g.w*t,y=g.y+Math.sin(a)*g.h*t;
   const color=rgb(p.base,p.tip,limit(v,0,1));
   if(conifer){
    const turn=angle+(r()-.50)*2.5;
    const len=(needle?8:6)+r()*16;
    for(let n=0;n<3;n++)pineSpray(ctx,x+(r()-.50)*6,y+(r()-.50)*6,len,turn+(n-1)*.52,p.leaf,color);
   }else{
    const len=(narrow?7:p.leaf==='tuft'?3.5:4.2)+r()*(narrow?10:6.5);
    broadLeaf(ctx,x,y,len,len*(narrow?.24:p.leaf==='lobed'?.62:.54),angle+(r()-.5)*4.9,p.leaf,color,i%9===0);
   }
  }
 }
}

export function makeTreeAtlas(){
 const canvas=document.createElement('canvas');
 canvas.width=2048;canvas.height=512;
 const ctx=canvas.getContext('2d'),full=canvas.width,dx=full*.486/4;
 for(const [half,types] of [[.007,broad],[.507,needle]])for(let i=0;i<types.length;i++){
  const x=half*full+i*dx;
  ctx.save();
  ctx.beginPath();ctx.rect(x+7,7,dx-14,498);ctx.clip();
  ctx.translate(x,0);ctx.scale(dx/512,1);
  paintCrown(ctx,types[i],half>.5,514081+i*39253+(half>.5?63917:0));
  ctx.restore();
 }
 return canvas;
}

/** One-time metadata, no new geometry. Use exact tree ownership (adjacent
 * crowns can overlap); retain the original wind channels on other plants. */
export const TREE_FLEX_TAG=2;
export const TREE_WIND_LIMIT=.29; // below the existing conservative culling margin
export function tagTreeFlex(foliage,attributes,trees,ground){
 const count=foliage.length/7;
 for(const {x,z,top,firstVertex,endVertex} of trees){
  if(![x,z,top,firstVertex,endVertex].every(Number.isFinite)||
     !Number.isInteger(firstVertex)||!Number.isInteger(endVertex)||firstVertex<0||endVertex>count||firstVertex>=endVertex)continue;
  const base=ground(x,z);
  if(!Number.isFinite(base))continue;
  const root=base+.58, rise=Math.max(1.35,top-root);
  for(let i=firstVertex;i<endVertex;i++){
   const k=i*4;
   attributes[k]=x;attributes[k+1]=z;
   attributes[k+2]=limit((foliage[i*7+1]-root)/rise,0,1);
   attributes[k+3]=TREE_FLEX_TAG;
  }
 }
 return attributes;
}

// Split the flexible crown into a broad, coherent bend and small tip flutter.
// Anchors/weights come from the original mesh; world phases never depend on an
// animated position. Main/depth masks stay alpha-tested using the same atlas.
export const treeFlexGLSL=`
vec3 bendTree(vec3 point,vec4 tree,vec2 wind,vec4 phase,vec3 viewer,float cardTip){
 float speed=length(wind);
 if(speed<.015||tree.z<=.00001)return point;
 vec2 dir=wind/max(speed,.015),side=vec2(-dir.y,dir.x);
 vec2 branch=point.xz-tree.xy;
 float flex=tree.z*tree.z;
 float gust=smoothstep(.015,10.5,speed);
 float base=dot(tree.xy,vec2(.082,-.094));
 float slow=sin(phase.x-base-tree.z*.92);
 float crossBreeze=sin(phase.y+base*.67+dot(branch,vec2(.29,-.21))-tree.z*1.7);
 // More compliant beyond the core, with the same deformation on either
 // side of shared trunk/branch seams. The rooted lower section stays exact.
 float reach=smoothstep(.19,3.8,length(branch));
 vec2 lean=dir*(.098+.097*slow+.039*crossBreeze*reach)+side*(.056*crossBreeze*reach);
 float amplitude=flex*gust;
 vec2 shift=lean*amplitude;
 float lift=crossBreeze*.035*reach*amplitude;
 if(cardTip>0.){
   // Fade just the high-frequency flutter to keep distant alpha/mips steady.
   // Integral phase multiples remain continuous at the same wrapped clock.
   float close=1.-smoothstep(25.,57.,length(point-viewer));
   float tip=smoothstep(.23,1.,cardTip)*close*gust*tree.z;
   if(tip>.0008){
     float flutter=sin(3.*phase.w+base*.78+dot(branch,vec2(.63,.91)));
     shift+=side*(flutter*.054*tip);
     lift+=flutter*.041*tip;
   }
 }
 float maxShift=${TREE_WIND_LIMIT.toFixed(2)};
 shift*=min(1.,maxShift/max(length(shift),.00001));
 return point+vec3(shift.x,lift,shift.y);
}`;
