/** Original Swedish woodland accents, drawn in the game's existing scenery
 * batch and outside playable surfaces. No downloaded models or textures. */
const red=[.59,.18,.135],edge=[.79,.75,.66],roof=[.39,.245,.193],
 stone=[.38,.40,.42],dark=[.235,.176,.153],timber=[.44,.36,.28],glass=[.27,.41,.50];
const tint=(c,k)=>c.map(x=>Math.min(1,x*k));
const types=new Set(['swedish-cottage','swedish-boathouse','swedish-pier','swedish-outcrop']);
export function drawGranvikScenery({tri,quad,bar,built,MAT,groundHeight,points,waterAt}){
 for(const {kind,location:[x,z],tag} of points){
  if(!types.has(kind))continue;
  const yaw=Number.isFinite(tag?.yaw)?tag.yaw:0,u=Math.cos(yaw),v=Math.sin(yaw);
  let y=groundHeight(x,z);
  const at=(a,b,c)=>[x+u*a-v*c,y+b,z+v*a+u*c];
  const panel=(a,b,c,d,col,mat=MAT.paint)=>quad(built,col,mat,at(...a),at(...b),at(...c),at(...d));
  const beam=(a,b,width,col,mat)=>bar(built,at(...a),at(...b),width,col,mat);
  const cuboid=(a,b,c,d,e,f,col,mat=MAT.paint)=>{
   const p=[[a,b,c],[d,b,c],[d,b,f],[a,b,f]],q=p.map(([x,_,z])=>[x,e,z]);
   panel(q[0],q[1],q[2],q[3],col,mat);
   for(let j=0;j<4;j++){const k=(j+1)%4;panel(p[j],p[k],q[k],q[j],tint(col,.83+j*.037),mat);}
  };
  if(kind==='swedish-pier'){
   const length=Math.max(2,Math.min(19,tag?.length??8)),width=Math.max(1.1,Math.min(3.1,tag?.width??2.25));
   const water=waterAt?.(x,z)??waterAt?.(x-v*length*.38,z+u*length*.38);
   const deck=Number.isFinite(water)?Math.min(1.8,Math.max(.22,water-y+.52)):.31;
   const N=Math.ceil(length/.39);
   for(let j=0;j<N;j++){
    const a=length*j/N-length/2,b=length*(j+1)/N-length/2;
    cuboid(-width/2,deck-.11,a,width/2,deck,b-.018,tint(timber,.92+(j%5)*.047),MAT.paint);
   }
   for(const s of [-1,1])for(const offset of [-.40,-.12,.15,.41]){
    const a=s*width*.43,b=offset*length,p=at(a,deck,b),base=groundHeight(p[0],p[2])-y;
    cuboid(a-.08,Math.min(base-.18,deck-.55),b-.085,a+.08,deck+.11,b+.085,dark,MAT.paint);
   }
   continue;
  }
  if(kind==='swedish-outcrop'){
   const rx=tag?.width??5,rz=tag?.length??6,h=tag?.height??1.3;
   const N=7,ring=Array.from({length:N},(_,i)=>{
    const a=Math.PI*2*i/N,k=.84+.16*Math.sin(i*9.1+x*.3);
    return [Math.cos(a)*rx*k,0,Math.sin(a)*rz*k];
   });
   const base=ring.map(([a,_,b])=>{const [px,,pz]=at(a,0,b);return [a,groundHeight(px,pz)-y-.15,b];});
   const shoulder=ring.map(([a,_,b],i)=>[a*.66+.1,h*(.45+(i%3)*.10),b*.61]);
   const crown=[-.24,h*.90,.17];
   for(let j=0;j<N;j++){
    const k=(j+1)%N;panel(base[j],base[k],shoulder[k],shoulder[j],tint(stone,.82+j*.03),MAT.stone);
    tri(built,tint(j%3===0?[.35,.405,.326]:stone,1.05),MAT.stone,at(...shoulder[j]),at(...shoulder[k]),at(...crown));
   }
   continue;
  }
  const boat=kind==='swedish-boathouse',W=boat?3.5:5.8,D=boat?5.8:5.0,H=boat?2.36:2.66;
  const w=W/2,d=D/2,peak=H+(boat?.93:1.55);
  // Fit a level sill to the actual rendered terrain, not just the centre.
  // Include the eaves and front step. The stone skirt reaches downhill so
  // the building neither clips through an uphill bank nor floats below it.
  let low=Infinity,high=-Infinity;
  for(let i=0;i<=12;i++)for(let j=0;j<=12;j++){
   const [px,,pz]=at((w+.32)*(i/6-1),0,-d-.65+(D+.99)*j/12);
   const h=groundHeight(px,pz);
   low=Math.min(low,h);high=Math.max(high,h);
  }
  y=high+.13;
  const base=low-y-.17;
  // Stone sill, red vertical boards, and white-painted corner trim.
  cuboid(-w-.10,base,-d-.09,w+.10,.19,d+.09,stone,MAT.stone);
  cuboid(-w,.18,-d,w,H,d,red,MAT.paint);
  for(const s of [-1,1]){
   tri(built,tint(red,s>0?.92:1),MAT.paint,at(-w,H,s*d),at(w,H,s*d),at(0,peak,s*d));
   for(const q of [-1,1])cuboid(q*w-.09,.12,s*d-.035,q*w+.09,H+.045,s*d+.035,edge);
   for(let b=-w+.19,j=0;b<w-.1;b+=.245,j++){
    const cap=H+(peak-H)*(1-Math.abs(b)/w)-.075;
    cuboid(b-.014,.20,s*d-.012,b+.014,cap,s*d+.012,tint(red,.71+(j%5)*.055));
   }
   for(let b=-d+.20,j=0;b<d-.1;b+=.265,j++){
    cuboid(s*w-.012,.20,b-.013,s*w+.012,H-.045,b+.013,tint(red,.72+(j%4)*.058));
   }
   // Layered courses of clay tiles and a raised ridge.
   const N=8;
   for(let j=0;j<N;j++){
    const a=(w+.31)*j/N,b=(w+.31)*(j+1)/N,ya=peak-(peak-H+.18)*j/N,yb=peak-(peak-H+.18)*(j+1)/N;
    panel([s*a,ya,-d-.33],[s*a,ya,d+.31],[s*b,yb,d+.31],[s*b,yb,-d-.33],tint(roof,.90+(j%4)*.074),MAT.roof);
    beam([s*b,yb,-d-.33],[s*b,yb,d+.31],.022,tint(roof,.81),MAT.roof);
   }
   beam([0,peak,d+.34],[s*(w+.31),H-.16,d+.34],.113,edge,MAT.paint);
   beam([0,peak,-d-.36],[s*(w+.31),H-.16,-d-.36],.105,edge,MAT.paint);
  }
  beam([0,peak+.03,-d-.37],[0,peak+.03,d+.37],.084,tint(roof,.79),MAT.roof);
  const door=boat?1.09:.50;
  cuboid(-door-.09,.18,-d-.073,door+.09,2.0,-d-.018,edge);
  cuboid(-door,.18,-d-.096,door,1.91,-d-.070,boat?dark:tint(red,.67));
  if(boat){
   beam([-door+.10,.30,-d-.12],[-.045,1.80,-d-.12],.051,timber,MAT.paint);
   beam([door-.10,.30,-d-.12],[.045,1.80,-d-.12],.051,timber,MAT.paint);
  }else{
   cuboid(-.80,.05,-d-.64,.80,.184,-d-.13,stone,MAT.stone);
   for(const a of [-1.62,1.62]){
    cuboid(a-.40,1.02,-d-.10,a+.40,1.92,-d-.023,edge);
    cuboid(a-.292,1.13,-d-.117,a+.292,1.79,-d-.094,glass,MAT.glass);
    cuboid(a-.025,1.11,-d-.139,a+.025,1.83,-d-.12,edge);
    cuboid(a-.315,1.42,-d-.139,a+.315,1.47,-d-.12,edge);
   }
   cuboid(.81,H+.52,.57,1.24,peak+.44,1.10,[.45,.34,.30],MAT.stone);
   cuboid(.74,peak+.42,.50,1.31,peak+.53,1.17,dark,MAT.stone);
  }
 }
}
