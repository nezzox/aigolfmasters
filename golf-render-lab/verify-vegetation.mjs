import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

const glb=await readFile(new URL('./assets/course-vegetation.glb',import.meta.url));
assert.equal(glb.subarray(0,4).toString(),'glTF');
assert.ok(glb.length<1500000);
const doc=JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)));
assert.equal(doc.nodes.length,20);
assert.equal(doc.meshes.length,20);
for(const {mesh,name} of doc.nodes){
 assert.match(name,/^Plant_(Coastal|Pine|Broadleaf|Palm|Shrub|Heath)_[01]_(Near|Far)$/);
 const [p]=doc.meshes[mesh].primitives;
 assert.ok(p.extensions.KHR_draco_mesh_compression);
 assert.ok(p.attributes.COLOR_0>=0);
 const tris=doc.accessors[p.indices].count/3;
 assert.ok(tris>500&&tris<(name.endsWith('Far')?1200:11000),name);
 const {min,max}=doc.accessors[p.attributes.POSITION];
 assert.ok(min[1]<=.004&&max[1]>.62&&max[1]<1.25,name);
}

const module=process.env.PLAYWRIGHT_MODULE;
const {chromium}=await import(module?pathToFileURL(module).href:'playwright');
const origin=process.env.LAB_ORIGIN??'http://127.0.0.1:8765';
const fixture=new URL('/golf-render-lab/verify-vegetation.html',origin).href;
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
const page=await browser.newPage({viewport:{width:1280,height:720}});
try{
 const errors=[];
 page.on('pageerror',e=>{errors.push(String(e));console.error(e);});
 await page.route(u=>u.pathname.endsWith('verify-vegetation.html'),r=>r.fulfill({contentType:'text/html',body:`<!doctype html>
 <style>*{box-sizing:border-box}body{margin:0}</style>
 <script type="importmap">{"imports":{"three":"./vendor/three/build/three.module.js","three/addons/":"./vendor/three/addons/"}}</script>
 <script type="module">
 import * as T from 'three';
 import {loadVegetation,installVegetation} from './vegetation.mjs';
 import {loadCourse,selectHole,currentHole,tee,pin,bounds,height,COURSE_CATALOG} from '../course.mjs';
 import {oldCourseTrees} from '../old-course-trees.mjs';
 import {pacificTrees} from '../pebble-world.mjs';
 import {surveyTrees} from '../course-landscape.mjs';

 const loaded=await loadVegetation(),scene=new T.Scene(),reports=[];
 for(const {id,status} of COURSE_CATALOG){
  if(status!=='published')continue;
  await loadCourse(id);
  selectHole(id==='pebble-beach'?7:1,id);
  const h={...currentHole,tee,pin,bounds};
  const source=id==='st-andrews-old'?oldCourseTrees(h):id==='pebble-beach'?pacificTrees(h):surveyTrees(h);
  const plants=installVegetation(scene,loaded,h,height);
  if(JSON.stringify(plants.installedTrees)!==JSON.stringify(source.map(({id,x,z})=>({id,x,z}))))
   throw Error('Tree anchors changed on '+id);
  if(plants.layer.children.length>24||plants.shrubCount>72||plants.triangles>450000)
   throw Error('Per-hole vegetation over budget on '+id);
  reports.push({id,trees:plants.treeCount,shrubs:plants.shrubCount,triangles:plants.triangles,batches:plants.layer.children.length});
  plants.dispose();
  if(scene.children.length)throw Error('Layer disposal left objects on '+id);
 }
 window.reports=reports;
 if(location.search.includes('show')){
  const renderer=new T.WebGLRenderer({antialias:true});
  renderer.setSize(1280,720);
  renderer.toneMapping=T.ACESFilmicToneMapping;
  document.body.append(renderer.domElement);
  scene.background=new T.Color('#c6d6df');
  scene.add(new T.HemisphereLight('#e7effe','#6d6649',2.4));
  const sun=new T.DirectionalLight('#fff0cb',3.3);
  sun.position.set(-5,9,7);scene.add(sun);
  const cam=new T.PerspectiveCamera(42,1280/720,.1,150);
  cam.position.set(1,6.15,21);cam.lookAt(0,4,0);
  const base=new T.Mesh(new T.PlaneGeometry(125,75),new T.MeshStandardMaterial({color:'#3e4d35'}));
  base.rotation.x=-Math.PI/2;scene.add(base);
  ['Coastal','Pine','Broadleaf','Palm','Shrub','Heath'].forEach((family,i)=>{
   const m=loaded.get('Plant_'+family+'_0_Near').clone();
   m.position.set(i<4?-9.2+i*6.2:-1.5+(i-4)*3.1,0,i<4?0:4);
   m.scale.setScalar(i<4?8:1.75);scene.add(m);
  });
  renderer.render(scene,cam);
 }
 window.done=true;
 </script>`}));
 await page.goto(fixture+(process.env.VEGETATION_SCREENSHOT?'?show':''));
 await page.waitForFunction(()=>window.done);
 const reports=await page.evaluate(()=>window.reports);
 assert.equal(reports.length,20);
 assert.ok(reports.filter(p=>p.trees+p.shrubs>0).length>=17);
 assert.deepEqual(errors,[]);
 console.log(reports);
 if(process.env.VEGETATION_SCREENSHOT)
  await page.screenshot({path:process.env.VEGETATION_SCREENSHOT});
}finally{await browser.close();}
