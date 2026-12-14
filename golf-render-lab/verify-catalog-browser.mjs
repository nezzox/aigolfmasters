import assert from 'node:assert/strict';
import { mkdir,readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { COURSE_CATALOG, loadCourse, pin, selectHole } from '../course.mjs';
import { clubs, simulate } from '../golf.mjs';
const arg=process.env.PLAYWRIGHT_MODULE;
const {chromium}=await import(arg?pathToFileURL(arg).href:'playwright');
const url=process.env.LAB_URL||'http://127.0.0.1:8743/golf-render-lab/';
const output=process.env.LAB_SCREENSHOTS||'.qa/catalog';
await mkdir(output,{recursive:true});
const browser=await chromium.launch({args:['--no-sandbox','--enable-gpu','--use-gl=angle','--use-angle=gl','--ozone-platform=headless']});
try {
 const page=await browser.newPage({viewport:{width:1600,height:900}});
 const errors=[];
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 page.on('pageerror',err=>errors.push(String(err)));
 page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);});
 await page.goto(url);
 await page.waitForFunction(()=>window.lab,{},{timeout:20000});
 assert.equal(await page.locator('select[name=course] option').count(),20);
 assert.equal(await page.locator('select[name=hole] option').count(),18);
 await page.locator('select[name=course]').selectOption('augusta-national');
 await page.locator('select[name=hole]').selectOption('12');
 await page.getByRole('button',{name:'Visa',exact:true}).click();
 await page.waitForFunction(()=>window.lab?.frameInfo().courseId==='augusta-national',{},{timeout:20000});
 assert.equal(await page.locator('select[name=hole]').inputValue(),'12');
 const highlights={
  'st-andrews-old':18,'augusta-national':12,'carnoustie-championship':17,'pebble-beach':18,
  'cape-kidnappers':15,'emirates-majlis':18,'abu-dhabi-national':18,'tpc-sawgrass-stadium':17,
  'royal-melbourne-west':6,'turnberry-ailsa':9,'royal-county-down':4,'pinehurst-no-2':18,
 };
 const subset=process.env.COURSES?.split(',');
 for(const {id,name} of COURSE_CATALOG.filter(c=>!subset||subset.includes(c.id))){
  const n=highlights[id]??1,target=new URL(url);
  target.searchParams.set('course',id);target.searchParams.set('hole',String(n));
  await page.goto(target.href);
  await page.waitForFunction(()=>window.lab,{},{timeout:20000});
  const info=await page.evaluate(()=>window.lab.frameInfo());
  assert.equal(info.courseId,id);assert.equal(info.holeNumber,n);assert.equal(info.initialLie,'green');
  assert.ok(info.clippedTurf.green>0);
  assert.ok(info.buildings.count>=0&&info.planting.trees>=0&&info.planting.shrubs>=0);
  assert.ok(info.buildings.triangles<800000&&info.planting.triangles<540000);
  if(['st-andrews-old','pebble-beach','emirates-majlis','abu-dhabi-national'].includes(id))assert.ok(info.buildings.count>0);
  if(['augusta-national','bethpage-black','pine-valley','emirates-majlis'].includes(id))assert.ok(info.planting.trees>0);
  if(['augusta-national','tpc-sawgrass-stadium','emirates-majlis'].includes(id))assert.ok(info.landforms.waterTriangles>0);
  assert.equal(await page.locator('#loading').isHidden(),true);
  if(highlights[id]){
   const variants=await page.evaluate(()=>window.lab.viewNames);
   const vlist=new Set([0,1,3,...['byggnad','träd'].map(k=>variants.indexOf(k)).filter(i=>i>=0)]);
   for(const v of vlist){
    await page.evaluate(v=>{window.lab.freezeWind(2.6);window.lab.view(v);},v);
    await page.waitForTimeout(70);
    await page.screenshot({path:`${output}/${id}-${n}-${v}.jpg`,quality:91});
   }
  }
  if(id==='augusta-national'||id==='st-andrews-old'||id==='tpc-sawgrass-stadium'){
   await loadCourse(id,{fetchFile:async u=>new Response(await readFile(u))});selectHole(n,id);
   const staticResult=simulate({from:info.start,target:pin,club:clubs.find(c=>c.name==='Putter'),spin:0,curve:0,skills:{power:13,control:15,curve:11,spin:11},weather:{wet:0},seed:0});
   await page.locator('#shot').click();
   await page.waitForFunction(()=>window.lab.frameInfo().shot?.active===false,{},{timeout:16000});
   const shot=await page.evaluate(()=>window.lab.frameInfo().shot);
   assert.deepEqual(shot.end,staticResult.end);
   assert.deepEqual(shot.last,staticResult.frames.at(-1));
  }
  assert.deepEqual(errors,[],id);
  console.log(`${name} ${n}: ${JSON.stringify({triangles:info.stats.triangles,buildings:info.buildings,planting:info.planting,landforms:info.landforms})}`);
 }
 const mobile=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
 await mobile.goto(url+'?course=emirates-majlis&hole=18');
 await mobile.waitForFunction(()=>window.lab,{},{timeout:20000});
 assert.equal(await mobile.locator('#shot').isVisible(),true);
 assert.equal(await mobile.locator('#coursePicker').isVisible(),true);
 await mobile.screenshot({path:`${output}/emirates-majlis-mobil.jpg`,quality:91});
 await mobile.locator('#view').tap();
 assert.match(await mobile.locator('#view').textContent(),/överblick/);
}finally{await browser.close();}
