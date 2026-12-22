/** Render-only, terrain-grounded detail. None of these props or ribbons
 * replace mapped playing lies, bump the ball, or claim to be survey records. */
const TAU=Math.PI*2;
const mix=(a,b,t)=>a+(b-a)*t;
const blend=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
const shade=(c,k)=>c.map(x=>Math.max(0,Math.min(1,x*k)));
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const norm=v=>{const d=Math.hypot(...v)||1;return v.map(x=>x/d);};
const near=(a,b)=>Math.hypot(...sub(a,b));
function random(n){
 let s=n|0;
 return ()=>{s=(Math.imul(s,1664525)+1013904223)|0;return (s>>>0)/4294967296;};
}
function tag(x,z,seed){
 return Math.imul(Math.floor(x*103),91757)^Math.imul(Math.floor(z*107),159671)^seed;
}
function along(a,b,d){const t=d/near(a,b);return blend(a,b,t);}

// Build a single common section at every bend. The previous renderer drew
// one disconnected rectangle per source edge: overlapping outer corners and
// light-blue/green triangular holes at tight bends showed through.
export function pathSections(chain,{width=.86,maxSpan=60,sample=1.8}={}){
 const lines=[];let run=[];
 for(const point of chain){
  if(!Array.isArray(point)||point.length<2||!point.slice(0,2).every(Number.isFinite)){if(run.length>1)lines.push(run);run=[];continue;}
  const p=point.slice(0,2),previous=run.at(-1),d=previous?near(p,previous):Infinity;
  if(d<.085)continue;
  if(d>maxSpan&&run.length){if(run.length>1)lines.push(run);run=[];}
  run.push(p);
 }
 if(run.length>1)lines.push(run);
 return lines.map(points=>{
  // A short quadratic easement rounds the bend without moving the path off
  // its source corridor, and without extrapolating at source gaps.
  const dense=[points[0]];
  for(let i=1;i+1<points.length;i++){
   const a=points[i-1],b=points[i],c=points[i+1];
   const u=norm(sub(b,a)),v=norm(sub(c,b)),angle=u[0]*v[0]+u[1]*v[1];
   if(angle>.975){dense.push(b);continue;}
   const trim=Math.min(.72,near(a,b)*.22,near(b,c)*.22),entry=along(b,a,trim),exit=along(b,c,trim);
   dense.push(entry);
   for(const t of [.25,.5,.75])dense.push(blend(blend(entry,b,t),blend(b,exit,t),t));
   dense.push(exit);
  }
  dense.push(points.at(-1));
  const stations=[dense[0]];
  for(let i=1;i<dense.length;i++){
   const a=dense[i-1],b=dense[i],n=Math.ceil(near(a,b)/sample);
   for(let j=1;j<=n;j++)stations.push(blend(a,b,j/n));
  }
  return stations.map((p,i)=>{
   const u=norm(sub(p,stations[i-1]??p)),v=norm(sub(stations[i+1]??p,p));
   let axis=norm([u[0]+v[0],u[1]+v[1]]);
   if(!Math.hypot(...axis))axis=Math.hypot(...v)?v:u;
   const reference=i===0?v:u;
   const join=Math.min(1.17,1/Math.max(.55,axis[0]*reference[0]+axis[1]*reference[1]));
   return {p,right:[axis[1]*width*join,-axis[0]*width*join]};
  });
 });
}

const trailPalette=(code)=>code===1?[[.555,.486,.379],[.523,.462,.366],[.542,.479,.377]]:
 code===6||code===2?[[.483,.441,.362],[.452,.413,.340],[.469,.430,.351]]:
 code===8||code===9||code===11?[[.434,.411,.365],[.397,.376,.332],[.414,.390,.345]]:
 [[.404,.384,.342],[.377,.358,.320],[.395,.372,.335]];

