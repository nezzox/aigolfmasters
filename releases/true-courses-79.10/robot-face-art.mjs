import {faceGlyphs} from './robot-face-glyphs.mjs';

const palettes={
 sakura:[[1,.70,.85],[1,.35,.60]],foxfire:[[1,.62,.22],[1,.24,.14]],
 starlight:[[1,.85,.39],[.76,.99,1]],bashful:[[.94,.76,1],[1,.36,.65]],
 hearts:[[1,.86,.92],[1,.24,.52]],oni:[[1,.61,.41],[1,.24,.32]],
 moonbeam:[[.78,.74,1],[.98,.87,.49]],pixel:[[.52,1,.46],[.89,1,.61]],
 glitch:[[.26,1,1],[1,.31,.76]],powerup:[[.83,1,.45],[.39,.95,1]],
 eightbit:[[.66,.92,1],[.99,.53,.83]],warning:[[1,.76,.25],[1,.28,.14]],
 shades:[[.66,.37,1],[.36,1,.95]],sleep:[[.57,.79,1],[.79,.93,1]],
 cat:[[.96,.79,1],[1,.42,.71]],cyclops:[[.43,.95,1],[.69,.55,1]],
 ghost:[[.84,.93,1],[.62,.76,1]],pirate:[[.97,.91,.72],[1,.58,.38]],
 frog:[[.57,1,.51],[.39,.60,.21]],thunder:[[.77,.91,1],[1,.83,.31]],
 orbit:[[.57,.67,1],[.74,1,.94]],diamond:[[.53,1,1],[1,.92,.61]],
};
const cache=new Map();
const root=v=>Math.sqrt(Math.max(0,1-v*v));
function stroke(cx,wide,y,n=14){
 return Array.from({length:n+1},(_,i)=>{
  const t=2*i/n-1,x=cx+wide*t,[cy,h]=y(t);
  return [[x,cy-h],[x,cy+h]];
 });
}
export function extraScreenFace(id){
 if(cache.has(id))return cache.get(id);
 const [color,accent]=palettes[id];
 const strokes=[],eyes=(rx,y)=>{
  for(const s of [-1,1])strokes.push(stroke(s*.30,rx,v=>y(v,s)));
 };
 const mouth=(rx,y)=>strokes.push(stroke(0,rx,y));
 if(id==='sakura')eyes(.157,v=>[.205+.118*(1-v*v),.032*root(v)]);
 if(id==='bashful')eyes(.147,(v,s)=>s===1?[.237+.10*(1-v*v),.035*root(v)]:[.222,.132*root(v)]);
 if(id==='moonbeam')eyes(.177,v=>[.218+.065*(1-v*v),.034*root(v)]);
 if(id==='sleep')eyes(.192,v=>[.182-.087*(1-v*v),.025*root(v)]);
 if(id==='cat')eyes(.146,v=>[.204+.137*(1-v*v),.030*root(v)]);
 if(id==='warning'||id==='cyclops'||id==='powerup'||id==='thunder'){
  mouth(id==='thunder'?.166:.154,v=>[id==='powerup'?-.28:-.315,(id==='cyclops'?.112:.084)*root(v)]);
 }else if(id==='cat'){
  for(const s of [-1,1])strokes.push(stroke(s*.088,.095,v=>[-.274-.068*(1-v*v)+s*v*.021,.023*root(v)]));
 }else if(id==='foxfire'||id==='oni'){
  mouth(.196,v=>[-.30+.106*v*v-.039*v,.023*root(v)]);
 }else if(id==='glitch'){
  for(const s of [-1,1])strokes.push(stroke(s*.11,.08,v=>[-.27+s*.051+s*.04*v,.039*root(v)],6));
 }else if(id==='sleep'){
  mouth(.089,v=>[-.262,.043*root(v)]);
 }else if(!['ghost','pirate','eightbit'].includes(id)){
  mouth(id==='frog'?.215:.176,v=>[-.30+.132*v*v,.037*root(v)]);
 }
 const face={color,accent,strokes,glyph:faceGlyphs[id],accentUnder:['sakura','hearts','cyclops','frog'].includes(id)};
 cache.set(id,face);
 return face;
}
