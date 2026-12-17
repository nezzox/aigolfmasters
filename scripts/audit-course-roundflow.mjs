/** Pass 5: actual loopback protocol-v2 server; no browser/VPS/public traffic. */
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {createServer} from '../server/index.mjs';
import {COURSE_CATALOG,getCourse,selectHole} from '../course.mjs';
import {simulate} from '../golf.mjs';
import {clubById,starterBag} from '../equipment.mjs';

const origin='https://nezzox.github.io';
const skills={power:19,control:19,curve:6,spin:6};
const parts=[8,17,3,11].map(model=>({model,color:'#294143'}));
const driver=['ball-away/driver','pong/driver'];
const profile=(name,id)=>({name,parts,skills,bag:starterBag.map(x=>x==='starter/driver'?id:x)});
const ids=new Set(process.argv.slice(2).filter(x=>!x.startsWith('--report=')));
for(const id of ids)assert(COURSE_CATALOG.some(c=>c.id===id),'Unknown audit course: '+id);
const reportPath=process.argv.find(x=>x.startsWith('--report='))?.split('=').slice(1).join('=');
let now=Date.now();
const server=createServer({allowDraft:true,clock:()=>now});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base='http://127.0.0.1:'+server.address().port;
const audit=[];
const near=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
async function http(path,{body,token}={},expect=200){
 const raw=await fetch(base+path,{method:body?'POST':'GET',headers:{Origin:origin,
   ...(body?{'Content-Type':'application/json'}:{}),...(token?{Authorization:'Bearer '+token}:{})},
   body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(8000)});
 assert.equal(raw.headers.get('X-AGM-Protocol'),'2');
 const value=await raw.json();
 assert.equal(raw.status,expect,path+': '+JSON.stringify(value).slice(0,512));
 return value;
}
const read=(seat,expect=200)=>http('/api/state?code='+encodeURIComponent(seat.code),{token:seat.token},expect);
const join=(code,name,id)=>http('/api/join',{body:{code,player:profile(name,id),supportsCourses:true}});
const command=(seat,action,more={},expect=200)=>http('/api/command',{token:seat.token,body:{code:seat.code,action,...more}},expect);
const seatPlayer=(state,seat)=>state.players.find(p=>p.id===seat.playerId);

