import {robotPartFaceValid} from '../robot-face-choice.mjs';
import {randomBytes,randomInt} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {OLD_COURSE_ID,courseEntry,currentCourse,currentHole,getCourse,loadCourse,selectHole} from '../course.mjs';
import {limitTarget,maxCarry,simulate,skillNames,validBuild} from '../golf.mjs';
import {clubById,starterClubs} from '../equipment.mjs';
import {ROUND_OPTIONS,multiplayerSections} from '../round.mjs';
import {multiplayerPrizeAwards,multiplayerPrizePool} from '../multiplayer-prizes.mjs';
import {weatherForVenue} from '../weather.mjs';

export const PROTOCOL_VERSION='2';
export const ROOM_SIZE=6;
const CODE_ALPHABET='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const TOKEN=/^[A-Za-z0-9_-]{32}$/;
const ACTIVE_GRACE=120_000, LOBBY_IDLE=45*60_000, FINISHED_IDLE=20*60_000;
const finite=(x,lo,hi)=>typeof x==='number'&&Number.isFinite(x)&&x>=lo&&x<=hi;

export class GameError extends Error {
 constructor(status,code,message){super(message);this.status=status;this.code=code;}
}
const fail=(status,code,message)=>{throw new GameError(status,code,message);};
const invalid=(message='Invalid request.')=>fail(400,'invalid_request',message);
const defaultCourse=getCourse(OLD_COURSE_ID);

function courseUnavailable(){fail(409,'course_unavailable','This course is not available in multiplayer.');}
function cleanCourseId(value){
 if(value===undefined)return OLD_COURSE_ID;
 if(typeof value!=='string'||value.length>48||!courseEntry(value))invalid('Choose a known course.');
 return value;
}
const unavailableFile={ok:false,status:404};
async function readCourseFile(url){
 // The registry supplies a URL to a bundled asset in the fixed courses
 // directory. A lobby never provides a path or URL.
 const path=typeof url==='object'&&url?.href;
 const prefix=new URL('../courses/',import.meta.url).href;
 if(typeof path!=='string'||!path.startsWith(prefix)||!/^[-a-z0-9]+\.(?:geo|height|relief)\.json$/.test(path.slice(prefix.length)))
   throw new TypeError('Expected a bundled course data file.');
 try{
  const bytes=await readFile(url,'utf8');
  return {ok:true,json:async()=>JSON.parse(bytes)};
 }catch(error){if(error?.code==='ENOENT')return unavailableFile;throw error;}
}
const roomHole=room=>room.course.holes[room.hole-1];
function inRoomHole(room,operation){
 // The simulator uses module-scoped terrain. Select and restore synchronously
 // so HTTP concurrency and timer-driven advancement cannot share a hole.
 const beforeId=currentCourse.id,beforeNumber=currentHole.number;
 const changed=beforeId!==room.course.id||beforeNumber!==room.hole;
 if(changed)selectHole(room.hole,room.course.id);
 try{return operation();}
 finally{if(changed)selectHole(beforeNumber,beforeId);}
}


const starterIds=starterClubs.map(c=>c.id);
function cleanBag(value){
 if(value===undefined)return starterIds.slice();
 if(!Array.isArray(value)||value.length!==starterIds.length)invalid('Choose a complete 14-club bag.');
 const profiles=new Map();
 for(const id of value){
  const c=typeof id==='string'&&id.length<=64?clubById(id):null;
  if(!c||profiles.has(c.slot))invalid('Use one known club per slot.');
  profiles.set(c.slot,c.id);
 }
 return starterClubs.map(c=>profiles.get(c.slot));
}

