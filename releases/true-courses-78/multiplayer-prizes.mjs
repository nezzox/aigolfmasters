import {ROUND_OPTIONS} from './round.mjs';

export const multiplayerPrizePool=(holes,players)=>ROUND_OPTIONS.includes(holes)&&Number.isInteger(players)&&players>=0&&players<=6
 ? holes*players*1000/6 : 0;

// Score the whole round. A withdrawal isn't a finish even if some holes
// were completed. Only completed seats fund the payout.
export function multiplayerPrizeAwards(holes,players){
 const ranked=players.filter(p=>p.active&&p.score.length===holes&&p.score.every(n=>Number.isSafeInteger(n)&&n>0))
  .map(p=>({playerId:p.id,strokes:p.score.reduce((sum,n)=>sum+n,0)}))
  .sort((a,b)=>a.strokes-b.strokes);
 const count=ranked.length,totalWeight=count*(count+1)/2;
 const pool=multiplayerPrizePool(holes,count);
 if(!pool)return [];
 const awards=[];
 for(let i=0;i<count;){
  let j=i+1;
  while(j<count&&ranked[j].strokes===ranked[i].strokes)j++;
  // Split the combined value of the occupied places across the tie.
  const share=pool*(2*count-i-j+1)/(2*totalWeight);
  for(let k=i;k<j;k++)awards.push({playerId:ranked[k].playerId,place:i+1,amount:Math.floor(share),remainder:share%1});
  i=j;
 }
 let rest=pool-awards.reduce((sum,a)=>sum+a.amount,0);
 // Whole Crypt. Hand out rounding units by largest remainder; exact ties
 // retain server seat order. A dead heat differs by at most one Crypt.
 for(const a of [...awards].sort((a,b)=>b.remainder-a.remainder))if(rest>0){a.amount++;rest--;}
 return awards.map(({playerId,place,amount})=>({playerId,place,amount}));
}

const roundIdPattern=/^[0-9a-f]{32}$/;
const playerIdPattern=/^[0-9a-f]{16}$/;
const receiptSuffix=/^[0-9a-f]{32}\.[0-9a-f]{16}$/;
const epochPattern=/^[a-zA-Z0-9_-]{1,48}$/;
const prefixFor=(savePrefix,epoch)=>savePrefix+'multiplayer-prize.'+(typeof epoch==='string'&&epochPattern.test(epoch)?epoch:'legacy')+'.';
const validAmount=amount=>Number.isInteger(amount)&&amount>0&&amount<=18000;

// Each authenticated seat can produce only one local receipt per round.
// Saving it under a stable key makes refresh and simultaneous tabs
// idempotent and avoids overwriting the career or another seat's receipt.
export function recordMultiplayerPrize(storage,savePrefix,epoch,state,playerId){
 const {roundId,awards} = state?.prize??{};
 if(state?.phase!=='finished'||state.finishedReason!=='round_complete'||!roundIdPattern.test(roundId??'')||
    !playerIdPattern.test(playerId??'')||!Array.isArray(awards))return {amount:0,saved:false};
 const amount=awards.find(a=>a?.playerId===playerId)?.amount;
 if(!validAmount(amount))return {amount:0,saved:false};
 const key=prefixFor(savePrefix,epoch)+roundId+'.'+playerId;
 try{
  const existing=storage?.getItem(key);
  if(existing!=null)return {amount,saved:Number(existing)===amount};
  if(!storage)return {amount,saved:false};
  storage.setItem(key,String(amount));
  return {amount,saved:true};
 }catch{return {amount,saved:false};}
}

export function localMultiplayerPrizeTotal(storage,savePrefix,epoch){
 const prefix=prefixFor(savePrefix,epoch);
 let sum=0;
 try{
  for(let i=0;i<(storage?.length??0);i++){
   const key=storage.key(i);
   if(!key?.startsWith(prefix)||!receiptSuffix.test(key.slice(prefix.length)))continue;
   const amount=Number(storage.getItem(key));
   if(validAmount(amount))sum+=amount;
  }
 }catch{return null;}
 return storage?sum:null;
}
