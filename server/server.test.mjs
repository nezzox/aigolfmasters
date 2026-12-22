import {TRUE_COURSES_RELEASED} from '../course-registry.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from './index.mjs';
import {createGame,strokeOrder} from './game.mjs';
import {clubs,simulate,maxCarry} from '../golf.mjs';
import {clubById,starterBag} from '../equipment.mjs';
import {OLD_COURSE_ID,currentCourse,currentHole,getCourse,holes,selectHole} from '../course.mjs';

const origin='https://nezzox.github.io';
const skills={power:13,control:13,curve:12,spin:12};
const player=name=>({name,parts:[{model:8,color:'#d5b970'},{model:17,color:'#769b82'},{model:3,color:'#749377'},{model:11,color:'#758384'}],skills});
async function harness(t,options={}){
 const server=createServer(options);
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(()=>new Promise(resolve=>server.close(resolve)));
 const base='http://127.0.0.1:'+server.address().port;
 const request=async(path,{body,token,method=body?'POST':'GET',headers={},useOrigin=origin}={})=>{
   const resp=await fetch(base+path,{method,headers:{...(useOrigin?{Origin:useOrigin}:{}),
       ...(body?{'Content-Type':'application/json'}:{}),...(token?{Authorization:'Bearer '+token}:{}),...headers},
       body:body?JSON.stringify(body):undefined});
   return {status:resp.status,headers:resp.headers,data:resp.status===204?null:await resp.json()};
 };
 async function checked(path,opts,expect){
   const r=await request(path,opts);assert.equal(r.status,expect,JSON.stringify(r.data));return r.data;
 }
 const create=(name='Alice',length=6,details={})=>checked('/api/create',{body:{player:player(name),length,...details}},201);
 const join=(code,name='Bob',details={})=>checked('/api/join',{body:{code,player:player(name),...details}},200);
 const read=(who,expect=200)=>checked('/api/state?code='+who.code,{token:who.token},expect);
 const command=(who,action,details={},expect=200)=>checked('/api/command',{token:who.token,body:{code:who.code,action,...details}},expect);
 return {request,checked,create,join,read,command};
}
const shot=(who,state)=>({turn:state.turn,club:4,target:[state.players.find(p=>p.id===who.playerId).ball[0]+.72,state.players.find(p=>p.id===who.playerId).ball[1]],pace:1,curve:0,spin:0});

test('two independent HTTP clients play simultaneous rounds, replay in order and reset both players at hole two',async t=>{
 const h=await harness(t),a=await h.create('Alicé'),b=await h.join(a.code.toLowerCase(),'Börje');
 assert.equal(a.code,b.code);assert.notEqual(a.token,b.token);assert.notEqual(a.playerId,b.playerId);
 assert.equal(a.state.canStart,false);assert.equal(b.state.canStart,true);
 assert.equal((await h.command(b,'start',{},403)).errorCode,'host_only');
 let {state:s}=await h.command(a,'start');assert.equal(s.phase,'planning');assert.equal(s.turn,1);
 assert.equal((await h.read(b)).state.turn,1);
 const cap=holes[0].par+8;
 for(let i=1;i<=cap;i++){
   const aPlan=shot(a,s),bPlan=shot(b,s);
   // Guest locks first. The replay order comes from the current tee order
   // or distance from the hole, never who submitted first.
   const pin=holes[0].pin;
   const byDistance=p=>Math.hypot(p.ball[0]-pin[0],p.ball[1]-pin[1]);
   const expected=i===1?s.players.map(p=>p.id):s.players.slice().sort((a,b)=>byDistance(b)-byDistance(a)).map(p=>p.id);
   const locked=(await h.command(b,'shot',bPlan)).state;
   assert.equal(locked.phase,'planning');assert.deepEqual(locked.shots,[]);
   assert.equal(locked.players.find(p=>p.id===b.playerId).submitted,true);
   assert.equal(locked.players.find(p=>p.id===a.playerId).submitted,false);
   if(i===1){
     assert.deepEqual((await h.command(b,'shot',bPlan)).state,locked);
     assert.equal((await h.command(b,'shot',{...bPlan,pace:1.10},409)).errorCode,'shot_locked');
   }
   const replay=(await h.command(a,'shot',aPlan)).state;
   assert.equal(replay.phase,'replay');assert.equal(replay.turn,i);
   assert.deepEqual(replay.shots.map(p=>p.playerId),expected);
   assert.deepEqual((await h.read(b)).state,replay);
   for(const event of replay.shots){
     selectHole(replay.hole);
     const source=replay.players.find(p=>p.id===event.playerId);
     const motion=simulate({...event,club:clubs[event.club],skills:source.skills});
     assert.equal(event.frameCount,motion.frames.length);
     assert.deepEqual(event.end,motion.end);
     assert.equal(event.result,motion.result);
   }
   assert.equal((await h.command(a,'ready',{turn:i})).state.phase,'replay');
   assert.equal((await h.read(b)).state.phase,'replay');
   s=(await h.command(b,'ready',{turn:i})).state;
   assert.equal(s.phase,'planning');assert.equal(s.turn,i+1);
   assert.deepEqual((await h.command(b,'ready',{turn:i})).state,s);
 }
 assert.equal(s.hole,2);assert.deepEqual(s.players.map(p=>p.ball),[holes[1].tee,holes[1].tee]);
 assert.deepEqual(s.players.map(p=>p.score),[[12],[12]]);
 assert.deepEqual(s.players.map(p=>[p.strokes,p.done]),[[0,false],[0,false]]);
 assert.equal((await h.command(a,'shot',{...shot(a,s),turn:s.turn-1},409)).errorCode,'stale_turn');
});

