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
 const center=t=>[254+lean*t*t+10*Math.sin(t*7.1+seed*.002),486-391*t];
 stem(ctx,center(-.03),center(.55),center(1.055),conifer?5.2:4.7,p.wood);
 const limbs=conifer?p.leaf==='cypress'?27:24:26;
 for(let j=0;j<limbs;j++){
  const t=(j+.75)/limbs,a=(j%2?-1:1),root=center(t);
  const conical=conifer&&p.leaf!=='cypress';
  const spread=conical?.94-.72*t:.48+.52*Math.sin(Math.PI*(.18+t*.82));
  const ease=(.68+r()*.36)*spread*p.width;
  const length=(121+85*r())*ease*(p.leaf==='narrow'?1.16:1);
  const end=[root[0]+a*length+lean*.24,root[1]-21-p.lift*86-(14+32*r())*(.7+t*.4)];
  const elbow=[mix(root[0],end[0],.53),mix(root[1],end[1],.51)+7+13*r()];
  const twig=(u)=>[mix(mix(root[0],elbow[0],u),mix(elbow[0],end[0],u),u),
                 mix(mix(root[1],elbow[1],u),mix(elbow[1],end[1],u),u)];
  stem(ctx,root,elbow,end,1.05+(1.-t)*1.75,p.wood);
  const buds=conifer?p.leaf==='cypress'?4:3:3;
  for(let k=0;k<buds;k++){
   const u=.18+(k+.25)*.83/buds,p0=twig(u),side=k%2?-1:1;
   const ex=p0[0]+a*(9+r()*22)*ease+side*(4+r()*17),ey=p0[1]-side*(10+r()*21)*(.6+ease);
   const p1=[ex,ey],mid=[mix(p0[0],ex,.54)+side*4,mix(p0[1],ey,.52)+5];
   stem(ctx,p0,mid,p1,.71+r()*.72,p.wood);
   const count=Math.floor(p.crowd*(.23+.46*r())*(k===0?.73:1));
   for(let i=0;i<count;i++){
    const f=.17+.83*r(),theta=r()*TAU,radius=Math.sqrt(r())*(10+49*ease)*(p.leaf==='tuft'?.70:1);
    const x=mix(p0[0],ex,f)+Math.cos(theta)*radius*(.86+ease*.37);
    const y=mix(p0[1],ey,f)+Math.sin(theta)*radius*(p.leaf==='cypress'?.57:.81);
    const shade=limit((.22+r()*.64)*(.82+.24*t)+(side===-1?.04:0),0,1);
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
