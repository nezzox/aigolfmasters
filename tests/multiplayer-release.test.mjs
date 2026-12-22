import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {SESSION_KEY as archivedV77Key,GOLF_MULTIPLAYER_API as archivedV77Api} from '../releases/true-courses-77/multiplayer-client.mjs';
import {createMultiplayer,multiplayerWaitingGolfer,multiplayerBallMarkers,multiplayerSceneBalls,hasPreviousGolfSeat,joinPreviousGolfRoom,PREVIOUS_SESSION_KEY,V4_SESSION_KEY,V5_SESSION_KEY,V6_SESSION_KEY,V7_SESSION_KEY,V8_SESSION_KEY,V9_SESSION_KEY,V10_SESSION_KEY,V11_SESSION_KEY,V12_SESSION_KEY,V13_SESSION_KEY,V14_SESSION_KEY,V15_SESSION_KEY,V16_SESSION_KEY,V17_SESSION_KEY,V18_SESSION_KEY,V25_SESSION_KEY,V26_SESSION_KEY,V27_SESSION_KEY,V28_SESSION_KEY,V29_SESSION_KEY,V30_SESSION_KEY,V31_SESSION_KEY,V32_SESSION_KEY,GOLF_MULTIPLAYER_API,previousGolfPage,SESSION_KEY} from '../multiplayer-client.mjs';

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

test('a holed-out player watches the next connected golfer still planning',()=>{
 const me={id:'me',done:true,active:true},locked={id:'locked',submitted:true},offline={id:'offline',connected:false},
   left={id:'left',active:false},holed={id:'done',done:true},next={id:'next'};
 const room={phase:'planning',players:[me,left,holed,offline,locked,next]};
 assert.equal(multiplayerWaitingGolfer(room,me),next);
 assert.equal(multiplayerWaitingGolfer({...room,players:[me,left,holed,offline,locked]},me),locked);
 assert.equal(multiplayerWaitingGolfer({...room,players:[me,left,holed,offline]},me),offline);
 assert.equal(multiplayerWaitingGolfer({...room,players:[me,left,holed]},me),null);
 assert.equal(multiplayerWaitingGolfer({...room,phase:'finished'},me),null);
 assert.equal(multiplayerWaitingGolfer(room,{...me,done:false}),null);
 assert.equal(multiplayerWaitingGolfer(room,{...me,active:false}),null);
});

test('the shot map receives only other golfers’ public ball positions, not their plans or holed balls',()=>{
 const self={id:'a',name:'A',ball:[1,5]},other={id:'b',name:'Guest',ball:[2,6],submitted:true,target:[1,999]};
 const state={phase:'planning',players:[self,{...other,id:'c',active:false},{...other,id:'d',done:true},other]};
 assert.deepEqual(multiplayerBallMarkers(state,self),[{number:4,name:'Guest',ball:[2,6]}]);
 assert.deepEqual(multiplayerBallMarkers({...state,phase:'replay'},self),[]);
 assert.deepEqual(multiplayerBallMarkers(state,null),[]);
});

test('a live prior room retains its old seat and join by code selects the compatible client',async()=>{
 const saved=new Map([[SESSION_KEY,JSON.stringify(seat)]]);
 const store={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)};
 assert.equal(hasPreviousGolfSeat(store),false);
 const calls=[];
 assert.equal(await joinPreV29Room('QATEST',{name:'Next'},store,async(url,{body})=>{
  calls.push([url,JSON.parse(body).supportsCourses]);
  return url.includes('/ai-golf-v2/')?json(seat):json({errorCode:'room_not_found'},404);
 }),true);
 assert.equal(hasPreviousGolfSeat(store),true);
 assert.deepEqual(JSON.parse(saved.get(PREVIOUS_SESSION_KEY)),{code:seat.code,token:seat.token,playerId:seat.playerId,legacy:true});
 assert.deepEqual(calls.map(([url])=>new URL(url).pathname), [28,27,26,25,24,23,22,21,20,19,18,17,16,15,14,13,12,11,10,9,8,7,6,5,4,3,2].map(v=>'/ai-golf-v'+v+'/api/join'));
 assert.equal(previousGolfPage(store),'./compat-v3.html');
});

 test('a v4 lobby keeps its own compatible build, rather than replaying with v5 physics',async()=>{
 const saved=new Map(),storage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)};
 assert(await joinPreV29Room('QATEST',{name:'Next'},storage,async(url)=>{
  return url.endsWith('/ai-golf-v4/api/join')?json(seat):json({errorCode:'room_not_found'},404);
 }));
 assert.equal(previousGolfPage(storage),'./compat-v4.html');
 assert(saved.has(V4_SESSION_KEY));
 assert(!saved.has(SESSION_KEY));
});

