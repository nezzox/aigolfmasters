import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {createSakuraCourse} from '../courses/sakura-valley.mjs';
import {holeResult} from '../round.mjs';
import {fixedRobotModels} from '../robot-face.mjs';
import {defaultRobotColors} from '../robot3d.mjs';

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE).href:'playwright');
const origin=process.env.SAKURA_URL??'http://127.0.0.1:8811/?mpPort=8812';
const out=process.env.SAKURA_SCREENSHOTS??'/tmp/agm-sakura-screens';
await mkdir(out,{recursive:true});
const errors=[];
const browser=await chromium.launch({headless:true,args:['--enable-gpu','--use-gl=angle','--use-angle=gl','--ozone-platform=headless']});
const golfer={parts:fixedRobotModels.map((model,i)=>({model,color:defaultRobotColors[i]})),skills:{power:13,control:15,curve:11,spin:11}};
const c=createSakuraCourse({id:'sakura-valley'}),timeout=60000;
try{
 for(const [number,mobile] of [[1,false],[3,true],[16,false],[18,false]]){
  const ctx=await browser.newContext({viewport:mobile?{width:412,height:850}:{width:1600,height:900},isMobile:mobile,hasTouch:mobile});
  const page=await ctx.newPage();
  page.setDefaultTimeout(timeout);
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
  const h=c.holes[number-1],career={golfer,introPlayed:true,bank:0};
  if(number>1)career.round={courseId:c.id,number,ball:h.tee,count:1,length:18,season:17,elapsed:0,
   results:c.holes.slice(0,number-1).map(prev=>holeResult(prev,prev.par,0))};
  await page.addInitScript(career=>{
   localStorage.setItem('agm.career',JSON.stringify(career));
   localStorage.setItem('agm.playerName','Sakura QA');
   localStorage.setItem('agm.mute','true');
  },career);
  await page.goto(origin);
  await page.waitForFunction(()=>document.querySelector('#main-menu').open&&!document.querySelector('#course-loading').open,{},{timeout});
  assert.ok(await page.locator('#fatal').isHidden());
  await page.locator('#menu-courses').click();
  const choice=page.getByRole('button',{name:/CREATIVE.*18 HOLES.*Sakura Valley/i});
  await choice.click();
  await page.waitForFunction(()=>document.querySelector('#course-title').textContent==='Sakura Valley'&&!document.querySelector('#course-loading').open,{},{timeout});
  await page.locator('#menu-single').click();
  await page.waitForFunction(()=>!document.querySelector('#skip-fly').hidden||document.body.dataset.state==='plan',{},{timeout});
  if(await page.locator('#skip-fly').isVisible())await page.locator('#skip-fly').click();
  await page.waitForFunction(()=>document.body.dataset.state==='plan',{},{timeout});
  assert.equal((await page.locator('#hole-card').textContent()).trim(),String(number).padStart(2,'0'));
  assert.equal(await page.locator('#scene').evaluate(c=>c.getContext('webgl2').getError()),0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  const capture=await page.screenshot({path:out+'/Sakura-Valley-'+number+(mobile?'-mobile':'')+'.png'});
  if(number===1){
   const pink=await page.evaluate(async png=>{
    const im=new Image();im.src='data:image/png;base64,'+png;await im.decode();
    const canvas=document.createElement('canvas');canvas.width=im.width;canvas.height=im.height;
    const ctx=canvas.getContext('2d');ctx.drawImage(im,0,0);
    const pixels=ctx.getImageData(0,175,1050,205).data;
    let petals=0;
    for(let i=0;i<pixels.length;i+=4)if(pixels[i]>105&&pixels[i]-pixels[i+1]>45&&pixels[i+2]-pixels[i+1]>20)petals++;
    return petals;
   },capture.toString('base64'));
   assert.ok(pink>2100,'The scene shader washed out the cherry blossom color: '+pink);
  }
  if(number===1){
   await page.locator('#map').focus();
   for(let i=0;i<18;i++)await page.keyboard.press('ArrowUp');
   await page.locator('#swing').click();
   await page.waitForFunction(()=>document.body.dataset.state==='plan'&&JSON.parse(localStorage.getItem('agm.career')).round?.count>=1,{},{timeout});
  }
  console.log('Sakura Valley '+number+': WebGL, '+(mobile?'mobile':'desktop')+(number===1?', actual shot saved':''));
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
  const a=await lobby(host,'Sakura Host');
  const b=await lobby(guest,'Sakura Guest');
  await a.locator('#mp-course').click();
  await a.getByRole('button',{name:/Sakura Valley/}).click();
  await a.locator('#mp-length').selectOption('18');
  await a.locator('#mp-create').click();
  await a.locator('#mp-lobby').waitFor();
  const code=(await a.locator('#mp-lobby-code').textContent()).trim();
  assert.match(code,/^[A-Z0-9]{6}$/);
  await b.locator('#mp-code-input').fill(code);
  await b.locator('#mp-join').click();
  await b.locator('#mp-lobby').waitFor();
  await a.locator('#mp-players').getByText('Sakura Guest',{exact:false}).first().waitFor();
  await a.locator('#mp-start').click();
  for(const p of [a,b]){
   await p.waitForFunction(()=>!document.querySelector('#skip-fly').hidden||document.querySelector('#view-label').textContent.includes('AT THE BALL'),{},{timeout});
   if(await p.locator('#skip-fly').isVisible())await p.locator('#skip-fly').click();
   if(await p.locator('#hole-goal-dialog').isVisible())await p.locator('#hole-goal-dialog button').click();
   assert.equal(await p.locator('#course-title').textContent(),'Sakura Valley');
   await p.waitForFunction(()=>document.querySelector('#view-label').textContent.includes('AT THE BALL'),{},{timeout});
  }
  console.log('Sakura Valley multiplayer: two browser clients started the same local 18-hole room');
 }finally{await host.close();await guest.close();}
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
