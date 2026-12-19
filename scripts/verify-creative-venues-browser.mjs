import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {loadCourse} from '../course.mjs';
import {holeResult} from '../round.mjs';
import {fixedRobotModels} from '../robot-face.mjs';
import {defaultRobotColors} from '../robot3d.mjs';

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE).href:'playwright');
const origin=process.env.CREATIVE_VENUES_URL??'http://127.0.0.1:8827/';
const output=process.env.CREATIVE_VENUES_SCREENSHOTS??'/tmp/agm-creative-venues-screens';
await mkdir(output,{recursive:true});
const errors=[];
const browser=await chromium.launch({headless:true,args:['--enable-gpu','--use-gl=angle','--use-angle=gl','--ozone-platform=headless']});
const golfer={parts:fixedRobotModels.map((model,i)=>({model,color:defaultRobotColors[i]})),skills:{power:13,control:15,curve:11,spin:11}};
const runs=process.env.CREATIVE_VENUES_FAST?[[1,false]]:[[1,false],[9,true],[18,false]];

try{
 for(const [id,theme] of [['skyfoundry-championship','hangar'],['north-pole-open','polar']]){
  const c=await loadCourse(id);
  for(const [number,mobile] of runs){
   const ctx=await browser.newContext({viewport:mobile?{width:412,height:850}:{width:1600,height:900},isMobile:mobile,hasTouch:mobile});
   const page=await ctx.newPage();
   page.setDefaultTimeout(75000);
   page.on('pageerror',e=>errors.push(String(e)));
   page.on('response',r=>{if(r.status()>=400&&new URL(r.url()).origin===new URL(origin).origin)errors.push(r.status()+' '+r.url());});
   const h=c.holes[number-1],career={golfer,introPlayed:true,bank:0};
   if(number>1)career.round={courseId:id,number,ball:h.tee,count:1,length:18,season:17,elapsed:0,
    results:c.holes.slice(0,number-1).map(prev=>holeResult(prev,prev.par,0))};
   await page.addInitScript(career=>{
    const p=WebGL2RenderingContext.prototype,source=p.shaderSource,attach=p.attachShader,param=p.getProgramParameter,log=p.getProgramInfoLog;
    const targets=new WeakSet(),meshes=new WeakSet(),seen=new WeakMap(),samplerTypes=new Set([0x8B5E,0x8B60,0x8B5F,0x8B62,0x8DC1,0x8DC4,0x8DC5,0x8DD2]);
    window.budgetCounts=[];
    p.shaderSource=function(s,src){if(src.includes('sampler2DArray nativeArtwork'))targets.add(s);return source.call(this,s,src);};
    p.attachShader=function(program,s){if(targets.has(s))meshes.add(program);return attach.call(this,program,s);};
    p.getProgramParameter=function(program,key){
     const result=param.call(this,program,key);
     if(key!==this.LINK_STATUS||!result||!meshes.has(program))return result;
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
    p.getProgramInfoLog=function(program){return (seen.get(program)??0)>16?'Fragment texture limit exceeded':log.call(this,program);};
    localStorage.setItem('agm.career',JSON.stringify(career));
    localStorage.setItem('agm.playerName','Venue Test');
    localStorage.setItem('agm.mute','true');
   },career);
   await page.goto(origin);
   await page.waitForFunction(()=>document.querySelector('#main-menu').open&&!document.querySelector('#course-loading').open);
   assert.ok(await page.locator('#fatal').isHidden());
   await page.locator('#menu-courses').click();
   await page.getByRole('region',{name:'Creative Courses'}).getByRole('button',{name:new RegExp('18 HOLES.*'+c.name,'i')}).click();
   await page.waitForFunction(name=>document.querySelector('#course-title').textContent===name&&!document.querySelector('#course-loading').open,c.name);
   assert.equal(await page.locator('#round-length').inputValue(),'18');
   console.log(id,number,'loaded');
   await page.locator('#menu-single').click();
   await page.waitForFunction(()=>!document.querySelector('#skip-fly').hidden||document.body.dataset.state==='plan');
   if(number===1&&await page.locator('#skip-fly').isVisible()){
    await page.waitForTimeout(1400);
    await page.screenshot({path:output+'/'+theme+'-flyover.png'});
   }
   if(await page.locator('#skip-fly').isVisible())await page.locator('#skip-fly').click();
   await page.waitForFunction(()=>document.body.dataset.state==='plan');
   assert.equal((await page.locator('#hole-card').textContent()).trim(),String(number).padStart(2,'0'));
   assert.equal(await page.locator('#scene').getAttribute('data-creative-venue'),theme);
   assert.equal(await page.locator('#scene').getAttribute('data-scenery-mode'),'blender');
   assert.equal(await page.locator('#scene').evaluate(c=>c.getContext('webgl2').getError()),0);
   assert.deepEqual(await page.evaluate(()=>window.budgetCounts),[16]);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   await page.screenshot({path:output+'/'+theme+'-'+number+(mobile?'-mobile':'')+'.png'});
   if(number===1){
    const weather=await page.evaluate(()=>JSON.parse(localStorage.getItem('agm.career')).round.weather);
    assert.equal(weather.rain,0);
    if(theme==='hangar')assert.equal(weather.side+weather.tail,0);
    await page.locator('#map').focus();
    for(let i=0;i<14;i++)await page.keyboard.press('ArrowUp');
    await page.locator('#swing').click();
    await page.waitForFunction(()=>document.body.dataset.state==='plan'&&JSON.parse(localStorage.getItem('agm.career')).round?.count>=1);
   }
   console.log(c.name,number,mobile?'mobile':'desktop','WebGL verified');
   await ctx.close();
  }
 }
 assert.deepEqual(errors,[]);
}finally{
 await browser.close();
}
