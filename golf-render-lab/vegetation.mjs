import * as T from 'three';
import {bounds,currentCourse,currentHole,pin,surface,tee} from '../course.mjs';
import {landscapeProfile,surveyTrees,surveyTreeCollision} from '../course-landscape.mjs';
import {oldCourseTrees,oldCourseTreeCollision} from '../old-course-trees.mjs';
import {pacificTrees,pacificTreeCollision} from '../pebble-world.mjs';
import {denseUnderstoryBeds} from '../vegetation.mjs';
import {loadCompressedGlb} from './dryland.mjs';

const FAMILIES=['Coastal','Pine','Broadleaf','Palm','Shrub','Heath'];
const key=(family,variant,lod)=>`Plant_${family}_${variant}_${lod}`;
const rough=new Set(['rough','heavy','scrub','heath','wood','grassland']);
const kindName={cypress:'Coastal',hawthorn:'Coastal',pine:'Pine',palm:'Palm'};
const frac=(id,s)=>(Math.imul(id|0,1103515245)^Math.imul(s,374761393))>>>0;
const treeSource=(hole)=>hole.theme==='pacific-coast'?pacificTrees(hole):
 typeof hole.scenery==='function'?surveyTrees(hole):oldCourseTrees(hole);
const treeShapes=(hole,ground)=>hole.theme==='pacific-coast'?pacificTreeCollision(hole,ground):
 typeof hole.scenery==='function'?surveyTreeCollision(hole,ground):oldCourseTreeCollision(hole,ground);
const sourceType=p=>p.type??p.tree??(p.kind===2?'pine':p.kind===1?'oak':'hawthorn');

export async function loadVegetation({cel=false}={}){
 const glb=await loadCompressedGlb(new URL(cel?'./assets/course-vegetation-cel.glb':'./assets/course-vegetation.glb',import.meta.url));
 const prototypes=new Map();
 for(const family of FAMILIES)for(const variant of [0,1]){
  const levels=['Shrub','Heath'].includes(family)?['Near']:['Near','Far'];
  for(const lod of levels){
   const name=key(family,variant,lod),mesh=glb.scene.getObjectByName(name);
   if(!mesh?.isMesh||!mesh.geometry.getAttribute('color')||Array.isArray(mesh.material))
    throw new Error('Missing Blender vegetation prototype: '+name);
   prototypes.set(name,mesh);
  }
 }
 return prototypes;
}

/** Attach only display meshes. Caller keeps its original collision worker and
 * the exact active hole. Removal disposes per-hole instance buffers, not GLB. */