test('current v5 sessions resume on the archived prize-aware client',async()=>{
 const saved=new Map(),storage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)};
 assert(await joinPreV29Room('QATEST',{name:'Next'},storage,async(url)=>{
  return url.endsWith('/ai-golf-v5/api/join')?json(seat):json({errorCode:'room_not_found'},404);
 }));
 assert.equal(previousGolfPage(storage),'./compat-v5.html');
 assert(saved.has(V5_SESSION_KEY));
 assert(!saved.has(SESSION_KEY));
});

test('current v6 sessions resume on the archived client with the flag update',async()=>{
 const saved=new Map(),storage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)};
 assert(await joinPreV29Room('QATEST',{name:'Next'},storage,async(url)=>{
  return url.endsWith('/ai-golf-v6/api/join')?json(seat):json({errorCode:'room_not_found'},404);
 }));
 assert.equal(previousGolfPage(storage),'./compat-v6.html');
 assert(saved.has(V6_SESSION_KEY));
 assert(!saved.has(SESSION_KEY));
});


test('3D peer balls stay at their public lies and do not jump ahead in the replay',()=>{
 const players=[
  {id:'me',ball:[1,5],active:true},{id:'next',ball:[2,6],active:true},
  {id:'drain',ball:[0,10],active:true,done:true},{id:'left',ball:[1,1],active:false}
 ];
 assert.deepEqual(multiplayerSceneBalls({phase:'planning',players},'me'),[{ball:[2,6],number:2}]);
 const state={phase:'replay',players,shots:[
  {playerId:'me',from:[1,2],end:[1,5]},
  {playerId:'next',from:[2,3],end:[2,6]},
  {playerId:'drain',from:[3,7],end:[0,10],result:'holed'},
 ]};
 assert.deepEqual(multiplayerSceneBalls(state,'me',0),[{ball:[2,3],number:2},{ball:[3,7],number:3}]);
 assert.deepEqual(multiplayerSceneBalls(state,'drain',2),[{ball:[1,5],number:1},{ball:[2,6],number:2}]);
 assert.deepEqual(multiplayerSceneBalls(state,'me',Infinity),[{ball:[2,6],number:2}]);
 assert.deepEqual(multiplayerSceneBalls({...state,phase:'finished'},'me'),[]);
});

test('current v7 sessions keep their compatible stroke-order client',async()=>{
 const saved=new Map(),storage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)};
 assert(await joinPreV29Room('QATEST',{name:'Next'},storage,async(url)=>{
  return url.endsWith('/ai-golf-v7/api/join')?json(seat):json({errorCode:'room_not_found'},404);
 }));
 assert.equal(previousGolfPage(storage),'./compat-v7.html');
 assert(saved.has(V7_SESSION_KEY));
 assert(!saved.has(SESSION_KEY));
});

