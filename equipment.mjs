// The first five indices are part of multiplayer protocol v1. Keep them stable.
// Carry and roll are in metres; loft is the ballistics model's arc height, not
// the engraved club loft. engravedLoft is the latter, in degrees.
const clubSpecs=[
 // slot, label, family, carry, roll, loft, engraved loft, starting shop tier
 ['driver','Driver','driver',231,23,20,10.5,1180],
 ['iron-5','5-iron','iron',169,12,25,25,620],
 ['wedge-pw','Pitching wedge','wedge',105,6,28,45,520],
 ['wedge-sw','Sand wedge','wedge',65,3.2,25,56,570],
 ['putter','Putter','putter',24,0,0,3,510],
 ['wood-3','3-wood','wood',211,18,22,15,920],
 ['wood-5','5-wood','wood',192,15,24,18,870],
 ['hybrid-4','4-hybrid','hybrid',181,13,25,22,790],
 ['iron-6','6-iron','iron',157,10.5,26,28,590],
 ['iron-7','7-iron','iron',144,9,27,32,570],
 ['iron-8','8-iron','iron',131,8,28,36,550],
 ['iron-9','9-iron','iron',118,7,28,40,530],
 ['wedge-gw','Gap wedge','wedge',86,4.7,27,50,545],
 ['wedge-lw','Lob wedge','wedge',53,2.1,24,60,590],
];
export const bagSlots=Object.freeze([
 'driver','wood-3','wood-5','hybrid-4','iron-5','iron-6','iron-7','iron-8','iron-9',
 'wedge-pw','wedge-gw','wedge-sw','wedge-lw','putter',
]);
export const starterClubs=Object.freeze(clubSpecs.map(([slot,name,kind,carry,roll,loft,engravedLoft])=>Object.freeze({
 id:'starter/'+slot,slot,kind,name,label:name,brand:'Starter',brandId:'starter',model:'Standard',
 price:0,carry,roll,loft,engravedLoft,forgiveness:1,workability:1,spinResponse:1,bunkerRecovery:1,
})));
export const starterBag=Object.freeze(bagSlots.map(slot=>'starter/'+slot));

