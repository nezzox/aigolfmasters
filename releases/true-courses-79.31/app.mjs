import {paradeCourse} from './parade-profiles.mjs';
import {loadParadeAssets} from './parade-venue-art.mjs';
import {RAGNAROK_ID} from './courses/ragnarok.mjs';
import {loadRagnarokAssets} from './ragnarok-venue-art.mjs';
import {loadCityAssets} from './city-venue-art.mjs';
import {ASHFALL_COUNTY_ID} from './courses/ashfall-county.mjs';
import {loadAshfallAssets} from './ashfall-venue-art.mjs';
import {LANTERN_DISTRICT_ID} from './courses/lantern-district.mjs';
import {shotVideoCapture} from './shot-video.mjs';
import {courseLoading,yieldForPaint} from './course-loading.mjs';
import {shotDistanceMeters,lastShotLabel,shotFinishStats} from './shot-distance.mjs';
import {faceOptions,fixedRobotModels,normalizeRobotParts,robotFaceChoice,robotHeadWithFace,robotPartFaceValid} from './robot-face-choice.mjs';
import {mountBuildUpdate} from './build-update.mjs';
import {localMultiplayerPrizeTotal,multiplayerPrizePool,recordMultiplayerPrize} from './multiplayer-prizes.mjs';
import {HOLE_GOAL_REWARD,getHoleGoal} from './multiplayer-hole-goals.mjs';
import {hasMultiplayerHoleGoalReward,localShotRewardTotal,recordMultiplayerShotRewards,shotTouchdownReward} from './shot-rewards.mjs';
import {tee,pin,bounds,height,surface,currentHole,currentCourse,selectHole,holes,loadCourse as loadGameplayCourse,getCourse,OLD_COURSE_ID,COURSE_CATALOG} from './course.mjs';
import {addressCamera,planningCamera,cinematicFrameDelta,ballChasePose,smoothTrackingView} from './course-camera.mjs';
import {makePresentationPacer,startGameLoop} from './game-loop.mjs';
import {flagApproachTime,flagLiftProgress} from './flag-cloth.mjs';
import {skillNames,validBuild,maxCarry,clubLieProfile,limitTarget,pathPoint,simulate,shotTimelineIndex,MOTION_FPS,MOTION_BALL_RADIUS,PHYSICAL_BALL_RADIUS} from './golf.mjs?v=bag2';
import {view3d} from './view3d.mjs?v=bag2';
import {starterClubs,starterBag,clubBrands,shopClubs,clubById,starterClubIndex,normalizeBag,golfBagOptions} from './equipment.mjs';
import {clubThumbnail} from './blender-club-kit.mjs';
import {forecastShot} from './shot-forecast.mjs';
import {clubComparison} from './club-comparison.mjs';
import {robotStudio} from './robot-studio.mjs';
import {hasLinksRobotTrim} from './native-blender-robot.mjs';
import {planner,cupMarkerPosition,panMapCentre,zoomMapCentre,keyboardAimStep} from './planner.mjs?v=mapzoom1';
import {SWING_IMPACT,SWING_SIDE,CLUB_PICKUP_MS,swingAnimation,bagCameraFocus,bagFacing,defaultRobotColors} from './robot3d.mjs?v=bag2';
import {bindAudioResume,createGolfAudio,normalizeVolume,robotMotionCues} from './audio.mjs';
import {ballRotationTrack,interpolatedBallRotation,STILL_BALL,ballGroundWeight} from './ball3d.mjs';

import {holeRating,holeResult,roundTotal,scoreLabel,ROUND_OPTIONS,multiplayerSections,validCheckpoint} from './round.mjs';
import {weatherForVenue,windRead} from './weather.mjs';
import {makeWeatherPresentation} from './weather-visuals.mjs';
import {playerNameSetup} from './player-name.mjs';
import {playCareerIntro} from './career-intro.mjs';
import {makeCommentary} from '../../golf-render-lab/commentary-audio.mjs?v=volume1';
import * as commentaryLines from '../../golf-render-lab/commentary-lines.mjs';
import {liveMultiplayerStroke,startStrokeCommentary} from './round-commentary.mjs';
import {CAREER_FILE_LIMIT,careerFile,readCareerFile,installCareer} from './career-file.mjs';
import {mountRoomChat} from './room-chat.mjs';
import {createMultiplayer,multiplayerEndpoint,multiplayerWaitingGolfer,multiplayerBallMarkers,multiplayerSceneBalls,joinPreviousGolfRoom,previousGolfPage,hasGolfSeat,SESSION_KEY,GOLF_MULTIPLAYER_API} from './multiplayer-client.mjs?v=room-chat1';

// The measured survey remains a local QA option until art and all holes
// have been reviewed. Its save namespace cannot overwrite a main round.
const draftId=new URLSearchParams(location.search).get('survey');
const surveyRequest=['127.0.0.1','localhost'].includes(location.hostname)
 && COURSE_CATALOG.some(c=>c.id===draftId&&c.status!=='published');
const draftMulti=surveyRequest&&/^\d{2,5}$/.test(new URLSearchParams(location.search).get('mpPort')??'');
const savePrefix=surveyRequest?'agm.survey.'+(draftId==='pebble-beach'?'pebble':draftId)+'.':'agm.';
const $=id=>document.getElementById(id);
const showCourseLoading=courseLoading($('course-loading'));
const ui=Object.fromEntries(['scene','map','view-label','scene-title','scene-detail','skip-fly','replay-fly','fatal','weather-bar','weather-text','open-build','club','curve','spin','curve-value','spin-value','lie','swing','strokes','build','close-build','portrait','parts','skills','steps-left','balance','robot-form','start','result','rating','result-line','purse','again','result-main-menu','shot-planner','fullscreen','sound','green-tools','zoom-in','zoom-out','zoom-fit','zoom-value','putt-tools','pace','pace-value','green-read','main-menu','open-menu','menu-home','menu-single','menu-multiplayer','menu-shop','menu-bag','menu-skills','menu-panel-multiplayer','menu-panel-courses','menu-panel-shop','menu-panel-bag','menu-panel-skills','menu-workshop','menu-close','hole-card','hole-par','hole-length','hole-icon','round-score','result-kicker'].map(id=>[id,$(id)]));
const portraitPlan=matchMedia('(max-width:700px) and (orientation:portrait)');
async function loadCourse(id,options){
 const course=await loadGameplayCourse(id,options);
 if(id===LANTERN_DISTRICT_ID)await loadCityAssets();
 if(id===ASHFALL_COUNTY_ID)await loadAshfallAssets();
 if(id===RAGNAROK_ID)await loadRagnarokAssets();
 if(paradeCourse(id))await loadParadeAssets(id);
 return course;
}
const cl=(n,a,b)=>Math.max(a,Math.min(n,b)), distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const lieNames={tee:'Tee',fairway:'Fairway',green:'Green',rough:'Rough',heavy:'Deep rough',sand:'Bunker',gravel:'Path / hardpan',water:'Water',out:'Out of bounds'};
const hazardLabel=()=>currentHole.theme==='ragnarok'?'Lava · 1 penalty stroke':'Water · 1 penalty stroke';
const skillLabels={power:'Power',control:'Control',curve:'Curve',spin:'Spin'};
const partLabels=['Head','Arms','Torso','Legs'];
const defaultParts=fixedRobotModels.map((model,i)=>({model,color:defaultRobotColors[i]}));
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(savePrefix+key))??fallback;}catch{return fallback;}};
const save=(key,value)=>{try{localStorage.setItem(savePrefix+key,JSON.stringify(value));}catch{/* private mode */}};
let progressSave=read('career',null);
const stableGraphics=read('stable-graphics',false)===true;
const rememberedSolo=read('solo-course',null);
// A pre-preference save can supply the last actually played course on the
// first upgrade, but a chosen course with no round is remembered thereafter.
const soloEntry=surveyRequest?COURSE_CATALOG.find(c=>c.id===draftId):
 [rememberedSolo,progressSave?.round?.courseId,OLD_COURSE_ID]
  .map(id=>COURSE_CATALOG.find(c=>c.id===id&&c.status==='published')).find(Boolean);
let reconnectingAtBoot=false;
try{reconnectingAtBoot=hasGolfSeat(sessionStorage,SESSION_KEY);}catch{}
let soloCourseId=soloEntry.id;
let opening=showCourseLoading(reconnectingAtBoot?'Resuming multiplayer':soloEntry.name,'Reading course data…');
try{
 if(surveyRequest||soloCourseId!==OLD_COURSE_ID){
  await yieldForPaint();
  await loadCourse(soloCourseId,{allowDraft:surveyRequest});
  selectHole(1,soloCourseId);
 }
}catch(error){
 if(surveyRequest){
  opening.finish();ui.fatal.hidden=false;ui.fatal.textContent='Survey data could not be loaded.';
  throw error;
 }
 // A failed remote asset fetch should not overwrite the user's preference.
 soloCourseId=OLD_COURSE_ID;
 selectHole(1,soloCourseId);
 opening=showCourseLoading(reconnectingAtBoot?'Resuming multiplayer':getCourse(soloCourseId).name,'Previous course unavailable. Opening the Old Course…');
}
let soloCourse=getCourse(soloCourseId);