export function terrainPath({chain,code,ground,allowed,quad,built,MAT,seed=0}){
 const limit=Math.max(0,Math.min(260,chain.length*10));
 let emitted=0;
 const edges=[-1,-.72,-.34,.34,.72,1],colors=trailPalette(code);
 for(const stations of pathSections(chain,{width:code===1?.93:.88,maxSpan:90})){
  const shaped=stations.map(({p,right})=>{
   const bend=.018*Math.sin(p[0]*.78+p[1]*1.17);
   const coords=edges.map(t=>{
    const f=t*(1+bend),x=p[0]+right[0]*f,z=p[1]+right[1]*f;
    return [x,z];
   });
   return {p,coords};
  });
  const grade=s=>s.graded??=s.coords.map(([x,z],i)=>{
    const t=edges[i];
    // The thin shoulders follow the same grade as the tyre tracks.
    return [x,ground(x,z)+.035+(1-t*t)*.018,z];
  });
  for(let i=1;i<shaped.length&&emitted<limit;i++){
   const a=shaped[i-1],b=shaped[i],mid=blend(a.p,b.p,.5);
   if(![a.p,mid,b.p,a.coords[0],a.coords.at(-1),b.coords[0],b.coords.at(-1)].every(p=>allowed(...p)))continue;
   const r=random(tag(...mid,seed)),tone=.964+.072*r(),A=grade(a),B=grade(b);
   for(let k=0;k+1<edges.length;k++){
    const isEdge=k===0||k===4,which=isEdge?0:k===2?2:1;
    quad(built,shade(colors[which],tone),MAT.asphalt,A[k],B[k],B[k+1],A[k+1]);
   }
   emitted++;
  }
 }
 return emitted;
}

const markerPalette={
 1:[.166,.366,.385],2:[.262,.420,.257],3:[.160,.310,.274],4:[.175,.356,.226],
 5:[.212,.344,.485],6:[.386,.270,.156],7:[.206,.290,.369],8:[.565,.105,.069],
 9:[.349,.171,.089],10:[.410,.207,.110],11:[.148,.275,.406],
};
/** Molded caps with a bevel, small inlay and a bottom seated below the grass.
 * Keeps the same pair of shadows, with no text assets or fake course branding. */
export function teeMarker({arr,x,z,ground,tri,quad,MAT,code}){
 const y=ground(x,z),col=markerPalette[code]??markerPalette[7];
 const turns=code===8||code===6?8:12;
 const profile=[[-.026,.091],[.015,.095],[.061,.082],[.088,.073],[.094,.060]];
 const ring=profile.map(([rise,r])=>Array.from({length:turns},(_,i)=>{
  const t=(i+.5)*TAU/turns;
  return [x+r*Math.cos(t),y+rise,z+r*Math.sin(t)];
 }));
 for(let j=1;j<ring.length;j++)for(let i=0;i<turns;i++){
  const n=(i+1)%turns,c=shade(col,j===1?.74:j===3?1.18:1);
  quad(arr,c,MAT.paint,ring[j-1][i],ring[j][i],ring[j][n],ring[j-1][n]);
 }
 const top=ring.at(-1);
 for(let i=0;i<turns;i++){
  const j=(i+1)%turns,a=top[i],b=top[j],C=[x,y+.094,z];
  const inner=p=>[mix(x,p[0],.68),y+.096,mix(z,p[2],.68)];
  const A=inner(a),B=inner(b);
  quad(arr,col,MAT.paint,a,A,B,b);
  tri(arr,[.758,.744,.683],MAT.paint,A,C,B);
 }
}