test('v8 players continue with the old Power physics and a version-matched join',async()=>{
 const saved=new Map(),storage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)};
 assert(await joinPreV29Room('QATEST',{name:'Next'},storage,async url=>{
  return url.endsWith('/ai-golf-v8/api/join')?json(seat):json({errorCode:'room_not_found'},404);
 }));
 assert.equal(previousGolfPage(storage),'./compat-v8.html');
 assert(saved.has(V8_SESSION_KEY));
 assert(!saved.has(SESSION_KEY));
});

test('v9 retained rooms join and resume with the pre-effort simulator',async()=>{
 const saved=new Map(),storage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)};
 assert(await joinPreV29Room('QATEST',{name:'Next'},storage,async url=>{
  return url.endsWith('/ai-golf-v9/api/join')?json(seat):json({errorCode:'room_not_found'},404);
 }));
 assert.equal(previousGolfPage(storage),'./compat-v9.html');
 assert(saved.has(V9_SESSION_KEY));
 assert(!saved.has(SESSION_KEY));
});

test('v10 retained rooms preserve their original unrestricted strike outcomes',async()=>{
 const saved=new Map(),storage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)};
 assert(await joinPreV29Room('QATEST',{name:'Next'},storage,async url=>{
  if(/ai-golf-v(?:1[123456789]|2[012345678])\/api\/join$/.test(url))return json({errorCode:'room_not_found'},404);
  assert(url.endsWith('/ai-golf-v10/api/join'));return json(seat);
 }));
 assert.equal(previousGolfPage(storage),'./compat-v10.html');
 assert(saved.has(V10_SESSION_KEY));
 assert(!saved.has(SESSION_KEY));
});

test('v11 stays on v41 when new rooms use calibrated terrain physics',async()=>{
 const saved=new Map(),storage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)};
 assert(await joinPreV29Room('QATEST',{name:'Next'},storage,async url=>{
  if(/ai-golf-v(?:1[23456789]|2[012345678])\/api\/join$/.test(url))return json({errorCode:'room_not_found'},404);
  assert(url.endsWith('/ai-golf-v11/api/join'));return json(seat);
 }));
 assert.equal(previousGolfPage(storage),'./compat-v11.html');
 assert(saved.has(V11_SESSION_KEY));
 assert(!saved.has(SESSION_KEY));
});

test('v12 active rooms keep the prior tee coordinates through join and refresh',async()=>{
 const saved=new Map(),storage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)};
 assert(await joinPreV29Room('QATEST',{name:'Next'},storage,async url=>{
  if(/ai-golf-v(?:1[3456789]|2[012345678])\/api\/join$/.test(url))return json({errorCode:'room_not_found'},404);
  assert(url.endsWith('/ai-golf-v12/api/join'));return json(seat);
 }));
 assert.equal(previousGolfPage(storage),'./compat-v12.html');
 assert(saved.has(V12_SESSION_KEY));
 assert(!saved.has(SESSION_KEY));
});

test('prior v13 seats route to the archived client, and new lobbies send the section',async()=>{
 const saved=new Map(),storage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)};
 assert(await joinPreV29Room('QATEST',{name:'Next'},storage,async url=>{
  if(/ai-golf-v(?:1[456789]|2[012345678])\/api\/join$/.test(url))return json({errorCode:'room_not_found'},404);
  assert(url.endsWith('/ai-golf-v13/api/join'));return json(seat);
 }));
 assert.equal(previousGolfPage(storage),'./compat-v13.html');
 assert(saved.has(V13_SESSION_KEY));
 assert(!saved.has(SESSION_KEY));
 const mp=createMultiplayer({base,storage,fetcher:async(url,{body})=>{
  if(url.endsWith('/api/create'))assert.equal(JSON.parse(body).section,'middle');
  return json(seat);
 }});
 try{await mp.create({},9,'bethpage-black','middle');}
 finally{await mp.leave();}
});

