import assert from 'node:assert/strict';
import {mkdir,readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {loadCourse,selectHole,pin} from '../course.mjs';
import {clubs,simulate} from '../golf.mjs';

const pw=process.env.PLAYWRIGHT_MODULE;
const {chromium}=await import(pw?pathToFileURL(pw).href:'playwright');
const url=process.env.LAB_URL||'http://127.0.0.1:8743/golf-render-lab/';
const out=process.env.LAB_SCREENSHOTS||'.qa/yard';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({args:['--no-sandbox','--enable-gpu','--use-gl=angle','--use-angle=gl','--ozone-platform=headless']});
try {
 const page=await browser.newPage({viewport:{width:1600,height:900}});
 const errors=[];
 function monitor(page){
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  page.on('pageerror',err=>errors.push(String(err)));
  page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`);});
 }
 monitor(page);
 let vehicles=0;
 for(const [course,hole] of [['st-andrews-old',18],['pebble-beach',18],['emirates-majlis',18],['abu-dhabi-national',18],['pebble-beach',7]]){
  await page.goto(`${url}?course=${course}&hole=${hole}`);
  await page.waitForFunction(()=>window.lab,{},{timeout:20000});
  const data=await page.evaluate(()=>({info:window.lab.frameInfo(),views:window.lab.viewNames}));
  const {yard}=data.info;
  assert.ok(yard.triangles<225000&&yard.items<=18);
  if(course==='pebble-beach'&&hole===7){
   assert.equal(yard.items,0);assert.ok(!data.views.includes('klubbhusgård'));
  }else{
   assert.ok(yard.items>0,course);
   assert.ok(data.views.includes('klubbhusgård'));
   for(const name of ['klubbhusgård','golfbilar']){
    await page.evaluate(name=>{
     window.lab.view(window.lab.viewNames.indexOf(name));
     window.lab.freezeWind(2.6);
    },name);
    await page.waitForTimeout(100);
    await page.screenshot({path:`${out}/${course}-${hole}-${name}.jpg`,quality:92});
   }
   vehicles+=yard.sites.flatMap(x=>x.kinds).filter(k=>['Golf_Cart','Estate_Car'].includes(k)).length;
  }
  assert.deepEqual(errors,[]);
  console.log(`${course} ${hole}: ${JSON.stringify(yard)}`);
  if(course==='st-andrews-old'){
   await loadCourse(course,{fetchFile:async u=>new Response(await readFile(u))});selectHole(hole,course);
   const from=data.info.start;
   const fixture=simulate({from,target:pin,club:clubs.find(c=>c.name==='Putter'),spin:0,curve:0,skills:{power:13,control:15,curve:11,spin:11},weather:{wet:0},seed:0});
   await page.evaluate(()=>window.lab.view(0));
   await page.locator('#shot').click();
   await page.waitForFunction(()=>window.lab.frameInfo().shot?.active===false,{},{timeout:15000});
   const shot=await page.evaluate(()=>window.lab.frameInfo().shot);
   assert.deepEqual(shot.end,fixture.end);assert.deepEqual(shot.last,fixture.frames.at(-1));
  }
 }
 assert.ok(vehicles>=6);
 const mobile=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
 monitor(mobile);
 await mobile.goto(url+'?course=emirates-majlis&hole=18');
 await mobile.waitForFunction(()=>window.lab,{},{timeout:20000});
 const n=await mobile.evaluate(()=>window.lab.viewNames.indexOf('klubbhusgård'));
 assert.ok(n>0);
 for(let i=0;i<n;i++)await mobile.locator('#view').tap();
 assert.match(await mobile.locator('#view').textContent(),/klubbhusgård/);
 assert.equal(await mobile.locator('#shot').isVisible(),true);
 assert.deepEqual(errors,[]);
 console.log('Original putt, mapped and empty grounds, and mobile yard views passed.');
}finally{await browser.close();}
