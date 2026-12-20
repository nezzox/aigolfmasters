/** Bridge the authored Blender assets to the full game's own WebGL buffers.
 * No Three renderer, additional scene canvas, collider, gameplay state, or
 * camera is created. The temporary meshes only supply authored vertex data. */
import * as T from '../../golf-render-lab/vendor/three/build/three.module.js';
import {loadBuildings,installBuildings} from '../../golf-render-lab/buildings.mjs';
import {yardLayout} from '../../golf-render-lab/clubhouse-yard-layout.mjs';
import {coursePropLayout} from './course-prop-layout.mjs';
import {NATIVE_BARK,nativeTreeMesh,bakedBarkFaces} from './plant-bark.mjs';

export const SCENERY_SURFACE=36,SCENERY_LEAF=37,SCENERY_GLASS=38,SCENERY_METAL=39;
const top=new T.Vector3(0,1,0),chunkSize=42,swardKinds=['rough','fairway','green'],atlasSize=256;
const known=src=>new URL('../../golf-render-lab/assets/'+src,import.meta.url);
const shared=new Map();
async function loadSwardFields(){
 if(typeof createImageBitmap!=='function')return null;
 const images=await Promise.all(swardKinds.map(async key=>{
  const response=await fetch(known('sward-'+key+'.png'));
  if(!response.ok)throw new Error('Missing Blender sward field '+key);
  return createImageBitmap(await response.blob(),{resizeWidth:atlasSize,resizeHeight:atlasSize,
    resizeQuality:'high',premultiplyAlpha:'none',colorSpaceConversion:'none'});
 }));
 return images;
}
async function loadArenaPoster(){
 if(typeof createImageBitmap!=='function')return null;
 const response=await fetch(known('skyfoundry-dangerous-waters.jpg'));
 return response.ok?createImageBitmap(await response.blob()):null;
}
export function loadNativeScenery({celVegetation=false}={}){
 if(shared.has(celVegetation))return shared.get(celVegetation);
 const task=(async()=>{
  let timer,propTimer;
  const vegetationModule=import('../../golf-render-lab/vegetation.mjs');
  const loader=import('../../golf-render-lab/dryland.mjs').then(m=>m.loadCompressedGlb);
  const styled=vegetationModule.then(async m=>{
   if(celVegetation){
    try{return {meshes:await m.loadVegetation({cel:true}),install:m.installVegetation,style:'cel-blender'};}
    catch{/* Fall back to the original vegetation without blocking play. */}
   }
   return {meshes:await m.loadVegetation(),install:m.installVegetation,style:'native-blender'};
  });
  // Decorative props must not starve the original art if an optional asset
  // is unavailable or slow on a first connection.
  const optionalProps=Promise.race([
   loader.then(run=>run(known('course-props.glb'))),
   new Promise(resolve=>{propTimer=setTimeout(()=>resolve(null),3200);}),
  ]).finally(()=>clearTimeout(propTimer));
  const settled=Promise.allSettled([loadBuildings(),styled,
    loader.then(run=>run(known('clubhouse-yard.glb'))),
    loader.then(run=>run(known('pebble-7-cliffs.glb'))),loadSwardFields(),
    celVegetation?loader.then(run=>run(known('augusta-12-bank.glb'))):null,
    optionalProps,loadArenaPoster()]);
  const result=await Promise.race([settled,new Promise(resolve=>{timer=setTimeout(()=>resolve(null),7500);})]);
  clearTimeout(timer);
  if(!result)return null;
  const [buildings,vegetation,yard,cliff,sward,augustaBank,props,arenaPoster]=result.map(v=>v.status==='fulfilled'?v.value:null);
  return buildings||vegetation||yard||cliff||sward||augustaBank||props||arenaPoster?{buildings,vegetation,yard,cliff,sward,augustaBank,props,arenaPoster}:null;
 })();
 shared.set(celVegetation,task);
 return task;
}
const gamma=x=>x<=.0031308?12.92*x:1.055*Math.pow(Math.max(0,x),1/2.4)-.055;
const encoded=(x,y,z)=>[gamma(x),gamma(y),gamma(z)];
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));