test('v14 rounds retain their pre-stone shot replay when a v15 player joins',async()=>{
 const saved=new Map(),storage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)};
 assert(await joinPreV29Room('QATEST',{name:'Next'},storage,async url=>{
  if(/ai-golf-v(?:1[56789]|2[012345678])\/api\/join$/.test(url))return json({errorCode:'room_not_found'},404);
  assert(url.endsWith('/ai-golf-v14/api/join'));return json(seat);
 }));
 assert.equal(previousGolfPage(storage),'./compat-v14.html');
 assert(saved.has(V14_SESSION_KEY));
 assert(!saved.has(SESSION_KEY));
});

test('v15 rooms retain their original carry when v16 joins or resumes',async()=>{
 const saved=new Map(),storage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)};
 assert(await joinPreV29Room(seat.code,{name:'Old room'},storage,async url=>{
   if(/ai-golf-v(?:1[6789]|2[012345678])\/api\/join$/.test(url))return json({errorCode:'room_not_found'},404);
   assert(url.endsWith('/ai-golf-v15/api/join'));return json(seat);
 }));
 assert.equal(previousGolfPage(storage),'./compat-v15.html');
 assert(saved.has(V15_SESSION_KEY));assert(!saved.has(SESSION_KEY));
});

test('v16 seats and joins stay on the original shot simulator when v17 adds rough stones',async()=>{
 const saved=new Map(),storage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)};
 assert(await joinPreV29Room(seat.code,{name:'Old room'},storage,async url=>{
   if(/ai-golf-v(?:1[789]|2[012345678])\/api\/join$/.test(url))return json({errorCode:'room_not_found'},404);
   assert(url.endsWith('/ai-golf-v16/api/join'));return json(seat);
 }));
 assert.equal(previousGolfPage(storage),'./compat-v16.html');
 assert(saved.has(V16_SESSION_KEY));assert(!saved.has(SESSION_KEY));
});


test('v17 lobby stays on the v77 weather, course and equipment snapshot during the v18 release',async()=>{
 const saved=new Map(),storage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)};
 assert.equal(V17_SESSION_KEY,archivedV77Key);
 assert.match(GOLF_MULTIPLAYER_API,/\/ai-golf-v33$/);
 assert.notEqual(GOLF_MULTIPLAYER_API,archivedV77Api);
 assert(await joinPreV29Room(seat.code,{name:'Old room'},storage,async url=>{
   if(/ai-golf-v(?:1[89]|2[012345678])\/api\/join$/.test(url))return json({errorCode:'room_not_found'},404);
   assert.equal(url,archivedV77Api+'/api/join');return json(seat);
 }));
 assert.equal(previousGolfPage(storage),'./compat-v17.html');
 assert(saved.has(V17_SESSION_KEY));assert(!saved.has(SESSION_KEY));
 const compat=await readFile(new URL('../compat-v17.html',import.meta.url),'utf8');
 assert.match(compat,/<meta name="agm-build" content="true-courses-77">/);
 assert.match(compat,/<meta name="agm-compatibility" content="v17">/);
 assert.match(compat,/<script type="module" src="\.\/releases\/true-courses-77\/app\.mjs\?v=budget16"/);
 assert.match(compat,/<script type="module" src="\.\/compat-v17\.mjs"/);
});

test('existing v18 rooms use the v78.3 client without gaining new career bonuses',async()=>{
 const archived=await import('../releases/true-courses-78.3/multiplayer-client.mjs');
 assert.equal(V18_SESSION_KEY,archived.SESSION_KEY);
 assert.notEqual(GOLF_MULTIPLAYER_API,archived.GOLF_MULTIPLAYER_API);
 const saved=new Map(),storage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)};
 assert(await joinPreV29Room(seat.code,{name:'Old room'},storage,async url=>{
   if(/ai-golf-v(?:19|2[012345678])\/api\/join$/.test(url))return json({errorCode:'room_not_found'},404);
   assert.equal(url,archived.GOLF_MULTIPLAYER_API+'/api/join');return json(seat);
 }));
 assert.equal(previousGolfPage(storage),'./compat-v18.html');
 assert(saved.has(V18_SESSION_KEY));assert(!saved.has(SESSION_KEY));
 const compat=await readFile(new URL('../compat-v18.html',import.meta.url),'utf8');
 assert.match(compat,/<script type="module" src="\.\/releases\/true-courses-78\.3\/app\.mjs"/);
 assert.match(compat,/<script type="module" src="\.\/compat-v18\.mjs"/);
});

