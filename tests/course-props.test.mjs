import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {registerHooks} from 'node:module';
import {COURSE_CATALOG,selectHole,getCourse,loadCourse,height,surface} from '../course.mjs';
import {coursePropLayout,COURSE_PROP_FOOTPRINTS} from '../course-prop-layout.mjs';
import {nativeSceneryFor} from '../native-scenery.mjs';
import * as T from '../golf-render-lab/vendor/three/build/three.module.js';

// Exercise the same GLB loader and render bridge as the browser. The authored
// fixtures do not use image or Draco worker APIs.
const vendor=new URL('../golf-render-lab/vendor/three/',import.meta.url);
const hook=registerHooks({resolve(source,context,next){
 if(source==='three')return next(new URL('build/three.module.js',vendor).href,context);
 return next(source,context);
}});
const {GLTFLoader}=await import('../golf-render-lab/vendor/three/addons/loaders/GLTFLoader.js');
hook.deregister();
const assets=new URL('../golf-render-lab/assets/',import.meta.url);
async function glb(name){
 const bytes=await readFile(new URL(name,assets));
 return await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,assets.href);
}
const props=await glb('course-props.glb');
const raw=await readFile(new URL('clubhouse-yard.glb',assets));
const yardModel=JSON.parse(raw.subarray(20,20+raw.readUInt32LE(12)).toString());
const yard={scene:new T.Scene()};
for(const name of ['Golf_Cart','Yard_Bench']){
 assert.ok(yardModel.nodes.some(o=>o.name===name));
 // A stand-in tests composition in Node; the deployed originals require a
 // browser Draco worker and are covered by the browser integration check.
 const [x,z]=COURSE_PROP_FOOTPRINTS[name];
 const m=new T.Mesh(new T.BoxGeometry(x*2,.8,z*2,2,2,2),new T.MeshStandardMaterial());
 m.name=name;yard.scene.add(m);
 m.geometry.translate(0,.4,0);
}

test('all authored prototypes load as real meshes and have physically bounded meter scale',()=>{
 let vertices=0;
 for(const [name,[width,length]] of Object.entries(COURSE_PROP_FOOTPRINTS)){
  const obj=props.scene.getObjectByName(name)??yard.scene.getObjectByName(name);
  assert.ok(obj,name);
  obj.traverse(o=>{if(o.isMesh)vertices+=o.geometry.attributes.position.count;});
  obj.updateWorldMatrix(true,true);
  const a=new T.Box3().setFromObject(obj);
  assert.ok(a.min.y>=-.036&&a.max.y<1.88,name);
  assert.ok(a.min.x>=-width-.008&&a.max.x<=width+.008,name+' width');
  assert.ok(a.min.z>=-length-.008&&a.max.z<=length+.008,name+' length');
 }
 assert.ok(vertices>5_000);
 for(let digit=0;digit<10;digit++){
  const obj=props.scene.getObjectByName('Hole_Digit_'+digit);
  assert.ok(obj?.isMesh&&obj.geometry.attributes.position.count>=24);
  const box=new T.Box3().setFromObject(obj);
  assert.ok(box.min.y>.75&&box.max.y<.96&&box.min.z>.065&&box.max.z<.08);
 }
 assert.ok(vertices<36_000);
});

test('native geometry emitted deterministically around all playable holes without entering play, water or mapped structures',async t=>{
 let n=0,all=0,maxTri=0,empty=0;const globalKinds=new Set(),styles=new Set(),missing=[];
 for(const {id} of COURSE_CATALOG){
  const c=getCourse(id)??await loadCourse(id,{fetchFile:async u=>new Response(await readFile(u))});
  let covered=0;
  for(let i=1;i<=c.holes.length;i++){
   const h={...c.holes[i-1],...selectHole(i,id),courseId:id};
   const layout=coursePropLayout(h,height,surface),expected=coursePropLayout(h,height,surface);
   assert.deepEqual(layout,expected);
   for(const p of layout){
    const [w,l]=COURSE_PROP_FOOTPRINTS[p.kind],cos=Math.cos(p.yaw),sin=Math.sin(p.yaw);
    for(const a of [-1,0,1])for(const b of [-1,0,1]){
     const x=p.x+a*w*cos+b*l*sin,z=p.z-a*w*sin+b*l*cos;
     assert.ok(['rough','gravel','out'].includes(surface(x,z)),id+' '+i);
     assert.ok((h.coastDistance?.(x,z)??4)>=2.9,id+' '+i);
    }
    assert.ok([p.x,p.y,p.z,p.yaw,...p.normal].every(Number.isFinite));
    globalKinds.add(p.kind);styles.add(p.style);
   }
   const actual=nativeSceneryFor({props,yard},new Map(),h,height,surface);
   assert.equal(actual.stats.props.length,layout.length,id+' '+i+' emitted count');
   assert.equal(actual.stats.props.reduce((s,p)=>s+p.triangles,0),actual.stats.triangles);
   assert.ok(actual.stats.triangles<=11_500,id+' '+i+' prop budget');
   assert.ok(actual.stats.props.every(p=>p.triangles>10));
   if(layout.length){covered++;all+=layout.length;}
   else {empty++;missing.push(id+':'+i);}
   maxTri=Math.max(maxTri,actual.stats.triangles);
   n++;
  }
  assert.equal(covered,c.holes.length,id+' intentional sparse throws');
 }
 assert.equal(n,COURSE_CATALOG.reduce((sum,c)=>sum+c.holeCount,0));
 assert.deepEqual(globalKinds,new Set(Object.keys(COURSE_PROP_FOOTPRINTS)));
 assert.equal(styles.size,3);
 t.diagnostic(JSON.stringify({n,all,maxTri,empty,missing}));
 selectHole(1);
});

test('leave a genuinely unsuitable site empty and do not claim a missing asset emitted geometry',()=>{
 const h={courseId:'test',number:1,tee:[0,0],pin:[0,88],bounds:[-60,60,-45,130]};
 assert.deepEqual(coursePropLayout(h,()=>0,()=> 'fairway'),[]);
 assert.deepEqual(coursePropLayout(h,()=>0,()=> 'water'),[]);
 const missing={props:{scene:new T.Scene()}};
 const invalid=nativeSceneryFor(missing,new Map(),h,()=>0,()=> 'rough');
 assert.equal(invalid.stats.triangles,0);assert.deepEqual(invalid.stats.props,[]);
 const fallback=nativeSceneryFor({yard},new Map(),h,()=>0,()=> 'rough');
 assert.ok(fallback.stats.props.length&&fallback.stats.props.every(p=>p.kind==='Yard_Bench'));
});
