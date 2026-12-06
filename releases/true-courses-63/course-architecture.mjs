/** Art direction for source-footprint scenery, not architectural survey.
 * No windows, doors or fittings change the physical course. */
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const shade=(c,k)=>c.map(x=>clamp(x*k,0,1));
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const style=(wall,trim,roof,door,bay,finish)=>({wall,trim,roof,door,bay,finish});
const themes={
 1:style([.790,.708,.563],[.895,.803,.636],[.658,.567,.401],[.255,.397,.376],3.05,'shade'),
 2:style([.662,.611,.488],[.782,.742,.642],[.323,.354,.310],[.286,.367,.337],3.10,'tin'),
 3:style([.825,.789,.660],[.912,.891,.788],[.485,.332,.235],[.248,.379,.337],3.30,'siding'),
 4:style([.814,.783,.661],[.902,.877,.785],[.365,.394,.337],[.320,.413,.321],3.12,'siding'),
 5:style([.628,.512,.403],[.777,.714,.613],[.359,.367,.354],[.238,.305,.293],2.96,'brick'),
 6:style([.726,.691,.564],[.826,.795,.683],[.458,.375,.286],[.328,.363,.276],3.06,'timber'),
 7:style([.677,.638,.545],[.801,.758,.648],[.358,.363,.323],[.302,.394,.272],3.22,'brick'),
 8:style([.649,.604,.512],[.758,.708,.605],[.312,.342,.342],[.254,.344,.330],2.92,'stone'),
 9:style([.634,.578,.464],[.774,.718,.613],[.360,.413,.388],[.298,.370,.348],3.25,'tin'),
 10:style([.814,.754,.608],[.872,.808,.676],[.573,.331,.209],[.305,.416,.339],3.18,'tile'),
};
const courses={
 'abu-dhabi-national':style([.864,.794,.653],[.938,.863,.707],[.673,.580,.431],[.263,.367,.359],3.40,'shade'),
 'emirates-majlis':style([.879,.828,.728],[.930,.881,.773],[.640,.550,.465],[.245,.354,.362],3.35,'shade'),
 'torrey-pines-south':style([.797,.729,.593],[.889,.818,.675],[.552,.365,.270],[.387,.431,.359],3.4,'tile'),
 'shinnecock-hills':style([.700,.652,.523],[.801,.771,.647],[.415,.396,.340],[.280,.371,.342],3.04,'timber'),
 'wentworth-west':style([.696,.494,.386],[.846,.773,.615],[.386,.359,.306],[.264,.344,.291],2.95,'brick'),
};
const unit=(seed,salt)=>{
 let n=(seed|0)^Math.imul(salt+1,0x9e3779b1);
 n=Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b);
 return ((n^(n>>>16))>>>0)/4294967296;
};
export function architecturePalette(code,id,seed){
 const p=courses[id]??themes[code]??themes[7];
 const variant=unit(seed,0),weathering=.91+unit(seed,1)*.15;
 const alternate=p.finish==='shade'?[.770,.700,.589]:p.finish==='brick'?[.738,.696,.593]:p.finish==='tin'?[.554,.581,.500]:[.720,.696,.593];
 const wall=shade(variant>.81?mix(p.wall,alternate,.63):p.wall,weathering);
 return {...p,wall,trim:shade(p.trim,.95+unit(seed,2)*.10),roof:shade(p.roof,.88+unit(seed,3)*.22),stone:shade(mix(wall,p.trim,.39),.86)};
}

export function footprintArea(poly){
 return Math.abs(poly.reduce((sum,[x,z],i)=>{
  const [u,v]=poly[(i+1)%poly.length];return sum+x*v-z*u;
 },0))*.5;
}