test('a v19 session retains the v78.4 catalog and career skills during the Ulriksdal release',async()=>{
 const archived=await import('../releases/true-courses-78.4/multiplayer-client.mjs');
 const saved=new Map(),storage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)};
 assert(await joinPreV29Room(seat.code,{name:'Old room'},storage,async url=>{
   if(/ai-golf-v2[012345678]\//.test(url))return json({errorCode:'room_not_found'},404);
   assert.equal(url,archived.GOLF_MULTIPLAYER_API+'/api/join');return json(seat);
 }));
 assert.equal(previousGolfPage(storage),'./compat-v19.html');
 assert(saved.has(archived.SESSION_KEY));assert(!saved.has(SESSION_KEY));
});

test('a v20 session retains the v78.5 catalog during the Ullna release',async()=>{
 const archived=await import('../releases/true-courses-78.5/multiplayer-client.mjs');
 const saved=new Map(),storage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)};
 assert(await joinPreV29Room(seat.code,{name:'Old room'},storage,async url=>{
   if(/ai-golf-v2[12345678]\//.test(url))return json({errorCode:'room_not_found'},404);
   assert.equal(url,archived.GOLF_MULTIPLAYER_API+'/api/join');return json(seat);
 }));
 assert.equal(previousGolfPage(storage),'./compat-v20.html');
 assert(saved.has(archived.SESSION_KEY));assert(!saved.has(SESSION_KEY));
});

test('v21 rooms retain the 78.6 course catalog during the fantasy course release',async()=>{
 const archived=await import('../releases/true-courses-78.6/multiplayer-client.mjs');
 const saved=new Map(),storage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)};
 assert(await joinPreV29Room(seat.code,{name:'Old room'},storage,async url=>{
   if(/ai-golf-v2[2345678]\//.test(url))return json({errorCode:'room_not_found'},404);
   assert.equal(url,archived.GOLF_MULTIPLAYER_API+'/api/join');return json(seat);
 }));
 assert.equal(previousGolfPage(storage),'./compat-v21.html');
 assert(saved.has(archived.SESSION_KEY));assert(!saved.has(SESSION_KEY));
 const compat=await readFile(new URL('../compat-v21.html',import.meta.url),'utf8');
 assert.match(compat,/releases\/true-courses-78\.6\/app\.mjs/);
});

test('v22 rooms retain the 78.7 client on the Golf 79 release',async()=>{
 const archived=await import('../releases/true-courses-78.7/multiplayer-client.mjs');
 const saved=new Map(),storage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)};
 assert(await joinPreV29Room(seat.code,{name:'Old room'},storage,async url=>{
   if(/ai-golf-v2[345678]\//.test(url))return json({errorCode:'room_not_found'},404);
   assert.equal(url,archived.GOLF_MULTIPLAYER_API+'/api/join');return json(seat);
 }));
 assert.equal(previousGolfPage(storage),'./compat-v22.html');
 assert(saved.has(archived.SESSION_KEY));assert(!saved.has(SESSION_KEY));
 const compat=await readFile(new URL('../compat-v22.html',import.meta.url),'utf8');
 assert.match(compat,/releases\/true-courses-78\.7\/app\.mjs/);
 assert.match(compat,/compat-v22\.css/);
});