test('state reads require a token, profile is bounded, and tokens are never returned in snapshots',async t=>{
 const h=await harness(t);
 const a=await h.create('  Ása  ');assert.equal(a.state.players[0].name,'Ása');
 assert.equal((await h.read({code:a.code},401)).errorCode,'unauthorized');
 assert.equal((await h.read({code:a.code,token:'Z'.repeat(32)},401)).errorCode,'unauthorized');
 assert.equal((await h.request('/api/state?code='+a.code+'&token='+a.token)).status,400);
 assert(!JSON.stringify((await h.read(a)).state).includes(a.token));
 const conflict=await h.request('/api/command',{token:a.token,body:{code:a.code,action:'start',token:'a'.repeat(32)}});
 assert.equal(conflict.status,401);
 const badLength=await h.request('/api/create',{body:{player:player('Alice'),length:3}});
 const badName=await h.request('/api/create',{body:{player:player('A\u202EBc'),length:6}});
 const badBuild=await h.request('/api/join',{body:{code:a.code,player:{...player('Invalid'),skills:{...skills,power:200}}}});
 assert.deepEqual([badLength.status,badName.status,badBuild.status],[400,400,400]);
 assert.equal((await h.command(a,'start',{},409)).errorCode,'needs_players');
 await h.join(a.code,'Bob');
 await h.command(a,'start');
 assert.equal((await h.request('/api/join',{body:{code:a.code,player:player('Carl')}})).data.errorCode,'room_started');
 const invalid=await h.command(a,'shot',{turn:1,club:0,target:[0,1e15]},400);
 assert.equal(invalid.errorCode,'invalid_request');
 assert.equal((await h.command(a,'ready',{turn:1},409)).errorCode,'stale_turn');
});

test('large targets clamp and signed input cannot fake a server outcome',async t=>{
 const h=await harness(t),a=await h.create(),b=await h.join(a.code);
 const {state:s}=await h.command(a,'start');
 await h.command(a,'shot',{turn:s.turn,club:0,target:[0,750],curve:10,spin:4,pace:1.35,
   seed:0,from:[0,353],result:'holed',end:[0,353],strokes:0});
 const replay=(await h.command(b,'shot',shot(b,s))).state;
 const event=replay.shots[0],player=replay.players[0];selectHole(1);
 assert.deepEqual(event.from,holes[0].tee);
 assert(Math.hypot(event.target[0]-event.from[0],event.target[1]-event.from[1])<=maxCarry(holes[0].tee,clubs[0],skills,s.weather,10)+1e-8);
 assert.equal(event.pace,1);assert(event.seed>0);assert.notEqual(event.result,'holed');assert(player.strokes>0);
});

test('connected players can plan and replay beyond the previous shot and round limits',async t=>{
 let time=1_000;
 const h=await harness(t,{clock:()=>time}),a=await h.create(),b=await h.join(a.code);
 const {state:planning}=await h.command(a,'start');
 assert.equal(planning.deadline,null);
 await h.command(a,'shot',shot(a,planning));
 // Keep both seats connected for more than six virtual hours without
 // additional shot commands. Neither the old phase nor room timers may fire.
 for(let minute=0;minute<361;minute++){
   time+=60_000;
   const states=await Promise.all([h.read(a),h.read(b)]);
   for(const {state:s} of states){
     assert.equal(s.phase,'planning');
     assert.equal(s.turn,planning.turn);
     assert(s.players.every(p=>p.active&&p.connected));
   }
 }
 const {state:replay}=await h.command(b,'shot',shot(b,planning));
 assert.equal(replay.phase,'replay');
 assert.equal(replay.deadline,null);
 assert.equal(replay.shots.length,2);
 await h.command(a,'ready',{turn:replay.turn});
 for(let minute=0;minute<4;minute++){
   time+=60_000;
   await h.read(a);
   const {state:s}=await h.read(b);
   assert.equal(s.phase,'replay');
   assert.equal(s.turn,replay.turn);
   assert.deepEqual(s.shots,replay.shots);
 }
 const {state:next}=await h.command(b,'ready',{turn:replay.turn});
 assert.equal(next.phase,'planning');
 assert.equal(next.turn,replay.turn+1);
 assert.equal(next.deadline,null);
});

