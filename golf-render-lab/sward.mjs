import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {height,surface} from '../course.mjs';

const tones={
 Coastal_rough:{id:'rough',tile:.91,color:[.86,1.15,.75],contrast:.85,relief:1.04},
 Mowed_fairway:{id:'fairway',tile:.73,color:[.95,1.10,.88],contrast:.74,relief:1.13},
 Putting_green:{id:'green',tile:.36,color:[1.01,1.065,.97],contrast:.43,relief:.81},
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
  shader.uniforms.clippedTurf={value:tone.id==='rough'?0:tone.id==='green'?.67:1.0};
  shader.vertexShader='varying vec3 swardWorld;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   swardWorld=(modelMatrix*vec4(position,1.)).xyz;
  `);
  shader.fragmentShader=`
   varying vec3 swardWorld;
   uniform sampler2D swardMap;uniform float grassTile;
   uniform vec3 grassColor;uniform float grassContrast;uniform float grassRelief;uniform float clippedTurf;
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
   // The cut ends brighten and the tiny gaps between them stay dark.
   // Their shared mowing direction is visible even once individual ends
   // become too small to resolve. Leave the established rough untouched.
   vec2 cutUV=vec2(dot(swardWorld.xz,vec2(.81,-.58)),dot(swardWorld.xz,vec2(.58,.81)));
   vec4 mown=texture2D(swardMap,cutUV*vec2(1.44,.63)+vec2(.12,.59));
   float raking=clamp(dot(normalize(cameraPosition-swardWorld),vec3(.58,0.,.81)),-1.,1.);
   float fineRelief=(leaf-.50)*.31+(mown.b-.50)*.27;
   float cutNap=(mown.b-.36)*(.52+.28*raking);
   diffuseColor.rgb *= tint*(1.+bladeDensity+swardPatch*.085*grassContrast
      + clippedTurf*(fineRelief + cutNap*.62));
  `).replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   vec2 swardSlope=mix(vec2(-layerB.g,layerB.r)+vec2(.5,-.5),layerA.rg-.5,mixLayer);
   vec2 mowingSlope=vec2(.81,-.58)*(mown.r-.5)+vec2(.58,.81)*(mown.g-.5);
   vec2 grassSlope=swardSlope+(mowingSlope*clippedTurf*.93);
   vec3 worldBlade=vec3(grassSlope.x,0.,grassSlope.y)*grassRelief*(1.9*closeDetail+.37);
   vec3 bladeView=mat3(viewMatrix)*worldBlade;
   normal=normalize(normal+bladeView-normal*dot(bladeView,normal));
  `);
 };
}

export function layUndergrowth(scene,asset,anchor=null) {
 const [ox,oz]=anchor??[-3,99];
 const sources=asset.glb.scene.children.filter(node=>node.name.startsWith('Sward_Prototype'));
 if(sources.length!==3)throw new Error('Blender undergrowth prototypes missing');
 const rows=sources.map(()=>[]);
 let seed=127677;
 const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 let count=0;
 for(let z=oz-13;z<oz+20;z+=.156)for(let x=ox-15;x<ox+16;x+=.156){
  const px=x+rnd()*.15,pz=z+rnd()*.15;
  const r=Math.hypot((px-ox)*.95,(pz-oz)*.88),lie=surface(px,pz);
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

export function layClippedTurf(scene,asset,anchor=null) {
 const [ox,oz]=anchor??[-4,98.32];
 const prototypes=asset.glb.scene.children.filter(node=>node.name.startsWith('Sward_Prototype'));
 let seed=942649;
 const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const counts={};
 const plant=new T.Object3D(),hue=new T.Color();
 for(const zone of [
  {id:'fairway',step:.106,radius:14.,xScale:.65,yScale:.27,cutYaw:-.61,tone:[.125,.173,.045]},
  {id:'green',step:.095,radius:9.5,xScale:.43,yScale:.062,cutYaw:-.61,tone:[.089,.123,.035]},
 ]){
  const grid=prototypes.map(()=>[]);
  for(let z=anchor?oz-14:86;z<(anchor?oz+15:115);z+=zone.step)for(let x=anchor?ox-14:-16;x<(anchor?ox+14:10);x+=zone.step){
   const X=x+rnd()*zone.step,Z=z+rnd()*zone.step;
   const near=Math.min(Math.hypot(X-ox,Z-oz),Math.hypot(X-ox+.8,Z-oz+2.57));
   if(near>=zone.radius||surface(X,Z)!==zone.id)continue;
   if(rnd()>(1.-T.MathUtils.smoothstep(near,zone.radius*.62,zone.radius))*.80)continue;
   grid[Math.floor(rnd()*prototypes.length)].push({x:X,z:Z,shade:rnd(),twist:rnd()});
  }
  counts[zone.id]=0;
  const mat=new T.MeshStandardMaterial({color:new T.Color(...zone.tone),roughness:.92,side:T.DoubleSide});
  mat.emissive.setRGB(.032,.047,.011);mat.emissiveIntensity=.31;
  // A tiny mown tip behaves as part of the continuous canopy: the upright
  // geometric ribbon must not shade as an opaque dark wall at this scale.
  mat.customProgramCacheKey=()=>zone.id;
  mat.onBeforeCompile=shader=>{
   const canopy=zone.id==='green'?'0.92':'0.68';
   shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    normal=normalize(mix(normal,normalize(mat3(viewMatrix)*vec3(0.,1.,0.)),${canopy}));
   `);
  };
  for(const [i,points] of grid.entries()){
   if(!points.length)continue;
   const geometry=prototypes[i].geometry;
   const mesh=new T.InstancedMesh(geometry,mat,points.length);
   mesh.name='Clipped sward '+zone.id;
   mesh.receiveShadow=true;
   for(const [j,p] of points.entries()){
    plant.position.set(p.x,height(p.x,p.z)-(zone.id==='green'?.0006:.0026),p.z);
    plant.rotation.y=zone.cutYaw+(p.twist-.5)*.8;
    plant.scale.set(zone.xScale,zone.yScale*(.61+.56*p.shade),zone.xScale);
    plant.updateMatrix();mesh.setMatrixAt(j,plant.matrix);
    hue.setRGB(.67+p.shade*.32,.71+p.shade*.28,.69+p.shade*.31);mesh.setColorAt(j,hue);
   }
   scene.add(mesh);counts[zone.id]+=points.length;
  }
 }
 return counts;
}
