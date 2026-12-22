export const SESSION_KEY='agm.multiplayer.v33';
export const V32_SESSION_KEY='agm.multiplayer.v32';
export const V31_SESSION_KEY='agm.multiplayer.v31';
export const V30_SESSION_KEY='agm.multiplayer.v30';
export const V29_SESSION_KEY='agm.multiplayer.v29';
export const V28_SESSION_KEY='agm.multiplayer.v28';
export const V27_SESSION_KEY='agm.multiplayer.v27';
export const V26_SESSION_KEY='agm.multiplayer.v26';
export const V25_SESSION_KEY='agm.multiplayer.v25';
export const V24_SESSION_KEY='agm.multiplayer.v24';
export const V23_SESSION_KEY='agm.multiplayer.v23';
export const V22_SESSION_KEY='agm.multiplayer.v22';
export const V21_SESSION_KEY='agm.multiplayer.v21';
export const V20_SESSION_KEY='agm.multiplayer.v20';
export const V19_SESSION_KEY='agm.multiplayer.v19';
export const V18_SESSION_KEY='agm.multiplayer.v18';
export const V17_SESSION_KEY='agm.multiplayer.v17';
export const V16_SESSION_KEY='agm.multiplayer.v16';
export const V15_SESSION_KEY='agm.multiplayer.v15';
export const V14_SESSION_KEY='agm.multiplayer.v14';
export const V13_SESSION_KEY='agm.multiplayer.v13';
export const V12_SESSION_KEY='agm.multiplayer.v12';
export const V11_SESSION_KEY='agm.multiplayer.v11';
export const V10_SESSION_KEY='agm.multiplayer.v10';
export const V9_SESSION_KEY='agm.multiplayer.v9';
export const V8_SESSION_KEY='agm.multiplayer.v8';
export const V7_SESSION_KEY='agm.multiplayer.v7';
export const V6_SESSION_KEY='agm.multiplayer.v6';
export const V5_SESSION_KEY='agm.multiplayer.v5';
export const V4_SESSION_KEY='agm.multiplayer.v4';
export const PREVIOUS_SESSION_KEY='agm.multiplayer.v2';
const LEGACY_API='https://85.121.124.60/ai-golf-v2';
const PREVIOUS_API='https://85.121.124.60/ai-golf-v3';
const V4_API='https://85.121.124.60/ai-golf-v4';
const V5_API='https://85.121.124.60/ai-golf-v5';
const V6_API='https://85.121.124.60/ai-golf-v6';
const V7_API='https://85.121.124.60/ai-golf-v7';
const V8_API='https://85.121.124.60/ai-golf-v8';
const V9_API='https://85.121.124.60/ai-golf-v9';
const V10_API='https://85.121.124.60/ai-golf-v10';
const V11_API='https://85.121.124.60/ai-golf-v11';
const V12_API='https://85.121.124.60/ai-golf-v12';
const V13_API='https://85.121.124.60/ai-golf-v13';
const V14_API='https://85.121.124.60/ai-golf-v14';
const V15_API='https://85.121.124.60/ai-golf-v15';
const V16_API='https://85.121.124.60/ai-golf-v16';
const V17_API='https://85.121.124.60/ai-golf-v17';
export const GOLF_MULTIPLAYER_API='https://85.121.124.60/ai-golf-v33';
const V32_API='https://85.121.124.60/ai-golf-v32';
const V31_API='https://85.121.124.60/ai-golf-v31';
const V30_API='https://85.121.124.60/ai-golf-v30';
const V29_API='https://85.121.124.60/ai-golf-v29';
const V28_API='https://85.121.124.60/ai-golf-v28';
const V27_API='https://85.121.124.60/ai-golf-v27';
const V26_API='https://85.121.124.60/ai-golf-v26';
const V25_API='https://85.121.124.60/ai-golf-v25';
const V24_API='https://85.121.124.60/ai-golf-v24';
const V23_API='https://85.121.124.60/ai-golf-v23';
const V22_API='https://85.121.124.60/ai-golf-v22';
const V21_API='https://85.121.124.60/ai-golf-v21';
const V20_API='https://85.121.124.60/ai-golf-v20';
const V19_API='https://85.121.124.60/ai-golf-v19';
const V18_API='https://85.121.124.60/ai-golf-v18';
const protocol='2';