// Plane layers draw a shadowed reveal and physical sill without carving
// holes in the wall mesh. Only selected buildings get the richer finish.
export function architectureFacade({out,quad,MAT,outline,floor,eave,storeys,profile,detail=0,seed=0}){
 const signed=outline.reduce((sum,[x,z],i)=>{
  const [u,v]=outline[(i+1)%outline.length];return sum+x*v-z*u;
 },0),orient=Math.sign(signed)||1;
 const edges=outline.map((a,i)=>[a,outline[(i+1)%outline.length]]);
 let front=-1,best=0;
 for(const [i,[a,b]] of edges.entries()){
  const d=Math.hypot(b[0]-a[0],b[1]-a[1]);if(d>best){best=d;front=i;}
 }
 const yFloor=floor.slice().sort((a,b)=>a-b)[floor.length>>1];
 const stone=['stone','brick','shade','tile'].includes(profile.finish);
 let remaining=detail===2?150:detail===1?52:0;
 for(const [i,[[x,z],[u,v]]] of edges.entries()){
  const d=Math.hypot(u-x,v-z);if(d<.12)continue;
  const ux=(u-x)/d,uz=(v-z)/d,nx=uz*orient,nz=-ux*orient,baseA=floor[i],baseB=floor[(i+1)%floor.length];
  const P=(m,y,o=0)=>[x+ux*m+nx*o,y,z+uz*m+nz*o];
  const quadAt=(color,mat,l,r,a,b,q)=>quad(out,color,mat,P(l,a,q),P(r,a,q),P(r,b,q),P(l,b,q));
  const top=(color,mat,l,r,y,a,b)=>quad(out,color,mat,P(l,y,a),P(r,y,a),P(r,y,b),P(l,y,b));
  const wall=shade(profile.wall,.966+.070*unit(seed,13+i));
  quad(out,wall,stone?MAT.stone:MAT.paint,P(0,baseA-.20),P(d,baseB-.20),P(d,eave),P(0,eave));
  if(profile.finish==='shade'&&detail>0){
   desertElevation({quadAt,top,MAT,d,eave,baseA,baseB,storeys,profile,detail,seed,i,front});
   continue;
  }
  if(d>.68&&detail>0){
   quadAt(shade(profile.stone,1.05),MAT.stone,0,d,eave-.22,eave+.055,.038);
   top(profile.trim,MAT.stone,0,d,eave+.055,-.075,.044);
   if(detail===2&&remaining>=3){
    quad(out,profile.stone,MAT.stone,P(0,baseA-.065,.027),P(d,baseB-.065,.027),P(d,Math.min(eave-.4,baseB+.52),.027),P(0,Math.min(eave-.4,baseA+.52),.027));
    quadAt(shade(profile.trim,.88),MAT.paint,.08,d-.08,eave-.34,eave-.256,.059);
    remaining-=3;
   }
  }
  if(d<2.1||remaining<5)continue;
  const pitch=profile.bay*(detail===2?1:1.28);
  const bays=Math.min(detail===2?6:3,Math.max(1,Math.floor(d/pitch)));
  const start=(d-bays*Math.min(pitch,d/bays))*.5,spacing=(d-2*start)/bays;
  for(let f=0;f<storeys;f++)for(let j=0;j<bays;j++){
   if(remaining<5)break;
   const m=start+(j+.50)*spacing,base=yFloor+.83+f*(eave-yFloor-.25)/storeys;
   if(base<baseA+(baseB-baseA)*m/d+.36)continue;
   const span=Math.min(.57,spacing*.24);
   const letIn=f===0&&i===front&&j===Math.floor((bays-1)/2)&&base-yFloor<1;
   const l=m-span,r=m+span,a=letIn?base-.68:base,h=letIn?1.99:1.15,b=Math.min(eave-.36,a+h);
   if(b-a<.50)continue;
   const deep=detail===2,color=letIn?profile.door:mix([.134,.199,.210],[.249,.310,.309],unit(seed,203+i*29+j+f*419)*.74);
   quadAt(shade(profile.stone,.77),MAT.stone,l-.10,r+.10,a-.066,b+.080,.028);remaining--;
   quadAt(color,letIn?MAT.paint:MAT.glass,l,r,a,b,.044);remaining--;
   if(!deep)continue;
   const trim=profile.trim;
   quadAt(trim,MAT.paint,l-.10,l+.045,a,b,.071);
   quadAt(trim,MAT.paint,r-.045,r+.10,a,b,.071);
   quadAt(trim,MAT.paint,l-.10,r+.10,b-.041,b+.078,.077);
   remaining-=3;
   if(remaining<3)continue;
   if(letIn){
    quadAt(shade(color,1.20),MAT.paint,l+.09,r-.09,a+.30,b-.29,.055);
    quadAt([.622,.538,.341],MAT.metal,r-.18,r-.138,(a+b)*.5-.06,(a+b)*.5+.05,.073);
    top(profile.stone,MAT.stone,l-.19,r+.19,a-.012,0,.24);
   }else{
    quadAt(shade(trim,.93),MAT.paint,m-.018,m+.018,a,b,.063);
    top(trim,MAT.stone,l-.132,r+.132,a+.008,0,.138);
    const sunscreen=profile.finish==='tile'&&f===0;
    if(sunscreen)top(shade(profile.roof,1.07),MAT.roof,l-.17,r+.17,b+.13,.010,.237);
    else quadAt(shade(trim,.95),MAT.paint,l,r,a+(b-a)*.64,a+(b-a)*.64+.035,.064);
   }
   remaining-=3;
  }
 }
}

