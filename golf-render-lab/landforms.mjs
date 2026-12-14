import * as T from 'three';
import {loadCompressedGlb} from './dryland.mjs';
import {landformLayout,makeLandformBed} from './landform-layout.mjs';

export {makeLandformBed};
const assets=new URL('./assets/blender-landform-prototypes.glb',import.meta.url);
let models;
const modelSource=()=>models??=(loadCompressedGlb(assets).catch(error=>{models=null;throw error;}));

function waterMaterial(wind,coast){
 const material=new T.MeshStandardMaterial({color:coast?0x2d6469:0x526d61,
  metalness:coast?.28:.17,roughness:.30,side:T.DoubleSide});
 material.onBeforeCompile=shader=>{
  shader.uniforms.waterClock=wind;
  shader.vertexShader='varying vec2 vLandformWater;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\nvLandformWater=(modelMatrix*vec4(position,1.)).xz;');
  shader.fragmentShader='varying vec2 vLandformWater; uniform float waterClock;\n'+shader.fragmentShader
   .replace('#include <color_fragment>',`#include <color_fragment>
    float rippleA=sin(dot(vLandformWater,vec2(1.48,2.1))-waterClock*1.72);
    float rippleB=sin(dot(vLandformWater,vec2(-2.51,.92))+waterClock*.92);
    diffuseColor.rgb *= .93+.068*rippleA+.044*rippleB;
   `)
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    vec3 wiggle = vec3(.040*rippleA,0.,.045*rippleB);
    normal=normalize(normal+mat3(viewMatrix)*wiggle);
   `);
 };
 return material;
}

function waterMesh(group,positions,wind,name,coast=false){
 if(!positions.length)return;
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geometry.computeVertexNormals();
 const mesh=new T.Mesh(geometry,waterMaterial(wind,coast));
 mesh.name=name;mesh.receiveShadow=true;group.add(mesh);
}

const triangle=(out,a,b,c)=>{
 // Upward face winding (T.DoubleSide is only for oblique bank cuts).
 const y=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]);
 if(y>=0)out.push(...a,...b,...c);else out.push(...a,...c,...b);
};
const quad=(out,a,b,c,d)=>{triangle(out,a,b,c);triangle(out,a,c,d);};
function pondSurfaces(group,layout,ground,wind,hole){
 const vertices=[];
 for(const p of layout.ponds){
  const to2=ring=>ring.map(([x,z])=>new T.Vector2(x,z));
  const outer=to2(p.outline),holes=(p.holes??[]).map(to2);
  const triangles=T.ShapeUtils.triangulateShape(outer,holes),all=outer.concat(...holes);
  for(const ids of triangles)triangle(vertices,...ids.map(i=>[all[i].x,p.level,all[i].y]));
 }
 for(const chain of layout.stream?.chains??[])for(const {a,b,y0,y1,side} of chain.segments){
  const w=layout.stream.halfWidth;
  const point=([x,z],y,s)=>[x+side[0]*w*s,y,z+side[1]*w*s];
  quad(vertices,point(a,y0,1),point(a,y0,-1),point(b,y1,-1),point(b,y1,1));
 }
 if(typeof layout.legacyCenter==='function'&&layout.legacyHalf>0&&hole.bounds){
  const [x0,x1]=hole.bounds,half=layout.legacyHalf*.91;
  for(let x=x0;x<x1-1;x+=1){
   const z=layout.legacyCenter(x),n=layout.legacyCenter(x+1);
   if(!Number.isFinite(z)||!Number.isFinite(n)||layout.bed.surface(x+.5,(z+n)*.5)!=='water')continue;
   const y=ground(x,z)+.09,j=ground(x+1,n)+.09;
   if(Number.isFinite(y)&&Number.isFinite(j))quad(vertices,[x,y,z-half],[x,y,z+half],[x+1,j,n+half],[x+1,j,n-half]);
  }
 }
 waterMesh(group,vertices,wind,'Mapped inland water');
}

function coastSurface(group,layout,hole,wind,waterRadius,waterAnchor){
 if(!layout.coast)return;
 const [ax,az]=waterAnchor??layout.anchor,r=Math.max(layout.radius+20,Math.min(630,waterRadius??0));
 const step=Math.max(2.6,r/48), out=[], y=hole.seaLevel+.065;
 const wet=(x,z)=>{
  const v=hole.coastDistance(x,z);
  if(!Number.isFinite(v)||v>=0)return false;
  const lie=layout.bed.surface(x,z);
  if(lie==='water')return true;
  // The mapped coast is still available past the measured DEM's wet cells.
  // Extend only from the seaward side into unmapped/out terrain; never
  // flood a protected surface or a measured elevation remaining above sea.
  const real=hole.surveyHeight?.(x,z);
  return lie==='out'&&v< -5&&hole.mappedAt?.(x,z)==null&&(!Number.isFinite(real)||real<=hole.seaLevel+.18);
 };
 const sample=(x,z)=>({x,z,wet:wet(x,z)});
 const edge=(a,b)=>{
  let min=a,max=b;
  for(let i=0;i<5;i++){
   const m=sample((min.x+max.x)*.5,(min.z+max.z)*.5);
   if(m.wet===min.wet)min=m;else max=m;
  }
  return [(min.x+max.x)*.5,y,(min.z+max.z)*.5];
 };
 const clip=pts=>{
  const clipped=[];
  for(let i=0;i<pts.length;i++){
   const a=pts[i],b=pts[(i+1)%pts.length];
   if(a.wet)clipped.push([a.x,y,a.z]);
   if(a.wet!==b.wet)clipped.push(edge(a,b));
  }
  for(let i=1;i<clipped.length-1;i++)triangle(out,clipped[0],clipped[i],clipped[i+1]);
 };
 // One fixed grid about the staging area. Clip by positive wet evidence; no
 // continuation beyond the mapped edge and no water on dry inland routes.
 const rows=Math.ceil((r*2)/step),samples=[];
 for(let j=0;j<=rows;j++)for(let i=0;i<=rows;i++)samples.push(sample(ax-r+i*step,az-r+j*step));
 for(let j=0;j<rows;j++)for(let i=0;i<rows;i++){
  const n=j*(rows+1)+i,a=samples[n],b=samples[n+1],c=samples[n+rows+2],d=samples[n+rows+1];
  if(a.wet&&b.wet&&c.wet&&d.wet)quad(out,...[a,b,c,d].map(p=>[p.x,y,p.z]));
  else{clip([a,b,c]);clip([a,c,d]);}
 }
 waterMesh(group,out,wind,'Verified coastal water',true);
}

function scatter(group,list,prototype,label,wind){
 if(!list.length)return;
 const mat=prototype.material.clone();
 if(wind){
  mat.side=T.DoubleSide;
  mat.onBeforeCompile=shader=>{
   shader.uniforms.landWind=wind;
   shader.vertexShader='uniform float landWind;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    `#include <begin_vertex>
     vec2 landRoot=instanceMatrix[3].xz;
     float landGust=sin(landWind*1.72-dot(landRoot,vec2(.55,.28)));
     transformed.xz += vec2(.40,.27)*(landGust*position.y*position.y);
    `);
  };
 }
 const mesh=new T.InstancedMesh(prototype.geometry,mat,list.length), dummy=new T.Object3D(),color=new T.Color();
 for(const [i,p] of list.entries()){
  dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(0,p.rot,0);
  dummy.scale.set(p.scale*(p.cliff?1.55:1),p.scale*(p.cliff?1.28:1),p.scale*(p.cliff?.48:1));
  dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,color.setScalar(p.color));
 }
 mesh.name=label;mesh.receiveShadow=true;mesh.computeBoundingSphere();group.add(mesh);
}

export async function installLandforms(scene,hole,ground,options={}){
 const layout=landformLayout(hole,ground,options),wind=options.wind??{value:0},group=new T.Group();
 group.name='Mapped landforms · visual only';
 pondSurfaces(group,layout,ground,wind,hole);
 coastSurface(group,layout,hole,wind,options.waterRadius,options.waterAnchor);
 if(layout.fescue.length||layout.rocks.length){
  const source=(await modelSource()).scene;
  for(let i=0;i<8;i++)scatter(group,layout.fescue.filter(p=>p.index===i),source.getObjectByName('Fescue_Prototype_'+i),'Regional fescue '+i,wind);
  for(let i=0;i<3;i++)scatter(group,layout.rocks.filter(p=>p.index===i),source.getObjectByName('Shore_Stone_'+i),'Verified shore strata '+i);
 }
 scene.add(group);
 return {group,bed:layout.bed,counts:{fescue:layout.fescue.length,rocks:layout.rocks.length,cliffs:layout.rocks.filter(r=>r.cliff).length,
  waterTriangles:group.children.filter(o=>!o.isInstancedMesh).reduce((n,o)=>n+o.geometry.attributes.position.count/3,0)}};
}