export function multiplayerEndpoint(location){
 // A local port is only honored on the loopback development page.
 const local=['localhost','127.0.0.1'].includes(location.hostname);
 const port=new URLSearchParams(location.search).get('mpPort');
 return local&&/^\d{2,5}$/.test(port??'')&&Number(port)<=65535
  ?'http://'+location.hostname+':'+Number(port):GOLF_MULTIPLAYER_API;
}

// A finished golfer can preview another player's publicly known lie; their
// actual aim and stroke remain undisclosed until the shared replay.
export function multiplayerWaitingGolfer(state,self){
 if(!self?.done||self.active===false||!['planning','replay'].includes(state?.phase))return null;
 const playing=state.players.filter(p=>p.id!==self.id&&p.active!==false&&!p.done);
 return playing.find(p=>p.connected!==false&&!p.submitted)??playing.find(p=>p.connected!==false)??playing[0]??null;
}

export function multiplayerBallMarkers(state,self){
 if(state?.phase!=='planning'||!self)return [];
 return state.players.flatMap((p,index)=>p.id===self.id||p.active===false||p.done||
  !Array.isArray(p.ball)||p.ball.length!==2||!p.ball.every(Number.isFinite)
  ?[]:[{number:index+1,name:p.name,ball:p.ball}]);
}

// The server already knows the end of every stroke in a replay batch.
// Show the unplayed shots at their old lies until their animation runs.
export function multiplayerSceneBalls(state,primaryId,played=0){
 if(!['planning','replay'].includes(state?.phase))return [];
 const replay=state.phase==='replay'?state.shots??[]:[];
 const shown=[];
 for(const [index,p] of state.players.entries()){
   if(p.id===primaryId||p.active===false)continue;
   const pending=replay.findIndex(s=>s.playerId===p.id);
   const beforeReplay=pending>=played&&pending>=0;
   if(p.done&&!beforeReplay)continue;
   const ball=beforeReplay?replay[pending].from:p.ball;
   if(!Array.isArray(ball)||ball.length!==2||!ball.every(Number.isFinite))continue;
   shown.push({ball,number:index+1});
 }
 return shown;
}

export function hasGolfSeat(storage,key){
 try{
   const seat=JSON.parse(storage?.getItem(key));
   return Boolean(seat&&typeof seat.code==='string'&&typeof seat.token==='string'&&typeof seat.playerId==='string');
 }catch{return false;}
}

export const hasPreviousGolfSeat=storage=>hasGolfSeat(storage,PREVIOUS_SESSION_KEY);
export function previousGolfPage(storage){
 if(hasGolfSeat(storage,V32_SESSION_KEY))return './compat-v32.html';
 if(hasGolfSeat(storage,V31_SESSION_KEY))return './compat-v31.html';
 if(hasGolfSeat(storage,V30_SESSION_KEY))return './compat-v30.html';
 if(hasGolfSeat(storage,V29_SESSION_KEY))return './compat-v29.html';
 if(hasGolfSeat(storage,V28_SESSION_KEY))return './compat-v28.html';
 if(hasGolfSeat(storage,V27_SESSION_KEY))return './compat-v27.html';
 if(hasGolfSeat(storage,V26_SESSION_KEY))return './compat-v26.html';
 if(hasGolfSeat(storage,V25_SESSION_KEY))return './compat-v25.html';
 if(hasGolfSeat(storage,V24_SESSION_KEY))return './compat-v24.html';
 if(hasGolfSeat(storage,V23_SESSION_KEY))return './compat-v23.html';
 if(hasGolfSeat(storage,V22_SESSION_KEY))return './compat-v22.html';
 if(hasGolfSeat(storage,V21_SESSION_KEY))return './compat-v21.html';
 if(hasGolfSeat(storage,V20_SESSION_KEY))return './compat-v20.html';
 if(hasGolfSeat(storage,V19_SESSION_KEY))return './compat-v19.html';
 if(hasGolfSeat(storage,V18_SESSION_KEY))return './compat-v18.html';
 if(hasGolfSeat(storage,V17_SESSION_KEY))return './compat-v17.html';
 if(hasGolfSeat(storage,V16_SESSION_KEY))return './compat-v16.html';
 if(hasGolfSeat(storage,V15_SESSION_KEY))return './compat-v15.html';
 if(hasGolfSeat(storage,V14_SESSION_KEY))return './compat-v14.html';
 if(hasGolfSeat(storage,V13_SESSION_KEY))return './compat-v13.html';
 if(hasGolfSeat(storage,V12_SESSION_KEY))return './compat-v12.html';
 if(hasGolfSeat(storage,V11_SESSION_KEY))return './compat-v11.html';
 if(hasGolfSeat(storage,V10_SESSION_KEY))return './compat-v10.html';
 if(hasGolfSeat(storage,V9_SESSION_KEY))return './compat-v9.html';
 if(hasGolfSeat(storage,V8_SESSION_KEY))return './compat-v8.html';
 if(hasGolfSeat(storage,V7_SESSION_KEY))return './compat-v7.html';
 if(hasGolfSeat(storage,V6_SESSION_KEY))return './compat-v6.html';
 if(hasGolfSeat(storage,V5_SESSION_KEY))return './compat-v5.html';
 if(hasGolfSeat(storage,V4_SESSION_KEY))return './compat-v4.html';
 if(hasPreviousGolfSeat(storage))return './compat-v3.html';
 return null;
}