// Small low-poly native plants read as real silhouettes at grass level and in
// cast shadow. Palette, taper and profile are regional rather than random
// broadleaf bushes everywhere. Their height is well below swing/flight volumes.
const banks={
 1:{mode:'sedge',leaf:[.455,.443,.243],tip:[.625,.565,.343],size:.72,max:17},
 2:{mode:'heath',leaf:[.275,.405,.284],tip:[.489,.530,.305],size:.86,max:31},
 3:{mode:'reed',leaf:[.286,.451,.201],tip:[.571,.510,.279],size:1.04,max:36},
 4:{mode:'sedge',leaf:[.293,.420,.226],tip:[.538,.515,.306],size:.80,max:28},
 5:{mode:'heath',leaf:[.279,.421,.220],tip:[.469,.510,.312],size:.87,max:33},
 6:{mode:'sedge',leaf:[.409,.438,.242],tip:[.588,.524,.294],size:.89,max:28},
 7:{mode:'sedge',leaf:[.348,.435,.229],tip:[.502,.498,.298],size:.70,max:25},
 8:{mode:'sedge',leaf:[.397,.441,.246],tip:[.601,.535,.331],size:.95,max:38},
 9:{mode:'heath',leaf:[.311,.439,.271],tip:[.523,.530,.330],size:.86,max:34},
 10:{mode:'heath',leaf:[.321,.437,.289],tip:[.530,.479,.341],size:.86,max:29},
 11:{mode:'heath',leaf:[.317,.411,.301],tip:[.561,.532,.338],size:.79,max:31},
};
function blade(out,tri,quad,mat,[x,y,z],a,h,w,bend,col,tip){
 const dx=Math.cos(a),dz=Math.sin(a),s=[dz,0,-dx];
 const span=(t,r)=>[x+dx*bend*t*t+s[0]*w*r,y+h*(t-.135*t*t),z+dz*bend*t*t+s[2]*w*r];
 const A=span(0,-.17),B=span(0,.17),C=span(.43,-.91),D=span(.43,.91),E=span(.74,-.45),F=span(.74,.45),T=span(1,0);
 const ridge=(f,d)=>{const a=span(f,0);a[0]+=.16*w*dx*d;a[2]+=.16*w*dz*d;return a;};
 const M=ridge(.43,1),N=ridge(.74,1),J=ridge(0,0);
 quad(out,shade(col,.86),mat,A,C,M,J);quad(out,col,mat,J,M,D,B);
 quad(out,shade(col,.91),mat,C,E,N,M);quad(out,shade(col,1.02),mat,M,N,F,D);
 tri(out,shade(tip,.90),mat,E,T,N);tri(out,tip,mat,N,T,F);
}
function shoot(out,tri,mat,p,width,h,a,col,tip){
 const ax=Math.cos(a),az=Math.sin(a),side=[-az,0,ax],dir=[ax,0,az],y=[0,1,0];
 const leaf=(f,r,v)=>p.map((q,i)=>q+h*dir[i]*f+width*side[i]*r+y[i]*h*v);
 const A=leaf(0,0,0),B=leaf(.47,-1,.49),C=leaf(.46,1,.48),D=leaf(1,0,.57),M=leaf(.49,0,.68);
 tri(out,shade(col,.86),mat,A,B,M);tri(out,col,mat,A,M,C);
 tri(out,shade(tip,.82),mat,B,D,M);tri(out,tip,mat,M,D,C);
}
export function localCourseProps({out,tri,quad,MAT,code,number,route,ground,allowed}){
 const habitat=banks[code]??banks[7],key=Math.imul(number,217901)^Math.imul(code,71611);
 let count=0,samples=0;
 for(let j=1;j<route.length&&samples<175;j++){
  const a=route[j-1],b=route[j],d=near(a,b),n=Math.max(1,Math.min(90,Math.floor(d/7.8)));
  if(d<1)continue;
  const dir=norm(sub(b,a)),perp=[dir[1],-dir[0]];
  for(let k=0;k<n&&samples<175&&count<habitat.max;k++,samples++){
   const centre=blend(a,b,(k+.52)/n),r=random(tag(...centre,key));
   const side=r()<.5?-1:1,landscape=.47+.25*Math.sin(centre[0]*.13+centre[1]*.172)+.17*Math.cos(centre[1]*.24-.17*centre[0]);
   if(r()>landscape)continue;
   // Find a rough shoulder at a few offsets. Limit microprops to a
   // sparse seeing-distance band, not the entire world or fairway.
   const offsets=[7.2,12.9,19.3,25.9,32.4,39.1];
   for(let i=0;i<offsets.length;i++){
    const f=(offsets[i]+1.6*r())*side,x=centre[0]+perp[0]*f,z=centre[1]+perp[1]*f;
    const H=(.26+r()*.32)*habitat.size,w=H*.35;
    if(!allowed(x,z,Math.max(.66,1.3*H)))continue;
    const Y=ground(x,z),anchor=[x,Y-.025,z];
    if(!Number.isFinite(Y)||Math.abs(ground(x+.3,z)-ground(x-.3,z))>.43)continue;
    const style=habitat.mode,spin=r()*TAU;
    for(let k=0;k<(style==='reed'?6:style==='heath'?9:5);k++){
     const a=spin+k*2.399963,reach=w*Math.sqrt(r()),X=x+Math.sin(a)*reach,Z=z+Math.cos(a)*reach;
     const Y=ground(X,Z)-.035,P=[X,Y,Z],scale=H*(.58+r()*.59);
     const col=shade(habitat.leaf,.88+r()*.28),tip=shade(habitat.tip,.89+r()*.27);
     if(style==='heath')shoot(out,tri,MAT.foliage,P,scale*.21,scale,a,col,tip);
     else blade(out,tri,quad,MAT.foliage,P,a,scale,scale*(style==='reed'?.073:.047),scale*(.29+r()*.32),col,tip);
    }
    // A small tertiary branch prevents a broadleaf crown from reading as a
    // ring of airbrushed blades when the viewpoint is almost overhead.
    if(style==='heath')shoot(out,tri,MAT.foliage,anchor,w*.4,H*.71,spin+1.52,habitat.leaf,habitat.tip);
    count++;break;
   }
  }
 }
 return count;
}

