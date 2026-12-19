import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE).href:'playwright');
const origin=process.env.SKYFOUNDRY_QA_URL??'http://127.0.0.1:8832/';
const output=process.env.SKYFOUNDRY_QA_SCREENSHOTS??'/tmp/agm-skyfoundry-bunkers';
await mkdir(output,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--enable-gpu','--use-gl=angle','--use-angle=gl','--ozone-platform=headless']});
try{
 for(const holeNumber of [1,9,18]){
  const page=await browser.newPage({viewport:{width:1280,height:800}});
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  const url=new URL('skyfoundry-sand-check',origin).href;
  await page.route(url,r=>r.fulfill({contentType:'text/html',body:`<!doctype html>
   <meta charset="utf-8"><style>body{margin:0}canvas{width:100vw;height:100vh;display:block}</style>
   <script type="importmap">{"imports":{"three":"./golf-render-lab/vendor/three/build/three.module.js","three/addons/":"./golf-render-lab/vendor/three/addons/"}}</script>
   <canvas></canvas>`}));
  await page.goto(url);
  const review=await page.evaluate(async n=>{
   const {view3d}=await import('./view3d.mjs');
   const {loadCourse,selectHole}=await import('./course.mjs');
   const c=await loadCourse('skyfoundry-championship');
   const h=c.holes[n-1];
   selectHole(n,c.id);
   const cv=document.querySelector('canvas'),render=view3d(cv,{celPreview:true,linksPreview:true});
   const gl=cv.getContext('webgl2');
   const centre=({outline})=>outline.reduce(([a,b],[x,z])=>[a+x/outline.length,b+z/outline.length],[0,0]);
   const bunkers=h.scenery().polygons.filter(p=>p.kind==='sand').map(centre).sort((a,b)=>a[1]-b[1]);
   const [x,z]=bunkers[0],y=h.height(x,z);
   const eye=[x+5,h.height(x+5,z-17)+8,z-17],look=[x,y+.45,z];
   // Let locally served art decode before the measurement, then read the
   // definitive WebGL frame synchronously, not the compositor surface.
   await new Promise(resolve=>setTimeout(resolve,300));
   const shot=()=>render({eye,look,clock:1100,fly:true,windX:0,windZ:0});
   const read=(x,z)=>{
    const y=h.height(x,z),pos=render.projectShotPoint(x,y,z);
    if(!pos||h.surface(x,z)!=='sand')throw new Error('Sample outside visible bunker');
    const rgba=new Uint8Array(4),px=Math.floor((pos[0]+1)*cv.width*.5),py=Math.floor((pos[1]+1)*cv.height*.5);
    gl.readPixels(px,py,1,1,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
    return [...rgba.slice(0,3)];
   };
   shot();
   const sand=[0,-.8,.8].flatMap(a=>[0,-.8,.8].map(b=>read(x+a,z+b)));
   window.keepSandTestFrame=()=>{shot();requestAnimationFrame(window.keepSandTestFrame);};
   requestAnimationFrame(window.keepSandTestFrame);
   return {sand,error:gl.getError()};
  },holeNumber);
  await page.screenshot({path:output+'/hole-'+holeNumber+'.png'});
  assert.deepEqual(errors,[]);
  assert.equal(review.error,0);
  const warm=review.sand.filter(([r,g,b])=>r>g+8&&g>b+8).length;
  console.log('Hole',holeNumber,'warm sand',warm+'/9',JSON.stringify(review.sand));
  if(!process.env.SKYFOUNDRY_QA_BASELINE)assert.ok(warm>=7,'Bunker interior must retain sandy pigment, not cool concrete grid');
  await page.close();
 }
}finally{await browser.close();}