test('v23 rooms retain the 79.6 client after the fairway roll release',async()=>{
 const archived=await import('../releases/true-courses-79.6/multiplayer-client.mjs');
 const saved=new Map(),storage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)};
 assert(await joinPreV29Room(seat.code,{name:'Old room'},storage,async url=>{
   if(/ai-golf-v2[45678]\//.test(url))return json({errorCode:'room_not_found'},404);
   assert.equal(url,archived.GOLF_MULTIPLAYER_API+'/api/join');return json(seat);
 }));
 assert.equal(previousGolfPage(storage),'./compat-v23.html');
 assert(saved.has(archived.SESSION_KEY));assert(!saved.has(SESSION_KEY));
 const compat=await readFile(new URL('../compat-v23.html',import.meta.url),'utf8');
 assert.match(compat,/releases\/true-courses-79\.6\/app\.mjs/);
});

test('v24 rooms retain the 79.9 fairway physics',async()=>{
 const archived=await import('../releases/true-courses-79.9/multiplayer-client.mjs');
 const saved=new Map(),storage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)};
 assert.match(GOLF_MULTIPLAYER_API,/\/ai-golf-v33$/);
 assert.match(archived.GOLF_MULTIPLAYER_API,/\/ai-golf-v24$/);
 assert(await joinPreV29Room(seat.code,{name:'Old room'},storage,async url=>{
   if(/ai-golf-v2[5678]\//.test(url))return json({errorCode:'room_not_found'},404);
   assert.equal(url,archived.GOLF_MULTIPLAYER_API+'/api/join');return json(seat);
 }));
 assert.equal(previousGolfPage(storage),'./compat-v24.html');
 assert(saved.has(archived.SESSION_KEY));assert(!saved.has(SESSION_KEY));
 const compat=await readFile(new URL('../compat-v24.html',import.meta.url),'utf8');
 assert.match(compat,/releases\/true-courses-79\.9\/app\.mjs/);
 assert.match(compat,/name="agm-compatibility" content="v24"/);
});

test('existing v25 rooms keep the old recovery physics independently of newer rooms',async()=>{
 const archived=await import('../releases/true-courses-79.11/multiplayer-client.mjs');
 assert.equal(V25_SESSION_KEY,archived.SESSION_KEY);
 assert.match(GOLF_MULTIPLAYER_API,/\/ai-golf-v33$/);
 const saved=new Map(),storage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)};
 assert(await joinPreV29Room(seat.code,{name:'Old room'},storage,async url=>{
  if(/ai-golf-v2[678]\//.test(url))return json({errorCode:'room_not_found'},404);
  assert.equal(url,archived.GOLF_MULTIPLAYER_API+'/api/join');return json(seat);
 }));
 assert.equal(previousGolfPage(storage),'./compat-v25.html');
 assert(saved.has(V25_SESSION_KEY));assert(!saved.has(SESSION_KEY));
 const compat=await readFile(new URL('../compat-v25.html',import.meta.url),'utf8');
 assert.match(compat,/name="agm-compatibility" content="v25"/);
 assert.match(compat,/releases\/true-courses-79\.11\/app\.mjs/);
});

test('existing v26 rooms still keep 79.12',async()=>{
 const archived=await import('../releases/true-courses-79.12/multiplayer-client.mjs');
 assert.equal(V26_SESSION_KEY,archived.SESSION_KEY);
 assert.match(GOLF_MULTIPLAYER_API,/\/ai-golf-v33$/);
 const saved=new Map(),storage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)};
 assert(await joinPreV29Room(seat.code,{name:'Old room'},storage,async url=>{
  if(/ai-golf-v2[78]\//.test(url))return json({errorCode:'room_not_found'},404);
  assert.equal(url,archived.GOLF_MULTIPLAYER_API+'/api/join');return json(seat);
 }));
 assert.equal(previousGolfPage(storage),'./compat-v26.html');
 assert(saved.has(V26_SESSION_KEY));assert(!saved.has(SESSION_KEY));
 const compat=await readFile(new URL('../compat-v26.html',import.meta.url),'utf8');
 assert.match(compat,/name="agm-compatibility" content="v26"/);
 assert.match(compat,/releases\/true-courses-79\.12\/app\.mjs/);
});

