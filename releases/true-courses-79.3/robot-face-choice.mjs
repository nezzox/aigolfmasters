// Canonical five IDs and their legacy helmet groups are deliberately stable.
// A new face is an optional, allowlisted cosmetic on the head part only.
// Existing clients and servers can still display its numeric fallback mood.
export const fixedRobotModels=Object.freeze([8,17,3,11]);
const entries=[
 ['Classic','friendly','Friendly',0],['Classic','focused','Focused',1],['Classic','playful','Playful',2],
 ['Classic','surprised','Surprised',3],['Classic','calm','Calm',4],
 ['Anime','sakura','Sakura Smile',4],['Anime','foxfire','Foxfire',1],['Anime','starlight','Starlight',3],
 ['Anime','bashful','Shy Blush',2],['Anime','hearts','Heartbreaker',0],['Anime','oni','Tiny Oni',1],
 ['Anime','moonbeam','Moonbeam',4],
 ['Arcade','pixel','Pixel Pal',0],['Arcade','glitch','Glitch',1],['Arcade','powerup','Power-Up',3],
 ['Arcade','eightbit','Retro 8-Bit',0],['Arcade','warning','Warning!',3],['Arcade','shades','Neon Shades',2],
 ['Arcade','sleep','CRT Sleep',4],
 ['Oddballs','cat','Cat Café',0],['Oddballs','cyclops','Cyclops',3],['Oddballs','ghost','Ghost Mode',3],
 ['Oddballs','pirate','Jolly Roger',2],['Oddballs','frog','Frog Putt',0],['Oddballs','thunder','Thunderbolt',1],
 ['Oddballs','orbit','Galactic Orbit',4],['Oddballs','diamond','Diamond Hands',0],
];
export const faceOptions=Object.freeze(entries.map(([group,id,label,mood])=>Object.freeze({group,id,label,mood})));
const byId=new Map(faceOptions.map(face=>[face.id,face]));
const classic=faceOptions.slice(0,5);
export const faceNames=Object.freeze(classic.map(x=>x.label));
export const robotFaceMood=model=>Number.isInteger(model)&&model>=0&&model<50?Math.floor(model/10):0;
export const robotFaceModel=mood=>fixedRobotModels[0]+10*(Number.isInteger(mood)&&mood>=0&&mood<classic.length?mood:0);
export const isExtraRobotFace=id=>typeof id==='string'&&byId.has(id)&&byId.get(id).group!=='Classic';
export const robotPartFaceValid=(p,i)=>!Object.hasOwn(p,'face')||(i===0&&isExtraRobotFace(p.face));
export function robotFaceChoice(part){
 return isExtraRobotFace(part?.face)?part.face:classic[robotFaceMood(part?.model)].id;
}
export function robotHeadWithFace(part,id){
 const {mood,group,id:face}=byId.get(id)??classic[0];
 return {model:robotFaceModel(mood),color:part?.color,...(group==='Classic'?{}:{face})};
}
export function normalizeRobotParts(parts){
 return fixedRobotModels.map((model,i)=>i===0?robotHeadWithFace(parts?.[i],robotFaceChoice(parts?.[i])):{model,color:parts?.[i]?.color});
}
