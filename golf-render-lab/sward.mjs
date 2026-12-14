import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {height,surface} from '../course.mjs';

const tones={
 Coastal_rough:{id:'rough',tile:.91,color:[.86,1.15,.75],contrast:.85,relief:1.04},
 Mowed_fairway:{id:'fairway',tile:.46,color:[.97,1.055,.95],contrast:.39,relief:.60},
 Putting_green:{id:'green',tile:.26,color:[1.0,1.035,.96],contrast:.19,relief:.36},
};

export async function loadSward(){
 const loader=new T.TextureLoader();
 const [glb,...textures]=await Promise.all([
  new GLTFLoader().loadAsync(new URL('./assets/sward-undergrowth.glb',import.meta.url).href),
  ...Object.values(tones).map(({id})=>loader.loadAsync(new URL(`./assets/sward-${id}.png`,import.meta.url).href))
 ]);
 return {glb,maps:Object.fromEntries(Object.values(tones).map(({id},i)=>[id,textures[i]]))};
}

export function shadeSward(material,maps,anisotropy){
 const tone=tones[material.name];
 if(!tone)return;
 const texture=maps[tone.id];
 texture.wrapS=texture.wrapT=T.RepeatWrapping;
 texture.anisotropy=anisotropy;
 texture.needsUpdate=true;
 material.customProgramCacheKey=()=>tone.id;
 material.onBeforeCompile=shader=>{
  shader.uniforms.swardMap={value:texture};
  shader.uniforms.grassTile={value:tone.tile};
  shader.uniforms.grassColor={value:new T.Vector3(...tone.color)};
  shader.uniforms.grassContrast={value:tone.contrast};
  shader.uniforms.grassRelief={value:tone.relief};
  shader.vertexShader='varying vec3 swardWorld;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   swardWorld=(modelMatrix*vec4(position,1.)).xyz;
  `);
  shader.fragmentShader=`
   varying vec3 swardWorld;
   uniform sampler2D swardMap;uniform float grassTile;
   uniform vec3 grassColor;uniform float grassContrast;uniform float grassRelief;
  `+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 q=swardWorld.xz/grassTile;
   float range=length(cameraPosition-swardWorld);
   float closeDetail=1.-smoothstep(3.,21.,range);
   vec4 layerA=texture2D(swardMap,q);
   vec4 layerB=texture2D(swardMap,vec2(q.y,-q.x)*.69+vec2(.31,.43));
   float swardPatch=sin(q.x*.38+q.y*.48)*sin(q.y*.21-q.x*.28);
   float mixLayer=.73+.15*swardPatch;
   float leaf=mix(layerB.b,layerA.b,mixLayer);
   float dryness=mix(layerB.a,layerA.a,mixLayer);
   float bladeDensity=(leaf-.53)*grassContrast*(.42+.58*closeDetail);
   float straw=clamp((dryness-.40)*grassContrast,0.,.26);
   vec3 tint=mix(grassColor,vec3(1.34,.99,.56),straw);
   diffuseColor.rgb *= tint*(1.+bladeDensity+swardPatch*.085*grassContrast);
  `).replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   vec2 swardSlope=mix(vec2(-layerB.g,layerB.r)+vec2(.5,-.5),layerA.rg-.5,mixLayer);
   vec3 worldBlade=vec3(swardSlope.x,0.,swardSlope.y)*grassRelief*(1.9*closeDetail+.37);
   vec3 bladeView=mat3(viewMatrix)*worldBlade;
   normal=normalize(normal+bladeView-normal*dot(bladeView,normal));
  `);
 };
}

export function layUndergrowth(scene,asset) {
 const sources=asset.glb.scene.children.filter(node=>node.name.startsWith('Sward_Prototype'));
 if(sources.length!==3)throw new Error('Blender undergrowth prototypes missing');
 const rows=sources.map(()=>[]);
 let seed=127677;
 const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 let count=0;
 for(let z=86;z<119;z+=.156)for(let x=-18;x<13;x+=.156){
  const px=x+rnd()*.15,pz=z+rnd()*.15;
  const r=Math.hypot((px+3)*.95,(pz-99)*.88),lie=surface(px,pz);
  if(r>14.4||!['rough','heavy'].includes(lie))continue;
  const swardPatch=.72+.18*Math.sin(px*1.41+pz*1.23)*Math.sin(px*1.69-pz*.56);
  if(rnd()>swardPatch*(1-T.MathUtils.smoothstep(r,10,14.4))+.09)continue;
  const h=height(px,pz);
  if(Math.abs(height(px+.11,pz)-height(px-.11,pz))+Math.abs(height(px,pz+.11)-height(px,pz-.11))>.24)continue;
  rows[Math.floor(rnd()*sources.length)].push({x:px,y:h-.008,z:pz,rot:rnd()*6.283,s:.5+.66*rnd(),shade:rnd()});
 }
 const dummy=new T.Object3D();
 const color=new T.Color();
 for(const [i,points] of rows.entries()){
  const source=sources[i];
  const mesh=new T.InstancedMesh(source.geometry,source.material,points.length);
  mesh.name='Blender short rough '+i;
  mesh.material.side=T.DoubleSide;
  // The finest blades transmit a little daylight; they mustn't read as
  // black needles when their undersides face the coastal key light.
  mesh.material.emissive.setRGB(.048,.067,.017);
  mesh.material.emissiveIntensity=.47;
  mesh.receiveShadow=true;
  for(const [j,p] of points.entries()){
   dummy.position.set(p.x,p.y,p.z);dummy.rotation.y=p.rot;dummy.scale.set(1,p.s,1);dummy.updateMatrix();
   mesh.setMatrixAt(j,dummy.matrix);
   color.setRGB(.63+p.shade*.48,.74+p.shade*.21,.65+p.shade*.30);
   mesh.setColorAt(j,color);
  }
  count+=points.length;
  scene.add(mesh);
 }
 return count;
}