test('v27 city rooms still keep 79.17',async()=>{
 const archived=await import('../releases/true-courses-79.17/multiplayer-client.mjs');
 assert.equal(V27_SESSION_KEY,archived.SESSION_KEY);
 assert.match(GOLF_MULTIPLAYER_API,/\/ai-golf-v33$/);
 const saved=new Map(),storage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)};
 assert(await joinPreV29Room(seat.code,{name:'Old room'},storage,async url=>{
  if(url.includes('/ai-golf-v28/'))return json({errorCode:'room_not_found'},404);
  assert.equal(url,archived.GOLF_MULTIPLAYER_API+'/api/join');return json(seat);
 }));
 assert.equal(previousGolfPage(storage),'./compat-v27.html');
 assert(saved.has(V27_SESSION_KEY));assert(!saved.has(SESSION_KEY));
 const compat=await readFile(new URL('../compat-v27.html',import.meta.url),'utf8');
 assert.match(compat,/name="agm-compatibility" content="v27"/);
 assert.match(compat,/releases\/true-courses-79\.17\/app\.mjs/);
});

test('v28 Ashfall rooms finish on 79.19 while the five new courses use v29',async()=>{
 const archived=await import('../releases/true-courses-79.19/multiplayer-client.mjs');
 assert.equal(V28_SESSION_KEY,archived.SESSION_KEY);
 assert.match(GOLF_MULTIPLAYER_API,/\/ai-golf-v33$/);
 const saved=new Map(),storage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)};
 assert(await joinPreV29Room(seat.code,{name:'Old room'},storage,async url=>{
  assert.equal(url,archived.GOLF_MULTIPLAYER_API+'/api/join');return json(seat);
 }));
 assert.equal(previousGolfPage(storage),'./compat-v28.html');
 assert(saved.has(V28_SESSION_KEY));assert(!saved.has(SESSION_KEY));
 const compat=await readFile(new URL('../compat-v28.html',import.meta.url),'utf8');
 assert.match(compat,/name="agm-compatibility" content="v28"/);
 assert.match(compat,/releases\/true-courses-79\.19\/app\.mjs/);
});


const joinPreV29Room=(code,player,storage,fetcher)=>joinPreviousGolfRoom(code,player,storage,(url,opts)=>
 /\/ai-golf-v(?:29|30|31|32)\/api\/join$/.test(url)?json({errorCode:'room_not_found'},404):fetcher(url,opts));

test('v29 Zephyr rooms finish on 79.21; new rooms use the v32 course build',async()=>{
 const archived=await import('../releases/true-courses-79.21/multiplayer-client.mjs');
 assert.equal(V29_SESSION_KEY,archived.SESSION_KEY);
 assert.match(GOLF_MULTIPLAYER_API,/\/ai-golf-v33$/);
 const saved=new Map(),storage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)};
 assert(await joinPreviousGolfRoom(seat.code,{name:'Old Zephyr room'},storage,async url=>{
  if(url.endsWith('/ai-golf-v32/api/join'))return json({errorCode:'room_not_found'},404);
  if(url.endsWith('/ai-golf-v31/api/join'))return json({errorCode:'room_not_found'},404);
  if(url.endsWith('/ai-golf-v30/api/join'))return json({errorCode:'room_not_found'},404);
  assert.equal(url,archived.GOLF_MULTIPLAYER_API+'/api/join');return json(seat);
 }));
 assert.equal(previousGolfPage(storage),'./compat-v29.html');
 assert(saved.has(V29_SESSION_KEY));assert(!saved.has(SESSION_KEY));
 const compat=await readFile(new URL('../compat-v29.html',import.meta.url),'utf8');
 assert.match(compat,/name="agm-compatibility" content="v29"/);
 assert.match(compat,/true-courses-79\.21\/app\.mjs/);
});