export function installVegetation(scene,loaded,hole,ground,{anchor,radius=Infinity,lie,pinAnchor,maxShrubs=72}={}){
 if(hole===currentHole||hole===currentCourse.holes[currentHole.number-1])
  hole={...hole,courseId:currentHole.courseId,bounds,tee,pin};
 const anime=hole.animeArt===true;
 anchor??=hole.tee;
 const [ax,az]=Array.isArray(anchor)?anchor.length===3?[anchor[0],anchor[2]]:anchor:[anchor.x,anchor.z];
 const within=(x,z)=>Math.hypot(x-ax,z-az);
 const source=treeSource(hole),shapes=new Map(treeShapes(hole,ground).map(p=>[p.id,p]));
 const detailed=new Set(source.map(p=>({id:p.id,d:Math.min(within(p.x,p.z),pinAnchor?Math.hypot(p.x-pinAnchor[0],p.z-pinAnchor[1]):Infinity)}))
  .filter(p=>p.d<49).sort((a,b)=>a.d-b.d).slice(0,anime?14:8).map(p=>p.id));
 const batches=new Map(),instance=new T.Object3D(),tint=new T.Color();
 function add(p,name,shadows){
  const id=name+(shadows?':shadow':':plain');
  if(!batches.has(id))batches.set(id,{name,shadows,items:[]});
  batches.get(id).items.push(p);
 }
 let treeCount=0,shrubCount=0;
 const installedTrees=[];
 for(const p of source){
  const {x,z,H,id}=p,d=within(x,z);
  if(d>radius)continue;
  const shape=shapes.get(id),tip=shape?.segments.at(-1)?.to;
  if(!shape||!tip||!Number.isFinite(H)||H<=0)continue;
  const salt=typeof id==='number'?id:(p.seed??0);
  const family=kindName[sourceType(p)]??'Broadleaf',variant=frac(salt,2)%2;
  const dx=tip[0]-x,dz=tip[2]-z,lean=Math.hypot(dx,dz);
  // Align the modeled lean to the bearing of the preserved original
  // collision trunk. Geometry never installs or replaces a collider.
  const yaw=lean>.001?Math.atan2(-dz,dx):frac(salt,11)/2**32*Math.PI*2;
  const normalBreadth=family==='Coastal'&&sourceType(p)==='hawthorn'?.90:sourceType(p)==='gum'?.83:1;
  // Give the forest larger silhouettes without moving trunks or blockers.
  // Limit the stronger spread where a trunk stands next to playable turf.
  const planted=anime&&[[0,0],[2.5,0],[-2.5,0],[0,2.5],[0,-2.5]].every(([u,v])=>rough.has(lie?.(x+u,z+v)));
  const breadth=normalBreadth*(planted?(family==='Pine'?1.31:1.24):1);
  add({x,z,y:shape.base,yaw,sx:H*breadth,sy:H,sz:H*breadth,ink:.84+.20*frac(salt,17)/2**32},
      key(family,variant,detailed.has(id)?'Near':'Far'),d<76);
  installedTrees.push({id,x,z});treeCount++;
 }
 const region=hole.theme==='pacific-coast'?11:typeof hole.scenery==='function'?landscapeProfile(hole.courseId).code:8;
 const land=hole.mappedAt?(x,z)=>hole.mappedAt(x,z):(lie??surface);
 const allowed=(x,z,r)=>[[x,z],[x-r,z-r],[x+r,z-r],[x-r,z+r],[x+r,z+r]].every(([u,v])=>rough.has(land(u,v)));
 const beds=denseUnderstoryBeds(hole.route??[hole.tee,hole.pin],hole.number*941+region*3389,region,allowed)
  .filter(p=>['gorse','heather','leaf'].includes(p.kind)&&within(p.x,p.z)<=Math.min(radius,92))
  .map(p=>({...p,d:within(p.x,p.z)})).sort((a,b)=>a.d-b.d).slice(0,maxShrubs);
 for(const {x,z,h,w,a,tone,kind,d} of beds){
  const y=ground(x,z);
  if(!Number.isFinite(y))continue;
  const family=kind==='heather'?'Heath':'Shrub',variant=frac(Math.floor(x*19)^Math.floor(z*37),6)%2;
  add({x,z,y:y-.023,yaw:a,sx:w*1.72,sy:h,sz:w*1.72,ink:.65+tone*.61},
      key(family,variant,'Near'),d<28);
  shrubCount++;
 }
 const layer=new T.Group();
 layer.name='Blender_course_vegetation_render_only';
 let triangles=0;
 for(const {name,shadows,items} of batches.values()){
  const sourceMesh=loaded.get(name);
  if(!sourceMesh)throw new Error('Missing vegetation batch source: '+name);
  const mesh=new T.InstancedMesh(sourceMesh.geometry,sourceMesh.material,items.length);
  for(const [i,p] of items.entries()){
   instance.position.set(p.x,p.y,p.z);instance.rotation.y=p.yaw;
   instance.scale.set(p.sx,p.sy,p.sz);instance.updateMatrix();
   mesh.setMatrixAt(i,instance.matrix);
   tint.setRGB(p.ink,p.ink,p.ink);
   mesh.setColorAt(i,tint);
  }
  mesh.name=name+(shadows?'_shadow':'_plain');
  mesh.castShadow=shadows;mesh.receiveShadow=true;
  mesh.computeBoundingSphere();layer.add(mesh);
  triangles+=(sourceMesh.geometry.index?.count??sourceMesh.geometry.attributes.position.count)/3*items.length;
 }
 scene.add(layer);
 return {layer,treeCount,shrubCount,triangles,installedTrees,
  dispose(){layer.removeFromParent();for(const mesh of layer.children)mesh.dispose();layer.clear();}};
}
