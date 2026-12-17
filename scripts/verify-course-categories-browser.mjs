import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE).href:'playwright');
const origin=process.env.QA_ORIGIN??'http://127.0.0.1:8822/';
const browser=await chromium.launch({headless:true,args:['--enable-gpu','--use-gl=angle','--use-angle=gl','--ozone-platform=headless']});
try {
 for(const [w,h] of [[1366,800],[412,850]]){
  const ctx=await browser.newContext({viewport:{width:w,height:h},isMobile:w<600,hasTouch:w<600});
  const page=await ctx.newPage();page.setDefaultTimeout(45000);
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{
   localStorage.setItem('agm.playerName','Courses QA');localStorage.setItem('agm.mute','true');
   localStorage.setItem('agm.career', JSON.stringify({
    golfer:{parts:Array.from({length:4},()=>({model:0,color:'#d8d2c2'})),skills:{power:13,control:13,curve:12,spin:12}},
    bank:0,introPlayed:true
   }));
  });
  await page.goto(origin,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#main-menu').open&&!document.querySelector('#course-loading').open);
  async function checkGroups(){
   const creative=page.getByRole('region',{name:'Creative Courses'});
   const real=page.getByRole('region',{name:'True Courses'});
   assert.deepEqual(await creative.locator('button strong').allTextContents(),['Sakura Valley','Granvik Golf Club','Elderwild Highlands']);
   assert.equal(await real.locator('button strong').count(),22);
   assert.equal(await real.getByRole('button',{name:/Sakura Valley|Granvik Golf Club/}).count(),0);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  }
  await page.locator('#menu-courses').click();
  await checkGroups();
  await page.getByRole('region',{name:'Creative Courses'}).getByRole('button',{name:/Sakura Valley/}).click();
  await page.waitForFunction(()=>document.querySelector('#course-title').textContent==='Sakura Valley'&&!document.querySelector('#course-loading').open);
  assert.ok(await page.locator('#fatal').isHidden());
  assert.equal(await page.locator('#scene').evaluate(c=>c.getContext('webgl2').getError()),0);
  await page.locator('#menu-multiplayer').click();
  await page.locator('#mp-course').click();
  await checkGroups();
  await page.getByRole('region',{name:'Creative Courses'}).getByRole('button',{name:/Granvik Golf Club/}).click();
  assert.ok(await page.locator('#menu-panel-multiplayer').isVisible());
  assert.match(await page.locator('#mp-course-status').textContent(),/Granvik Golf Club/i);
  assert.deepEqual(errors,[]);
  console.log(w+' px: 22 True / 3 Creative, verified solo Sakura and multiplayer Granvik selection');
  await ctx.close();
 }
}finally{await browser.close();}
