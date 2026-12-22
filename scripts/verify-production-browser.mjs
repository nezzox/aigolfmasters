/** Browser release gate: the generated index and game module graph, never the graphics lab. */
import assert from 'node:assert/strict';
import {createServer as http} from 'node:http';
import {mkdir,readFile,stat} from 'node:fs/promises';
import {extname,resolve,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createServer as multiplayer} from '../server/index.mjs';
import {loadCourse,selectHole} from '../course.mjs';
import {simulate} from '../golf.mjs';

const root=resolve(process.env.BROWSER_SMOKE_ROOT??fileURLToPath(new URL('../',import.meta.url)));
const only=process.env.BROWSER_SMOKE_ONLY;
const mod=process.env.PLAYWRIGHT_MODULE;
const {chromium}=await import(mod?pathToFileURL(mod).href:'playwright');
const timeout=Number(process.env.BROWSER_SMOKE_TIMEOUT_MS??90000);
const out=process.env.BROWSER_SMOKE_SCREENSHOTS;
if(out)await mkdir(out,{recursive:true});
const mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css',
 '.json':'application/json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml',
 '.mp4':'video/mp4','.webm':'video/webm','.wasm':'application/wasm','.glb':'model/gltf-binary'};
const files=http(async(req,res)=>{
 try{
  const path=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
  let name=resolve(root,'.'+path);
  assert(name===root||name.startsWith(root+sep));
  if((await stat(name)).isDirectory())name=resolve(name,'index.html');
  res.setHeader('content-type',mime[extname(name)]??'application/octet-stream');
  res.end(await readFile(name));
 }catch{res.writeHead(404);res.end();}
});
async function listen(server){
 await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});
 return 'http://127.0.0.1:'+server.address().port;
}
const origin=await listen(files),api=multiplayer({origins:[origin]}),apiOrigin=await listen(api);
const rendererArgs=process.env.SOFTWARE_WEBGL==='1'
 ?['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']
 :['--enable-gpu','--use-gl=angle','--use-angle=gl','--ozone-platform=headless'];