function targetFor(hole,p,turn){
 const d=near(p.ball,hole.pin), first=p.strokes===0;
 const club=first?0:d>137?0:d>76?1:d>41?2:d>15?3:4;
 const target=d<.02?[p.ball[0]+.22,p.ball[1]]:[...hole.pin];
 return {turn,club,target,curve:0,spin:0,pace:club===4?1.16:1};
}
async function auditCourse(entry){
 const {id,holeCount}=entry;
 now+=60_000; // test clock, only for the existing per-IP minute bucket
 const a=await http('/api/create',{body:{courseId:id,length:holeCount,player:profile('Round Host',driver[0])}},201);
 assert.equal(a.state.courseId,id);
 assert.equal(a.state.length,holeCount);
 assert.equal(a.state.canStart,false);
 const firstGuest=await join(a.code.toLowerCase(),'Round Guest',driver[1]);
 assert.equal(firstGuest.state.canStart,true);
 await command(firstGuest,'leave');
 assert.equal((await read(firstGuest,401)).errorCode,'unauthorized');
 assert.equal((await read(a)).state.canStart,false);
 const b=await join(a.code,'Round Guest',driver[1]);
 assert.notEqual(b.token,firstGuest.token);
 assert.notEqual(b.playerId,firstGuest.playerId);
 assert.deepEqual((await read(b)).state,b.state);
 assert.deepEqual(b.state.players.map(p=>p.bag[0]),driver);
 assert.equal((await command(b,'start',{},403)).errorCode,'host_only');
 const course=getCourse(id);
 assert.equal(course.holes.length,holeCount);
 let {state:s}=await command(a,'start');
 const scores=[[],[]],seat=[a,b];
 let turns=0,plays=0,firsts=0,penalties=0,holesHoled=0,capped=0,replayBarriers=0;
 for(const hole of course.holes){
  const n=hole.number, cap=hole.par+8;
  now+=60_000; // at most 52 writes in one hole; room remains within seat grace
  assert.equal(s.hole,n);
  assert.equal(s.courseId,id);
  assert.equal(s.meters,hole.length);
  assert.equal(s.par,hole.par);
  assert.equal(s.phase,'planning');
  assert.equal(s.turn,turns+1);
  assert.deepEqual(s.players.map(p=>p.ball),[hole.tee,hole.tee]);
  assert.deepEqual(s.players.map(p=>p.score),scores);
  assert(s.players.every(p=>!p.done&&p.strokes===0&&p.holeReason===null));
  let localTurn=0;
  while(s.hole===n&&s.phase==='planning'){
   const playing=seat.filter(who=>!seatPlayer(s,who).done);
   assert(playing.length>0&&localTurn<cap,id+' hole '+n+' failed to complete');
   const turn=s.turn,plans=playing.map(who=>targetFor(hole,seatPlayer(s,who),turn));
   turns++;localTurn++;
   if(playing.length===2){
    const waiting=(await command(b,'shot',plans[1])).state;
    assert.equal(waiting.phase,'planning');
    assert.equal(waiting.turn,turn);
    assert.deepEqual(waiting.shots,[]);
    assert.equal(seatPlayer(waiting,b).submitted,true);
    assert.equal(seatPlayer(waiting,a).submitted,false);
    if(localTurn===1)assert.deepEqual((await read(a)).state,waiting);
   }
   const replay=(await command(playing[0],'shot',plans[0])).state;
   assert.equal(replay.phase,'replay');
   assert.equal(replay.turn,turn);
   assert.equal(replay.courseId,id);
   // Plans are submitted independently of replay order: worst overall
   // score goes first from the tee, otherwise farthest from the pin.
   const order=playing.map(who=>seatPlayer(s,who));
   if(order.every(p=>p.strokes===0)){
    const total=p=>p.score.reduce((sum,n)=>sum+(n??0),0);
    order.sort((a,b)=>total(b)-total(a));
   }else order.sort((a,b)=>near(b.ball,hole.pin)-near(a.ball,hole.pin));
   assert.deepEqual(replay.shots.map(p=>p.playerId),order.map(p=>p.id));
   if(localTurn===1){
    assert.deepEqual((await read(b)).state,replay);
    assert.deepEqual(seat.map(p=>replay.shots.find(x=>x.playerId===p.playerId)?.clubId),driver);
    firsts+=2;
   }
   selectHole(n,id);
   for(const event of replay.shots){
    const p=s.players.find(x=>x.id===event.playerId);
    assert.deepEqual(event.from,p.ball);
    assert.deepEqual(event.weather,s.weather);
    assert.equal(event.clubId,p.bag[event.club]);
    const expected=simulate({...event,club:clubById(event.clubId),skills:p.skills});
    assert.deepEqual(event.landing,expected.landing);
    assert.deepEqual(event.end,expected.end);
    assert.equal(event.result,expected.result);
    assert.equal(event.frameCount,expected.frames.length);
    assert.equal(event.penalty,['water','out'].includes(expected.result));
    assert.equal(event.strokes,Math.min(cap,p.strokes+1+Number(event.penalty)));
    assert.equal(event.done,event.result==='holed'||event.strokes===cap);
    plays++;penalties+=Number(event.penalty);
    if(event.result==='holed')holesHoled++;else if(event.done)capped++;
   }
   const waitForB=(await command(a,'ready',{turn})).state;
   assert.equal(waitForB.phase,'replay');
   assert.equal(waitForB.turn,turn);
   assert.equal(seatPlayer(waitForB,a).ready,true);
   assert.equal(seatPlayer(waitForB,b).ready,false);
   replayBarriers++;
   s=(await command(b,'ready',{turn})).state;
   if(s.hole!==n||s.phase==='finished'){
    assert(replay.players.every(p=>p.done));
    replay.players.forEach((p,i)=>scores[i].push(p.strokes));
    if(n===holeCount){assert.equal(s.phase,'finished');assert.equal(s.turn,turn);}
    else {assert.equal(s.hole,n+1);assert.equal(s.turn,turn+1);}
   }else assert.equal(s.turn,turn+1);
  }
  assert.equal(scores[0].length,n);
 }
 assert.equal(s.finishedReason,'round_complete');
 assert.deepEqual(s.players.map(p=>p.score),scores);
 assert.deepEqual((await read(a)).state,(await read(b)).state);
 assert.equal((await http('/api/join',{body:{code:a.code,player:profile('Late Join',driver[1]),supportsCourses:true}},409)).errorCode,'room_started');
 await command(b,'leave');
 assert.equal((await read(b,401)).errorCode,'unauthorized');
 return {id,status:'pass',holes:s.hole,firsts,turns,plays,replayBarriers,penalties,holesHoled,capped,totals:scores.map(score=>score.reduce((a,b)=>a+b,0))};
}
try{
 for(const entry of COURSE_CATALOG.filter(c=>!ids.size||ids.has(c.id))){
  try{
   const row=await auditCourse(entry);audit.push(row);
   console.log(row.id+': '+row.holes+'/'+entry.holeCount+' holes, '+row.plays+' deterministic shots, '+row.replayBarriers+' replay barriers; '+row.holesHoled+' holed, '+row.capped+' capped');
  }catch(error){
   audit.push({id:entry.id,status:'fail',error:error.message});process.exitCode=1;console.error(entry.id+': '+error.stack);
  }
 }
 if(reportPath)await writeFile(reportPath,JSON.stringify(audit,null,2)+'\n');
 console.log('Roundflow: '+audit.filter(x=>x.status==='pass').length+'/'+audit.length+' venues, '+audit.reduce((s,x)=>s+(x.holes??0),0)+' completed holes; '+audit.reduce((s,x)=>s+(x.plays??0),0)+' deterministic shots.');
}finally{
 server.closeAllConnections();
 await new Promise(resolve=>server.close(resolve));
}
