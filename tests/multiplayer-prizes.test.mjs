import test from 'node:test';
import assert from 'node:assert/strict';
import {localMultiplayerPrizeTotal,multiplayerPrizeAwards,multiplayerPrizePool,recordMultiplayerPrize} from '../multiplayer-prizes.mjs';
import {ROUND_OPTIONS} from '../round.mjs';

const first='a'.repeat(16),second='b'.repeat(16),third='c'.repeat(16),fourth='d'.repeat(16);
const scored=(id,score,active=true)=>({id,active,score:[score,4,4,4,4,4]});

test('each starter adds 1000 Crypt per 6 holes, without client balance input',()=>{
 assert.deepEqual(ROUND_OPTIONS.map(holes=>multiplayerPrizePool(holes,1)),[1000,1500,2000,3000]);
 assert.equal(multiplayerPrizePool(12,4),8000);
 assert.equal(multiplayerPrizePool(18,6),18000);
 assert.equal(multiplayerPrizePool(18,7),0);
});

test('full ranked payout decreases at each place and excludes a withdrawn or incomplete player',()=>{
 const players=[scored(second,5),scored(fourth,1,false),{id:'pending',active:true,score:[4]},scored(first,3),scored(third,6)];
 assert.deepEqual(multiplayerPrizeAwards(6,players),[
  {playerId:first,place:1,amount:1500},
  {playerId:second,place:2,amount:1000},
  {playerId:third,place:3,amount:500},
 ]);
 assert.deepEqual(multiplayerPrizeAwards(6,[players[1],players[2]]),[]);
});

test('a dead heat splits occupied places; whole-Crypt rounding still spends the exact purse',()=>{
 const awards=multiplayerPrizeAwards(6,[scored(first,3),scored(second,3),scored(third,3),scored(fourth,5)]);
 assert.deepEqual(awards.map(a=>a.place),[1,1,1,4]);
 assert.deepEqual(awards.map(a=>a.amount),[1200,1200,1200,400]);
 for(const holes of ROUND_OPTIONS)for(let count=2;count<=6;count++){
  const pool=multiplayerPrizePool(holes,count);
  for(let tie=1;tie<=count;tie++){
   const players=Array.from({length:count},(_,i)=>({id:String(i),active:true,score:Array(holes).fill(i<tie?3:i+3)}));
   const awards=multiplayerPrizeAwards(holes,players);
   assert.equal(awards.reduce((sum,a)=>sum+a.amount,0),pool);
   assert(awards.slice(0,tie).every(a=>a.place===1&&Math.abs(a.amount-awards[0].amount)<=1));
   assert(awards.slice(tie).every((a,i)=>a.place===tie+i+1&&a.amount<awards[tie+i-1].amount));
  }
 }
});

function storageFake(){
 const data=new Map();
 return {get length(){return data.size;},key:i=>[...data.keys()][i]??null,getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};
}
const settled={phase:'finished',finishedReason:'round_complete',prize:{pool:2000,roundId:'1'.repeat(32),awards:[
 {playerId:first,place:1,amount:1333},{playerId:second,place:2,amount:667},
]}};

test('reloading the same seat never awards it twice; other rounds and seats are distinct',()=>{
 const storage=storageFake();
 const record=(state,id=first,epoch)=>recordMultiplayerPrize(storage,'agm.',epoch,state,id);
 assert.deepEqual(record({...settled,phase:'planning'}),{amount:0,saved:false});
 assert.deepEqual(record({...settled,finishedReason:'all_left'}),{amount:0,saved:false});
 assert.deepEqual(record(settled,third),{amount:0,saved:false});
 assert.deepEqual(record(settled),{amount:1333,saved:true});
 assert.deepEqual(record(structuredClone(settled)),{amount:1333,saved:true});
 assert.equal(localMultiplayerPrizeTotal(storage,'agm.'),1333);
 assert.deepEqual(record(settled,second),{amount:667,saved:true});
 assert.equal(localMultiplayerPrizeTotal(storage,'agm.'),2000);
 assert.deepEqual(record({...settled,prize:{...settled.prize,roundId:'2'.repeat(32)}}),{amount:1333,saved:true});
 assert.equal(localMultiplayerPrizeTotal(storage,'agm.'),3333);
 assert.equal(localMultiplayerPrizeTotal(storage,'agm.','fresh-epoch'),0);
 assert.equal(localMultiplayerPrizeTotal(storage,'agm.survey.pebble.'),0);
 const snapshot=JSON.stringify({bank:2600,prizeBaseline:3333,round:{hole:2}});
 storage.setItem('agm.career',snapshot);
 assert.deepEqual(record(settled,first,'fresh-epoch'),{amount:1333,saved:true});
 assert.equal(storage.getItem('agm.career'),snapshot);
 assert.equal(localMultiplayerPrizeTotal(storage,'agm.','fresh-epoch'),1333);
 assert.equal(localMultiplayerPrizeTotal(storage,'agm.'),3333);
});

test('missing browser storage is not reported as a successful credit',()=>{
 const failed={setItem(){throw Error('Storage disabled');},getItem:()=>null,get length(){throw Error('Storage disabled');}};
 for(const storage of [null,failed]){
  assert.deepEqual(recordMultiplayerPrize(storage,'agm.',null,settled,first),{amount:1333,saved:false});
  assert.equal(localMultiplayerPrizeTotal(storage,'agm.',null),null);
 }
});