test('reload preserves an unexpired seat; hard offline timeout releases a locked round',async t=>{
 let time=1_000;
 const h=await harness(t,{clock:()=>time}),a=await h.create(),b=await h.join(a.code);
 const {state:s}=await h.command(a,'start');
 await h.command(a,'shot',shot(a,s));
 time+=60_000;
 assert.equal((await h.read(a)).state.players[0].id,a.playerId);
 assert.equal((await h.read(b)).state.players[1].id,b.playerId);
 time+=70_000;
 assert.equal((await h.read(a)).state.phase,'planning');
 time+=51_000;
 const replay=(await h.read(a)).state;
 assert.equal(replay.phase,'replay');
 assert.equal(replay.players[1].active,false);
 assert.equal(replay.players[1].holeReason,'connection_lost');
 assert.equal((await h.read(b)).state.players[1].connected,false);
 assert.equal((await h.command(a,'ready',{turn:1})).state.turn,2);
});

test('explicit departure transfers host, removes blocking seats and invalidates their tokens',async t=>{
 const h=await harness(t),a=await h.create(),b=await h.join(a.code),c=await h.join(a.code,'Carl');
 const left=(await h.command(a,'leave')).state;
 assert.equal(left.hostId,b.playerId);assert.deepEqual(left.players.map(x=>x.id),[b.playerId,c.playerId]);
 assert.equal((await h.read(a,401)).errorCode,'unauthorized');
 const {state:s}=await h.command(b,'start');
 await h.command(b,'shot',shot(b,s));
 const replay=(await h.command(c,'leave')).state;
 assert.deepEqual(replay.shots.map(x=>x.playerId),[b.playerId]);
 assert.equal((await h.command(b,'ready',{turn:1})).state.turn,2);
});

test('strict CORS allows Pages and opted-in dev, with health, size and rate limits',async t=>{
 const h=await harness(t,{origins:['http://127.0.0.1:8000']});
 const ok=await h.request('/api/health');
 assert.deepEqual(ok.data,{ok:true,protocol:'2'});
 assert.equal(ok.headers.get('x-agm-protocol'),'2');
 assert.equal(ok.headers.get('cache-control'),'no-store');
 assert.equal(ok.headers.get('access-control-allow-origin'),origin);
 const local=await h.request('/api/command',{useOrigin:'http://127.0.0.1:8000',method:'OPTIONS',headers:{'Access-Control-Request-Method':'POST'}});
 assert.equal(local.status,204);assert.match(local.headers.get('access-control-allow-headers'),/Authorization/);
 const denied=await h.request('/api/health',{useOrigin:'https://elsewhere.test'});
 assert.equal(denied.status,403);assert.equal(denied.headers.get('access-control-allow-origin'),null);
 const huge=await h.request('/api/join',{body:{code:'ABCDEF',player:player('A'.repeat(4400))}});
 assert.equal(huge.status,413);
 for(let i=1;i<=8;i++){
   const r=await h.request('/api/create',{body:{player:player('User'+i),length:6}});
   assert.equal(r.status,i===8?429:201);
   if(i===8)assert(r.headers.get('retry-after'));
 }
});

test('stale and finished rooms are evicted, and capacity is bounded',async t=>{
 let time=0;
 const h=await harness(t,{clock:()=>time,maxRooms:1}),a=await h.create();
 assert.equal((await h.request('/api/create',{body:{player:player('Carol'),length:6}})).status,503);
 await h.command(a,'leave');
 time+=21*60_000;
 assert.equal((await h.read(a,404)).errorCode,'room_not_found');
 assert.equal((await h.create()).state.phase,'lobby');
});