// A proper ridge for ordinary gabled buildings and a continuous roof sheet
// over irregular footprints. Never give each triangulation cell its own peak.
export function footprintRoof({out,outline,holes=[],tri,quad,triangulate,MAT,y,code,color,seed=0,finish=null}){
 if(outline.length<3)return;
 const at=(p,h)=>[p[0],h,p[1]],desert=code===1;
 const r=random(seed),outlineSides=outline.map((p,i)=>sub(outline[(i+1)%outline.length],p));
 const rectangle=outline.length===4&&!holes.length&&orthogonal();
 function orthogonal(){return outlineSides.every((s,i)=>{
  const t=outlineSides[(i+1)%4];
  return Math.abs(norm(s).reduce((sum,v,j)=>sum+norm(t)[j]*v,0))<.17;
 });}
 if(!desert&&rectangle){
  const first=Math.hypot(...outlineSides[0])>=Math.hypot(...outlineSides[1])?0:1;
  const [a,b,c,d]=Array.from({length:4},(_,i)=>outline[(first+i)%4]);
  const width=Math.min(near(a,d),near(b,c)),long=Math.min(near(a,b),near(c,d));
  const rise=Math.min(2.62,width*(code===3?.24:.30+.07*r())),hip=Math.min(.46,width/Math.max(1,long)*.49);
  const midA=blend(a,d,.5),midB=blend(b,c,.5),U=at(blend(midA,midB,hip),y+rise),V=at(blend(midA,midB,1-hip),y+rise);
  quad(out,color,MAT.roof,at(a,y),at(b,y),V,U);
  quad(out,shade(color,.91),MAT.roof,U,V,at(c,y),at(d,y));
  tri(out,shade(color,.96),MAT.roof,at(a,y),U,at(d,y));
  tri(out,shade(color,1.04),MAT.roof,at(b,y),at(c,y),V);
  // A low ridge cap and sparse geometry on the actual roof planes. They
  // follow the baked surface, not a second plate fighting its depth.
  if(finish){
   roofFinish({out,quad,MAT,col:color,style:finish,faces:[[at(a,y),at(b,y),V,U],[at(d,y),at(c,y),V,U]]});
  }
  return;
 }
 if(desert&&rectangle&&finish==='shade'){
  const first=Math.hypot(...outlineSides[0])>=Math.hypot(...outlineSides[1])?0:1;
  const [a,b,c,d]=Array.from({length:4},(_,i)=>outline[(first+i)%4]);
  const w=Math.min(near(a,b),near(c,d)),depth=Math.min(near(a,d),near(b,c));
  if(w>6.2&&depth>3.6){
   const variant=r(),size=.23+r()*.20,offset=.13+r()*(.65-size);
   const v0=.19+r()*.22,v1=v0+.27+r()*.14,base=y+.054;
   const bodyY=y+(variant>.30?.90+r()*.53:.59+r()*.20);
   const p=(u,v,h)=>at(blend(blend(a,b,u),blend(d,c,u),v),h);
   const square=[[offset,v0],[offset+size,v0],[offset+size,v1],[offset,v1]];
   const plaster=color.map((x,j)=>Math.min(.95,x*1.08+[.17,.16,.13][j]));
   for(let i=0;i<4;i++){
    const u=square[i],v=square[(i+1)%4],wall=shade(plaster,i%2===0?.97:.87);
    quad(out,wall,MAT.stone,p(...u,base),p(...v,base),p(...v,bodyY-.07),p(...u,bodyY-.07));
    quad(out,plaster,MAT.stone,p(...u,bodyY-.07),p(...v,bodyY-.07),p(...v,bodyY+.02),p(...u,bodyY+.02));
   }
   quad(out,shade(color,1.08),MAT.roof,...square.map(q=>p(...q,bodyY+.026)));
  }
 }
 const edges=[outline,...holes].flatMap(ring=>ring.map((a,i)=>[a,ring[(i+1)%ring.length]]));
 const place=q=>{
  if(desert)return at(q,y+.061);
  let nearest=Infinity;
  for(const [a,b] of edges){
   const u=b[0]-a[0],v=b[1]-a[1],t=clamp(((q[0]-a[0])*u+(q[1]-a[1])*v)/(u*u+v*v||1),0,1);
   const p=(a[0]+u*t-q[0])**2+(a[1]+v*t-q[1])**2;
   nearest=Math.min(nearest,p);
  }
  return at(q,y+Math.min(1.37,Math.sqrt(nearest)*.42));
 };
 for(const [a,b,c] of triangulate(outline,holes)){
  if(desert){tri(out,color,MAT.roof,place(a),place(b),place(c));continue;}
  const rim=[a,blend(a,b,.5),b,blend(b,c,.5),c,blend(c,a,.5)].map(place);
  const centre=place(a.map((v,i)=>(v+b[i]+c[i])/3));
  for(let k=0;k<rim.length;k++)tri(out,color,MAT.roof,rim[k],rim[(k+1)%rim.length],centre);
 }
}


