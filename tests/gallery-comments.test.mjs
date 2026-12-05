import test from 'node:test';
import assert from 'node:assert/strict';
import {galleryNameCount,galleryCommentCount,galleryName,galleryTextAt,galleryComment} from '../gallery-comments.mjs';

const tee={type:'shot',lie:'tee',loft:true,carry:170,rollout:18,total:188};
const cite=[
 {type:'opening',hole:1},{type:'shot',result:'water'},{type:'shot',result:'out'},
 {type:'holed',score:-2},{type:'holed',score:-1},{type:'holed',score:0},
 {type:'holed',score:1},{type:'holed'},{type:'standing',position:1},
 {type:'standing',position:1,tied:true},{type:'standing',position:2},
 tee,{...tee,lie:'fairway'},{...tee,loft:false,lie:'green',total:4.7},
 {...tee,lie:'rough'},{...tee,lie:'sand'},{...tee,lie:'gravel'},{type:'standing',score:-2},
 {...tee,result:'stopped',surface:'green',pinDistance:1.9},{...tee,result:'stopped',surface:'rough'},
];

test('the fictional handle generator has 262,144 unique, chat-safe names without fetching a directory',()=>{
 assert.equal(galleryNameCount,262144);
 const names=new Set();
 for(let i=0;i<galleryNameCount;i++){
  const name=galleryName(i);
  if(!/^[A-Za-z0-9_]+$/.test(name))assert.fail(name);
  names.add(name);
 }
 assert.equal(names.size,galleryNameCount);
 assert.equal(galleryName(-1),galleryName(galleryNameCount-1));
});

test('each reaction has 65,536 distinct authored combinations; reaction cores do not collide',()=>{
 const per=cite.length?galleryCommentCount/cite.length:0;
 assert.equal(per,65536);
 assert.equal(galleryCommentCount,1310720);
 const cores=new Set();
 for(const event of cite){
  // The text is a fixed product of the reaction core, opening and closing.
  // Distinct core sentences disambiguate contexts; exercise one complete
  // product plus each component in the other contexts without retaining a
  // million messages in memory.
  assert.equal(new Set(Array.from({length:16},(_,i)=>galleryTextAt(event,i))).size,16);
  const reaction=s=>s.split(/(?<=[.!?:]) /).slice(1,-1).join(' ');
  for(let i=0;i<16;i++){
   const core=reaction(galleryTextAt(event,i));
   assert(core&&!cores.has(core),core);
   cores.add(core);
  }
  assert.equal(new Set(Array.from({length:32},(_,i)=>galleryTextAt(event,16*i))).size,32);
  assert.equal(new Set(Array.from({length:128},(_,i)=>galleryTextAt(event,512*i))).size,128);
 }
 assert.equal(new Set(Array.from({length:per},(_,i)=>galleryTextAt(tee,i))).size,per);
});

test('shot distances and hole scores are grounded in the event when cited',()=>{
 const rows=event=>Array.from({length:16},(_,i)=>galleryTextAt(event,i)).join(' ');
 assert.match(rows(tee),/170 m/);
 assert.match(rows(tee),/18 m/);
 assert.match(rows(tee),/188 m/);
 assert.match(rows({...tee,loft:false,lie:'green',total:4.7}),/4\.7 m/);
 assert.doesNotMatch(rows({...tee,loft:false,lie:'green',total:4.7}),/170 m|18 m|188 m|air for that strike/);
 assert.doesNotMatch(rows({...tee,loft:true,lie:'green'}),/that putt/);
 assert.match(rows({...tee,result:'water'}),/splash/i);
 assert.match(rows({...tee,result:'stopped',surface:'green',pinDistance:1.9}),/1\.9 m/);
 assert.match(rows({...tee,result:'stopped',surface:'rough'}),/the rough/);
 assert.match(rows({...tee,result:'out'}),/boundar/i);
 assert.match(rows({type:'holed',score:-4,ace:true}),/hole-in-one/i);
 assert.match(rows({type:'holed',score:-3}),/albatross/i);
 assert.match(rows({type:'holed',score:-2}),/eagle/i);
 assert.match(rows({type:'holed',score:-1}),/birdie/i);
 assert.match(rows({type:'holed',score:0}),/\bpar\b/i);
 assert.match(rows({type:'holed',score:2}),/double bogey/i);
 assert.doesNotMatch(rows({type:'holed',score:1}),/that a bogey|the a bogey|a a bogey|NaN|undefined/);
 assert.doesNotMatch(rows({type:'shot'}),/NaN|undefined|\{/);
});

test('standings distinguish tie, lead, and chase, and final comments avoid imaginary next play',()=>{
 const rows=event=>Array.from({length:16},(_,i)=>galleryTextAt(event,i)).join(' ');
 assert.match(rows({type:'standing',position:1}),/in front|first|lead/);
 const tie=rows({type:'standing',position:2,tied:true});
 assert.match(tie,/tie/);assert.match(tie,/2nd/);
 assert.match(rows({type:'standing',position:11}),/11th/);
 assert.match(rows({type:'standing',score:-2}),/2 under par/);
 assert.doesNotMatch(rows({type:'standing',score:-2}),/1st|lead|carry/);
 const final=galleryTextAt({type:'holed',score:0,final:true},512*5);
 assert.match(final,/The last swing/);
 assert.doesNotMatch(final,/The next swing/);
});

test('same round and event replay the same comments; subsequent indices vary without storing chat',()=>{
 const a=galleryComment('round-12|hole-1|stroke-4',tee,2);
 assert.deepEqual(a,galleryComment('round-12|hole-1|stroke-4',{...tee},2));
 assert.notDeepEqual(a,galleryComment('round-12|hole-2|stroke-3',tee,2));
 const thread=Array.from({length:80},(_,i)=>galleryComment('sequence',tee,i));
 assert.equal(new Set(thread.map(x=>x.text)).size,80);
 assert.equal(new Set(thread.map(x=>x.name)).size,80);
});