test('v30 rooms stay on archived 79.23 after the v31 course release',async()=>{
 const archived=await import('../releases/true-courses-79.23/multiplayer-client.mjs');
 assert.equal(V30_SESSION_KEY,archived.SESSION_KEY);
 assert.match(GOLF_MULTIPLAYER_API,/\/ai-golf-v33$/);
 const saved=new Map(),storage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)};
 assert(await joinPreviousGolfRoom(seat.code,{name:'Old v30 room'},storage,async url=>{
  if(url.endsWith('/ai-golf-v32/api/join'))return json({errorCode:'room_not_found'},404);
  if(url.endsWith('/ai-golf-v31/api/join'))return json({errorCode:'room_not_found'},404);
  assert.equal(url,archived.GOLF_MULTIPLAYER_API+'/api/join');return json(seat);
 }));
 assert.equal(previousGolfPage(storage),'./compat-v30.html');
 assert(saved.has(V30_SESSION_KEY));assert(!saved.has(SESSION_KEY));
 const compat=await readFile(new URL('../compat-v30.html',import.meta.url),'utf8');
 assert.match(compat,/name="agm-compatibility" content="v30"/);
 assert.match(compat,/true-courses-79\.23\/app\.mjs/);
 const compatModule=await readFile(new URL('../compat-v30.mjs',import.meta.url),'utf8');
 assert.match(compatModule,/true-courses-79\.23\/multiplayer-client\.mjs/);
});

test('v31 rooms stay on archived 79.27, retaining Stable graphics, after the v32 course release',async()=>{
 const archived=await import('../releases/true-courses-79.27/multiplayer-client.mjs');
 assert.equal(V31_SESSION_KEY,archived.SESSION_KEY);
 assert.match(GOLF_MULTIPLAYER_API,/\/ai-golf-v33$/);
 const saved=new Map(),storage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)};
 assert(await joinPreviousGolfRoom(seat.code,{name:'Old v31 room'},storage,async url=>{
  if(url.endsWith('/ai-golf-v32/api/join'))return json({errorCode:'room_not_found'},404);
  assert.equal(url,archived.GOLF_MULTIPLAYER_API+'/api/join');return json(seat);
 }));
 assert.equal(previousGolfPage(storage),'./compat-v31.html');
 assert(saved.has(V31_SESSION_KEY));assert(!saved.has(SESSION_KEY));
 const compat=await readFile(new URL('../compat-v31.html',import.meta.url),'utf8');
 assert.match(compat,/name="agm-compatibility" content="v31"/);
 assert.match(compat,/true-courses-79\.27\/app\.mjs/);
 assert.match(compat,/id="stable-graphics"/);
 const compatModule=await readFile(new URL('../compat-v31.mjs',import.meta.url),'utf8');
 assert.match(compatModule,/true-courses-79\.27\/multiplayer-client\.mjs/);
});

test('v32 lobby remains reachable on unchanged 79.28 while new lobbies use v33 chat',async()=>{
 const archived=await import('../releases/true-courses-79.28/multiplayer-client.mjs');
 assert.equal(V32_SESSION_KEY,archived.SESSION_KEY);
 assert.match(GOLF_MULTIPLAYER_API,/ai-golf-v33$/);
 const saved=new Map(),storage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)};
 assert(await joinPreviousGolfRoom(seat.code,{name:'Old v32 room'},storage,async url=>{
  assert.equal(url,archived.GOLF_MULTIPLAYER_API+'/api/join');return json(seat);
 }));
 assert.equal(previousGolfPage(storage),'./compat-v32.html');
 assert(saved.has(V32_SESSION_KEY));assert(!saved.has(SESSION_KEY));
 const compat=await readFile(new URL('../compat-v32.html',import.meta.url),'utf8');
 assert.match(compat,/name="agm-compatibility" content="v32"/);
 assert(compat.includes('true-courses-79.28/app.mjs')&&!compat.includes('game-entry.mjs'));
});
