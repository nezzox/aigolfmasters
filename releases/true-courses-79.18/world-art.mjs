import {firstCutAt} from './rough-fringe.mjs';
import {roughStones,smallRoughStones,STONE_TILE_SIZE} from './rough-stones.mjs';
import {teeMarker,localCourseProps,roofFinish} from './course-scenics.mjs';
import {crownUV,crownHabit,roundedTimber,grownCrown} from './vegetation.mjs';
import {height,surface,burnZ,tee,pin,bounds,currentHole} from './course.mjs';
import {dykeFairway,dryStoneEdge} from './hole-two.mjs';
import {buildPacificWorld} from './pebble-world.mjs';
import {buildSurveyWorld} from './course-landscape.mjs';
import {flightTreeEnvelope} from './course-flight.mjs';
import {oldCourseTrees,oldTreeRig,oldTreeGround} from './old-course-trees.mjs';

export const MAT={ground:1,rough:2,water:3,foliage:4,stone:5,roof:6,glass:7,paint:8,metal:9,flag:10,ball:11,leafCard:13,grassBlade:14,treeLeaves:16,grassCard:17,asphalt:18,pine:25,bark:26,fescue:27,heather:28,gorse:29,coastalRock:30,pacificOcean:31,pond:32,robotMatte:34,sakuraBlossom:40};
// Two continuous habitat fields, also used by the ground shader. Their long
// axes and smaller pockets make the rough follow wind and drainage, not rows.
export function roughPattern(x,z){
  return [
    .55*Math.sin(x*.31+z*.074)+.31*Math.sin(z*.191-x*.066)+.14*Math.sin(x*.91+z*.43),
    .55*Math.cos(x*.17-z*.123)+.27*Math.sin(z*.246+x*.21)+.18*Math.cos(x*.87-z*.24),
  ];
}
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const scaled=(c,v)=>c.map(x=>Math.max(0,Math.min(1,x*v)));
const TAU=Math.PI*2;
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296;};}

// A compact instance field rather than hundreds of thousands of individual
// triangles in the course mesh. Each patch has a stable world-coordinate seed
// so camera moves and repeated shots see the same blades.
export const roughTileSize=STONE_TILE_SIZE;
export function roughTile(col,row,lieAt=surface,groundHeight=height,density=30,botany=null,layers=1,heavyArt=false,roughPreview=false){
  const cell=roughTileSize, seed=Math.imul(col+137,79811)+Math.imul(row+431,13873)+192517;
  const rootX=col*cell,rootZ=row*cell,instances=[],span=density;
  for(let layer=0;layer<layers;layer++){
   const r=rng(seed^Math.imul(layer,12850829));
   const ox=layer===1?.37:layer===2?.69:layer===3?.21:0,oz=layer===1?.67:layer===2?.32:layer===3?.54:0;
   for(let j=0;j<span;j++)for(let i=0;i<span;i++){
     const x=rootX+(i+(.07+.86*r()+ox)%1)*cell/span;
     const z=rootZ+(j+(.07+.86*r()+oz)%1)*cell/span;
     const lie=lieAt(x,z);
     const desert=lie==='desert',tallArt=heavyArt&&lie==='heavy';
     if(lie!=='rough'&&lie!=='heavy'&&(!desert||layer>0))continue;
     if(roughPreview&&!desert&&firstCutAt(lieAt,x,z,lie))continue;
     const clear=(q,v)=>{const l=lieAt(q,v);return desert?l==='desert':l==='rough'||l==='heavy';};
     if(!clear(x-.24,z)||!clear(x+.24,z)||!clear(x,z-.24)||!clear(x,z+.24))continue;
     const closeRough=heavyArt&&lie==='rough'&&[[-.32,0],[.32,0],[0,-.32],[0,.32]].every(([dx,dz])=>lieAt(x+dx,z+dz)==='rough');
     const [wrack,drain]=roughPattern(x,z);
     // Broad windrows overlap much smaller, irregular tussocks. A shorter
     // undergrowth remains between the tall islands and changes colour in wet
     // pockets; the landscape is not a uniform plantation of upright blades.
     const drape=.55*Math.sin(x*1.28+z*.52)+.28*Math.sin(z*1.46-x*.72)+.17*Math.sin(x*2.7+z*.91);
     const tuft=.64*wrack+.35*drain+drape*.44;
     if(desert){
       // Stones and occasional dry seedhead clusters, separated by bare
       // sand. Stay comfortably clear of irrigated turf and bunker edges.
       const patch=Math.max(0,tuft*.5+.26*Math.cos(z*.39-x*.18));
       if(r()>.064+.17*patch||![[.63,0],[-.63,0],[0,.63],[0,-.63]].every(([dx,dz])=>clear(x+dx,z+dz)))continue;
       const stone=r()>.17+.32*patch;
       instances.push(x,groundHeight(x,z)-.009,z,stone?.049+r()*.092:.17+r()*.20,r(),(stone?3:2)+r()*.85);
       continue;
     }
     // A fourth low layer breaks bare gaps under the taller original
     // stems, without increasing the number of large dry tufts or stones.
     if(layer===3){
       if(r()<.73){
         const low=.049+r()*(lie==='heavy'?.107:.072),seed=1+Math.min(r(),.9999999),hue=.18+r()*.54;
         const size=tallArt?.18+low*1.35:closeRough?.16+low*1.13:low;
         instances.push(x,groundHeight(x,z)-.009,z,size,seed,(tallArt?7:closeRough?8:0)+hue);
       }
       continue;
     }
     const thick=tuft>(lie==='heavy'?-.37:-.13);
     const density=thick?.92:Math.max(.39,.61+tuft*.25);
     if(r()>density)continue;
     const tall=thick&&r()>(lie==='heavy'?.27:.51);
     const h=tall?
        (.22+r()*(lie==='heavy'?.44:.26))*(.82+.29*Math.max(.1,tuft+.5)):
        (.054+r()*(lie==='heavy'?.22:.14))*(.86+.25*Math.max(.1,tuft+.7));
     const damp=drain>.18,straw=!damp&&(wrack>-.46||tall);
     let species=damp?.02+.25*r():straw?.57+.42*r():.25+.32*r(),size=h;
     const seedValue=r();
     if(botany){
       // A low-frequency mosaic places different ground cover in colonies,
       // not a uniform mixture, with small gaps between the plants.
       const m=.60*Math.sin(x*.76-z*.28)+.40*Math.sin(z*.82+x*.59);
       const n=.68*Math.cos(x*.94+z*.51)+.32*Math.sin(x*.45-z*1.17);
       const w=botany.herb*(.52+.63*Math.max(0,drain+m*.39));
       const s=botany.seed*(.52+.57*Math.max(0,wrack+m*.65));
       const k=botany.stone*(.36+.79*Math.max(0,n-drain*.28));
       const type=r();
       if(type<w){species+=1;size=.105+r()*.17;}
       else if(type<w+s){species+=2;size=.26+r()*.39;}
       else if(type<w+s+k){species+=3;size=.054+r()*.093;}
       // Larger accents have an expanded render-only buffer at the lip.
       if(species>=1&&![[-.48,-.48],[.48,-.48],[-.48,.48],[.48,.48]].every(([dx,dz])=>clear(x+dx,z+dz))){
         species-=Math.floor(species); size=h;
       }
     }
     // Taller blades reuse the original roots. Keep the fairway edge clear.
     if((tallArt||closeRough)&&species<3){
       const row=.5+.5*Math.sin(.53*x-.28*z+.94*Math.sin(z*.19));
       const interior=r=>[[r,0],[-r,0],[0,r],[0,-r]].every(([dx,dz])=>lieAt(x+dx,z+dz)===lie);
       const skirt=interior(1.7)?1:interior(.75)?.63:.30;
       const accent=species>=1;
       size=(.31+.39*seedValue+.29*row+.22*size)*(.49+.51*skirt)*(accent?.69:1);
       if(roughPreview&&tallArt)size*=.76+.47*seedValue;
       if(closeRough)size*=.65;
       species=(tallArt?7:8)+.69*skirt+.30*(species%1);
     }
     instances.push(x,groundHeight(x,z)-.009,z,size,(layer?1:0)+Math.min(seedValue,.9999999),species);
   }
  }
  if(botany)for(const {x,z,size,spin} of roughStones(col,row,lieAt,botany.stone))
   instances.push(x,groundHeight(x,z)-.009,z,size,spin,3+.16+.65*spin);
  if(roughPreview)for(const {x,z,size,spin} of smallRoughStones(col,row,lieAt,botany?.stone))
   instances.push(x,groundHeight(x,z)-.009,z,size,1+spin,3.18+.63*spin);
  return new Float32Array(instances);
}

