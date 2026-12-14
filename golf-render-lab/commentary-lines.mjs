const distance=(a,b)=>a&&b?Math.hypot(a[0]-b[0],a[1]-b[1]):Infinity;

export function commentaryOpening({from,pin,fromLie,putter}){
 if(putter&&fromLie==='green'){
  const metres=distance(from,pin);
  return metres>=6?'open_long':metres<3.6?'open_short':null;
 }
 return ['sand','rough','heavy'].includes(fromLie)?'open_recovery':null;
}

export function commentaryLanding(run,putter,observedTime,minRoll=148){
 if(putter)return null;
 const first=run.events?.find(e=>e.kind==='impact');
 if(!first)return null;
 const moment=run.frames?.[first.frame]?.time,last=run.frames?.at(-1)?.time;
 if(![moment,last,observedTime].every(Number.isFinite)||moment>observedTime||last-moment<minRoll)return null;
 return ({green:'landing_green',fairway:'landing_fairway'})[first.surface]??null;
}

export function commentaryFinish({run,pin,endLie,putter,fromLie}){
 if(['holed','water','out'].includes(run.result))return run.result;
 if(endLie==='sand')return 'sand';
 if(run.events?.some(e=>e.kind==='tree'))return 'tree';
 if(run.events?.some(e=>e.kind==='stone'))return 'stone';
 if(endLie==='green'){
  if(distance(run.end,pin)<=.68)return 'close';
  return putter&&fromLie==='green'?'putt_left':'green';
 }
 return ({fairway:'fairway',rough:'rough',heavy:'rough'})[endLie]??null;
}

export function createLinePicker(random=Math.random){
 const bags=new Map();
 return (category,choices)=>{
  if(!choices?.length)return null;
  let state=bags.get(category);
  if(!state||!state.order.length){
   const order=[...choices];
   for(let i=order.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));[order[i],order[j]]=[order[j],order[i]];
   }
   if(order.length>1&&order.at(-1)?.id===state?.last)
    [order[0],order[order.length-1]]=[order[order.length-1],order[0]];
   state={order,last:null};bags.set(category,state);
  }
  const picked=state.order.pop();
  state.last=picked.id;return picked;
 };
}

const metric=(family,metres,{step,min,max})=>{
 if(!Number.isFinite(metres)||metres<min-step*.5||metres>max+step*.5)return [];
 const value=Math.round(metres/step)*step;
 return value>=min&&value<=max?[`${family}_${value}`]:[];
};

export function openingFollowups({from,pin,fromLie,putter}){
 if(putter&&fromLie==='green'){
  const remaining=distance(from,pin);
  return metric('cup',remaining,remaining<=26.5?{step:1,min:2,max:26}:{step:5,min:30,max:55});
 }
 if(['sand','rough','heavy'].includes(fromLie))
  return metric('cup',distance(from,pin),{step:5,min:30,max:300});
 return [];
}

export function landingFollowups({run,putter,observedTime,from}){
 if(!commentaryLanding(run,putter,observedTime)||!run.landing)return [];
 return metric('carry',distance(from,run.landing),{step:5,min:20,max:300});
}

export function finishFollowups({run,pin,endLie}){
 if(run.result!=='stopped'||!['green','fairway','rough','heavy','sand'].includes(endLie))return [];
 const remaining=distance(run.end,pin);
 return metric('cup',remaining,remaining<=26.5?{step:1,min:2,max:26}:{step:5,min:30,max:300});
}