// Original fictional lineups and game tuning. None of the specs reproduce
// products from the source article. Primary strengths are balanced by tradeoffs.
// Per-brand rows: ID, label, model, pitch, colour, price, carry, roll, apex,
// shot spread (lower is better), curve response, spin response, sand recovery.
const brandSpecs=[
 ['ball-away','Ball-away','Launchline','Long carries and a high launch.','#d0473e',1.22,1.08,.88,1.15,.96,.96,1.03,1.04],
 ['pinwright','Pinwright','Surveyor','Precise short irons for difficult pin positions.','#31416c',1.33,.99,.84,1.04,.83,1.15,1.15,1.03],
 ['custommade','CustomMade','Vector','Easier to shape both ways, less forgiving of mistakes.','#f17636',1.27,1.03,.96,1.06,1.08,1.26,1.04,.97],
 ['pong','Pong','Anchor','Stable on off-centre strikes, with softer distance.','#31a674',1.13,.97,.87,1.06,.78,.85,1.09,1.08],
 ['mirazuno','Mirazuno','Silkforge','Forged-feel irons with controllable spin.','#60a4d5',1.18,.99,.92,1.02,.92,1.07,1.21,.97],
 ['dunebridge','Dunebridge','Sandcut','Wide soles for bunkers and softer landing.','#b19355',1.11,.96,.82,1.10,.96,.94,1.15,1.23],
 ['rixen','Rixen','Crosscut','Flighted shots that stay low in the wind.','#bd403b',1.17,1.01,1.18,.83,.94,1.12,.91,1.02],
 ['airvista','Airvista','Featherwing','Effortless high flight with very little release.','#aab9cf',1.28,1.02,.76,1.22,.91,.92,1.04,1.09],
 ['python','Python','Sidewinder','Fast faces and big roll, at the cost of precision.','#bfce43',1.13,1.09,1.24,.90,1.15,1.14,.90,.96],
 ['fair-edge','Fair Edge','Skimmer','Controlled low flights for wet or windy links.','#70849b',1.06,1.00,1.05,.80,.88,1.02,.97,1.05],
 ['billson','Billson','Clubhouse','Affordable, steady and comfortable on variable lies.','#b64965',.80,.99,1.01,.98,.89,.98,.99,1.10],
 ['aspengolf','Aspen Golf','Hollowcore','High-launch hybrids with reliable recovery.','#489466',.96,.98,.90,1.14,.93,.95,1.05,1.15],
 ['tanner-armour','Tanner Armour','Forgeguard','A forgiving budget set with a flatter flight.','#565f6c',.75,.97,1.04,.91,.86,.92,.95,1.07],
 ['par-x','Par-X','Carbonline','Powerful long clubs with a demanding strike window.','#8856a9',1.45,1.10,1.03,.96,1.20,1.10,1.10,1.02],
 ['takora','Takora','Linecraft','Compact, workable heads with clean distance gaps.','#4c7a86',.94,1.00,.97,1.00,.96,1.18,1.09,1.01],
 ['under-seventy','Under Seventy','Tourlock','Tight distance control and strong grip on landing.','#b16e48',1.09,.98,.86,1.07,.84,1.04,1.18,1.06],
 ['macgarden','MacGarden','Heritage','Classic shallow shots that run well on firm turf.','#5b8173',.88,.96,1.17,.84,.97,1.09,.88,.95],
 ['ramble','Ramble','Trailhead','Accessible rescue clubs for players learning the links.','#a47a52',.73,.95,1.00,1.09,.80,.88,1.00,1.16],
 ['bowman','Bowman Golf','Apexline','Precision irons that reward shaping a shot.','#9f5653',1.20,.99,.89,.98,.91,1.21,1.13,.99],
 ['hanora','Hanora','Lumen','High carry and a soft drop onto the green.','#c69863',1.49,1.06,.80,1.17,.93,1.00,1.12,1.01],
 ['venna','Venna Golf','Orbit','Neutral launch and consistent release across the bag.','#4d7698',1.16,1.01,.98,1.01,.90,1.06,1.07,1.04],
 ['tee-fourteen','Tee Fourteen','Dropstop','Short clubs that stop sharply on good strikes.','#7761a0',1.31,.97,.77,1.15,.95,1.04,1.26,1.14],
 ['edgebloom','Edgebloom','Truepath','Weighted for straight starts and controlled putts.','#638681',1.29,.98,.91,.99,.77,.88,1.05,1.00],
 ['next-lie','Next Lie','Crossfield','Balanced launch with better sand and rough recovery.','#bb7747',1.03,.99,.95,1.05,.93,1.00,1.04,1.19],
 ['redbreast','Redbreast','Daybreak','Simple, forgiving clubs with a soft landing.','#d56352',.76,.94,.87,1.10,.85,.86,1.08,1.11],
 ['fairway-sticks','Fairway Sticks','Baseline','A no-frills upgrade with very predictable rollout.','#576b8d',.70,.96,.96,.96,.88,.95,.97,1.03],
 ['extra-golf','Extra Golf','Tailwind','Hot faces with extra flight, less bite after landing.','#79924c',1.14,1.07,1.11,1.12,1.12,1.06,.87,.96],
 ['brassmill','Brassmill','Medallion','Solid feel and tight control inside approach range.','#b68b4f',1.38,.98,.88,1.03,.81,1.08,1.16,1.06],
 ['hawthorn','Hawthorn','Stillwater','Soft landings and a stable face through impact.','#467d61',1.04,1.00,.83,1.10,.85,.99,1.14,1.07],
 ['wishcraft','Wishcraft','Fitpoint','Neutral, forgiving reach without extra rollout.','#4c80a6',1.02,1.03,.88,1.02,.87,.94,1.05,1.06],
 ['viper-sight','Viper Sight','Doublebend','Big shape response and a narrow sweet spot.','#b1a245',1.08,1.00,1.02,.92,1.13,1.28,1.08,1.00],
 ['cairn','Cairn Golf','Linksward','Made for low runners and firm Scottish turf.','#647c80',1.01,.98,1.20,.77,.95,1.13,.92,1.02],
 ['murano','Murano','Pinnacle','A demanding tour set with exceptional spin and shaping.','#82617b',1.47,1.02,.88,1.03,1.11,1.24,1.24,1.07],
];

