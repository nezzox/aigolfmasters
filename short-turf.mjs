import {firstCutAt} from "./rough-fringe.mjs";

// Stable foreground cells for maintained turf and low rough undergrowth.
// The ground material carries the look farther than the individual blades.
export const SHORT_TILE=3.6,SHORT_GRID=54,SHORT_REACH=11.4,SHORT_SINK=.0016;
export const SHORT_BLADES=3;
const lip=.064;

export function shortTurfTile(col,row,lieAt,ground=()=>0,anime=false,roughPreview=false){
 let seed=(Math.imul(col+347,83492791)^Math.imul(row+419,19349663))|0;
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)|0)>>>0)/4294967296;
 const dx=SHORT_TILE/SHORT_GRID,x0=col*SHORT_TILE,z0=row*SHORT_TILE,values=[];
 for(let j=0;j<SHORT_GRID;j++)for(let i=0;i<SHORT_GRID;i++){
  const x=x0+(i+.17+rand()*.66)*dx,z=z0+(j+.17+rand()*.66)*dx;
  const scale=rand(),seed=rand(),tint=rand(),lie=lieAt(x,z);
  const rough=lie==='rough'||lie==='heavy';
  const fringe=roughPreview&&rough&&firstCutAt(lieAt,x,z,lie);
  if(!rough&&lie!=='tee'&&lie!=='fairway'&&lie!=='green')continue;
  // The tall rough layers are unchanged; fill in their base at roughly
  // half the number of roots used for the fairway. Neither band crosses
  // onto sand, hardpan, water or drought-bare desert.
  if(rough&&!fringe&&seed>(anime?.78:.54))continue;
  const inside=[[-lip,0],[lip,0],[0,-lip],[0,lip]].every(([u,v])=>{
   const other=lieAt(x+u,z+v);
   return other===lie||(rough&&(other==='rough'||other==='heavy'));
  });
  if(!inside)continue;
  const fairway=.020+.014*scale,green=lie==='green';
  const h=fringe?.035+.026*scale:rough?.042+scale*(lie==='heavy'?.060:.041):fairway*(green?.32:lie==='tee'?.72:1);
  values.push(x,ground(x,z)-SHORT_SINK,z,h*(anime?(green?1.32:1.55):1),seed,(fringe?9:rough?6:green?5:4)+tint*.99);
 }
 return new Float32Array(values);
}
