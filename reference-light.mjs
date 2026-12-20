// Art-directed regional daylight, not a reconstruction of current real-world
// weather. Azimuth stays fixed in world coordinates when a hole turns.
const atlantic={bearing:270,sun:[-.59,.56,.58],sky:[.278,.408,.54],bounce:[.203,.176,.133],direct:[2.24,2.01,1.58],radius:64};
const desert={bearing:171.65547678142866,sun:[-.51,.74,.43],sky:[.324,.432,.59],bounce:[.29,.226,.159],direct:[2.39,2.08,1.65],radius:62};
const coastal={bearing:299.45609608793217,sun:[-.66,.49,-.56],sky:[.248,.370,.52],bounce:[.203,.173,.125],direct:[2.50,2.13,1.66],radius:70};
const southeast={bearing:12,sun:[.58,.65,-.48],sky:[.294,.405,.51],bounce:[.242,.223,.159],direct:[2.37,2.08,1.57],radius:60};
const northeast={bearing:8,sun:[.59,.57,-.56],sky:[.279,.393,.51],bounce:[.223,.188,.139],direct:[2.20,1.99,1.63],radius:64};
const southern={bearing:9,sun:[-.52,.57,.63],sky:[.29,.414,.55],bounce:[.247,.206,.149],direct:[2.38,2.04,1.52],radius:68};
const profiles=Object.freeze({
 'tilt-arcade':{bearing:34,sun:[-.44,.60,.66],sky:[.47,.33,.68],bounce:[.23,.17,.34],direct:[1.32,1.22,1.78],radius:64},
 'stormglass-abbey':{bearing:226,sun:[-.55,.51,.66],sky:[.37,.43,.53],bounce:[.213,.231,.254],direct:[1.65,1.52,1.39],radius:64},
 'zephyr-crown':{bearing:25,sun:[-.55,.66,.49],sky:[.45,.53,.68],bounce:[.25,.30,.39],direct:[2.13,1.98,1.80],radius:64},
 'mycelium-deep':{bearing:7,sun:[-.58,.54,.61],sky:[.193,.229,.34],bounce:[.122,.141,.227],direct:[1.07,1.16,1.37],radius:59},
 'meridian-works':{bearing:137,sun:[-.61,.43,.66],sky:[.40,.436,.49],bounce:[.28,.215,.175],direct:[2.53,1.90,1.28],radius:65},
 'verdigris-basin':{bearing:56,sun:[-.44,.60,.66],sky:[.337,.443,.462],bounce:[.215,.264,.17],direct:[2.14,1.99,1.53],radius:63},
 ragnarok:{bearing:21,sun:[-.55,.46,.70],sky:[.39,.395,.47],bounce:[.25,.17,.19],direct:[1.78,1.22,1.01],radius:64},
 'ashfall-county':{bearing:34,sun:[-.55,.37,.74],sky:[.45,.44,.47],bounce:[.30,.22,.15],direct:[2.38,1.67,1.08],radius:64},
 'lantern-district':{bearing:38,sun:[-.66,.24,.68],sky:[.38,.42,.60],bounce:[.21,.16,.17],direct:[1.32,.93,.76],radius:64},
 'copper-spires':{bearing:247,sun:[-.57,.57,.53],sky:[.318,.425,.556],bounce:[.282,.215,.152],direct:[2.52,2.14,1.56],radius:71},
 'skyfoundry-championship':{bearing:22,sun:[-.55,.74,.39],sky:[.37,.43,.60],bounce:[.30,.345,.455],direct:[1.71,1.67,1.83],radius:64},
 'north-pole-open':{bearing:22,sun:[-.65,.48,.59],sky:[.384,.50,.66],bounce:[.29,.40,.55],direct:[2.17,2.29,2.56],radius:64},
 'elderwild-highlands':{bearing:34,sun:[-.63,.44,.64],sky:[.29,.424,.548],bounce:[.203,.206,.15],direct:[2.47,2.16,1.65],radius:64},
 'ulriksdals-gk':{bearing:211,sun:[-.55,.53,.645],sky:[.32,.42,.54],bounce:[.226,.202,.16],direct:[2.34,2.13,1.72],radius:64},
 'ullna-golf-cc':{bearing:126,sun:[-.57,.54,.615],sky:[.316,.432,.55],bounce:[.220,.207,.169],direct:[2.31,2.13,1.76],radius:64},
 'granvik-golf-club':{bearing:34,sun:[-.55,.53,.645],sky:[.32,.42,.54],bounce:[.226,.202,.16],direct:[2.34,2.13,1.72],radius:64},
 'sakura-valley':{bearing:32,sun:[-.55,.66,.51],sky:[.37,.46,.54],bounce:[.28,.234,.205],direct:[2.24,2.01,1.83],radius:64},
 'pebble-beach':coastal,
 'torrey-pines-south':{...coastal,radius:66},
 'st-andrews-old':{...atlantic,bearing:274.2,sun:[-.61,.52,.59],sky:[.288,.422,.54],bounce:[.206,.189,.146],direct:[2.24,2.01,1.59],radius:60},
 'carnoustie-championship':atlantic,'prestwick':atlantic,'royal-county-down':atlantic,'turnberry-ailsa':atlantic,
 'wentworth-west':{...atlantic,sun:[-.54,.62,.56],sky:[.285,.407,.519],radius:58},
 'abu-dhabi-national':desert,
 'emirates-majlis':{...desert,sky:[.319,.426,.584],bounce:[.272,.213,.150]},
 'augusta-national':southeast,'pinehurst-no-2':southeast,'tpc-sawgrass-stadium':southeast,
 'bethpage-black':northeast,'oakmont':northeast,'pine-valley':northeast,'shinnecock-hills':{...northeast,radius:68},
 'cape-kidnappers':{...southern,sun:[-.59,.50,.63],sky:[.267,.411,.56],radius:74},'royal-melbourne-west':southern,
 'valderrama':{...southeast,sun:[.63,.65,-.38],sky:[.314,.429,.559],bounce:[.254,.223,.151],radius:58}
});
export function referenceLight(hole) {
 if(!Object.hasOwn(profiles,hole.courseId))return null;
 const {bearing,sun:[x,y,z],...light}=profiles[hole.courseId];
 const angle=((Number.isFinite(hole.bearing)?hole.bearing:bearing)-bearing)*Math.PI/180;
 const c=Math.cos(angle),s=Math.sin(angle);
 return {...light,sun:[x*c-z*s,y,x*s+z*c]};
}
