/** Check actual linked, active samplers under a 16-sampler policy. Hardware
 * may report a higher cap here; the test reproduces the failure at link time. */
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE).href:'playwright');
const origin=process.env.QA_ORIGIN??'http://127.0.0.1:8821';
const browser=await chromium.launch({headless:true,args:['--enable-gpu','--use-gl=angle','--use-angle=gl','--ozone-platform=headless']});
try {
 for(const mode of ['unpatched','current','archive']){
  const ctx=await browser.newContext({viewport:{width:1366,height:768}});
  const page=await ctx.newPage();page.setDefaultTimeout(45000);
  await page.addInitScript(()=>{
   localStorage.setItem('agm.playerName','Texture Budget QA');
   localStorage.setItem('agm.player',JSON.stringify({parts:Array.from({length:4},()=>({model:0,color:'#d8d2c2'})),skills:{power:13,control:13,curve:12,spin:12}}));
   localStorage.setItem('agm.careerIntroPlayed','true');
   localStorage.setItem('agm.mute','true');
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
  });
  const url=origin+(mode==='archive'?'/compat-v17.html':'/');
  if(mode==='unpatched')await page.route(url,async route=>{
   const r=await route.fetch();
   await route.fulfill({response:r,body:(await r.text()).replace(/(<meta name="agm-build" content=")[^"]+/, '$1true-courses-78')});
  });
  if(mode==='archive')await page.route(url,async route=>{
   const r=await route.fetch();
   // This scenario directly exercises the older room's renderer, without
   // having to invent a synthetic existing production room to reconnect.
   await route.fulfill({response:r,body:(await r.text()).replace(/<script[^>]+compat-v17\.mjs[^>]*><\/script>/,'')});
  });
  await page.goto(url);
  await page.waitForFunction(()=>window.budgetCounts.length&&(document.querySelector('#main-menu').open||!document.querySelector('#fatal').hidden));
  const counts=await page.evaluate(()=>window.budgetCounts);
  if(mode==='unpatched'){
   assert.deepEqual(counts,[17]);
   assert.match(await page.locator('#fatal').textContent(),/MAX_TEXTURE_IMAGE_UNITS\(16\)/);
  }else{
   assert.deepEqual(counts,[16]);
   assert.ok(await page.locator('#fatal').isHidden());
   await page.locator('#menu-single').click();
   await page.waitForFunction(()=>!document.querySelector('#skip-fly').hidden||document.body.dataset.state==='plan');
   if(await page.locator('#skip-fly').isVisible())await page.locator('#skip-fly').click();
   await page.waitForFunction(()=>document.body.dataset.state==='plan');
   assert.equal(await page.locator('#scene').evaluate(c=>c.getContext('webgl2').getError()),0);
  }
  console.log(mode+': '+counts.join(', ')+' active samplers; '+(mode==='unpatched'?'original failure reproduced':'Old Course planning view loaded'));
  await ctx.close();
 }
}finally{await browser.close();}
