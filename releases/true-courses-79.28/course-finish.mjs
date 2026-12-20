import {landscapeProfile} from './course-landscape.mjs';

const settings={
 arcade:{family:'arcade',sky:1,mow:.055,water:[.22,.36,.48],edge:[.22,.16,.35]},
 stormglass:{family:'stormglass',sky:2,mow:.067,water:[.15,.29,.34],edge:[.32,.35,.32]},
 zephyr:{family:'zephyr',sky:2,mow:.067,water:[.16,.52,.67],edge:[.51,.49,.58]},
 mycelium:{family:'mycelium',sky:2,mow:.055,water:[.09,.39,.39],edge:[.25,.25,.38]},
 meridian:{family:'meridian',sky:1,mow:.130,water:[.29,.50,.51],edge:[.52,.46,.32]},
 verdigris:{family:'verdigris',sky:1,mow:.062,water:[.14,.55,.44],edge:[.33,.39,.27]},
 ragnarok:{family:'ragnarok',sky:3,mow:.055,water:[.87,.20,.035],edge:[.30,.20,.18]},
 ashfall:{family:'ashfall',sky:3,mow:.055,water:[.17,.23,.18],edge:[.47,.36,.25]},
 city:{family:'city',sky:1,mow:.108,water:[.10,.28,.40],edge:[.30,.31,.39]},
 canyon:{family:'canyon',sky:3,mow:.067,water:[.16,.45,.51],edge:[.56,.36,.226]},
 hangar:{family:'hangar',sky:1,mow:.145,water:[.12,.40,.51],edge:[.30,.37,.45]},
 polar:{family:'polar',sky:2,mow:.095,water:[.08,.44,.63],edge:[.49,.62,.75]},
 nordic:{family:'nordic',sky:2,mow:.087,water:[.10,.33,.52],edge:[.395,.372,.30]},
 sakura:{family:'sakura',sky:1,mow:.114,water:[.075,.405,.49],edge:[.35,.355,.27]},
 arid:{family:'arid',sky:3,mow:.067,water:[.16,.49,.59],edge:[.48,.39,.255]},
 sandbelt:{family:'sandbelt',sky:3,mow:.075,water:[.115,.43,.50],edge:[.46,.375,.235]},
 wet:{family:'wetland',sky:1,mow:.102,water:[.08,.41,.49],edge:[.29,.274,.177]},
 park:{family:'parkland',sky:1,mow:.129,water:[.095,.44,.60],edge:[.35,.312,.221]},
 links:{family:'links',sky:2,mow:.074,water:[.125,.395,.51],edge:[.39,.347,.267]},
 coast:{family:'coast',sky:2,mow:.083,water:[.08,.45,.65],edge:[.41,.349,.26]},
 mediterranean:{family:'mediterranean',sky:3,mow:.094,water:[.10,.44,.54],edge:[.42,.335,.217]}
};
export function courseFinish(id,hole){
 const code=landscapeProfile(id).code;
 const key=code===25?'arcade':code===24?'stormglass':code===20?'zephyr':code===21?'mycelium':code===22?'meridian':code===23?'verdigris':code===19?'ragnarok':code===18?'ashfall':code===17?'city':code===16?'canyon':code===15?'hangar':code===14?'polar':code===13?'nordic':code===12?'sakura':id==='pebble-beach'||code===9?'coast':id==='st-andrews-old'||code===8?'links':
   code===1?'arid':code===2||code===6?'sandbelt':code===3?'wet':code===10?'mediterranean':'park';
 const skyOffset=Array.from(id).reduce((sum,c)=>(sum*31+c.charCodeAt(0))%997,0)/997;
 return {...settings[key],skyOffset,reference:id==='augusta-national'&&hole===12||id==='pebble-beach'&&hole===7};
}
const clamp=v=>Math.max(0,Math.min(1,v));
const smooth=v=>{const t=clamp(v);return t*t*(3-2*t);};

// Use the lower of the nearby surveyed banks, never a course-wide lift.
// This changes only the display mesh in the supplied, original water ring.
export function shoreWaterline(lake,anchor,ground){
 const [cx,cz]=anchor;
 let lip=Infinity,count=0;
 for(const ring of [lake.outline,...lake.holes])for(let i=0;i<ring.length;i++){
  const [ax,az]=ring[i],[bx,bz]=ring[(i+1)%ring.length];
  const n=Math.max(1,Math.ceil(Math.hypot(bx-ax,bz-az)/1.8));
  for(let j=0;j<n;j++){
   const x=ax+(bx-ax)*j/n,z=az+(bz-az)*j/n;
   if(Math.hypot(x-cx,z-cz)>86)continue;
   const y=ground(x,z);
   if(Number.isFinite(y)){lip=Math.min(lip,y);count++;}
  }
 }
 const lift=Math.min(1.7,lip-lake.level-.32);
 if(count<4||lift<.19)return null;
 return (x,z)=>lake.level+lift*smooth((82-Math.hypot(x-cx,z-cz))/38);
}