test('two rooms interleave Burn and Dyke without sharing course or turn weather',async t=>{
 let time=10_000;
 const h=await harness(t,{clock:()=>time}),a=await h.create('First host'),b=await h.join(a.code,'First guest');
 const c=await h.create('Second host'),d=await h.join(c.code,'Second guest');
 let sa=(await h.command(a,'start')).state;
 const sc=(await h.command(c,'start')).state;
 const originalWeather=sc.weather;
 // Advance room A to Dyke while room B stays on Burn.
 for(let i=0;i<12;i++){
  await h.command(a,'shot',shot(a,sa));await h.command(b,'shot',shot(b,sa));
  await h.command(a,'ready',{turn:sa.turn});sa=(await h.command(b,'ready',{turn:sa.turn})).state;
 }
 assert.equal(sa.hole,2);
 time+=25_000;
 await h.command(a,'shot',shot(a,sa));
 await h.command(c,'shot',shot(c,sc));
 const ra=(await h.command(b,'shot',shot(b,sa))).state;
 const rc=(await h.command(d,'shot',shot(d,sc))).state;
 assert.equal(ra.hole,2);assert.equal(rc.hole,1);
 assert.deepEqual(rc.weather,originalWeather);
 for(const room of [rc,ra]){
  for(const event of room.shots){
   selectHole(room.hole);
   const p=room.players.find(p=>p.id===event.playerId);
   const predicted=simulate({...event,club:clubs[event.club],skills:p.skills});
   assert.deepEqual(predicted.end,event.end);
   assert.equal(predicted.frames.length,event.frameCount);
   assert.deepEqual(event.weather,room.weather);
  }
 }
});

test('each multiplayer seat plays its own frozen known 14-club bag and both replies replay it',async t=>{
 const h=await harness(t);
 const buy=(id)=>starterBag.map(x=>x.endsWith('/driver')?id:x);
 const a=await h.checked('/api/create',{body:{player:{...player('Fitted host'),bag:buy('ball-away/driver')},length:6}},201);
 const b=await h.checked('/api/join',{body:{code:a.code,player:{...player('Fitted guest'),bag:buy('pong/driver')} }},200);
 for(const bag of [['imaginary/driver',...starterBag.slice(1)],['ball-away/driver','starter/driver',...starterBag.slice(2)],starterBag.slice(0,13)]){
   assert.equal((await h.request('/api/join',{body:{code:a.code,player:{...player('Bad bag'),bag}}})).status,400);
 }
 assert.deepEqual(b.state.players.map(p=>[p.bag.length,p.bag[0]]),[[14,'ball-away/driver'],[14,'pong/driver']]);
 const {state:planning}=await h.command(a,'start');
 const plan={turn:planning.turn,club:0,target:[12,400],curve:0,spin:32};
 const locked=await h.command(a,'shot',{...plan,bag:buy('python/driver'),clubId:'python/driver',carry:9999});
 assert.equal(locked.state.phase,'planning');
 const {state:replay}=await h.command(b,'shot',plan);
 assert.deepEqual(replay.shots.map(s=>s.clubId),['ball-away/driver','pong/driver']);
 assert.deepEqual((await h.read(b)).state,replay);
 for(const event of replay.shots){
   selectHole(replay.hole);
   const p=replay.players.find(p=>p.id===event.playerId);
   const result=simulate({...event,club:clubById(event.clubId),skills:p.skills});
   assert.deepEqual(result.end,event.end);
   assert.equal(result.frames.length,event.frameCount);
 }
 assert(replay.shots[0].target[1]>replay.shots[1].target[1]);
});


test('stock v2 course defaults and catalog release gate work without changing protocol',async t=>{
 const h=await harness(t),a=await h.create('Stock host'),b=await h.join(a.code,'Stock guest');
 assert.equal(a.state.courseId,OLD_COURSE_ID);assert.equal(b.state.courseId,OLD_COURSE_ID);
 const explicit=await h.create('Explicit host',18,{courseId:OLD_COURSE_ID});
 assert.equal(explicit.state.courseId,OLD_COURSE_ID);
 for(const id of ['pebble-beach','bethpage-black']){
  const r=await h.request('/api/create',{body:{player:player('No staging'),length:6,courseId:id,allowDraft:true}});
  if(TRUE_COURSES_RELEASED){assert.equal(r.status,201);assert.equal(r.data.state.courseId,id);}
  else{assert.equal(r.status,409);assert.equal(r.data.errorCode,'course_unavailable');}
 }
 for(const id of [null,'old-course','../courses/pebble.geo.json']){
  const r=await h.request('/api/create',{body:{player:player('Bad venue'),length:6,courseId:id}});
  assert.equal(r.status,400);assert.equal(r.data.errorCode,'invalid_request');
 }
});

