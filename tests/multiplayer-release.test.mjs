import test from 'node:test';
import assert from 'node:assert/strict';
import {createMultiplayer} from '../multiplayer-client.mjs';

const base='https://test.invalid/new',legacyBase='https://test.invalid/old';
const state={players:[],revision:1},seat={code:'QATEST',token:'example-token',playerId:'player',state};
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'X-AGM-Protocol':'2'}});
function storage(before=null){
 let s=before;
 return {getItem:()=>s,setItem:(key,v)=>{s=v;},removeItem:()=>{s=null;}};
}
test('joining an old room retries only a definitive new-service room miss',async()=>{
 const calls=[],store=storage(),mp=createMultiplayer({base,legacyBase,storage:store,fetcher:async(url,opts)=>{
  calls.push([url,opts.headers.Authorization]);
  return url===base+'/api/join'?json({error:'This lobby does not exist or has expired.',errorCode:'room_not_found'},404):json(seat);
 }});
 try{
  await mp.join(seat.code,{name:'QA'});
  assert.equal(JSON.parse(store.getItem()).legacy,true);
  assert.equal(mp.legacy,true);
  await mp.send('ready');
  assert.deepEqual(calls,[[base+'/api/join',undefined],[legacyBase+'/api/join',undefined],[legacyBase+'/api/command','Bearer '+seat.token]]);
 }finally{await mp.leave();}
});
test('existing pre-release seats use the legacy endpoint, new seats stay on the new endpoint',async()=>{
 for(const old of [true,false]){
  const calls=[],store=storage(JSON.stringify({...seat,...old?{}:{legacy:false}}));
  let applied;const stateWasApplied=new Promise(ok=>{applied=ok;});
  const mp=createMultiplayer({base,legacyBase,storage:store,onState:applied,fetcher:async(url,opts)=>{
   calls.push([url,opts.headers.Authorization]);return json({state});
  }});
  try {assert(mp.resume());await stateWasApplied;}
  finally{await mp.leave();}
  assert.deepEqual(calls.map(x=>x[0]),[(old?legacyBase:base)+'/api/state?code='+seat.code,(old?legacyBase:base)+'/api/command']);
  assert(calls.every(x=>x[1]==='Bearer '+seat.token));
 }
});
test('does not retry transient or unrelated failures and creates new lobbies on new service only',async()=>{
 const calls=[],mp=createMultiplayer({base,legacyBase,fetcher:async url=>{
  calls.push(url);return url.endsWith('/api/join')?json({error:'Rate limit exceeded.',errorCode:'rate_limited'},429):json(seat);
 }});
 try{
  await assert.rejects(mp.join(seat.code,{}),{status:429});
  await mp.create({},18,'bethpage-black');
  assert.deepEqual(calls,[base+'/api/join',base+'/api/create']);
 }finally{await mp.leave();}
});

test('leaving clears the local seat immediately and a delayed response cannot evict a new lobby',async()=>{
 const store=storage(),states=[];
 let failedLeave;
 const delayed=new Promise((_,reject)=>{failedLeave=reject;});
 const mp=createMultiplayer({base,legacyBase,storage:store,onState:s=>states.push(s),fetcher:async(url,opts)=>{
  if(url.endsWith('/api/command'))return delayed;
  return json({...seat,state:{...state,revision:states.length+1}});
 }});
 await mp.create({},18,'bethpage-black');
 const leaving=mp.leave();
 assert.equal(mp.connected,false);
 assert.equal(store.getItem(),null);
 assert.equal(states.at(-1),null);
 await mp.create({},18,'bethpage-black');
 failedLeave(Error('Network unavailable'));
 await assert.rejects(leaving,/Network unavailable/);
 assert.equal(mp.connected,true);
 assert.equal(JSON.parse(store.getItem()).code,seat.code);
 await mp.leave().catch(()=>{});
});
