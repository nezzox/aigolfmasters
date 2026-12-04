import {randomBytes,randomInt} from 'node:crypto';
import {holes,selectHole} from '../course.mjs';
import {limitTarget,maxCarry,simulate,validBuild} from '../golf.mjs';
import {clubById,starterClubs} from '../equipment.mjs';
import {ROUND_OPTIONS} from '../round.mjs';
import {weatherAt,windOnHole} from '../weather.mjs';

export const PROTOCOL_VERSION='2';
export const ROOM_SIZE=6;
const CODE_ALPHABET='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const TOKEN=/^[A-Za-z0-9_-]{32}$/;
const ACTIVE_GRACE=120_000, LOBBY_IDLE=45*60_000, ACTIVE_IDLE=35*60_000;
const ROOM_HARD_TTL=6*60*60_000, FINISHED_IDLE=20*60_000;
const PLAN_LIMIT=180_000, REPLAY_LIMIT=140_000;
const finite=(x,lo,hi)=>typeof x==='number'&&Number.isFinite(x)&&x>=lo&&x<=hi;

export class GameError extends Error {
 constructor(status,code,message){super(message);this.status=status;this.code=code;}
}
const fail=(status,code,message)=>{throw new GameError(status,code,message);};
const invalid=(message='Invalid request.')=>fail(400,'invalid_request',message);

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
 if(!Array.isArray(value.parts)||value.parts.length!==4||!value.parts.every(p=>p&&Number.isInteger(p.model)&&p.model>=0&&p.model<50&&typeof p.color==='string'&&/^#[a-f\d]{6}$/i.test(p.color)))
    invalid('Invalid robot parts.');
 const s=value.skills;
 if(!s||typeof s!=='object'||!validBuild(s))invalid('Allocate all 50 starting skill points.');
 return {name,bag:cleanBag(value.bag),parts:value.parts.map(({model,color})=>({model,color:color.toLowerCase()})),skills:{power:s.power,control:s.control,curve:s.curve,spin:s.spin}};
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

export function createGame({clock=Date.now,maxRooms=80}={}){
 const rooms=new Map();
 function weather(room,now){
   const h=holes[room.hole-1];
   return windOnHole(weatherAt(room.seed,Math.max(0,now-(room.startedAt??now))/1000),h.bearing);
 }
 function bump(room){room.revision++;}
 function updateDeadline(room,deadline){room.deadline=deadline;bump(room);}
 const active=room=>room.players.filter(p=>p.active);
 function state(room,now){
   const h=holes[room.hole-1];
   return {
     code:room.code,phase:room.phase,hostId:room.hostId,length:room.length,hole:room.hole,turn:room.turn,
     revision:room.revision,par:h.par,meters:h.length,weather:room.weather,deadline:room.deadline,
     canStart:room.phase==='lobby'&&active(room).length>=2,finishedReason:room.finishedReason,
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
   room.closedAt=now;updateDeadline(room,null);
 }
 function openTurn(room,now){
   room.phase='planning';room.turn++;room.pending.clear();room.ready.clear();room.shots=[];
   room.weather=weather(room,now);updateDeadline(room,now+PLAN_LIMIT);
 }
 function completeBarrier(room,now){
   const remaining=active(room);
   if(!remaining.length){settle(room,'all_left',now);return;}
   if(remaining.every(p=>p.done)){
     for(const p of room.players)p.score.push(p.active?p.strokes:null);
     if(room.hole===room.length){settle(room,'round_complete',now);return;}
     room.hole++;
     for(const p of remaining){
       p.ball=holes[room.hole-1].tee.slice();p.strokes=0;p.done=false;p.holeReason=null;
     }
   }
   openTurn(room,now);
 }
 function resolve(room,now){
   // The course module selects a hole globally; no awaits are allowed between
   // selection and these simulations. HTTP then serializes outcomes for replay.
   selectHole(room.hole);
   const payload=[];
   const cap=holes[room.hole-1].par+8;
   for(const p of active(room)){
     const shot=room.pending.get(p.id);
     if(!shot||p.done)continue;
     const {club,target,curve,spin,pace}=shot;
     const from=p.ball.slice(), seed=randomInt(1,2**30);
     const clubId=p.bag[club],out=simulate({from,target,club:clubById(clubId),curve,spin,pace,skills:p.skills,weather:room.weather,seed});
     const penalty=out.result==='water'||out.result==='out';
     const strokes=Math.min(cap,p.strokes+1+Number(penalty));
     const done=out.result==='holed'||strokes>=cap;
     payload.push({playerId:p.id,from,target,club,clubId,curve,spin,pace,seed,weather:room.weather,
       end:out.end,result:out.result,landing:out.landing,strokes,done,penalty,frameCount:out.frames.length});
   }
   for(const shot of payload){
     const p=room.players.find(v=>v.id===shot.playerId);
     p.ball=shot.end;p.strokes=shot.strokes;p.done=shot.done;
     p.holeReason=shot.result==='holed'?'holed':shot.done?'stroke_limit':null;
   }
   room.pending.clear();room.ready.clear();
   if(!payload.length){completeBarrier(room,now);return;}
   room.shots=payload;room.phase='replay';
   updateDeadline(room,now+REPLAY_LIMIT);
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
   if(room.phase==='planning'&&now>=room.deadline){
     for(const p of active(room)){
       if(!p.done&&!room.pending.has(p.id))remove(room,p,'planning_timeout',now);
     }
     advance(room,now);
   }else if(room.phase==='replay'&&now>=room.deadline){
     // A viewer that loses the playback UI doesn't hold up the whole lobby.
     completeBarrier(room,now);
   }
 }
 function expired(room,now){
   if(now-room.createdAt>=ROOM_HARD_TTL)return true;
   if(room.closedAt!==null)return now-room.closedAt>=FINISHED_IDLE;
   return now-room.lastAction>=(room.phase==='lobby'?LOBBY_IDLE:ACTIVE_IDLE);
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
   const p={...profile,id:randomBytes(8).toString('hex'),token,ball:holes[0].tee.slice(),
     lastSeen:now,active:true,done:false,strokes:0,score:[],holeReason:null,lastSubmission:null,lastReady:0};
   room.players.push(p);room.tokens.set(token,p);room.lastAction=now;bump(room);
   if(!room.hostId)room.hostId=p.id;
   return {code:room.code,token,playerId:p.id,state:state(room,now)};
 }
 function prune(now=clock()){
   for(const [code,room] of rooms){
     if(expired(room,now))rooms.delete(code);else refresh(room,now);
   }
 }
 function create(value){
   const now=clock(),profile=cleanPlayer(value.player);
   if(!ROUND_OPTIONS.includes(value.length))invalid('Choose a 6-, 9-, 12- or 18-hole round.');
   if(rooms.size>=maxRooms){prune(now);if(rooms.size>=maxRooms)fail(503,'room_capacity','The multiplayer server is busy. Try again shortly.');}
   let code;
   do{code=Array.from({length:6},()=>CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('');}while(rooms.has(code));
   const room={code,seed:randomInt(1,1_000_000),length:value.length,phase:'lobby',hole:1,turn:0,
     hostId:null,revision:0,players:[],shots:[],pending:new Map(),ready:new Set(),tokens:new Map(),
     startedAt:null,closedAt:null,createdAt:now,lastAction:now,deadline:null,finishedReason:null};
   room.weather=weather(room,now);
   const reply=newPlayer(profile,room,now);rooms.set(code,room);return reply;
 }
 function join(value){
   const now=clock(),profile=cleanPlayer(value.player),room=find(value.code,now);
   refresh(room,now);
   if(room.phase!=='lobby')fail(409,'room_started','This round has already started or ended.');
   if(room.players.length>=ROOM_SIZE)fail(409,'room_full','This lobby is full.');
   return newPlayer(profile,room,now);
 }
 function turnError(){fail(409,'stale_turn','That turn has already changed. Refresh your lobby.');}
 function command(value){
   const now=clock(),{room,player:p}=auth(value.code,value.token,now);
   const action=value.action;
   if(action==='leave'){
     remove(room,p,'left',now);room.tokens.delete(p.token);room.lastAction=now;advance(room,now);
     return {state:state(room,now)};
   }
   if(!p.active)fail(409,'inactive_player','You left this round and can now only view it.');
   switch(action){
    case 'start': {
     if(room.hostId!==p.id)fail(403,'host_only','Only the host can start the round.');
     if(room.startedAt!==null)break;
     if(room.phase!=='lobby'||active(room).length<2)fail(409,'needs_players','Invite another player first.');
     room.lastAction=now;room.startedAt=now;openTurn(room,now);break;
    }
    case 'shot': {
     const intent=cleanIntent(value,p.bag);
     if(p.lastSubmission&&sameIntent(p.lastSubmission,intent))break;
     if(room.phase!=='planning'||intent.turn!==room.turn||p.done)turnError();
     if(room.pending.has(p.id))fail(409,'shot_locked','Your shot is already locked for this turn.');
     selectHole(room.hole);
     const selected=clubById(p.bag[intent.club]);
     const radius=maxCarry(p.ball,selected,p.skills,room.weather,intent.curve);
     const target=limitTarget(p.ball,intent.target,radius);
     if(Math.hypot(target[0]-p.ball[0],target[1]-p.ball[1])<(selected.loft?.38:.018))invalid('Pick an aim point farther from your ball.');
     room.pending.set(p.id,{...intent,target});p.lastSubmission=intent;room.lastAction=now;bump(room);advance(room,now);break;
    }
    case 'ready': {
     if(!Number.isSafeInteger(value.turn)||value.turn<1)invalid('Invalid replay turn.');
     if(p.lastReady===value.turn)break;
     if(room.phase!=='replay'||value.turn!==room.turn)turnError();
     room.ready.add(p.id);p.lastReady=value.turn;room.lastAction=now;bump(room);advance(room,now);break;
    }
    default: invalid('Unknown lobby command.');
   }
   return {state:state(room,now)};
 }
 return {
   create,join,command,prune,
   read(code,token){const now=clock(),{room}=auth(code,token,now);return {state:state(room,now)};},
   get roomCount(){return rooms.size;},
 };
}
