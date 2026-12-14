import * as T from './vendor/three/build/three.module.js';
import {architecturePalette} from '../course-architecture.mjs';
import {landscapeProfile} from '../course-landscape.mjs';
import {hasPebble18Architecture} from '../pebble-18-art.mjs';

const asset=new URL('./assets/course-buildings.glb',import.meta.url);
const masks={
 stone:{wall:'Wall_Ashlar',roof:'Roof_GreySlate',window:'Sash_Stone',trim:'Eave_Stone'},
 timber:{wall:'Wall_CoastalSiding',roof:'Roof_GreySlate',window:'Sash_Coastal',trim:'Eave_Coastal'},
 siding:{wall:'Wall_CoastalSiding',roof:'Roof_GreySlate',window:'Sash_Coastal',trim:'Eave_Coastal'},
 brick:{wall:'Wall_RedBrick',roof:'Roof_GreySlate',window:'Sash_Stone',trim:'Eave_Stone'},
 tin:{wall:'Wall_OiledTimber',roof:'Roof_StandingSeam',window:'Sash_Coastal',trim:'Eave_Coastal'},
 shade:{wall:'Wall_Sandstone',roof:'Roof_FlatMasonry',window:'Sash_Desert',trim:'Eave_Desert'},
 tile:{wall:'Wall_CreamPlaster',roof:'Roof_Terracotta',window:'Sash_Mediterranean',trim:'Eave_Stone'}
};
const themeCode={links:8,'pacific-coast':9,desert:1,heath:8,cliffs:9,'maritime-cliffs':9,mediterranean:10,sandbelt:2};
const landmarkIds=new Set([91207505,359502861]); // Existing authored clubhouse heroes, when used in the original renderer.
const vector=(x,y,z)=>new T.Vector3(x,y,z);
const UP=vector(0,1,0), clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
function random(id,salt){
 const x=Math.sin((Number(id)||17)*.00031+salt*13.76)*43758.5453;
 return x-Math.floor(x);
}
function signedArea(r){
 return r.reduce((a,[x,z],i)=>{
  const [u,v]=r[(i+1)%r.length];return a+x*v-u*z;
 },0)*.5;
}
function ring(value){
 if(!Array.isArray(value))return [];
 const p=value.filter(a=>Array.isArray(a)&&Number.isFinite(a[0])&&Number.isFinite(a[1]));
 const result=p.filter((a,i)=>{const b=p[(i+1)%p.length];return Math.hypot(a[0]-b[0],a[1]-b[1])>1.e-6;});
 return result.length>=3&&Math.abs(signedArea(result))>1.e-6?result:[];
}
function repeat(tex){
 if(!tex)return;
 tex.wrapS=tex.wrapT=T.RepeatWrapping;
 tex.anisotropy=4;tex.needsUpdate=true;
}

export async function loadBuildings(){
 const {loadCompressedGlb}=await import('./dryland.mjs');
 const loaded=await loadCompressedGlb(asset);
 const root=loaded.scene,materials=new Map(),templates=new Map();
 root.updateMatrixWorld(true);
 root.traverse(o=>{
  if(o.isMesh&&o.material&&!Array.isArray(o.material)){
   materials.set(o.material.name,o.material);repeat(o.material.map);repeat(o.material.normalMap);
  }
 });
 for(const rootPart of root.children){
  if(!/^(Sash|Entry|Eave|Chimney|Drainpipe|Club)/.test(rootPart.name))continue;
  const local=rootPart.matrixWorld.clone().invert(),meshes=[];
  rootPart.traverse(o=>{if(o.isMesh)meshes.push({geometry:o.geometry,material:o.material,
   relative:local.clone().multiply(o.matrixWorld)});});
  templates.set(rootPart.name,meshes);
 }
 if(templates.size<12||materials.size<16)throw new Error('Incomplete Blender building kit');
 return {materials,templates};
}