// Low Gulf villas and service buildings use a family of restrained plaster
// elevations: a raised parapet, grouped glazing, and actual shadow lips.
// Treat each elevation separately so the side facing the green is finished
// even when a footprint's first edges exhaust the standard decoration limit.
function desertElevation({quadAt,top,MAT,d,eave,baseA,baseB,storeys,profile,detail,seed,i,front}){
 if(d<.68)return;
 const near=detail===2,primary=i===front,intensive=near||primary;
 const variation=unit(seed,221),white=shade(profile.trim,variation>.62?1.045:.99);
 const shadeTone=shade(profile.wall,.72),panel=mix(profile.wall,white,.57);
 const usePier=variation<.42||storeys>1;
 const topY=eave+(variation>.71?.42:.31);
 const ground=m=>baseA+(baseB-baseA)*m/d;
 quadAt(white,MAT.stone,0,d,eave-.07,topY,.046);
 top(white,MAT.stone,0,d,topY,-.115,.046);
 quadAt(shadeTone,MAT.paint,.075,d-.075,eave-.31,eave-.12,.022);
 if(d>2.7){
  const y=eave-.09;
  top(white,MAT.stone,.045,d-.045,y+.055,.017,.19);
  top(shadeTone,MAT.stone,.045,d-.045,y,.017,.19);
  quadAt(white,MAT.stone,.045,d-.045,y,y+.055,.19);
 }
 if(d<2.10)return;
 const yBase=Math.max(baseA,baseB);
 if(yBase+.37<eave-.45)quadAt(shadeTone,MAT.stone,.045,d-.045,yBase-.10,yBase+.33,.031);
 if(usePier&&d>3.1){
  const w=Math.min(d*.105,.47);
  for(const [l,r] of [[.055,.055+w],[d-.055-w,d-.055]]){
    const foot=Math.max(ground(l),ground(r));
    if(foot+.42<eave-.29)quadAt(white,MAT.paint,l,r,foot-.035,eave-.28,.067);
  }
 }
 const maxBays=near?4:3,bays=Math.min(maxBays,Math.max(1,Math.floor(d/profile.bay)));
 const step=d/bays,levels=Math.min(storeys,Math.max(1,Math.floor((eave-yBase)/2.05)));
 const storey=(eave-yBase-.26)/levels;
 for(let f=0;f<levels;f++){
  const lower=yBase+f*storey,level=eave-.37;
  if(f>0&&d>4.5)quadAt(white,MAT.paint,.52,d-.52,lower-.11,lower+.03,.045);
  for(let j=0;j<bays;j++){
   const m=(j+.5)*step,door=primary&&f===0&&j===Math.floor((bays-1)/2)&&d>3.3;
   const width=Math.min(step*.31,door?.74:variation>.49?1.17:.83);
   const l=m-width,r=m+width,a=door?ground(m)+.07:lower+.79+.12*(variation>.76),b=Math.min(level,door?a+2.10:lower+Math.min(storey-.23,2.13));
   if(b-a<.48||l<.19||r>d-.19||a<ground(m)-.06)continue;
   const glass=mix([.149,.226,.237],[.317,.426,.432],unit(seed,601+i*31+j*6+f*85)*.85);
   const margin=Math.min(door?.29:.21,(step-2*width)*.26);
   quadAt(panel,MAT.paint,l-margin,r+margin,a-.08,b+.12,.034);
   quadAt(shade(shadeTone,.68),MAT.stone,l-.035,r+.035,a-.026,b+.032,.045);
   quadAt(door?profile.door:glass,door?MAT.paint:MAT.glass,l,r,a,b,.059);
   if(door){
    quadAt(white,MAT.paint,l-.09,l+.02,a,b+.065,.080);
    quadAt(white,MAT.paint,r-.02,r+.09,a,b+.065,.080);
    quadAt(white,MAT.paint,l-.09,r+.09,b-.018,b+.09,.080);
    quadAt(shade(profile.door,1.25),MAT.paint,l+.15,r-.15,a+.29,b-.29,.069);
    quadAt(white,MAT.metal,r-.25,r-.215,a+.83,a+.98,.082);
    top(white,MAT.stone,l-.21,r+.21,a+.005,.020,.47);
    quadAt(shadeTone,MAT.stone,l-.21,r+.21,a-.061,a+.005,.47);
   }else{
    quadAt(white,MAT.paint,m-.025,m+.025,a,b,.074);
    top(white,MAT.stone,l-.1,r+.1,a+.01,.018,.17);
    if(variation>.65&&step>2.8){
     const accent=mix(profile.door,shadeTone,.34);
     quadAt(accent,MAT.paint,l-.25,l-.065,a+.08,b-.04,.078);
     quadAt(accent,MAT.paint,r+.065,r+.25,a+.08,b-.04,.078);
    }
   }
   if((door||intensive&&variation<.79&&(f+j)%2===0)&&b+.22<topY-.10){
    const left=l-.14,right=r+.14,z=door?.62:variation<.40?.33:.25,y=b+.16;
    top(white,MAT.stone,left,right,y+.083,.021,z);
    top(shadeTone,MAT.stone,left,right,y,.021,z);
    quadAt(mix(white,shadeTone,.23),MAT.stone,left,right,y,y+.083,z);
   }
  }
 }
}