/** GPU texture array for the original authored albedo maps. Layer zero is
 * white for opaque vertex-color parts. Unit seven is unused by the main
 * shader; the postprocess resolver separately binds TEXTURE_2D on that unit. */
export function sceneryTextureArray(gl,kit,unit=7){
 const layers=[], byTexture=new Map(),add=tex=>{
  if(tex?.image&&!byTexture.has(tex)){byTexture.set(tex,layers.length+1);layers.push(tex.image);}
 };
 for(const m of kit?.buildings?.materials.values()??[]){add(m.map);add(m.normalMap);}
 for(const model of [kit?.yard?.scene,kit?.cliff?.scene])model?.traverse(o=>{
  if(o.isMesh)for(const m of [].concat(o.material)){add(m.map);add(m.normalMap);}
 });
 const sward=kit?.sward?.length===swardKinds.length?kit.sward:[];
 const swardLayers=sward.length?sward.map((_,i)=>layers.length+1+i):[0,0,0];
 const arenaPosterLayer=kit?.arenaPoster?layers.length+sward.length+1:0;
 const N=atlasSize,tex=gl.createTexture(),canvas=document.createElement('canvas');
 canvas.width=canvas.height=N;
 const ctx=canvas.getContext('2d',{alpha:false});
 gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D_ARRAY,tex);
 gl.texStorage3D(gl.TEXTURE_2D_ARRAY,9,gl.RGBA8,N,N,layers.length+sward.length+1+Number(Boolean(arenaPosterLayer)));
 ctx.fillStyle='#fff';ctx.fillRect(0,0,N,N);
 gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,0,N,N,1,gl.RGBA,gl.UNSIGNED_BYTE,canvas);
 for(const [i,image] of layers.entries()){
  try{ctx.drawImage(image,0,0,N,N);}
  catch{ctx.fillStyle='#fff';ctx.fillRect(0,0,N,N);}
  gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,i+1,N,N,1,gl.RGBA,gl.UNSIGNED_BYTE,canvas);
 }
 // The procedural Blender texture stores slope, leaf density and dry
 // strands in RGBA, including an independent (not composited) alpha.
 for(const [i,image] of sward.entries())
  gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,swardLayers[i],N,N,1,gl.RGBA,gl.UNSIGNED_BYTE,image);
 if(arenaPosterLayer){
  ctx.drawImage(kit.arenaPoster,0,0,N,N);
  gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,arenaPosterLayer,N,N,1,gl.RGBA,gl.UNSIGNED_BYTE,canvas);
 }
 gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_S,gl.REPEAT);
 gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_T,gl.REPEAT);
 gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
 gl.activeTexture(gl.TEXTURE0);
 return {texture:tex,layers:byTexture,count:layers.length,swardLayers,arenaPosterLayer};
}
function category(mat,id,meshIsPlant){
 if(meshIsPlant)return SCENERY_LEAF;
 if(/Glass|windshield/i.test(mat.name))return SCENERY_GLASS;
 if(/Metal|Alloy|Chrome/i.test(mat.name)&&mat.metalness>.38)return SCENERY_METAL;
 return SCENERY_SURFACE;
}
function pushPart(parts,node,matrix,tint=null,isPlant=false,tintEnamelOnly=false){
 const geo=node.geometry,positions=geo?.attributes.position;
 if(!positions)return;
 const mats=Array.isArray(node.material)?node.material:[node.material];
 const index=geo.index,normal=geo.attributes.normal,color=geo.attributes.color,uv=geo.attributes.uv;
 const sets=Array.isArray(node.material)?geo.groups:[{start:0,count:index?.count??positions.count,materialIndex:0}];
 if(!geo.boundingBox)geo.computeBoundingBox();
 const center=geo.boundingBox.getCenter(new T.Vector3()).applyMatrix4(matrix);
 const corners=geo.boundingBox.clone().applyMatrix4(matrix),chunk=String(Math.floor(center.x/chunkSize))+':'+Math.floor(center.z/chunkSize);
 for(const {start,count,materialIndex} of sets){
  const mat=mats[materialIndex];
  if(!mat||count<3)continue;
  const stored=[mat.color?.r??1,mat.color?.g??1,mat.color?.b??1];
  if(tint&&(!tintEnamelOnly||mat.name.startsWith('Field enamel'))){stored[0]*=tint.r;stored[1]*=tint.g;stored[2]*=tint.b;}
  parts.push({positions,index,normal,color,uv,matrix,matrixNormal:new T.Matrix3().getNormalMatrix(matrix),
   start,count,mat,rgb:stored,kind:category(mat,mat.name,isPlant),tree:isPlant&&nativeTreeMesh(node.name),corners,chunk});
 }
}
function collect(root,parts,isPlant=false){
 root.updateMatrixWorld(true);
 const instance=new T.Matrix4(),C=new T.Color();
 root.traverse(o=>{
  if(!o.isMesh)return;
  if(o.isInstancedMesh){
   for(let i=0;i<o.count;i++){
    o.getMatrixAt(i,instance);
    const tint=o.instanceColor?(o.getColorAt(i,C),C):null;
    pushPart(parts,o,o.matrixWorld.clone().multiply(instance),tint,isPlant);
   }
  }else pushPart(parts,o,o.matrixWorld.clone(),null,isPlant);
 });
}
function toGeometry(parts,textureMap){
 const order=new Map(),bins=[];
 for(const a of parts){
  if(!order.has(a.chunk)){const q=[];order.set(a.chunk,q);bins.push(q);}
  order.get(a.chunk).push(a);
 }
 const count=parts.reduce((s,p)=>s+p.count,0),p=new Float32Array(count*7),normal=new Float32Array(count*4),uv=new Float32Array(count*2),ranges=[];
 let k=0;
 const P=new T.Vector3(),N=new T.Vector3(),C=new T.Color();
 const cache=new WeakMap(),barkByPrototype=new WeakMap();
 for(const bin of bins){
  const bounds=new T.Box3(),start=k;
  for(const a of bin){
   bounds.union(a.corners);
   const tex=textureMap.get(a.mat.map)??0,normalLayer=textureMap.get(a.mat.normalMap)??0,plant=a.kind===SCENERY_LEAF&&!tex;
   let bark=null;
   if(plant&&a.tree&&a.color){
    if(!barkByPrototype.has(a.positions))
     barkByPrototype.set(a.positions,bakedBarkFaces(a.color,a.index,a.index?.count??a.positions.count));
    bark=barkByPrototype.get(a.positions);
   }
   // Encode once per prototype and tint; plain material cases avoid per-vertex gamma.
   let colors=null;
   if(a.color){
    let options=cache.get(a.color);if(!options){options=new Map();cache.set(a.color,options);}
    const key=a.rgb.map(q=>Math.round(q*55)/55).join('/');
    colors=options.get(key);
    if(!colors){
     colors=new Float32Array(a.color.count*3);
     for(let i=0;i<a.color.count;i++)colors.set(encoded(a.color.getX(i)*a.rgb[0],a.color.getY(i)*a.rgb[1],a.color.getZ(i)*a.rgb[2]),i*3);
     options.set(key,colors);
    }
   }else C.fromArray(encoded(...a.rgb));
   for(let i=a.start;i<a.start+a.count;i++){
    const j=a.index?a.index.getX(i):i;
    P.fromBufferAttribute(a.positions,j).applyMatrix4(a.matrix);
    if(a.normal)N.fromBufferAttribute(a.normal,j).applyMatrix3(a.matrixNormal).normalize();else N.set(0,0,0);
    const u=k*7,v=k*4,w=k*2,m=j*3;
    p[u]=P.x;p[u+1]=P.y;p[u+2]=P.z;p[u+3]=colors?colors[m]:C.r;p[u+4]=colors?colors[m+1]:C.g;p[u+5]=colors?colors[m+2]:C.b;p[u+6]=bark?.[Math.floor(i/3)]?NATIVE_BARK:a.kind;
    normal[v]=N.x;normal[v+1]=N.y;normal[v+2]=N.z;normal[v+3]=tex+normalLayer/256;
    if(plant){
      uv[w]=clamp(a.positions.getY(j),0,1.15);uv[w+1]=clamp((a.corners.max.y-a.corners.min.y)*.035,.035,.23);
    }else if(a.uv){uv[w]=a.uv.getX(j);uv[w+1]=a.uv.getY(j);}
    k++;
   }
  }
  ranges.push({start,count:k-start,center:bounds.getCenter(new T.Vector3()).toArray(),
   half:bounds.getSize(new T.Vector3()).multiplyScalar(.5).toArray()});
 }
 return {positions:p,normals:normal,uv,ranges,triangles:count/3};
}
function fixtureYard(kit,yards,parts){
 if(!kit?.scene)return [];
 const scene=kit.scene,rendered=[];scene.updateMatrixWorld(true);
 const normal=new T.Vector3(),angle=new T.Quaternion(),north=new T.Quaternion(),d=new T.Object3D();
 for(const yard of yards)for(const item of yard.items){
  const proto=scene.getObjectByName(item.kind);if(!proto)continue;
  const inv=proto.matrixWorld.clone().invert();
  d.position.set(item.x,item.y+.014,item.z);angle.setFromUnitVectors(top,normal.fromArray(item.normal).normalize());
  north.setFromAxisAngle(top,item.yaw);d.quaternion.copy(angle).multiply(north);d.updateMatrix();
  const before=parts.length;
  proto.traverse(o=>{if(o.isMesh)pushPart(parts,o,d.matrix.clone().multiply(inv).multiply(o.matrixWorld));});
  if(parts.length>before)rendered.push({id:yard.site,kind:item.kind,x:item.x,z:item.z});
 }
 return rendered;
}
function courseFixtures(kit,props,parts){
 const authored=kit.props?.scene,legacy=kit.yard?.scene,rendered=[];
 const normal=new T.Vector3(),angle=new T.Quaternion(),north=new T.Quaternion(),d=new T.Object3D();
 const color={
  links:new T.Color(.50,.73,.60),warm:new T.Color(.97,.84,.64),park:new T.Color(.65,.94,.75),
 };
 const digitOffset=new T.Matrix4(),localRoot=new T.Matrix4();
 authored?.updateMatrixWorld(true);legacy?.updateMatrixWorld(true);
 const primitives=new Map();
 function append(name,tint,dx=0){
  if(!primitives.has(name)){
   const proto=authored?.getObjectByName(name)??legacy?.getObjectByName(name),sub=[];
   if(proto){
    const inverse=proto.matrixWorld.clone().invert();
    proto.traverse(o=>{if(o.isMesh)sub.push([o,inverse.clone().multiply(o.matrixWorld)]);});
   }
   primitives.set(name,sub);
  }
  localRoot.copy(d.matrix);
  if(dx)localRoot.multiply(digitOffset.makeTranslation(dx,0,0));
  for(const [object,transform] of primitives.get(name))
   pushPart(parts,object,localRoot.clone().multiply(transform),tint,false,true);
 }
 for(const item of props){
  d.position.set(item.x,item.y+.014,item.z);
  angle.setFromUnitVectors(top,normal.fromArray(item.normal).normalize());
  north.setFromAxisAngle(top,item.yaw);d.quaternion.copy(angle).multiply(north);d.updateMatrix();
  const before=parts.length;
  append(item.kind,color[item.style]);
  if(parts.length===before)continue;
  if(item.kind==='Tee_Sign'){
   const digits=String(item.number);
   for(let i=0;i<digits.length;i++)append('Hole_Digit_'+digits[i],null,.106+(.5*(digits.length-1)-i)*.103);
  }
  const {kind,x,z,site}=item;
  rendered.push({kind,x,z,site,triangles:parts.slice(before).reduce((sum,p)=>sum+p.count/3,0)});
 }
 return rendered;
}
function bumpNearCourse(hole,site){
 const route=hole.route?.length>1?hole.route:[hole.tee,hole.pin];
 for(let i=1;i<route.length;i++){
  const [a,b]=[route[i-1],route[i]],dx=b[0]-a[0],dz=b[1]-a[1];
  const t=clamp(((site[0]-a[0])*dx+(site[1]-a[1])*dz)/(dx*dx+dz*dz||1),0,1);
  if(Math.hypot(site[0]-a[0]-dx*t,site[1]-a[1]-dz*t)<272)return true;
 }
 return false;
}
export function nativeSceneryFor(kit,textureMap,hole,ground,lie){
 const parts=[],treeIds=new Set(),buildingIds=new Set();
 const stats={trees:[],buildings:[],yards:[],props:[],shrubs:0,triangles:0,cliff:false,vegetationStyle:'built-in'};
 if(!kit)return {geometry:toGeometry([],new Map()),treeIds,buildingIds,stats};
 const scene=new T.Scene();
 try{
  let buildingPlan=[],yards=[];
  const scenery=hole.scenery?.();
  if(kit.buildings){
   const source=scenery?.polygons??[];
   // Every dot near any part of the full route, not a render-lab pin-only crop.
   const h=source.length?{...hole,scenery:()=>({polygons:source.filter(p=>
     p.kind==='building'&&p.outline.some(q=>bumpNearCourse(hole,q)))})}:hole;
   const mid=hole.route?.[Math.floor(hole.route.length/2)]??[(hole.tee[0]+hole.pin[0])*.5,(hole.tee[1]+hole.pin[1])*.5];
   const buildings=installBuildings(scene,kit.buildings,h,ground,{anchor:mid,radius:Infinity,maxBuildings:72,detailDistance:135});
   if(buildings.group){
    for(const b of buildings.plan){buildingIds.add(b.id);stats.buildings.push({id:b.id,source:b.source,character:b.character});}
    collect(buildings.group,parts);
    buildingPlan=buildings.plan;
    yards=kit.yard?yardLayout(hole,buildings,ground,lie):[];
    stats.yards=fixtureYard(kit.yard,yards,parts);
    buildings.dispose();
   }
  }
  if(kit.vegetation&&!['sakura-garden','swedish-woodland','elderwild','desert-canyon'].includes(hole.theme)){
   // Older handmade holes also use the active native lie function, not an
   // unversioned lab module's default hole.
   const inView={...hole,mappedAt:hole.mappedAt??((x,z)=>lie(x,z))};
   const trees=kit.vegetation.install(scene,kit.vegetation.meshes,inView,ground,{anchor:hole.tee,radius:Infinity,lie,pinAnchor:hole.pin,maxShrubs:26});
   for(const p of trees.installedTrees){treeIds.add(p.id);stats.trees.push(p);}
   stats.shrubs=trees.shrubCount;stats.vegetationStyle=kit.vegetation.style;collect(trees.layer,parts,true);trees.dispose();
  }
  if(kit.props?.scene||kit.yard?.scene){
   try{
    const props=coursePropLayout(hole,ground,lie,{
     buildings:buildingPlan,yards,trees:stats.trees,scenery,haveKit:Boolean(kit.props?.scene),haveYard:Boolean(kit.yard?.scene),
    });
    const details=[];
    stats.props=courseFixtures(kit,props,details);
    for(const detail of details)parts.push(detail);
   }catch(error){console.warn('Course fixtures unavailable; original scenery kept.',error);}
  }
  if(kit.cliff?.scene&&hole.courseId==='pebble-beach'&&hole.number===7){
   collect(kit.cliff.scene,parts);stats.cliff=true;
  }
  if(kit.augustaBank?.scene&&hole.augustaReference){
   collect(kit.augustaBank.scene,parts);stats.augustaBank=true;
  }
  const geometry=toGeometry(parts,textureMap);
  stats.triangles=geometry.triangles;return {geometry,treeIds,buildingIds,stats};
 }catch(error){
  console.warn('Staying on native fallback art for this hole.',error);
  return {geometry:toGeometry([],new Map()),treeIds:new Set(),buildingIds:new Set(),stats:{...stats,trees:[],buildings:[],yards:[],props:[],triangles:0,cliff:false,vegetationStyle:'built-in'}};
 }
}
