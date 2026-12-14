import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {commentaryOpening,commentaryLanding,commentaryFinish,createLinePicker} from './commentary-lines.mjs';

test('finish uses what happened and excludes recovery positions from penalty narration',()=>{
 const p={pin:[0,0],endLie:'green',fromLie:'green',putter:true};
 const classify=(details)=>commentaryFinish({...p,run:{result:'stopped',end:[0,3],...details}});
 assert.equal(classify({result:'holed'}),'holed');
 assert.equal(classify({result:'water',events:[{kind:'tree'}]}),'water');
 assert.equal(classify({result:'out'}),'out');
 assert.equal(classify({end:[0,.48]}),'close');
 assert.equal(classify({end:[0,3]}),'putt_left');
 assert.equal(commentaryFinish({...p,endLie:'sand',putter:false,run:{end:[0,3],events:[{kind:'tree'}]}}),'sand');
 assert.equal(commentaryFinish({...p,endLie:'fairway',putter:false,run:{end:[0,3],events:[{kind:'tree'}]}}),'tree');
 assert.equal(commentaryFinish({...p,endLie:'gravel',putter:false,run:{end:[0,3],events:[]}}),null);
});
test('early lines do not predict outcomes and have actual timeline evidence',()=>{
 assert.equal(commentaryOpening({from:[0,8],pin:[0,0],putter:true,fromLie:'green'}),'open_long');
 assert.equal(commentaryOpening({from:[0,2],pin:[0,0],putter:true,fromLie:'green'}),'open_short');
 assert.equal(commentaryOpening({fromLie:'sand',putter:false}),'open_recovery');
 assert.equal(commentaryOpening({fromLie:'tee',putter:false}),null);
 const run={frames:[{time:0},{time:92},{time:268}],events:[{kind:'impact',frame:1,surface:'green'}]};
 assert.equal(commentaryLanding(run,false,91),null);
 assert.equal(commentaryLanding(run,false,92),'landing_green');
 assert.equal(commentaryLanding(run,true,92),null);
 assert.equal(commentaryLanding({...run,frames:[{time:0},{time:92},{time:120}]},false,92),null);
});
test('same-category takes do not repeat until available alternatives were used',()=>{
 const take=createLinePicker(()=>.25);
 const choices=[{id:'one'},{id:'two'},{id:'three'},{id:'four'}];
 const ids=Array.from({length:8},()=>take('close',choices).id);
 assert.equal(new Set(ids.slice(0,4)).size,4);
 assert.equal(new Set(ids.slice(4)).size,4);
 assert.notEqual(ids[3],ids[4]);
});


test('voice sprite has a unique, nonoverlapping English take for each authored line',async()=>{
 const catalog=JSON.parse(await readFile(new URL('../art/audio/commentary-lines.json',import.meta.url)));
 const manifest=JSON.parse(await readFile(new URL('./assets/commentary/commentary-en.json',import.meta.url)));
 const mp3=await readFile(new URL('./assets/commentary/commentary-en.mp3',import.meta.url));
 assert.ok(mp3.length>100_000&&mp3.length<2_700_000);
 assert.deepEqual(Object.keys(catalog),Object.keys(manifest));
 const seen=new Set();let end=0;
 for(const [category,clips] of Object.entries(manifest)){
  assert.deepEqual(clips.map(c=>c.text),catalog[category]);
  for(const clip of clips){
   assert.ok(clip.start>=end-.000001&&clip.duration>0.5&&clip.duration<7.5,clip.id);
   assert.ok(!seen.has(clip.id));seen.add(clip.id);end=clip.start+clip.duration;
  }
 }
 assert.ok(seen.size>=60);
});

test('numbered followups never borrow a penalty recovery position or disclose a future bounce', async()=>{
 const {openingFollowups,landingFollowups,finishFollowups}=await import('./commentary-lines.mjs');
 assert.deepEqual(openingFollowups({from:[0,8.17],pin:[0,0],fromLie:'green',putter:true}),['cup_8']);
 assert.deepEqual(openingFollowups({from:[0,74],pin:[0,0],fromLie:'rough',putter:false}),['cup_75']);
 assert.deepEqual(finishFollowups({run:{result:'water',end:[0,91]},pin:[0,0],endLie:'fairway'}),[]);
 assert.deepEqual(finishFollowups({run:{result:'stopped',end:[0,.48]},pin:[0,0],endLie:'green'}),[]);
 const run={landing:[0,128.6],frames:[{time:0},{time:92},{time:428}],events:[{kind:'impact',frame:1,surface:'green'}]};
 assert.deepEqual(landingFollowups({run,putter:false,observedTime:91,from:[0,0]}),[]);
 assert.deepEqual(landingFollowups({run,putter:false,observedTime:92,from:[0,0]}),['carry_130']);
});


test('composable whole-sentence banks have exact independent clip spans and broad pair coverage',async()=>{
 const base=new URL('./assets/commentary/',import.meta.url),archives=new Map();
 let all=0;
 for(const pack of ['cup','carry']){
  const rows=JSON.parse(await readFile(new URL(`commentary-${pack}.json`,base)));
  for(const [key,clips] of Object.entries(rows)){
   assert.equal(clips.length,3,key);
   assert.equal(new Set(clips.map(t=>t.text)).size,3);
   for(const take of clips){
    assert.ok(take.archive.startsWith(`commentary-${pack}-`));
    const blob=archives.get(take.archive)??await readFile(new URL(take.archive,base));
    archives.set(take.archive,blob);
    const start=take.byte,end=start+take.bytes;
    assert.ok(start>=0&&end<=blob.length&&take.bytes>1000&&blob.length<=1_550_000);
    assert.ok(blob[start]===0xff||blob.subarray(start,start+3).toString()==='ID3',take.id);
    all++;
   }
  }
 }
 assert.equal(all,411);
});
