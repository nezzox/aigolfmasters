export const PARADE=Object.freeze({
 'zephyr-crown':{code:20,name:'Zephyr Crown',place:'Sky Archipelago · Creative',
  turf:[.388,.497,.310],rough:[.382,.477,.336],heavy:[.323,.375,.327],sand:[.853,.786,.651]},
 'mycelium-deep':{code:21,name:'Mycelium Deep',place:'Bioluminescent Caverns · Creative',
  turf:[.307,.415,.319],rough:[.288,.362,.313],heavy:[.245,.277,.303],sand:[.580,.486,.592]},
 'meridian-works':{code:22,name:'The Meridian Works',place:'Clockwork Gardens · Creative',
  turf:[.356,.490,.259],rough:[.355,.462,.307],heavy:[.290,.385,.274],sand:[.808,.712,.540]},
 'verdigris-basin':{code:23,name:'Verdigris Basin',place:'Lost Tropical Basin · Creative',
  turf:[.296,.475,.253],rough:[.245,.399,.269],heavy:[.181,.306,.242],sand:[.746,.670,.533]},
 'stormglass-abbey':{code:24,name:'Stormglass Abbey',place:'Stormlit Moor · Creative',
  turf:[.325,.435,.260],rough:[.302,.394,.282],heavy:[.266,.331,.274],sand:[.738,.700,.613]},
 'tilt-arcade':{code:25,name:'Tilt Arcade',place:'Pinball Arcade · Creative',
  turf:[.129,.38,.48],rough:[.242,.265,.43],heavy:[.129,.14,.29],sand:[.77,.57,.36]},
});
export const paradeCourse=theme=>Object.hasOwn(PARADE,theme)?PARADE[theme]:null;
