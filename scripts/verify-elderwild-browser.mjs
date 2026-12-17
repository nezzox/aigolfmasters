import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {loadCourse} from '../course.mjs';
import {holeResult} from '../round.mjs';
import {fixedRobotModels} from '../robot-face.mjs';
import {defaultRobotColors} from '../robot3d.mjs';

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE).href:'playwright');
const origin=process.env.ELDERWILD_URL??'http://127.0.0.1:8837/?mpPort=8838';
const out=process.env.ELDERWILD_SCREENSHOTS??'/tmp/agm-elderwild-screens';
await mkdir(out,{recursive:true});
const errors=[];
const browser=await chromium.launch({headless:true,args:['--enable-gpu','--use-gl=angle','--use-angle=gl','--ozone-platform=headless']});
const golfer={parts:fixedRobotModels.map((model,i)=>({model,color:defaultRobotColors[i]})),skills:{power:13,control:15,curve:11,spin:11}};
const c=await loadCourse('elderwild-highlands'),timeout=60000;
try{
 for(const [number,mobile] of [[1,false],[3,false],[4,true],[10,false],[18,false]]){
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
   localStorage.setItem('agm.playerName','Elderwild QA');
   localStorage.setItem('agm.mute','true');
  },career);
  await page.goto(origin);
  await page.waitForFunction(()=>document.querySelector('#main-menu').open&&!document.querySelector('#course-loading').open,{},{timeout});
  assert.ok(await page.locator('#fatal').isHidden());
  await page.locator('#menu-courses').click();
  const choice=page.getByRole('region',{name:'Creative Courses'}).getByRole('button',{name:/18 HOLES.*Elderwild Highlands/i});
  await choice.click();
  await page.waitForFunction(()=>document.querySelector('#course-title').textContent==='Elderwild Highlands'&&!document.querySelector('#course-loading').open,{},{timeout});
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
  await page.screenshot({path:out+'/Elderwild-'+number+(mobile?'-mobile':'')+'.png'});
  if(number===1){
   await page.locator('#map').focus();
   for(let i=0;i<18;i++)await page.keyboard.press('ArrowUp');
   await page.locator('#swing').click();
   await page.waitForFunction(()=>document.body.dataset.state==='plan'&&JSON.parse(localStorage.getItem('agm.career')).round?.count>=1,{},{timeout});
  }
  console.log('Elderwild Highlands '+number+': WebGL, '+(mobile?'mobile':'desktop')+(number===1?', actual shot saved':''));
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
  const a=await lobby(host,'Elderwild Host');
  const b=await lobby(guest,'Elderwild Guest');
  await a.locator('#mp-course').click();
  await a.getByRole('button',{name:/Elderwild Highlands/}).click();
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
  await a.locator('#mp-players').getByText('Elderwild Guest',{exact:false}).first().waitFor();
  await a.locator('#mp-start').click();
  for(const p of [a,b]){
   await p.waitForFunction(()=>!document.querySelector('#skip-fly').hidden||document.querySelector('#view-label').textContent.includes('AT THE BALL'),{},{timeout});
   if(await p.locator('#skip-fly').isVisible())await p.locator('#skip-fly').click();
   if(await p.locator('#hole-goal-dialog').isVisible())await p.locator('#hole-goal-dialog button').click();
   assert.equal(await p.locator('#course-title').textContent(),'Elderwild Highlands');
   await p.waitForFunction(()=>document.querySelector('#view-label').textContent.includes('AT THE BALL'),{},{timeout});
  }
  console.log('Elderwild Highlands multiplayer: two browser clients started the same local eighteen-hole room');
 }finally{await host.close();await guest.close();}
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
