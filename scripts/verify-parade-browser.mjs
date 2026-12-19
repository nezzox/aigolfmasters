import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {loadCourse} from '../course.mjs';
import {holeResult} from '../round.mjs';
import {fixedRobotModels} from '../robot-face.mjs';
import {defaultRobotColors} from '../robot3d.mjs';

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE).href:'playwright');
const address=process.env.AGM_PREVIEW??'http://127.0.0.1:8885/?mpPort=8884';
const origin=new URL(address).origin, api='http://127.0.0.1:'+new URL(address).searchParams.get('mpPort');
const out=process.env.AGM_SCREENS??'/tmp/agm-parade-preview';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:process.env.SOFTWARE_WEBGL==='1'
 ?['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']
 :['--enable-gpu','--use-gl=angle','--use-angle=gl','--ozone-platform=headless']});
const golfer={parts:fixedRobotModels.map((model,i)=>({model,color:defaultRobotColors[i]})),skills:{power:13,control:15,curve:11,spin:11}};
const ids=(process.env.QA_COURSE??'zephyr-crown,mycelium-deep,meridian-works,verdigris-basin').split(',');
try{
 for(const id of ids){
  const course=await loadCourse(id);
  assert.equal(course.holes.length,18);
  const [start,end]=(process.env.QA_RANGE??'1:18').split(':').map(Number);
  const screens=Array.from({length:end-start+1},(_,i)=>[start+i,false]);
  if(start<=9&&end>=9)screens.push([9,true]);
  for(const [number,mobile] of (process.env.QA_QUICK==='1'?[[1,false],[9,true],[18,false]]:screens)){
   const context=await browser.newContext({viewport:mobile?{width:412,height:850}:{width:1440,height:840},isMobile:mobile,hasTouch:mobile});
   const errors=[],page=await context.newPage();
   page.setDefaultTimeout(75000);
   page.on('pageerror',e=>errors.push(String(e)));
   page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
   await context.route(url=>![origin,api].includes(url.origin)&&!['data:','blob:'].includes(url.protocol),r=>r.abort());
   const career={golfer,introPlayed:true,bank:0};
   if(number!==1)career.round={courseId:id,number,ball:course.holes[number-1].tee,count:1,length:18,season:17,elapsed:0,
    results:course.holes.slice(0,number-1).map(h=>holeResult(h,h.par,0))};
   await page.addInitScript(({career,id})=>{
    localStorage.setItem('agm.career',JSON.stringify(career));
    localStorage.setItem('agm.playerName','Creative Course QA');
    localStorage.setItem('agm.mute','true');
    if(career.round)localStorage.setItem('agm.solo-course',JSON.stringify(id));
   },{career,id});
   await page.goto(address);
   await page.waitForFunction(()=>document.querySelector('#main-menu').open&&!document.querySelector('#course-loading').open);
   if(!career.round){
    await page.locator('#menu-courses').click();
    await page.getByRole('region',{name:'Creative Courses'}).getByRole('button',{name:new RegExp(course.name,'i')}).click();
   }
   await page.waitForFunction(name=>document.querySelector('#course-title').textContent===name&&!document.querySelector('#course-loading').open,course.name);
   assert.equal(await page.locator('#round-length').inputValue(),'18');
   await page.locator('#menu-single').click();
   await page.waitForFunction(()=>!document.querySelector('#skip-fly').hidden||document.body.dataset.state==='plan');
   if(await page.locator('#skip-fly').isVisible())await page.locator('#skip-fly').click();
   await page.waitForFunction(()=>document.body.dataset.state==='plan');
   assert.equal((await page.locator('#hole-card').textContent()).trim(),String(number).padStart(2,'0'));
   assert.equal(await page.locator('#fatal').isHidden(),true,await page.locator('#fatal').textContent());
   await page.waitForFunction(id=>document.querySelector('#scene').dataset.creativeVenue===id,id);
   const tris=Number(await page.locator('#scene').getAttribute(id==='ragnarok'?'data-ragnarok-mesh-triangles':'data-parade-mesh-triangles'));
   assert(tris>=800&&tris<=300000,tris+' scenery triangles');
   assert.equal(await page.locator('#scene').evaluate(c=>c.getContext('webgl2').getError()),0);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   await page.screenshot({path:out+'/'+id+'-'+String(number).padStart(2,'0')+(mobile?'-mobile':'')+'.png'});
   if(process.env.AGM_FLYOVER==='1'&&!mobile&&[1,8,11,18].includes(number)){
    await page.locator('#replay-fly').click();
    await page.waitForFunction(()=>document.body.dataset.state==='fly');
    await page.waitForTimeout(1650);
    await page.screenshot({path:out+'/'+id+'-flyover-'+String(number).padStart(2,'0')+'.png'});
    if(await page.locator('#skip-fly').isVisible())await page.locator('#skip-fly').click();
    await page.waitForFunction(()=>document.body.dataset.state==='plan');
   }
   if(number===1&&process.env.QA_NO_SHOT!=='1'){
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
   console.log(course.name+' '+number+' · '+(mobile?'mobile':'desktop')+(number===1?(process.env.QA_NO_SHOT==='1'?' · tee rendered':' · stroke completed'):' · save resumed'));
   await context.close();
  }
 }
}finally{await browser.close();}
