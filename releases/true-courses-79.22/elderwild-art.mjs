/** Original scenery. Keep ruins in the rough and sink their foundations
 * into the sampled terrain; the geometry never changes the fairway. */
const slate=[.36,.40,.42],moss=[.32,.42,.29],rune=[.27,.64,.59],edge=[.48,.61,.57];
const lit=(c,f)=>c.map(x=>Math.min(1,x*f));
export function drawElderwild({tri,quad,bar,built,MAT,groundHeight,points}){
 for(const {kind,location:[x,z],tag,id} of points){
  if(!kind.startsWith('elderwild-'))continue;
  const yaw=tag.yaw??0,c=Math.cos(yaw),s=Math.sin(yaw);
  const xz=(a,b)=>[x+c*a-s*b,z+s*a+c*b];
  let base=groundHeight(x,z);
  const p=(a,h,b)=>{const [u,v]=xz(a,b);return [u,base+h,v];};
  const earth=(a,b)=>groundHeight(...xz(a,b))-base;
  const cube=(a,b,y,w,d,h,col)=>{
   const foot=[[a-w/2,b-d/2],[a+w/2,b-d/2],[a+w/2,b+d/2],[a-w/2,b+d/2]];
   const lo=foot.map(([u,v])=>p(u,y,v)),hi=foot.map(([u,v])=>p(u,y+h,v));
   quad(built,lit(col,1.08),MAT.stone,...hi);
   for(let j=0;j<4;j++){const k=(j+1)%4;quad(built,lit(col,.83+j*.066),MAT.stone,lo[j],lo[k],hi[k],hi[j]);}
  };
  if(kind==='elderwild-outcrop'){
   const W=tag.width,L=tag.length;
   for(let k=0;k<5;k++){
    const a=(k-2)*W*.31,b=Math.sin(id+k*7.2)*L*.47;
    const ring=Array.from({length:6},(_,j)=>{
     const q=j*Math.PI/3+k*.64,r=.78+.20*Math.sin(id+j*7.9);
     return [a+W*.41*r*Math.cos(q),b+L*.49*r*Math.sin(q)];
    });
    const h=2.3+(k%4)*1.31,y=earth(a,b);
    const bottom=ring.map(([u,v])=>p(u,earth(u,v)-.35,v));
    const ledge=ring.map(([u,v],j)=>p(a+(u-a)*.88,y+h*(.37+(j%3)*.10),b+(v-b)*.84));
    const crown=ring.map(([u,v],j)=>p(a+(u-a)*.39-.2,y+h*(.77+(j%2)*.12),b+(v-b)*.55));
    for(let j=0;j<6;j++){
     const l=(j+1)%6;quad(built,lit(slate,.73+j*.061),MAT.stone,bottom[j],bottom[l],ledge[l],ledge[j]);
     quad(built,lit(j%3===0?moss:slate,.91+j*.046),MAT.stone,ledge[j],ledge[l],crown[l],crown[j]);
     if(j>=1&&j<=4)tri(built,lit(moss,1.035),MAT.stone,crown[0],crown[j],crown[j+1]);
    }
   }
   continue;
  }
  if(kind==='elderwild-rune'){
   const a=tag.scale??1,y=.12,ht=a*3.2;
   cube(0,0,Math.min(...[-1,1].flatMap(u=>[-1,1].map(v=>earth(u*.65*a,v*.5*a))))-.22,1.38*a,1.06*a,
     Math.max(.18,...[-1,1].flatMap(u=>[-1,1].map(v=>Math.abs(earth(u*.65*a,v*.5*a)))))+.61,moss);
   const A=p(-.35*a,y,-.28*a),B=p(.35*a,y,-.28*a),C=p(.25*a,ht-.24,-.24*a),D=p(-.16*a,ht,-.22*a);
   const E=p(-.33*a,y,.28*a),F=p(.37*a,y,.28*a),G=p(.22*a,ht-.26,.19*a),H=p(-.18*a,ht-.06,.24*a);
   for(const [j,face] of [[A,B,C,D],[F,E,H,G],[E,A,D,H],[B,F,G,C],[D,C,G,H]].entries())quad(built,lit(slate,.83+j*.08),MAT.stone,...face);
   for(const face of [-1,1]){
    const b=face*.286*a;
    const glyph=[[0,.88],[.135,.65],[0,.49],[-.135,.65],[0,.88],[0,.43]];
    for(let j=1;j<glyph.length;j++)bar(built,p(glyph[j-1][0]*a,ht*glyph[j-1][1],b),p(glyph[j][0]*a,ht*glyph[j][1],b),.047*a,rune,MAT.paint);
   }
   continue;
  }
  const tower=kind==='elderwild-keep',W=tower?4.7:4.25,D=tower?3.5:1.55;
  const grades=[-1,0,1].flatMap(a=>[-1,0,1].map(b=>groundHeight(...xz(a*W,b*D))));
  base=Math.max(...grades)+.08;
  const skirt=Math.min(...grades)-base-.23;
  if(!tower){
   for(const sign of [-1,1]){
    const a=sign*3.28;
    cube(a,0,skirt,1.85,2.1,-skirt+.28,moss);
    for(let k=0;k<7;k++)cube(a+sign*(k%2)*.065,0,.24+k*.65,1.56-k*.035,1.57,.61,lit(k===3?moss:slate,.87+k%3*.065));
    cube(a,0,4.76,1.68,1.77,.34,edge);
   }
   const outer=4.09,inner=2.56;
   for(let i=0;i<13;i++){
    const angle=j=>Math.PI*j/13;
    const at=(r,j,b)=>p(r*Math.cos(angle(j)),5.08+r*.77*Math.sin(angle(j)),b);
    const a=i+.045,b=i+.955,f=.79;
    for(const z of [-f,f])quad(built,lit(i===6?moss:slate,.91+i%3*.07),MAT.stone,at(inner,a,z),at(outer,a,z),at(outer,b,z),at(inner,b,z));
    for(const r of [outer,inner])quad(built,lit(slate,.78+(r===outer?.18:0)),MAT.stone,at(r,a,-f),at(r,a,f),at(r,b,f),at(r,b,-f));
   }
   cube(0,0,8.17,.77,1.73,.42,moss);
   for(const f of [-1,1])bar(built,p(0,7.88,f*.83),p(0,8.37,f*.83),.071,rune,MAT.paint);
  }else{
   cube(0,0,skirt,9.3,7,-skirt+.29,moss);
   for(const side of [-1,1]){
    for(let layer=0;layer<10;layer++){
     const h=.29+layer*.67;
     // Leave a narrow open slit, with offset jambs in alternate courses.
     const y=h<2.8||h>5.25;
     for(let row=0;row<5;row++){
      if(!y&&row===2)continue;
      cube(side*4.12,-2.61+row*1.3+(layer%2?.13:-.13),h,1.20,1.26,.63,lit(layer%4===0?moss:slate,.83+(row+layer)%4*.061));
     }
     if(side===-1)for(const z of [-2.82,2.82])for(let row=0;row<6;row++){
      if(z<0&&layer<6&&(row===2||row===3))continue;
      if(z>0&&layer>5&&((row+layer+id)%4===0))continue;
      cube(-3.48+row*1.39+(layer%2?.12:-.12),z,h,1.35,1.18,.63,lit(slate,.85+(row+layer)%4*.064));
     }
    }
   }
  }
 }
}