let profile=progressSave&&Object.hasOwn(progressSave,'golfer')?progressSave.golfer:read('player',null);
if(profile&&(!validBuild(profile.skills??{})||!Array.isArray(profile.parts)||profile.parts.length!==4||profile.parts.some((x,i)=>!Number.isInteger(x?.model)||x.model<0||x.model>49||!/^#[0-9a-f]{6}$/i.test(x.color)||!robotPartFaceValid(x,i))))profile=null;
let parts,skills,from=[...tee],target=[...tee],aim=[...pin],strokes=0;
let season=0,weatherStart=0,weather=weatherForVenue(currentHole,0,0);
const appearanceWeather=makeWeatherPresentation(weather);
const elapsedWeatherTime=()=>Math.max(0,performance.now()-weatherStart);
let shotToastTimer;
let phase='setup',phaseTime=performance.now(),shot,shotStart,render,snapshot=null,drag=null;
let lastAimMotion=-Infinity,lastDragPreviewAt=-Infinity,dragPreview=null;
let committingSolo=false,preparingSoloHole=false;
let roundLength=18,soloFirstHole=1;
let introPlayed=progressSave?.introPlayed??read('careerIntroPlayed',null),startingCareer=false;
if(typeof introPlayed!=='boolean'){
 // Existing golfers are not interrupted by the first-launch film after an update.
 // Persist the initial distinction even if a new player builds a robot in MP first.
 introPlayed=Boolean(profile||progressSave||read('bank',0));
 save('careerIntroPlayed',introPlayed);
}
const careerNeedsBuild=()=>!profile||progressSave?.rebuild===true;
function checkpointFor(course){
 const previous=progressSave?.rounds?.[course.id]??progressSave?.round;
 return profile&&validCheckpoint(previous,course)?previous:null;
}
let checkpoint=checkpointFor(soloCourse);
let results=[],landingRewards=0,roundStarted=false,workshopOrigin='round',workshopStartsRound=false;
let activeSwing=null,lastDistance=-1,viewMemory=null,waitingViewKey=null,offscreenSandTrails=[];
let mpCommentaryInterrupted=false;
let mpState=null,mpSelf=null,mpReplay=null,mpPlanKey='',mpBusy=false,mpOnline=false,mpJoining=false,mpSetup=null,mpError='',mpNetwork='';
let mpResuming=false,mpSeenTurn=0,mpClockTick=-1,mpStrokeRewards=null,selectingCourse=false;
let lastShotRoundId=null,mpLastShots=new Map();
const lastShotKey='agm.mpLastShots';
const inMatch=()=>Boolean(mpState&&mpState.phase!=='lobby');
const multiplayerRoundId=()=>String(mpState?.prize?.roundId??mpState?.code??'');
const replayScope=()=>inMatch()?'mp:'+multiplayerRoundId():'solo';
const shotVideo=shotVideoCapture(ui.scene,updateReplayButtons);
function updateReplayButtons(){
 const clip=shotVideo.latest,active=clip?.scope===replayScope();
 const solo=$('solo-last-shot'),multi=$('mp-save-replay'),result=$('result-save-replay');
 const soloLink=solo?.querySelector('a');
 if(solo){solo.hidden=!active||inMatch();solo.querySelector('span').textContent=active?'Last shot · '+lastShotLabel(clip.meters):'';}
 if(multi){
  const available=active&&inMatch();
  multi.hidden=!inMatch();
  multi.setAttribute('aria-disabled',String(!available));
  multi.title=available?'Save replay':'Available after your next recorded shot';
 }
 if(result)result.hidden=!active;
 for(const link of [soloLink,multi,result]){
  if(!link)continue;
  if(active){link.href=clip.url;link.download=clip.name;}
  else{link.removeAttribute('href');link.removeAttribute('download');}
 }
}
const mySkills=()=>inMatch()?mpSelf?.skills:careerSkills();
const playerName=playerNameSetup({onName:name=>{
 $('menu-player-value').textContent=name;
 if((!surveyRequest||draftMulti)&&!mp.connected&&!mpState){mpResuming=mp.resume();if(mpResuming)showMenu('panel-multiplayer');}
}});
const mpStorage=()=>{try{return sessionStorage;}catch{return undefined;}};
const roundChat=mountRoomChat($('mp-chat-toggle'),$('mp-chat'),text=>mp.send('chat',{text}));
function drawRoomChat(){
 roundChat(inMatch()&&mpState.chatAvailable===true&&mpSelf?.active!==false?mpState.code:null,mpOnline,mp.chat,mpSelf?.id);
}
const mp=createMultiplayer({base:multiplayerEndpoint(location),storage:mpStorage(),onState:receiveMultiplayer,onChat:drawRoomChat,onStatus:(message,online)=>{
 if(!online)mpCommentaryInterrupted=true;
 const changed=message!==mpNetwork||online!==mpOnline;
 mpNetwork=message;mpOnline=online;
 if(changed){drawMultiplayer();rangeUpdate();}
}});
let flyoverElapsed=0,flyoverClock={};
const flyoverDuration=9200,flyoverShade=$('flyover-shade');
const courseLabel=()=>currentCourse.id===OLD_COURSE_ID?'Old Course':currentCourse.name;
const numberLabel=()=>String(currentHole.number).padStart(2,'0');
const money=n=>n.toLocaleString('en-GB')+' Crypt';
const prizeStorage=()=>{try{return localStorage;}catch{return null;}};
let observedPrizeTotal=0,observedShotRewardTotal=0;
function cash(){
 const n=Number(progressSave?.bank??read('bank',0)),baseline=progressSave?.prizeBaseline??0,shotBaseline=progressSave?.shotRewardBaseline??0;
 const storage=prizeStorage(),epoch=progressSave?.prizeEpoch;
 observedPrizeTotal=localMultiplayerPrizeTotal(storage,savePrefix,epoch)??baseline;
 observedShotRewardTotal=localShotRewardTotal(storage,savePrefix,epoch)??shotBaseline;
 return (Number.isFinite(n)&&n>=0?n:0)+Math.max(0,observedPrizeTotal-baseline)+Math.max(0,observedShotRewardTotal-shotBaseline);
}
function saveCareer(round,bank=cash(),equipment=progressSave?.equipment,upgrades=progressSave?.upgrades){
 const rounds={...progressSave?.rounds},last=progressSave?.round;
 const oldId=last?.courseId??OLD_COURSE_ID;
 if(last&&!Object.hasOwn(rounds,oldId))rounds[oldId]=last;
 if(round)rounds[soloCourseId]=round;else delete rounds[soloCourseId];
 progressSave={...progressSave,bank,prizeBaseline:observedPrizeTotal,shotRewardBaseline:observedShotRewardTotal,round,equipment,upgrades,rounds,introPlayed};save('career',progressSave);checkpoint=round;
}
function saveStroke(number=currentHole.number,ball=from,count=strokes,bank=cash()){
 // A scorecard can point to the next hole before it has begun. Never
 // save the last hole's wind vector on that next tee.
 const snapshot=number===currentHole.number?{weather,landingRewards}:{landingRewards:0};
 saveCareer({courseId:soloCourseId,number,ball,count,results,length:roundLength,...(soloFirstHole===1?{}:{firstHole:soloFirstHole}),season,elapsed:elapsedWeatherTime(),...snapshot},bank);
}
async function resumeRound(){
 const saved=checkpoint;
 audio.unlock();
 if(!await prepareSoloHole(saved.number,saved))return;
 roundStarted=true;roundLength=saved.length;soloFirstHole=saved.firstHole??1;results=saved.results;season=saved.season;
 weatherStart=performance.now()-saved.elapsed;
 startHole(saved.number,saved);
 if(strokes)ready(performance.now());
}
function drawHoleCard(){
 $('scene-round-status').textContent=(inMatch()?'MULTIPLAYER':'SOLO ROUND')+' · '+currentCourse.location.toUpperCase();
 ui['hole-card'].textContent=numberLabel();
 ui['hole-par'].textContent=currentHole.par;
 ui['hole-length'].replaceChildren(currentHole.length+' ',Object.assign(document.createElement('small'),{textContent:'m'}));
 ui['hole-icon'].textContent=numberLabel();
 $('terrain-source').textContent=currentCourse.id===OLD_COURSE_ID&&currentHole.number===2?'Modelled links terrain':currentCourse.credits[0];
 const terrainCredit=$('terrain-source').parentElement;
 for(const el of terrainCredit.querySelectorAll('a,.terrain-separator'))el.hidden=Boolean(currentCourse.creative);
 if(currentCourse.id!==OLD_COURSE_ID)$('course-title').textContent=currentCourse.name;
 else if(!$('course-title').querySelector('em')){
  const place=document.createElement('em');place.textContent='St Andrews';
  $('course-title').replaceChildren('Old Course ',place);
 }
}
function drawRoundScore(){
 const total=roundTotal(results);
 ui['round-score'].textContent=results.length?scoreLabel(total.score):'—';
 ui['round-score'].title=results.map(h=>h.name+': '+h.strokes+' strokes ('+scoreLabel(h.score)+')').join(' · ');
}
function trainedSkills(){
 return Object.fromEntries(skillNames.map(k=>{
  const n=progressSave?.upgrades?.[k];
  return [k,Number.isInteger(n)?cl(n,0,200):0];
 }));
}
function careerSkills(){
 if(careerNeedsBuild())return null;
 const trained=trainedSkills();
 return Object.fromEntries(skillNames.map(k=>[k,Math.min(200,profile.skills[k]+trained[k])]));
}
const trainingPrice=n=>100+Math.floor(n/5)*65;
function renderTraining(){
 const list=$('training-list'),trained=trainedSkills(),total=careerSkills(),bank=cash();
 $('training-balance').value=money(bank);
 list.hidden=!total;
 if(!total)return;
 list.replaceChildren(...skillNames.map(k=>{
  const row=document.createElement('section'),info=document.createElement('div'),label=document.createElement('strong'),level=document.createElement('p'),buy=document.createElement('button');
  row.className='shop-club-card';label.textContent=skillLabels[k];
  level.textContent=pct(total[k])+' · '+trained[k]+' trained steps';
  buy.className='mp-secondary';buy.type='button';
  const cost=trainingPrice(trained[k]);
  buy.textContent=total[k]>=200?'Maxed':'+0.5% · '+money(cost);
  buy.disabled=total[k]>=200||inMatch()||bank<cost;
  buy.onclick=()=>{
   const snapshot=trainedSkills(),funds=cash(),price=trainingPrice(snapshot[k]);
   if(inMatch()||!careerSkills()||careerSkills()[k]>=200||funds<price)return;
   snapshot[k]++;saveCareer(checkpoint,funds-price,progressSave?.equipment,snapshot);renderTraining();
  };
  info.append(label,level);row.append(info,buy);return row;
 }));
}
const ownedClubs=()=>new Set((Array.isArray(progressSave?.equipment?.owned)?progressSave.equipment.owned:[]).filter(id=>clubById(id)?.price>0));
function equippedClubs(){
 const owned=ownedClubs();
 return normalizeBag(progressSave?.equipment?.bag).map(id=>clubById(id)).map(c=>c.price&&!owned.has(c.id)?starterClubs[starterClubIndex(c.id)]:c);
}
let soloBag=equippedClubs();
const remoteBags=new WeakMap();
function playerBag(p){
 const ids=p?.bag;
 if(!Array.isArray(ids)||ids.length!==starterClubs.length)return starterClubs;
 // Multiplayer snapshots replace the validated bag array, rather than
 // mutating it. Don't unpack the same 14 clubs on every render tick.
 let bag=remoteBags.get(ids);
 if(!bag){bag=ids.map((id,i)=>clubById(id)??starterClubs[i]);remoteBags.set(ids,bag);}
 return bag;
}
const availableClubs=()=>inMatch()?playerBag(mpSelf):soloBag;
function plannerClubs(){
 const current=ui.club.value,list=availableClubs();
 const entries=starterBag.map(id=>list.findIndex(c=>c.slot===clubById(id).slot));
 ui.club.replaceChildren(...entries.filter(i=>i>=0).map(i=>new Option(list[i].label??list[i].name,i)));
 ui.club.value=list[Number(current)]?current||'0':'0';
}
const referenceSkills={power:13,control:13,curve:12,spin:12};
function drawClubComparison(node,candidate,equipped,s) {
 const result=clubComparison(candidate,equipped,s??referenceSkills);
 if(!result){node.replaceChildren();return;}
 const {same,previous,baseline,distanceLabel,distance,distanceDelta,distanceSign,ring,ringDelta,ringSign,traits}=result;
 const context=document.createElement('span'),metrics=document.createElement('span'),assumptions=document.createElement('span');
 context.className='club-compare-context';context.textContent=same?'Currently equipped':'Compared with '+previous;
 metrics.className='club-compare-metrics';
 for(const [label,value,delta,sign] of [
  [distanceLabel,distance,distanceDelta,distanceSign],
  ['Aim ring radius',ring,ringDelta,-ringSign],
 ]){
  const cell=document.createElement('span'),name=document.createElement('span'),measure=document.createElement('strong');
  name.textContent=label;measure.textContent=value;
  if(label==='Aim ring radius')cell.title='Estimated strike spread at full reach. The in-round ring also accounts for the lie, weather and terrain.';
  cell.append(name,measure);
  if(!same){
   const diff=document.createElement('span');diff.className='club-compare-delta';
   if(sign)diff.dataset.direction=sign>0?'gain':'tradeoff';
   diff.textContent=delta;cell.append(diff);
  }
  metrics.append(cell);
 }
 assumptions.className='club-compare-note';
 assumptions.textContent=baseline+' · estimated aim ring'+(s?'':' · starter skill reference');
 node.replaceChildren(context,metrics,assumptions);
 if(traits.length){
  const note=document.createElement('span');note.className='club-compare-note';
  note.textContent=traits.join(' · ');node.append(note);
 }
}
function updateClubArt(img,club){
 const art=clubThumbnail(club);
 if(img.getAttribute('src')!==art)img.src=art;
}
function makeClubArt(club){
 const img=document.createElement('img');
 img.className='club-catalog-art';img.alt='';img.loading='lazy';img.decoding='async';
 img.width=94;img.height=58;
 if(club)updateClubArt(img,club);
 return img;
}
function renderShop(){
 const brand=$('shop-brand'),slot=$('shop-slot'),list=$('shop-list');
 if(!brand.options.length){
  brand.replaceChildren(...clubBrands.map(b=>new Option(b.name,b.id)));
  slot.replaceChildren(new Option('All types',''),...starterBag.map(id=>new Option(clubById(id).name,clubById(id).slot)));
 }
 const owned=ownedClubs(),equipped=new Map(soloBag.map(c=>[c.slot,c])),bank=cash(),comparisonSkills=careerSkills();
 $('menu-balance').value=money(bank);
 const products=shopClubs.filter(c=>(!slot.value||c.slot===slot.value)&&c.brandId===brand.value);
 const selectedBrand=clubBrands.find(b=>b.id===brand.value);
 const intro=document.createElement('p');intro.textContent=selectedBrand?.description??'';
 list.replaceChildren(intro,...products.map(c=>{
  const card=document.createElement('section'),info=document.createElement('div'),name=document.createElement('strong'),stats=document.createElement('div'),button=document.createElement('button');
  card.className='shop-club-card shop-club-comparison';name.textContent=c.label;
  stats.className='club-compare';drawClubComparison(stats,c,equipped.get(c.slot),comparisonSkills);
  button.type='button';button.className='mp-secondary';
  const has=owned.has(c.id);
  const current=equipped.get(c.slot)?.id===c.id;
  button.textContent=current?'Equipped':has?'Equip':'Buy · '+money(c.price);
  button.disabled=current||!has&&bank<c.price;
  button.onclick=()=>equipClub(c.id);
  const layout=document.createElement('div');layout.className='club-shop-product';
  info.append(name,stats);layout.append(makeClubArt(c),info);card.append(layout,button);return card;
 }));
 const changed=soloBag.filter(c=>c.price);
 if(changed.length){
  const button=document.createElement('button');button.type='button';button.className='mp-secondary';button.textContent='Equip all starter clubs';
  button.onclick=()=>{saveCareer(checkpoint,cash(),{owned:[...ownedClubs()],bag:starterBag});soloBag=equippedClubs();plannerClubs();$('shop-status').textContent='Starter bag equipped.';renderShop();};
  list.append(button);
 }
}
function renderGolfBag(){
 const list=$('bag-list'),locked=mp.connected||Boolean(mpState),comparisonSkills=careerSkills();
 list.replaceChildren(...golfBagOptions(ownedClubs()).map(choices=>{
  const [base]=choices;
  const row=document.createElement('section'),name=document.createElement('label'),pick=document.createElement('select');
  const controls=document.createElement('div'),preview=document.createElement('div'),equip=document.createElement('button');
  row.className='bag-slot';
  name.htmlFor=pick.id='bag-club-'+base.slot;name.textContent=base.name;
  const heading=document.createElement('div'),image=makeClubArt();heading.className='club-bag-heading';heading.append(name,image);
  preview.id='bag-compare-'+base.slot;preview.className='club-compare';
  preview.setAttribute('aria-live','polite');pick.setAttribute('aria-describedby',preview.id);
  controls.className='bag-club-controls';
  equip.className='mp-secondary';equip.textContent='Equip';equip.type='button';
  equip.setAttribute('aria-label','Equip selected '+base.name.toLowerCase());
  pick.replaceChildren(...choices.map(c=>new Option(c.price?c.label:'Original '+c.name,c.id)));
  const current=()=>soloBag.find(c=>c.slot===base.slot)??base;
  pick.value=current().id;pick.disabled=locked||choices.length<2;
  const show=()=>{
   const old=current(),candidate=clubById(pick.value)??old;
   updateClubArt(image,candidate);
   equip.hidden=candidate.id===old.id;
   equip.disabled=locked;
   drawClubComparison(preview,candidate,old,comparisonSkills);
  };
  pick.onchange=show;
  equip.onclick=()=>{
   const owned=ownedClubs(),c=clubById(pick.value);
   if(mp.connected||mpState||!c||c.slot!==base.slot||c.price&&!owned.has(c.id)){pick.value=current().id;show();return;}
   if(c.id===current().id)return;
   saveCareer(checkpoint,cash(),{owned:[...owned],bag:soloBag.map(x=>x.slot===c.slot?c.id:x.id)});
   soloBag=equippedClubs();plannerClubs();
   if(phase==='plan'){snapshot=null;dispersion=null;}
   $('bag-status').textContent=(c.price?c.label:'Original '+c.name)+' equipped.';
   show();pick.focus();
  };
  controls.append(pick,equip);row.append(heading,controls,preview);show();return row;
 }));
 $('bag-status').textContent=locked?'Leave the current lobby to change your bag.':'Select a club to compare, then choose Equip to save the change.';
}
function equipClub(id){
 const c=clubById(id),owned=ownedClubs(),bank=cash();
 if(!c||!c.price||inMatch()||soloBag.some(x=>x.id===id)||!owned.has(id)&&bank<c.price)return;
 const cost=owned.has(id)?0:c.price;owned.add(id);
 const bag=soloBag.map(x=>x.slot===c.slot?id:x.id);
 saveCareer(checkpoint,bank-cost,{owned:[...owned],bag});
 soloBag=equippedClubs();plannerClubs();
 $('shop-status').textContent=cost?'Bought and equipped '+c.label+'.':'Equipped '+c.label+'.';
 renderShop();
}
const zoomLevels=[.5,.75,1,1.5,2.25,3.4,5.1,7.6,11.4,17.1,25.6,38.4],fitZoom=2;
let zoomIndex=fitZoom,zoomCentre=null,lastWheel=0,mapPan=null,panPaint=0;
let muted=Boolean(read('mute',false)),volume=normalizeVolume(read('volume',1));
const volumeInput=$('sound-volume');
const audio=createGolfAudio();
const commentatorCaption=$('commentator-caption');
const commentator=makeCommentary($('commentator-toggle'),commentatorCaption,{
 preferenceKey:'agm.commentary',
 labels:{off:'Commentator off',on:'Commentator on',loading:'Commentator loading…',title:'English golf commentary'}
});
const commentaryPaused=()=>muted||document.hidden||Boolean(document.querySelector('dialog[open]'));
function quietCommentary(){
 activeSwing?.commentator?.interrupt();
 commentator.stop();
}
audio.mute(muted);applyVolume();
function wakeAudio(){audio.weather(weather);void audio.unlock();if(!muted)commentator.unlock();}
bindAudioResume(document,{
 shouldResume:()=>!muted&&!startingCareer&&!audio.running,
 resume:wakeAudio,
});
function applyVolume(){
 audio.setVolume(volume);commentator.setVolume(volume);
 const percent=Math.round(volume*100);
 volumeInput.value=String(percent);
 volumeInput.setAttribute('aria-valuetext',percent+'%');
 $('sound-volume-value').value=percent+'%';
}
function updateSound(){
 ui.sound.textContent=muted?'Sound off':'Sound on';
 ui.sound.setAttribute('aria-label',muted?'Unmute sound':'Mute sound');
 ui.sound.setAttribute('aria-pressed',String(muted));
}
const plan=planner(ui.map);
opening.stage(15,'Setting up the 3D renderer…');
try{
 await yieldForPaint();
 render=view3d(ui.scene,{celPreview:true,stableGraphics});
 opening.stage(45,'Preparing course textures…');
 await render.assetsReady;
 opening.stage(80,'Warming up the first view…');
 await yieldForPaint();
 render.warmCourse({parts:profile?.parts??defaultParts});
 opening.stage(100,'Course ready.');
}catch(e){render=null;ui.fatal.hidden=false;ui.fatal.textContent=e.message;}
finally{opening.finish();}

function options(){
 plannerClubs();
 ui.parts.textContent='';
 const faceLine=document.createElement('div'),faceLabel=document.createElement('label'),faceSelect=document.createElement('select');
 faceLine.className='part-line face-line';
 faceLabel.htmlFor=faceSelect.id='face-expression';faceLabel.textContent='Face expression';
 for(const name of new Set(faceOptions.map(f=>f.group))){
  const section=document.createElement('optgroup');section.label=name;
  for(const f of faceOptions.filter(f=>f.group===name))section.append(new Option(f.label,f.id));
  faceSelect.append(section);
 }
 faceSelect.addEventListener('change',()=>{parts[0]=robotHeadWithFace(parts[0],faceSelect.value);paintBuild();});
 faceLine.append(faceLabel,faceSelect);ui.parts.append(faceLine);
 for(let i=0;i<4;i++){
   const line=document.createElement('div');line.className='part-line';
   const label=document.createElement('label');label.htmlFor='color-'+i;label.textContent=partLabels[i];
   const color=document.createElement('input');color.type='color';color.id=label.htmlFor;
   color.setAttribute('aria-label',partLabels[i]+' colour');
   color.addEventListener('input',()=>{parts[i].color=color.value;paintBuild();});
   line.append(label,color);ui.parts.append(line);
 }
 ui.skills.textContent='';
 for(const k of skillNames){
   const row=document.createElement('div');row.className='skill-line';
   const name=document.createElement('span');name.textContent=skillLabels[k];
   const minus=document.createElement('button');minus.id='minus-'+k;minus.type='button';minus.textContent='−';minus.setAttribute('aria-label','Decrease '+skillLabels[k].toLowerCase());
   const out=document.createElement('output');out.id='skill-'+k;
   const plus=document.createElement('button');plus.id='plus-'+k;plus.type='button';plus.textContent='+';plus.setAttribute('aria-label','Increase '+skillLabels[k].toLowerCase());
   minus.onclick=()=>{if(skills[k]>0){skills[k]--;paintBuild();}};plus.onclick=()=>{if(used()<50){skills[k]++;paintBuild();}};
   row.append(name,minus,out,plus);ui.skills.append(row);
 }
}
const used=()=>skillNames.reduce((n,k)=>n+skills[k],0);
const pct=x=>(x*.5).toLocaleString('en-GB')+'%';
let paintStudio,faceCloseUp=false;
const zoomPortrait=$('portrait-zoom');
function setFaceCloseUp(value){
 faceCloseUp=value;
 zoomPortrait.setAttribute('aria-pressed',String(value));
 zoomPortrait.textContent=value?'Full body':'Face close-up';
 paintStudio?.(parts,faceCloseUp);
}
zoomPortrait.onclick=()=>setFaceCloseUp(!faceCloseUp);
function paintBuild(){
 $('face-expression').value=robotFaceChoice(parts[0]);
 for(let i=0;i<4;i++)$('color-'+i).value=parts[i].color;
 const remaining=50-used();
 for(const k of skillNames){
  $('skill-'+k).value=pct(skills[k]);$('minus-'+k).disabled=skills[k]===0;$('plus-'+k).disabled=remaining===0;
 }
 ui['steps-left'].textContent=remaining+' / 50 points left';ui.start.disabled=remaining!==0||!render;
 if(paintStudio===undefined){
  try{paintStudio=robotStudio(ui.portrait,{anime:true,linksTrim:()=>hasLinksRobotTrim(currentHole?.courseId)});}
  catch{paintStudio=null;ui.portrait.hidden=true;zoomPortrait.hidden=true;}
 }
 paintStudio?.(parts,faceCloseUp);

}
function showBuild(origin='round',startsRound=false){
 workshopOrigin=origin;workshopStartsRound=startsRound;
 parts=normalizeRobotParts(profile?.parts??defaultParts);
 skills=profile&&(origin==='multiplayer'||!careerNeedsBuild())?{...profile.skills}:{power:0,control:0,curve:0,spin:0};
 ui['close-build'].hidden=false;
 ui.start.firstChild.textContent=startsRound?'Start round ':'Save robot ';
 setFaceCloseUp(false);paintBuild();ui.build.showModal();syncPlanner();
}
const club=()=>availableClubs()[Number(ui.club.value)]||availableClubs()[0];
const curve=()=>club().loft?Number(ui.curve.value):0;
const spin=()=>club().loft?Number(ui.spin.value):0;
const pace=()=>club().loft?1:Number(ui.pace.value)/100;
const minStroke=()=>club().loft?.38:.018;
const greenMap=()=>surface(...from)==='green'||!club().loft&&distance(from,pin)<35;
const closeGreenView=()=>greenMap()&&!club().loft;
const zoomLimit=()=>zoomLevels.length-(club().kind==='wedge'?1:2);
let viewportGreen=null;
const newLieRules=()=>!inMatch()||!mp.legacy;
// Solo and multiplayer both plan with the local golfer's equipment and skills.
const plannedShotInputs=()=>({from:[...from],target:[...target],club:club(),curve:curve(),spin:spin(),pace:pace(),
 skills:mySkills(),weather,liePenalty:newLieRules()});
function changeZoom(index,anchor=null,reset=false){
 index=cl(index,0,zoomLimit());
 if(phase!=='plan'||index===zoomIndex&&!reset)return;
 if(reset){zoomCentre=null;viewportGreen=closeGreenView();}
 else{
  const c=plan.inverse([ui.map.width/2,ui.map.height/2]);
  const m=cupMarkerPosition(...plan.tx(pin),ui.map.width,ui.map.height);
  // Buttons keep an on-map pin fixed. The wheel stays anchored under the
  // cursor. Neither operation overwrites a manually panned fit-level view.
  const focus=anchor??(m.off?c:pin);
  zoomCentre=zoomMapCentre(c,focus,zoomLevels[zoomIndex],zoomLevels[index]);
 }
 zoomIndex=index;rangeUpdate();
 motionMap=true;clearTimeout(mapMotionTimer);
 updateMap();mapMotionTimer=setTimeout(()=>{motionMap=false;updateMap();},110);
}
let forecastTimer,forecastAbort,lastForecastAt=-Infinity,previewRequest,previewBusy=false;
let motionMap=false,mapMotionTimer,dispersion=null,mpLockedForecast=null,lastMapForecast=null;
let shotOddsWorker,shotOddsId=0;
async function estimateWorkerShot(spec,hole,signal,kind='forecast',course=currentCourse.id){
 shotOddsWorker??=new Worker(new URL('./survey-forecast-worker.mjs',import.meta.url),{type:'module'});
 const id=++shotOddsId,worker=shotOddsWorker;
 return new Promise((resolve,reject)=>{
  const clean=()=>{
   worker.removeEventListener('message',receive);
   worker.removeEventListener('error',broken);
   signal.removeEventListener('abort',cancel);
  };
  const cancel=()=>{
   clean();try{worker.postMessage({id,cancel:true,kind});}catch{}
   reject(new DOMException('Forecast canceled.','AbortError'));
  };
  const broken=()=>{clean();worker.terminate();if(shotOddsWorker===worker)shotOddsWorker=null;reject(new Error('Forecast worker unavailable.'));};
  const receive=({data})=>{
   if(data.id!==id)return;
   clean();data.error?reject(new Error(data.error)):resolve(data.result);
  };
  if(signal.aborted){cancel();return;}
  worker.addEventListener('message',receive);
  worker.addEventListener('error',broken);
  signal.addEventListener('abort',cancel,{once:true});
  try{worker.postMessage({id,course,hole,spec,kind});}
  catch(error){clean();reject(error);}
 });
}
function queueForecast(edit=true,delay=140){
 if(drag)return;
 const out=$('shot-forecast'),can=!committingSolo&&phase==='plan'&&!ui['shot-planner'].hidden&&Boolean(mySkills())&&distance(from,target)>=minStroke();
 const showOdds=can&&!club().loft;
 out.hidden=!showOdds;
 if(!showOdds){out.value='';out.removeAttribute('title');}
 if(!edit&&can&&(out.getAttribute('aria-busy')==='true'||performance.now()-lastForecastAt<2800))return;
 clearTimeout(forecastTimer);forecastAbort?.abort();
 if(!can){out.setAttribute('aria-busy','false');out.value='';return;}
 const spec=plannedShotInputs();
 const hole=currentHole.number;
 const ctl=new AbortController();forecastAbort=ctl;
 if(showOdds&&!out.value)out.value='Estimating…';
 out.setAttribute('aria-busy','true');
 forecastTimer=setTimeout(async()=>{
  try{
   // Keep CPU-heavy forecast sampling off the UI/render thread on every course.
   const r=await estimateWorkerShot(spec,hole,ctl.signal).catch(error=>{
    if(ctl.signal.aborted)throw error;
    return forecastShot(spec,{hole,signal:ctl.signal,includeRollout:false});
   });
   if(ctl.signal.aborted)return;
   lastForecastAt=performance.now();
   if(showOdds&&Number.isFinite(r.cupChance)){
    const pct=r.ring?.exact?r.cupChance+'%':r.cupChance===0?'≤1%':r.cupChance===100?'≥99%':r.cupChance+'%';
    out.value='Cup chance · '+pct;
    out.title=out.value+'. Estimate from simulated putts with the current golfer, aim and conditions. It is not a guarantee.';
   }
   out.setAttribute('aria-busy','false');
   dispersion=r.ring?.exact?r:null;
   rangeUpdate();updateMap();
  }catch(error){if(!ctl.signal.aborted){if(showOdds)out.value='Cup chance unavailable';out.setAttribute('aria-busy','false');updateMap();}}
 },delay);
}
const max=()=>maxCarry(from,club(),mySkills()??{power:0},weather,curve(),newLieRules());
const mapWind=$('map-wind'),mapWindArrow=$('map-wind-arrow'),mapWindSpeed=$('map-wind-speed');
function showMapWind({speed,angle,direction}){
 const steady=speed>=.15,speedText=speed.toFixed(1)+' m/s';
 mapWindArrow.style.transform='rotate('+angle+'deg)';
 mapWind.dataset.calm=String(!steady);
 mapWindSpeed.textContent=steady?speedText:'Calm';
 const label=steady?'Wind blowing toward the '+direction+' of the map at '+speedText:'Calm wind';
 mapWind.setAttribute('aria-label',label);
 mapWind.title=label;
}
const courseClubArt=$('course-club-art');
let shownCourseClubId;
function aimControls(){
 const disabled=phase!=='plan'||committingSolo||!render||distance(from,target)<minStroke()||inMatch()&&(!mpOnline||mpBusy||mpSelf?.submitted);
 if(ui.swing.disabled!==disabled)ui.swing.disabled=disabled;
 const c=curve(),label=c===0?'Straight':(c<0?'Draw ':'Fade ')+Math.abs(c);
 if(ui['curve-value'].value!==label)ui['curve-value'].value=label;
}
function rangeUpdate(){
 const isPlan=phase==='plan',canSpin=Boolean(club().loft);
 const selectedClub=club();
 if(courseClubArt&&shownCourseClubId!==selectedClub.id){
  shownCourseClubId=selectedClub.id;updateClubArt(courseClubArt,selectedClub);courseClubArt.hidden=false;
 }
 ui.club.disabled=!isPlan;
 for(const id of ['open-build','replay-fly'])ui[id].disabled=!isPlan;
 ui['replay-fly'].hidden=!isPlan||inMatch();
 ui['open-menu'].disabled=!isPlan&&!(inMatch()&&['waiting','fly'].includes(phase));
 ui['weather-bar'].hidden=phase==='setup'||phase==='finished';
 ui['open-build'].hidden=!isPlan||inMatch();
 ui.curve.disabled=!isPlan||!canSpin;ui.spin.disabled=!isPlan||!canSpin;
 ui.curve.closest('label').hidden=!canSpin;ui.spin.closest('label').hidden=!canSpin;
 ui['putt-tools'].hidden=canSpin;ui.pace.disabled=!isPlan||canSpin;
 ui['pace-value'].value=Math.round(pace()*100)+'%';
 const showZoom=isPlan;
 ui['green-tools'].hidden=!showZoom;
 ui['zoom-out'].disabled=zoomIndex===0;ui['zoom-fit'].disabled=zoomIndex===fitZoom&&!zoomCentre;
 ui['zoom-in'].disabled=zoomIndex>=zoomLimit();
 ui['zoom-value'].value=zoomLevels[zoomIndex]+'×';
 ui['green-read'].textContent=greenMap()?'Darker turf is higher. Closer contours mean a steeper slope.':'Select a line on the map and adjust the pace.';
 const instructions='Click or tap to aim; arrow keys fine-tune. Scroll or press plus and minus to zoom; zero resets. Right-drag to pan.';
 ui.map.setAttribute('aria-label',(greenMap()?'Green contour map. Darker is higher, lighter is lower. CUP marks the hole or points to it off the map. ':'Course map. ')+instructions);
 aimControls();
 const s=spin();
 ui['spin-value'].value=s===0?'Neutral':(s<0?'Topspin ':'Backspin ')+Math.abs(s);
 const wind=windRead(weather),{speed,arrow}=wind;
 showMapWind(wind);
 const state=weather.rain>.7?'Rain':weather.rain>.12?'Light rain':weather.wet>.35?'Wet turf':'Dry';
 ui['weather-text'].textContent=arrow+' '+speed.toFixed(1)+' m/s · '+state;
 const selectedLie=surface(...from),fit=newLieRules()?clubLieProfile(club(),selectedLie):null;
 const lieNote=$('club-lie-note');
 lieNote.hidden=!(fit&&fit.carry<.83&&club().loft>0);
 lieNote.textContent=lieNote.hidden?'':club().slot==='driver'
   ?'Driver from the turf: much less carry and control. Try a fairway wood or iron.'
   :'This club is a poor fit for this lie. Try more loft.';
 lieNote.title=lieNote.textContent;
 ui.lie.textContent=lieNames[surface(...from)]+' · to the pin '+distance(from,pin).toLocaleString('en-GB',{maximumFractionDigits:1})+' m';
 ui.strokes.textContent=strokes;
}
function updateMap(){
 if(ui['shot-planner'].hidden)return;
 const green=greenMap(),putting=!club().loft;
 const otherBalls=multiplayerBallMarkers(mpState,mpSelf);
 const key=$('map-player-balls'),players=otherBalls.map(({number,name})=>number+': '+name).join(', ');
 const playerDescription=players?'Other players’ balls: '+players:'';
 if(key.textContent!==playerDescription)key.textContent=playerDescription;
 const aimDistance=distance(from,target),hasAim=aimDistance>=minStroke(),clubId=club().id;
 // Show delicate wedge edits immediately without enabling an invalid
 // stroke or launching a forecast below the legal minimum distance.
 const showAim=hasAim||club().kind==='wedge'&&aimDistance>1e-8;
 const currentPreview=snapshot?.preview;
 if(!hasAim||(lastMapForecast&&(lastMapForecast.from!==from||lastMapForecast.hole!==currentHole||lastMapForecast.clubId!==clubId)))lastMapForecast=null;
 // Keep the last coherent map overlay on the same lie and club while the
 // worker refreshes it. Never reuse that estimate when committing a shot.
 const forecastBusy=$('shot-forecast').getAttribute('aria-busy')==='true';
 const previous=Boolean(lastMapForecast&&(
  (!currentPreview&&(previewRequest||forecastBusy))||
  (lastMapForecast.odds?.finishRing&&!dispersion&&forecastBusy)));
 const draft=drag&&dragPreview;
 const preview=draft??(previous?lastMapForecast.preview:currentPreview);
 const odds=draft?lastMapForecast?.odds:previous?lastMapForecast.odds:currentPreview?dispersion:null;
 if(hasAim&&!previous&&currentPreview)lastMapForecast={from,hole:currentHole,clubId,preview:currentPreview,odds};
 const description=$('map-shot-description');
 const finishRing=hasAim?odds?.finishRing:null,landingRing=hasAim&&!putting?odds?.ring:null;
 const metres=radius=>radius>0&&radius<.01?'<0.01':radius.toLocaleString('en-GB',{maximumFractionDigits:radius<1?2:1});
 const descriptionText=!hasAim||!preview?'':[
  'Gold curve and cross: current aim. Light-blue line: the simulated ball path.',
  draft?'The dimmed circle is the last complete estimate. It updates when you release.':previous?'The dimmed estimate shows the previous aim while the new one is calculated.':'',
  !previous&&!draft&&(putting?finishRing:landingRing)?
   (!putting&&landingRing.coreRadius?'Blue landing circle: most first landings within '+metres(landingRing.coreRadius)+' m. The faint outer boundary includes simulated misses up to '+metres(landingRing.radius)+' m.':
    (putting?'Blue finish circle: up to ':'Blue landing circle: up to ')+metres((putting?finishRing:landingRing).radius)+' m from the predicted '+(putting?'stop':'landing')+' with your current golfer, club and conditions.'):'',
 ].filter(Boolean).join(' ');
 if(description.textContent!==descriptionText)description.textContent=descriptionText;
 const described=[players?key.id:null,descriptionText?description.id:null].filter(Boolean).join(' ');
 if(described){if(ui.map.getAttribute('aria-describedby')!==described)ui.map.setAttribute('aria-describedby',described);}
 else if(ui.map.hasAttribute('aria-describedby'))ui.map.removeAttribute('aria-describedby');
 const badges=plan.draw({from,target,max:max(),curve:curve(),shot:preview,landingRing,finishRing,possibleStops:finishRing?odds.stops:undefined,previous:previous&&!draft,staleRing:previous||Boolean(draft),hasAim:showAim,enabled:true,green,putting,greenProjection:viewportGreen??green,
   zoomLevel:zoomLevels[zoomIndex],centre:zoomCentre,panning:Boolean(mapPan),moving:motionMap,otherBalls});
 const w=ui.map.width,h=ui.map.height;
 const [cx,cy]=plan.tx(pin),cup=green?cupMarkerPosition(cx,cy,w,h):{x:cx,y:cy};
 const marked=[plan.tx(from),[cup.x,cup.y],...badges.map(m=>m.badge)];
 const corners=[['tr',w*.85,h*.10],['tl',w*.15,h*.10],['br',w*.85,h*.88]];
 const clearance=([,x,y])=>Math.min(...marked.map(([px,py])=>Math.hypot((px-x)/w,(py-y)/h)));
 corners.sort((a,b)=>clearance(b)-clearance(a));
 if(mapWind.dataset.corner!==corners[0][0])mapWind.dataset.corner=corners[0][0];
}
async function paintShotPreview(){
 if(previewBusy||!previewRequest)return;
 previewBusy=true;
 const job=previewRequest;
 const ctl=new AbortController();
 job.abort=ctl;
 try{
  const result=await estimateWorkerShot(job.spec,job.hole,ctl.signal,'preview',job.course).catch(error=>{
   if(ctl.signal.aborted||previewRequest!==job)throw error;
   return new Promise((resolve,reject)=>setTimeout(()=>{
    if(ctl.signal.aborted||previewRequest!==job){reject(error);return;}
    try{resolve(simulate(job.spec));}catch(e){reject(e);}
   },0));
  });
  if(previewRequest===job&&!ctl.signal.aborted&&phase==='plan'&&currentHole.number===job.hole&&currentCourse.id===job.course){
   if(job.draft){
    if(drag){dragPreview=result;updateMap();}
   }else{snapshot={preview:result};rangeUpdate();updateMap();}
  }
 }catch{/* Dirty or unsupported previews do not block input. */}
 finally{
  if(previewRequest===job){previewRequest=null;if(!job.draft&&!snapshot?.preview)updateMap();}
  previewBusy=false;
  if(previewRequest)void paintShotPreview();
 }
}
function queuePreview(draft=false){
 if(draft?(!drag||previewBusy||performance.now()-lastDragPreviewAt<48):Boolean(drag))return;
 const skills=mySkills();
 previewRequest=!committingSolo&&skills&&phase==='plan'&&!ui['shot-planner'].hidden&&distance(from,target)>=minStroke()?{
  course:currentCourse.id,hole:currentHole.number,draft,
  spec:plannedShotInputs(),
 }:null;
 if(previewRequest){
  if(draft)lastDragPreviewAt=performance.now();
  void paintShotPreview();
 }
}
function adjust(raw=target,edit=true){
 target=limitTarget(from,raw,max());
 snapshot=null;dispersion=null;
 if(drag){aimControls();updateMap();queuePreview(true);return;}
 rangeUpdate();queueForecast(edit);queuePreview();updateMap();
}
function chooseAtBall(){
 plannerClubs();
 zoomIndex=fitZoom;zoomCentre=null;ui.pace.value=100;
 const dist=distance(from,pin), lie=surface(...from);
 let i=lie==='green'?4:dist<60?3:dist<105?2:dist<175?1:0;
 ui.curve.value=0;ui.spin.value=0;
 if(lie==='sand')i=3;
 i=availableClubs().findIndex(c=>c.slot===['driver','iron-5','wedge-pw','wedge-sw','putter'][i]);
 ui.club.value=i;viewportGreen=closeGreenView();
 // A starter club saves clicks, but the game never supplies a landing target.
 adjust(from);
}
function syncPlanner(paint=true){
 const show=phase==='plan'&&!ui.build.open&&!ui.result.open&&!ui['main-menu'].open&&!$('hole-goal-dialog').open;
 ui['shot-planner'].hidden=!show;
 if(!show){drag=null;dragPreview=null;lastMapForecast=null;previewRequest?.abort?.abort();previewRequest=null;}
 else if(!paint)return;
 else if(!snapshot?.preview&&!previewRequest)queuePreview();
 queueForecast();
}
function enter(p,t=performance.now(),paint=true){
 updateReplayButtons();
 const fromPhase=phase;
 if(p==='plan'&&fromPhase!=='plan')$('planner-scroll').scrollTop=0;
 phase=p;phaseTime=t;
 document.body.dataset.state=p;
 if(p==='fly'||p==='setup'){
  if(p==='setup'||!$('shot-distance').firstElementChild?.classList.contains('hole-score-badge'))clearShotToast();
  quietCommentary();
 }
 if(fromPhase==='fly'&&p!=='fly')flyoverShade.style.opacity='0';
 if(fromPhase==='fly'||p==='fly'||p==='setup'||p==='finished')viewMemory=null;
 syncPlanner(paint);
 ui['skip-fly'].hidden=p!=='fly';
 ui['view-label'].textContent={setup:'01 / COURSE VIEW',fly:'01 / FLYOVER',plan:'02 / AT THE BALL',swing:'03 / ROBOT SWING',flight:'04 / BALL CAM',waiting:'MULTIPLAYER',finished:'05 / SCORE'}[p];
 if(paint){rangeUpdate();updateMap();}
}
function startFly(){
 flyoverElapsed=0;flyoverClock={};
 ui['scene-title'].textContent=currentHole.name;
 ui['scene-detail'].textContent=courseLabel()+' · Hole '+currentHole.number+' ('+(currentHole.number-(inMatch()?mpState.firstHole??1:soloFirstHole)+1)+' of '+roundLength+')'+' · Par '+currentHole.par;
 enter('fly');
}
function setHoleWeather(next,transition){
 weather=next;
 appearanceWeather.set(next,performance.now(),transition);
 audio.weather(next);
}
function startHole(number,saved=null){
 offscreenSandTrails=[];
 if(number!==currentHole.number||currentCourse.id!==soloCourseId){selectHole(number,soloCourseId);render?.setCourse();}
 setHoleWeather(weatherForVenue(currentHole,season,saved?.elapsed??elapsedWeatherTime(),saved?.weather),!saved);
 from=[...(saved?.count>0?saved.ball:tee)];strokes=saved?.count??0;landingRewards=saved?.landingRewards??0;shot=null;activeSwing=null;snapshot=null;
 target=from.slice();
 zoomIndex=fitZoom;zoomCentre=null;ui.club.value=0;ui.curve.value=0;ui.spin.value=0;ui.pace.value=100;
 saveStroke();
 drawHoleCard();drawRoundScore();startFly();
}
async function prepareSoloHole(number,saved=null){
 if(preparingSoloHole||mp.connected||mpState)return false;
 preparingSoloHole=true;
 const progress=showCourseLoading(soloCourse.name,'Preparing hole '+number+'…');
 try{
  await yieldForPaint();
  if(mp.connected||mpState)return false;
  if(number!==currentHole.number||currentCourse.id!==soloCourseId){
   selectHole(number,soloCourseId);
   render?.setCourse();
  }
  progress.stage(65,'Preparing terrain and shadows…');
  await yieldForPaint();
  render?.warmCourse({robot:saved?.count>0?saved.ball:tee,parts:profile?.parts??defaultParts});
  progress.stage(100,'Hole ready.');
  return !mp.connected&&!mpState;
 }catch(error){ui.fatal.hidden=false;ui.fatal.textContent=error.message;return false;}
 finally{preparingSoloHole=false;progress.finish();}
}
async function startRound(){
 audio.unlock();
 if(!await prepareSoloHole(soloFirstHole))return;
 results=[];roundStarted=true;season=crypto.getRandomValues(new Uint32Array(1))[0];
 weatherStart=performance.now();
 startHole(soloFirstHole);
}
const careerBusy=()=>mp.connected||mpState||mpBusy||mpJoining||mpResuming||startingCareer||preparingSoloHole;
async function startSoloRound(){
 if(careerBusy())return;
 if(!introPlayed){
  startingCareer=true;
  // Initialize the sound engine within the click, but leave the film as
  // the only soundtrack until the player skips it or it finishes.
  audio.mute(true);void audio.unlock();
  try{await playCareerIntro({muted,volume});}
  catch{/* An unavailable video should never block a round. */}
  finally{startingCareer=false;audio.mute(muted);}
  if(careerBusy())return;
  introPlayed=true;save('careerIntroPlayed',true);
 }
 await startRound();
}
function resetAllowed(){
 return ui['main-menu'].open&&!careerBusy()&&!selectingCourse&&['setup','plan'].includes(phase);
}
function resetCareer(){
 // Each browser keeps its own solo career. Snapshot the previous keys before
 // replacing the single authoritative career object, not unrelated settings
 // or this tab's separate multiplayer seat. Keep the last useful backup if
 // a still-empty reset is confirmed again.
 const status=$('career-status');
 const fresh={bank:0,round:null,rounds:{},rebuild:true,introPlayed:false,prizeEpoch:crypto.randomUUID()};
 if(progressSave&&Object.hasOwn(progressSave,'golfer'))fresh.golfer=profile;
 try{
  if(!progressSave?.rebuild||cash()||ownedClubs().size){
   const keys=['player','career','bank','careerIntroPlayed'];
   const previous=Object.fromEntries(keys.map(key=>[key,localStorage.getItem(savePrefix+key)]));
   if(previous.player||previous.career||previous.bank)
    localStorage.setItem(savePrefix+'careerBackup',JSON.stringify({createdAt:new Date().toISOString(),previous}));
  }
  localStorage.setItem(savePrefix+'career',JSON.stringify(fresh));
 }catch{
  status.textContent='The new career could not be saved. Your current progress was not changed.';
  return;
 }
 progressSave=fresh;introPlayed=false;checkpoint=null;soloBag=equippedClubs();plannerClubs();
 roundStarted=false;results=[];
 applySoloSelection();
 selectHole(1,soloCourseId);render?.setCourse();
 from=[...tee];target=[...tee];strokes=0;activeSwing=null;shot=null;snapshot=null;
 $('shop-status').textContent='';
 enter('setup');drawHoleCard();drawRoundScore();
 ui['main-menu'].close();showBuild('menu',true);
}
function courseLengthOptions(id,total){
 const select=$(id),key=String(total);
 if(select.dataset.total===key)return;
 const previous=Number(select.value),available=ROUND_OPTIONS.filter(n=>n<=total);
 select.replaceChildren(...available.map(n=>new Option(n+' holes',String(n))));
 select.value=String(total<18?total:available.includes(previous)?previous:total);
 select.dataset.total=key;
}
// The same section boundaries as multiplayer, without sharing lobby state.
function soloRoundChoices(total){
 return ROUND_OPTIONS.flatMap(length=>multiplayerSections(length,total).map(section=>({
  ...section,length,key:String(length)+(section.id==='middle'||section.id==='back'?':'+section.id:''),
  label:section.id==='full'?'All '+length+' holes':
   ({front:'First',middle:'Middle',back:'Last'}[section.id])+' '+length+' · '+section.first+'–'+section.last,
 })));
}
function drawSoloRounds(){
 const picker=$('round-length'),total=soloCourse.holes.length,choices=soloRoundChoices(total);
 if(picker.dataset.total!==String(total)||!picker.dataset.solo){
  const prior=picker.value;
  picker.replaceChildren(...choices.map(choice=>new Option(choice.label,choice.key)));
  picker.value=choices.some(choice=>choice.key===prior)?prior:String(total);
  picker.dataset.total=String(total);picker.dataset.solo='1';
 }
 const saved=checkpoint??(roundStarted?{length:roundLength,firstHole:soloFirstHole}:null);
 if(saved){
  const choice=choices.find(c=>c.length===saved.length&&c.first===(saved.firstHole??1));
  if(choice)picker.value=choice.key;
 }
 picker.disabled=Boolean(saved);
}
function applySoloSelection(){
 const total=soloCourse.holes.length;
 const choice=soloRoundChoices(total).find(choice=>choice.key===$('round-length').value);
 roundLength=choice?.length??total;soloFirstHole=choice?.first??1;
}
const menuSections=['home','panel-courses','panel-multiplayer','panel-shop','panel-bag','panel-skills'];
let menuReturn='single',coursePickerOrigin='home',multiplayerCourseChoice=null;
function menuPanel(panel){
 for(const section of menuSections)ui['menu-'+section].hidden=section!==panel;
 if(panel==='panel-shop')renderShop();
 if(panel==='panel-bag')renderGolfBag();
 if(panel==='panel-skills')renderTraining();
 if(panel==='panel-multiplayer')drawMultiplayer();
 if(ui['main-menu'].open){
  const focus=panel==='home'?ui['menu-'+menuReturn]:ui['menu-'+panel].querySelector('#mp-back,[data-menu-back]');
  focus?.focus();
 }
}
function showMenu(panel=mp.connected||mpState?'panel-multiplayer':'home'){
 quietCommentary();
 menuReturn=panel==='panel-multiplayer'?'multiplayer':'single';menuPanel(panel);
 ui['menu-close'].hidden=!roundStarted&&!mpState;
 $('menu-player-name').disabled=mp.connected;
 drawMultiplayer();
 $('menu-hero-course').textContent=soloCourse.location.toUpperCase();
 $('menu-footer-course').textContent=soloCourse.name.toUpperCase();
 $('round-course-name').textContent=soloCourse.name;
 ui['menu-single'].querySelector('small')?.replaceChildren(roundStarted||checkpoint?'Resume hole '+(roundStarted?currentHole.number:checkpoint.number):'Play '+soloCourse.name);
 $('menu-courses').disabled=mp.connected||['swing','flight'].includes(phase);
 drawSoloRounds();
 $('new-round').hidden=!checkpoint;
 $('career-status').textContent='';
 if(!ui['main-menu'].open)ui['main-menu'].showModal();
 syncPlanner();
}
function namedPlayer(){
 return {name:playerName.getName(),parts:normalizeRobotParts(profile.parts),skills:profile.skills,training:trainedSkills(),bag:soloBag.map(c=>c.id)};
}
function withRobot(action){
 if(!playerName.requireName()||mpBusy||mpJoining||mp.connected)return;
 if(profile){void doMultiplayer(action,true);return;}
 mpSetup=()=>action();
 ui['main-menu'].close();showBuild('multiplayer');
}
async function doMultiplayer(action,joining=false){
 if(mpBusy)return;
 mpBusy=true;mpJoining=joining;mpError='';drawMultiplayer();rangeUpdate();
 try{await action();}
 catch(e){mpError=e.message||'Multiplayer is temporarily unavailable.';}
 finally{mpJoining=false;mpBusy=false;drawMultiplayer();rangeUpdate();}
}
function confirmLeaveRound(){
 const dialog=$('confirm-leave-multiplayer');
 if(dialog.open)return Promise.resolve(false);
 return new Promise(resolve=>{
  dialog.returnValue='cancel';
  dialog.addEventListener('close',()=>resolve(dialog.returnValue==='leave'),{once:true});
  dialog.showModal();
 });
}
async function leaveMultiplayer(){
 if(inMatch()&&mpState.phase!=='finished'&&!await confirmLeaveRound())return;
 mpError='';mpNetwork='';mpOnline=false;
 try{await mp.leave();}catch{}
}
const multiplayerCourseId=()=>mpState?.courseId??OLD_COURSE_ID;
const multiplayerHoles=()=>{
 const courseHoles=getCourse(multiplayerCourseId())?.holes??holes;
 const start=(mpState?.firstHole??1)-1;
 return courseHoles.slice(start,start+(mpState?.length??courseHoles.length));
};
let mpCourseRevision=0;
function receiveMultiplayer(state,id){
 const revision=++mpCourseRevision,courseId=state?.courseId??OLD_COURSE_ID;
 if(!state||getCourse(courseId)){syncMultiplayer(state,id);return;}
 loadCourse(courseId,{allowDraft:draftMulti}).then(()=>{
  if(revision===mpCourseRevision)syncMultiplayer(state,id);
 }).catch(()=>{
  if(revision!==mpCourseRevision)return;
  mpError='This round’s course data could not be loaded.';
  drawMultiplayer();
 });
}
function totalMP(p){
 const rounds=Array.isArray(p?.score)?p.score:[];
 return {strokes:rounds.reduce((n,x)=>n+(x??0),0),par:rounds.reduce((n,x,i)=>n+(x==null?0:multiplayerHoles()[i]?.par??0),0)};
}
function replaceMPList(node,rows){
 const sig=JSON.stringify(rows.map(row=>[row.textContent,row.hasAttribute('data-self')]));
 if(node.dataset.sig!==sig){node.replaceChildren(...rows);node.dataset.sig=sig;}
}
function syncLastShotRound(roundId){
 if(lastShotRoundId===roundId)return;
 lastShotRoundId=roundId;mpLastShots=new Map();
 if(!roundId)return;
 try{
  const saved=JSON.parse(mpStorage()?.getItem(lastShotKey)??'null');
  if(saved?.roundId===roundId&&Array.isArray(saved.shots))mpLastShots=new Map(saved.shots);
 }catch{/* Fresh session or unavailable browser storage. */}
}
function recordLastShot(playerId,from,shot){
 const meters=shotDistanceMeters(from,shot);
 if(meters===null)return;
 mpLastShots.set(playerId,meters);
 if(lastShotRoundId)try{
   mpStorage()?.setItem(lastShotKey,JSON.stringify({roundId:lastShotRoundId,shots:[...mpLastShots]}));
 }catch{/* The live scoreboard still works. */}
}
function drawMPLeaderboard(state){
 updateReplayButtons();
 const rows=(state?.players??[]).map(p=>{
   const row=document.createElement('tr'),name=document.createElement('th');
   name.scope='row';name.dir='auto';name.title=name.textContent=p.name;
   if(p.id===mpSelf?.id)row.dataset.self='';
   const last=row.insertCell();
   last.textContent=lastShotLabel(mpLastShots.get(p.id));
   row.append(name);
   const {strokes,par}=totalMP(p);
   const holed=p.done&&p.holeReason==='holed'&&Number.isInteger(p.strokes)&&p.strokes>0;
   const status=p.active===false?'Left':holed?holeRating(currentHole.par,p.strokes):p.connected===false?'Offline'
    :p.done?(p.holeReason==='stroke_limit'?'Limit':'Holed'):state.phase==='planning'?(p.submitted?'Locked':'Planning'):state.phase==='finished'?'Done':p.ready?'Ready':'Watching';
   const statusCell=row.insertCell();
   statusCell.title=statusCell.textContent=status;
   for(const value of [p.active===false?'—':p.strokes,strokes?scoreLabel(strokes-par):'—'])row.insertCell().textContent=value;
   return row;
 });
 replaceMPList($('mp-roster'),rows);
}
function displayMPLobbyPlayers(state){
 const rows=(state?.players??[]).map(p=>{
  const li=document.createElement('li'),name=document.createElement('strong'),meta=document.createElement('small');
  name.dir='auto';name.textContent=p.name+(p.id===mpSelf?.id?' (you)':'');
  meta.textContent=[p.id===state.hostId?'Host':'',p.active===false?'Left':p.connected===false?'Offline':''].filter(Boolean).join(' · ');
  li.append(name,meta);return li;
 });
 replaceMPList($('mp-players'),rows);
}
// On wide screens the planner only needs to clear the facts on the right.
const matchHUD=$('mp-hud'),matchPlayers=$('mp-player-list');
const matchShell=matchHUD.closest('.game-shell'),matchHeader=matchHUD.closest('.course-head'),matchFacts=matchHUD.parentElement;
const measureMatchHUD=new ResizeObserver(()=>{
 const top=matchShell.getBoundingClientRect().top;
 matchShell.style.setProperty('--mp-right-bottom',Math.ceil(matchFacts.getBoundingClientRect().bottom-top)+'px');
 matchShell.style.setProperty('--mp-header-bottom',Math.ceil(matchHeader.getBoundingClientRect().bottom-top)+'px');
});
for(const node of [matchHeader,matchFacts,matchShell])measureMatchHUD.observe(node);
let mpSectionChoice='front';
const holeRange=(first,last)=>'holes '+first+'–'+last;
function drawMultiplayerSections(length,total){
 const section=$('mp-section'),choices=multiplayerSections(length,total),key=length+'/'+total;
 if(section.dataset.length!==key){
  section.dataset.length=key;
  section.replaceChildren(...choices.map(({id,label,first,last})=>new Option(label+' · '+holeRange(first,last),id)));
  section.value=choices.some(item=>item.id===mpSectionChoice)?mpSectionChoice:(choices[0]?.id??'');
 }
 $('mp-section-label').hidden=section.hidden=choices.length<=1;
}
function drawMultiplayer(){
 const selectedCourse=mpState?getCourse(multiplayerCourseId()):COURSE_CATALOG.find(c=>c.id===selectedMultiplayerCourse());
 const details=selectedCourse??getCourse(OLD_COURSE_ID);
 $('mp-course-status').textContent=(details.name+' · '+details.location).toUpperCase();
 $('mp-course-name').textContent=details.name;
 const total=details.holes?.length??details.holeCount??18;
 courseLengthOptions('mp-length',total);
 const length=Number($('mp-length').value);
 drawMultiplayerSections(length,total);
 $('mp-lobby-holes').textContent=mpState?details.name+' · '+mpState.length+' holes ('+holeRange(mpState.firstHole??1,mpState.lastHole??mpState.length)+')':'';
 $('mp-prize-info').textContent=money(multiplayerPrizePool(length,1))+' per player in the prize pool. No entry fee.';
 $('mp-lobby-prize').textContent=mpState?.prize?.pool?'Prize pool: '+money(mpState.prize.pool)+' · No entry fee.':'';
 const has=Boolean(mpState),match=inMatch(),connected=mp.connected||has;
 $('mp-entry').hidden=connected;
 $('mp-lobby').hidden=!connected;
 $('mp-back').textContent=match?'← Back to round':connected?'← Leave lobby':'← Main menu';
 matchHUD.hidden=matchPlayers.hidden=!match;
 drawRoomChat();
 $('mp-lobby-code').textContent=mpState?.code??'Connecting…';
 $('mp-copy').disabled=!has;
 $('mp-leave').textContent=match?'Leave round':'Leave lobby';
 $('mp-start').hidden=mpState?.phase!=='lobby'||mpState.hostId!==mpSelf?.id;
 $('mp-start').disabled=!mpState?.canStart||!mpOnline||mpBusy;
 $('mp-create').disabled=mpBusy||mpJoining||mpResuming;
 $('mp-join').disabled=mpBusy||mpJoining||mpResuming;
 $('mp-status').textContent=mpError||mpNetwork||(mpJoining?'Connecting…':mpResuming?'Reconnecting to your lobby…':has&&!match?'Share the code. The host can start with two or more players.':'');
 const status=mpNetwork||mpError||(match?(mpState.phase==='finished'?'Round complete':mpState.phase==='replay'?'Replay · Turn '+mpState.turn:'Turn '+mpState.turn+' · '+(mpSelf?.done?'You holed out':mpSelf?.submitted?'Shot locked':'Plan your shot')):'');
 const matchStatus=$('mp-turn-status');
 if(matchStatus.textContent!==status)matchStatus.textContent=matchStatus.title=status;
 $('menu-player-name').disabled=mp.connected;
 ui['menu-single'].disabled=connected||startingCareer;
 for(const id of ['new-career','export-career','import-career','stable-graphics'])if($(id))$(id).disabled=Boolean(careerBusy());
 ui['menu-skills'].disabled=match;
 $('menu-edit-golfer').disabled=connected||Boolean(careerBusy());
 displayMPLobbyPlayers(mpState);
 drawMPLeaderboard(mpState);
}
function multiplayerWait(title,detail,t){
 enter('waiting',t);
 ui['scene-title'].textContent=title;
 ui['scene-detail'].textContent=detail;
}
const holeGoalDialog=$('hole-goal-dialog'),holeGoalReminder=$('hole-goal-reminder');
let mpHoleGoal=null,mpBonusRound=null,seenHoleGoals=new Set();
function hasEarnedHoleGoal(){
 return hasMultiplayerHoleGoalReward(prizeStorage(),savePrefix,progressSave?.prizeEpoch,
  mpBonusRound,mpSelf?.id,currentHole.number);
}
function refreshHoleGoal(){
 const shown=Boolean(inMatch()&&mpHoleGoal);
 holeGoalReminder.hidden=!shown;
 if(!shown)return;
 const earned=hasEarnedHoleGoal();
 holeGoalReminder.dataset.earned=String(earned);
 $('hole-goal-status').textContent=(earned?'✓ Completed':'Not completed')+' · '+money(HOLE_GOAL_REWARD);
 $('hole-goal-name').textContent=mpHoleGoal.title;
 holeGoalReminder.title=mpHoleGoal.detail;
 holeGoalReminder.setAttribute('aria-description',mpHoleGoal.detail);

}
function showHoleGoal(){
 if(!inMatch()||!mpHoleGoal||mpState.phase!=='planning'||!['plan','waiting'].includes(phase)||holeGoalDialog.open)return;
 $('hole-goal-kicker').textContent='HOLE '+numberLabel()+' / BONUS CHALLENGE';
 $('hole-goal-title').textContent=mpHoleGoal.title;
 $('hole-goal-detail').textContent=mpHoleGoal.detail;
 $('hole-goal-reward').textContent=hasEarnedHoleGoal()?money(HOLE_GOAL_REWARD)+' earned':'Earn '+money(HOLE_GOAL_REWARD)+' · No entry fee';
 holeGoalDialog.querySelector('[type=submit]').textContent=phase==='plan'?'Plan your shot':'Back to the match';
 holeGoalDialog.showModal();
 syncPlanner();
}
holeGoalReminder.onclick=showHoleGoal;
holeGoalDialog.addEventListener('close',()=>{syncPlanner();rangeUpdate();updateMap();});
function resetHoleGoal(state){
 if(holeGoalDialog.open)holeGoalDialog.close();
 const round=state?.prize?.roundId??null;
 if(round!==mpBonusRound)seenHoleGoals.clear();
 mpBonusRound=round;
 mpHoleGoal=state?getHoleGoal(round,{...currentHole,pin}):null;
 refreshHoleGoal();
}
function applyPlanning(t=performance.now()){
 if(mpState?.phase!=='planning')return;
 from=mpSelf.ball.slice();
 strokes=mpSelf.strokes;target=from.slice();
 if(mpSelf.active===false){multiplayerWait('Spectating','Your playing slot is no longer active.',t);return;}
 if(mpSelf.done||mpSelf.submitted){
  multiplayerWait(mpSelf.done?'Holed out':'Shot locked','Waiting for the other players.',t);return;
 }
 enter('plan',t,false);chooseAtBall();
 ui['scene-title'].textContent='Plan your shot';
 ui['scene-detail'].textContent=mpSelf.name+' · Lock in when you are ready.';
 refreshHoleGoal();
 if(mpHoleGoal&&mpSelf.strokes===0&&!seenHoleGoals.has(currentHole.number)){
  seenHoleGoals.add(currentHole.number);
  showHoleGoal();
 }
}
function switchMultiplayerHole(number){
 offscreenSandTrails=[];
 const id=multiplayerCourseId();
 if(currentHole.number!==number||currentCourse.id!==id){selectHole(number,id);render?.setCourse();}
 from=mpSelf.ball.slice();strokes=mpSelf.strokes;
 target=from.slice();aim=pin.slice();activeSwing=null;shot=null;snapshot=null;
 zoomIndex=fitZoom;zoomCentre=null;viewMemory=null;
 drawHoleCard();
}
function watchNext(t=performance.now(),silent=document.hidden){
 if(!mpReplay||mpReplay.turn!==mpState?.turn||mpState.phase!=='replay')return;
 mpReplay.at=Infinity;
 const r=mpReplay.queue[mpReplay.index++];
 if(!r){
  mpReplay.player=null;mpReplay.current=null;from=mpSelf.ball.slice();target=from.slice();strokes=mpSelf.strokes;
  multiplayerWait('Replay complete','Waiting for everyone to finish watching.',t);
  acknowledgeReplay();return;
 }
 const p=mpState.players.find(p=>p.id===r.playerId);
 const selected=p&&clubById(r.clubId);
 if(!selected||p.bag?.[r.club]!==r.clubId){mpReplay.at=t;return;}
 mpReplay.player=p;mpReplay.current=r;from=r.from.slice();target=r.target.slice();
 const locked=mpLockedForecast;
 const samePlan=r.playerId===mpSelf.id&&locked?.round===multiplayerRoundId()&&locked.turn===mpReplay.turn
   &&locked.clubId===r.clubId&&locked.curve===r.curve&&locked.spin===r.spin&&locked.pace===r.pace
   &&distance(locked.from,r.from)<1e-7&&distance(locked.target,r.target)<1e-7;
 beginSwing({from,target,club:selected,curve:r.curve,spin:r.spin,pace:r.pace,skills:p.skills,weather:r.weather??weather,seed:r.seed},'Watching '+p.name,t,silent,null,samePlan?locked.reference:null,samePlan?locked.ring:null,r.playerId===mpSelf.id,mpReplay.liveShot);
}
function acknowledgeReplay(){
 if(!mpReplay||mpReplay.sent||mpSelf.ready||mpSelf.active===false)return;
 const replay=mpReplay;replay.sent=true;
 mp.send('ready',{turn:replay.turn}).catch(()=>{
  if(mpReplay===replay)setTimeout(()=>{if(mpReplay===replay){replay.sent=false;acknowledgeReplay();}},1600);
 });
}
function multiplayerResult(){
 const par=multiplayerHoles().reduce((n,h)=>n+h.par,0);
 const theScore=totalMP(mpSelf),board=$('scorecard-body'),table=document.createElement('table');
 const roundComplete=mpState.finishedReason==='round_complete';
 const lastIndex=mpState.hole-(mpState.firstHole??1);
 const ratingFor=p=>{
  const count=p.score?.[lastIndex];
  return Number.isInteger(count)&&count>0?holeRating(currentHole.par,count):'—';
 };
 const heading=table.createTHead().insertRow();
 for(const x of ['Place','Player','Holes','Strokes','Score',...(roundComplete?['Last hole']:[]),'Prize']){
  const c=document.createElement('th');c.scope='col';c.textContent=x;heading.append(c);
 }
 const awards=new Map((mpState.prize?.awards??[]).map(award=>[award.playerId,award]));
 const ranked=mpState.players.map(p=>({p,award:awards.get(p.id),...totalMP(p)})).sort((a,b)=>
  (a.award?.place??99)-(b.award?.place??99)||(b.p.active!==false)-(a.p.active!==false)||(a.strokes-a.par)-(b.strokes-b.par));
 const body=table.createTBody();
 for(const {p,award,strokes,par} of ranked){
  const r=body.insertRow(),name=document.createElement('th');
  if(p.id===mpSelf.id)r.dataset.self='';
  if(award?.place===1)r.dataset.winner='';
  r.insertCell().textContent=award?.place??'—';
  name.scope='row';name.dir='auto';name.textContent=p.name;r.append(name);
  for(const x of [p.score?.filter(x=>x!=null).length??0,strokes,p.active===false?'Left':scoreLabel(strokes-par),
    ...(roundComplete?[ratingFor(p)]:[]),award?money(award.amount):'—'])r.insertCell().textContent=x;
 }
 board.replaceChildren(table);$('scorecard').open=true;mpReplay=null;
 $('result-shot-distance').textContent='';
 ui['result-kicker'].textContent=courseLabel().toUpperCase()+' · MULTIPLAYER';
 ui.rating.removeAttribute('data-hole-score');
 const lastHoleBadge=$('result-last-hole');
 const currentScore=mpSelf.score?.[lastIndex];
 const latestScore=roundComplete&&Number.isInteger(currentScore)
  ?holeScoreBadge({hole:mpState.hole,par:currentHole.par,strokes:currentScore}):null;
 lastHoleBadge.replaceChildren(...(latestScore?[latestScore]:[]));
 lastHoleBadge.hidden=!latestScore;
 clearShotToast();
 ui.rating.textContent=roundComplete?'Round complete.':'Round ended.';
 ui['result-line'].textContent=mpSelf.name+' · '+theScore.strokes+' strokes · '+scoreLabel(theScore.strokes-theScore.par);
 const storage=prizeStorage(),epoch=progressSave?.prizeEpoch;
 const credit=recordMultiplayerPrize(storage,savePrefix,epoch,mpState,mpSelf.id);
 const roundId=mpState.prize?.roundId;
 const bonuses=roundId?localShotRewardTotal(storage,savePrefix,epoch,roundId,mpSelf.id)??0:0;
 const payout=[];
 if(credit.amount)payout.push('Tournament prize: '+money(credit.amount)+(credit.saved?'':' (not saved)'));
 if(bonuses)payout.push('Shot and hole bonuses: '+money(bonuses));
 if(payout.length)payout.push('Balance: '+money(cash()));
 ui.purse.textContent=payout.length?payout.join(' · '):'Par '+par+' · Lobby '+mpState.code;
 ui.again.firstChild.textContent='Main Menu ';
 ui['result-main-menu'].hidden=true;
 ui['main-menu'].close();enter('finished');
 if(!ui.result.open)ui.result.showModal();
}
function syncMultiplayer(state,id){
 const wasMatch=inMatch(),firstStart=mpState?.phase==='lobby'&&state?.phase==='planning'&&state.turn===1;
 const liveShot=liveMultiplayerStroke(mpState,state,{online:mpOnline&&!mpCommentaryInterrupted,paused:commentaryPaused()});
 if(!state||state.phase==='lobby'||state.phase==='planning')mpCommentaryInterrupted=false;
 mpState=state;mpSelf=state?.players.find(p=>p.id===id)??null;mpResuming=false;
 syncLastShotRound(mpSelf?(state.prize?.roundId??null):null);
 if(!state||!mpSelf){
  const leaveDialog=$('confirm-leave-multiplayer');
  if(leaveDialog.open)leaveDialog.close('cancel');
  mpState=null;mpSelf=null;mpReplay=null;mpStrokeRewards=null;mpSeenTurn=0;mpPlanKey='';
  resetHoleGoal(null);
  if(wasMatch){
   if(ui.result.open)ui.result.close();
   if(currentHole.number!==1||currentCourse.id!==soloCourseId){selectHole(1,soloCourseId);render?.setCourse();}from=[...tee];target=[...tee];activeSwing=null;shot=null;
   enter('setup');drawHoleCard();drawRoundScore();
  }
  showMenu('home');return;
 }
 if(state.phase==='lobby'){if(!ui['main-menu'].open)showMenu('panel-multiplayer');drawMultiplayer();return;}
 roundStarted=false;roundLength=state.length;
 const holeChanged=!wasMatch||currentHole.number!==state.hole||currentCourse.id!==multiplayerCourseId();
 if(holeChanged&&state.weather)setHoleWeather(state.weather,wasMatch||firstStart);
 if(holeChanged){switchMultiplayerHole(state.hole);resetHoleGoal(state);startFly();}
 // Apply the points as soon as the authenticated server publishes the
 // shot, even when this golfer already acknowledged the replay.
 if(state.phase==='replay'){
  if(holeGoalDialog.open)holeGoalDialog.close();
  const awards=recordMultiplayerShotRewards(prizeStorage(),savePrefix,progressSave?.prizeEpoch,state,id,{hole:{...currentHole,pin},clubById,lieAt:surface,goal:mpHoleGoal});
  mpStrokeRewards={turn:state.turn,awards};
 }
 const score=totalMP(mpSelf);
 ui['round-score'].textContent=score.strokes?scoreLabel(score.strokes-score.par):'—';
 ui['round-score'].title='Completed holes in this multiplayer round';
 drawMultiplayer();
 if(state.phase==='finished'){if(!ui.result.open)multiplayerResult();return;}
 if(!wasMatch&&ui['main-menu'].open)ui['main-menu'].close();
 if(state.phase==='replay'){
  if(mpSelf.ready){mpSeenTurn=state.turn;multiplayerWait('Replay complete','Waiting for the other players.');return;}
  if(mpSeenTurn!==state.turn){
   mpSeenTurn=state.turn;mpReplay={turn:state.turn,queue:state.shots??[],index:0,at:Infinity,liveShot};
   if(ui['main-menu'].open)ui['main-menu'].close();watchNext();
  }
  return;
 }
 if(state.phase==='planning'){
  mpReplay=null;
  const key=state.hole+':'+state.turn+':'+mpSelf.submitted+':'+mpSelf.done;
  if(mpPlanKey!==key){
   mpPlanKey=key;
   if(phase!=='fly'||(!holeChanged&&mpSelf.submitted))applyPlanning();
  }else{rangeUpdate();updateMap();}
 }
}
function ready(t){
 if(inMatch()){applyPlanning(t);return;}
 enter('plan',t,false);
 if(distance(target,from)<1e-8)chooseAtBall();else adjust();
 ui['scene-title'].textContent='Plan your shot';
 ui['scene-detail'].textContent=club().loft?'Click the map to aim. Drag the line to shape the shot.':'Read the green, then choose a line and pace.';
}
function beginSwing(spec,label,t=performance.now(),silent=false,prepared=null,reference=null,ring=null,ownVideo=false,liveStroke=!inMatch()){
 aim=spec.target.slice();shotStart=spec.from.slice();
 shot=prepared??simulate({...spec,liePenalty:newLieRules()});
 const type=spec.club.loft?'full':'putt';
 if(!silent)wakeAudio();
 enter('swing',t);
 const startLie=surface(...spec.from),pickupDuration=startLie==='green'?0:CLUB_PICKUP_MS;
 activeSwing={type,startLie,club:spec.club.name,selectedClub:spec.club,animation:swingAnimation(spec),pickupStart:phaseTime,pickupDuration,
   duration:type==='putt'?1500:2450,start:phaseTime+pickupDuration,whoosh:false,servoPickup:-.01,
   ownVideo,videoScope:replayScope(),
   nextEvent:0,spin:spec.spin,rotation:null,heading:null,playbackTime:phaseTime,playbackClock:{},reference,ring};
 // Use the committed stroke and actual course location, never the estimate.
 $('scene-hud-commentary').append(commentatorCaption);
 activeSwing.commentator=startStrokeCommentary(commentator,commentaryLines,{
  courseId:currentCourse.id,holeNumber:currentHole.number,par:currentHole.par,
  from:spec.from.slice(),pin:pin.slice(),fromLie:startLie,putter:type==='putt',
 },{eligible:liveStroke&&!silent&&!commentaryPaused()});
 if(!reference&&!silent){
  const swing=activeSwing,controller=new AbortController();
  void estimateWorkerShot({...spec,seed:0,liePenalty:newLieRules()},currentHole.number,controller.signal,'recap').then(value=>{
   if(activeSwing===swing)swing.reference=value;
  },()=>{});
 }
 lastDistance=-1;
 ui['scene-title'].textContent=label;
 ui['scene-detail'].textContent=(pickupDuration?'Selecting ':'')+(spec.club.label??spec.club.name)+(pickupDuration?'':' · Executing planned shot');
}
function lock(){
 if(holeGoalDialog.open||phase!=='plan'||committingSolo||!render||distance(from,target)<minStroke())return;
 if(inMatch()){
  if(!mpBusy&&mpOnline&&!mpSelf?.submitted){
   const intent={turn:mpState.turn,club:Number(ui.club.value),target:[...target],curve:curve(),spin:spin(),pace:pace()};
   mpLockedForecast={round:multiplayerRoundId(),...intent,from:[...from],clubId:club().id,reference:snapshot?.preview,ring:dispersion?.finishRing};
   void doMultiplayer(()=>mp.send('shot',intent));
  }
  return;
 }
 const lie=from,hole=currentHole,n=strokes+1,reference=snapshot?.preview,ring=dispersion?.finishRing;
 const spec={...plannedShotInputs(),seed:(season%100003)+hole.number*1021+n+23};
 committingSolo=true;
 wakeAudio();ui.swing.disabled=true;
 ui['scene-detail'].textContent='Preparing stroke…';
 clearTimeout(forecastTimer);forecastAbort?.abort();previewRequest?.abort?.abort();previewRequest=null;
 // Measured terrain and legal shot physics are identical to the previews,
 // but this is the locked seed. Do not spend the click/first swing frame
 // simulating the full trajectory on the drawing thread.
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),1900);
 void estimateWorkerShot(spec,hole.number,controller.signal,'committed',hole.courseId)
  .finally(()=>clearTimeout(timeout))
  .catch(()=>new Promise((resolve,reject)=>setTimeout(()=>{
   if(phase!=='plan'||currentHole!==hole||from!==lie||inMatch()){resolve(null);return;}
   try{resolve(simulate(spec));}catch(e){reject(e);}
  },0))).then(value=>{
   committingSolo=false;
   if(phase!=='plan'||currentHole!==hole||from!==lie||inMatch()||!value){rangeUpdate();return;}
   strokes=n;
   beginSwing(spec,'Stroke '+n,performance.now(),false,value,reference,ring,true);
  },()=>{
   committingSolo=false;rangeUpdate();
   if(phase==='plan'&&currentHole===hole&&from===lie)ui['scene-detail'].textContent='The stroke could not be calculated. Please try again.';
  });
}
function drawScorecard(final){
 const body=$('scorecard-body'),table=document.createElement('table');
 const header=table.createTHead().insertRow();
 for(const name of ['Hole','Par','Strokes','Score','Rewards']){
  const cell=document.createElement('th');cell.scope='col';cell.textContent=name;header.append(cell);
 }
 const rows=table.createTBody();
 for(const {number,name,par} of soloCourse.holes.slice(soloFirstHole-1,soloFirstHole-1+roundLength)){
  const result=results[number-soloFirstHole],row=rows.insertRow(),title=document.createElement('th');
  title.scope='row';title.textContent=number+' · '+name;row.append(title);
  row.classList.toggle('unplayed',!result);
  for(const v of [par,result?.strokes??'–',result?scoreLabel(result.score):'–',result?money(result.reward):'–'])row.insertCell().textContent=v;
 }
 body.replaceChildren(table);$('scorecard').open=final;
}
function clearShotToast(){
 clearTimeout(shotToastTimer);$('shot-distance').textContent='';
}
function paintRecap(container,stats){
 container.replaceChildren();
 if(!stats)return;
 const distance=document.createElement('strong');
 distance.className='shot-total';
 distance.textContent=lastShotLabel(stats.meters);
 container.append(distance);
 if(stats.deviation!==null){
  const deviation=document.createElement('small');
  deviation.className='shot-deviation';
  deviation.textContent=stats.deviation.toLocaleString('en-GB',{maximumFractionDigits:1})+'% off plan';
  deviation.title='Distance from the planned stop, divided by planned shot length.';
  container.append(deviation);
 }
}
const holeScoreTone=score=>score<0?'under':score>0?'over':'even';
function holeScoreBadge({hole,name,par,strokes}){
 const badge=document.createElement('div'),label=document.createElement('strong'),meta=document.createElement('small');
 badge.className='hole-score-badge';
 badge.dataset.hole=String(hole);
 badge.dataset.tone=holeScoreTone(strokes-par);
 label.className='hole-score-name';
 label.textContent=holeRating(par,strokes).toUpperCase();
 meta.textContent=(name?name+' · ':'')+'Hole '+hole+' · '+strokes+(strokes===1?' stroke':' strokes')+' · Par '+par;
 badge.append(label,meta);return badge;
}
function showShotToast(stats,holeScore){
 const toast=$('shot-distance');
 // Don't replace a named hole-out with an ordinary shot's distance.
 if(!holeScore&&toast.firstElementChild?.classList.contains('hole-score-badge'))return;
 clearShotToast();paintRecap(toast,stats);
 if(holeScore)toast.prepend(holeScoreBadge(holeScore));
 shotToastTimer=setTimeout(clearShotToast,holeScore?4500:3600);
}
function finish(t,quiet=false){
 const narration=activeSwing?.commentator;
 if(narration){
  if(quiet||commentaryPaused())narration.interrupt();
  else{
   const actual=inMatch()&&mpReplay?.current?{...shot,result:mpReplay.current.result,end:mpReplay.current.end}:shot;
   if(actual.result==='holed'&&!inMatch())$('result-shot-distance').after(commentatorCaption);
   narration.finish(actual,surface(...actual.end));
  }
 }
 if(activeSwing?.ownVideo)shotVideo.finish(activeSwing);
 const stats=shotFinishStats(shotStart,shot,activeSwing?.reference,activeSwing?.ring?.center??aim);
 if(inMatch()&&mpReplay?.current){
  const r=mpReplay.current;
  recordLastShot(r.playerId,shotStart,shot);
  drawMPLeaderboard(mpState);
  from=r.end.slice();target=from.slice();activeSwing=null;
  enter('waiting',t);
  ui['scene-title'].textContent=mpReplay.player.name;
  const detail={holed:'Holed',water:hazardLabel(),out:'Out of bounds · 1 penalty stroke',stopped:'Ball at rest'}[r.result]??'Shot complete';
  const awards=r.playerId===mpSelf.id&&mpStrokeRewards?.turn===mpReplay.turn?mpStrokeRewards.awards:[];
  ui['scene-detail'].textContent=[detail,...awards.map(b=>b.label+': +'+money(b.amount)+(b.saved?'':' (not saved)'))].join(' · ');
  refreshHoleGoal();
  const holeScore=r.result==='holed'&&Number.isInteger(r.strokes)&&r.strokes>0
   ?{hole:currentHole.number,name:mpReplay.player.name,par:currentHole.par,strokes:r.strokes}:null;
  if(!quiet&&(stats||holeScore))showShotToast(stats,holeScore);
  mpReplay.at=t+730;return;
 }
 const end=shot.end.slice(),outcome=shot.result,carry=distance(shotStart,shot.landing);
 const touchdown=shotTouchdownReward(shot,activeSwing?.selectedClub,shotStart,surface);
 const landingCredit=touchdown?.amount??0;
 landingRewards+=landingCredit;
 // Update bank and checkpoint together. Refreshing after this save
 // resumes from the next lie without replaying or re-paying this stroke.
 const strokeBank=cash()+landingCredit;
 if(outcome==='holed'){
  from=end;
  enter('finished',t);
  const result=holeResult(currentHole,strokes,landingRewards);
  results.push(result);
  drawRoundScore();
  const total=roundTotal(results),final=results.length===roundLength;
  const bank=strokeBank+result.reward-result.landingRewards;
  if(final)saveCareer(null,bank);
  else saveStroke(currentHole.number+1,[...soloCourse.holes[currentHole.number].tee],0,bank);
  ui['result-kicker'].textContent=courseLabel().toUpperCase()+(final?' · ROUND COMPLETE':' · HOLE '+numberLabel());
  const lastHoleBadge=$('result-last-hole');
  ui.rating.textContent=final?'Round complete.':result.rating.toUpperCase();
  if(final){
   ui.rating.removeAttribute('data-hole-score');
   lastHoleBadge.replaceChildren(holeScoreBadge({hole:currentHole.number,par:result.par,strokes}));
  }else{
   ui.rating.dataset.holeScore=holeScoreTone(result.score);
   lastHoleBadge.replaceChildren();
  }
  lastHoleBadge.hidden=!final;
  ui['result-line'].textContent=final
   ?total.strokes+' strokes · Par '+total.par+' · '+scoreLabel(total.score)
   :strokes+(strokes===1?' stroke':' strokes')+' · Par '+result.par+' · Round '+scoreLabel(total.score);
  drawScorecard(final);
  const breakdown='Score bonus: '+money(result.reward-result.landingRewards)+' · Landing bonuses: '+money(result.landingRewards);
  ui.purse.textContent=(final?'Round rewards: '+money(total.reward)+' · Last hole: ':'Hole rewards: '+money(result.reward)+' · ')+breakdown+' · Balance: '+money(bank);
  ui['result-main-menu'].hidden=!final;
  ui.again.firstChild.textContent=final?'Play round again ':'Continue to hole '+(currentHole.number+1)+' ';
  ui['scene-title'].textContent='Holed';
  ui['scene-detail'].textContent='Hole '+currentHole.number+' complete';
  paintRecap($('result-shot-distance'),stats);
  ui.result.showModal();
 }else{
  from=end;
  if(stats&&!quiet)showShotToast(stats);
  const penalty=outcome==='water'||outcome==='out';
  if(penalty)strokes++;
  saveStroke(currentHole.number,from,strokes,strokeBank);
  enter('plan',t,false);
  ui['scene-title'].textContent=outcome==='water'?hazardLabel():outcome==='out'?'Out of bounds · 1 penalty stroke':lieNames[surface(...from)];
  const detail=penalty?'Play from the position shown on the map.':activeSwing.type==='putt'?'Putt finished '+distance(from,pin).toFixed(2)+' m from the cup.':'Carry: '+carry.toFixed(1)+' m. Plan your next shot.';
  ui['scene-detail'].textContent=detail+(touchdown?' · '+touchdown.label+': +'+money(landingCredit):'');
  chooseAtBall();
 }
}
const smooth=t=>{t=cl(t,0,1);return t*t*(3-2*t);};
const mix3=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const grounded=p=>p==='roll'||p==='contact'||p==='rest';
let lastCameraTime;
const presentation=makePresentationPacer();
function shotEvents(track,events,index,audible){
 while(track.nextEvent<events.length&&events[track.nextEvent].frame<=index){
   const event=events[track.nextEvent++];
   if(!audible)continue;
   if(event.kind==='cup'||event.kind==='water'||event.kind==='tree'||event.kind==='stone'||event.kind==='building')audio.impact(event.kind==='building'?'stone':event.kind,event.speed);
   else if(event.kind==='impact'&&(event.speed??0)>.7)audio.impact(event.surface,event.speed);
 }
}
function update(now,{hidden,catchUp,staleCues},stamp=now){
 if(startingCareer||preparingSoloHole&&!inMatch())return;
 const sceneCovered=ui['main-menu'].open;
 if(hidden||sceneCovered){
  shotVideo.discardExcept(null);
  if(activeSwing?.ownVideo)activeSwing.videoInterrupted=true;
 }else shotVideo.discardExcept(['swing','flight'].includes(phase)?activeSwing:null);
 const clock=Math.floor(Date.now()/1000);
 if(inMatch()&&clock!==mpClockTick){
  mpClockTick=clock;
  const deadline=mpState.phase==='planning'?mpState.deadline:0,remaining=Math.max(0,Math.ceil((deadline-Date.now())/1000));
  $('mp-clock').hidden=!deadline;
  $('mp-clock').textContent=Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0');
 }
 if(phase==='fly'){
  if(catchUp){
   flyoverElapsed=Math.max(flyoverElapsed,now-phaseTime);
   flyoverClock={previous:now};
  }else flyoverElapsed+=cinematicFrameDelta(flyoverClock,now);
  // Briefly dim the scene before cutting from the green back to the
  // player's lie. Don't interpolate the camera all the way to the tee.
  const remaining=flyoverDuration-flyoverElapsed;
  if(remaining<=230)flyoverShade.style.opacity=String(.72*smooth(1-remaining/230));
  if(remaining<=0)ready(now);
 }
 let progress=0,pickupProgress=null,swingClub=club().loft?'full':'putt',playbackTime=now,sandTrail=null;
 // Timers can arrive late when the browser throttles background tabs.
 // Consume each completed replay at its own end time so multiple golfers
 // do not each have to wait out another entire animation on this tick.
 for(let i=0;i<8;i++){
  if(phase==='waiting'&&mpReplay?.at<=now)watchNext(catchUp?mpReplay.at:now,staleCues);
  if(!activeSwing||!['swing','flight'].includes(phase)){
   if(catchUp&&phase==='waiting'&&mpReplay?.at<=now)continue;
   break;
  }
  const swing=activeSwing;
  if(swing.commentator&&(hidden||sceneCovered||staleCues||commentaryPaused()))swing.commentator.interrupt();
  progress=0;pickupProgress=null;
  if(catchUp){
   playbackTime=swing.playbackTime=Math.max(swing.playbackTime,now);
   swing.playbackClock={previous:now};
  }else playbackTime=swing.playbackTime+=cinematicFrameDelta(swing.playbackClock,Number.isFinite(stamp)?stamp:now);
  if(phase==='swing'&&playbackTime<swing.start&&swing.pickupDuration){
   pickupProgress=cl((playbackTime-swing.pickupStart)/swing.pickupDuration,0,1);
  }else if(phase==='swing'&&ui['scene-detail'].textContent.startsWith('Selecting ')){
   ui['scene-detail'].textContent=(swing.selectedClub.label??swing.club)+' · Executing planned shot';
  }
  progress=cl((playbackTime-swing.start)/swing.duration,0,1);
  swingClub=swing.type;
  if(pickupProgress!==null){
   if(!staleCues)for(const cue of robotMotionCues('pickup',swing.servoPickup,pickupProgress))audio.robotMotion(cue);
   swing.servoPickup=pickupProgress;
  }
  if(swingClub==='full'&&!swing.whoosh&&progress>=SWING_IMPACT-.065){
   swing.whoosh=true;if(!staleCues)audio.cue('whoosh');
  }
  if(phase==='swing'&&progress>=SWING_IMPACT){
   // The strike and ball movement share the same impact clock as the robot rig.
   enter('flight',swing.start+SWING_IMPACT*swing.duration);
   if(!staleCues)audio.shot(swingClub);
  }
  const ends=phaseTime+((shot.frames.at(-1)?.time??shot.frames.length-1)+26)/MOTION_FPS*1000;
  if(phase!=='flight'||playbackTime<ends)break;
  const trail={frames:shot.frames,index:shot.frames.length-1,courseId:currentCourse.id,hole:currentHole.number};
  if(hidden||catchUp||sceneCovered){
   offscreenSandTrails.push(trail);
   if(offscreenSandTrails.length>12)offscreenSandTrails.shift();
  }else sandTrail=trail;
  finish(catchUp?ends:now,hidden||staleCues);
  if(!catchUp||phase!=='waiting'||!(mpReplay?.at<=now))break;
 }
 if(!hidden&&!sceneCovered&&!staleCues&&activeSwing&&['swing','flight'].includes(phase)){
  if(pickupProgress!==null)audio.robotServo('pickup',pickupProgress);
  else audio.robotServo(swingClub,progress);
 }else audio.robotServo(null);
 let frameIndex=0,flightElapsed=0;
 if(phase==='flight'){
  flightElapsed=Math.max(0,(playbackTime-phaseTime)/1000*MOTION_FPS);
  frameIndex=shotTimelineIndex(shot.frames,flightElapsed);
  shotEvents(activeSwing,shot.events??[],Math.floor(frameIndex),!staleCues);
  activeSwing.commentator?.observe(shot,flightElapsed);
 }
 // Offscreen ticks still settle shots, save progress and acknowledge the
 // shared replay. The opaque menu does not need a moving WebGL backdrop.
 if(hidden||sceneCovered){lastCameraTime=undefined;viewMemory=null;presentation.reset();return;}
 // Game state, clock, sound and replay acknowledgments above are never
 // throttled along with the camera. Moving scenes always present at rAF
 // cadence; prepare the 3D view only when the standing scene is due.
 // The address camera is static while aiming. Don't compete with the
 // interactive 2D map for presentation while the pointer is moving.
 if(phase==='plan'&&drag&&now-lastAimMotion<110)return;
 const mode=['fly','flight','swing'].includes(phase)?'moving':phase==='setup'||phase==='finished'?'backdrop':'standing';
 if(!render||!presentation.due(stamp,mode,Boolean(offscreenSandTrails.length||sandTrail)))return;
 const cameraTime=Number.isFinite(stamp)?stamp:now;
 const cameraDt=cl(cameraTime-(lastCameraTime??cameraTime-16.67),1,68);
 lastCameraTime=cameraTime;
 while(offscreenSandTrails.length&&(offscreenSandTrails[0].courseId!==currentCourse.id||offscreenSandTrails[0].hole!==currentHole.number))offscreenSandTrails.shift();
 // Only the waiting view changes. Keep local from, target and strokes
 // intact, and let the existing shared replay take over for the shot.
 const waitingGolfer=phase==='waiting'&&!mpReplay?.current?multiplayerWaitingGolfer(mpState,mpSelf):null;
 const waitingKey=waitingGolfer?.id??null;
 if(waitingViewKey!==waitingKey){
  if(waitingViewKey&&!waitingGolfer&&phase==='waiting'&&!mpReplay?.current){
   ui['scene-title'].textContent=mpState?.phase==='replay'?'Replay complete':'Hole complete';
   ui['scene-detail'].textContent='Waiting for the other players.';
  }
  waitingViewKey=waitingKey;
  // Players can lie at opposite ends of the hole. Cut between subjects
  // instead of interpolating through the terrain from one lie to another.
  viewMemory=null;
 }
 if(waitingGolfer){
  const title='Watching '+waitingGolfer.name;
  const detail=(mpSelf.holeReason==='stroke_limit'?'You reached the stroke limit':'You holed out')+' · '+
   (waitingGolfer.connected===false?'Waiting for them to reconnect.':waitingGolfer.submitted?'Their shot is locked.':'Waiting for their shot.');
  if(ui['scene-title'].textContent!==title)ui['scene-title'].textContent=title;
  if(ui['scene-detail'].textContent!==detail)ui['scene-detail'].textContent=detail;
 }
 const renderedGolfer=waitingGolfer??mpReplay?.player??mpSelf;
 const waitingBag=waitingGolfer?playerBag(waitingGolfer):null;
 const waitingClub=waitingBag?.find(c=>c.slot===(surface(...waitingGolfer.ball)==='green'?'putter':'iron-7'));
 let eye,look,trackingBlend=0,robot=waitingGolfer?.ball??from;
 let a=!waitingGolfer&&distance(from,target)>1e-6?target:distance(robot,pin)>1e-6?pin:[robot[0],robot[1]+1];
 let b={x:robot[0],z:robot[1],y:height(...robot)+MOTION_BALL_RADIUS},rotation=STILL_BALL,fly=false;
 if(waitingClub)swingClub=waitingClub.loft?'full':'putt';
 if(phase==='flight'){
  const elapsed=flightElapsed,f=frameIndex;
  const i=Math.min(shot.frames.length-1,Math.floor(f)),next=shot.frames[Math.min(i+1,shot.frames.length-1)],first=shot.frames[i],k=cl(f-i,0,1);
  sandTrail={frames:shot.frames,index:i};
  b={x:first.x+(next.x-first.x)*k,y:first.y+(next.y-first.y)*k,z:first.z+(next.z-first.z)*k,
    groundWeight:ballGroundWeight(shot.frames,f)};
  if(grounded(first.phase)&&grounded(next.phase))b.y=height(b.x,b.z)+MOTION_BALL_RADIUS;
  robot=shotStart;a=aim;
  activeSwing.rotation??=ballRotationTrack(shot.frames,activeSwing.spin,PHYSICAL_BALL_RADIUS);
  rotation=interpolatedBallRotation(activeSwing.rotation,i,k);
  const side=addressCamera(robot,a,shot.frames[0].y,progress,innerWidth<=700,SWING_SIDE);
  const isPutt=swingClub==='putt',remaining=shot.frames.length-i;
  const chase=ballChasePose(shot.frames,elapsed,b,activeSwing.heading??side.along,cameraDt,height,isPutt,SWING_SIDE,shotTimelineIndex);
  activeSwing.heading=chase.heading;
  const sinceImpact=Math.max(0,playbackTime-phaseTime);
  // Ease both position and gaze into the chase with a gentle head start
  // on the gaze, without the old long delay followed by a large swing.
  const pan=smooth(sinceImpact/(isPutt?270:425));
  const handover=smooth((sinceImpact-(isPutt?25:55))/(isPutt?295:450));
  eye=mix3(side.eye,chase.eye,handover);look=mix3(side.look,chase.look,pan);
  trackingBlend=handover;

  const moved=Math.floor(distance(shotStart,[b.x,b.z])/5)*5;
  if(moved!==lastDistance||remaining===1){
   lastDistance=moved;
   const msg=remaining===1?'Ball at rest':'Tracking the ball · '+moved+' m';
   if(ui['scene-detail'].textContent!==msg)ui['scene-detail'].textContent=msg;
  }
 }
 if(phase==='fly'||phase==='setup'){
    const u=phase==='setup'?0:cl(flyoverElapsed/flyoverDuration,0,1);
    const flight=render?.flyover?.(u);
    if(flight){fly=true;({eye,look}=flight);}
 }
 if(!eye){
    if(phase==='swing'){
      a=aim;robot=shotStart;b=shot.frames[0];
    }
    const pose=phase==='plan'?planningCamera(robot,b.y,height,innerWidth<=700,portraitPlan.matches):addressCamera(robot,a,b.y,phase==='swing'?progress:0,innerWidth<=700,SWING_SIDE);
    eye=pose.eye;look=pose.look;
    if(pickupProgress!==null){
     const [x,z]=bagCameraFocus(robot,pickupProgress),dx=x-robot[0],dz=z-robot[1];
     const caddie=addressCamera(robot,bagFacing(robot),b.y,0,innerWidth<=700,SWING_SIDE),settle=smooth(cl((pickupProgress-.69)/.31,0,1));
     eye=mix3([caddie.eye[0]+dx,caddie.eye[1],caddie.eye[2]+dz],eye,settle);
     look=mix3([caddie.look[0]+dx,caddie.look[1],caddie.look[2]+dz],look,settle);
    }
 }
 if(phase==='flight'){
  viewMemory=smoothTrackingView(viewMemory,eye,look,b,cameraDt,trackingBlend);
  ({eye,look}=viewMemory);
 }else{
  if(viewMemory&&phase!=='fly'&&phase!=='setup'){
   const response=1-Math.exp(-cameraDt/(phase==='swing'?43:64));
   eye=mix3(viewMemory.eye,eye,response);look=mix3(viewMemory.look,look,response);
  }
  viewMemory={eye,look,anchor:phase==='swing'?[b.x,b.y,b.z]:null};
 }
 const holedAtRest=phase==='finished'&&!inMatch()&&shot?.result==='holed'||phase==='waiting'&&!waitingGolfer&&(mpReplay?.current?mpReplay.current.result==='holed':mpSelf?.holeReason==='holed');
 const strikeAge=phase==='flight'?(playbackTime-phaseTime)/1000:0;
 const turfStrike=phase==='flight'&&swingClub==='full'&&strikeAge>=0&&strikeAge<.55&&
   activeSwing.club!=='Driver'&&surface(...shotStart)!=='tee'?{from:shotStart,aim,age:strikeAge}:null;
 const swingActive=phase==='swing'||phase==='flight';
 const shownShots=mpReplay?.current?Math.max(0,mpReplay.index-1):mpReplay?.index??(mpSelf?.ready?Infinity:0);
 const peerBalls=fly?[]:multiplayerSceneBalls(mpState,renderedGolfer?.id,shownShots);
 const appearance=appearanceWeather.sample(now);
 const planningIdle=phase==='plan'||phase==='waiting'&&mpState?.phase==='planning';
 let flagLift=holedAtRest?1:0;
 if(swingActive&&activeSwing){
  activeSwing.flagApproach??=flagApproachTime(shot.frames,pin,height(...pin));
  const impact=activeSwing.start+SWING_IMPACT*activeSwing.duration;
  flagLift=flagLiftProgress((playbackTime-impact)*MOTION_FPS/1000,activeSwing.flagApproach,.27*MOTION_FPS);
 }
 render({pickupProgress,flagLift,sandTrail:offscreenSandTrails.shift()??sandTrail,peerBalls,planningIdle,idleTime:now/1000,hideBag:!fly&&surface(...robot)==='green',swingAnimation:swingActive?activeSwing?.animation:undefined,selectedClub:swingActive?activeSwing?.selectedClub:waitingClub??club(),bagClubs:waitingBag??(inMatch()?playerBag(renderedGolfer):soloBag),turfStrike,eye,look,ball:holedAtRest?null:b,rotation,robot,aim:a,swingProgress:phase==='swing'||phase==='flight'?progress:0,swingClub,phase,
   wet:appearance.wet,rain:appearance.rain,wind:appearance.side,windX:appearance.side,windZ:appearance.tail,clock:now,parts:renderedGolfer?.parts??profile?.parts??defaultParts,fly});
 const tracked=swingActive?activeSwing:null;
 if(tracked?.ownVideo&&!tracked.videoInterrupted){
  if(!tracked.videoAttempted){
   tracked.videoAttempted=true;
   // Start at the swing, not mid-flight after returning from a background tab.
   if(phase==='swing')shotVideo.start(tracked,{scope:tracked.videoScope,course:currentCourse.id,
    hole:currentHole.number,stroke:mpReplay?.current?.strokes??strokes,meters:shotDistanceMeters(shotStart,shot)});
  }
  shotVideo.frame(tracked,stamp);
 }

}
function inputMap(e){return plan.inverse(plan.screen(e));}
ui.map.addEventListener('contextmenu',e=>{if(phase==='plan')e.preventDefault();});
ui.map.addEventListener('pointerdown',e=>{
 if(phase!=='plan'||mapPan)return;
 if(e.button===2&&e.pointerType==='mouse'){
   e.preventDefault();
   const centre=plan.inverse([ui.map.width/2,ui.map.height/2]);
   mapPan={id:e.pointerId,screen:plan.screen(e),centre,scale:plan.scale||1};
   ui.map.dataset.panning='true';ui.map.setPointerCapture(e.pointerId);drag=null;
   return;
 }
 if(e.button!==0)return;
 const mid=pathPoint(from,target,curve(),.5),p=plan.screen(e);
 drag=club().loft&&distance(plan.tx(from),plan.tx(target))>24&&distance(plan.tx(mid),p)<16?'curve':'target';
 ui.map.setPointerCapture(e.pointerId);
 lastAimMotion=performance.now();lastDragPreviewAt=-Infinity;dragPreview=null;
 // Draw the aim immediately. Refresh the actual flight at a bounded
 // rate; the exact dispersion calculation waits for the final aim.
 clearTimeout(forecastTimer);forecastAbort?.abort();
 previewRequest?.abort?.abort();previewRequest=null;
 $('shot-forecast').setAttribute('aria-busy','true');
 if(drag==='target')adjust(inputMap(e));
});
let aimMove,aimPaint=0;
function flushAimMove(){
 if(aimPaint){cancelAnimationFrame(aimPaint);aimPaint=0;}
 const p=aimMove;aimMove=null;
 if(!p||phase!=='plan'||!drag)return;
 if(drag==='target')adjust(p);
 else{
   const d=distance(from,target)||1,m=[(from[0]+target[0])/2,(from[1]+target[1])/2],dx=target[0]-from[0],dz=target[1]-from[1];
   const c=cl(Math.round(((p[0]-m[0])*dz/d-(p[1]-m[1])*dx/d)/d*260),-55,55);
   if(c===Number(ui.curve.value))return;
   ui.curve.value=c;adjust();
 }
}
ui.map.addEventListener('pointermove',e=>{
 if(phase!=='plan')return;
 if(mapPan){
   if(e.pointerId!==mapPan.id)return;
   const [x,y]=plan.screen(e),dx=x-mapPan.screen[0],dy=y-mapPan.screen[1];
   const padding=Math.min(45,28/mapPan.scale);
   zoomCentre=panMapCentre(mapPan.centre,dx,dy,mapPan.scale,[bounds[0]-padding,bounds[1]+padding,bounds[2]-padding,bounds[3]+padding]);
   ui['zoom-fit'].disabled=false;
   if(!panPaint)panPaint=requestAnimationFrame(()=>{panPaint=0;updateMap();});
   return;
 }
 if(!drag)return;
 lastAimMotion=performance.now();
 aimMove=inputMap(e);
 if(!aimPaint)aimPaint=requestAnimationFrame(flushAimMove);
});
for(const event of ['pointerup','pointercancel','lostpointercapture'])ui.map.addEventListener(event,e=>{
 if(mapPan?.id===e.pointerId){
   mapPan=null;delete ui.map.dataset.panning;
   if(panPaint){cancelAnimationFrame(panPaint);panPaint=0;}
   motionMap=false;clearTimeout(mapMotionTimer);updateMap();
 }
 if(!drag)return;
 if(event==='pointerup'&&drag==='target')aimMove=inputMap(e);
 flushAimMove();drag=null;
 if(dragPreview)lastMapForecast={from,hole:currentHole,clubId:club().id,preview:dragPreview,odds:null};
 dragPreview=null;
 previewRequest?.abort?.abort();previewRequest=null;
 rangeUpdate();queuePreview();queueForecast(true,0);updateMap();
});
ui.map.addEventListener('keydown',e=>{
 if(phase!=='plan'||e.ctrlKey||e.metaKey||e.altKey)return;
 if(['+','=','-','0'].includes(e.key)){
  e.preventDefault();
  if(e.key==='0')changeZoom(fitZoom,null,true);
  else changeZoom(zoomIndex+(e.key==='-'?-1:1));
  return;
 }
 const step=keyboardAimStep({zoom:zoomLevels[zoomIndex],scale:plan.scale,
  green:closeGreenView(),wedge:club().kind==='wedge',shift:e.shiftKey});
 const dir={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,step],ArrowDown:[0,-step]}[e.key];
 if(dir){e.preventDefault();adjust([target[0]+dir[0],target[1]+dir[1]]);}
});
ui['zoom-in'].onclick=()=>changeZoom(zoomIndex+1);
ui['zoom-out'].onclick=()=>changeZoom(zoomIndex-1);
ui['zoom-fit'].onclick=()=>changeZoom(fitZoom,null,true);
ui.map.addEventListener('wheel',e=>{
 if(phase!=='plan'||!e.deltaY||e.ctrlKey)return;
 e.preventDefault();
 const now=performance.now();if(now-lastWheel<105)return;
 lastWheel=now;changeZoom(zoomIndex+(e.deltaY<0?1:-1),inputMap(e));
},{passive:false});
ui.club.onchange=()=>{
 // Keep the same view centre when leaving the wedge-only zoom step.
 if(surface(...from)==='green')viewportGreen=closeGreenView();
 if(zoomIndex>zoomLimit())changeZoom(zoomLimit(),plan.inverse([ui.map.width/2,ui.map.height/2]));
 adjust();
};
ui.curve.oninput=ui.spin.oninput=ui.pace.oninput=()=>adjust();
ui['skip-fly'].onclick=()=>ready(performance.now());
ui['replay-fly'].onclick=()=>startFly();
ui.swing.onclick=lock;
ui['open-build'].onclick=()=>showBuild();
ui['close-build'].onclick=()=>ui.build.close();
ui.build.addEventListener('close',()=>{
 if(workshopOrigin==='menu')showMenu();
 else if(workshopOrigin==='multiplayer'){
  if(mpSetup)mpSetup=null;
  showMenu('panel-multiplayer');
 }else{syncPlanner();updateMap();}
});
ui.result.addEventListener('cancel',e=>e.preventDefault());
ui.again.onclick=async()=>{
 if(preparingSoloHole)return;
 ui.result.close();
 if(inMatch()){void leaveMultiplayer();return;}
 if(results.length===roundLength)await startRound();
 else{
  const next=currentHole.number+1;
  if(await prepareSoloHole(next))startHole(next);
 }
};
ui['result-main-menu'].onclick=()=>{
 if(!ui.result.open||ui['result-main-menu'].hidden||inMatch()||results.length!==roundLength)return;
 // The last hole already saved the payout and cleared this course's checkpoint.
 ui.result.close();roundStarted=false;results=[];
 selectHole(1,soloCourseId);render?.setCourse();
 from=[...tee];target=[...tee];strokes=0;landingRewards=0;
 activeSwing=null;shot=null;snapshot=null;offscreenSandTrails=[];
 enter('setup');drawHoleCard();drawRoundScore();showMenu('home');
 ui['menu-single'].focus();
};
ui['open-menu'].onclick=()=>showMenu();
ui['menu-close'].onclick=()=>ui['main-menu'].close();
ui['main-menu'].addEventListener('cancel',e=>{if(!roundStarted&&!inMatch()){e.preventDefault();menuPanel(mp.connected?'panel-multiplayer':'home');}});
ui['main-menu'].addEventListener('close',()=>{syncPlanner();if(phase==='plan'&&!snapshot&&!inMatch())adjust(target);else updateMap();});
ui['menu-single'].onclick=()=>{
 if(careerBusy()||!playerName.requireName())return;
 ui['main-menu'].close();
 if(roundStarted)return;
 if(checkpoint){void resumeRound();return;}
 applySoloSelection();
 if(careerNeedsBuild())showBuild('menu',true);else void startSoloRound();
};
$('new-round').onclick=()=>{
 if(!window.confirm('Start over? Your current round score will be cleared. Your prize balance and robot will stay.'))return;
 saveCareer(null);roundStarted=false;results=[];selectHole(1,soloCourseId);render?.setCourse();
 from=[...tee];target=[...tee];activeSwing=null;shot=null;snapshot=null;
 enter('setup');drawHoleCard();drawRoundScore();showMenu();
};
$('new-career').onclick=()=>{
 if(!resetAllowed()||!playerName.requireName())return;
 const dialog=$('confirm-new-career');
 if(dialog.open)return;
 dialog.returnValue='cancel';
 dialog.addEventListener('close',()=>{
  if(dialog.returnValue==='new-career'&&resetAllowed())resetCareer();
 },{once:true});
 dialog.showModal();
};
const graphicsToggle=$('stable-graphics');
if(graphicsToggle){
 graphicsToggle.textContent='Stable graphics '+(stableGraphics?'on':'off');
 graphicsToggle.setAttribute('aria-pressed',String(stableGraphics));
 graphicsToggle.onclick=()=>{
  // WebGL context sampling is set at creation. Reopen only on a user click
  // outside a live or connecting lobby, without changing any career keys.
  if(!resetAllowed())return;
  save('stable-graphics',!stableGraphics);
  if(read('stable-graphics',false)===!stableGraphics)location.reload();
 };
}
const careerInput=$('career-file');
let importingCareer=false;
for(const id of ['export-career','import-career'])$(id).hidden=surveyRequest;
const careerTransferAllowed=()=>!surveyRequest&&resetAllowed();
function downloadCareer(){
 const payload=careerFile({golfer:profile,bank:cash(),career:progressSave,introPlayed});
 const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));
 const link=document.createElement('a');
 link.href=url;link.download='AI-Golf-Masters-career-'+new Date().toISOString().slice(0,10)+'.json';
 document.body.append(link);link.click();link.remove();
 setTimeout(()=>URL.revokeObjectURL(url),30_000);
}
$('export-career').onclick=()=>{
 if(!careerTransferAllowed())return;
 downloadCareer();$('career-status').textContent='Career export prepared.';
};
$('import-career').onclick=()=>{if(careerTransferAllowed())careerInput.click();};
careerInput.onchange=async()=>{
 const file=careerInput.files?.[0];careerInput.value='';
 if(!file||!careerTransferAllowed()||importingCareer)return;
 importingCareer=true;
 const status=$('career-status');status.textContent='Checking career file…';
 $('import-career').disabled=true;
 try{
  if(file.size>CAREER_FILE_LIMIT)throw new Error('The career file is too large.');
  const career=await readCareerFile(await file.text(),loadCourse);
  if(!careerTransferAllowed())return;
  const count=Object.keys(career.rounds).length||Number(Boolean(career.round));
  if(!window.confirm('Replace this browser’s career with '+money(career.bank)+' and '+count+' saved course round(s)?\n\nKeep a portable copy of your current career by selecting Cancel and then Export Career. Import keeps a local backup.')){
   status.textContent='Import cancelled. Your career was not changed.';return;
  }
  try{installCareer(localStorage,savePrefix,career,crypto.randomUUID());}
  catch{throw new Error('The browser could not save the import and backup. Your career was not changed.');}
  location.reload();
 }catch(error){status.textContent=error instanceof Error?error.message:'This career file could not be imported.';}
 finally{importingCareer=false;$('import-career').disabled=Boolean(careerBusy());}
};
for(const name of ['multiplayer','shop','bag','skills'])ui['menu-'+name].onclick=()=>{if(!playerName.requireName())return;menuReturn=name;menuPanel('panel-'+name);};
const pickableCourses=()=>COURSE_CATALOG.filter(c=>c.status==='published'||surveyRequest);
function selectedMultiplayerCourse(){
 const candidate=multiplayerCourseChoice??soloCourseId;
 return pickableCourses().some(c=>c.id===candidate&&(c.status==='published'||draftMulti))?candidate:OLD_COURSE_ID;
}
async function chooseCourse(id){
 if(mp.connected||selectingCourse||!pickableCourses().some(c=>c.id===id))return;
 if(coursePickerOrigin==='panel-multiplayer'){
  multiplayerCourseChoice=id;menuPanel('panel-multiplayer');$('mp-course').focus();return;
 }
 if(['swing','flight'].includes(phase))return;
 if(id===soloCourseId){if(!surveyRequest)save('solo-course',id);menuPanel('home');return;}
 const status=$('course-list-status');selectingCourse=true;
 status.textContent='Loading course…';
 const name=COURSE_CATALOG.find(course=>course.id===id).name;
 const progress=showCourseLoading(name,'Reading course data…');
 try{
  await yieldForPaint();
  const c=await loadCourse(id,{allowDraft:surveyRequest});
  if(mp.connected||!ui['main-menu'].open||ui['menu-panel-courses'].hidden)return;
  progress.stage(40,'Preparing terrain and course geometry…');
  await yieldForPaint();
  if(mp.connected||!ui['main-menu'].open||ui['menu-panel-courses'].hidden)return;
  soloCourse=c;soloCourseId=id;
  roundStarted=false;results=[];checkpoint=checkpointFor(c);
  selectHole(1,id);render?.setCourse();
  progress.stage(80,'Preparing textures and shadows…');
  await yieldForPaint();
  render?.warmCourse({parts:profile?.parts??defaultParts});
  progress.stage(100,'Course ready.');
  if(!surveyRequest)save('solo-course',id);
  from=[...tee];target=[...tee];activeSwing=null;shot=null;snapshot=null;
  enter('setup');drawHoleCard();drawRoundScore();
  progress.finish();showMenu('home');$('menu-courses').focus();
 }catch(error){status.textContent='This course could not be loaded.';return;}
 finally{selectingCourse=false;progress.finish();}
 status.textContent='';
}
function openCoursePicker(origin){
 coursePickerOrigin=origin;
 ui['menu-panel-courses'].querySelector('[data-menu-back]').textContent=origin==='home'?'← Main menu':'← Multiplayer';
 const chosen=origin==='home'?soloCourseId:selectedMultiplayerCourse();
 const creative=[],real=[];
 $('course-list-status').textContent='';
 for(const c of pickableCourses().filter(c=>origin==='home'||c.status==='published'||draftMulti)){
  const card=document.createElement('button'),description=document.createElement('span'),bits=document.createElement('small'),title=document.createElement('strong'),label=document.createElement('span');
  card.className='course-tile course-option';card.type='button';
  bits.textContent=c.location.toUpperCase()+' · '+c.holeCount+' HOLES'+(c.status==='published'?'':' · DEVELOPMENT PREVIEW');
  title.textContent=c.name;label.textContent=c.id===chosen?'Selected':'↗';
  if(c.id===chosen)card.setAttribute('aria-current','true');
  card.onclick=()=>void chooseCourse(c.id);
  description.append(bits,title);card.append(description,label);
  (c.creative?creative:real).push(card);
 }
 $('creative-course-cards').replaceChildren(...creative);
 $('true-course-cards').replaceChildren(...real);
 menuReturn='courses';menuPanel('panel-courses');
}
$('menu-courses').onclick=()=>openCoursePicker('home');
$('mp-course').onclick=()=>openCoursePicker('panel-multiplayer');
$('mp-length').onchange=drawMultiplayer;
$('mp-section').onchange=()=>{mpSectionChoice=$('mp-section').value;};
$('shop-brand').onchange=$('shop-slot').onchange=renderShop;
$('menu-player-name').onclick=()=>playerName.editName();
$('mp-create').onclick=()=>{const length=Number($('mp-length').value),courseId=selectedMultiplayerCourse(),section=$('mp-section').value;withRobot(()=>mp.create(namedPlayer(),length,courseId,section));};
$('mp-join-form').onsubmit=e=>{
 e.preventDefault();const code=$('mp-code-input').value.trim().toUpperCase();
 if(!/^[A-Z0-9]{6}$/.test(code)){mpError='Enter the six-character lobby code.';drawMultiplayer();return;}
 withRobot(async()=>{
  const player=namedPlayer();
  try{return await mp.join(code,player);}
  catch(error){
   if(multiplayerEndpoint(location)!==GOLF_MULTIPLAYER_API||error.status!==404||error.code!=='room_not_found')throw error;
   if(!await joinPreviousGolfRoom(code,player,mpStorage()))throw error;
   const page=new URL(previousGolfPage(mpStorage()),location.href);page.search=location.search;
   location.replace(page.href);
  }
 });
};
$('mp-start').onclick=()=>{wakeAudio();void doMultiplayer(()=>mp.send('start'));};
$('mp-leave').onclick=()=>void leaveMultiplayer();
$('mp-back').onclick=()=>{
 if(inMatch())ui['main-menu'].close();
 else if(mp.connected||mpState)void leaveMultiplayer();
 else menuPanel('home');
};
$('mp-copy').onclick=async()=>{
 if(!mpState)return;
 try{await navigator.clipboard.writeText(mpState.code);mpError='Lobby code copied.';}
 catch{mpError='Share this lobby code: '+mpState.code;}
 drawMultiplayer();
};
for(const button of document.querySelectorAll('[data-menu-back]'))button.onclick=()=>{if(inMatch())ui['main-menu'].close();else menuPanel(button.closest('#menu-panel-courses')?coursePickerOrigin:'home');};
$('menu-edit-golfer').onclick=ui['menu-workshop'].onclick=()=>{
 if(!playerName.requireName())return;
 ui['main-menu'].close();showBuild('menu');
};
ui.balance.onclick=()=>{skills={power:13,control:13,curve:12,spin:12};paintBuild();};
ui['robot-form'].onsubmit=e=>{
 e.preventDefault();if(!validBuild(skills)||!render)return;
 if(workshopOrigin==='multiplayer'||!workshopStartsRound||introPlayed)wakeAudio();
 profile={skills:{...skills},parts:parts.map(p=>({...p}))};
 if(progressSave&&Object.hasOwn(progressSave,'golfer')){
  progressSave={...progressSave,golfer:profile};save('career',progressSave);
 }else save('player',profile);
 if(workshopOrigin==='multiplayer'){
  const action=mpSetup;mpSetup=null;
  ui.build.close();showMenu('panel-multiplayer');if(action)void doMultiplayer(action,true);
 }else{
  if(progressSave?.rebuild){progressSave={...progressSave,rebuild:false};saveCareer(checkpoint);}
  if(workshopStartsRound){workshopOrigin='round';ui.build.close();void startSoloRound();}
  else{ui.build.close();if(phase==='plan')adjust();}
 }
};
function sizeMap(){
 const w=Math.round(ui.map.clientWidth),h=Math.round(ui.map.clientHeight);
 if(w<80||h<80)return;
 if(ui.map.width!==w||ui.map.height!==h){ui.map.width=w;ui.map.height=h;updateMap();}
}
new ResizeObserver(sizeMap).observe(ui.map);
options();updateSound();
if(surveyRequest&&!draftMulti)ui['menu-multiplayer'].hidden=true;
ui.sound.onclick=()=>{
 muted=!muted;audio.mute(muted);save('mute',muted);updateSound();
 if(!muted)wakeAudio();else quietCommentary();
};
volumeInput.oninput=()=>{
 volume=normalizeVolume(volumeInput.valueAsNumber/100);applyVolume();save('volume',volume);
};
ui.fullscreen.hidden=!document.documentElement.requestFullscreen||!document.fullscreenEnabled;
ui.fullscreen.onclick=async()=>{
 try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}
 catch(e){ui.fullscreen.title='Fullscreen is not available in this browser.';}
};
document.addEventListener('fullscreenchange',()=>ui.fullscreen.setAttribute('aria-pressed',String(Boolean(document.fullscreenElement))));
$('menu-player-value').textContent=playerName.getName()??'Set your name';
drawHoleCard();drawRoundScore();enter('setup');showMenu();
if(playerName.requireName()&&(!surveyRequest||draftMulti)){mpResuming=mp.resume();if(mpResuming)showMenu('panel-multiplayer');}
startGameLoop(update);

// The update will retain the saved mute setting. Some browsers also retain
// permission to play; others will resume on the first input in the new page.
const currentBuild=document.querySelector('meta[name=agm-build]')?.content;
if(!muted&&new URLSearchParams(location.search).get('build')===currentBuild)wakeAudio();

mountBuildUpdate({
 button:$('update-game'),status:$('update-status'),menuButton:$('menu-update'),menuStatus:$('menu-update-status'),current:currentBuild,
 canReload:()=>!startingCareer&&!$('confirm-new-career').open&&!['swing','flight'].includes(phase)&&mpState?.phase!=='replay',
 askReload:()=>{
  if(!mp.connected)return true;
  const dialog=$('confirm-update');
  return new Promise(resolve=>{
   dialog.returnValue='cancel';
   dialog.addEventListener('close',()=>resolve(dialog.returnValue==='reload'),{once:true});
   dialog.showModal();
  });
 },
});
