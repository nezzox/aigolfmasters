import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE).href:'playwright');
const url=process.env.AGM_CLUB_QA_URL||'http://127.0.0.1:8815/?mpPort=8816',out=process.env.AGM_CLUB_SCREENSHOTS||'/tmp/agm-club-screens';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--enable-gpu','--use-gl=angle','--use-angle=gl','--ozone-platform=headless']});
try {
 for(const [suffix,viewport] of Object.entries({desktop:{width:1280,height:800},mobile:{width:393,height:852}})){
  const context=await browser.newContext({viewport,isMobile:suffix==='mobile',hasTouch:suffix==='mobile'});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',err=>errors.push(String(err)));
  await page.addInitScript(()=>{
   localStorage.setItem('agm.playerName','Fitting QA');localStorage.setItem('agm.mute','true');
   localStorage.setItem('agm.career', JSON.stringify({
    golfer:{parts:Array.from({length:4},()=>({model:0,color:'#d8d2c2'})),skills:{power:13,control:13,curve:12,spin:12}},
    equipment:{owned:['ball-away/driver'],bag:['ball-away/driver']},bank:4500,introPlayed:true
   }));
  });
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#main-menu').open&&!document.querySelector('#course-loading').open,{},{timeout:30000});
  const save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('agm.career')));
  const panel=page.locator('#menu-panel-bag');
  await page.locator('#menu-bag').click();
  const select=page.locator('#bag-club-driver'),compare=page.locator('#bag-compare-driver');
  const bagArt=compare.locator('..').locator('.club-catalog-art');
  const equippedArt=await bagArt.getAttribute('src');
  assert.match(equippedArt,/^data:image\/svg\+xml/);
  assert.match(await compare.textContent(),/Currently equipped.*Carry223\.4 m.*Aim ring radius34\.6 m/);
  await select.selectOption('starter/driver');
  assert.notEqual(await bagArt.getAttribute('src'),equippedArt);
  assert.match(await compare.textContent(),/Compared with Ball-away Launchline Driver.*Carry206\.9 m−16\.6 m.*Aim ring radius33\.4 m−1\.2 m tighter/);
  assert.equal((await save()).equipment.bag[0],'ball-away/driver');
  await page.screenshot({path:out+'/Bag-'+suffix+'.png'});
  await page.getByRole('button',{name:'Equip selected driver'}).click();
  assert.equal((await save()).equipment.bag[0],'starter/driver');
  assert.match(await compare.textContent(),/Currently equipped/);
  await select.selectOption('ball-away/driver');
  assert.match(await compare.textContent(),/Compared with Original Driver.*\+16\.6 m.*\+1\.2 m wider/);
  await panel.getByRole('button',{name:/Main menu/}).click();
  await page.locator('#menu-shop').click();
  const card=page.locator('.shop-club-comparison').filter({has:page.getByText('Ball-away Launchline Driver',{exact:true})});
  assert.match(await card.textContent(),/Compared with Original Driver.*\+16\.6 m.*\+1\.2 m wider/);
  const launchlineArt=await card.locator('.club-catalog-art').getAttribute('src');
  assert.equal(launchlineArt,equippedArt);
  await card.locator('.club-catalog-art').evaluate(img=>img.decode());
  await page.screenshot({path:out+'/Shop-'+suffix+'.png'});
  await page.locator('#shop-brand').selectOption('pong');
  const pong=page.locator('.shop-club-comparison').filter({has:page.getByText('Pong Anchor Driver',{exact:true})});
  assert.match(await pong.textContent(),/Buy · .* Crypt/);
  assert.notEqual(await pong.locator('.club-catalog-art').getAttribute('src'),launchlineArt);
  await pong.getByRole('button',{name:/Buy/}).click();
  assert.equal((await save()).equipment.bag[0],'pong/driver');
  assert.equal((await save()).equipment.owned.includes('pong/driver'),true);
  assert.match(await pong.textContent(),/Currently equipped/);
  await page.locator('#shop-brand').selectOption('ball-away');
  assert.match(await card.textContent(),/Compared with Pong Anchor Driver/);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  assert.equal(await page.locator('#shop-list').evaluate(el=>el.scrollWidth>el.clientWidth+1),false);
  assert.deepEqual(errors,[]);
  console.log('Verified '+suffix+' preview, equip, shop comparison and purchase.');
  await context.close();
 }
}finally{await browser.close();}