function boundsOf(outline){
 return outline.reduce(([a,b,c,d],[x,z])=>[Math.min(a,x),Math.max(b,x),Math.min(c,z),Math.max(d,z)],
  [Infinity,-Infinity,Infinity,-Infinity]);
}
function rectDistance([x,z],[a,b,c,d]){
 return Math.hypot(x-clamp(x,a,b),z-clamp(z,c,d));
}
function centroid(outer){
 let x=0,z=0;
 for(const p of outer){x+=p[0];z+=p[1];}
 return [x/outer.length,z/outer.length];
}
function inRing(r,x,z){
 let hit=false;
 for(let i=0,j=r.length-1;i<r.length;j=i++){
  const [a,b]=r[j],[c,d]=r[i];
  if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)hit=!hit;
 }
 return hit;
}
function siteFor(h,plan){
 const [a,b]=[h.outer[h.front],h.outer[(h.front+1)%h.outer.length]],len=Math.hypot(b[0]-a[0],b[1]-a[1]);
 const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len,s=Math.sign(signedArea(h.outer)),nx=dz*s,nz=-dx*s;
 const x=(a[0]+b[0])*.5,z=(a[1]+b[1])*.5,floor=h.groundAt(x,z);
 const reach=clamp(len*1.03,10,66),roof=h.eave-floor;
 const target=[x,floor+roof*.46,z],candidates=[];
 for(const dist of [1,.75,1.30,1.65])for(const side of [.32,-.46,.65,-.87,1.07,-1.23]){
  const X=x+nx*reach*dist+dx*reach*side,Z=z+nz*reach*dist+dz*reach*side;
  const titleY=floor+(h.character==='clubhouse'?roof*.61:roof*.43)+1.4;
  const Y=Math.max(h.groundAt(X,Z)+1.75,titleY);
  let clip=0;
  for(let i=0;i<14;i++){
   const t=i/15,pX=X+(x-X)*t,pZ=Z+(z-Z)*t,pY=Y+(target[1]-Y)*t;
   const pads=i<8?[-3.4,0,3.4]:[0];
   for(const k of plan){
    if(k===h&&i>8)continue;
    for(const f of pads){
     const u=pX+dx*f,w=pZ+dz*f;
     if(inRing(k.outer,u,w)&&!k.holes.some(q=>inRing(q,u,w))&&pY<k.roofHeight([u,w])+.45)clip+=1+(i===0?16:0);
    }
   }
  }
  candidates.push({X,Y,Z,rank:clip*10+Math.abs(dist-1)*1.8+Math.abs(side)*1.12+(side<0?.12:0)});
 }
 const {X,Y,Z}=candidates.sort((a,b)=>a.rank-b.rank)[0];
 return {id:h.id,character:h.character,source:h.source,center:[...h.center],wall:[x,floor,z],camera:[X,Y,Z],target};
}
function windingTriangulation(outer,holes){
 const v=r=>r.map(([x,z])=>new T.Vector2(x,z));
 const plan=[outer,...holes].flat();
 return T.ShapeUtils.triangulateShape(v(outer),holes.map(v)).map(f=>f.map(i=>plan[i]));
}
function splitEdge(a,b,axis,mid){
 const t0=axis(a)-mid,t1=axis(b)-mid;
 if(t0*t1>=0)return [a,b];
 const t=t0/(t0-t1);
 return [a,[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])],b];
}
function clipRoof(poly,axis,mid,sign){
 const out=[];
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length],e=(axis(a)-mid)*sign,f=(axis(b)-mid)*sign;
  if(e<=1.e-9)out.push(a);
  if(e*f< -1.e-14){const t=e/(e-f);out.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]);}
 }
 return out;
}
function authoredTown(hole,key){
 if(key!=='st-andrews-old'||![1,18].includes(hole.number))return [];
 // These two holes predate the survey scenery adapter. Keep the existing
 // world-art.mjs clubhouse placement and dimensions. Nearby town rows are
 // a compact three-dimensional rendering of the same authored street line,
 // not newly claimed mapped parcels.
 const finish=hole.number===18,pin=hole.pin??[0,0], base=finish?pin[1]+36:-24;
 const cx=finish?pin[0]-18:-24, tag=finish?-1800:-1000;
 const box=(index,x,z,w,d,height,floors)=>{
  const left=x-w/2,right=x+w/2,back=z-d/2,front=z+d/2;
  return {id:tag-index,kind:'building',outline:[[left,back],[right,back],[right,front],[left,front]],
   holes:[],authoredTown:true,legacyEave:height,legacyStoreys:floors,legacyFront:finish?0:2};
 };
 const buildings=[box(0,cx,base,24,finish?16:11.8,finish?12.1:11.7,3)];
 const row=finish?[-74,-59,-44,-1,14,29,44,59].map(x=>x+pin[0]):[-84,-68,-53,-41,-5,9,22,35,49];
 for(const [i,x] of row.entries())buildings.push(box(i+1,x,
   finish?pin[1]+42+random(tag,i+3)*7:-22-i%3*.71,
   finish?11+random(tag,i+17)*3:9.3+random(tag,i+17)*2.2,
   finish?11+random(tag,i+24)*4:8.5+random(tag,i+24)*1.7,
   finish?7.2+random(tag,i+31)*4:6.6+random(tag,i+31)*3.2,2));
 return buildings;
}
function buildingView(p,ground,profile,id){
 const outer=ring(p.outline),holes=(p.holes??[]).map(ring).filter(q=>q.length);
 if(!outer.length)return null;
 const area=Math.abs(signedArea(outer));if(area<8||outer.length>180)return null;
 let front=0,longest=0;
 for(let i=0;i<outer.length;i++){
  const a=outer[i],b=outer[(i+1)%outer.length],d=Math.hypot(b[0]-a[0],b[1]-a[1]);
  if(d>longest){front=i;longest=d;}
 }
 if(p.legacyFront!==undefined){front=p.legacyFront;longest=Math.hypot(outer[(front+1)%outer.length][0]-outer[front][0],outer[(front+1)%outer.length][1]-outer[front][1]);}
 const C=centroid(outer),art=architecturePalette(profile,id,p.id);
 const style=id==='pebble-beach'?{...art,finish:'siding'}:art,flags=masks[style.finish]??masks.stone;
 const a=outer[front],b=outer[(front+1)%outer.length],along=[(b[0]-a[0])/longest,(b[1]-a[1])/longest];
 const end=p=>p[0]*along[0]+p[1]*along[1],across=p=>-p[0]*along[1]+p[1]*along[0];
 const normalCoords=outer.map(across),endValues=outer.map(end),mn=Math.min(...normalCoords),mx=Math.max(...normalCoords);
 const width=mx-mn,mid=(mn+mx)*.5,depth=Math.max(...endValues)-Math.min(...endValues);
 const base=outer.map(q=>ground(...q)).filter(Number.isFinite).sort((a,b)=>a-b);
 if(!base.length)return null;
 const groundAt=(x,z)=>{const y=ground(x,z);return Number.isFinite(y)?y:base[base.length>>1];};
 const size=area-holes.reduce((n,r)=>n+Math.abs(signedArea(r)),0);
 const character=size<41?'outbuilding':size<175?'house':'clubhouse';
 const level=p.legacyStoreys??(character==='clubhouse'&&random(p.id,1)>.25?2:character==='house'&&size>92&&random(p.id,2)>.62?2:1);
 const eave=Math.max(base[base.length>>1]+(p.legacyEave??(level*2.83+(character==='outbuilding'?-.30:.21))),base.at(-1)+1.55);
 const flat=flags.trim==='Eave_Desert'||size<12;
 const hipped=!flat&&(holes.length>0||outer.length>10||area/(width*depth)<.74);
 const rise=Math.min(width*.28,character==='clubhouse'?3.10:2.4);
 const roofHeight=p=>{
  if(flat)return eave;
  if(!hipped)return eave+rise*(1-Math.abs(across(p)-mid)/Math.max(width*.5,.1));
  let nearest=Infinity;
  for(const r of [outer,...holes])for(let i=0;i<r.length;i++){
   const a=r[i],b=r[(i+1)%r.length],dx=b[0]-a[0],dz=b[1]-a[1];
   const t=clamp(((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1),0,1);
   nearest=Math.min(nearest,Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dz*t));
  }
  return eave+Math.min(rise,nearest*.32);
 };
 const outlineTri=windingTriangulation(outer,holes);
 if(!outlineTri.length)return null;
 const roof=[];
 const splitHip=(tri,depth)=>{
  const center=centroid(tri),mesh=[];
  for(const [i,p] of tri.entries()){
   const q=tri[(i+1)%3];mesh.push(p,[(p[0]+q[0])*.5,(p[1]+q[1])*.5]);
  }
  for(const [i,a] of mesh.entries()){
   const t=[a,mesh[(i+1)%6],center];
   if(depth>0)splitHip(t,depth-1);else roof.push(t);
  }
 };
 for(const tri of outlineTri){
  if(flat){roof.push(tri);continue;}
  if(hipped){splitHip(tri,0);continue;}
  for(const s of [-1,1]){
   const clipped=clipRoof(tri,across,mid,s);
   for(let j=1;j+1<clipped.length;j++)roof.push([clipped[0],clipped[j],clipped[j+1]]);
  }
 }
 return {id:p.id,source:p.authoredTown?'authored-town':'mapped',outer,holes,area:size,level,character,center:C,front,areaWithHoles:size,
  along,across,mid,roofHeight,roof,flags,style,flat,hipped,eave,groundAt};
}