test('course pilot routes simultaneous lobbies, replays and next tees without leaking selection',async t=>{
 const h=await harness(t,{allowDraft:true});
 const A='pebble-beach',B='bethpage-black';
 const field=await Promise.all([
  h.create('First host',6,{courseId:A}),h.create('Second host',9,{courseId:B}),
 ]);
 const [a,c]=field;
 const unsupported=await h.request('/api/join',{body:{code:a.code,player:player('Stock client'),supportsCourses:'true'}});
 assert.equal(unsupported.status,409);assert.equal(unsupported.data.errorCode,'course_client_required');
 const [b,d]=await Promise.all([
  h.join(a.code,'First guest',{supportsCourses:true,courseId:B}),
  h.join(c.code,'Second guest',{supportsCourses:true,courseId:A}),
 ]);
 assert.equal(b.state.courseId,A);assert.equal(d.state.courseId,B);
 const [first,second]=await Promise.all([h.command(a,'start'),h.command(c,'start')]);
 let ra=first.state,rc=second.state;
 assert.notEqual(ra.meters,rc.meters);
 assert.deepEqual(ra.players.map(x=>x.ball),[getCourse(A).holes[0].tee,getCourse(A).holes[0].tee]);
 assert.deepEqual(rc.players.map(x=>x.ball),[getCourse(B).holes[0].tee,getCourse(B).holes[0].tee]);
 function assertReplay(room){
   assert.equal(room.phase,'replay');
   selectHole(room.hole,room.courseId);
   for(const event of room.shots){
    const player=room.players.find(x=>x.id===event.playerId);
    const expected=simulate({...event,club:clubById(event.clubId),skills:player.skills});
    assert.deepEqual(expected.end,event.end);
    assert.deepEqual(expected.landing,event.landing);
    assert.equal(expected.result,event.result);
    assert.equal(expected.frames.length,event.frameCount);
    assert.deepEqual(event.weather,room.weather);
   }
 }
 const advance=async (host,guest,s)=>Promise.all([
  h.command(host,'ready',{turn:s.turn}),
  h.command(guest,'ready',{turn:s.turn}),
 ]).then(()=>h.read(host)).then(x=>x.state);
 const lock=async (host,guest,s)=>Promise.all([
  h.command(host,'shot',{...shot(host,s),courseId:s.courseId===A?B:A}),
  h.command(guest,'shot',shot(guest,s)),
 ]).then(()=>h.read(host)).then(x=>x.state);
 const sentinel=selectHole(2,OLD_COURSE_ID);
 [ra,rc]=await Promise.all([lock(a,b,ra),lock(c,d,rc)]);
 assert.equal(currentCourse.id,OLD_COURSE_ID);
 assert.equal(currentHole.number,sentinel.number);
 assertReplay(ra);assertReplay(rc);
 ra=await advance(a,b,ra);
 // One lobby advances to a later hole while the other remains in replay on 1.
 for(let i=1;i<=16&&ra.hole===1;i++){
  const toWatch=await lock(a,b,ra);assertReplay(toWatch);ra=await advance(a,b,toWatch);
 }
 const next=getCourse(A).holes[1];
 assert.equal(ra.courseId,A);assert.equal(ra.hole,2);
 assert.equal(ra.meters,next.length);assert.equal(ra.par,next.par);
 assert.deepEqual(ra.players.map(x=>x.ball),[next.tee,next.tee]);
 assert.deepEqual((await h.read(c)).state,rc);
 assert.equal((await h.read(d)).state.courseId,B);
 selectHole(1,OLD_COURSE_ID);
});

test('room capacity is enforced and a cache hit cannot override course publication',async t=>{
 const [pilot,normal]=await Promise.all([harness(t,{allowDraft:true,maxRooms:1}),harness(t)]);
 const req=(h,courseId)=>h.request('/api/create',{body:{player:player('Parallel course host'),length:18,courseId}});
 const results=await Promise.all([req(pilot,'augusta-national'),req(pilot,'carnoustie-championship')]);
 assert.deepEqual(results.map(x=>x.status).sort((a,b)=>a-b),[201,503]);
 const admitted=results.find(x=>x.status===201).data.state.courseId;
 const denied=await req(normal,admitted);
 assert(getCourse(admitted));
 if(TRUE_COURSES_RELEASED){assert.equal(denied.status,201);assert.equal(denied.data.state.courseId,admitted);}
 else{assert.equal(denied.status,409);assert.equal(denied.data.errorCode,'course_unavailable');}
});

function finishPrizeRound(g,s,seats){
 for(let i=0;i<100&&s.phase!=='finished';i++){
  assert.equal(s.phase,'planning');
  for(const seat of seats){
   const p=s.players.find(p=>p.id===seat.playerId);
   if(!p.done)s=g.command({code:seat.code,token:seat.token,action:'shot',turn:s.turn,
    club:p.bag.findIndex(id=>id.endsWith('/putter')),target:[p.ball[0]+.12,p.ball[1]],pace:1}).state;
  }
  assert.equal(s.phase,'replay');
  for(const seat of seats)s=g.command({code:seat.code,token:seat.token,action:'ready',turn:s.turn}).state;
 }
 assert.equal(s.finishedReason,'round_complete');
 return s;
}

