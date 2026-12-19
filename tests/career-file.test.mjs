import test from 'node:test';
import assert from 'node:assert/strict';
import {careerFile,readCareerFile,installCareer,CAREER_FILE_LIMIT} from '../career-file.mjs';
import {starterBag,shopClubs} from '../equipment.mjs';
import {getCourse,OLD_COURSE_ID} from '../course.mjs';
import {localMultiplayerPrizeTotal} from '../multiplayer-prizes.mjs';
import {holeResult} from '../round.mjs';

const golfer={parts:Array.from({length:4},()=>({model:0,color:'#f0f0f0'})),skills:{power:13,control:13,curve:12,spin:12}};
const c=getCourse(), weather={side:1,tail:3,gust:0,rain:0,wet:0};
const round={courseId:OLD_COURSE_ID,number:2,ball:c.holes[1].tee,count:0,results:[holeResult(c.holes[0],4)],length:18,season:0xffffffff,elapsed:7600,weather,landingRewards:0};
const owned=shopClubs[0].id,bag=[owned,...starterBag.slice(1)];
const fixture=()=>structuredClone(careerFile({golfer,bank:1925,introPlayed:true,career:{rebuild:false,equipment:{owned:[owned],bag},round,rounds:{[OLD_COURSE_ID]:round}}}));
const read=doc=>readCareerFile(JSON.stringify(doc),getCourse);
function storage(entries={}){
 const x=new Map(Object.entries(entries));
 return {get length(){return x.size;},key:i=>[...x.keys()][i],getItem:k=>x.get(k)??null,setItem:(k,v)=>x.set(k,v)};
}

test('round trip preserves settled rounds, golfer, gear, and effective Crypt',async()=>{
 const doc=fixture();
 assert.deepEqual(await read(doc),doc.career);
});
test('forked epoch does not double credit local receipts and preserves unrelated data',async()=>{
 const old='agm.multiplayer-prize.legacy.'+'a'.repeat(32)+'.'+'b'.repeat(16);
 const s=storage({[old]:'600','agm.player':'old-player','agm.career':'old-career','agm.mute':'true'});
 const save=await read(fixture());installCareer(s,'agm.',save,'new-id');
 const next=JSON.parse(s.getItem('agm.career')),backup=JSON.parse(s.getItem('agm.careerImportBackup'));
 assert.equal(next.bank,1925);assert.equal(localMultiplayerPrizeTotal(s,'agm.',next.prizeEpoch),0);
 assert.equal(backup.previous.career,'old-career');assert.equal(backup.previous.player,'old-player');
 assert.equal(s.getItem('agm.player'),'old-player');assert.equal(s.getItem('agm.mute'),'true');
});
test('quota failure at either write leaves current career and golfer untouched',async()=>{
 for(const failed of ['careerImportBackup','career']){
  const s=storage({'agm.career':'old-career','agm.player':'old-player'}),set=s.setItem;
  s.setItem=(k,v)=>{if(k==='agm.'+failed)throw Error('quota');set(k,v);};
  assert.throws(()=>installCareer(s,'agm.',{},'brand-new'),/quota/);
  assert.equal(s.getItem('agm.career'),'old-career');assert.equal(s.getItem('agm.player'),'old-player');
 }
});
test('rejects unknown version, oversized file, and invalid content',async()=>{
 await assert.rejects(readCareerFile(' '.repeat(CAREER_FILE_LIMIT+1),getCourse),/too large/);
 for(const edit of [
  d=>d.version=9,d=>d.career.bank=-1,d=>d.career.golfer=null,d=>d.career.equipment.bag[1]=owned,
  d=>d.career.rounds={['__proto__']:round},
  d=>d.career.round={...round,ball:[9e7,0]},
  d=>d.career.round={...round,weather:{...weather,wet:3}},
  d=>d.career.round={...round,results:[{...round.results[0],reward:100000}]},
 ]){
  const d=fixture();edit(d);await assert.rejects(read(d));
 }
});
test('only allowlisted fields come through, with no inherited object pollution',async()=>{
 const d=fixture();
 d.career.unknown='ignore';
 d.career.equipment.unknown='ignore';
 d.career.golfer.unknown='ignore';
 assert.deepEqual(await read(d),fixture().career);
});

test('career export/import retains middle and last solo checkpoints',async()=>{
 for(const firstHole of [7,13]){
  const doc=fixture();
  const next={...round,firstHole,number:firstHole+1,ball:c.holes[firstHole].tee,length:6,
   results:[holeResult(c.holes[firstHole-1],4)]};
  doc.career.round=doc.career.rounds[OLD_COURSE_ID]=next;
  assert.deepEqual(await read(doc),doc.career);
 }
});
