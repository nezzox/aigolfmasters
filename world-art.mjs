import {height,surface,burnZ} from './course.mjs';

export const MAT={ground:1,rough:2,water:3,foliage:4,stone:5,roof:6,glass:7,paint:8,metal:9,flag:10,ball:11,leafCard:13,grassBlade:14,treeLeaves:16,grassCard:17,asphalt:18};
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const scaled=(c,v)=>c.map(x=>Math.max(0,Math.min(1,x*v)));
const TAU=Math.PI*2;
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296;};}

export function buildWorld({tri,quad,box,bar,at,fringe}) {
  const built=[], foliage=[], water=[], flexData=[];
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
  for(let z=20;z<267;z+=1.2) {
    for(let i=0;i<4;i++){
      const lo=i-2, hi=i-1;
      const center=Z=>94+3.5*Math.sin(Z*.023);
      const positions=[[center(z)+lo,z],[center(z)+hi,z],[center(z+1.2)+hi,z+1.2],[center(z+1.2)+lo,z+1.2]];
      q(road,MAT.asphalt,...positions.map(([X,Z])=>[X,height(X,Z)+.047,Z]));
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
    b(x,y+h-.09,front+.12,w+.31,.24,.31,beige,MAT.stone);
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
  house(-24,-24,24,11.8,11.7,4);
  for(const [i,x] of [-98,-84,-68,-53,-41,-5,9,22,35,49,61,73].entries()) house(x,-22-i%3*.71,9.3+r()*2.2,8.5+r()*1.7,6.6+r()*3.2,i%4);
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

  // A low masonry arch with real thickness, a continuous paved crown and
  // buried abutments. Paths, lies and ball collision do not use this mesh.
  const bx=44,bz=burnZ(bx),left=height(bx,bz-5.0)+.03,right=height(bx,bz+5.0)+.03;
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
  function shoreRock(x,z,radius,clr){
    const y=height(x,z)-radius*.16, points=[], caps=[];
    const width=radius*(.86+r()*.25),length=radius*(.56+r()*.40), skew=r()*.4;
    for(let i=0;i<7;i++){
      const a=i*TAU/7+skew, k=.66+r()*.59;
      points.push([x+Math.cos(a)*width*k,y+radius*(.05+r()*.24),z+Math.sin(a)*length*k]);
      caps.push([x+Math.cos(a)*width*k*.64,y+radius*(.37+r()*.54),z+Math.sin(a)*length*k*.64]);
    }
    const crown=[x+radius*.17,y+radius*(.77+r()*.27),z-radius*.08];
    for(let i=0;i<7;i++){
      const j=(i+1)%7, c=scaled(clr,.82+r()*.28);
      q(c,MAT.stone,points[i],points[j],caps[j],caps[i]);
      t(scaled(c,1.07),MAT.stone,caps[i],caps[j],crown);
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

  // Multiple crossed peel silhouettes approximate airy shrub foliage from every side, with darker geometric branches anchored below.
  const leaves=[[.25,.31,.16],[.27,.34,.15],[.31,.37,.155],[.31,.36,.17],[.36,.40,.19],[.38,.40,.20]];
  function sprig(x,y,z,half,h,ang,tone,mat=MAT.leafCard){
    const c=Math.cos(ang)*half,d=Math.sin(ang)*half;
    const slant=h*(r()-.47)*.34,ox=Math.cos(ang-.7)*slant,oz=Math.sin(ang-.7)*slant;
    const a=[x-c,y,z-d],b=[x+c,y,z+d],p=[x+c+ox,y+h,z+d+oz],q=[x-c+ox,y+h,z-d+oz];
    const u0=[0,1,tone],u1=[1,1,tone],v0=[0,0,tone],v1=[1,0,tone];
    foliage.push(...a,...u0,mat,...b,...u1,mat,...p,...v1,mat,
                 ...a,...u0,mat,...p,...v1,mat,...q,...v0,mat);
  }
  function gorse(x,z,size){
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
      sprig(X,height(X,Z)+up*.57,Z,size*s*.51,size*(.45+r()*.33),A,tint);
      if(i%3!==0)sprig(X,height(X,Z)+up*.29,Z,size*s*.42,size*(.45+r()*.32),A+1.54,tint*.95);
      if(i%3===0)sprig(X,height(X,Z)-.09,Z,size*s*.42,size*(.28+r()*.16),A+.76,tint*.68);
    }
  }
  for(let i=0;i<126;i++){
    const z=8+r()*385, x=i%2?-44-r()*34:72+r()*18;
    if(['fairway','green','tee','water'].includes(surface(x,z))) continue;
    // Unplanted viewpoints and views close to the putting surface.
    if(z>329&&z<372&&x>-32&&x<50)continue;
    gorse(x,z,.65+r()*1.66);
  }
  gorse(-16,17,1.43);gorse(-18,20,1.76);gorse(-18.5,17.4,.74);gorse(-20.1,19.5,1.20);
  gorse(-11.98,13.3,.67);gorse(-22.8,22,1.3);gorse(-24.4,23.5,.9);
  for(let i=0;i<44;i++) {
    // Wind-trained trees beyond the playing surface. Lean and tiers vary by
    // specimen; taper the visible branches into crossed translucent crowns.
    const z=i<30?-64-r()*66:86+r()*243, x=i<30?-142+r()*307:-101-r()*33;
    const y=fringe(x,z)[1],h=3.0+r()*6.0, lean=(r()-.35)*h*.38;
    const trunk=[.32,.259,.166], width=h*(.16+r()*.17), bark=scaled(trunk,.79+r()*.33);
    const base=[x,y-.06,z], bend=[x+lean*.46,y+h*.38,z-.14], fork=[x+lean*.76,y+h*.64,z+.15];
    bar(foliage,base,bend,.14+h*.035,bark,MAT.stone);
    bar(foliage,bend,fork,.093+h*.021,bark,MAT.stone);
    const tiers=7+Math.floor(r()*5);
    for(let j=0;j<tiers;j++){
      const a=j*2.39996+r()*.29, ht=(j+.6+r()*.56)/tiers;
      const d=(.41+.75*Math.sin(ht*Math.PI))*width*(.69+r()*.41), sx=x+lean*(.68+ht*.54);
      const px=sx+Math.cos(a)*d,pz=z+Math.sin(a)*d,py=y+h*(.47+ht*.45);
      const root=ht<.4?bend:fork, mid=[(root[0]+px)*.5,py-h*.11,(root[2]+pz)*.5];
      bar(foliage,root,mid,.044+h*.007,bark,MAT.stone);
      bar(foliage,mid,[px,py,pz],.030+h*.004,bark,MAT.stone);
      for(let l=0;l<5;l++){
        const w=h*(.115+r()*.077), ang=l*TAU/5+a, o=w*(.40+r()*.51);
        const X=px+Math.cos(ang)*o,Y=py+(r()-.34)*w*.77,Z=pz+Math.sin(ang)*o;
        const tone=.31+ht*.34+r()*.24;
        sprig(X,Y-w*.77,Z,w*.93,w*1.75,ang,tone,MAT.treeLeaves);
        sprig(X,Y-w*.66,Z,w*.76,w*1.50,ang+1.54,tone*.94,MAT.treeLeaves);
      }
    }
  }

  // Strand geometry roots into the same surface the ball uses, including at the
  // burn edge. Small clumps are kept outside the mown playing corridors.
  for(let i=0;i<2900;i++){
    const z=-2+r()*384,x=(i%2?-20-r()*58:55+r()*28),s=surface(x,z);
    if(s!=='rough'&&s!=='heavy'&&s!=='out')continue;
    if((i%5!==0)&&Math.sin(x*.71+z*.10)+Math.cos(z*.32)<.4)continue;
    const y=height(x,z)-.014,h=.09+r()*.41,w=.014+r()*.020;
    for(let j=0;j<4;j++){
      const a=r()*TAU,dx=Math.sin(a)*w,dz=Math.cos(a)*w;
      const xx=x+(r()-.5)*.24,zz=z+(r()-.5)*.22,H=h*(.59+r()*.67),lean=H*.28;
      const c=scaled(mix([.32,.36,.19],[.53,.465,.235],r()),.78+r()*.31);
      const A=[xx, y+.60*H, zz],B=[xx+lean*.7, y+H, zz+lean];
      const left=[A[0]-dx*.64,A[1],A[2]-dz*.64],right=[A[0]+dx*.64,A[1],A[2]+dz*.64];
      reedQuad(c,[xx-dx,y,zz-dz],[xx+dx,y,zz+dz],right,left,H*.15);
      reedTri(scaled(c,1.13),left,right,B,H*.35);pointFlex([1,2],H*.15);
      if(i%9===0)tri(foliage,[.62,.525,.30],MAT.foliage,B,[B[0]+.018,B[1]-.02,B[2]-.005],[B[0]+.028,B[1]+.092,B[2]+.025]);
    }
  }
  // Uneven shoulders collect bent dune grasses into dense overlapping tufts.
  // Choose only existing rough/out edges; the underlying lie never changes.
  for(const [cx,cz,rx,rz,count] of [[-13,12,16,19,1140],[16,8,16,12,820],[-22,336,19,23,730],[32,350,18,18,820],[-49,161,22,141,650],[70,215,16,137,720]]){
    for(let i=0;i<count;i++){
      const x=cx+(2*r()-1)*rx,z=cz+(2*r()-1)*rz;
      if(Math.hypot((x-cx)/rx,(z-cz)/rz)>.95)continue;
      if((x-7)**2+(z-353)**2<2.6)continue;
      const lie=surface(x,z);
      if(!['rough','heavy','out'].includes(lie))continue;
      const pocket=Math.sin(x*.84+z*.37)+Math.cos(z*.53-x*.32)+.49*Math.sin(z*.92);
      if(pocket<.52&&r()<.96)continue;
      const y=height(x,z)-.06,a=r()*TAU,h=.15+r()*.28,w=.09+r()*.14, shade=.34+r()*.40;
      sprig(x,y,z,w,h,a,shade,MAT.grassCard);sprig(x,y,z,w*.88,h*.94,a+1.57,shade*.95,MAT.grassCard);
    }
  }

  // Groomed grass is visible as actual strands only close to the camera.
  // Reserve taller golden blades for outside the evenly clipped tee and green.
  const stations=[[0,8,15,17,8900],[7,353,16,16,7000],[2,8,8,10,23500],[7,353,7,9,13400]];
  for(let z=39;z<328;z+=26)stations.push([16+9*Math.sin(z*.013),z,37,18,390]);
  for(const [cx,cz,rx,rz,count] of stations){
    for(let i=0;i<count;i++){
      const x=cx+(2*r()-1)*rx,z=cz+(2*r()-1)*rz;
      if(Math.hypot((x-cx)/rx,(z-cz)/rz)>.98)continue;
      if((x-7)**2+(z-353)**2<1.6)continue;
      const lie=surface(x,z);
      if(lie==='water'||lie==='out')continue;
      const short=['tee','green','fairway'].includes(lie);
      const damp=Math.sin(x*.72+z*.37)+Math.cos(z*.54-x*.21);
      const y=height(x,z)-.008,h=(.016+r()*.027)*(short?1:2.34),w=.0031+r()*.0041;
      const c=scaled(mix(short?[.274,.367,.148]:[.394,.405,.173],short?[.404,.463,.219]:[.631,.523,.247],r()),.78+r()*.36);
      if(damp<-.3&&r()<.32)continue;
      for(let j=0;j<2;j++){
        const a=r()*TAU,dx=Math.sin(a)*w,dz=Math.cos(a)*w;
        reedTri(c,[x-dx,y,z-dz],[x+dx,y,z+dz],[x+h*.32,y+h*(.82+r()*.51),z+h*.34],h*.23);
      }
    }
  }
  flexData.length=foliage.length/7*4;
  return {built,foliage,water,flex:Float32Array.from(flexData,v=>v??0)};
}