test('prize snapshot locks at start and settlement persists across authenticated refresh and leave',async ()=>{
 const g=createGame(),a=await g.create({player:player('Alice'),length:6});
 const b=g.join({code:a.code,player:player('Bob')}),c=g.join({code:a.code,player:player('Carl')});
 const send=(seat,action,details={})=>g.command({code:seat.code,token:seat.token,action,...details}).state;
 assert.equal(a.state.prize.pool,1000);
 assert.equal(c.state.prize.pool,3000);
 let s=send(a,'start',{prizePool:99999});
 assert.equal(s.prize.pool,3000);
 assert.deepEqual(s.prize.awards,[]);
 s=send(c,'leave');
 assert.equal(s.prize.pool,3000);
 assert.deepEqual(s.prize.awards,[]);
 s=finishPrizeRound(g,s,[a,b]);
 assert.equal(s.prize.pool,2000);
 assert(s.players.slice(0,2).every(p=>p.score.length===6));
 assert.deepEqual(s.prize.awards,[
  {playerId:a.playerId,place:1,amount:1000},{playerId:b.playerId,place:1,amount:1000},
 ]);
 assert.deepEqual(g.read(a.code,a.token).state.prize,s.prize);
 assert.deepEqual(g.read(b.code,b.token).state.prize,s.prize);
 assert.deepEqual(send(b,'leave').prize,s.prize);
 assert.deepEqual(g.read(a.code,a.token).state.prize,s.prize);
 assert.equal(c.state.prize.roundId,s.prize.roundId);
 const next=await g.create({player:player('Alice'),length:6});
 assert.notEqual(next.state.prize.roundId,s.prize.roundId);
});

test('abandoning a tournament cannot settle any prize',async ()=>{
 let time=0;
 const g=createGame({clock:()=>time}),a=await g.create({player:player('Alice'),length:18});
 const b=g.join({code:a.code,player:player('Bob')});
 g.command({code:a.code,token:a.token,action:'start'});
 time+=120_000;
 const {state:s}=g.read(b.code,b.token);
 assert.equal(s.finishedReason,'all_left');
 assert.equal(s.prize.pool,0);
 assert.deepEqual(s.prize.awards,[]);
});

test('a sole finisher gets only a one-player purse when the other starter forfeits',async ()=>{
 const g=createGame(),a=await g.create({player:player('Alice'),length:6});
 const b=g.join({code:a.code,player:player('Bob')});
 const initial=g.command({code:a.code,token:a.token,action:'start'}).state;
 assert.equal(initial.prize.pool,2000);
 const left=g.command({code:b.code,token:b.token,action:'leave'}).state;
 assert.deepEqual(left.prize.awards,[]);
 const result=finishPrizeRound(g,left,[a]);
 assert.equal(result.prize.pool,1000);
 assert.deepEqual(result.prize.awards,[{playerId:a.playerId,place:1,amount:1000}]);
});


test('tee uses highest total first; subsequent strokes use distance to the hole including lateral distance',()=>{
 const player=(id,score,ball,strokes=0,extra={})=>({id,score,ball,strokes,active:true,done:false,...extra});
 const a=player('a',[4,4],[0,0]), b=player('b',[3,6],[0,0]), c=player('c',[6,5],[0,0]);
 const d=player('d',[9,9],[0,0],0,{active:false});
 assert.deepEqual(strokeOrder([a,b,c,d],[0,20]).map(p=>p.id),['c','b','a']);
 const equal=player('equal',[5,4],[0,0]);
 assert.deepEqual(strokeOrder([b,equal],[0,20]).map(p=>p.id),['b','equal']);
 const fartherSide={...c,ball:[12,19],strokes:2},front={...b,ball:[0,14],strokes:2};
 const holed={...a,ball:[0,20],strokes:2,done:true};
 assert.deepEqual(strokeOrder([holed,front,fartherSide,d],[0,20]).map(p=>p.id),['c','b']);
});

test('the farther golfer replays first for both HTTP clients even when they locked before the nearer golfer',async t=>{
 const h=await harness(t),a=await h.create('Near'),b=await h.join(a.code,'Far');
 const first=(await h.command(a,'start')).state;
 const drive={turn:first.turn,club:0,target:[0,170],pace:1,curve:0,spin:0};
 await h.command(b,'shot',shot(b,first));
 const replay=(await h.command(a,'shot',drive)).state;
 assert.deepEqual(replay.shots.map(p=>p.playerId),[a.playerId,b.playerId]);
 await h.command(a,'ready',{turn:first.turn});
 const next=(await h.command(b,'ready',{turn:first.turn})).state;
 await h.command(b,'shot',shot(b,next));
 const resumed=(await h.command(a,'shot',shot(a,next))).state;
 assert.deepEqual(resumed.shots.map(p=>p.playerId),[b.playerId,a.playerId]);
 assert.deepEqual((await h.read(b)).state.shots,resumed.shots);
});

