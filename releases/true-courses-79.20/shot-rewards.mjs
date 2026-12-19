import {getHoleGoal,HOLE_GOAL_REWARD,shotMeetsHoleGoal} from './multiplayer-hole-goals.mjs';

export function scoringReward(par,strokes){
 return Number.isInteger(par)&&Number.isSafeInteger(strokes)&&strokes>0&&strokes<=par?200+100*(par-strokes):0;
}

const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
function landingReward(lie){return lie==='fairway'?25:lie==='green'?50:0;}
export function touchdownReward(landing,from,club,lieAt){
 if(!(club?.loft>0)||!point(landing)||!point(from)||
    Math.hypot(landing[0]-from[0],landing[1]-from[1])<=1e-6)return null;
 const lie=lieAt(...landing),amount=landingReward(lie);
 return amount?{lie,amount,label:lie==='green'?'Green landing':'Fairway landing'}:null;
}
export function shotTouchdownReward(shot,club,from,lieAt){
 if(shot?.frames?.[0]?.phase!=='air')return null;
 const first=shot.frames.find(frame=>frame.phase==='contact');
 return first?touchdownReward([first.x,first.z],from,club,lieAt):null;
}
export function validLandingRewards(amount,strokes){
 return Number.isSafeInteger(amount)&&amount>=0&&amount%25===0&&amount<=50*strokes;
}

const epochPattern=/^[a-zA-Z0-9_-]{1,48}$/;
const roundPattern=/^[0-9a-f]{32}$/;
const seatPattern=/^[0-9a-f]{16}$/;
const receiptSuffix=/^[0-9a-f]{32}\.[0-9a-f]{16}\.(?:[1-9]|1[0-8])\.(?:landing\.[1-9]\d{0,4}|score|challenge)$/;
const root=(savePrefix,epoch)=>savePrefix+'shot-reward.'+(typeof epoch==='string'&&epochPattern.test(epoch)?epoch:'legacy')+'.';
const seatKey=(roundId,seatId)=>roundPattern.test(roundId??'')&&seatPattern.test(seatId??'')?roundId+'.'+seatId+'.':null;

export function hasMultiplayerHoleGoalReward(storage,savePrefix,epoch,roundId,playerId,holeNumber){
 const key=seatKey(roundId,playerId);
 try{return Boolean(key&&Number.isInteger(holeNumber)&&holeNumber>=1&&holeNumber<=18&&
  Number(storage?.getItem(root(savePrefix,epoch)+key+holeNumber+'.challenge'))===HOLE_GOAL_REWARD);}
 catch{return false;}
}

// No change to the multiplayer protocol. A live authoritative v8 replay
// already identifies the seat, course, hole, turn, confirmed club and
// touchdown. Older rounds aren't backfilled from cumulative scoreboards.
export function recordMultiplayerShotRewards(storage,savePrefix,epoch,state,playerId,{hole,clubById,lieAt,goal}){
 const key=seatKey(state?.prize?.roundId,playerId);
 const onCorrectHole=typeof hole?.courseId==='string'&&hole.courseId===state?.courseId&&hole.number===state.hole;
 if(state?.phase!=='replay'||!onCorrectHole||!key||!Number.isInteger(state.hole)||state.hole<1||state.hole>18||
    !Number.isInteger(state.turn)||state.turn<1||state.turn>10000||!Array.isArray(state.shots)||
    !Array.isArray(state.players)||!state.players.some(p=>p?.id===playerId))return [];
 const shot=state.shots.find(s=>s?.playerId===playerId);
 if(!shot)return [];
 const result=[];
 const club=clubById(shot.clubId);
 const land=touchdownReward(shot.landing,shot.from,club,lieAt);
 if(land)result.push({kind:'landing',suffix:'landing.'+state.turn,...land});
 const score=shot.result==='holed'?scoringReward(hole.par,shot.strokes):0;
 if(score)result.push({kind:'score',suffix:'score',amount:score,label:'Hole scoring bonus'});
 const challenge=goal===undefined?getHoleGoal(state.prize.roundId,hole):goal;
 if(shotMeetsHoleGoal(challenge,shot,hole,club,lieAt)){
  result.push({kind:'challenge',suffix:'challenge',amount:HOLE_GOAL_REWARD,label:'Hole challenge complete'});
 }
 return result.map(({suffix,...award})=>{
   const receipt=root(savePrefix,epoch)+key+state.hole+'.'+suffix;
   try{
     if(!storage)return {...award,saved:false,newCredit:false};
     const existing=storage.getItem(receipt);
     if(existing!=null)return {...award,saved:Number(existing)===award.amount,newCredit:false};
     // The same key and fixed amount also make concurrent tabs idempotent.
     storage.setItem(receipt,String(award.amount));
     return {...award,saved:true,newCredit:true};
   }catch{return {...award,saved:false,newCredit:false};}
 });
}

export function localShotRewardTotal(storage,savePrefix,epoch,roundId,playerId){
 if(!storage)return null;
 const prefix=root(savePrefix,epoch);
 const only=roundId===undefined?null:seatKey(roundId,playerId);
 if(roundId!==undefined&&!only)return 0;
 let sum=0;
 try{
   for(let i=0;i<storage.length;i++){
     const item=storage.key(i);
     if(!item?.startsWith(prefix))continue;
     const suffix=item.slice(prefix.length);
     if(!receiptSuffix.test(suffix)||(only&&!suffix.startsWith(only)))continue;
     const value=Number(storage.getItem(item));
     const valid=suffix.endsWith('.challenge')?value===HOLE_GOAL_REWARD:suffix.endsWith('.score')
       ?Number.isSafeInteger(value)&&value>=200&&value<=1000&&value%100===0
       :value===25||value===50;
     if(valid)sum+=value;
   }
 }catch{return null;}
 return sum;
}
