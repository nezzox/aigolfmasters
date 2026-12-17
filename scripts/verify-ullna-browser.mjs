import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {readFile} from 'node:fs/promises';
import {fetchSurveyCourse} from '../course-registry.mjs';
import {holeResult} from '../round.mjs';
import {fixedRobotModels} from '../robot-face.mjs';
import {defaultRobotColors} from '../robot3d.mjs';

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE).href:'playwright');
const origin=process.env.ULLNA_URL??'http://127.0.0.1:8835/?mpPort=8836';
const out=process.env.ULLNA_SCREENSHOTS??'/tmp/agm-ullna-screens';
await mkdir(out,{recursive:true});
const errors=[];
const browser=await chromium.launch({headless:true,args:['--enable-gpu','--use-gl=angle','--use-angle=gl','--ozone-platform=headless']});
const golfer={parts:fixedRobotModels.map((model,i)=>({model,color:defaultRobotColors[i]})),skills:{power:13,control:15,curve:11,spin:11}};
const c=await fetchSurveyCourse('ullna-golf-cc',{fetchFile:async url=>({ok:true,json:async()=>JSON.parse(await readFile(url,'utf8'))})}),timeout=60000;
try{
 for(const [number,mobile] of [[1,false],[4,false],[5,true],[16,false],[18,false]]){
  const ctx=await browser.newContext({viewport:mobile?{width:412,height:850}:{width:1600,height:900},isMobile:mobile,hasTouch:mobile});
  const page=await ctx.newPage();
  page.setDefaultTimeout(timeout);
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
  const h=c.holes[number-1],career={golfer,introPlayed:true,bank:0};
  if(number>1)career.round={courseId:c.id,number,ball:h.tee,count:1,length:18,season:17,elapsed:0,
   results:c.holes.slice(0,number-1).map(prev=>holeResult(prev,prev.par,0))};
  await page.addInitScript(career=>{
   const p=WebGL2RenderingContext.prototype,source=p.shaderSource,attach=p.attachShader,param=p.getProgramParameter,log=p.getProgramInfoLog;
   const targets=new WeakSet(),meshes=new WeakSet(),seen=new WeakMap(),samplerTypes=new Set([0x8B5E,0x8B60,0x8B5F,0x8B62,0x8DC1,0x8DC4,0x8DC5,0x8DCA,0x8DCB,0x8DCC,0x8DCF,0x8DD2,0x8DD3,0x8DD4,0x8DD7]);
   window.budgetCounts=[];
   p.shaderSource=function(s,src){if(src.includes('sampler2DArray nativeArtwork'))targets.add(s);return source.call(this,s,src);};
   p.attachShader=function(program,s){if(targets.has(s))meshes.add(program);return attach.call(this,program,s);};
   p.getProgramParameter=function(program,key){
    const value=param.call(this,program,key);
    if(key!==this.LINK_STATUS||!value||!meshes.has(program))return value;
    let count=seen.get(program);
    if(count===undefined){
     count=0;
     for(let i=0;i<param.call(this,program,this.ACTIVE_UNIFORMS);i++){
      const u=this.getActiveUniform(program,i);
      if(samplerTypes.has(u.type))count+=u.size;
     }
     seen.set(program,count);budgetCounts.push(count);
    }
    return count<=16;
   };
   p.getProgramInfoLog=function(program){
    return (seen.get(program)??0)>16?'FRAGMENT shader texture image units count exceeds MAX_TEXTURE_IMAGE_UNITS(16)':log.call(this,program);
   };
   localStorage.setItem('agm.career',JSON.stringify(career));
   localStorage.setItem('agm.playerName','Ullna QA');
   localStorage.setItem('agm.mute','true');
  },career);
  await page.goto(origin);
  await page.waitForFunction(()=>document.querySelector('#main-menu').open&&!document.querySelector('#course-loading').open,{},{timeout});
  assert.ok(await page.locator('#fatal').isHidden());
  await page.locator('#menu-courses').click();
  const choice=page.getByRole('region',{name:'True Courses'}).getByRole('button',{name:/18 HOLES.*Ullna Golf & Country Club/i});
  await choice.click();
  await page.waitForFunction(()=>document.querySelector('#course-title').textContent==='Ullna Golf & Country Club'&&!document.querySelector('#course-loading').open,{},{timeout});
  assert.deepEqual(await page.locator('#round-length option').evaluateAll(o=>o.map(x=>+x.value)),[6,9,12,18]);
  assert.equal(await page.locator('#round-length').inputValue(),'18');
  await page.locator('#menu-single').click();
  await page.waitForFunction(()=>!document.querySelector('#skip-fly').hidden||document.body.dataset.state==='plan',{},{timeout});
  if(await page.locator('#skip-fly').isVisible())await page.locator('#skip-fly').click();
  await page.waitForFunction(()=>document.body.dataset.state==='plan',{},{timeout});
  assert.equal((await page.locator('#hole-card').textContent()).trim(),String(number).padStart(2,'0'));
  assert.equal(await page.locator('#scene').evaluate(c=>c.getContext('webgl2').getError()),0);
  assert.deepEqual(await page.evaluate(()=>window.budgetCounts),[16]);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await page.screenshot({path:out+'/Ullna-'+number+(mobile?'-mobile':'')+'.png'});
  if(number===1){
   await page.locator('#map').focus();
   for(let i=0;i<18;i++)await page.keyboard.press('ArrowUp');
   await page.locator('#swing').click();
   await page.waitForFunction(()=>document.body.dataset.state==='plan'&&JSON.parse(localStorage.getItem('agm.career')).round?.count>=1,{},{timeout});
  }
  console.log('Ullna Golf & Country Club '+number+': WebGL, '+(mobile?'mobile':'desktop')+(number===1?', actual shot saved':''));
  await ctx.close();
 }
 const host=await browser.newContext({viewport:{width:1100,height:750}});
 const guest=await browser.newContext({viewport:{width:950,height:720}});
 try{
  async function lobby(ctx,name){
   const page=await ctx.newPage();page.setDefaultTimeout(timeout);
   page.on('pageerror',e=>errors.push(String(e)));
   await page.addInitScript(({golfer,name})=>{
    localStorage.setItem('agm.career',JSON.stringify({golfer,introPlayed:true,bank:0}));
    localStorage.setItem('agm.playerName',name);localStorage.setItem('agm.mute','true');
   },{golfer,name});
   await page.goto(origin);
   await page.waitForFunction(()=>document.querySelector('#main-menu').open&&!document.querySelector('#course-loading').open,{},{timeout});
   await page.locator('#menu-multiplayer').click();
   return page;
  }
  const a=await lobby(host,'Ullna Host');
  const b=await lobby(guest,'Ullna Guest');
  await a.locator('#mp-course').click();
  await a.getByRole('button',{name:/Ullna Golf & Country Club/}).click();
  await a.locator('#mp-length').selectOption('18');
  assert.deepEqual(await a.locator('#mp-length option').evaluateAll(o=>o.map(x=>+x.value)),[6,9,12,18]);
  assert.equal(await a.locator('#mp-section').inputValue(),'full');
  await a.locator('#mp-create').click();
  await a.locator('#mp-lobby').waitFor();
  const code=(await a.locator('#mp-lobby-code').textContent()).trim();
  assert.match(code,/^[A-Z0-9]{6}$/);
  await b.locator('#mp-code-input').fill(code);
  await b.locator('#mp-join').click();
  await b.locator('#mp-lobby').waitFor();
  await a.locator('#mp-players').getByText('Ullna Guest',{exact:false}).first().waitFor();
  await a.locator('#mp-start').click();
  for(const p of [a,b]){
   await p.waitForFunction(()=>!document.querySelector('#skip-fly').hidden||document.querySelector('#view-label').textContent.includes('AT THE BALL'),{},{timeout});
   if(await p.locator('#skip-fly').isVisible())await p.locator('#skip-fly').click();
   if(await p.locator('#hole-goal-dialog').isVisible())await p.locator('#hole-goal-dialog button').click();
   assert.equal(await p.locator('#course-title').textContent(),'Ullna Golf & Country Club');
   await p.waitForFunction(()=>document.querySelector('#view-label').textContent.includes('AT THE BALL'),{},{timeout});
  }
  console.log('Ullna Golf & Country Club multiplayer: two browser clients started the same local eighteen-hole room');
 }finally{await host.close();await guest.close();}
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