const round=(x,precision=3)=>Number(x.toFixed(precision));
export const clubBrands=Object.freeze(brandSpecs.map(([id,name,model,description,color])=>Object.freeze({id,name,model,description,color})));
export const shopClubs=Object.freeze(brandSpecs.flatMap((brand)=>clubSpecs.map((slot)=>{
 const [brandId,brandName,model,,,cost,reach,run,apex,spread,curve,spin,sand]=brand;
 const [key,name,kind,carry,roll,loft,engravedLoft,price]=slot;
 const putt=kind==='putter',wedge=kind==='wedge',distanceClub=['driver','wood','hybrid'].includes(kind);
 const longWeight=distanceClub?1:wedge?.33:.63;
 const shapeWeight=distanceClub?.86:wedge?.48:1;
 return Object.freeze({
  id:brandId+'/'+key,slot:key,kind,name,label:brandName+' '+model+' '+name,brand:brandName,brandId,model,
  price:Math.round(price*cost/5)*5,
  carry:round(carry*(1+(reach-1)*(putt?.35:longWeight)),1),
  roll:round(roll*(1+(run-1)*(wedge?1.1:1)),2),
  loft:round(loft*(1+(apex-1)*(distanceClub?1:.76)),2),
  engravedLoft:putt?engravedLoft:round(engravedLoft+(apex-1)*7,1),
  forgiveness:round(1+(spread-1)*(putt?1:wedge?.9:1)),
  workability:putt?1:round(1+(curve-1)*shapeWeight),
  spinResponse:putt?1:round(1+(spin-1)*(wedge?1:distanceClub?.72:.87)),
  bunkerRecovery:putt?1:round(1+(sand-1)*(wedge?1:kind==='hybrid'?.80:.50)),
 });
})));

const profiles=new Map([...starterClubs,...shopClubs].map(c=>[c.id,c]));
const starterIndices=new Map(starterClubs.map((c,i)=>[c.slot,i]));
export const clubById=id=>profiles.get(id)??null;
export const starterClubIndex=id=>starterIndices.get(clubById(id)?.slot)??-1;

export function normalizeBag(ids){
 const selected=new Map();
 if(Array.isArray(ids))for(const id of ids){
  const c=clubById(id);
  if(c&&!selected.has(c.slot))selected.set(c.slot,c.id);
 }
 return bagSlots.map(slot=>selected.get(slot)??'starter/'+slot);
}

const signed=p=>p>0?'+'+p+'%':p<0?'−'+(-p)+'%':'0%';
export function clubSummary(club){
 const base=starterClubs[starterIndices.get(club?.slot)];
 if(!base)return [];
 const delta=(key)=>Math.round((club[key]-1)*100);
 const fields=club.kind==='putter'?
  [['Max putt',signed(Math.round((club.carry/base.carry-1)*100))],['Strike spread',signed(delta('forgiveness'))]]:
  [['Carry',signed(Math.round((club.carry/base.carry-1)*100))],['Strike spread',signed(delta('forgiveness'))],
   ['Shape response',signed(delta('workability'))],['Spin response',signed(delta('spinResponse'))],
   ['Sand carry',signed(delta('bunkerRecovery'))],['Roll',signed(Math.round((club.roll/base.roll-1)*100))]];
 return fields.map(([label,value])=>label+' '+value);
}

// One club per standard slot; surface only the original and earned choices.
export function golfBagOptions(owned){
 const bySlot=new Map(starterClubs.map(c=>[c.slot,[c]]));
 for(const id of new Set(owned)){
  const c=clubById(id);
  if(c?.price>0)bySlot.get(c.slot)?.push(c);
 }
 return bagSlots.map(slot=>bySlot.get(slot));
}
