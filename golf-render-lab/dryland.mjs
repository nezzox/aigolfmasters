import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
import {height,surface} from '../course.mjs';
import {shadeSward,layUndergrowth,layClippedTurf} from './sward.mjs';

const asset=new URL('./assets/pebble-7-dryland.glb',import.meta.url);
const decoder=new URL('./vendor/three/addons/libs/draco/gltf/',import.meta.url);
let seed=1534071;
const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};

export const loadDryland=()=>loadCompressedGlb(asset);

export async function loadCompressedGlb(model){
 const draco=new DRACOLoader().setDecoderPath(decoder.href).setWorkerLimit(2);
 try{
  return await new GLTFLoader().setDRACOLoader(draco).loadAsync(model.href);
 }finally{draco.dispose();}
}

function windShader(shader,wind){
 shader.uniforms.wind=wind;
 shader.vertexShader='uniform float wind;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    vec2 root=instanceMatrix[3].xz;
    float gust=sin(wind*1.72-dot(root,vec2(.55,.28))) + .34*sin(wind*3.48+root.y*.72);
    float stem=position.y*position.y;
    transformed.x += gust * stem * .41;
    transformed.z += gust * stem * .28;`);
}

export function addDryland(scene,gltf,wind,maxAnisotropy,sward){
 const ground=gltf.scene.getObjectByName('Pebble7_terrain_render');
 const lip=gltf.scene.getObjectByName('Bunker_cut_turf_root_visual_only');
 if(!ground||!lip)throw new Error('Blender terrain or lip missing in scene export');
 ground.traverse(o=>{
  if(!o.isMesh)return;
  o.receiveShadow=true;
  const {normalMap,map}=o.material;
  // Preserve the baked material, including Blender's active GroundTint.
  if(map){map.anisotropy=maxAnisotropy;}
  if(normalMap){normalMap.anisotropy=maxAnisotropy;}
  shadeSward(o.material,sward.maps,maxAnisotropy);
 });
 lip.castShadow=true;lip.receiveShadow=true;
 const pots=[];
 gltf.scene.traverse(o=>{if(/^Fescue_Prototype_\d+$/.test(o.name))pots.push(o);});
 pots.sort((a,b)=>a.name.localeCompare(b.name));pots.forEach(p=>p.removeFromParent());
 if(pots.length<8)throw new Error('Eight Blender fescue mesh variants required');
 scene.add(gltf.scene);

 const groups=pots.map(()=>[]);
 const px=-4,pz=98.3180353274767;
 for(let z=80;z<137;z+=.30)for(let x=-28;x<28;x+=.30){
  const u=x+random()*.30,v=z+random()*.30,lie=surface(u,v);
  if(lie!=='rough'&&lie!=='heavy')continue;
  const canopy=(Math.cos(u*.84+v*.54)+Math.sin(u*1.41-v*.39))*.19;
  const range=Math.hypot(u-px,v-pz),pace=range<11?.55:range<24?.34:.105;
  if(random()>Math.max(.06,pace*(1.15+canopy)))continue;
  if(Math.hypot(height(u+.35,v)-height(u-.35,v),height(u,v+.35)-height(u,v-.35))>.75)continue;
  groups[Math.floor(random()*pots.length)].push({x:u,z:v,
   scale:(.38+.52*random())*(range<18?1:.86),shade:.63+.30*random(),rot:random()*Math.PI*2});
 }
 const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide});
 depth.onBeforeCompile=shader=>windShader(shader,wind);
 const nearShadow=7.6,plant=new T.Object3D(),hue=new T.Color();
 let tuftCount=0,shadowTufts=0;
 for(const [i,tile] of groups.entries()){
  const source=pots[i],mat=source.material.clone();
  mat.side=T.DoubleSide;mat.onBeforeCompile=shader=>windShader(shader,wind);
  // Only close grass casts small detailed shadows; all clumps receive the
  // sun map. Placement is read from existing lie data, not saved gameplay.
  for(const near of [true,false]){
   const scored=tile.filter(p=>(Math.hypot(p.x-px,p.z-pz)<nearShadow)===near);
   if(scored.length===0)continue;
   const mesh=new T.InstancedMesh(source.geometry,mat,scored.length);
   for(const [j,p] of scored.entries()){
    plant.position.set(p.x,height(p.x,p.z)-.017,p.z);
    plant.rotation.y=p.rot;plant.scale.set(p.scale,p.scale,p.scale);plant.updateMatrix();
    mesh.setMatrixAt(j,plant.matrix);hue.setRGB(p.shade*1.12,p.shade*1.08,p.shade*.91);
    mesh.setColorAt(j,hue);
   }
   mesh.name='Fescue_Blender_Instances_'+i+(near?'_detailed':'_background');
   mesh.receiveShadow=true;mesh.castShadow=near;
   if(near){mesh.customDepthMaterial=depth;shadowTufts+=scored.length;}
   tuftCount+=scored.length;scene.add(mesh);
  }
 }
 const ray=new T.Raycaster();
 const terrainCheck=(x,z)=>{
  ray.set(new T.Vector3(x,30,z),new T.Vector3(0,-1,0));
  const result=ray.intersectObject(ground,true)[0];
  return result?{height:result.point.y,material:result.object.material.name}:null;
 };
 return {undergrowthCount:layUndergrowth(scene,sward),clippedTurf:layClippedTurf(scene,sward),tuftCount,shadowTufts,terrainNodes:ground.children.length||1,terrainCheck};
}