export function buildWorld({tri,quad,box,bar,at,fringe,groundHeight=height,lakes,replaced,augustaReference,waterlines,shoreFinish}) {
  if(currentHole.theme==='pacific-coast')return buildPacificWorld({tri,quad,box,bar,groundHeight,h:{...currentHole,bounds,tee,pin},MAT,replaced});
  if(typeof currentHole.scenery==='function')return buildSurveyWorld({tri,quad,box,bar,groundHeight,h:{...currentHole,bounds,tee,pin},MAT,lakes,replaced,augustaReference,waterlines,shoreFinish});
  const built=[], teeMarks=[], foliage=[], water=[], flexData=[], flightTrees=[],omit={building:[],tree:[]};
 const mark=(id,fn)=>{const a=built.length;fn();if(replaced?.buildingIds.has(id)&&built.length>a)omit.building.push([a,built.length]);};
  const classicBurn=currentHole.number===1;
  const dyke=currentHole.number===2;
  const other=!classicBurn&&!dyke;
  const layoutLength=pin[1]-tee[1];
  const fairCentre=currentHole.fairway??(dyke?dykeFairway:classicBurn?(z=>16+9*Math.sin(z*.013)):
    (z=>tee[0]+(pin[0]-tee[0])*(z-tee[1])/Math.max(1,layoutLength)));
  const nearPin=(x,z)=>((x-pin[0])**2+(z-pin[1])**2)<2.4;
  const pointFlex=(inds,v)=>{
    for(const i of inds)flexData[(foliage.length/7-i)*4-1]=v;
  };
  const reedTri=(c,a,b,tip,flex)=>{
    tri(foliage,c,MAT.grassBlade,a,b,tip);
    pointFlex([0],flex);
  };
  const reedQuad=(c,a,b,topB,topA,flex)=>{
    quad(foliage,c,MAT.grassBlade,a,b,topB,topA);
    pointFlex([0,1,3],flex);
  };
  const r=rng(509157);
  const b=(x,y,z,w,h,d,c,mat=MAT.stone)=>box(built,x,y,z,w,h,d,c,mat);
  const q=(c,m,...p)=>quad(built,c,m,...p);
  const t=(c,m,...p)=>tri(built,c,m,...p);
  const road=[.28,.28,.272], curbs=[.47,.45,.42], beige=[.60,.55,.44], painted=[.78,.74,.62], slates=[.23,.25,.246], window=[.25,.32,.35], trim=[.32,.30,.275];
  if(classicBurn){
  // Long bands continue into the scene instead of ending at the tee-sheet boundary.
  for(let x=-156;x<151;x+=3) {
    const a=at(x,-14.5),b2=at(x+3,-14.5),c=at(x+3,-8.2),d=at(x,-8.2);
    for(const p of [a,b2,c,d])p[1]+=.026;
    q(road,MAT.asphalt,a,b2,c,d);
    if(Math.round((x+156)/3)%3!==1){
      const zz=-11.35, W=1.09;
      q([.61,.566,.454],MAT.paint,...[[x,zz-.034],[x+W,zz-.034],[x+W,zz+.034],[x,zz+.034]].map(([X,Z])=>[X,height(X,Z)+.047,Z]));
    }
    for(const z of [-14.45,-8.15]){
      const p=at(x,z);
      b(x+1.5,p[1]+.045,z,2.95,.10,.26,curbs);
    }
  }

  }
  function windowAt(x,y,z,w,h,c=window) {
    b(x,y,z,w+.14,h+.14,.12,trim,MAT.stone);
    b(x,y,z+.064,w,h,.032,c,MAT.glass);
    b(x,y,z+.086,.040,h,.026,painted,MAT.paint);
    b(x,y+.04,z+.086,w,.038,.026,painted,MAT.paint);
    b(x,y-h*.51,z+.11,w+.19,.10,.24,beige,MAT.stone);
    b(x,y+h*.54,z+.08,w+.19,.11,.17,beige,MAT.stone);
  }
  function house(x,z,w,d,h,kind) {
    const y=height(x,z)-.35, bld=kind===4, floors=bld?3:2+(kind===2?1:0);
    const roofH=1.95+w*.073;
    const wall=scaled([[.66,.59,.478],[.638,.58,.506],[.62,.55,.443],[.75,.71,.62],[.70,.639,.526]][kind],.91+r()*.19);
    const front=z+d/2, L=x-w/2, R=x+w/2;
    b(x,y+h*.5,z,w,h,d,wall);
    const roof=scaled(kind===1?[.35,.258,.21]:slates,.89+r()*.23);
    const ridgeL=[L-.22,y+h+roofH,z],ridgeR=[R+.22,y+h+roofH,z];
    const lf=[L-.23,y+h,front+.28],rf=[R+.23,y+h,front+.28],lb=[L-.23,y+h,z-d/2-.28],rb=[R+.23,y+h,z-d/2-.28];
    q(roof,MAT.roof,lf,rf,ridgeR,ridgeL);q(roof,MAT.roof,ridgeL,ridgeR,rb,lb);
    t(wall,MAT.stone,lf,ridgeL,lb);t(wall,MAT.stone,rf,rb,ridgeR);
    roofFinish({out:built,quad,MAT,col:roof,style:kind===1?'tile':'stone',faces:[[lf,rf,ridgeR,ridgeL],[lb,rb,ridgeR,ridgeL]]});
    b(x,y+h-.09,front+.12,w+.31,.24,.31,beige,MAT.stone);
    // Fitted eaves, masonry quoins and rainwater pipes add depth to the
    // old-town rows without moving or enlarging their main authored forms.
    const iron=[.272,.284,.264];
    b(x,y+h-.25,front+.20,w+.31,.105,.15,iron,MAT.metal);
    for(const sign of [-1,1]){
      const corner=x+sign*(w*.5-.17), pipe=corner-sign*.32;
      b(pipe,y+h*.48,front+.17,.075,h*.86,.081,iron,MAT.metal);
      for(let j=0;j<Math.min(11,Math.floor(h/.67));j++){
        const span=j%2?.28:.49;
        b(corner-sign*span*.22,y+.56+j*.66,front+.023,span,.22,.11,scaled(wall,j%3===0?1.17:1.07),MAT.stone);
      }
    }
    b(x,y+.32,front+.11,w+.17,.52,.33,scaled(wall,.79));
    const cols=bld?5:3, gap=w/(cols+.15);
    for(let floor=0;floor<floors;floor++){
      const fy=y+1.59+floor*(h-2.7)/(floors-1);
      if(floor>0)b(x,fy-.84,front+.045,w,.13,.19,beige);
      for(let j=0;j<cols;j++){
        const wx=x+(j-(cols-1)/2)*gap;
        if(floor===0&&j===Math.floor(cols/2)) {
          b(wx,y+1.20,front+.06,1.22,2.45,.19,beige);
          b(wx,y+1.16,front+.168,1.00,2.21,.06,kind===1?[.34,.33,.23]:[.22,.295,.25],MAT.paint);
          b(wx+.32,y+1.26,front+.22,.06,.12,.08,[.58,.44,.28],MAT.metal);
          for(let s=0;s<3;s++)b(wx,y+.065+s*.105,front+.55-s*.145,1.50,.105,.38,beige);
        } else windowAt(wx,fy,front+.04,Math.min(1.34,gap*.49),bld?1.48:1.19,mix(window,[.31,.39,.39],r()*.32));
      }
    }
    for(const side of [-1,1]){
      const cx=x+side*w*.37;
      b(cx,y+h+roofH*.84,z-.35,.72,1.53,.81,scaled(wall,.86));
      b(cx,y+h+roofH*.84+.79,z-.35,.85,.10,.96,slates,MAT.roof);
      for(const s of [-1,1])b(cx+s*.15,y+h+roofH*.84+.96,z-.35,.19,.38,.20,[.31,.22,.185],MAT.stone);
    }
    if(kind===3||bld){
      for(const wx of [x-w*.28,x+w*.28]){
        const py=y+h+.48, pz=front-d*.14, sz=bld?.83:.63;
        b(wx,py,pz,sz*1.72,sz*1.39,1.30,wall);
        windowAt(wx,py,pz+.66,sz*.79,sz*.81);
        q(roof,MAT.roof,[wx-sz,py+sz*.52,pz+.79],[wx,py+sz*1.38,pz+.79],[wx,py+sz*1.38,pz-.96],[wx-sz,py+sz*.52,pz-.96]);
        q(roof,MAT.roof,[wx,py+sz*1.38,pz+.79],[wx+sz,py+sz*.52,pz+.79],[wx+sz,py+sz*.52,pz-.96],[wx,py+sz*1.38,pz-.96]);
        t(wall,MAT.stone,[wx-sz,py+sz*.49,pz+.67],[wx+sz,py+sz*.49,pz+.67],[wx,py+sz*1.31,pz+.67]);
      }
    }
    if(bld){
      // A central stone gable and broad tall windows distinguish the clubhouse.
      const W=w*.32,Cx=x,cz=front+.68,top=y+h+1.57;
      b(Cx,y+h*0.52,cz,W,h*.96,1.23,scaled(beige,1.10));
      t(beige,MAT.stone,[Cx-W/2,y+h-.29,cz+.64],[Cx+W/2,y+h-.29,cz+.64],[Cx,top,cz+.64]);
      q(slates,MAT.roof,[Cx-W*.54,y+h-.18,cz+.76],[Cx,top+.13,cz+.76],[Cx,top+.13,z+1.2],[Cx-W*.54,y+h-.18,z+1.2]);
      q(slates,MAT.roof,[Cx,top+.13,cz+.76],[Cx+W*.54,y+h-.18,cz+.76],[Cx+W*.54,y+h-.18,z+1.2],[Cx,top+.13,z+1.2]);
      windowAt(Cx,y+h-.92,cz+.65,1.41,1.26);
      b(Cx,y+1.50,cz+.64,1.52,2.94,.13,beige);
      b(Cx,y+1.35,cz+.74,1.21,2.66,.08,[.23,.28,.245],MAT.paint);
      windowAt(Cx,y+h*.56,cz+.64,1.85,1.72);
    }
  }
  // A low masonry arch with real thickness, a continuous paved crown and
  // buried abutments. Paths, lies and ball collision do not use this mesh.
  function stoneBridge(bx,bz){
  const left=height(bx,bz-5.0)+.03,right=height(bx,bz+5.0)+.03;
  const bridgeAt=z=>{
    const d=z-bz, u=d/5;
    return (left*(1-u)+right*(1+u))*.5+.89*Math.pow(Math.max(0,1-u*u),1.25);
  };
  const lowerAt=z=>{
    const d=z-bz, span=2.48, a=Math.sqrt(Math.max(0,1-(d/span)**2));
    return Math.abs(d)<span ? height(bx,bz)-.055+.97*a : Math.min(height(bx,z)-.39,height(bx,bz)-.055);
  };
  const sideAt=z=>1.15+.19*Math.min(1,Math.abs((z-bz)/5));
  for(let i=0;i<60;i++){
    const z=bz-5+i/6,n=z+1/6,h=bridgeAt(z),g=bridgeAt(n),w=sideAt(z),W=sideAt(n);
    const lo=lowerAt(z),LO=lowerAt(n),grey=scaled([.52,.495,.421],.94+r()*.115);
    const top=scaled(grey,1.12);
    q(top,MAT.stone,[bx-w,h,z],[bx+w,h,z],[bx+W,g,n],[bx-W,g,n]);
    q(grey,MAT.stone,[bx-w,lo,z],[bx+w,lo,z],[bx+W,LO,n],[bx-W,LO,n]);
    for(const side of [-1,1]){
      const x=bx+side*w,X=bx+side*W, arch=Math.abs(z-bz)<2.57;
      const seam=i%2?.014:.002, mid=h-.10, MID=g-.10;
      q(grey,MAT.stone,[x,lo,z],[X,LO,n],[X,MID,n],[x,mid,z]);
      q(top,MAT.stone,[x,mid,z],[X,MID,n],[X,g,n],[x,h,z]);
      if(arch){
        const edge=scaled([.585,.544,.459],.93+r()*.12), sX=side*.035;
        q(edge,MAT.stone,[x+sX,lo,z+seam],[X+sX,LO,n-seam],[X+sX,Math.min(LO+.195,MID),n-seam],[x+sX,Math.min(lo+.195,mid),z+seam]);
      }
    }
  }
  }
  if(classicBurn){
  mark(-1000,()=>house(-24,-24,24,11.8,11.7,4));
  for(const [i,x] of [-98,-84,-68,-53,-41,-5,9,22,35,49,61,73].entries()){
   const j=[-84,-68,-53,-41,-5,9,22,35,49].indexOf(x);
   mark(j<0?null:-1001-j,()=>house(x,-22-i%3*.71,9.3+r()*2.2,8.5+r()*1.7,6.6+r()*3.2,i%4));
  }
  for(let x=-155;x<172;x+=14) house(x,-40-r()*4,8+r()*4,9,6+r()*5,Math.round(r()*3));
  for(let x=-79;x<=72;x+=12.6) {
    const z=-10.4,y=height(x,z),dark=[.22,.26,.23];
    b(x,y+.19,z,.36,.33,.35,curbs);
    bar(built,[x,y+.1,z],[x,y+3.25,z],.085,dark,MAT.metal);
    b(x,y+3.36,z,.25,.26,.25,[.78,.73,.60],MAT.glass);b(x,y+3.51,z,.33,.065,.33,dark,MAT.metal);
  }

  // Long rough-stone boundary wall by the town. Each cap meets its neighbors,
  // but alternating sizes and colours prevent the uniform barrier silhouette.
  for(let i=0,x=-129;x<112;i++){
    const W=.69+r()*.81, z=-15.82;
    if((x< -31||x> -16)&&(x< -1.6||x>2.65)&&(x<59||x>64)){
      const y=height(x,z), h=.55+Math.sin(x*.087)*.07+r()*.10, c=scaled([.52,.49,.42],.87+r()*.34);
      b(x+W*.5,y+h*.31,z,W-.036,h*.83,.52,c);
      b(x+W*.5,y+h*.67,z,W-.017,.15,.61,scaled(c,1.09));
    }
    x+=W;
  }

  stoneBridge(44,burnZ(44));
  function shoreRock(x,z,radius,clr){
    const rockRandom=rng(Math.imul(Math.round(x*997),17317)^Math.imul(Math.round(z*991),23957));
    // Preserve the existing shoreline placement stream outside this mesh.
    for(let i=0;i<32;i++)r();
    const y=groundHeight(x,z)-radius*.14,base=[],shoulder=[],cap=[];
    const width=radius*(.86+rockRandom()*.28),length=radius*(.58+rockRandom()*.39),skew=rockRandom()*TAU;
    const rise=radius*(.42+rockRandom()*.39),sectors=9,shift=(rockRandom()-.5)*radius*.27;
    for(let i=0;i<sectors;i++){
      const a=i*TAU/sectors+skew, k=.80+rockRandom()*.37;
      const X=Math.cos(a)*width*k,Z=Math.sin(a)*length*k;
      base.push([x+X*.84,y+radius*(.01+rockRandom()*.16),z+Z*.84]);
      shoulder.push([x+X,y+rise*(.42+rockRandom()*.26),z+Z]);
      cap.push([x+X*(.67+rockRandom()*.15)+shift,y+rise*(.79+rockRandom()*.17),z+Z*(.67+rockRandom()*.15)]);
    }
    const crown=[x+shift,y+rise*(.90+rockRandom()*.08),z-radius*.06];
    for(let i=0;i<sectors;i++){
      const j=(i+1)%sectors, c=scaled(clr,.90+rockRandom()*.17);
      q(scaled(c,.91),MAT.stone,base[i],base[j],shoulder[j],shoulder[i]);
      q(c,MAT.stone,shoulder[i],shoulder[j],cap[j],cap[i]);
      t(scaled(c,1.04),MAT.stone,cap[i],cap[j],crown);
    }
  }
  for(let i=0;i<303;i++){
    const x=-76+i*.5,xx=x+.5,z=burnZ(x),zz=burnZ(xx);
    const Y=(X,Z)=>height(X,Z)+.088;
    quad(water,[.32,.41,.42],MAT.water,[x,Y(x,z+.20),z-1.68],[xx,Y(xx,zz+.20),zz-1.68],[xx,Y(xx,zz+.20),zz+1.68],[x,Y(x,z+.20),z+1.68]);
    if(i%3===0)for(const side of [-1,1]){
      const xx=x+(r()-.5)*.8,v=z+side*(1.68+r()*.44),size=.089+r()*.245;
      shoreRock(xx,v,size,scaled([.455,.427,.354],.80+r()*.30));
      if(r()<.55)shoreRock(xx-.48,v+side*.36,size*.64,scaled([.48,.455,.385],.78+r()*.37));
    }
  }
  for(let z=12;z<381;z+=3.8) {
    const x=-67-7*Math.sin(z*.023),y=height(x,z);
    b(x,y+.20,z,.075,.52,.075,[.71,.68,.59],MAT.paint);
    b(x,y+.43,z,.082,.054,.082,[.89,.865,.77],MAT.paint);
  }

  }else if(dyke){
    // Dyke opens onto linksland. Low cottages sit behind and to the left of the tee.
    house(-84,-44,17,13,7.8,3);
    for(let i=0;i<8;i++)house(-142+i*13,-55-i%3*3,9+r()*2,8+r()*2,6+r()*3,i%4);
    for(let z=18;z<454;z+=7.5){
      const x=dryStoneEdge(z)+.1,y=at(x,z)[1];
      b(x,y+.199,z,.071,.48,.071,[.795,.768,.671],MAT.paint);
      b(x,y+.443,z,.074,.04,.074,[.92,.895,.81],MAT.paint);
    }
    // A low dry-stone edge outside play leaves the gorse and green unobstructed.
    for(let z=31;z<335;){
      const w=.85+r()*.70,x=91+2*Math.cos(z*.019),y=at(x,z+w/2)[1];
      const h=.45+r()*.19,c=scaled([.52,.484,.413],.83+r()*.34);
      b(x,y+h*.34,z+w/2,.61,h*.82,w-.035,c);
      b(x,y+h*.78,z+w/2,.66,.17,w-.047,scaled(c,1.10));z+=w;
    }
  }

  function approachHouse(x,z,w,d,h,kind){
    const from=built.length;
    house(x,z,w,d,h,kind);
    for(let i=from;i<built.length;i+=7)built[i+2]=2*z-built[i+2];
  }
  if(currentHole.theme==='road'){
    const [x,z]=[34,52];
    const y=groundHeight(x,z);
    // Recessed windows, wings of different heights and a sandstone corner
    // plinth give the Road Hole a recognisable obstacle from the tee.
    approachHouse(x+19,z+8,26,22,12.4,4);
    approachHouse(x+30,z+15,19,23,11.0,3);
    approachHouse(x+48,z+23,20,19,12,4);
    approachHouse(x+27,z+33,28,21,13.7,4);
    b(x+19,y+.52,z-2.8,27.5,1.08,1.05,[.59,.503,.40]);
    for(let i=0;i<45;i++){
      const wx=x+6.6+i*.98,wz=z-4.1-.25*Math.cos(i*.24),hy=groundHeight(wx,wz);
      b(wx,hy+.29,wz,.94,.59,.56,scaled([.52,.46,.352],.84+r()*.21));
    }
  }
  if(currentHole.theme==='town'){
    const [base,width,skew]=currentHole.water??[0,0,0];
    const atBurn=currentHole.burnAt??(x=>base+skew*x+2.6*Math.sin(x*.065));
    if(width>0){
      const x0=bounds[0]+3,x1=bounds[1]-3,w=width*.47;
      const ribbon=(x,z)=>Math.min(groundHeight(x,z-width*.83),groundHeight(x,z+width*.83))-.12;
      for(let x=x0;x<x1;x+=.57){
        const x2=Math.min(x1,x+.57),z=atBurn(x),z2=atBurn(x2);
        const y=ribbon(x,z),g=ribbon(x2,z2);
        quad(water,[.32,.42,.42],MAT.water,[x,y,z-w],[x2,g,z2-w],[x2,g,z2+w],[x,y,z+w]);
        if(r()<.48)for(const side of [-1,1]){
          const xx=x+(r()-.5)*.51,Z=z+side*(w+.15+r()*.32),h=.09+r()*.22;
          b(xx,groundHeight(xx,Z)+h*.13,Z,h*(.65+r()),h*.7,h*.67,scaled([.49,.47,.40],.83+r()*.24));
        }
      }
      stoneBridge(41,atBurn(41));
    }
    const skylineZ=pin[1]+34;
    mark(-1800,()=>approachHouse(pin[0]-18,skylineZ+2,24,16,12.1,4));
    for(let i=0;i<13;i++){
      const x=pin[0]-104+i*15;
      if(Math.abs(x-(pin[0]-18))<15)continue;
      const j=[-74,-59,-44,-1,14,29,44,59].indexOf(x-pin[0]);
      mark(j<0?null:-1801-j,()=>approachHouse(x,skylineZ+8+r()*7,11+r()*3,11+r()*4,7.2+r()*4,i%4));
    }
    for(let i=0;i<10;i++){
      const x=pin[0]-57+i*13,z=skylineZ-5,height=groundHeight(x,z);
      bar(built,[x,height+.19,z],[x,height+3.45,z],.086,[.25,.25,.23],MAT.metal);
      b(x,height+3.51,z,.28,.29,.26,[.71,.66,.49],MAT.glass);
      b(x,height+3.7,z,.36,.078,.31,[.28,.26,.21],MAT.metal);
    }
  }
  if(other){
    // Use the active hole's authored layout. Never transplant hole 2's
    // cottages, landmarks or out-of-bounds fences onto another tee.
    const driftSeed=rng(4041+currentHole.number*171);
    for(let i=0;i<70;i++){
      const side=i%2?-1:1, z=tee[1]+(layoutLength+18)*driftSeed()-7, x=fairCentre(z)+side*(18+48*driftSeed());
      if((surface(x,z)!=='heavy'&&surface(x,z)!=='out')||nearPin(x,z))continue;
      if(driftSeed()<.28){
        const scale=.20+.38*driftSeed(),y=groundHeight(x,z);
        const ash=[.47,.45,.39];
        b(x,y+scale*.12,z,scale,scale*.33,scale*.80,scaled(ash,.77+.38*driftSeed()));
      }
    }
  }

  // Multiple crossed peel silhouettes approximate airy shrub foliage from every side, with darker geometric branches anchored below.
  const leaves=[[.25,.31,.16],[.27,.34,.15],[.31,.37,.155],[.31,.36,.17],[.36,.40,.19],[.38,.40,.20]];
  function sprig(x,y,z,half,h,ang,tone,mat=MAT.leafCard,variant=null){
    const c=Math.cos(ang)*half,d=Math.sin(ang)*half;
    const windward=mat===MAT.fescue?.33:mat===MAT.grassCard?.20:mat===MAT.heather?.10:0;
    const slant=h*(r()-.47)*.41,ox=Math.cos(ang-.7)*slant+h*windward*.94,oz=Math.sin(ang-.7)*slant+h*windward*.37;
    const a=[x-c,y,z-d],b=[x+c,y,z+d],p=[x+c+ox,y+h,z+d+oz],q=[x-c+ox,y+h,z-d+oz];
    const flip=variant!==null&&Math.sin(ang*23)>.05;
    const u=variant===null?0:crownUV(variant,Number(flip)),v=variant===null?1:crownUV(variant,Number(!flip));
    const u0=[u,1,tone],u1=[v,1,tone],v0=[u,0,tone],v1=[v,0,tone];
    foliage.push(...a,...u0,mat,...b,...u1,mat,...p,...v1,mat,
                 ...a,...u0,mat,...p,...v1,mat,...q,...v0,mat);
  }
  function gorse(x,z,size,leafMix=MAT.gorse){
    const y=height(x,z);
    for(let i=0;i<27;i++){
      const a=i*2.39996+r()*.33,d=(.16+.63*r())*size;
      const X=x+Math.sin(a)*d,Z=z+Math.cos(a)*d;
      if(i<14){
        const y0=height(X,Z);
        const sq=.018*size, Y=y0+size*(.24+r()*.35);
        bar(foliage,[x+(X-x)*.64,y-.055,z+(Z-z)*.64],[X,Y,Z],sq,scaled(leaves[i%leaves.length],.68),MAT.stone);
      }
      const A=a+r()*.62;
      const s=.45+r()*.28, up=size*(.04+r()*.26);
      const tint=.29+r()*.44;
      sprig(X,height(X,Z)+up*.57,Z,size*s*.51,size*(.45+r()*.33),A,tint,leafMix);
      if(i%3!==0)sprig(X,height(X,Z)+up*.29,Z,size*s*.42,size*(.45+r()*.32),A+1.54,tint*.95,leafMix);
      if(i%3===0)sprig(X,height(X,Z)-.09,Z,size*s*.42,size*(.28+r()*.16),A+.76,tint*.68,leafMix);
    }
  }
  const gorseRng=rng(44173+currentHole.number*375);
  for(let i=0;i<(other?108:126);i++){
    const z=other?tee[1]+gorseRng()*layoutLength:8+gorseRng()*(dyke?430:385);
    const x=other?fairCentre(z)+(i%2?-1:1)*(29+gorseRng()*49):
      dyke?(i%4===0?-49-gorseRng()*28:dykeFairway(z)+37+gorseRng()*29):(i%2?-44-gorseRng()*34:72+gorseRng()*18);
    if(!['heavy','out','rough'].includes(surface(x,z)))continue;
    if(Math.hypot(x-pin[0],z-pin[1])<29)continue;
    const h=.64+gorseRng()*1.60;
    const accent=Math.sin(x*.29+z*.088)*.61+Math.cos(z*.067)*.39;
    gorse(x,z,h*(accent>.60?.65:accent<-.71?.77:1),accent>.60?MAT.heather:accent<-.71?MAT.leafCard:MAT.gorse);
  }
  if(dyke){
    for(const [x,z,r] of [[36,26,1.35],[40,39,1.90],[43,45,2.1],[48,41,1.60],[49,55,1.72],[51,60,1.3],[56,67,1.8],[54,78,1.8],[60,84,1.5],[58,101,2.2],[64,117,1.83],[61,133,2.42],[55,172,1.60],[62,192,1.9]])
      if(['rough','heavy'].includes(surface(x,z)))gorse(x,z,r);
  }else if(classicBurn){
    gorse(-16,17,1.43);gorse(-18,20,1.76);gorse(-18.5,17.4,.74);gorse(-20.1,19.5,1.20);
    gorse(-11.98,13.3,.67);gorse(-22.8,22,1.3);gorse(-24.4,23.5,.9);
  }
  // Rounded roots and tapered cylindrical trunks leave real gaps between
  // branches. Separate short hawthorn, broad sycamore and open-grown pine
  // silhouettes; groups stay outside in-play ground on this links opening.
  const sceneryRandom=rng(784121);
  const vine=(a,b,r0,r1,color,seed)=>{
    if(Math.hypot(...b.map((v,k)=>v-a[k]))<.01)return;
    roundedTimber(foliage,MAT.bark,[[a,r0],[b,r1]],color,r0>.15?10:7,{seed});
  };
  const treeLayout={...currentHole,tee,pin,bounds};
  function tree(model){
    const {x,z,H:h,kind:species}=model;
    const start=foliage.length,{r:R,R:radius,at:track}=oldTreeRig(model,oldTreeGround(treeLayout,height,x,z));
    const kind=species===2?'pine':species===1?'sycamore':'hawthorn';
    const colour=crownHabit(kind,model.seed).bark,treeMat=species===2?MAT.pine:MAT.treeLeaves;
    grownCrown(foliage,MAT.bark,treeMat,track,h,radius,kind,model.seed,1);
    for(let k=0;k<4;k++){
      const ang=k*TAU/4+R()*.65,D=h*(.047+R()*.045);
      const X=x+Math.sin(ang)*D,Z=z+Math.cos(ang)*D;
      vine(track(.042),[X,fringe(X,Z)[1]-.055,Z],radius*.72,.012,colour,model.seed+k);
    }
    flightTrees.push(flightTreeEnvelope(foliage,start,x,z));
    if(replaced?.treeIds.has(model.id))omit.tree.push([start,foliage.length]);
  }
  for(const model of oldCourseTrees(treeLayout))tree(model);

  function windTuft(x,z,kind,size){
    const R=sceneryRandom,y=groundHeight(x,z)-.028,mat=[MAT.grassCard,MAT.fescue,MAT.heather][kind];
    const a=R()*TAU,sw=kind===1?.18:kind===2?.27:.22;
    const h=size*(kind===2?.46:1.),w=size*sw*2.8;
    const shade=(kind===0?.46:kind===1?.63:.36)+R()*.27;
    sprig(x,y,z,w,h,a,shade,mat);
    sprig(x,y,z,w*.93,h*(.78+R()*.28),a+1.49,shade*.91,mat);
    if(size>.28&&R()<.52)sprig(x+(R()-.5)*size*.48,y,z+(R()-.5)*size*.48,w*.90,h*.87,a+.86,shade*.88,mat);
  }
  // Tight bentgrass collars just outside mown edges, followed by golden
  // windblown fescue, darker reed pockets and patch islands of low heather.
  // Samples are visual only and never add plants to tee, green, fairway or water.
  const groundRough=new Set(['rough','heavy','out']);
  const patches=other?[
    [tee[0]-16,tee[1]+10,18,22,1450],[tee[0]+15,tee[1]+7,17,20,1320],
    [pin[0]-25,pin[1],19,25,1320],[pin[0]+24,pin[1]+4,18,26,1320],
    [fairCentre(tee[1]+layoutLength*.39)-34,tee[1]+layoutLength*.39,37,layoutLength*.29,1740],
    [fairCentre(tee[1]+layoutLength*.53)+35,tee[1]+layoutLength*.53,36,layoutLength*.31,1740],
  ]:dyke?[[-16,18,16,24,1350],[21,13,14,21,1450],[-36,112,20,115,1570],[49,120,21,114,1550],
    [-39,291,19,114,1480],[52,333,22,101,1390],[-36,433,16,23,980],[46,440,17,24,1090]]:[[-10.7,14,13,16,1500],[12,7,14,13,980],[-21,338,22,22,1030],[29,355,17,20,1100],
                 [-46,121,22,111,1330],[65,135,22,122,1420],[-47,265,24,106,1080],[70,290,18,80,900]];
  for(const [cx,cz,rx,rz,count] of patches){
    for(let i=0;i<count;i++){
      const dx=sceneryRandom()*2-1,dz=sceneryRandom()*2-1;
      if(dx*dx+dz*dz>.98)continue;
      const x=cx+dx*rx,z=cz+dz*rz,lie=surface(x,z);
      if(!groundRough.has(lie)||Math.abs(z-burnZ(x))<2.10||nearPin(x,z))continue;
      if(classicBurn&&Math.abs(x-(94+3.5*Math.sin(z*.023)))<2.48&&z>19&&z<267)continue;
      const [wrack,drain]=roughPattern(x,z);
      const edge=lie==='rough'&&[surface(x-1.6,z),surface(x+1.6,z),surface(x,z+1.6),surface(x,z-1.6)].some(v=>!groundRough.has(v)&&v!=='water');
      if(edge){
        if(sceneryRandom()<.32&&wrack>-.52)windTuft(x,z,0,.065+.077*sceneryRandom());
        continue;
      }
      const lush=drain>.22,heather=drain<-.46&&wrack<.32;
      const kind=heather?2:lush?0:1;
      if(sceneryRandom()>Math.min(.76,.11+.42*Math.max(0,wrack)+.24*Math.max(0,drain)+.17*Number(heather)))continue;
      const size=(.16+.33*sceneryRandom())*(lie==='heavy'?1.31:1)*(heather?1.26:1.);
      windTuft(x,z,kind,size);
    }
  }
  // Wind lays near rough into meandering, overlapping drifts rather than
  // isolated dots. The cut-out gaps deliberately let the ground show through.
  for(const [x0,z0,RX,RZ] of other?[[tee[0]-16,tee[1]+7,9,13],[tee[0]+15,tee[1]+14,10,12],[pin[0]-26,pin[1]+1,8,11],[pin[0]+26,pin[1]+4,8,12]]:dyke?[[-13,16,7,9],[13,13,9,10],[35,43,9,11],[37,112,7,15],[-43,428,7,11],[49,442,8,7]]:[[-12.5,12,6.8,7.0],[12.0,12,5.2,6.9],[-30.5,27,5.7,11.0],[30.5,361,6.7,8.0],[-20.8,349,5.4,11.0]]){
    for(let i=0;i<38;i++){
      const a=i*2.39996+sceneryRandom()*.56,d=Math.sqrt(sceneryRandom());
      const x=x0+Math.cos(a)*RX*d,z=z0+Math.sin(a)*RZ*d;
      const [wrack,drain]=roughPattern(x,z);
      if(!groundRough.has(surface(x,z))||wrack+.35*drain<-.22)continue;
      const kind=drain>.26?0:drain<-.48?2:1, span=.53+.93*sceneryRandom();
      for(let j=0;j<14;j++){
        const d=Math.sqrt(sceneryRandom())*span,a=sceneryRandom()*TAU;
        const X=x+Math.cos(a)*d,Z=z+Math.sin(a)*d*.61;
        if(!groundRough.has(surface(X,Z))||Math.abs(Z-burnZ(X))<2.1)continue;
        const h=kind===2?.18+sceneryRandom()*.19:.19+sceneryRandom()*.39;
        windTuft(X,Z,kind,h);
      }
    }
  }
  // Populate the fairway edges along the whole routing, not only the
  // authored foreground patches. Stagger dense drifts and lower intervening
  // grass so a drive that misses a fairway lands in a visibly taller lie.
  const drift=rng(731217);
  for(let z=tee[1]+22;z<pin[1]+22;z+=5)for(const side of [-1,1]){
    const cx=fairCentre(z);
    for(let i=0;i<32;i++){
      const dz=z+(drift()-.5)*7.5;
      const x=cx+side*((dyke?21:other?13:34)+drift()*(other?42:dyke?29:27));
      const lie=surface(x,dz);
      if((lie!=='rough'&&lie!=='heavy')||Math.abs(dz-burnZ(x))<2.1)continue;
      if([surface(x-.25,dz),surface(x+.25,dz),surface(x,dz-.25),surface(x,dz+.25)].includes('green'))continue;
      const [wrack,drain]=roughPattern(x,dz);
      const verge=lie==='rough'&&[[x-1.6,dz],[x+1.6,dz],[x,dz-1.6],[x,dz+1.6]].some(p=>surface(...p)==='fairway');
      if(drift()>(verge?.67:.30+.26*Math.max(0,wrack)+.14*Math.max(0,drain)))continue;
      const kind=verge||drain>.18?0:drain<-.49&&drift()<.46?2:1;
      const size=verge?(.076+.10*drift()):(.17+.37*drift())*(lie==='heavy'?1.22:.85);
      windTuft(x,dz,kind,size);
    }
  }
  // A distinct thin reed bed runs in intermittent groups along the damp Burn.
  if(classicBurn)for(let i=0;i<460;i++){
    const x=-55+sceneryRandom()*108,dist=(sceneryRandom()<.51?-1:1)*(1.95+sceneryRandom()*.68),z=burnZ(x)+dist;
    const lie=surface(x,z),[wrack,wetland]=roughPattern(x,z);
    if(x>37.5&&x<50.5||!groundRough.has(lie)||wetland+wrack<-.03)continue;
    windTuft(x,z,0,.24+sceneryRandom()*.41);
  }
  // Delicate individual bent stalks break the thicker grass silhouettes.
  for(let i=0;i<1750;i++){
    const z=tee[1]+sceneryRandom()*(pin[1]-tee[1]+24),x=other?fairCentre(z)+(i%2?-1:1)*(13+sceneryRandom()*57):i%2?-8-sceneryRandom()*50:14+sceneryRandom()*71,s=surface(x,z);
    const [wrack,drain]=roughPattern(x,z);
    if(!groundRough.has(s)||wrack+drain<-.06)continue;
    const h=.12+sceneryRandom()*.34,w=.009+sceneryRandom()*.008;
    for(let j=0;j<3;j++){
      const a=sceneryRandom()*TAU,dx=Math.sin(a)*w,dz=Math.cos(a)*w;
      const xx=x+(sceneryRandom()-.5)*.24,zz=z+(sceneryRandom()-.5)*.22,H=h*(.62+sceneryRandom()*.56),lean=H*.36;
      if(!groundRough.has(surface(xx+lean*.42,zz+.05*H)))continue;
      const y=groundHeight(xx,zz)-.013;
      const c=scaled(mix([.32,.37,.19],[.62,.527,.27],sceneryRandom()),.86+sceneryRandom()*.24);
      const A=[xx+lean*.42,y+.58*H,zz+.05*H],B=[xx+lean,y+H,zz+.145*H];
      const left=[A[0]-dx*.55,A[1],A[2]-dz*.55],right=[A[0]+dx*.55,A[1],A[2]+dz*.55];
      reedQuad(c,[xx-dx,y,zz-dz],[xx+dx,y,zz+dz],right,left,H*.15);
      reedTri(scaled(c,1.15),left,right,B,H*.35);pointFlex([1,2],H*.15);
    }
  }

  // The putting surface is a smooth texture, not blade geometry. Short-cut
  // fairway can show tiny leaves close up; rough has stiffer, irregular blades
  // and a second population of taller tufts along its drainage and wind lines.
  const stations=other?[
    [tee[0],tee[1],15,17,6300],[pin[0],pin[1],26,23,4100],
    [tee[0]-15,tee[1],12,14,3900,true],[tee[0]+15,tee[1],12,14,3900,true],
    [pin[0]-25,pin[1],14,17,2700,true],[pin[0]+25,pin[1],14,17,2700,true],
  ]:dyke?[[0,8,15,17,7200],[15,423,26,23,4200],
    [-15,12,11,14,4700,true],[15,11,11,14,4400,true],[-32,426,12,13,3100,true],[36,426,14,19,3000,true]]:
    [[0,8,15,17,7200],[7,353,22,22,4200],
      [-15,12,11,14,4700,true],[15,11,11,14,4400,true],[-20,348,12,12,3100,true],[29,355,11,15,3000,true]];
  for(let z=tee[1]+19;z<pin[1]-(classicBurn?21:7);z+=21){
    stations.push([fairCentre(z),z,dyke?30:other?36:45,18,780]);
  }
  for(const [cx,cz,rx,rz,count,roughOnly=false] of stations){
    for(let i=0;i<count;i++){
      const x=cx+(2*r()-1)*rx,z=cz+(2*r()-1)*rz;
      if(Math.hypot((x-cx)/rx,(z-cz)/rz)>.98)continue;
      const lie=surface(x,z);
      if(lie==='green'||lie==='water'||lie==='out'||lie==='sand')continue;
      const short=lie==='tee'||lie==='fairway';
      if(roughOnly&&short)continue;
      if([surface(x-.12,z),surface(x+.12,z),surface(x,z-.12),surface(x,z+.12)].includes('green'))continue;
      const [wrack,drain]=short?[0,0]:roughPattern(x,z);
      const damp=Math.sin(x*.72+z*.37)+Math.cos(z*.54-x*.21);
      const cut=lie==='tee'?(.012+r()*.017):(.018+r()*.027);
      const h=short?cut:cut*(3.25+.92*Math.max(0,wrack))*(lie==='heavy'?1.32:1);
      const y=groundHeight(x,z)-.009,w=short?.005+r()*.004:.007+r()*.007;
      const dark=short?[.31,.397,.183]:drain>.22?[.294,.346,.152]:[.361,.350,.152];
      const sun=short?[.399,.465,.229]:drain>.22?[.432,.439,.221]:[.608,.511,.241];
      const c=scaled(mix(dark,sun,r()),.87+r()*.27);
      if(damp<-.3&&r()<.32)continue;
      for(let j=0;j<(short?1:2);j++){
        const a=r()*TAU,dx=Math.sin(a)*w,dz=Math.cos(a)*w;
        reedTri(c,[x-dx,y,z-dz],[x+dx,y,z+dz],[x+h*.32,y+h*(.84+r()*.35),z+h*.34],h*.23);
      }
    }
  }
  for(const x of [tee[0]-1.8,tee[0]+1.8])
    teeMarker({arr:teeMarks,x,z:tee[1],ground:groundHeight,tri,quad,MAT,code:8});
  const edgeSet=new Set(['rough','heavy']);
  localCourseProps({out:foliage,tri,quad,MAT,code:8,number:currentHole.number,route:currentHole.route??[tee,pin],ground:groundHeight,
    allowed:(x,z,pad)=>[[x,z],[x-pad,z],[x+pad,z],[x,z-pad],[x,z+pad]].every(p=>edgeSet.has(surface(...p)))});
  flexData.length=foliage.length/7*4;
  return {built,teeMarks,foliage,water,flightTrees,omit,flex:Float32Array.from(flexData,v=>v??0)};
}