function cleanPlayer(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||typeof value.name!=='string')invalid('Enter a player name.');
 const name=value.name.trim().normalize('NFC');
 if([...name].length<2||[...name].length>24||/[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/u.test(name))
    invalid('Use 2–24 characters without invisible control characters for your player name.');
 if(!Array.isArray(value.parts)||value.parts.length!==4||!value.parts.every((p,i)=>p&&Number.isInteger(p.model)&&p.model>=0&&p.model<50&&typeof p.color==='string'&&/^#[a-f\d]{6}$/i.test(p.color)&&robotPartFaceValid(p,i)))
    invalid('Invalid robot parts.');
 const s=value.skills;
 if(!s||typeof s!=='object'||!validBuild(s))invalid('Allocate all 50 starting skill points.');
 const training=value.training;
 if(training!==undefined&&(!training||typeof training!=='object'||Array.isArray(training)||
    Object.keys(training).length!==skillNames.length||!skillNames.every(k=>Object.hasOwn(training,k)&&Number.isInteger(training[k])&&training[k]>=0&&training[k]<=200)))
   invalid('Invalid career training points.');
 const skills=Object.fromEntries(skillNames.map(k=>[k,Math.min(200,s[k]+(training?.[k]??0))]));
 return {name,bag:cleanBag(value.bag),parts:value.parts.map(({model,color,face})=>({model,color:color.toLowerCase(),...(face?{face}:{})})),skills};
}
function cleanCode(value){
 if(typeof value!=='string')invalid('Enter a valid lobby code.');
 const code=value.trim().toUpperCase();
 if(!/^[A-HJ-NP-Z2-9]{6}$/.test(code))invalid('Enter a valid six-character lobby code.');
 return code;
}
function cleanIntent(value,bag){
 const {turn,club,target,curve=0,spin=0,pace=1}=value;
 if(!Number.isSafeInteger(turn)||turn<1||turn>10000||!Number.isInteger(club)||club<0||club>=bag.length||
    !Array.isArray(target)||target.length!==2||!target.every(t=>finite(t,-2000,2000))||
    !finite(curve,-55,55)||!finite(spin,-100,100)||!finite(pace,.65,1.35))invalid('Invalid shot plan.');
 const selected=clubById(bag[club]);
 return {turn,club,target:[target[0],target[1]],curve:selected.loft?curve:0,spin:selected.loft?spin:0,pace:selected.loft?1:pace};
}
const sameIntent=(a,b)=>a.turn===b.turn&&a.club===b.club&&a.target.every((x,i)=>x===b.target[i])&&a.curve===b.curve&&a.spin===b.spin&&a.pace===b.pace;

// The planning barrier is simultaneous, but every client watches these
// strokes in the same game order, never in the order plans arrived.
export function strokeOrder(players,pin){
 const playing=players.filter(p=>p.active&&!p.done);
 if(playing.every(p=>p.strokes===0)){
   // Reverse leaderboard order off the tee. All players have completed
   // the same number of holes; aggregate strokes and total to par rank alike.
   const score=p=>p.score.reduce((sum,n)=>sum+(n??0),0);
   return playing.sort((a,b)=>score(b)-score(a)); // equal totals: stable lobby order
 }
 const distanceSquared=p=>(p.ball[0]-pin[0])**2+(p.ball[1]-pin[1])**2;
 return playing.sort((a,b)=>distanceSquared(b)-distanceSquared(a));
}

const CHAT_RETENTION=32, CHAT_LIMIT=160, CHAT_INTERVAL=1200;

export function createGame({clock=Date.now,maxRooms=80,allowDraft=false}={}){
 const rooms=new Map();
 function weather(room,now){
   const h=roomHole(room);
   return weatherForVenue(h,room.seed,now-(room.startedAt??now));
 }
 function bump(room){room.revision++;}
 const active=room=>room.players.filter(p=>p.active);
 function state(room,now){
   const h=roomHole(room);
   return {
     code:room.code,courseId:room.course.id,phase:room.phase,hostId:room.hostId,length:room.length,firstHole:room.firstHole,lastHole:room.lastHole,section:room.section,hole:room.hole,turn:room.turn,
     revision:room.revision,chatAvailable:true,par:h.par,meters:h.length,weather:room.weather,deadline:null,
     canStart:room.phase==='lobby'&&active(room).length>=2,finishedReason:room.finishedReason,
     prize:{pool:room.prizePool??multiplayerPrizePool(room.length,active(room).length),roundId:room.roundId,awards:room.prizeAwards},
     players:room.players.map(({id,name,parts,skills,bag,ball,strokes,done,score,active,lastSeen,holeReason})=>({
       id,name,parts,skills,bag:bag.slice(),ball,strokes,done,score,active,holeReason,
       connected:active&&now-lastSeen<ACTIVE_GRACE,
       submitted:room.phase==='planning'&&room.pending.has(id),
       ready:room.phase==='replay'&&room.ready.has(id),
     })),
     shots:room.phase==='replay'?room.shots:[],
   };
 }
 function settle(room,reason,now){
   room.phase='finished';room.finishedReason=reason;room.pending.clear();room.ready.clear();room.shots=[];
   if(reason==='round_complete')room.prizeAwards=multiplayerPrizeAwards(room.length,room.players);
   room.prizePool=room.prizeAwards.reduce((sum,a)=>sum+a.amount,0);
   room.closedAt=now;bump(room);
 }
 function openTurn(room){
   room.phase='planning';room.turn++;room.pending.clear();room.ready.clear();room.shots=[];
   bump(room);
 }
 function completeBarrier(room,now){
   const remaining=active(room);
   if(!remaining.length){settle(room,'all_left',now);return;}
   if(remaining.every(p=>p.done)){
     for(const p of room.players)p.score.push(p.active?p.strokes:null);
     if(room.hole===room.lastHole){settle(room,'round_complete',now);return;}
     room.hole++;room.weather=weather(room,now);
     for(const p of remaining){
       p.ball=roomHole(room).tee.slice();p.strokes=0;p.done=false;p.holeReason=null;
     }
   }
   openTurn(room);
 }
 function resolve(room,now){
   const cap=roomHole(room).par+8;
   const payload=inRoomHole(room,()=>{
    const result=[];
    for(const p of strokeOrder(room.players,roomHole(room).pin)){
     const shot=room.pending.get(p.id);
     if(!shot)continue;
     const {club,target,curve,spin,pace}=shot;
     const from=p.ball.slice(), seed=randomInt(1,2**30);
     const clubId=p.bag[club],out=simulate({from,target,club:clubById(clubId),curve,spin,pace,skills:p.skills,weather:room.weather,seed});
     const penalty=out.result==='water'||out.result==='out';
     const strokes=Math.min(cap,p.strokes+1+Number(penalty));
     const done=out.result==='holed'||strokes>=cap;
     result.push({playerId:p.id,from,target,club,clubId,curve,spin,pace,seed,weather:room.weather,
       end:out.end,result:out.result,landing:out.landing,strokes,done,penalty,frameCount:out.frames.length});
    }
    return result;
   });
   for(const shot of payload){
     const p=room.players.find(v=>v.id===shot.playerId);
     p.ball=shot.end;p.strokes=shot.strokes;p.done=shot.done;
     p.holeReason=shot.result==='holed'?'holed':shot.done?'stroke_limit':null;
   }
   room.pending.clear();room.ready.clear();
   if(!payload.length){completeBarrier(room,now);return;}
   room.shots=payload;room.phase='replay';
   bump(room);
 }
 function advance(room,now){
   if(room.phase==='planning'){
     const inPlay=active(room).filter(p=>!p.done);
     if(!inPlay.length){completeBarrier(room,now);return;}
     if(inPlay.every(p=>room.pending.has(p.id)))resolve(room,now);
   }else if(room.phase==='replay'&&active(room).every(p=>room.ready.has(p.id))){
     completeBarrier(room,now);
   }
 }
 function remove(room,p,reason,now){
   if(!p.active)return;
   p.active=false;p.done=true;p.holeReason=reason;room.pending.delete(p.id);room.ready.delete(p.id);
   if(reason==='left'||room.phase==='lobby')room.tokens.delete(p.token);
   if(room.phase==='lobby')room.players=room.players.filter(v=>v!==p);
   if(room.hostId===p.id)room.hostId=active(room)[0]?.id??null;
   bump(room);
   if(!active(room).length&&room.phase!=='finished')settle(room,'all_left',now);
 }
 function refresh(room,now){
   if(room.phase==='finished')return;
   const expired=active(room).filter(p=>now-p.lastSeen>=ACTIVE_GRACE);
   if(expired.length){
     for(const p of expired)remove(room,p,'connection_lost',now);
     advance(room,now);
   }
 }
 function expired(room,now){
   if(room.closedAt!==null)return now-room.closedAt>=FINISHED_IDLE;
   return room.phase==='lobby'&&now-room.lastLobbyAction>=LOBBY_IDLE;
 }
 function find(value,now){
   const code=cleanCode(value),room=rooms.get(code);
   if(!room)fail(404,'room_not_found','This lobby does not exist or has expired.');
   if(expired(room,now)){rooms.delete(code);fail(404,'room_not_found','This lobby does not exist or has expired.');}
   return room;
 }
 function auth(code,token,now){
   const room=find(code,now);
   let player=typeof token==='string'&&TOKEN.test(token)&&room.tokens.get(token);
   if(!player)fail(401,'unauthorized','This session is no longer available.');
   if(player.active&&now-player.lastSeen<ACTIVE_GRACE)player.lastSeen=now;
   refresh(room,now);
   if(!room.tokens.has(token))fail(401,'unauthorized','This session is no longer available.');
   return {room,player};
 }
 function newPlayer(profile,room,now){
   if(active(room).some(p=>p.name.toLocaleLowerCase('en-US')===profile.name.toLocaleLowerCase('en-US')))
     fail(409,'name_taken','That player name is already in this lobby.');
   const token=randomBytes(24).toString('base64url');
   const p={...profile,id:randomBytes(8).toString('hex'),token,ball:roomHole(room).tee.slice(),
     lastSeen:now,active:true,done:false,strokes:0,score:[],holeReason:null,lastSubmission:null,lastReady:0,lastChatAt:-Infinity};
   room.players.push(p);room.tokens.set(token,p);room.lastLobbyAction=now;bump(room);
   if(!room.hostId)room.hostId=p.id;
   return {code:room.code,token,playerId:p.id,state:state(room,now)};
 }
 function prune(now=clock()){
   for(const [code,room] of rooms){
     if(expired(room,now))rooms.delete(code);else refresh(room,now);
   }
 }
 function checkCapacity(now){
   if(rooms.size>=maxRooms){prune(now);if(rooms.size>=maxRooms)fail(503,'room_capacity','The multiplayer server is busy. Try again shortly.');}
 }
 async function create(value){
   const profile=cleanPlayer(value.player),id=cleanCourseId(value.courseId);
   if(!ROUND_OPTIONS.includes(value.length))invalid('Choose a 6-, 9-, 12- or 18-hole round.');
   if(id!==OLD_COURSE_ID&&allowDraft!==true&&courseEntry(id)?.status!=='published')courseUnavailable();
   checkCapacity(clock());
   let course=defaultCourse;
   if(id!==OLD_COURSE_ID){
     try{course=await loadCourse(id,{allowDraft,fetchFile:readCourseFile});}
     catch{courseUnavailable();}
   }
   if(!course||course.holes.length<value.length)courseUnavailable();
   const sections=multiplayerSections(value.length,course.holes.length);
   const section=value.section===undefined?sections[0]:sections.find(s=>s.id===value.section);
   if(!section)invalid('Choose a valid course section for this round length.');
   // Other rooms may be created while draft assets are loading.
   const now=clock();checkCapacity(now);
   let code;
   do{code=Array.from({length:6},()=>CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('');}while(rooms.has(code));
   const room={code,course,seed:randomInt(1,1_000_000),length:value.length,phase:'lobby',hole:section.first,firstHole:section.first,lastHole:section.last,section:section.id,turn:0,
     hostId:null,revision:0,players:[],shots:[],pending:new Map(),ready:new Set(),tokens:new Map(),
     startedAt:null,closedAt:null,lastLobbyAction:now,finishedReason:null,
     roundId:randomBytes(16).toString('hex'),prizePool:null,prizeAwards:[],chat:[],nextChatId:1};
   room.weather=weather(room,now);
   const reply=newPlayer(profile,room,now);rooms.set(code,room);return reply;
 }
 function join(value){
   const now=clock(),profile=cleanPlayer(value.player),room=find(value.code,now);
   refresh(room,now);
   if(room.phase!=='lobby')fail(409,'room_started','This round has already started or ended.');
   if(room.course.id!==OLD_COURSE_ID&&value.supportsCourses!==true)
      fail(409,'course_client_required','Use a course-enabled game client for this lobby.');
   if(room.players.length>=ROOM_SIZE)fail(409,'room_full','This lobby is full.');
   return newPlayer(profile,room,now);
 }
 function turnError(){fail(409,'stale_turn','That turn has already changed. Refresh your lobby.');}
 function command(value){
   const now=clock(),{room,player:p}=auth(value.code,value.token,now);
   const action=value.action;
   if(action==='leave'){
     remove(room,p,'left',now);room.tokens.delete(p.token);if(room.phase==='lobby')room.lastLobbyAction=now;advance(room,now);
     return {state:state(room,now)};
   }
   if(!p.active)fail(409,'inactive_player','You left this round and can now only view it.');
   switch(action){
    case 'chat': {
     if(typeof value.text!=='string'||value.text.length>CHAT_LIMIT)
      invalid('Messages may contain up to '+CHAT_LIMIT+' characters.');
     const text=value.text.replace(/[\p{Cc}\u202A-\u202E\u2066-\u2069]/gu,' ').trim();
     if(!text)invalid('Enter a message.');
     if(now-p.lastChatAt<CHAT_INTERVAL)
      fail(429,'chat_rate_limited','Wait a moment before sending another message.');
     p.lastChatAt=now;
     room.chat.push({id:room.nextChatId++,playerId:p.id,name:p.name,text});
     if(room.chat.length>CHAT_RETENTION)room.chat.shift();
     // Chat never bumps the golf revision or affects planning/replay.
     return {ok:true};
    }
    case 'start': {
     if(room.hostId!==p.id)fail(403,'host_only','Only the host can start the round.');
     if(room.startedAt!==null)break;
     if(room.phase!=='lobby'||active(room).length<2)fail(409,'needs_players','Invite another player first.');
     room.prizePool=multiplayerPrizePool(room.length,active(room).length);
     room.startedAt=now;room.weather=weather(room,now);openTurn(room);break;
    }
    case 'shot': {
     const intent=cleanIntent(value,p.bag);
     if(p.lastSubmission&&sameIntent(p.lastSubmission,intent))break;
     if(room.phase!=='planning'||intent.turn!==room.turn||p.done)turnError();
     if(room.pending.has(p.id))fail(409,'shot_locked','Your shot is already locked for this turn.');
     const selected=clubById(p.bag[intent.club]);
     const radius=inRoomHole(room,()=>maxCarry(p.ball,selected,p.skills,room.weather,intent.curve));
     const target=limitTarget(p.ball,intent.target,radius);
     if(Math.hypot(target[0]-p.ball[0],target[1]-p.ball[1])<(selected.loft?.38:.018))invalid('Pick an aim point farther from your ball.');
     room.pending.set(p.id,{...intent,target});p.lastSubmission=intent;bump(room);advance(room,now);break;
    }
    case 'ready': {
     if(!Number.isSafeInteger(value.turn)||value.turn<1)invalid('Invalid replay turn.');
     if(p.lastReady===value.turn)break;
     if(room.phase!=='replay'||value.turn!==room.turn)turnError();
     room.ready.add(p.id);p.lastReady=value.turn;bump(room);advance(room,now);break;
    }
    default: invalid('Unknown lobby command.');
   }
   return {state:state(room,now)};
 }
 return {
   create,join,command,prune,
   read(code,token,chatAfter){
    const now=clock(),{room,player}=auth(code,token,now);
    const reply={state:state(room,now)};
    if(chatAfter!==undefined&&player.active)reply.chat=room.chat.filter(message=>message.id>chatAfter);
    return reply;
   },
   get roomCount(){return rooms.size;},
 };
}