let browser;
const errors=[],requests=[];
const ready=page=>page.waitForFunction(()=>document.querySelector('#main-menu')?.open&&!document.querySelector('#course-loading')?.open,{},{timeout});
const shotPlan=page=>page.waitForFunction(()=>document.querySelector('#view-label')?.textContent.includes('AT THE BALL'),{},{timeout});
const svgBox=(selector,page)=>page.locator(selector).evaluate(node=>{
 const r=node.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height};
});
async function layout(page,selector){
 const rect=await svgBox(selector,page),size=page.viewportSize();
 assert.ok(rect.width>0&&rect.height>0&&rect.left>=-1&&rect.right<=size.width+1,
  'Control exceeds page width: '+selector+' '+JSON.stringify(rect));
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
}
async function renderShotImage(page,name){
 if(out)await page.screenshot({path:resolve(out,name+'.png')});
}
async function seeded(name,viewport,{isMobile=false,markBall=false,bank=720}={}){
 const context=await browser.newContext({viewport,isMobile,hasTouch:isMobile,acceptDownloads:true});
 const page=await context.newPage();
 page.setDefaultTimeout(timeout);
 page.on('pageerror',error=>errors.push(`${name}: ${error}`));
 page.on('response',response=>{if(response.status()>=400)requests.push(`${name}: ${response.status()} ${response.url()}`);});
 await context.route(request=>!request.href.startsWith(origin)&&!request.href.startsWith(apiOrigin)&&request.protocol!=='data:'&&request.protocol!=='blob:',route=>route.abort());
 await page.addInitScript(({testName,localBank,mark})=>{
  localStorage.setItem('agm.playerName',testName);
  localStorage.setItem('agm.mute','true');
  if(!localStorage.getItem('agm.player')){
   localStorage.setItem('agm.careerIntroPlayed','true');
   localStorage.setItem('agm.player',JSON.stringify({skills:{power:13,control:13,curve:12,spin:12},
    parts:Array.from({length:4},()=>({model:0,color:'#d8d2c2'}))}));
   localStorage.setItem('agm.bank',JSON.stringify(localBank));
  }
  window.qa={stages:[],commits:[],phase:[],rendered:false};
  const attach=()=>{
   const loader=document.querySelector('#course-loading'),view=document.querySelector('#view-label');
   if(loader)new MutationObserver(()=>{
    const p=loader.querySelector('progress');
    const stage=[loader.open,p.value,loader.querySelector('p').textContent];
    if(JSON.stringify(stage)!==JSON.stringify(qa.stages.at(-1)))qa.stages.push(stage);
   }).observe(loader,{attributes:true,childList:true,subtree:true,characterData:true});
   if(view)new MutationObserver(()=>{
    const text=view.textContent;if(text!==qa.phase.at(-1))qa.phase.push(text);
   }).observe(view,{childList:true,characterData:true,subtree:true});
  };
  addEventListener('DOMContentLoaded',attach,{once:true});
  const send=Worker.prototype.postMessage;
  Worker.prototype.postMessage=function(payload,...rest){
   if(payload?.kind==='committed'&&payload.spec)qa.commits.push(structuredClone(payload));
   return send.call(this,payload,...rest);
  };
  if(mark){
   // Test-only color marker through the *actual* shade/depth pass. This does
   // not move the camera/ball or bypass its depth test. The desktop shot
   // and MP contexts use the unmodified shader.
   const src=WebGL2RenderingContext.prototype.shaderSource;
   WebGL2RenderingContext.prototype.shaderSource=function(shader,text){
    if(text.includes('skyPass>.5')&&text.includes('golfBallTint')){
     text=text.replace('void main(){','void main(){if(skyPass<.5 && material==11){outColor=vec4(1.,0.,1.,1.);return;}');
     qa.rendered=true;
    }
    return src.call(this,shader,text);
   };
  }
 },{testName:name,mark:markBall,localBank:bank});
 await page.goto(origin+'/?mpPort='+new URL(apiOrigin).port);
 await ready(page);
 const status=await page.locator('#fatal').textContent();
 assert.equal(status,'','Fatal game startup status: '+status);
 return {page,context};
}
async function selectCourse(page,name){
 await page.locator('#menu-courses').click();
 const option=page.locator('.course-option').filter({hasText:name});
 const alreadySelected=await option.getAttribute('aria-current')==='true';
 await option.click();
 await page.waitForFunction(()=>!document.querySelector('#course-loading').open&&document.querySelector('#menu-panel-courses').hidden,{},{timeout});
 const stages=await page.evaluate(()=>qa.stages);
 if(!alreadySelected)assert.ok(stages.some(([open,value,text])=>open&&value>=35&&/terrain/.test(text)),JSON.stringify(stages));
}
async function begin(page){
 await page.locator('#menu-single').click();
 await page.waitForFunction(()=>!document.querySelector('#skip-fly').hidden||document.querySelector('#view-label').textContent.includes('AT THE BALL'),{},{timeout});
 if(await page.locator('#skip-fly').isVisible())await page.locator('#skip-fly').click();
 await shotPlan(page);
}
try{
 browser=await chromium.launch({headless:true,args:rendererArgs});
 if(!only){
 const {page,context}=await seeded('Release Tester',{width:1110,height:700});
 const version=await page.locator('meta[name=agm-build]').getAttribute('content');
 assert.equal(version,JSON.parse(await readFile(resolve(root,'version.json'),'utf8')).build);
 const loaded=await page.evaluate(()=>performance.getEntriesByType('resource').map(e=>e.name));
 assert(loaded.some(url=>url.includes('/releases/'+version+'/app.mjs')));
 assert(!loaded.some(url=>new URL(url).pathname.startsWith('/golf-render-lab/scene.mjs')));
 await layout(page,'#menu-single');
 assert((await page.evaluate(()=>qa.stages)).some(([open,value])=>open&&value>=45));
 await begin(page);
 await renderShotImage(page,'desktop-tee');
 await layout(page,'#swing');
 await page.locator('#map').focus();
 for(let i=0;i<34;i++)await page.keyboard.press('ArrowUp');
 await page.locator('#swing').click();
 await page.waitForFunction(()=>qa.commits.length===1,{},{timeout});
 await page.waitForFunction(()=>qa.phase.some(s=>s.includes('BALL CAM')),{},{timeout});
 await shotPlan(page);
 const finish=page.locator('#shot-distance');
 assert.match(await finish.locator('.shot-total').textContent(),/^\d+(?:\.\d+)? m$/);
 assert.match(await finish.locator('.shot-deviation').textContent(),/^\d[\d,.]*% off plan$/);
 assert.equal(await finish.locator(':scope > *').count(),2);
 await finish.evaluate(node=>Promise.all(node.getAnimations().map(anim=>anim.finished)));
 await renderShotImage(page,'desktop-shot-finish');
 const [intent]=await page.evaluate(()=>qa.commits);
 await loadCourse(intent.course,{fetchFile:async u=>new Response(await readFile(u))});
 selectHole(intent.hole,intent.course);
 const model=simulate(intent.spec);
 const save=await page.evaluate(()=>JSON.parse(localStorage.getItem('agm.career')));
 assert.equal(save.round.count,['water','out'].includes(model.result)?2:1);
 assert.ok(Math.hypot(model.end[0]-save.round.ball[0],model.end[1]-save.round.ball[1])<1e-6,
  'Saved ball position differs from the original shot simulator');
 assert.equal(await page.locator('#course-loading').isVisible(),false);
 await page.locator('#open-menu').click();
 const got=page.waitForEvent('download');await page.locator('#export-career').click();
 const download=await got;
 const bytes=await readFile(await download.path()),exported=JSON.parse(bytes);
 assert.equal(exported.career.bank,save.bank);
 assert.deepEqual(exported.career.round.ball,save.round.ball);
 await context.close();
 console.log('Production index:',version,'| settled original-physics stroke:',model.result,save.round.ball);

 const fresh=await seeded('Import Tester',{width:1110,height:700},{bank:30});
 const f=fresh.page, file={name:download.suggestedFilename(),mimeType:'application/json',buffer:bytes};
 f.once('dialog',d=>d.dismiss());
 await f.locator('#career-file').setInputFiles(file);
 await f.waitForFunction(()=>document.querySelector('#career-status').textContent.includes('cancelled'));
 assert.equal(await f.evaluate(()=>localStorage.getItem('agm.bank')),'30');
 f.once('dialog',d=>d.accept());
 const reloaded=f.waitForEvent('framenavigated',{predicate:frame=>frame===f.mainFrame()});
 await f.locator('#career-file').setInputFiles(file);await reloaded;await ready(f);
 const imported=await f.evaluate(()=>({career:JSON.parse(localStorage.getItem('agm.career')),backup:JSON.parse(localStorage.getItem('agm.careerImportBackup'))}));
 assert.deepEqual(imported.career.round.ball,save.round.ball);
 assert.equal(imported.career.bank,save.bank);
 assert.equal(imported.backup?.previous?.bank,'30');
 await begin(f);
 assert.equal(await f.locator('#course-loading').isVisible(),false);
 await fresh.context.close();
 console.log('Portable career: actual download, safe cancel, import/backup, reload and resume.');

 }
 if(!only||only==='mobile'){
 const phone=await seeded('Mobile Tester',{width:390,height:844},{isMobile:true,markBall:true});
 const m=phone.page;
 await selectCourse(m,'Prestwick');
 await begin(m);
 await layout(m,'#swing');
 await m.waitForFunction(()=>qa.rendered);
 {
  const screen=async(name)=>m.screenshot(out?{path:resolve(out,name+'.png')}:{});
  const count=async shot=>m.evaluate(async b64=>{
   const data=await fetch('data:image/png;base64,'+b64).then(r=>r.blob()),image=await createImageBitmap(data);
   const cv=new OffscreenCanvas(image.width,image.height),ctx=cv.getContext('2d');ctx.drawImage(image,0,0);
   let count=0;const {data:raw}=ctx.getImageData(0,0,cv.width,cv.height);
   for(let i=0;i<raw.length;i+=4)if(raw[i]>235&&raw[i+1]<38&&raw[i+2]>235)count++;
   return count;
  },shot.toString('base64'));
  const visible=await count(await screen('mobile-prestwick-hud'));
  // Cross-check whether obstruction is 3D geometry or an overlapping HUD.
  const hide=await m.addStyleTag({content:'.game-shell > :not(#scene){visibility:hidden!important}'});
  const clear=await count(await screen('mobile-prestwick-ball-clearance'));
  await hide.evaluate(n=>n.remove());
  assert.ok(clear>=2,'House or terrain occludes the depth-tested Railway #1 ball');
  assert.ok(visible>=2,'Portrait HUD obscures the depth-tested Railway #1 ball');
  console.log('Prestwick mobile: bright ball pixels in real HUD and mask:',visible,clear);
 }
 await phone.context.close();
 }

 if(process.env.SKIP_BROWSER_MULTIPLAYER!=='1'&&!only){
  const host=await seeded('Browser Host',{width:950,height:660}),guest=await seeded('Browser Guest',{width:700,height:720});
  const a=host.page,b=guest.page;
  await a.locator('#menu-multiplayer').click();await a.locator('#mp-create').click();
  await a.locator('#mp-lobby').waitFor();
  const code=await a.locator('#mp-lobby-code').textContent();assert.match(code,/^[A-Z0-9]{6}$/);
  await b.locator('#menu-multiplayer').click();await b.locator('#mp-code-input').fill(code);await b.locator('#mp-join').click();
  await b.locator('#mp-lobby').waitFor();
  await a.locator('#mp-players').getByText('Browser Guest',{exact:false}).first().waitFor();
  await b.reload();await b.locator('#mp-lobby').waitFor();
  await b.waitForFunction(code=>document.querySelector('#mp-lobby-code').textContent===code,code,{timeout});
  await a.locator('#mp-start').click();
  for(const p of [a,b]){
   await p.waitForFunction(()=>!document.querySelector('#skip-fly').hidden||document.querySelector('#view-label').textContent.includes('AT THE BALL'),{},{timeout});
   if(await p.locator('#skip-fly').isVisible())await p.locator('#skip-fly').click();
   if(await p.locator('#hole-goal-dialog').isVisible())
    await p.locator('#hole-goal-dialog button').click();
   await shotPlan(p);
  }
  await a.locator('#mp-roster').getByRole('row').first().waitFor();
  await layout(a,'#mp-player-list');
  await renderShotImage(a,'desktop-multiplayer-leaderboard');
  await host.context.close();await guest.context.close();
  console.log('Local multiplayer: create, join, refresh/reclaim, both clients started and planning.');
 }
 if(only==='chat'){
  const host=await seeded('Chat Host',{width:1280,height:900});
  const guest=await seeded('Chat Guest',{width:390,height:844},{isMobile:true});
  const a=host.page,b=guest.page;
  assert.equal(await a.locator('#mp-chat-toggle').isVisible(),false,'Chat is absent outside a live round');
  await a.locator('#menu-multiplayer').click();await a.locator('#mp-create').click();
  await a.waitForFunction(()=>/^[A-Z0-9]{6}$/.test(document.querySelector('#mp-lobby-code').textContent));
  const code=await a.locator('#mp-lobby-code').textContent();
  await b.locator('#menu-multiplayer').click();await b.locator('#mp-code-input').fill(code);await b.locator('#mp-join').click();
  await a.locator('#mp-players').getByText('Chat Guest',{exact:false}).first().waitFor();
  await a.locator('#mp-start').click();
  async function plan(p){
   await p.waitForFunction(()=>!document.querySelector('#skip-fly').hidden||document.querySelector('#view-label').textContent.includes('AT THE BALL'),{},{timeout});
   if(await p.locator('#skip-fly').isVisible())await p.locator('#skip-fly').click();
   await shotPlan(p);
   if(await p.locator('#hole-goal-dialog').isVisible())await p.locator('#hole-goal-dialog button').click();
   await p.locator('#shot-planner').waitFor();
  }
  await Promise.all([plan(a),plan(b)]);
  async function chatLayout(p,open=false){
   const roster=await svgBox('#mp-player-list',p),toggle=await svgBox('#mp-chat-toggle',p);
   assert.ok(toggle.top>=roster.bottom&&toggle.top-roster.bottom<=12&&Math.abs(toggle.left-roster.left)<=1,
    'The chat toggle sits directly below the left-hand player standings');
   if(open){
    await layout(p,'#mp-chat');
    const panel=await svgBox('#mp-chat',p),planner=await svgBox('#shot-planner',p);
    assert.ok(panel.top>=toggle.bottom&&Math.abs(panel.left-toggle.left)<=1,'The chat panel opens directly below the button');
    assert.ok(panel.right+4<=planner.left||panel.bottom+4<=planner.top,
     'The open chat cannot cover the planner: '+JSON.stringify({panel,planner,viewport:p.viewportSize()}));
    assert.equal(await p.locator('#map').evaluate(node=>{
     const r=node.getBoundingClientRect();return document.elementFromPoint(r.left+r.width/2,r.top+20)===node;
    }),true,'The minimap is still visible and interactive');
    if(p.viewportSize().height>=570&&await p.locator("#mp-chat ol li").count()>=2){
     const rows=await svgBox('#mp-chat [role=log]',p);
     assert.ok(rows.height>=32,'The chat transcript stays readable on compact screens');
    }
    assert.equal(await p.locator('#mp-chat input').evaluate(node=>{
     const r=node.getBoundingClientRect();return document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)===node;
    }),true,'The composer must stay directly interactive');
   }
  }
  for(const p of [a,b])await chatLayout(p);
  const mapBefore=await svgBox('#map',a);
  await a.locator('#mp-chat-toggle').click();
  assert.deepEqual(await svgBox('#map',a),mapBefore,'Opening desktop chat does not resize or move aim');
  await chatLayout(a,true);
  const input=p=>p.getByRole('textbox',{name:'Chat message',exact:true});
  const message='Snygg putt! 🏌️';
  await input(a).fill(message);await input(a).press('Enter');
  const aLog=a.getByRole('log',{name:'Round messages'}),bLog=b.getByRole('log',{name:'Round messages'});
  await aLog.getByText(message,{exact:true}).waitFor();
  await b.getByRole('button',{name:'Round chat, 1 unread'}).waitFor();
  await b.locator('#mp-chat-toggle').click();
  assert.equal(await bLog.getByText('Chat Host',{exact:true}).count(),1);
  assert.equal(await bLog.getByText(message,{exact:true}).count(),1);
  await chatLayout(b,true);
  await input(b).fill('Tack!');await b.getByRole('button',{name:'Send',exact:true}).click();
  await aLog.getByText('Tack!',{exact:true}).waitFor();
  await bLog.getByText('Tack!',{exact:true}).waitFor();
  await renderShotImage(a,'round-chat-desktop');
  await renderShotImage(b,'round-chat-mobile');
  for(const [w,h] of [[1280,720],[1024,576],[800,640],[667,375]]){
   await a.setViewportSize({width:w,height:h});
   await a.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   await chatLayout(a,true);
   await renderShotImage(a,'round-chat-'+w+'x'+h);
  }
  await b.setViewportSize({width:360,height:640});
  await b.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await chatLayout(b,true);
  await renderShotImage(b,'round-chat-mobile-compact');
  await a.setViewportSize({width:1280,height:900});
  await b.setViewportSize({width:390,height:844});
  assert.equal(await a.locator('#strokes').textContent(),'0','Typing and sending do not hit a stroke');
  for(const p of [a,b]){
   await input(p).press('Escape');
   assert.equal(await p.locator('#mp-chat').isVisible(),false);
   assert.equal(await p.locator('#mp-chat-toggle').evaluate(node=>node===document.activeElement),true);
   await p.locator('#map').focus();await p.keyboard.press('ArrowUp');await p.locator('#swing').click();
  }
  await a.waitForFunction(()=>document.querySelector('#mp-turn-status').textContent.includes('Replay'));
  await a.locator('#mp-chat-toggle').click();
  await renderShotImage(a,'round-chat-replay');
  const raw='Bra slag! <b>next hole</b>';
  await input(a).fill(raw);await input(a).press('Enter');
  await b.getByRole('button',{name:'Round chat, 1 unread'}).waitFor();
  await b.locator('#mp-chat-toggle').click();
  await bLog.getByText(raw,{exact:true}).waitFor();
  assert.equal(await bLog.locator('b').count(),0,'Markup is literal text');
  await host.context.close();await guest.context.close();
  console.log('Round chat: two authenticated browser players, desktop/phone placement, bidirectional messages, plain text, unread and Escape, left of the planner, usable minimap, and replay chat.');
 }

 if(!only||only==='workshop'){
 const {page,context}=await seeded('Workshop Fixture',{width:1110,height:840});
 const portrait=page.locator('#portrait');
 await page.locator('#menu-edit-golfer').click();
 await page.waitForFunction(()=>{const d=document.querySelector('#portrait').dataset;return d.style==='anime'&&d.robotRenderer==='blender';});
 await layout(page,'#portrait');
 const before=await portrait.screenshot(out?{path:resolve(out,'workshop-robot.png')}:{});
 await portrait.focus();await page.keyboard.press('ArrowRight');await page.keyboard.press('ArrowRight');
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 assert.notDeepEqual(await portrait.screenshot(),before,'Keyboard rotation changes the workshop portrait');
 await page.locator('#portrait-zoom').click();
 assert.equal(await page.locator('#portrait-zoom').getAttribute('aria-pressed'),'true');
 await portrait.screenshot(out?{path:resolve(out,'workshop-face.png')}:{});
 await page.locator('#portrait-zoom').click();
 const paintBefore=await portrait.screenshot();
 await page.locator('#color-2').evaluate(input=>{input.value='#b84e49';input.dispatchEvent(new Event('input',{bubbles:true}));});
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 const saved=await portrait.screenshot(out?{path:resolve(out,'workshop-painted-robot.png')}:{});
 assert.notDeepEqual(saved,paintBefore,'Changing paint updates the native armor in the workshop');
 assert.equal(await portrait.evaluate(c=>c.getContext('webgl2').getError()),0);
 await page.locator('#start').click();await ready(page);await begin(page);
 await page.waitForFunction(()=>{const d=document.querySelector('#scene').dataset;return d.style==='anime'&&d.robotRenderer==='blender';});
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('agm.player')).parts[2].color),'#b84e49');
 assert.equal(await page.locator('#scene').evaluate(c=>c.getContext('webgl2').getError()),0);
 await renderShotImage(page,'workshop-robot-on-course');
 await context.close();
 console.log('Workshop: same native anime armor in portrait and game; rotate, zoom, change paint, save and start round.');
 }

 if(only==='native'||process.env.BROWSER_SMOKE_NATIVE==='1'){
  for(const [course,id] of [['Bethpage','12677394'],['St Andrews','links:1:5:6']]){
   const fixture=await seeded('Scenery Fixture',{width:1110,height:700});
   const p=fixture.page;
   await selectCourse(p,course);
   await begin(p);
   await p.waitForFunction(()=>document.querySelector('#scene').dataset.sceneryMode==='blender',{},{timeout});
   await p.waitForFunction(()=>{const d=document.querySelector('#scene').dataset;return d.robotRenderer==='blender'&&d.blenderSward==='true';},{},{timeout});
   assert.equal(await p.locator('#scene').evaluate(c=>c.getContext('webgl2').isContextLost()),false);
   const ids=(await p.locator('#scene').getAttribute('data-blender-trees'))?.split(',');
   assert.ok(ids?.includes(id),course+' #1 does not display its exact physics tree '+id);
   await renderShotImage(p,'native-'+course.toLowerCase().replaceAll(' ','-'));
   await fixture.context.close();
   console.log(course+' #1: native mesh visible for the exact original collision tree '+id);
  }
 }
 assert.deepEqual(errors,[]);
 assert.deepEqual(requests,[]);
}finally{
 await browser?.close();
 await Promise.all([new Promise(ok=>files.close(ok)),new Promise(ok=>api.close(ok))]);
}
