import {height,surface,burnZ} from './course.mjs';

export const MAT={ground:1,rough:2,water:3,foliage:4,stone:5,roof:6,glass:7,paint:8,metal:9,flag:10,ball:11,leafCard:13};
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const scaled=(c,v)=>c.map(x=>Math.max(0,Math.min(1,x*v)));
const TAU=Math.PI*2;
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296;};}

export function buildWorld({tri,quad,box,bar,at,fringe}) {
  const built=[], foliage=[], water=[];
  const r=rng(509157);
  const b=(x,y,z,w,h,d,c,mat=MAT.stone)=>box(built,x,y,z,w,h,d,c,mat);
  const q=(c,m,...p)=>quad(built,c,m,...p);
  const t=(c,m,...p)=>tri(built,c,m,...p);
  const road=[.28,.28,.272], curbs=[.47,.45,.42], beige=[.60,.55,.44], painted=[.78,.74,.62], slates=[.23,.25,.246], window=[.25,.32,.35], trim=[.32,.30,.275];
  // Long bands continue into the scene instead of ending at the tee-sheet boundary.
  for(let x=-156;x<151;x+=3) {
    const a=at(x,-14.5),b2=at(x+3,-14.5),c=at(x+3,-8.2),d=at(x,-8.2);
    for(const p of [a,b2,c,d])p[1]+=.026;
    q(road,MAT.rough,a,b2,c,d);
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
      q(road,MAT.rough,...positions.map(([X,Z])=>[X,height(X,Z)+.047,Z]));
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
    const roofH=1.95+w*.073, wall=kind===3?[.69,.67,.57]:scaled(beige,.92+r()*.19);
    const front=z+d/2, L=x-w/2, R=x+w/2;
    b(x,y+h*.5,z,w,h,d,wall);
    const roof=scaled(slates,.82+r()*.24);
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

  // Connected stone arch, heavily weathered low parapets, and rippling burn.
  const bx=44,bz=burnZ(bx),bridgeAt=z=>height(bx,z)+.57+1.0*Math.max(0,1-((z-bz)/5.7)**2);
  for(let i=0;i<24;i++){
    const z=bz-6+i*.5,n=z+.5,h=bridgeAt(z),g=bridgeAt(n);
    const grey=scaled(beige,.89+r()*.10);
    q(grey,MAT.stone,[bx-1.11,h,z],[bx+1.11,h,z],[bx+1.11,g,n],[bx-1.11,g,n]);
    for(const side of [-1,1]){
      const x=bx+side*1.07, bottom=(v,u)=>u-.25-.74*Math.min(1,Math.abs((v-bz)/3.45));
      const a=bottom(z,h),e=bottom(n,g);
      const rock=scaled(grey,.81+r()*.17);
      q(rock,MAT.stone,[x,a,z],[x,e,n],[x,g+.30,n],[x,h+.30,z]);
      q(grey,MAT.stone,[x-.15,h+.30,z],[x+.15,h+.30,z],[x+.15,g+.30,n],[x-.15,g+.30,n]);
      q(rock,MAT.stone,[x-.15,h,z],[x-.15,g,n],[x-.15,g+.30,n],[x-.15,h+.30,z]);
      q(rock,MAT.stone,[x+.15,h,z],[x+.15,g,n],[x+.15,g+.30,n],[x+.15,h+.30,z]);
    }
  }
  for(let i=0;i<303;i++){
    const x=-76+i*.5,xx=x+.5,z=burnZ(x),zz=burnZ(xx);
    const Y=(X,Z)=>height(X,Z)+.10;
    quad(water,[.32,.41,.42],MAT.water,[x,Y(x,z+.20),z-1.75],[xx,Y(xx,zz+.20),zz-1.75],[xx,Y(xx,zz+.20),zz+1.75],[x,Y(x,z+.20),z+1.75]);
    if(i%3===0)for(const side of [-1,1]){
      const v=z+side*(1.73+r()*.22),s=.13+r()*.42;
      b(x,height(x,v)+s*.24,v,s,s*.57,s*.57,scaled([.46,.425,.34],.81+r()*.3));
    }
  }
  for(let z=12;z<381;z+=3.8) {
    const x=-67-7*Math.sin(z*.023),y=height(x,z);
    b(x,y+.20,z,.075,.52,.075,[.71,.68,.59],MAT.paint);
    b(x,y+.43,z,.082,.054,.082,[.89,.865,.77],MAT.paint);
  }

  // Small layered broadleaf clumps; not billboards, so no disappearing vegetation
  // when the camera travels from the tee to the green.
  const leaves=[[.25,.31,.16],[.27,.34,.15],[.31,.37,.155],[.31,.36,.17],[.36,.40,.19],[.38,.40,.20]];
  function leafMass(x,y,z,sx,sy,sz,tint,flower=false){
    const c=[x,y,z],base=[x,y-sy*.77,z],tip=[x+sx*.10,y+sy,z-sz*.1];
    let ring=[];
    for(let j=0;j<7;j++){
      const a=j*TAU/7, k=.74+.32*r();
      ring.push([x+Math.cos(a)*sx*k,y+(r()-.53)*sy*.61,z+Math.sin(a)*sz*k]);
    }
    for(let j=0;j<7;j++){
      const A=ring[j],B=ring[(j+1)%7],shade=.78+.44*r();
      tri(foliage,scaled(tint,shade),MAT.foliage,A,B,tip);tri(foliage,scaled(tint,shade*.82),MAT.foliage,B,A,base);
      if(flower&&r()<.32){
        const off=r()*.4+.12,p=tip.map((v,i)=>v*(1-off)+(A[i]*.48+B[i]*.52)*off);
        const size=.03+r()*.025, yellow=scaled([.78,.65,.25],.89+r()*.21);
        tri(foliage,yellow,MAT.foliage,[p[0]-size,p[1]+.012,p[2]],[p[0]+size,p[1]+.025,p[2]+size*.4],[p[0],p[1]+size,p[2]-size*.65]);
      }
    }
  }
  function sprig(x,y,z,half,h,ang,tone){
    const c=Math.cos(ang)*half,d=Math.sin(ang)*half;
    const slant=h*(r()-.47)*.34,ox=Math.cos(ang-.7)*slant,oz=Math.sin(ang-.7)*slant;
    const a=[x-c,y,z-d],b=[x+c,y,z+d],p=[x+c+ox,y+h,z+d+oz],q=[x-c+ox,y+h,z-d+oz];
    const u0=[0,1,tone],u1=[1,1,tone],v0=[0,0,tone],v1=[1,0,tone];
    foliage.push(...a,...u0,MAT.leafCard,...b,...u1,MAT.leafCard,...p,...v1,MAT.leafCard,
                 ...a,...u0,MAT.leafCard,...p,...v1,MAT.leafCard,...q,...v0,MAT.leafCard);
  }
  function gorse(x,z,size){
    const y=height(x,z);
    for(let i=0;i<20;i++){
      const a=i*2.39996+r()*.33,d=(.16+.63*r())*size;
      const X=x+Math.sin(a)*d,Z=z+Math.cos(a)*d;
      const k=size*(.18+r()*.22);
      if(i<11)leafMass(X,y+size*(.15+r()*.31),Z,k*.69,k*.48,k*.67,leaves[Math.floor(r()*leaves.length)]);
      const A=a+r()*.62;
      const s=.45+r()*.28, up=size*(.04+r()*.26);
      const tint=.44+r()*.46;
      sprig(X,y+up,Z,size*s*.52,size*(.46+r()*.34),A,tint);
      if(i%2===0)sprig(X,y+up*.72,Z,size*s*.41,size*(.49+r()*.32),A+1.54,tint*.95);
    }
  }
  for(let i=0;i<126;i++){
    const z=8+r()*385, x=i%2?-44-r()*34:72+r()*18;
    if(['fairway','green','tee','water'].includes(surface(x,z))) continue;
    // Unplanted viewpoints and views close to the putting surface.
    if(z>329&&z<372&&x>-32&&x<50)continue;
    gorse(x,z,.65+r()*1.66);
  }
  gorse(-13.5,17,1.2);gorse(-18,20,1.5);
  for(let i=0;i<39;i++) {
    // Vegetation silhouettes beyond the links only. Treeless fairway stays open.
    const z=i<30?-64-r()*66:92+r()*238, x=i<30?-142+r()*307:-101-r()*33;
    const ground=fringe(x,z)[1],h=3.0+r()*5.4, trunk=[.31,.26,.197];
    const a=[x,ground,z], b2=[x+.14,ground+h*.66,z-.20];
    bar(foliage,a,b2,.13+h*.025,trunk,MAT.stone);
    for(let j=0;j<10;j++) {
      const a=j*2.4+r()*.19,d=.40+h*.26*r(), px=x+Math.cos(a)*d,pz=z+Math.sin(a)*d,py=ground+h*(.62+r()*.32);
      if(j%2===0)bar(foliage,[x,ground+h*.45,z],[px,py-.32,pz],.052,trunk,MAT.stone);
      for(let l=0;l<4;l++){
        const k=.43+h*(.07+r()*.09),o=.45+r()*.57,a=l*TAU/4;
        const X=px+Math.cos(a)*o,Y=py+r()*.52,Z=pz+Math.sin(a)*o;
        leafMass(X,Y,Z,k*.73,k*.77,k*.63,leaves[Math.floor(r()*4)]);
        sprig(X,Y-k*.72,Z,k,k*1.6,a,.43+r()*.27);
        if(l%2===0)sprig(X,Y-k*.44,Z,k*.99,k*1.43,a+1.54,.46+r()*.26);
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
      quad(foliage,c,MAT.foliage,[xx-dx,y,zz-dz],[xx+dx,y,zz+dz],[A[0]+dx*.64,A[1],A[2]+dz*.64],[A[0]-dx*.64,A[1],A[2]-dz*.64]);
      tri(foliage,scaled(c,1.13),MAT.foliage,[A[0]-dx*.64,A[1],A[2]-dz*.64],[A[0]+dx*.64,A[1],A[2]+dz*.64],B);
      if(i%9===0)tri(foliage,[.62,.525,.30],MAT.foliage,B,[B[0]+.018,B[1]-.02,B[2]-.005],[B[0]+.028,B[1]+.092,B[2]+.025]);
    }
  }
  // Short-cropped, three-dimensional blades in the foreground at the tee and
  // green; the course texture takes over at medium distance.
  for(const [cx,cz,rx,rz] of [[0,8,17,18],[7,353,19,17]]){
    for(let i=0;i<8100;i++){
      const x=cx+(2*r()-1)*rx,z=cz+(2*r()-1)*rz;
      if(Math.hypot((x-cx)/rx,(z-cz)/rz)>.95)continue;
      if((x-7)**2+(z-353)**2<1.6)continue;
      const lie=surface(x,z);
      if(lie==='water'||lie==='out')continue;
      const short=['tee','green','fairway'].includes(lie);
      const y=height(x,z)-.014,h=(.019+r()*.040)*(short?1:1.92),w=.006+r()*.010;
      const damp=Math.sin(x*.72+z*.37)+Math.cos(z*.54-x*.21);
      const c=scaled(mix(short?[.285,.36,.15]:[.30,.31,.16],[.475,.475,.235],r()),.78+r()*.41);
      if(damp<-.3&&r()<.32)continue;
      for(let j=0;j<2;j++){
        const a=r()*TAU,dx=Math.sin(a)*w,dz=Math.cos(a)*w;
        tri(foliage,c,14,[x-dx,y,z-dz],[x+dx,y,z+dz],[x+h*.32,y+h*(.82+r()*.51),z+h*.34]);
      }
    }
  }
  return {built,foliage,water};
}