/** Pure visibility / survey geometry plan. Floors, walls, roofs and cavities
 * follow outline coordinates. No authored art modifies course data or lie. */
export function planBuildings(hole,ground,{anchor,radius=180,courseId,includeExistingLandmarks=true,maxBuildings=96}={}){
 if(!hole||typeof ground!=='function')return [];
 const key=courseId??hole.courseId??hole.id;
 const mapped=hole.scenery?.()?.polygons?.filter(p=>p.kind==='building')??[];
 const src=mapped.length?mapped:authoredTown(hole,key);
 const profile=key==='st-andrews-old'?8:key==='pebble-beach'?9:key?landscapeProfile(key).code:themeCode[hole.theme]??5;
 const near=Array.isArray(anchor)?anchor:anchor&&Number.isFinite(anchor.x)?[anchor.x,anchor.z]:(hole.pin??hole.tee??[0,0]);
 const filtered=src.filter(p=>p.kind==='building'&&Array.isArray(p.outline)&&p.outline.length>2)
   .filter(p=>includeExistingLandmarks||(!landmarkIds.has(p.id)&&!(key==='pebble-beach'&&hasPebble18Architecture(p.id))))
   .map(p=>({p,dist:rectDistance(near,boundsOf(p.outline))}))
   .filter(({dist})=>dist<=radius).sort((a,b)=>a.dist-b.dist||a.p.id-b.p.id).slice(0,maxBuildings);
 return filtered.flatMap(({p,dist})=>{
  const b=buildingView(p,ground,profile,key);
  return b?[{...b,dist}]:[];
 });
}

