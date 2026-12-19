import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE).href:'playwright');
const main=process.env.QA_PAGE??'http://127.0.0.1:8866/?mpPort=8867',origin=new URL(main).origin;
const api='http://127.0.0.1:'+new URL(main).searchParams.get('mpPort');
const browser=await chromium.launch({headless:true,args:['--enable-gpu','--use-gl=angle','--use-angle=gl','--ozone-platform=headless']});
try {
 const golfer={parts:[8,17,3,11].map(model=>({model,color:'#d8d2c2'})),skills:{power:13,control:15,curve:11,spin:11}};
 const pageSetup=async(kind,seat)=>{
  const page=await browser.newPage({viewport:{width:1280,height:800}});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));page.setDefaultTimeout(45000);
  await page.addInitScript(({golfer,kind,seat})=>{
   localStorage.setItem('agm.playerName','Course Reload QA');localStorage.setItem('agm.mute','true');
   if(!localStorage.getItem('agm.career'))localStorage.setItem('agm.career', JSON.stringify({introPlayed:true,bank:205,golfer}));
   if(kind==='mp')sessionStorage.setItem('agm.multiplayer.v23',JSON.stringify(seat));
   window.courseLoadingTitles=[];
   const spy=new MutationObserver(()=>{
    const dialog=document.querySelector('#course-loading');const title=dialog?.open&&dialog.querySelector('h2')?.textContent;
    if(title&&!window.courseLoadingTitles.includes(title))window.courseLoadingTitles.push(title);
   });spy.observe(document,{subtree:true,childList:true,attributes:true,characterData:true,attributeFilter:['open']});
  },{golfer,kind,seat});
  await page.goto(main,{waitUntil:'domcontentloaded'});
  assert.equal(await page.locator('meta[name=agm-build]').getAttribute('content'),'true-courses-79.5');
  return {page,errors};
 };
 const loaded=p=>p.waitForFunction(()=>document.querySelector('#main-menu').open&&!document.querySelector('#course-loading').open);
 const {page,errors}=await pageSetup();
 await loaded(page);
 await page.locator('#menu-courses').click();
 await page.getByRole('region',{name:'Creative Courses'}).getByRole('button',{name:/Skyfoundry Championship/}).click();
 await page.waitForFunction(()=>document.querySelector('#round-course-name').textContent==='Skyfoundry Championship'&&!document.querySelector('#course-loading').open);
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('agm.solo-course'))),'skyfoundry-championship');
 await page.reload();await loaded(page);
 assert.equal(await page.locator('#round-course-name').textContent(),'Skyfoundry Championship');
 assert.deepEqual(await page.evaluate(()=>window.courseLoadingTitles),['Skyfoundry Championship']);
 // Simulate upgrading from an earlier build with only a saved third-six round.
 await page.evaluate(async()=>{
  localStorage.removeItem('agm.solo-course');
  const {loadCourse}=await import('/releases/true-courses-79.5/course.mjs');
  const {holeResult}=await import('/releases/true-courses-79.5/round.mjs');
  const c=await loadCourse('north-pole-open');
  const round={courseId:c.id,number:14,firstHole:13,length:6,count:0,ball:c.holes[13].tee,results:[holeResult(c.holes[12],4)],season:42,elapsed:100};
  const career=JSON.parse(localStorage.getItem('agm.career'));
  localStorage.setItem('agm.career',JSON.stringify({...career,round,rounds:{[c.id]:round}}));
 });
 await page.reload();await loaded(page);
 assert.deepEqual(await page.evaluate(()=>window.courseLoadingTitles),['North Pole Open']);
 await page.locator('#menu-single').click();
 await page.locator('#skip-fly:visible').or(page.locator('#shot-planner:visible')).first().waitFor();
 assert.equal(Number(await page.locator('#hole-card').textContent()),14);
 assert.deepEqual(errors,[]);
 console.log('Selected Skyfoundry reloads without a round; older North Pole checkpoint resumes hole 14.');
 await page.close();
 // Existing room uses a neutral boot title, then resumes the course on its server.
 const post=async(path,body,token)=>{
  const r=await fetch(api+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)});
  const data=await r.json();assert(r.ok,JSON.stringify(data));return data;
 };
 const host=await post('/api/create',{courseId:'skyfoundry-championship',length:6,player:{...golfer,name:'Reload Host'}});
 const guest=await post('/api/join',{code:host.code,supportsCourses:true,player:{...golfer,name:'Reload Guest'}});
 try{
  await post('/api/command',{code:host.code,action:'start'},host.token);
  const {page:mp,errors}=await pageSetup('mp',{code:host.code,token:host.token,playerId:host.playerId,legacy:false});
  await mp.waitForFunction(()=>document.querySelector('#course-title').textContent==='Skyfoundry Championship'&&!document.querySelector('#course-loading').open);
  const titles=await mp.evaluate(()=>window.courseLoadingTitles);
  assert.equal(titles[0],'Resuming multiplayer');
  assert(!titles.some(t=>t.includes('St Andrews')),JSON.stringify(titles));
  assert.deepEqual(errors,[]);
  console.log('Existing Skyfoundry room reconnects, and never shows St Andrews in the loader.');
  await mp.close();
 }finally{
  for(const s of [guest,host])await post('/api/command',{code:s.code,action:'leave'},s.token);
 }
}finally{await browser.close();}
