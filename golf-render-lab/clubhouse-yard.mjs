import * as T from 'three';
import {loadCompressedGlb} from './dryland.mjs';
import {yardCanDecorate,yardLayout} from './clubhouse-yard-layout.mjs';

const up=new T.Vector3(0,1,0);
const url=new URL('./assets/clubhouse-yard.glb',import.meta.url);
let loading;
const loadYard=()=>loading??=(loadCompressedGlb(url).catch(err=>{loading=null;throw err;}));

function serviceGround(group,yards,ground,free,courseId){
 const pts=[],index=[],colors=[],opacity=[];
 const desert=courseId==='emirates-majlis'||courseId==='abu-dhabi-national';
 const brown=new T.Color(desert?0xc2aa84:0xa99e8d),edge=new T.Color(desert?0xb5a481:0x938a7b),light=new T.Color();
 for(const yard of yards){
  const [x0,z0]=yard.wall,[tx,tz]=yard.side,[nx,nz]=yard.out;
  const cars=yard.items.filter(x=>['Golf_Cart','Estate_Car'].includes(x.kind));
  if(!cars.length)continue;
  const across=p=>(p.x-x0)*tx+(p.z-z0)*tz;
  const setback=p=>(p.x-x0)*nx+(p.z-z0)*nz;
  const left=Math.min(-1.25,...cars.map(p=>across(p)-p.rad-.6)),right=Math.max(1.25,...cars.map(p=>across(p)+p.rad+.6));
  const reach=Math.max(...cars.map(p=>setback(p)+2.35)),start=pts.length/3,valid=[];
  const cols=Math.ceil((right-left)/.34),rows=Math.ceil(reach/.34);
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
   const u=left+(right-left)*i/cols,v=.53+(reach-.53)*j/rows;
   const x=x0+tx*u+nx*v,z=z0+tz*u+nz*v;
   valid.push(free(x,z));
   const wobble=.19*Math.sin(u*1.63+v*1.27)+.14*Math.sin(u*4.74-v*3.92);
   const fromEdge=Math.min(u-left,right-u,reach-v);
   const shade=.045*Math.sin(x*266.74+z*154.16)*Math.cos(x*185.78-z*261.31);
   const fade=T.MathUtils.smoothstep(fromEdge+wobble,.03,.87);
   opacity.push(fade);
   light.copy(brown).lerp(edge,(1-fade)*.80).multiplyScalar(.96+shade);
   // Follow grade exactly; the feathered border is purely render-side.
   pts.push(x,ground(x,z)+.019,z);colors.push(light.r,light.g,light.b);
  }
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
   const a=j*(cols+1)+i,b=a+1,c=a+cols+1,d=c+1;
   if([a,b,c].every(i=>valid[i]))index.push(start+a,start+c,start+b);
   if([b,c,d].every(i=>valid[i]))index.push(start+b,start+c,start+d);
  }
 }
 if(!index.length)return;
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 geo.setAttribute('yardOpacity',new T.Float32BufferAttribute(opacity,1));geo.setIndex(index);geo.computeVertexNormals();
 const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.93,transparent:true,depthWrite:false,
  polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 material.onBeforeCompile=shader=>{
  shader.vertexShader='attribute float yardOpacity; varying float yardEdge; varying vec2 yardXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\nyardEdge=yardOpacity; yardXZ=position.xz;');
  shader.fragmentShader='varying float yardEdge; varying vec2 yardXZ;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 grains=floor(yardXZ*67.);
   float grit=fract(sin(dot(mod(grains,499.),vec2(12.9898,78.233)))*43758.5453);
   float small=fract(sin(dot(mod(floor(yardXZ*17.),503.),vec2(67.72,15.175)))*25420.56);
   float quiet=1.-smoothstep(8.,27.,length(yardXZ-cameraPosition.xz));
   diffuseColor.rgb*=.91+quiet*(.13*grit+.13*small);
   diffuseColor.a*=yardEdge;
   `);
 };
 const surface=new T.Mesh(geo,material);
 surface.name='Feathered gravel apron and clubhouse access';surface.receiveShadow=true;group.add(surface);
}

export async function installClubhouseYard(scene,hole,buildings,ground,lie){
 const yards=yardLayout(hole,buildings,ground,lie);
 if(!yards.length)return {yards,items:0,triangles:0,showcases:[]};
 const {scene:kit}=await loadYard();
 const group=new T.Group();group.name='Clubhouse life · visual only';
 const batch=new Map(),normal=new T.Vector3(),pose=new T.Object3D(),turn=new T.Quaternion(),yaw=new T.Quaternion();
 for(const yard of yards)for(const item of yard.items){
  const list=batch.get(item.kind)??[];list.push(item);batch.set(item.kind,list);
 }
 let triangles=0;
 for(const [kind,items] of batch){
  const obj=kit.getObjectByName(kind);
  if(!obj)throw new Error('Missing Blender clubhouse prop '+kind);
  kit.updateMatrixWorld(true);
  const inverse=obj.matrixWorld.clone().invert();
  obj.traverse(model=>{
   if(!model.isMesh)return;
   const mesh=new T.InstancedMesh(model.geometry,model.material,items.length);
   const part=inverse.clone().multiply(model.matrixWorld);
   for(const [i,p] of items.entries()){
    turn.setFromUnitVectors(up,normal.fromArray(p.normal).normalize());
    yaw.setFromAxisAngle(up,p.yaw);
    pose.position.set(p.x,p.y+.014,p.z);pose.quaternion.copy(turn).multiply(yaw);
    pose.updateMatrix();
    mesh.setMatrixAt(i,pose.matrix.clone().multiply(part));
   }
   mesh.name=kind;mesh.computeBoundingSphere();mesh.receiveShadow=true;mesh.castShadow=true;
   group.add(mesh);
   triangles+=(model.geometry.index?.count??model.geometry.attributes.position.count)/3*items.length;
  });
 }
 serviceGround(group,yards,ground,(x,z)=>yardCanDecorate(hole,buildings.plan,lie,x,z),hole.courseId);
 scene.add(group);
 const showcases=yards.map(yard=>{
  const [nx,nz]=yard.out,[tx,tz]=yard.side;
  const key=yard.items.find(i=>i.kind==='Golf_Cart')??yard.items[0];
  const subject=yard.items.filter(i=>['Golf_Cart','Estate_Car'].includes(i.kind));
  const centre=subject.length>1?[(subject[0].x+subject[1].x)*.5,(subject[0].z+subject[1].z)*.5]:[key.x,key.z];
  const [x,z]=centre,y=ground(x,z);
  const xcam=x+nx*14.15+tx*3.05,zcam=z+nz*14.15+tz*3.05;
  const details=[key.x+nx*4.35+tx*4.25,key.z+nz*4.35+tz*4.25];
  return {site:yard.site,where:[x,z],kinds:yard.items.map(i=>i.kind),
   from:[xcam,Math.max(ground(xcam,zcam)+1.85,y+4.05),zcam],target:[x-nx*1.35,y+1.05,z-nz*1.35],
   detailFrom:[details[0],Math.max(key.y+2.10,ground(...details)+1.65),details[1]],detailTarget:[key.x,key.y+.86,key.z]};
 });
 return {yards,items:yards.reduce((n,y)=>n+y.items.length,0),triangles,showcases};
}
