import {venueMeshes,venuePalette} from './creative-venue-meshes.mjs';
import {appendDesertArt} from './desert-canyon-art.mjs';
import {hangarRoof} from './courses/creative-venues.mjs';

const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const numberSegments=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg'];
const strokes={a:[0,1.8,.85,1.8],b:[.90,1.72,.90,.97],c:[.90,.84,.90,.08],d:[0,0,.85,0],e:[0,.08,0,.84],f:[0,.97,0,1.72],g:[0,.90,.85,.90]};
function append(tri,out,key,x,y,z,{yaw=0,scale=1,width=1,seat}={}){
 const [p,groups]=venueMeshes[key],c=Math.cos(yaw),s=Math.sin(yaw),u=scale*.001;
 const pts=[];
 for(let i=0;i<p.length;i+=3){
  const A=p[i]*u*width,B=p[i+2]*u;
  const X=x+A*c-B*s,Y=p[i+1]*u,Z=z+A*s+B*c;
  pts.push([X,seat?seat(X,Y,Z):y+Y,Z]);
 }
 for(const [paint,indices] of groups){
  const [r,g,b,mat]=venuePalette[paint];
  const col=[r,g,b];
  for(let i=0;i<indices.length;i+=3)tri(out,col,mat,pts[indices[i]],pts[indices[i+1]],pts[indices[i+2]]);
 }
}
// The 29 m Blender models are scaled to under 11 m wide. The full footprint belongs on
// the apron, including support legs and a small clearance around them.
export const ARENA_BOARD_SCALE=.37;
const boardHalfWidth=15.5,boardDepth=[-1.855,3.015];
function boardPoint({x,z,yaw,scale=ARENA_BOARD_SCALE},u,v){
 const c=Math.cos(yaw),s=Math.sin(yaw);
 return [x+(u*c-v*s)*scale,z+(u*s+v*c)*scale];
}
function apronFootprint(hole,board){
 const {halfWidth,start,sectionLength}=hole.shell;
 for(let u=-boardHalfWidth;u<=boardHalfWidth;u++){
  for(const v of [boardDepth[0],0,1.5,boardDepth[1]]){
   const [x,z]=boardPoint(board,u,v);
   if(Math.abs(x)>halfWidth-7||z<=start+1||z>=start+sectionLength-1||hole.mappedAt(x,z)!=='out')return false;
  }
 }
 return true;
}
export function placeArenaBoards(hole,ground){
 if(!hole.shell)return [];
 const boards=[];
 const {halfWidth,start,sectionLength}=hole.shell,[,pz]=hole.pin;
 const offsets=[0,...Array.from({length:18},(_,i)=>[-3*(i+1),3*(i+1)]).flat()];
 for(let i=0;i<Math.max(1,Math.floor(pz/95));i++){
  const z=42+i*95,sign=i%2?-1:1;
  for(const [preferred,key] of [[sign,'arena_promo'],[-sign,'arena_live']]){
   const candidates=[preferred,-preferred].flatMap(side=>offsets.map(offset=>({
    x:side*(halfWidth-12.5),z:clamp(z+offset,start+8,start+sectionLength-8),yaw:-side*Math.PI*5/12,scale:ARENA_BOARD_SCALE,key
   })));
   const board=candidates.find(b=>boards.every(prior=>Math.abs(prior.x-b.x)>20||Math.abs(prior.z-b.z)>=13)&&apronFootprint(hole,b));
   if(!board)continue;
   const supports=[-13,13].map(u=>ground(...boardPoint(board,u,1.15)));
   boards.push({...board,y:Math.min(...supports,ground(board.x,board.z))-.12});
  }
 }
 return boards;
}
export const ARENA_POSTER_MATERIAL=44;
function appendArenaPoster(out,board){
 // The poster fits the existing Blender display inset and does not add
 // geometry to the side lane. This unlit material uses the two colour
 // channels as UVs, keeping the ordinary static vertex layout unchanged.
 const corners=[[-13.28,2.66,0,1],[13.28,2.66,1,1],[13.28,15.34,1,0],[-13.28,15.34,0,0]];
 for(const index of [0,1,2,0,2,3]){
  const [u,y,U,V]=corners[index],[x,z]=boardPoint(board,u,-.72);
  out.push(x,board.y+y*board.scale,z,U,V,0,ARENA_POSTER_MATERIAL);
 }
}
export function buildCreativeArt({tri,quad,box,hole,ground,arenaPoster=false}){
 const shell=[],grounded=[];
 if(hole.theme==='hangar'){
  const {start,halfWidth,bays,sectionLength}=hole.shell, width=halfWidth/60;
  for(let i=0;i<bays;i++)append(tri,shell,'arena_bay',0,0,start+i*26,{width});
  append(tri,shell,'arena_bulkhead',0,0,start+sectionLength,{width});
  append(tri,shell,'arena_bulkhead',0,0,start,{width,yaw:Math.PI});
  const boards=placeArenaBoards(hole,ground);
  for(const board of boards){
   append(tri,grounded,board.key,board.x,board.y,board.z,{yaw:board.yaw,scale:board.scale});
   if(arenaPoster&&board.key==='arena_promo')appendArenaPoster(grounded,board);
  }
  // A continuous floor-side maintenance lane follows the apron. Red/white
  // signs, floor stripes and guide lights alternate at each steel span.
  for(const sign of [-1,1]){
   const x=sign*(halfWidth-6),a=sign*(halfWidth-5.8),b=sign*(halfWidth-5.45);
   for(let z=start+1;z<start+sectionLength-3;z+=3){
    const p=(u,v)=>[u,ground(u,v)+.071,v];
    quad(grounded,[.90,.57,.17],8,p(a,z),p(b,z),p(b,z+2.7),p(a,z+2.7));
   }
   for(let z=start+7,j=0;z<start+sectionLength-7;z+=26,j++){
    box(grounded,x,ground(x,z)+.4,z,1.3,1.65,1.03,[.29,.34,.40],9);
    box(grounded,x,ground(x,z)+1.28,z,.75,.19,.48,j%2?[.35,.9,.95]:[1,.51,.19],24);
   }
  }
  return {shell,grounded,boards};
 }
 if(hole.theme==='desert-canyon'){
  appendDesertArt({tri,ground,grounded,points:hole.sceneryPoints(),route:hole.route});
  return {shell,grounded,boards:[]};
 }
 if(hole.theme==='polar'){
  const keys={'polar-igloo':'polar_igloo','polar-snowman':'polar_snowman','polar-crystals':'polar_crystals','polar-marker':'polar_marker','polar-icefield':'polar_icefield'};
  for(const {kind,location:[x,z],tag} of hole.sceneryPoints()){
   if(!keys[kind])continue;
   const scale=tag.scale,yaw=tag.yaw;
   if(kind==='polar-icefield'){
    // A field spans several independent ice peaks across the hillside.
    // Follow rendered snow at each vertex, with the low shelves buried.
    append(tri,grounded,keys[kind],x,0,z,{yaw,scale,seat:(X,Y,Z)=>ground(X,Z)+Y-.28*scale});
    continue;
   }
   const foundation=kind==='polar-igloo'?2.4*scale:scale*.45;
   const samples=[[0,0],[1,0],[-1,0],[0,1],[0,-1]].map(([u,v])=>ground(x+u*foundation,z+v*foundation));
   const y=(Math.max(...samples)+ground(x,z))*.5-.10;
   if(kind==='polar-igloo'||kind==='polar-snowman'){
    const low=Math.min(...samples)-.38;
    box(grounded,x,(low+y)/2,z,foundation*1.68,y-low+.13,foundation*1.58,[.81,.91,.96],43);
   }
   // Only the marker's foot rings move; the sign and top of each post
   // remain level even when the feet stand at different elevations.
   const seat=kind==='polar-marker'?(X,Y,Z)=>Y<0?ground(X,Z)+Y:y+Y:undefined;
   append(tri,grounded,keys[kind],x,y,z,{yaw,scale,seat});
  }
 }
 return {shell,grounded,boards:[]};
}
// Paint a genuine game-data feed on the boards (no extra render pass and
// no snapshots of players outside the game). Position signals are the
// current robot, current ball including elevation, and connected players.
export function liveVenueBoard({tri,quad,out,boards,hole,eye,ball,robot,peers=[],clock}){
 const matrices=boards.filter(b=>{
  const dx=eye[0]-b.x,dz=eye[2]-b.z;
  return b.key==='arena_live'&&Math.hypot(dx,dz)<188&&dx*Math.sin(b.yaw)-dz*Math.cos(b.yaw)>0;
 });
 if(!matrices.length)return;
 const [x0,x1,z0,z1]=hole.bounds;
 const toGrid=([x,z])=>[clamp((z-z0)/(z1-z0),.02,.98)*16-11,clamp((x-x0)/(x1-x0),.025,.975)*6.25+5.25];
 const trace=hole.route.map(toGrid);
 const tint=[[.95,.49,.21],[.54,.70,1],[.69,.99,.37],[.98,.52,.71],[.86,.65,1]];
 for(const board of matrices){
  const p=(u,v,d=0)=>{
   const [x,z]=boardPoint(board,-u,-.508-d);
   return [x,board.y+v*board.scale,z];
  },mat=24;
  const line=(u,v,U,V,w,col)=>{
   const a=U-u,b=V-v,r=Math.hypot(a,b)||1,A=-b*w/r,B=a*w/r;
   quad(out,col,mat,p(u-A,v-B),p(U-A,V-B),p(U+A,V+B),p(u+A,v+B));
  };
  const dot=(u,v,r,col)=>{
   const at=i=>p(u+Math.cos(i*Math.PI/4)*r,v+Math.sin(i*Math.PI/4)*r,.016);
   for(let k=0;k<8;k++)tri(out,col,mat,p(u,v,.016),at(k),at(k+1));
  };
  // Grid and line are spatially tied to the underlying current hole,
  // not a clock animation posing as match data.
  for(let n=0;n<6;n++)line(-11+n*3.2,5.25,-11+n*3.2,11.50,.033,[.10,.28,.39]);
  for(let n=0;n<4;n++)line(-11,5.25+n*2.08,5,5.25+n*2.08,.031,[.10,.28,.39]);
  line(6.1,5.3,6.1,11.5,.052,[.19,.47,.59]);
  const display=(n,u,v,col)=>{
   const digits=String(Math.round(clamp(n,0,999)));
   for(const [i,d] of [...digits].entries()){
    const x=u+i*1.13;
    for(const seg of numberSegments[d]){
     const [a,b,c,d]=strokes[seg];
     line(x+a,v+b,x+c,v+d,.075,col);
    }
   }
  };
  // No personal identifiers leave the game: display its active participants
  // (cyan tally) and current ball displacement in metres (amber tally).
  display((robot?1:0)+peers.length,8.0,9.54,[.35,.85,.98]);
  display(ball&&robot?Math.hypot(ball.x-robot[0],ball.z-robot[1]):0,7.3,6.11,[1,.83,.49]);
  dot(6.87,10.38,.13,[.35,.85,.98]);
  dot(6.87,6.98,.13,[1,.83,.49]);
  for(let j=1;j<trace.length;j++)line(...trace[j-1],...trace[j],.080,[.17,.54,.67]);
  dot(...trace.at(-1),.23,[.32,.81,.74]);
  for(let j=0;j<Math.min(5,peers.length);j++){
   const player=peers[j];
   if(player.ball?.every(Number.isFinite))dot(...toGrid(player.ball),.205,tint[j]);
  }
  if(robot?.every(Number.isFinite))dot(...toGrid(robot),.26,[.10,.84,1]);
  if(ball){
   const b=toGrid([ball.x,ball.z]);
   if(robot)line(...toGrid(robot),...b,.06,[1,.82,.39]);
   dot(...b,.16+.13*clamp(ball.y/14,0,1),[1,.94,.61]);
  }
  dot(-11.63,12.43,.18,[.99,.23+.14*Math.sin(clock*.008),.31]);
 }
}
export function confineIndoorCamera([x,y,z],hole){
 if(!hole.shell)return [x,y,z];
 const {halfWidth,start,sectionLength}=hole.shell;
 const X=clamp(x,-halfWidth+2,halfWidth-2);
 return [X,Math.min(y,hangarRoof(halfWidth,X)-2.5),clamp(z,start+1.5,start+sectionLength-1.5)];
}
