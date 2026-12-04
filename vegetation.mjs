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
 if(code===1)return roll<.76?'fescue':'grass'; // Low dry tufts, no continuous forest floor.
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
 const palette=kind==='gum'?[.59,.57,.46]:kind==='pine'?[.37,.28,.21]:kind==='cypress'?[.34,.30,.24]:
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

// Two offset sails through the crown volume rather than intersecting
// billboards. Each sail is twisted, swept and bent towards its own branch
// tip; the atlas and depth pass still see the exact same silhouette.
export function crownSprays(out,material,base,half,height,angle,tone,variant,{pairs=2,spread=.32,droop=.16,seed=0}={}){
 const r=random((seed|0)^0x5b2150b3);
 for(let j=0;j<pairs;j++){
  const phase=angle+j*(1.17+.36*r()),u=[Math.cos(phase),Math.sin(phase)],n=[-u[1],u[0]];
  const fork=(j===0?-1:1)*(.13+.19*r()),pitch=spread*(.79+.41*r()),roll=(r()-.5)*.49;
  const w=half*(j?.84:1)*(.87+.16*r()),h=height*(j?.88:1);
  const x=base[0]+u[0]*w*fork+n[0]*w*j*.21,z=base[2]+u[1]*w*fork+n[1]*w*j*.21;
  const y=base[1]+h*j*(.06+r()*.13),sweep=h*(r()-.5)*.35;
  const A=[x-u[0]*w*.73,y-h*roll*.23,z-u[1]*w*.73];
  const B=[x+u[0]*w,y+h*roll*.22,z+u[1]*w];
  const C=[x+u[0]*(w*.95+sweep)+n[0]*h*pitch,y+h*(1-droop*.35+roll*.23),z+u[1]*(w*.95+sweep)+n[1]*h*pitch];
  const D=[x+u[0]*(-w*.86+sweep)+n[0]*h*(pitch*.60+droop),y+h*(1+roll*.39-droop*.71),z+u[1]*(-w*.86+sweep)+n[1]*h*(pitch*.60+droop)];
  const v=(variant+(j&&r()<.32?1:0))%4,mirror=r()>.5;
  const lo=crownUV(v,Number(mirror)),hi=crownUV(v,Number(!mirror));
  const shade=tone*(.90+r()*.18)*(j?.90:1);
  out.push(...A,lo,1,shade*.82,material,...B,hi,1,shade*.86,material,...C,hi,0,shade*1.09,material,
           ...A,lo,1,shade*.82,material,...C,hi,0,shade*1.09,material,...D,lo,0,shade,material);
 }
}

// The central leader carries live needles above the main branches. A
// bare pole ending above a ring of disconnected foliage reads as a cut
// tree. These low-cost pitched sprays taper to the living tip.
export function crownLeader(out,timber,foliage,track,height,color,variant,seed,width=1){
 const r=random(seed^0x7d8031f1);
 for(const [tier,t] of [.77,.88,.959].entries()){
  const start=track(t),branches=tier===2?2:3;
  for(let j=0;j<branches;j++){
   const a=j*TAU/branches+tier*1.41+r()*.68,u=Math.cos(a),v=Math.sin(a);
   const length=height*([.108,.079,.049][tier])*(.75+r()*.36)*width;
   const tip=[start[0]+u*length,start[1]+length*(.23+.40*r()),start[2]+v*length];
   const w=Math.min(.025,length*.027);
   const base=[start[0]-v*w,start[1],start[2]+u*w],edge=[start[0]+v*w,start[1],start[2]-u*w];
   for(const p of [base,edge,tip])out.push(...p,...color,timber);
   const foliageBase=[mix(start[0],tip[0],.72),mix(start[1],tip[1],.63)-length*.28,mix(start[2],tip[2],.72)];
   crownSprays(out,foliage,foliageBase,length*.78,length*.97,a+Math.PI*.54,.47+r()*.20,variant,{pairs:1,spread:.49,droop:.12,seed:seed+tier*701+j*318});
  }
 }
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
 const r=random(seed),lean=p.lean*425;
 const bend=(r()-.5)*75;
 const center=t=>[256+bend*(1-t)*.65+lean*t*t+17*Math.sin(t*4.6+seed*.002),485-367*t];
 stem(ctx,center(-.03),center(.55),center(1.055),conifer?5.2:4.7,p.wood);
 const limbs=conifer?p.leaf==='cypress'?24:21:22;
 for(let j=0;j<limbs;j++){
  const t=(j+.36+r()*.64)/limbs,a=(j%2?-1:1),root=center(t);
  const conical=conifer&&p.leaf!=='cypress';
  const spread=conical?.98-.65*t:.58+.42*Math.sin(Math.PI*(.16+t*.87));
  const ease=(.56+r()*.60)*spread*p.width;
  const length=(121+85*r())*ease*(p.leaf==='narrow'?1.16:1);
  const end=[root[0]+a*length+lean*.19,root[1]-18-p.lift*77-(9+43*r())*(.61+t*.43)];
  const elbow=[mix(root[0],end[0],.53),mix(root[1],end[1],.51)+7+13*r()];
  const twig=(u)=>[mix(mix(root[0],elbow[0],u),mix(elbow[0],end[0],u),u),
                 mix(mix(root[1],elbow[1],u),mix(elbow[1],end[1],u),u)];
  stem(ctx,root,elbow,end,1.05+(1.-t)*1.75,p.wood);
  const buds=conifer?p.leaf==='cypress'?4:3:4;
  for(let k=0;k<buds;k++){
   const u=.18+(k+.25)*.83/buds,p0=twig(u),side=k%2?-1:1;
   const ex=p0[0]+a*(9+r()*22)*ease+side*(4+r()*17),ey=p0[1]-side*(10+r()*21)*(.6+ease);
   const p1=[ex,ey],mid=[mix(p0[0],ex,.54)+side*4,mix(p0[1],ey,.52)+5];
   stem(ctx,p0,mid,p1,.71+r()*.72,p.wood);
   const count=Math.floor(p.crowd*(.23+.56*r())*(k===0?.64:1));
   for(let i=0;i<count;i++){
    const f=.17+.83*r(),theta=r()*TAU,radius=Math.sqrt(r())*(13+44*ease)*(p.leaf==='tuft'?.70:1);
    const x=mix(p0[0],ex,f)+Math.cos(theta)*radius*(.86+ease*.37);
    const y=mix(p0[1],ey,f)+Math.sin(theta)*radius*(p.leaf==='cypress'?.57:.81);
    const shade=limit((.16+r()*.58+f*.19)*(.76+.26*t)+(side===-1?.035:0),0,1);
    const color=rgb(p.base,p.tip,shade);
    if(conifer){
     const n=p.leaf==='cypress'?2:3;
     for(let q=0;q<n;q++){
      const len=(p.leaf==='long'?11:6)+r()*20;
      const angle=Math.atan2(ey-p0[1],ex-p0[0])+(q-(n-1)*.5)*.49+(r()-.47)*1.42;
      pineSpray(ctx,x+(r()-.5)*8,y+(r()-.5)*7,len,angle,p.leaf,color);
     }
    }else{
     const len=(p.leaf==='narrow'?7.3:p.leaf==='tuft'?3.9:4.7)+r()*(p.leaf==='narrow'?9.8:6.7);
     const width=len*(p.leaf==='narrow'?.23:p.leaf==='lobed'?.62:.54);
     const angle=Math.atan2(ey-p0[1],ex-p0[0])+(r()-.5)*4.7;
     broadLeaf(ctx,x,y,len,width,angle,p.leaf,color,i%5===0);
    }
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
