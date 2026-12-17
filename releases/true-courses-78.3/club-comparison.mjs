import {clubRangeReference} from './golf.mjs?v=bag2';

const round=(value,places)=>Number(value.toFixed(places));
const meters=(value,places)=>round(value,places).toLocaleString('en-GB',{maximumFractionDigits:places})+' m';
const signed=(value,places,unit=' m')=>{
 const v=round(value,places);
 return (v<0?'−':'+')+Math.abs(v).toLocaleString('en-GB',{maximumFractionDigits:places})+unit;
};
const difference=(value,places,shape=false)=>{
 const n=round(value,places);
 return n===0?'no change':signed(value,places)+(shape?(n<0?' tighter':' wider'):'');
};
const traits=[
 ['workability','Shape response'],['spinResponse','Spin response'],
 ['bunkerRecovery','Sand carry factor'],['roll','Roll tendency'],
];

export function clubComparison(candidate,equipped,skills){
 if(!candidate||!equipped||candidate.slot!==equipped.slot||!skills)return null;
 const next=clubRangeReference(candidate,skills),previous=clubRangeReference(equipped,skills);
 const putting=!candidate.loft,places=putting?2:1,same=candidate.id===equipped.id;
 const distance=next.distance-previous.distance,radius=next.radius-previous.radius;
 const changes=traits.flatMap(([key,label])=>{
  const delta=equipped[key]>0?Math.round((candidate[key]/equipped[key]-1)*100):0;
  return delta?[label+' '+signed(delta,0,'%')]:[];
 });
 const baseline='Full '+(putting?'putt on a level green':'shot from a level '+next.lie)+' · dry, no wind';
 return {
  same,baseline,
  previous:equipped.price?equipped.label:'Original '+equipped.name,
  distanceLabel:putting?'Max putt':'Carry',
  distance:meters(next.distance,places),
  distanceDelta:difference(distance,places),
  distanceSign:Math.sign(round(distance,places)),
  ring:meters(next.radius,places),
  ringDelta:difference(radius,places,true),
  ringSign:Math.sign(round(radius,places)),
  traits:changes,
 };
}