// Two opposing planes expressed as [left eave,right eave,right ridge,left ridge].
// Both faces use identical caps at the ridge (no overlapping coplanar slabs).
export function roofFinish({out,quad,MAT,col,style,faces}){
 for(const [a,b,c,d] of faces){
  const at=(u,v,h=0)=>{
   const p=blend(blend(a,b,u),blend(d,c,u),v);p[1]+=h;return p;
  };
  const lip=shade(col,1.135),dark=shade(col,.77);
  quad(out,lip,MAT.roof,at(0,.92,.026),at(1,.92,.026),at(1,1,.075),at(0,1,.075));
  quad(out,dark,MAT.paint,at(0,.018,.018),at(1,.018,.018),at(1,.043,.041),at(0,.043,.041));
  if(style==='tin'){
   const n=Math.min(13,Math.floor(near(a,b)/1.2));
   for(let i=1;i<n;i++){
    const u=i/n,w=.026/near(a,b);
    quad(out,lip,MAT.roof,at(u-w,.04,.031),at(u+w,.04,.031),at(u+w,.88,.031),at(u-w,.88,.031));
   }
  }else if(['tile','stone'].includes(style)){
   const n=Math.min(8,Math.floor(near(a,d)/.48));
   for(let i=1;i<n;i++){
    const k=i/(n+.5);
    quad(out,shade(col,i%2?1.07:.91),MAT.roof,at(.018,k,.020),at(.982,k,.020),at(.982,k+.012,.032),at(.018,k+.012,.032));
   }
  }
 }
}
