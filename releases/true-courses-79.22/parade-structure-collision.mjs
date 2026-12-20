import {placedPropSweep,zephyrStructureSweep} from './zephyr-structure-collision.mjs';

// Proxies measured in the Blender kit's coordinates, with the same base,
// scale and facing as its draw instance. These are deliberately the solid
// cores: not an envelope around branches, open arches or terraced roofs.
const box=(x,z,y,w,d,h)=>[x,z,y,w,d,h];
const form=(parts,contact='building')=>({parts,contact});
const stone=parts=>form(parts,'stone');
const stem=(w,d,h,r=1)=>[
 box(-.05,.08,0,r*1.52,r*1.52,h*.25),
 box(.13,.25,h*.25,r*1.04,r*1.04,h*.29),
 box(-.07,.42,h*.54,r*.91,r*.91,h*.24),
 box(-.30,.64,h*.72,w*.62,d*.60,h*.088),
 box(-.30,.64,h*.80,w*.43,d*.44,h*.10),
 box(-.30,.64,h*.89,w*.21,d*.22,h*.075),
];
const pillars=(parts)=>parts.flatMap(([x,z,w,d,h])=>[
 box(x,z,0,w*.71,d*.71,h*.46),box(x,z,h*.46,w*.57,d*.56,h*.28),
 box(x,z,h*.74,w*.34,d*.35,h*.18),
]);
const art={
 'ragnarok':{
  snag:form([box(-.08,.04,0,1.08,1.03,1.08),box(.12,-.13,1.08,.65,.64,2),box(.20,.12,3.08,.43,.43,2.52)],'trunk'),
  stump:form([box(0,0,0,1.19,1.17,.82),box(.08,.04,.82,.87,.82,.57)],'trunk'),
  cinder:stone([box(-.36,.21,0,.94,.76,.80)]),
  basalt:stone(pillars([[-.29,.35,1.80,1.75,5.39],[-1.59,-.34,1.60,1.51,3.65],[1.31,.14,1.68,1.62,4.13],[.78,-1.30,1.43,1.43,2.74],[-1.37,1.06,1.31,1.66,2.32],[.04,1.37,1.52,1.55,3.24]])),
  obsidian:stone(pillars([[-.29,.21,2.22,1.76,7.36],[.97,-.38,1.58,1.50,5.35],[-1.16,-.46,1.37,1.47,3.18],[-1.26,.78,1.28,1.25,4.22],[.48,.97,1.40,1.20,2.72]])),
 },
 'mycelium-deep':{
  foxfire:form(stem(10.27,10.28,12.7,1.26),'trunk'),
  moonbell:form(stem(7.28,7.19,8.75,1.0),'trunk'),
  parasol:form(stem(14.06,12.9,14.6,1.50),'trunk'),
  quartz:stone([box(-.19,.25,0,1.43,1.43,2.27),box(.19,.31,2.27,1.27,1.27,2.61),box(.50,.40,4.88,.75,.70,.85)]),
  roseQuartz:stone([box(-.19,.21,0,1.42,1.42,2.23),box(.27,.31,2.23,1.24,1.24,2.61),box(.65,.39,4.84,.77,.71,.89)]),
  reef:stone([box(0,0,0,2.32,1.86,.68)]),
  spires:stone([box(0,0,0,1.6,1.5,4.4),box(.01,.29,4.4,1.13,1.11,4.5),box(.10,.53,8.9,.86,.81,4.55)]),
 },
 'meridian-works':{
  // Observatory, clock and open arcades already use per-part cityBlocks.
  armillary:form([box(0,0,0,8.0,8.0,1.18),box(0,0,1.18,2.7,2.7,1.98),box(0,0,3.16,.22,.22,8.75),box(0,0,6.70,1.87,1.87,1.9)]),
  topiary:form([box(0,0,0,1.58,1.58,.78),box(0,0,.78,.16,.16,2.20)],'trunk'),
  terrace:form([box(0,0,.15,7.9,2.48,.63),box(0,0,1.79,7.44,.44,.16),...[-3.62,3.62].map(x=>box(x,0,1.13,.60,.63,.94))]),
  lamp:form([box(0,0,0,.66,.66,.34),box(0,0,.34,.15,.15,2.88),box(0,0,3.22,.42,.42,.70)]),
  astrolabe:form([box(0,0,0,3.12,3.12,.54),box(0,0,.54,1.87,1.87,1.55),box(0,0,2.45,2.72,.35,3.13)]),
  hedge:form([box(0,0,.16,1.34,6.68,.37)]),
 },
 'verdigris-basin':{
  kapok:form([box(.19,.03,0,1.96,2.02,2.10),box(.27,-.11,2.10,1.51,1.51,3.33),box(.01,-.26,5.43,1.03,1.02,3.85),box(-.06,.02,9.28,.63,.62,3.7)],'trunk'),
  idol:form([box(0,0,0,5.24,4.23,.64),box(0,0,.63,4.42,3.64,.72),box(0,0,1.35,3.29,2.92,.38),box(0,0,1.73,2.36,1.98,3.17),box(0,0,4.90,1.76,1.59,1.93)]),
  pyramid:form([box(0,0,0,16.88,13.32,.62),...[[16.69,12.39],[14.39,10.39],[12.09,9.09],[9.84,7.44],[8.19,5.89]].map(([w,d],i)=>box(0,0,.6+i*1.35,w,d,1.43)),
    ...[-3,3].flatMap(x=>[-2,2].map(z=>box(x,z,7.2,.64,.67,2.36))),box(0,0,9.88,6.92,5.01,.60),
    ...[6.55,5.15,3.72,2.26].map((w,i)=>box(0,0,10.40+i*.68,w,4.62-i*.928,.68))]),
  fallwall:form([box(0,0,0,19.7,4.98,.9),...Array.from({length:10},(_,i)=>box(0,.07+i*.14,.89+i*.93,19.38-i*.46,4.30-i*.084,.92))]),
  lintel:form([box(0,0,0,11.65,4.04,.45),...[-3.97,3.97].flatMap(x=>[box(x,0,.42,1.76,1.73,2.17),box(x,0,2.59,1.36,1.40,2.08),box(x,0,4.66,1.91,1.87,.42)]),box(0,0,5.02,9.85,1.52,.62)]),
  rubble:stone([box(0,0,.1,1.34,1.09,1.01)]),
 },
};
export const collisionKinds=Object.fromEntries(Object.entries(art).map(([k,v])=>[k,Object.freeze(Object.keys(v))]));
export function paradeStructureSweep(h,ground,radius){
 const props=h.worldProps??h.volcanicProps;
 if(!props?.length)return null;
 if(h.theme==='zephyr-crown')return zephyrStructureSweep(props,ground,radius);
 return art[h.theme]?placedPropSweep(props,ground,radius,art[h.theme],h.theme):null;
}