test('both multiplayer players get the same weather for every stroke and replay until the next tee',async t=>{
 let time=10_000;
 const h=await harness(t,{clock:()=>time}),a=await h.create('Weather host'),b=await h.join(a.code,'Weather guest');
 let s=(await h.command(a,'start')).state;
 const first=s.weather;
 for(let i=0;i<holes[0].par+8;i++){
   // In a real round this crosses multiple wind cycles and potential
   // shower windows; polling keeps both seats connected.
   time+=35_000;
   assert.deepEqual((await h.read(a)).state.weather,first);
   assert.deepEqual((await h.read(b)).state.weather,first);
   await h.command(a,'shot',shot(a,s));
   const replay=(await h.command(b,'shot',shot(b,s))).state;
   assert.deepEqual(replay.weather,first);
   assert(replay.shots.every(x=>JSON.stringify(x.weather)===JSON.stringify(first)));
   time+=11_000;
   await h.command(a,'ready',{turn:s.turn});
   s=(await h.command(b,'ready',{turn:s.turn})).state;
   if(s.hole===1)assert.deepEqual(s.weather,first);else break;
 }
 assert.equal(s.hole,2);
 assert.notDeepEqual(s.weather,first);
 assert.deepEqual((await h.read(a)).state.weather,s.weather);
 await h.command(a,'shot',shot(a,s));
 const replay=(await h.command(b,'shot',shot(b,s))).state;
 assert(replay.shots.every(x=>JSON.stringify(x.weather)===JSON.stringify(s.weather)));
});

test('course sections agree across host and guest and keep the correct hole numbers and prize',async t=>{
 const h=await harness(t);
 for(const [length,section,first,last] of [[6,'front',1,6],[9,'middle',5,13],[12,'back',7,18],[18,'full',1,18]]){
  const host=await h.create('Alice',length,{section});
  const guest=await h.join(host.code);
  assert.deepEqual([host.state.hole,guest.state.firstHole,guest.state.lastHole,guest.state.section],[first,first,last,section]);
  assert.deepEqual(guest.state.players.map(p=>p.ball),[holes[first-1].tee,holes[first-1].tee]);
  assert.equal(guest.state.par,holes[first-1].par);
  assert.equal(guest.state.prize.pool,2*length*1000/6);
 }
 assert.equal((await h.request('/api/create',{body:{player:player('Alice'),length:18,section:'back'}})).status,400);
});

test('back six plays holes 13 through 18, then scores and awards exactly six holes',async ()=>{
 const g=createGame(),a=await g.create({player:player('Alice'),length:6,section:'back'}),b=g.join({code:a.code,player:player('Bob')});
 const command=(who,action,extra={})=>g.command({code:a.code,token:who.token,action,...extra}).state;
 let s=command(a,'start');
 const played=[];
 while(s.phase!=='finished'){
  assert(s.turn<100);
  if(played.at(-1)!==s.hole)played.push(s.hole);
  const aPlan=shot(a,s),bPlan=shot(b,s);
  if(!s.players[0].done)s=command(a,'shot',aPlan);
  if(!s.players[1].done)s=command(b,'shot',bPlan);
  const turn=s.turn;
  command(a,'ready',{turn});s=command(b,'ready',{turn});
 }
 assert.deepEqual(played,[13,14,15,16,17,18]);
 assert.equal(s.finishedReason,'round_complete');
 assert(s.players.every(p=>p.score.length===6));
 assert.equal(s.prize.pool,2000);
});

test('career training affects multiplayer shots without changing a legacy player or accepting out-of-range points',async t=>{
 const h=await harness(t),career={...player('Trained'),training:{power:35,control:7,curve:11,spin:200}};
 const a=await h.create('Trained',6,{player:career}),b=await h.join(a.code,'Base');
 const expected={power:48,control:20,curve:23,spin:200};
 assert.deepEqual(b.state.players.map(p=>p.skills),[expected,skills]);
 assert.deepEqual((await h.read(a)).state.players[0].skills,expected);
 assert.equal((await h.request('/api/join',{body:{code:a.code,player:{...career,training:{...career.training,power:201}}}})).status,400);
 const {state:s}=await h.command(a,'start');
 const target=[s.players[0].ball[0],s.players[0].ball[1]+480];
 const intent={turn:s.turn,club:0,target,curve:0,spin:0,pace:1};
 await h.command(a,'shot',intent);
 const {state:replay}=await h.command(b,'shot',intent);
 const [trained,base]=replay.shots;
 assert(trained.target[1]>base.target[1]);
 for(const event of replay.shots){
  selectHole(replay.hole);
  const result=simulate({...event,club:clubById(event.clubId),skills:replay.players.find(p=>p.id===event.playerId).skills});
  assert.equal(event.frameCount,result.frames.length);
 }
});