class ShellWriter{
 constructor(){this.position=[];this.uv=[];this.color=[];}
 tri([a,b,c],uv,expected,tone){
  const A=vector(...a),B=vector(...b),C=vector(...c);
  if(B.sub(A).cross(C.sub(A)).dot(expected)<0){
   [b,c]=[c,b];uv=[uv[0],uv[2],uv[1]];
  }
  this.position.push(...a,...b,...c);this.uv.push(...uv.flat());
  this.color.push(tone,tone,tone,tone,tone,tone,tone,tone,tone);
 }
 wall(a,b,botA,botB,topA,topB,uvA,uvB,out,tone){
  const A=[a[0],botA,a[1]],B=[b[0],botB,b[1]],C=[b[0],topB,b[1]],D=[a[0],topA,a[1]];
  this.tri([A,B,C],[[uvA,botA],[uvB,botB],[uvB,topB]],out,tone);
  this.tri([A,C,D],[[uvA,botA],[uvB,topB],[uvA,topA]],out,tone);
 }
 create(){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(this.position,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
  g.setAttribute('color',new T.Float32BufferAttribute(this.color,3));
  g.computeVertexNormals();return g;
 }
}

/** Install only original surveyed footprints, with Blender-authored fitting
 * geometry. Older handmade holes safely return zero additions. */
export function installBuildings(scene,loaded,hole,ground,{anchor,radius=180,courseId,includeExistingLandmarks=true,maxBuildings,detailDistance=96}={}){
 const plan=planBuildings(hole,ground,{anchor,radius,courseId,includeExistingLandmarks,maxBuildings});
 if(!plan.length)return {count:0,triangles:0,instances:0,group:null,plan,sites:[],dispose(){}};
 if(!loaded?.materials||!loaded?.templates)throw new Error('Load the Blender building kit first');
 const group=new T.Group();group.name='Blender mapped buildings';
 const body=new Map(),detail=new Map(),localMats=new Map(),geometry=[];
 let features=0,triangles=0;
 const choose=name=>{if(!body.has(name))body.set(name,new ShellWriter());return body.get(name);};
 const prop=(name,x,z,y,nx,nz,sx=1,sy=1,sz=1)=>{
  if(!loaded.templates.has(name))return;
  const d=new T.Object3D();
  d.position.set(x,y,z);d.rotation.y=Math.atan2(nx,nz);d.scale.set(sx,sy,sz);d.updateMatrix();
  const bucket=detail.get(name)??[];bucket.push(d.matrix);detail.set(name,bucket);features++;
 };
 let propBudget=900;
 for(const h of plan){
  const {outer,holes,groundAt,roofHeight,eave,flags,flat,across,along,mid,id}=h;
  const spread=random(id,4),closer=h.dist<detailDistance,detailLevel=closer?1:h.dist<detailDistance*1.52?.45:0;
  let wall=h.character==='outbuilding'&&flags.trim!=='Eave_Desert'?'Wall_OiledTimber':flags.wall;
  let roof=flat?flags.trim==='Eave_Desert'?flags.roof:'Roof_GreySlate':flags.roof;
  const w=choose(wall),toRoof=choose(roof),base=closer?choose('Wall_Ashlar'):null;
  const bodyTone=.86+spread*.16,roofTone=.81+random(id,5)*.24;
  for(const tri of h.roof){
   toRoof.tri(tri.map(p=>[p[0],roofHeight(p),p[1]]),
     tri.map(p=>[p[0]*along[0]+p[1]*along[1],across(p)*1.10]),UP,roofTone);
  }
  for(const [ringIx,outline] of [outer,...holes].entries()){
   const orient=Math.sign(signedArea(outline))*(ringIx?-1:1);
   for(let i=0;i<outline.length;i++){
    const a=outline[i],b=outline[(i+1)%outline.length],len=Math.hypot(b[0]-a[0],b[1]-a[1]);
    if(len<.08)continue;
    const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len,nx=dz*orient,nz=-dx*orient,N=vector(nx,0,nz);
    const points=flat||h.hipped?[a,b]:splitEdge(a,b,across,mid);
    const at=(d,k=0)=>[a[0]+d*dx+k*nx,a[1]+d*dz+k*nz];
    for(let j=1;j<points.length;j++){
     const A=points[j-1],B=points[j],s=Math.hypot(A[0]-a[0],A[1]-a[1]),t=s+Math.hypot(B[0]-A[0],B[1]-A[1]);
     const ya=groundAt(...A)-.12,yb=groundAt(...B)-.12,r0=roofHeight(A),r1=roofHeight(B);
     w.wall(A,B,ya,yb,r0,r1,s,t,N,bodyTone);
     if(base&&t-s>.70&&propBudget>0){
      const U=[A[0]+nx*.006,A[1]+nz*.006],V=[B[0]+nx*.006,B[1]+nz*.006];
      base.wall(U,V,ya,yb,ya+.42,yb+.42,s,t,N,bodyTone*.83);
     }
    }
    if(!detailLevel||propBudget<1||len<1.6)continue;
    const midPoint=at(len*.5),fl=groundAt(...midPoint);
    if(closer&&len>2.6){
     // The Blender cornice follows the source rink without adding a wider base.
     prop(flags.trim,...midPoint,eave-.06,nx,nz,len-.065,1,1);
     propBudget--;
    }
    if(closer&&len>8&&i===h.front&&ringIx===0&&h.character==='clubhouse'&&flags.trim!=='Eave_Desert'&&propBudget>0){
     prop('Club_Pediment',...midPoint,eave-.27,nx,nz,Math.min(1.63,len/11),1,1);
     propBudget--;
    }
    if(closer&&len>5.3&&flags.trim!=='Eave_Desert'&&propBudget>0){
     const under=at(len*.89);
     prop('Drainpipe',...under,groundAt(...under)+.30,nx,nz,1,Math.max(1,eave-fl-.45),1);
     propBudget--;
    }
    const bays=Math.min(closer?10:4,Math.max(1,Math.round(len/(h.style.bay*(closer?1:1.55)))));
    const d=len/bays;
    for(let k=0;k<h.level;k++)for(let j=0;j<bays&&propBudget>0;j++){
     const dd=(j+.5)*d,p=at(dd),floor=groundAt(...p);
     const entry=i===h.front&&ringIx===0&&k===0&&j===Math.floor((bays-1)/2)&&len>2.9;
     if(h.character==='outbuilding'&&!entry&&!closer)continue;
     const name=entry?(h.character==='clubhouse'?'Entry_Club':h.character==='house'?'Entry_House':'Entry_Shed'):
        h.character==='outbuilding'?'Sash_Service':h.character==='clubhouse'&&flags.trim!=='Eave_Desert'&&i===h.front?'Sash_Clubhouse':flags.window;
     const storey=clamp((eave-floor-.40)/h.level,2.25,4.0);
     const y=entry?floor+.01:Math.max(floor+.38,eave-(h.level-k)*storey+.73);
     const sx=clamp(d/(entry?2.45:2.78),.52,1.15);
     const sy=entry?clamp((eave-y-.12)/2.34,.62,1.0):clamp((eave-y-.28)/1.44,.57,1.04);
     prop(name,...p,y,nx,nz,sx,sy,1);propBudget--;
    }
   }
  }
  if(closer&&propBudget>0&&!flat&&flags.trim!=='Eave_Desert'&&h.character!=='outbuilding'&&spread>.43){
   const notch=outer[h.front];
   // Near a real roof corner but place only if projection is inside one
   // of the survey-clipped roof triangles (not in a courtyard).
   const P=[h.center[0]*.78+notch[0]*.22,h.center[1]*.78+notch[1]*.22];
   const sign=(a,b,c)=>(a[0]-c[0])*(b[1]-c[1])-(b[0]-c[0])*(a[1]-c[1]);
   const inside=h.roof.some(([a,b,c])=>{const x=sign(P,a,b),y=sign(P,b,c),z=sign(P,c,a);
    return (x>=0&&y>=0&&z>=0)||(x<=0&&y<=0&&z<=0);});
   if(inside){prop('Chimney_Stack',...P,roofHeight(P)-.17,0,1,.95,1.2,.95);propBudget--;}
  }
 }
 for(const [name,writer] of body){
  const source=loaded.materials.get(name);if(!source)continue;
  const mat=source.clone();mat.vertexColors=true;localMats.set(name,mat);
  const g=writer.create(),mesh=new T.Mesh(g,mat);mesh.name='Mapped shell '+name;
  geometry.push(g);mesh.receiveShadow=true;mesh.castShadow=true;group.add(mesh);
  triangles+=g.attributes.position.count/3;
 }
 for(const [name,transforms] of detail){
  for(const {geometry,material,relative} of loaded.templates.get(name)){
   const mesh=new T.InstancedMesh(geometry,material,transforms.length);
   for(let i=0;i<transforms.length;i++)mesh.setMatrixAt(i,transforms[i].clone().multiply(relative));
   mesh.name='Blender fittings '+name;mesh.receiveShadow=true;mesh.castShadow=true;group.add(mesh);
   triangles+=(geometry.index?.count??geometry.attributes.position.count)/3*transforms.length;
  }
 }
 scene.add(group);
 const sites=plan.slice(0,32).map(h=>siteFor(h,plan));
 return {count:plan.length,triangles,instances:features,group,plan,sites,dispose(){
  group.removeFromParent();for(const g of geometry)g.dispose();for(const m of localMats.values())m.dispose();
 }};
}