// Do not mix physics builds in an old room. When joining by code, forward
// the accepted old seat to the archived client instead of replaying it here.
export async function joinPreviousGolfRoom(code,player,storage,fetcher=globalThis.fetch){
 if(!storage)return false;
 for(const [base,legacy,key] of [[V32_API,false,V32_SESSION_KEY],[V31_API,false,V31_SESSION_KEY],[V30_API,false,V30_SESSION_KEY],[V29_API,false,V29_SESSION_KEY],[V28_API,false,V28_SESSION_KEY],[V27_API,false,V27_SESSION_KEY],[V26_API,false,V26_SESSION_KEY],[V25_API,false,V25_SESSION_KEY],[V24_API,false,V24_SESSION_KEY],[V23_API,false,V23_SESSION_KEY],[V22_API,false,V22_SESSION_KEY],[V21_API,false,V21_SESSION_KEY],[V20_API,false,V20_SESSION_KEY],[V19_API,false,V19_SESSION_KEY],[V18_API,false,V18_SESSION_KEY],[V17_API,false,V17_SESSION_KEY],[V16_API,false,V16_SESSION_KEY],[V15_API,false,V15_SESSION_KEY],[V14_API,false,V14_SESSION_KEY],[V13_API,false,V13_SESSION_KEY],[V12_API,false,V12_SESSION_KEY],[V11_API,false,V11_SESSION_KEY],[V10_API,false,V10_SESSION_KEY],[V9_API,false,V9_SESSION_KEY],[V8_API,false,V8_SESSION_KEY],[V7_API,false,V7_SESSION_KEY],[V6_API,false,V6_SESSION_KEY],[V5_API,false,V5_SESSION_KEY],[V4_API,false,V4_SESSION_KEY],[PREVIOUS_API,false,PREVIOUS_SESSION_KEY],[LEGACY_API,true,PREVIOUS_SESSION_KEY]]){
  const res=await fetcher(base+'/api/join',{
   method:'POST',cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(6500),
   headers:{'Content-Type':'application/json'},body:JSON.stringify({code,player,supportsCourses:true})
  });
  const reply=await res.json().catch(()=>({}));
  if(res.status===404&&reply.errorCode==='room_not_found')continue;
  if(!res.ok)throw Error(typeof reply.error==='string'?reply.error:'Previous lobby is unavailable.');
  if(res.headers.get('X-AGM-Protocol')!==protocol||typeof reply.code!=='string'||
     typeof reply.token!=='string'||typeof reply.playerId!=='string')throw Error('Previous lobby returned an invalid seat.');
  storage.setItem(key,JSON.stringify({code:reply.code,token:reply.token,playerId:reply.playerId,legacy}));
  return true;
 }
 return false;
}
export function createMultiplayer({base=GOLF_MULTIPLAYER_API,storage,legacyBase=null,fetcher=globalThis.fetch,onState=()=>{},onStatus=()=>{},onChat=()=>{}}={}){
 let session=null,timer=null,last=null,generation=0,retries=0,chat=[],chatAfter=0;
 function stored(){
  try{
   const s=JSON.parse(storage?.getItem(SESSION_KEY));
   if(!s||typeof s.code!=='string'||typeof s.token!=='string'||typeof s.playerId!=='string')return null;
   // Initial builds saved the seat without a service marker. A refreshed
   // client can still send that seat only to its original service.
   return {...s,legacy:!!legacyBase&&s.legacy!==false};
  }catch{return null;}
 }
 function cache(){
  try{if(session)storage?.setItem(SESSION_KEY,JSON.stringify(session));else storage?.removeItem(SESSION_KEY);}catch{}
 }
 function signedOut(){
  generation++;clearTimeout(timer);session=null;last=null;retries=0;chat=[];chatAfter=0;cache();
 }
 function apply(state){
  if(!state||!Array.isArray(state.players)||!Number.isInteger(state.revision))throw Error('The server returned an invalid lobby response.');
  if(last&&state.revision<last.revision)return;
  const changed=!last||last.revision!==state.revision;
  last=state;
  if(changed)onState(state,session.playerId);
 }
 async function request(path,body,credentials,useLegacy=credentials?.legacy){
  const res=await fetcher((useLegacy&&legacyBase?legacyBase:base)+path,{
   method:body?'POST':'GET',cache:'no-store',credentials:'omit',
   headers:{...(body?{'Content-Type':'application/json'}:{}),...(credentials?{Authorization:'Bearer '+credentials.token}:{})},
   body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(6500)
  });
  const reply=await res.json().catch(()=>({}));
  if(!res.ok){
   const err=Error(typeof reply.message==='string'?reply.message:typeof reply.error==='string'?reply.error:'Multiplayer request failed.');
   err.status=res.status;err.code=reply.errorCode;throw err;
  }
  if(res.headers.get('X-AGM-Protocol')!==protocol)throw Error('Multiplayer version mismatch. Reload the game and try again.');
  return reply;
 }
 async function poll(epoch){
  if(!session||epoch!==generation)return;
  try{
   // Only request chat deltas from a server advertising support. Old lobbies
   // use the unmodified query and never receive chat bytes.
   const query=last?.chatAvailable===true?'&chatAfter='+chatAfter:'';
   const r=await request('/api/state?code='+encodeURIComponent(session.code)+query,null,session);
   if(epoch!==generation)return;
   retries=0;onStatus('',true);apply(r.state);
   if(Array.isArray(r.chat)&&r.chat.length){
    const fresh=r.chat.filter(m=>Number.isSafeInteger(m?.id)&&m.id>chatAfter&&
      typeof m.playerId==='string'&&typeof m.name==='string'&&typeof m.text==='string');
    if(fresh.length){chatAfter=fresh.at(-1).id;chat=chat.concat(fresh).slice(-32);onChat();}
   }
  }catch(e){
   if(epoch!==generation)return;
   if([401,403,404,410].includes(e.status)){
    signedOut();onState(null,null);onStatus('That lobby has ended or your slot expired.',false);return;
   }
   retries++;onStatus('Connection interrupted. Reconnecting…',false);
  }finally{
   if(epoch===generation&&session)timer=setTimeout(()=>poll(epoch),Math.min(5000,1050*(retries+1)));
  }
 }
 async function open(path,body){
  if(session)throw Error('Leave the current lobby first.');
  let result,legacy=false;
  try{result=await request(path,body);}
  catch(err){
   if(!legacyBase||path!=='/api/join'||err.status!==404||err.code!=='room_not_found')throw err;
   result=await request(path,body,undefined,true);legacy=true;
  }
  session={code:result.code,token:result.token,playerId:result.playerId,legacy};
  if(!session.code||!session.token||!session.playerId){session=null;throw Error('The server did not create a player slot.');}
  const epoch=++generation;cache();onStatus('',true);apply(result.state);
  timer=setTimeout(()=>poll(epoch),900);
  return result.state;
 }
 async function send(action,details={}){
  if(!session)throw Error('You are not in a lobby.');
  const epoch=generation;
  const r=await request('/api/command',{...details,action,code:session.code},session);
  if(epoch!==generation)return;
  if(r.state)apply(r.state);
 }
 return {
  create:(player,length,courseId,section)=>open('/api/create',{player,length,courseId,section}),
  join:(code,player)=>open('/api/join',{code,player,supportsCourses:true}),
  send,
  resume(){
   if(session)return true;
   session=stored();if(!session)return false;
   void poll(++generation);return true;
  },
  async leave(){
   const seat=session;
   signedOut();
   onState(null,null);
   // Do not wait on a sleeping/offline connection or apply its late response to the UI.
   if(seat)await request('/api/command',{action:'leave',code:seat.code},seat);
  },
  get connected(){return Boolean(session);},
  get legacy(){return Boolean(session?.legacy);},
  get seat(){return session?.playerId??null;},
 get chat(){return chat;},
 };
}
