import {robotPartFaceValid} from './robot-face-choice.mjs';
import {skillNames,validBuild} from './golf.mjs';
import {validCheckpoint} from './round.mjs';
import {clubById,starterBag,shopClubs} from './equipment.mjs';
import {OLD_COURSE_ID,courseEntry} from './course-registry.mjs';

export const CAREER_FILE_LIMIT=256*1024;
const format='ai-golf-masters-career',version=1;
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const int=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const number=(x,min,max)=>Number.isFinite(x)&&x>=min&&x<=max;
const fields=(x,keys)=>Object.fromEntries(keys.filter(k=>Object.hasOwn(x,k)).map(k=>[k,x[k]]));
const invalid=()=>{throw new Error('This file contains invalid career data.');};
const courseId=s=>typeof s==='string'&&courseEntry(s)?.status==='published';
const ownSet=new Set(shopClubs.map(c=>c.id)),starters=new Set(starterBag);

function golferOf(player){
 if(player===null)return null;
 if(!record(player)||!record(player.skills)||!validBuild(player.skills)||!Array.isArray(player.parts)||player.parts.length!==4||
    player.parts.some((p,i)=>!record(p)||!int(p.model,0,49)||typeof p.color!=='string'||!/^#[0-9a-f]{6}$/i.test(p.color)||!robotPartFaceValid(p,i)))invalid();
 return {skills:fields(player.skills,skillNames),parts:player.parts.map(p=>fields(p,['model','color','face']))};
}
function equipmentOf(e){
 if(!record(e)||!Array.isArray(e.owned)||e.owned.length>ownSet.size||new Set(e.owned).size!==e.owned.length||
    e.owned.some(x=>!ownSet.has(x))||!Array.isArray(e.bag)||e.bag.length!==starterBag.length)invalid();
 const owned=new Set(e.owned),clubs=e.bag.map(x=>typeof x==='string'&&(owned.has(x)||starters.has(x))&&clubById(x));
 if(clubs.some(c=>!c)||new Set(clubs.map(c=>c.slot)).size!==starterBag.length)invalid();
 return {owned:[...e.owned],bag:[...e.bag]};
}
function checkpointOf(r,id){
 if(!record(r)||(r.courseId??OLD_COURSE_ID)!==id||!int(r.count,0,10000)||!int(r.season,0,0xffffffff)||
    !number(r.elapsed,0,30*24*3600*1000)||!Array.isArray(r.results)||r.results.length>17||
    r.results.some(x=>!record(x)||!int(x.strokes,1,10000)||typeof x.rating!=='string'||x.rating.length>80))invalid();
 const result=fields(r,['courseId','number','ball','count','length','firstHole','season','elapsed','landingRewards']);
 result.results=r.results.map(x=>fields(x,['number','name','par','strokes','score','reward','landingRewards','rating']));
 if(r.weather!==undefined){
  const w=r.weather;
  if(!record(w)||!['side','tail','gust'].every(k=>number(w[k],-16,16))||!['rain','wet'].every(k=>number(w[k],0,1)))invalid();
  result.weather=fields(w,['side','tail','gust','rain','wet']);
 }
 return result;
}

export function careerFile({golfer,bank,career,introPlayed}){
 return {format,version,career:{
  golfer,bank,introPlayed,rebuild:career?.rebuild===true,
  equipment:career?.equipment??{owned:[],bag:starterBag},upgrades:career?.upgrades??Object.fromEntries(skillNames.map(k=>[k,0])),
  round:career?.round??null,rounds:career?.rounds??{},
 }};
}

export async function readCareerFile(text,loadCourse){
 if(typeof text!=='string'||text.length>CAREER_FILE_LIMIT||new TextEncoder().encode(text).length>CAREER_FILE_LIMIT)
  throw new Error('The career file is too large.');
 let file;
 try{file=JSON.parse(text);}catch{throw new Error('This is not a valid JSON career file.');}
 if(file?.format!==format||file.version!==version)throw new Error('This career file format or version is not supported.');
 const c=file.career;
 if(!record(c)||!int(c.bank,0,Number.MAX_SAFE_INTEGER)||typeof c.introPlayed!=='boolean'||typeof c.rebuild!=='boolean'||
    !record(c.upgrades)||!skillNames.every(k=>int(c.upgrades[k],0,200))||!record(c.rounds))invalid();
 const golfer=golferOf(c.golfer),equipment=equipmentOf(c.equipment),upgrades=fields(c.upgrades,skillNames);
 const entries=Object.entries(c.rounds);
 if(entries.some(([id])=>!courseId(id)))invalid();
 const rounds=Object.fromEntries(entries.map(([id,r])=>[id,checkpointOf(r,id)]));
 let round=null;
 if(c.round!==null){
  const id=c.round?.courseId??OLD_COURSE_ID;
  if(!courseId(id))invalid();
  round=checkpointOf(c.round,id);
 }
 if(!golfer&&(round||entries.length))invalid();
 const checkpoints=[...Object.entries(rounds),...(round?[[round.courseId??OLD_COURSE_ID,round]]:[])];
 for(const [id,value] of checkpoints){
  const course=await loadCourse(id);
  if(!validCheckpoint(value,course))invalid();
 }
 return {golfer,bank:c.bank,introPlayed:c.introPlayed,rebuild:c.rebuild,equipment,upgrades,round,rounds};
}

// The golfer travels inside the authoritative career, so committing the new
// balance and checkpoints never requires writing a second gameplay key.
export function installCareer(storage,prefix,career,prizeEpoch){
 if(typeof prizeEpoch!=='string'||!/^[\w-]{1,48}$/.test(prizeEpoch))invalid();
 const previous=Object.fromEntries(['career','player','bank','careerIntroPlayed'].map(k=>[k,storage.getItem(prefix+k)]));
 storage.setItem(prefix+'careerImportBackup',JSON.stringify({createdAt:new Date().toISOString(),previous}));
 storage.setItem(prefix+'career',JSON.stringify({...career,prizeEpoch,prizeBaseline:0,shotRewardBaseline:0}));
}
