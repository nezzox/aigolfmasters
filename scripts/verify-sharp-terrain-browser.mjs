import assert from 'node:assert/strict';
import {writeFile,mkdir} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE).href:'playwright');
const origin=process.env.TERRAIN_EDGE_URL??'http://127.0.0.1:8835/';
const output=process.env.TERRAIN_EDGE_SHOTS??'/tmp/agm-sharp-terrain';
await mkdir(output,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--enable-gpu','--use-gl=angle','--use-angle=gl','--ozone-platform=headless']});
try{
 for(const [id,n] of [['skyfoundry-championship',1],['augusta-national',13]]){
  const page=await browser.newPage({viewport:{width:1440,height:840}});
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  const url=new URL('turf-edge-check',origin).href;
  await page.route(url,r=>r.fulfill({contentType:'text/html',body:`<!doctype html>
   <meta charset="utf-8"><style>body{margin:0}canvas{width:100vw;height:100vh;display:block}</style>
   <script type="importmap">{"imports":{"three":"./golf-render-lab/vendor/three/build/three.module.js","three/addons/":"./golf-render-lab/vendor/three/addons/"}}</script><canvas></canvas>`}));
  await page.goto(url);
  const review=await page.evaluate(async ([id,n])=>{
   const counts=[],track=new WeakMap(),shader=WebGL2RenderingContext.prototype.shaderSource,
         link=WebGL2RenderingContext.prototype.attachShader,check=WebGL2RenderingContext.prototype.getProgramParameter;
   const source=new WeakSet(),known=new WeakSet();
   WebGL2RenderingContext.prototype.shaderSource=function(s,src){if(src.includes('sampler2DArray nativeArtwork'))source.add(s);return shader.call(this,s,src);};
   WebGL2RenderingContext.prototype.attachShader=function(p,s){if(source.has(s))known.add(p);return link.call(this,p,s);};
   WebGL2RenderingContext.prototype.getProgramParameter=function(p,key){
    const value=check.call(this,p,key);
    if(key===this.LINK_STATUS&&value&&known.has(p)&&!track.has(p)){
     const samplers=new Set([0x8B5E,0x8B60,0x8B5F,0x8B62,0x8DC1,0x8DC4,0x8DC5,0x8DD2]);
     let num=0;
     for(let i=0;i<check.call(this,p,this.ACTIVE_UNIFORMS);i++){
      const u=this.getActiveUniform(p,i);if(samplers.has(u.type))num+=u.size;
     }
     track.set(p,num);counts.push(num);
    }
    return value;
   };
   const {view3d}=await import('./view3d.mjs');
   const {loadCourse,selectHole,surface,height}=await import('./course.mjs');
   const c=await loadCourse(id),h=c.holes[n-1];
   selectHole(n,c.id);
   const cv=document.querySelector('canvas'),render=view3d(cv,{celPreview:true,linksPreview:true});
   const gl=cv.getContext('webgl2');
   const centre=({outline})=>outline.reduce(([a,b],[x,z])=>[a+x/outline.length,b+z/outline.length],[0,0]);
   const bunkers=h.scenery().polygons.filter(p=>p.kind==='sand').map(centre)
     .filter(([x,z])=>surface(x,z)==='sand')
     .sort((a,b)=>Math.hypot(a[0]-h.pin[0],a[1]-h.pin[1])-Math.hypot(b[0]-h.pin[0],b[1]-h.pin[1]));
   if(!bunkers.length)throw Error('Missing bunker');
   const [x,z]=bunkers[0],y=height(x,z);
   const eye=[x+5,height(x+5,z-15)+8,z-15],look=[x,y+.45,z];
   await new Promise(resolve=>setTimeout(resolve,300));
   const shot=()=>render({eye,look,clock:1100,fly:true,windX:0,windZ:0});
   shot();
   const pixelAt=(x,z)=>{
    const pos=render.projectShotPoint(x,height(x,z),z);
    if(!pos||Math.abs(pos[0])>1||Math.abs(pos[1])>1)return null;
    const rgba=new Uint8Array(4),px=Math.floor((pos[0]+1)*cv.width*.5),py=Math.floor((pos[1]+1)*cv.height*.5);
    gl.readPixels(px,py,1,1,gl.RGBA,gl.UNSIGNED_BYTE,rgba);return [...rgba.slice(0,3)];
   };
   const profiles=[];
   for(let j=0;j<20;j++){
    const a=2*Math.PI*j/20,u=Math.cos(a),v=Math.sin(a);
    const at=(d)=>[x+u*d,z+v*d];
    let l=0,r=.5;
    while(surface(...at(r))==='sand'&&r<32){l=r;r+=.5;}
    if(r>=32||!['fairway','rough','heavy','green'].includes(surface(...at(r+1))))continue;
    for(let i=0;i<18;i++){
     const m=(l+r)/2;
     if(surface(...at(m))==='sand')l=m;else r=m;
    }
    const offset=(l+r)*.5;
    profiles.push({angle:a,centre:at(offset),samples:Array.from({length:51},(_,i)=>pixelAt(...at(offset+(i-25)*.022)))});
   }
   window.review=()=>{shot();requestAnimationFrame(window.review);};requestAnimationFrame(window.review);
   return {id,n,centre:[x,z],profiles,sand:pixelAt(x,z),samplers:counts,error:gl.getError()};
  },[id,n]);
  await page.screenshot({path:output+'/'+id+'.png'});
  await writeFile(output+'/'+id+'.json',JSON.stringify(review));
  assert.deepEqual(errors,[]);
  assert.equal(review.error,0);
  assert.deepEqual(review.samplers,[16]);
  if(id==='skyfoundry-championship')assert(review.sand[0]>review.sand[2]+30,'indoor sand still reads as warm sand, not concrete');
  console.log(id,n,review.profiles.length,review.sand);
  await page.close();
 }
}finally{await browser.close();}