test('multiplayer replicates an allowlisted visor face while legacy players keep their original profile',async t=>{
 const h=await harness(t),p=player('Face Host');
 p.parts[0].face='foxfire';
 const a=await h.create('unused',6,{player:p});
 const b=await h.join(a.code,'Face Guest');
 assert.equal(a.state.players[0].parts[0].face,'foxfire');
 assert.equal(b.state.players.find(v=>v.id===a.playerId).parts[0].face,'foxfire');
 assert.equal(Object.hasOwn(b.state.players.find(v=>v.id===b.playerId).parts[0],'face'),false);
 p.parts[0].face='not-an-option';
 assert.equal((await h.request('/api/create',{body:{player:p,length:6}})).status,400);
 p.parts[0].face='foxfire';p.parts[3].face='foxfire';
 assert.equal((await h.request('/api/create',{body:{player:p,length:6}})).status,400);
});

test('both new championship venues run independent authoritative replays',async t=>{
 const h=await harness(t);
 for(const courseId of ['skyfoundry-championship','north-pole-open']){
  const a=await h.create('Venue Host',18,{courseId}),b=await h.join(a.code,'Venue Guest',{supportsCourses:true});
  const planning=(await h.command(a,'start')).state;
  assert.equal(planning.courseId,courseId);
  assert.equal(planning.lastHole,18);
  assert.equal(planning.weather.rain,0);
  assert.equal(planning.weather.wet,0);
  if(courseId==='skyfoundry-championship'){
   assert.deepEqual([planning.weather.side,planning.weather.tail,planning.weather.gust],[0,0,0]);
  }
  await h.command(a,'shot',shot(a,planning));
  const settled=(await h.command(b,'shot',shot(b,planning))).state;
  assert.equal(settled.phase,'replay');
  assert.equal(settled.shots.length,2);
  assert.ok(settled.shots.every(s=>Number.isFinite(s.end[0])&&Number.isFinite(s.end[1])));
  assert.deepEqual((await h.read(a)).state,settled);
  await h.command(a,'ready',{turn:settled.turn});
  const next=(await h.command(b,'ready',{turn:settled.turn})).state;
  assert.equal(next.phase,'planning');
  assert.equal(next.turn,settled.turn+1);
 }
});

test('room chat is opt-in, authenticated, ordered, and independent of play state',async t=>{
 let time=1000;
 const h=await harness(t,{clock:()=>time}),a=await h.create('Alice'),b=await h.join(a.code,'Bob'),other=await h.create('Other');
 const chat=(who,after=0,expect=200)=>h.checked('/api/state?code='+who.code+'&chatAfter='+after,{token:who.token},expect);
 const {state:before}=await h.command(a,'start');
 assert.equal(before.chatAvailable,true);
 assert.deepEqual((await chat(b)).chat,[]);
 const msg='Hallå 🏌️ <b>ny runda</b>';
 await h.command(a,'chat',{text:'  '+msg+'  ',name:'Spoofed',id:900});
 const received=await chat(b);
 assert.deepEqual(received.state,before);
 assert.deepEqual(received.chat,[{id:1,playerId:a.playerId,name:'Alice',text:msg}]);
 assert(!Object.hasOwn(await h.read(b),'chat'));
 assert.deepEqual((await chat(b,1)).chat,[]);
 assert.deepEqual((await chat(other)).chat,[]);
 assert.equal((await chat({...b,code:other.code},0,401)).errorCode,'unauthorized');
 assert.equal((await chat({code:a.code},0,401)).errorCode,'unauthorized');
 assert.equal((await chat(b,'1&chatAfter=2',400)).errorCode,'invalid_request');
 assert.equal((await chat(b,'-1',400)).errorCode,'invalid_request');
 assert.equal((await h.command(b,'chat',{text:'    '},400)).errorCode,'invalid_request');
 assert.equal((await h.command(b,'chat',{text:'X'.repeat(161)},400)).errorCode,'invalid_request');
 assert.equal((await h.command(a,'chat',{text:'Too soon'},429)).errorCode,'chat_rate_limited');
 time+=1250;
 await h.command(b,'chat',{text:'Second line'});
 assert.deepEqual((await chat(a,1)).chat.map(x=>x.text),['Second line']);
 for(let i=0;i<32;i++){
  time+=1250;
  await h.command(a,'chat',{text:String(i)});
 }
 const newest=(await chat(b)).chat;
 assert.equal(newest.length,32);
 assert.deepEqual([newest[0].id,newest.at(-1).id],[3,34]);
 await h.command(b,'leave');
 assert.equal((await chat(b,0,401)).errorCode,'unauthorized');
});
