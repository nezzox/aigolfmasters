import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import {resolve} from 'node:path';
import {getCourse,loadCourse} from '../course.mjs';
import {holeResult} from '../round.mjs';
import {fixedRobotModels} from '../robot-face.mjs';
import {defaultRobotColors} from '../robot3d.mjs';

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE).href:'playwright');
const base=new URL(process.env.GAME_URL||'http://127.0.0.1:8750/');
const partial=process.env.GAME_BUILD;
const out=resolve(process.env.LAB_SCREENSHOTS||'.qa/native-scenery');
await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-gpu','--use-gl=angle','--use-angle=gl','--ozone-platform=headless']});
const golfer={parts:fixedRobotModels.map((model,i)=>({model,color:defaultRobotColors[i]})),skills:{power:13,control:15,curve:11,spin:11}};
const errors=[],warnings=[],countLoads={};
async function setup({query='',file='agm.career',career={golfer,introPlayed:true,bank:0},block=false}={}){
 const ctx=await browser.newContext({viewport:{width:1600,height:900}});
 await ctx.addInitScript(({file,career})=>{localStorage.setItem(file,JSON.stringify(career));localStorage.setItem('agm.playerName','Scenery QA');},{file,career});
 const page=await ctx.newPage();
 page.on('pageerror',err=>errors.push(String(err)));
 page.on('console',msg=>{
  if(msg.type()==='error'&&!(block&&msg.text().includes('ERR_FAILED')))errors.push(msg.text());
  if(msg.type()==='warning')warnings.push(msg.text());
 });
 page.on('request',req=>{
  const u=new URL(req.url());
  if(u.pathname.endsWith('.glb'))countLoads[u.pathname]=(countLoads[u.pathname]??0)+1;
 });
 if(block)await page.route('**/*.glb',route=>route.abort('failed'));
 if(partial)await page.route(u=>u.pathname===base.pathname,async route=>{
  const r=await route.fetch();
  const body=(await r.text()).replace(/(<meta name="agm-build" content=")[^"]+"/,`$1${partial}"`);
  await route.fulfill({response:r,body});
 });
 await page.goto(new URL(query||'.',base).href,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>!document.querySelector('#course-loading').open||!document.querySelector('#fatal').hidden,{},{timeout:20000});
 assert.ok(await page.locator('#fatal').isHidden(),await page.locator('#fatal').textContent());
 await page.waitForFunction(mode=>document.querySelector('#scene').dataset.sceneryMode===mode,block?'native-fallback':'blender',{timeout:15000});
 return {ctx,page};
}
const data=page=>page.locator('#scene').evaluate(c=>({...c.dataset}));
async function enterPlay(page){
 await page.locator('#menu-single').click();
 await page.locator('#skip-fly').waitFor({state:'visible',timeout:15000}).catch(()=>{});
 if(await page.locator('#skip-fly').isVisible())await page.locator('#skip-fly').click();
 await page.waitForFunction(()=>document.body.dataset.state==='plan',{},{timeout:15000});
}
const photo=(page,name)=>page.screenshot({path:resolve(out,`AI-Golf-Native-${name}.png`)});
const close=async p=>{await p.ctx.close();};
async function round(id,number,ball){
 const c=getCourse(id)??await loadCourse(id,{fetchFile:async u=>new Response(await readFile(u))});
 return {golfer,introPlayed:true,bank:0,round:{courseId:id,number,ball,count:1,length:18,season:17,elapsed:0,
  results:c.holes.slice(0,number-1).map(h=>holeResult(h,h.par,0))}};
}
async function chooseCourse(page,name){
 await page.locator('#menu-courses').click();
 await page.getByRole('button',{name:new RegExp(name)}).click();
 await page.waitForFunction(title=>document.querySelector('#course-title').textContent===title,name,{timeout:20000});
}
async function setAim(page){
 const map=page.locator('#map');
 await map.focus();
 for(let i=0;i<8;i++)await map.press('ArrowUp');
 await page.waitForFunction(()=>!document.querySelector('#swing').disabled,{},{timeout:5000});
}
try{
 let p=await setup();
 let dataset=await data(p.page);
 if(process.env.EXPECT_SWARD==='1')assert.equal(dataset.blenderSward,'true');
 assert.ok(dataset.blenderTrees.split(',').includes('links:1:5:6'));
 assert.ok(dataset.blenderBuildings.split(',').includes('-1000'));
 assert.ok(dataset.blenderYard.includes('Golf_Cart')&&dataset.blenderYard.includes('Estate_Car'));
 await enterPlay(p.page);await photo(p.page,'St-Andrews-tee');
 await setAim(p.page);await p.page.locator('#swing').click();
 await p.page.waitForFunction(()=>['swing','flight'].includes(document.body.dataset.state),{},{timeout:12000});
 await p.page.waitForFunction(()=>document.body.dataset.state==='plan'||document.body.dataset.state==='finished',{},{timeout:20000});
 assert.match(await p.page.locator('#strokes').textContent(),/1/);
 console.log('St Andrews native entry: mapped tree replacement, town, cart/car, actual shot completed');
 await close(p);

 p=await setup();
 await p.page.locator('#menu-courses').click();
 await p.page.getByRole('button',{name:/Bethpage Black/}).click();
 await p.page.waitForFunction(()=>document.querySelector('#course-title').textContent==='Bethpage Black',{},{timeout:20000});
 dataset=await data(p.page);
 assert.ok(dataset.blenderTrees.split(',').includes('12677394'));
 await enterPlay(p.page);await photo(p.page,'Bethpage-Black');
 console.log('Course chooser changes to Bethpage with Blender tree fixture 12677394');
 await close(p);

 p=await setup({career:await round('pebble-beach',7,[-4,98.3180353274767])});
 await chooseCourse(p.page,'Pebble Beach Golf Links');
 await enterPlay(p.page);dataset=await data(p.page);
 assert.equal(await p.page.locator('#hole-card').textContent(),'07');
 assert.equal(dataset.blenderCliff,'true');
 assert.equal(dataset.blenderBuildings,'');
 await photo(p.page,'Pebble-7-cliffs');
 console.log('Pebble 7 actual resumed shot view has the Blender cliff and no fake buildings');
 await close(p);

 p=await setup({career:await round('st-andrews-old',18,[-12,327])});
 await enterPlay(p.page);
 assert.equal(await p.page.locator('#hole-card').textContent(),'18');
 assert.ok((await data(p.page)).blenderBuildings.split(',').includes('-1800'));
 await photo(p.page,'St-Andrews-18-town');
 console.log('St Andrews 18 actual resumed view has authored clubhouse centre and town');
 await close(p);

 // Original renderer/data remain playable if optional art cannot be decoded.
 p=await setup({block:true});
 assert.equal((await data(p.page)).blenderTrees,'');
 await enterPlay(p.page);assert.ok(await p.page.locator('#map').isVisible());
 console.log('Old native fallback still starts the round when optional GLBs are blocked');
 await close(p);
 assert.deepEqual(errors,[]);
 console.log({assetRequests:countLoads,warnings});
}finally{await browser.close();}
