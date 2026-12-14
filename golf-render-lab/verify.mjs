import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadCourse, pin, selectHole, surface, height } from '../course.mjs';
import { clubs, simulate, MOTION_BALL_RADIUS, PHYSICAL_BALL_RADIUS } from '../golf.mjs';

const playwrightModule = process.env.PLAYWRIGHT_MODULE;
const {chromium} = await import(playwrightModule?pathToFileURL(playwrightModule).href:'playwright');
const url=process.env.LAB_URL||'http://127.0.0.1:8743/golf-render-lab/';
const output=resolve(process.env.LAB_SCREENSHOTS||'.qa/robot-asset');
await mkdir(output,{recursive:true});
await loadCourse('pebble-beach',{fetchFile:async u=>new Response(await readFile(u))});
selectHole(7,'pebble-beach');
const from=[-4,98.3180353274767];
assert.equal(surface(...from),'green');
const glb=await readFile(new URL('./assets/blender-coastal-props.glb',import.meta.url));
const document=JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)));
for(const name of ['Coastal_Shelf','Shore_Stone_0','Golf_Ball'])
 assert.ok(document.nodes.find(node=>node.name===name)?.mesh>=0,`missing Blender mesh: ${name}`);
assert.ok(document.nodes.find(node=>node.name==='Mallet_Putter').children.length>=4);
const ballMesh=document.meshes[document.nodes.find(node=>node.name==='Golf_Ball').mesh];
const ballPositions=document.accessors[ballMesh.primitives[0].attributes.POSITION];
for(let i=0;i<3;i++)
 assert.ok(Math.abs((ballPositions.max[i]-ballPositions.min[i])-PHYSICAL_BALL_RADIUS*2)<.00015);
const model=simulate({from,target:pin,club:clubs.find(c=>c.name==='Putter'),spin:0,curve:0,skills:{power:13,control:15,curve:11,spin:11},weather:{wet:0},seed:0});
const browser=await chromium.launch({headless:true,args:process.env.SOFTWARE_WEBGL==='1'?['--no-sandbox']:['--no-sandbox','--enable-gpu','--use-gl=angle','--use-angle=gl','--ozone-platform=headless']});
try {
 const errors=[];
 function monitor(page){
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text());});
  page.on('pageerror',err=>errors.push(String(err)));
  page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);});
 }
 const page=await browser.newPage({viewport:{width:1600,height:900}});
 monitor(page);
 await page.goto(url);
 await page.waitForFunction(()=>window.lab,{},{timeout:20000});
 assert.equal(await page.locator('#loading').isHidden(),true);
 for(const [i,name] of ['Green','Kust','Robot'].entries()){
  await page.evaluate(i=>window.lab.view(i),i);await page.waitForTimeout(100);
  await page.screenshot({path:resolve(output,`AI-Golf-Masters-Pebble-7-${name}.png`)});
 }
 await page.evaluate(()=>window.lab.view(0));
 await page.locator('#shot').click();
 await page.waitForFunction(()=>window.lab.frameInfo().shot?.active===false,{},{timeout:15000});
 const info=await page.evaluate(()=>window.lab.frameInfo());
 assert.equal(info.coastalStrata,true);
 const timings=info.ds.sort((a,b)=>a-b);delete info.ds;
 assert.equal(info.courseMode,'measured');
 assert.ok(info.tuftCount>1000&&info.shadowTufts>0&&info.terrainNodes>=4);
 assert.ok(info.undergrowthCount>1000&&info.undergrowthCount<9000);
 assert.ok(info.clippedTurf.fairway>0&&info.clippedTurf.green>0&&info.clippedTurf.fairway+info.clippedTurf.green<17000);
 const rayFixtures=[
  {coord:from,material:'Putting_green'}, {coord:pin.slice(),material:'Putting_green'},
  {coord:model.end,material:'Putting_green'}, {coord:[9,96],material:'Raked_sand'},
  {coord:[5,94],material:'Coastal_rough'}, {coord:[0,96],material:'Mowed_fairway'},
 ];
 const rayChecks=await page.evaluate(points=>points.map(({coord})=>window.lab.terrainCheck(...coord)),rayFixtures);
 for(const [i,{coord,material}] of rayFixtures.entries()){
  assert.equal(rayChecks[i]?.material,material);
  assert.ok(Math.abs(rayChecks[i].height-height(...coord))<.035,`rendered terrain differs from source at ${coord}`);
 }
 const exactDifference=Math.max(...rayChecks.slice(0,3).map((a,i)=>Math.abs(a.height-height(...rayFixtures[i].coord))));
 assert.ok(exactDifference<.002,`fixture render interpolation changed by ${exactDifference} m`);
 assert.equal(info.initialLie,'green');
 assert.equal(info.shot.frames,model.frames.length);
 assert.equal(info.shot.result,model.result);
 assert.deepEqual(info.shot.end,model.end);
 assert.deepEqual(info.shot.last,model.frames.at(-1));
 assert.ok(info.ballRotation.slice(0,3).some(q=>Math.abs(q)>.001),'Blender ball visibly rolls');
 assert.equal(info.ball[0],model.end[0]);assert.equal(info.ball[1],model.frames.at(-1).y-(MOTION_BALL_RADIUS-PHYSICAL_BALL_RADIUS));assert.equal(info.ball[2],model.end[1]);
 assert.equal(await page.locator('#shot').isEnabled(),true);
 const pct=f=>timings[Math.floor((timings.length-1)*f)];
 console.log(JSON.stringify({...info,terrainRayChecks:rayChecks,fixtureMaxGradeDeltaMetres:exactDifference,frameIntervals:timings.length,p50ms:pct(.50),p95ms:pct(.95)},null,2));
 await page.close();

 // Identical browser camera, fixed wind and pose for the visual comparison.
 const capture=async (original)=>{
  const comparison=await browser.newPage({viewport:{width:1600,height:900}});
  monitor(comparison);
  const target=new URL(url);
  if(original)target.searchParams.set('coast','original');
  await comparison.goto(target.href);
  await comparison.waitForFunction(()=>window.lab,{},{timeout:20000});
  const data=await comparison.evaluate(()=>{
   const {y,coastalStrata,ball,pin}=window.lab.frameInfo();
   window.lab.tune([-42,y+.3,136],[-133,y-8.2,102],53);
   window.lab.freezeWind(2.6);
   window.lab.pose(0);
   return {coastalStrata,ball,pin};
  });
  assert.equal(data.coastalStrata,!original);
  await comparison.waitForTimeout(100);
  await comparison.screenshot({path:resolve(output,original?'Pebble-7-Kust-fore.png':'Pebble-7-Kust-efter.png')});
  await comparison.close();
  return {ball:data.ball,pin:data.pin};
 };
 assert.deepEqual(await capture(true),await capture(false));
 const mobile=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
 monitor(mobile);
 await mobile.goto(url);await mobile.waitForFunction(()=>window.lab,{},{timeout:20000});
 assert.equal(await mobile.locator('#shot').isVisible(),true);assert.equal(await mobile.locator('#loading').isHidden(),true);
 const dims=await mobile.locator('canvas').boundingBox();
 assert.deepEqual([Math.round(dims.width),Math.round(dims.height)],[390,844]);
 await mobile.screenshot({path:resolve(output,'AI-Golf-Masters-Pebble-7-Mobilvy.png')});
 await mobile.locator('#view').tap();
 assert.match(await mobile.locator('#view').textContent(),/kust/i);
 assert.deepEqual(errors,[]);
 console.log('Desktop original-physics comparison and emulated mobile view passed; no browser console errors.');
}finally{
 await browser.close();
}
