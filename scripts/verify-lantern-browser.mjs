import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {loadCourse} from '../course.mjs';
import {holeResult} from '../round.mjs';
import {fixedRobotModels} from '../robot-face.mjs';
import {defaultRobotColors} from '../robot3d.mjs';

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE).href:'playwright');
const address=process.env.AGM_PREVIEW??'http://127.0.0.1:8849/?mpPort=8850';
const origin=new URL(address).origin, api='http://127.0.0.1:'+new URL(address).searchParams.get('mpPort');
const out=process.env.AGM_SCREENS??'/tmp/agm-lantern-preview';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:process.env.SOFTWARE_WEBGL==='1'
 ?['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']
 :['--enable-gpu','--use-gl=angle','--use-angle=gl','--ozone-platform=headless']});
const golfer={parts:fixedRobotModels.map((model,i)=>({model,color:defaultRobotColors[i]})),skills:{power:13,control:15,curve:11,spin:11}};
try{
 for(const id of ['lantern-district']){
  const course=await loadCourse(id);
  assert.equal(course.holes.length,18);
  for(const [number,mobile] of [[1,false],[9,true],[18,false]]){
   const context=await browser.newContext({viewport:mobile?{width:412,height:850}:{width:1440,height:840},isMobile:mobile,hasTouch:mobile});
   const errors=[],page=await context.newPage();
   page.setDefaultTimeout(75000);
   page.on('pageerror',e=>errors.push(String(e)));
   page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
   await context.route(url=>![origin,api].includes(url.origin)&&!['data:','blob:'].includes(url.protocol),r=>r.abort());
   const career={golfer,introPlayed:true,bank:0};
   if(number!==1)career.round={courseId:id,number,ball:course.holes[number-1].tee,count:1,length:18,season:17,elapsed:0,
    results:course.holes.slice(0,number-1).map(h=>holeResult(h,h.par,0))};
   await page.addInitScript(c=>{
    localStorage.setItem('agm.career',JSON.stringify(c));
    localStorage.setItem('agm.playerName','Creative Course QA');
    localStorage.setItem('agm.mute','true');
   },career);
   await page.goto(address);
   await page.waitForFunction(()=>document.querySelector('#main-menu').open&&!document.querySelector('#course-loading').open);
   await page.locator('#menu-courses').click();
   await page.getByRole('region',{name:'Creative Courses'}).getByRole('button',{name:new RegExp(course.name,'i')}).click();
   await page.waitForFunction(name=>document.querySelector('#course-title').textContent===name&&!document.querySelector('#course-loading').open,course.name);
   assert.equal(await page.locator('#round-length').inputValue(),'18');
   await page.locator('#menu-single').click();
   await page.waitForFunction(()=>!document.querySelector('#skip-fly').hidden||document.body.dataset.state==='plan');
   if(await page.locator('#skip-fly').isVisible())await page.locator('#skip-fly').click();
   await page.waitForFunction(()=>document.body.dataset.state==='plan');
   assert.equal((await page.locator('#hole-card').textContent()).trim(),String(number).padStart(2,'0'));
   assert.equal(await page.locator('#fatal').isHidden(),true);
   await page.waitForFunction(()=>document.querySelector('#scene').dataset.creativeVenue==='lantern-city');
   assert(Number(await page.locator('#scene').getAttribute('data-city-lamps'))>=3);
   console.log('City triangles:',await page.locator('#scene').getAttribute('data-city-mesh-triangles'));
   assert.equal(await page.locator('#scene').evaluate(c=>c.getContext('webgl2').getError()),0);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   await page.screenshot({path:out+'/'+id+'-'+number+(mobile?'-mobile':'')+'.png'});
   if(number===1){
    const from=await page.evaluate(()=>JSON.parse(localStorage.getItem('agm.career')).round);
    await page.locator('#map').focus();
    for(let i=0;i<18;i++)await page.keyboard.press('ArrowUp');
    await page.locator('#swing').click();
    await page.waitForFunction(previous=>{
     const round=JSON.parse(localStorage.getItem('agm.career')).round;
     return document.body.dataset.state==='plan'&&round?.count>previous;
    },from.count);
    assert.match(await page.locator('#shot-distance').textContent(),/m.*% off plan/);
   }
   assert.deepEqual(errors,[]);
   console.log(course.name+' '+number+' · '+(mobile?'mobile':'desktop')+(number===1?' · stroke completed':' · save resumed'));
   await context.close();
  }
 }
}finally{await browser.close();}
