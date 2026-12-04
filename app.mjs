import {mountBuildUpdate} from './build-update.mjs';
import {tee,pin,height,surface,currentHole,selectHole,holes} from './course.mjs';
import {skillNames,validBuild,maxCarry,limitTarget,pathPoint,simulate,MOTION_FPS,MOTION_BALL_RADIUS,PHYSICAL_BALL_RADIUS} from './golf.mjs?v=bag2';
import {view3d} from './view3d.mjs?v=bag2';
import {starterClubs,starterBag,clubBrands,shopClubs,clubById,starterClubIndex,normalizeBag,clubSummary} from './equipment.mjs';
import {forecastShot} from './shot-forecast.mjs';
import {robotStudio} from './robot-studio.mjs';
import {planner} from './planner.mjs?v=mapzoom1';
import {SWING_IMPACT,SWING_SIDE,CLUB_PICKUP_MS,swingAnimation,bagCameraFocus} from './robot3d.mjs?v=bag2';
import {createGolfAudio} from './audio.mjs';
import {ballRotationTrack,interpolatedBallRotation,STILL_BALL} from './ball3d.mjs';

import {holeResult,roundTotal,scoreLabel,ROUND_OPTIONS,validCheckpoint} from './round.mjs';
import {weatherAt,windRead,windOnHole} from './weather.mjs';
import {playerNameSetup} from './player-name.mjs';
import {createMultiplayer,multiplayerEndpoint} from './multiplayer-client.mjs?v=ownbag2';

const $=id=>document.getElementById(id);
const ui=Object.fromEntries(['scene','map','view-label','scene-title','scene-detail','skip-fly','replay-fly','fatal','weather-bar','map-weather','weather-text','open-build','club','curve','spin','curve-value','spin-value','yards','lie','swing','strokes','build','close-build','portrait','parts','skills','steps-left','balance','robot-form','start','result','rating','result-line','purse','again','shot-planner','fullscreen','sound','green-tools','zoom-in','zoom-out','zoom-fit','zoom-value','putt-tools','pace','pace-value','green-read','aim-legend','rest-legend','aim-hint','main-menu','open-menu','menu-home','menu-single','menu-multiplayer','menu-shop','menu-skills','menu-panel-multiplayer','menu-panel-shop','menu-panel-skills','menu-workshop','menu-close','hole-card','hole-par','hole-length','hole-icon','hole-sketch','round-score','result-kicker'].map(id=>[id,$(id)]));
const cl=(n,a,b)=>Math.max(a,Math.min(n,b)), distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const lieNames={tee:'Tee',fairway:'Fairway',green:'Green',rough:'Rough',heavy:'Deep rough',sand:'Bunker',gravel:'Path / hardpan',water:'Water',out:'Out of bounds'};
const skillLabels={power:'Power',control:'Control',curve:'Curve',spin:'Spin'};
const partLabels=['Head','Arms','Torso','Legs'];
const defaultParts=[{model:8,color:'#101820'},{model:17,color:'#17232a'},{model:3,color:'#dbe3e6'},{model:11,color:'#293641'}];
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('agm.'+key))??fallback;}catch{return fallback;}};
const save=(key,value)=>{try{localStorage.setItem('agm.'+key,JSON.stringify(value));}catch{/* private mode */}};
let profile=read('player',null);
if(profile&&(!validBuild(profile.skills??{})||!Array.isArray(profile.parts)||profile.parts.length!==4||profile.parts.some(x=>!Number.isInteger(x?.model)||x.model<0||x.model>49||!/^#[0-9a-f]{6}$/i.test(x.color))))profile=null;
let parts,skills,from=[...tee],target=[...tee],aim=[...pin],strokes=0;
let season=0,weatherStart=0,lastWeather=-Infinity,weather=weatherAt(0,0);
const readWeather=now=>windOnHole(weatherAt(season,(now-weatherStart)/1000),currentHole.bearing);
let phase='setup',phaseTime=performance.now(),shot,shotStart,render,snapshot=null,drag=null,lastFrame=0;
let roundLength=18;
let progressSave=read('career',null);
let checkpoint=profile&&validCheckpoint(progressSave?.round,holes)?progressSave.round:null;
let results=[],roundStarted=false,workshopOrigin='round',workshopStartsRound=false;
let activeSwing=null,lastDistance=-1,viewMemory=null;
let mpState=null,mpSelf=null,mpReplay=null,mpPlanKey='',mpBusy=false,mpOnline=false,mpJoining=false,mpSetup=null,mpError='',mpNetwork='';
let mpResuming=false,mpSeenTurn=0,mpClockTick=-1;
const inMatch=()=>Boolean(mpState&&mpState.phase!=='lobby');
const mySkills=()=>inMatch()?mpSelf?.skills:careerSkills();
const playerName=playerNameSetup({onName:name=>{
 $('menu-player-value').textContent=name;
 if(!mp.connected&&!mpState){mpResuming=mp.resume();if(mpResuming)showMenu('panel-multiplayer');}
}});
const mpStorage=()=>{try{return sessionStorage;}catch{return undefined;}};
const mp=createMultiplayer({base:multiplayerEndpoint(location),storage:mpStorage(),onState:syncMultiplayer,onStatus:(message,online)=>{
 const changed=message!==mpNetwork||online!==mpOnline;
 mpNetwork=message;mpOnline=online;
 if(changed){drawMultiplayer();rangeUpdate();}
}});
const numberLabel=()=>String(currentHole.number).padStart(2,'0');
const money=n=>n.toLocaleString('en-GB')+' SEK';
function cash(){
 const n=Number(progressSave?.bank??read('bank',0));return Number.isFinite(n)&&n>=0?n:0;
}
function saveCareer(round,bank=cash(),equipment=progressSave?.equipment,upgrades=progressSave?.upgrades){
 progressSave={bank,round,equipment,upgrades};save('career',progressSave);checkpoint=round;
}
function saveStroke(number=currentHole.number,ball=from,count=strokes,bank=cash()){
 saveCareer({number,ball,count,results,length:roundLength,season,elapsed:Math.max(0,performance.now()-weatherStart)},bank);
}
function resumeRound(){
 const saved=checkpoint;
 roundStarted=true;roundLength=saved.length;results=saved.results;season=saved.season;
 weatherStart=performance.now()-saved.elapsed;lastWeather=weatherStart;
 wakeAudio();startHole(saved.number,false);
 from=[...saved.ball];strokes=saved.count;target=from.slice();
 if(strokes)ready(performance.now());
}
function drawHoleCard(){
 ui['hole-card'].replaceChildren(numberLabel()+' ',Object.assign(document.createElement('small'),{textContent:currentHole.name}));
 ui['hole-par'].textContent=currentHole.par;
 ui['hole-length'].replaceChildren(currentHole.length+' ',Object.assign(document.createElement('small'),{textContent:'m'}));
 ui['hole-icon'].textContent=numberLabel();
 $('map-north').style.transform='rotate('+(-(currentHole.bearing??0))+'deg)';
 $('terrain-source').textContent=currentHole.number===2?'Modelled links terrain':'Scottish LiDAR terrain';
 ui['hole-sketch'].textContent=numberLabel()+' / COURSE SKETCH';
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
 if(!profile)return null;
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
const playerBag=p=>Array.isArray(p?.bag)&&p.bag.length===starterClubs.length?p.bag.map((id,i)=>clubById(id)??starterClubs[i]):starterClubs;
const availableClubs=()=>inMatch()?playerBag(mpSelf):soloBag;
function plannerClubs(){
 const current=ui.club.value,list=availableClubs();
 const entries=starterBag.map(id=>list.findIndex(c=>c.slot===clubById(id).slot));
 ui.club.replaceChildren(...entries.filter(i=>i>=0).map(i=>new Option(list[i].label??list[i].name,i)));
 ui.club.value=list[Number(current)]?current||'0':'0';
}
function renderShop(){
 const brand=$('shop-brand'),slot=$('shop-slot'),list=$('shop-list');
 if(!brand.options.length){
  brand.replaceChildren(...clubBrands.map(b=>new Option(b.name,b.id)));
  slot.replaceChildren(new Option('All types',''),...starterBag.map(id=>new Option(clubById(id).name,clubById(id).slot)));
 }
 const owned=ownedClubs(),equipped=new Set(soloBag.map(c=>c.id)),bank=cash();
 $('menu-balance').value=money(bank);
 const products=shopClubs.filter(c=>(!slot.value||c.slot===slot.value)&&c.brandId===brand.value);
 const selectedBrand=clubBrands.find(b=>b.id===brand.value);
 const intro=document.createElement('p');intro.textContent=selectedBrand?.description??'';
 list.replaceChildren(intro,...products.map(c=>{
  const card=document.createElement('section'),info=document.createElement('div'),name=document.createElement('strong'),stats=document.createElement('p'),button=document.createElement('button');
  card.className='shop-club-card';name.textContent=c.label;
  stats.textContent=clubSummary(c).join(' · ');
  button.type='button';button.className='mp-secondary';
  const has=owned.has(c.id);
  button.textContent=equipped.has(c.id)?'Equipped':has?'Equip':'Buy · '+money(c.price);
  button.disabled=equipped.has(c.id)||!has&&bank<c.price;
  button.onclick=()=>equipClub(c.id);
  info.append(name,stats);card.append(info,button);return card;
 }));
 const changed=soloBag.filter(c=>c.price);
 if(changed.length){
  const button=document.createElement('button');button.type='button';button.className='mp-secondary';button.textContent='Equip all starter clubs';
  button.onclick=()=>{saveCareer(checkpoint,cash(),{owned:[...ownedClubs()],bag:starterBag});soloBag=equippedClubs();plannerClubs();$('shop-status').textContent='Starter bag equipped.';renderShop();};
  list.append(button);
 }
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
const zoomLevels=[.5,.75,1,1.5,2.25,3.4,5.1,7.6],fitZoom=2;
let zoomIndex=fitZoom,zoomCentre=null,lastWheel=0;
let muted=Boolean(read('mute',false));
const audio=createGolfAudio();
audio.mute(muted);
function wakeAudio(){audio.unlock();audio.weather(weather);}
function updateSound(){
 ui.sound.textContent=muted?'Sound off':'Sound on';
 ui.sound.setAttribute('aria-label',muted?'Unmute sound':'Mute sound');
 ui.sound.setAttribute('aria-pressed',String(muted));
}
const plan=planner(ui.map);
try{render=view3d(ui.scene);}catch(e){ui.fatal.hidden=false;ui.fatal.textContent=e.message;}
function options(){
 plannerClubs();
 ui.parts.textContent='';
 for(let i=0;i<4;i++){
   const line=document.createElement('div');line.className='part-line';
   const label=document.createElement('label');label.htmlFor='part-'+i;label.textContent=partLabels[i];
   const s=document.createElement('select');s.id=label.htmlFor;s.setAttribute('aria-label',partLabels[i]+' model');
   for(let j=0;j<50;j++)s.add(new Option(String(j+1).padStart(2,'0'),j));
   const c=document.createElement('input');c.type='color';c.id='color-'+i;c.setAttribute('aria-label',partLabels[i]+' colour');
   s.addEventListener('change',()=>{parts[i].model=Number(s.value);paintBuild();});
   c.addEventListener('input',()=>{parts[i].color=c.value;paintBuild();});
   line.append(label,s,c);ui.parts.append(line);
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
let paintStudio;
function paintBuild(){
 for(let i=0;i<4;i++){$('part-'+i).value=parts[i].model;$('color-'+i).value=parts[i].color;}
 const remaining=50-used();
 for(const k of skillNames){
  $('skill-'+k).value=pct(skills[k]);$('minus-'+k).disabled=skills[k]===0;$('plus-'+k).disabled=remaining===0;
 }
 ui['steps-left'].textContent=remaining+' / 50 points left';ui.start.disabled=remaining!==0||!render;
 if(paintStudio===undefined){
  try{paintStudio=robotStudio(ui.portrait);}
  catch{paintStudio=null;ui.portrait.hidden=true;}
 }
 paintStudio?.(parts);

}
function showBuild(origin='round',startsRound=false){
 workshopOrigin=origin;workshopStartsRound=startsRound;
 parts=profile?.parts.map(p=>({...p}))??defaultParts.map(p=>({...p}));
 skills=profile?{...profile.skills}:{power:0,control:0,curve:0,spin:0};
 ui['close-build'].hidden=false;
 ui.start.firstChild.textContent=startsRound?'Start round ':'Save robot ';
 paintBuild();ui.build.showModal();syncPlanner();
}
const club=()=>availableClubs()[Number(ui.club.value)]||availableClubs()[0];
const curve=()=>club().loft?Number(ui.curve.value):0;
const spin=()=>club().loft?Number(ui.spin.value):0;
const pace=()=>club().loft?1:Number(ui.pace.value)/100;
const minStroke=()=>club().loft?.38:.018;
const greenMap=()=>surface(...from)==='green'||!club().loft&&distance(from,pin)<35;
function changeZoom(index,anchor){
 index=cl(index,0,zoomLevels.length-1);
 if(phase!=='plan'||index===zoomIndex&&anchor)return;
 if(index===fitZoom&&!anchor)zoomCentre=null;
 else{
  const c=plan.inverse([ui.map.width/2,ui.map.height/2]),ratio=zoomLevels[zoomIndex]/zoomLevels[index];
  const focus=anchor??(distance(from,target)>=minStroke()?target:greenMap()?pin:from);
  zoomCentre=anchor?focus.map((v,i)=>v+(c[i]-v)*ratio):index>zoomIndex?focus:c;
 }
 zoomIndex=index;rangeUpdate();updateMap();
}
let forecastTimer,forecastAbort,lastForecastAt=-Infinity;
function queueForecast(edit=true){
 const out=$('shot-forecast'),can=phase==='plan'&&!ui['shot-planner'].hidden&&Boolean(mySkills())&&distance(from,target)>=minStroke();
 out.hidden=!can;
 if(!edit&&can&&(out.getAttribute('aria-busy')==='true'||performance.now()-lastForecastAt<2800))return;
 clearTimeout(forecastTimer);forecastAbort?.abort();
 if(!can){out.setAttribute('aria-busy','false');out.value='';return;}
 const spec={from:[...from],target:[...target],club:club(),curve:curve(),spin:spin(),pace:pace(),skills:mySkills(),weather};
 const hole=currentHole.number;
 const ctl=new AbortController();forecastAbort=ctl;
 if(!out.textContent)out.textContent='Estimating shot success…';
 out.setAttribute('aria-busy','true');
 forecastTimer=setTimeout(async()=>{
  try{
   const r=await forecastShot(spec,{hole,signal:ctl.signal});
   if(ctl.signal.aborted)return;
   const pct=v=>v===0?'≤1%':v===100?'≥99%':v+'%';
   const tolerance=r.tolerance?.toLocaleString('en-GB',{maximumFractionDigits:r.tolerance>=1?1:2});
   const label=r.kind==='landing'?'Land within '+tolerance+' m of aim':r.kind==='cup'?'Hole this putt':'Finish within '+tolerance+' m of aim';
   lastForecastAt=performance.now();
   out.value=label+' · '+pct(r.chance)+(r.kind==='leave'?' · Cup '+pct(r.cupChance):'');
   out.title='Estimate from simulated shots with the current club, skills, lie and weather. It is not a guarantee.';
   out.setAttribute('aria-busy','false');
  }catch(error){if(!ctl.signal.aborted){out.value='Shot estimate unavailable';out.setAttribute('aria-busy','false');}}
 },140);
}
const max=()=>maxCarry(from,club(),mySkills()??{power:0},weather,curve());
function rangeUpdate(){
 const isPlan=phase==='plan',canSpin=Boolean(club().loft);
 for(const id of ['club','open-build','replay-fly'])ui[id].disabled=!isPlan;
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
 ui['zoom-in'].disabled=zoomIndex===zoomLevels.length-1;
 ui['zoom-value'].value=zoomLevels[zoomIndex]+'×';
 ui['aim-legend'].textContent=canSpin?'Aim point':'Putt aim';
 ui['rest-legend'].hidden=!canSpin||!snapshot?.preview;
 ui['green-read'].textContent=greenMap()?'Arrows point downhill. Adjust aim and pace for the break.':'Select a line on the map and adjust the pace.';
 ui.map.setAttribute('aria-label',greenMap()?'Green map. CUP marks the hole or points to it off the map. Click or tap to aim. Use arrow keys to fine-tune or scroll to zoom.':'Course map. Click or tap to aim. Use the arrow keys to fine-tune or scroll to zoom.');
 ui.swing.disabled=!isPlan||!render||distance(from,target)<minStroke()||inMatch()&&(!mpOnline||mpBusy||mpSelf?.submitted);
 const c=curve(),s=spin();
 ui['curve-value'].value=c===0?'Straight':(c<0?'Draw ':'Fade ')+Math.abs(c);
 ui['spin-value'].value=s===0?'Neutral':(s<0?'Topspin ':'Backspin ')+Math.abs(s);
 const reach=distance(from,target),hasAim=reach>=minStroke(),{speed,arrow}=windRead(weather);
 const state=weather.rain>.7?'Rain':weather.rain>.12?'Light rain':weather.wet>.35?'Wet turf':'Dry';
 ui['weather-text'].textContent=arrow+' '+speed.toFixed(1)+' m/s · '+state;
 const [dx,dz]=(hasAim?target:pin).map((v,i)=>v-from[i]);
 const d=Math.hypot(dx,dz)||1,forward=(weather.side*dx+weather.tail*dz)/d,across=(weather.side*dz-weather.tail*dx)/d;
 const head=Math.abs(forward)<.8?'':Math.abs(forward).toFixed(1)+(forward>0?' tailwind':' headwind');
 const side=Math.abs(across)<.8?'':Math.abs(across).toFixed(1)+(across>0?' to the right':' to the left');
 const components=[head,side].filter(Boolean).join(' · ');
 ui['map-weather'].textContent=arrow+' '+speed.toFixed(1)+' m/s'+(components?' · '+components:'')+' · '+state;
 ui['aim-hint'].textContent=hasAim
   ?(canSpin?'Solid: your aim. Dashed: estimated flight and rollout.':'Read the downhill arrows and set your pace.')
   :(canSpin?'Choose where to aim on the map.':'Choose an aim point on the green.');
 const estimate=snapshot?.preview;
 ui.yards.textContent=!hasAim?'No aim set':canSpin
   ?'Aim '+reach.toFixed(1)+' m'+(estimate?' · carry ≈ '+distance(from,estimate.landing).toFixed(1)+' m':'')
   :'Putt '+reach.toFixed(2)+' m';
 ui.lie.textContent=lieNames[surface(...from)]+' · to the pin '+distance(from,pin).toLocaleString('en-GB',{maximumFractionDigits:1})+' m';
 ui.strokes.textContent=strokes;
}
function updateMap(){
 if(ui['shot-planner'].hidden)return;
 const green=greenMap(),putting=!club().loft;
 plan.draw({from,target,max:max(),curve:curve(),shot:putting?null:snapshot?.preview,hasAim:distance(from,target)>=minStroke(),enabled:true,green,putting,
   zoomLevel:zoomLevels[zoomIndex],centre:zoomCentre});
}
function adjust(raw=target,edit=true){
 target=limitTarget(from,raw,max());
 if(mySkills()&&phase==='plan')snapshot=club().loft&&distance(from,target)>=minStroke()?{preview:simulate({from,target,club:club(),curve:curve(),spin:spin(),skills:mySkills(),weather})}:null;
 rangeUpdate();updateMap();queueForecast(edit);
}
function chooseAtBall(){
 plannerClubs();
 zoomIndex=fitZoom;zoomCentre=null;ui.pace.value=100;
 const dist=distance(from,pin), lie=surface(...from);
 let i=lie==='green'?4:dist<60?3:dist<105?2:dist<175?1:0;
 ui.curve.value=0;ui.spin.value=0;
 if(lie==='sand')i=3;
 i=availableClubs().findIndex(c=>c.slot===['driver','iron-5','wedge-pw','wedge-sw','putter'][i]);
 ui.club.value=i;
 // A starter club saves clicks, but the game never supplies a landing target.
 adjust(from);
}
function syncPlanner(){
 const show=phase==='plan'&&!ui.build.open&&!ui.result.open&&!ui['main-menu'].open;
 ui['shot-planner'].hidden=!show;
 if(!show)drag=null;
 queueForecast();
}
function enter(p,t=performance.now()){
 const fromPhase=phase;
 phase=p;phaseTime=t;
 document.body.dataset.state=p;
 if(fromPhase==='fly'||p==='fly'||p==='setup'||p==='finished')viewMemory=null;
 syncPlanner();
 ui['skip-fly'].hidden=p!=='fly';
 ui['view-label'].textContent={setup:'01 / COURSE VIEW',fly:'01 / FLYOVER',plan:'02 / AT THE BALL',swing:'03 / ROBOT SWING',flight:'04 / BALL CAM',waiting:'MULTIPLAYER',finished:'05 / SCORE'}[p];
 rangeUpdate();updateMap();
}
function startFly(){
 ui['scene-title'].textContent=currentHole.name;
 ui['scene-detail'].textContent='Old Course · Hole '+currentHole.number+' of '+roundLength+' · Par '+currentHole.par;
 enter('fly');
}
function startHole(number,persist=true){
 if(number!==currentHole.number){selectHole(number);render?.setCourse();}
 weather=readWeather(performance.now());audio.weather(weather);
 from=[...tee];strokes=0;shot=null;activeSwing=null;snapshot=null;
 target=from.slice();
 zoomIndex=fitZoom;zoomCentre=null;ui.club.value=0;ui.curve.value=0;ui.spin.value=0;ui.pace.value=100;
 if(persist)saveStroke();
 drawHoleCard();drawRoundScore();startFly();
}
function startRound(){
 results=[];roundStarted=true;season=crypto.getRandomValues(new Uint32Array(1))[0];
 weatherStart=performance.now();lastWeather=weatherStart;weather=weatherAt(season,0);
 wakeAudio();startHole(1);
}
const menuSections=['home','panel-multiplayer','panel-shop','panel-skills'];
let menuReturn='single';
function menuPanel(panel){
 for(const section of menuSections)ui['menu-'+section].hidden=section!==panel;
 if(panel==='panel-shop')renderShop();
 if(panel==='panel-skills')renderTraining();
 if(ui['main-menu'].open){
  const focus=panel==='home'?ui['menu-'+menuReturn]:ui['menu-'+panel].querySelector('[data-menu-back]');
  focus?.focus();
 }
}
function showMenu(panel=mp.connected||mpState?'panel-multiplayer':'home'){
 menuReturn=panel==='panel-multiplayer'?'multiplayer':'single';menuPanel(panel);
 ui['menu-close'].hidden=!roundStarted&&!mpState;
 $('menu-player-name').disabled=mp.connected;
 drawMultiplayer();
 ui['menu-single'].querySelector('small')?.replaceChildren(roundStarted||checkpoint?'Resume hole '+(roundStarted?currentHole.number:checkpoint.number)+' of '+(roundStarted?roundLength:checkpoint.length):'Play the Old Course');
 $('round-setup').hidden=roundStarted||Boolean(checkpoint);
 $('new-round').hidden=!checkpoint;
 if(!ui['main-menu'].open)ui['main-menu'].showModal();
 syncPlanner();
}
function namedPlayer(){
 return {name:playerName.getName(),parts:profile.parts,skills:profile.skills,bag:soloBag.map(c=>c.id)};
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
async function leaveMultiplayer(){
 if(inMatch()&&mpState.phase!=='finished'&&!window.confirm('Leave this multiplayer round?'))return;
 try{await mp.leave();}catch{}
}
function totalMP(p){
 const rounds=Array.isArray(p?.score)?p.score:[];
 return {strokes:rounds.reduce((n,x)=>n+(x??0),0),par:rounds.reduce((n,x,i)=>n+(x==null?0:holes[i]?.par??0),0)};
}
function displayMPPlayers(node,roster){
 const items=mpState?.players??[];
 const rows=items.map(p=>{
  const li=document.createElement('li'),n=document.createElement('strong'),meta=document.createElement('small');
  n.dir='auto';n.textContent=p.name+(p.id===mpSelf?.id?' (you)':'');
  if(roster){
   const {strokes,par}=totalMP(p);
   meta.textContent=(strokes?scoreLabel(strokes-par)+' · ':'')+(p.active===false?'Left':p.connected===false?'Offline':p.done?'Holed':mpState.phase==='planning'?(p.submitted?'Locked':'Planning'):p.ready?'Ready':'Watching');
  }else meta.textContent=[p.id===mpState.hostId?'Host':'',p.active===false?'Left':p.connected===false?'Offline':''].filter(Boolean).join(' · ');
  li.append(n,meta);return li;
 });
 const sig=JSON.stringify(rows.map(n=>n.textContent));
 if(node.dataset.sig!==sig){node.replaceChildren(...rows);node.dataset.sig=sig;}
}
function drawMultiplayer(){
 const has=Boolean(mpState),match=inMatch();
 $('mp-entry').hidden=has;
 $('mp-lobby').hidden=!has;
 $('mp-hud').hidden=!match;
 $('mp-lobby-code').textContent=mpState?.code??'';
 $('mp-start').hidden=mpState?.phase!=='lobby'||mpState.hostId!==mpSelf?.id;
 $('mp-start').disabled=!mpState?.canStart||!mpOnline||mpBusy;
 $('mp-create').disabled=mpBusy||mpJoining||mpResuming;
 $('mp-join').disabled=mpBusy||mpJoining||mpResuming;
 $('mp-status').textContent=mpError||mpNetwork||(mpJoining?'Connecting…':mpResuming?'Reconnecting to your lobby…':has&&!match?'Share the code. The host can start with two or more players.':'');
 $('mp-turn-status').textContent=mpNetwork||mpError||(match?(mpState.phase==='finished'?'Round complete':mpState.phase==='replay'?'Replay · Turn '+mpState.turn:'Turn '+mpState.turn+' · '+(mpSelf?.done?'You holed out':mpSelf?.submitted?'Shot locked':'Plan your shot')):'');
 $('menu-player-name').disabled=mp.connected;
 ui['menu-single'].disabled=has;
 ui['menu-skills'].disabled=match;
 displayMPPlayers($('mp-players'),false);
 displayMPPlayers($('mp-roster'),true);
}
function multiplayerWait(title,detail,t){
 enter('waiting',t);
 ui['scene-title'].textContent=title;
 ui['scene-detail'].textContent=detail;
}
function applyPlanning(t=performance.now()){
 if(mpState?.phase!=='planning')return;
 from=mpSelf.ball.slice();
 strokes=mpSelf.strokes;target=from.slice();
 if(mpSelf.active===false){multiplayerWait('Spectating','Your playing slot is no longer active.',t);return;}
 if(mpSelf.done||mpSelf.submitted){
  multiplayerWait(mpSelf.done?'Holed out':'Shot locked','Waiting for the other players.',t);return;
 }
 enter('plan',t);chooseAtBall();
 ui['scene-title'].textContent='Plan your shot';
 ui['scene-detail'].textContent=mpSelf.name+' · Lock in when you are ready.';
}
function switchMultiplayerHole(number){
 if(currentHole.number!==number){selectHole(number);render?.setCourse();}
 from=mpSelf.ball.slice();strokes=mpSelf.strokes;
 target=from.slice();aim=pin.slice();activeSwing=null;shot=null;snapshot=null;
 zoomIndex=fitZoom;zoomCentre=null;viewMemory=null;
 drawHoleCard();
}
function watchNext(){
 if(!mpReplay||mpReplay.turn!==mpState?.turn||mpState.phase!=='replay')return;
 mpReplay.at=Infinity;
 const r=mpReplay.queue[mpReplay.index++];
 if(!r){
  mpReplay.player=null;mpReplay.current=null;from=mpSelf.ball.slice();target=from.slice();strokes=mpSelf.strokes;
  multiplayerWait('Replay complete','Waiting for everyone to finish watching.');
  acknowledgeReplay();return;
 }
 const p=mpState.players.find(p=>p.id===r.playerId);
 const selected=p&&clubById(r.clubId);
 if(!selected||p.bag?.[r.club]!==r.clubId){mpReplay.at=performance.now();return;}
 mpReplay.player=p;mpReplay.current=r;from=r.from.slice();target=r.target.slice();weather=r.weather;
 audio.weather(weather);
 beginSwing({from,target,club:selected,curve:r.curve,spin:r.spin,pace:r.pace,skills:p.skills,weather,seed:r.seed},'Watching '+p.name);
}
function acknowledgeReplay(){
 if(!mpReplay||mpReplay.sent||mpSelf.ready||mpSelf.active===false)return;
 const replay=mpReplay;replay.sent=true;
 mp.send('ready',{turn:replay.turn}).catch(()=>{
  if(mpReplay===replay)setTimeout(()=>{if(mpReplay===replay){replay.sent=false;acknowledgeReplay();}},1600);
 });
}
function multiplayerResult(){
 const par=holes.slice(0,mpState.length).reduce((n,h)=>n+h.par,0);
 const theScore=totalMP(mpSelf),board=$('scorecard-body'),table=document.createElement('table');
 const heading=table.createTHead().insertRow();
 for(const x of ['Player','Holes','Strokes','Score']){const c=document.createElement('th');c.scope='col';c.textContent=x;heading.append(c);}
 const ranked=mpState.players.map(p=>({p,...totalMP(p)})).sort((a,b)=>(b.p.active!==false)-(a.p.active!==false)||(a.strokes-a.par)-(b.strokes-b.par));
 const body=table.createTBody();
 for(const {p,strokes,par} of ranked){
  const r=body.insertRow(),name=document.createElement('th');
  name.scope='row';name.dir='auto';name.textContent=p.name;r.append(name);
  for(const x of [p.score?.filter(x=>x!=null).length??0,strokes,p.active===false?'Left':scoreLabel(strokes-par)])r.insertCell().textContent=x;
 }
 board.replaceChildren(table);$('scorecard').open=true;mpReplay=null;
 ui['result-kicker'].textContent='OLD COURSE · MULTIPLAYER';
 ui.rating.textContent=mpState.finishedReason==='round_complete'?'Round complete.':'Round ended.';
 ui['result-line'].textContent=mpSelf.name+' · '+theScore.strokes+' strokes · '+scoreLabel(theScore.strokes-theScore.par);
 ui.purse.textContent='Par '+par+' · Lobby '+mpState.code;
 ui.again.firstChild.textContent='Back to multiplayer ';
 ui['main-menu'].close();enter('finished');
 if(!ui.result.open)ui.result.showModal();
}
function syncMultiplayer(state,id){
 const wasMatch=inMatch();
 mpState=state;mpSelf=state?.players.find(p=>p.id===id)??null;mpResuming=false;
 if(!state||!mpSelf){
  mpState=null;mpSelf=null;mpReplay=null;mpSeenTurn=0;mpPlanKey='';
  if(wasMatch){
   if(ui.result.open)ui.result.close();
   if(currentHole.number!==1){selectHole(1);render?.setCourse();}from=[...tee];target=[...tee];activeSwing=null;shot=null;
   enter('setup');drawHoleCard();drawRoundScore();
  }
  showMenu('panel-multiplayer');return;
 }
 if(state.phase==='lobby'){if(!ui['main-menu'].open)showMenu('panel-multiplayer');drawMultiplayer();return;}
 roundStarted=false;roundLength=state.length;
 const holeChanged=!wasMatch||currentHole.number!==state.hole;
 if(state.weather){weather=state.weather;audio.weather(weather);}
 if(holeChanged){switchMultiplayerHole(state.hole);startFly();}
 const score=totalMP(mpSelf);
 ui['round-score'].textContent=score.strokes?scoreLabel(score.strokes-score.par):'—';
 ui['round-score'].title='Completed holes in this multiplayer round';
 drawMultiplayer();
 if(state.phase==='finished'){if(!ui.result.open)multiplayerResult();return;}
 if(!wasMatch&&ui['main-menu'].open)ui['main-menu'].close();
 if(state.phase==='replay'){
  if(mpSelf.ready){mpSeenTurn=state.turn;multiplayerWait('Replay complete','Waiting for the other players.');return;}
  if(mpSeenTurn!==state.turn){
   mpSeenTurn=state.turn;mpReplay={turn:state.turn,queue:state.shots??[],index:0,at:Infinity};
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
  }else rangeUpdate();
 }
}
function ready(t){
 if(inMatch()){applyPlanning(t);return;}
 enter('plan',t);
 if(distance(target,from)<1e-8)chooseAtBall();else adjust();
 ui['scene-title'].textContent='Plan your shot';
 ui['scene-detail'].textContent=club().loft?'Click the map to aim. Drag the line to shape the shot.':'Read the green, then choose a line and pace.';
}
function beginSwing(spec,label){
 aim=spec.target.slice();shotStart=spec.from.slice();
 shot=simulate(spec);
 const type=spec.club.loft?'full':'putt';
 wakeAudio();audio.cue('servo');
 enter('swing');
 const pickupDuration=CLUB_PICKUP_MS;
 activeSwing={type,club:spec.club.name,selectedClub:spec.club,animation:swingAnimation(spec),pickupStart:phaseTime,pickupDuration,
   duration:type==='putt'?1500:2450,start:phaseTime+pickupDuration,whoosh:false,
   nextEvent:0,rotation:ballRotationTrack(shot.frames,spec.spin,PHYSICAL_BALL_RADIUS),heading:null};
 lastDistance=-1;
 ui['scene-title'].textContent=label;
 ui['scene-detail'].textContent=(pickupDuration?'Selecting ':'')+(spec.club.label??spec.club.name)+(pickupDuration?'':' · Executing planned shot');
}
function lock(){
 if(phase!=='plan'||!render||distance(from,target)<minStroke())return;
 if(inMatch()){
  if(!mpBusy&&mpOnline&&!mpSelf?.submitted)void doMultiplayer(()=>mp.send('shot',{turn:mpState.turn,club:Number(ui.club.value),target:[...target],curve:curve(),spin:spin(),pace:pace()}));
  return;
 }
 strokes++;
 beginSwing({from,target,club:club(),curve:curve(),spin:spin(),skills:careerSkills(),weather,pace:pace(),seed:(season%100003)+currentHole.number*1021+strokes+23},'Stroke '+strokes);
}
function drawScorecard(final){
 const body=$('scorecard-body'),table=document.createElement('table');
 const header=table.createTHead().insertRow();
 for(const name of ['Hole','Par','Strokes','Score']){
  const cell=document.createElement('th');cell.scope='col';cell.textContent=name;header.append(cell);
 }
 const rows=table.createTBody();
 for(const {number,name,par} of holes.slice(0,roundLength)){
  const result=results[number-1],row=rows.insertRow(),title=document.createElement('th');
  title.scope='row';title.textContent=number+' · '+name;row.append(title);
  row.classList.toggle('unplayed',!result);
  for(const v of [par,result?.strokes??'–',result?scoreLabel(result.score):'–'])row.insertCell().textContent=v;
 }
 body.replaceChildren(table);$('scorecard').open=final;
}
function finish(t){
 if(inMatch()&&mpReplay?.current){
  const r=mpReplay.current;
  from=r.end.slice();target=from.slice();activeSwing=null;
  enter('waiting',t);
  ui['scene-title'].textContent=mpReplay.player.name;
  ui['scene-detail'].textContent={holed:'Holed',water:'Water · 1 penalty stroke',out:'Out of bounds · 1 penalty stroke',stopped:'Ball at rest'}[r.result]??'Shot complete';
  mpReplay.at=t+730;return;
 }
 const end=shot.end.slice(),outcome=shot.result,carry=distance(shotStart,shot.landing);
 if(outcome==='holed'){
  from=end;
  enter('finished',t);
  const result=holeResult(currentHole,strokes);
  results.push(result);
  drawRoundScore();
  const total=roundTotal(results),final=results.length===roundLength;
  const bank=cash()+result.reward;
  if(final)saveCareer(null,bank);
  else saveStroke(currentHole.number+1,[...holes[currentHole.number].tee],0,bank);
  ui['result-kicker'].textContent=final?'OLD COURSE · ROUND COMPLETE':'OLD COURSE · HOLE '+numberLabel();
  ui.rating.textContent=final?'Round complete.':result.rating+'.';
  ui['result-line'].textContent=final
   ?total.strokes+' strokes · Par '+total.par+' · '+scoreLabel(total.score)
   :strokes+(strokes===1?' stroke':' strokes')+' · Par '+result.par+' · Round '+scoreLabel(total.score);
  drawScorecard(final);
  ui.purse.textContent=(final?'Round prize: '+money(total.reward):'Hole prize: '+money(result.reward))+' · Balance: '+money(bank);
  ui.again.firstChild.textContent=final?'Play round again ':'Continue to hole '+(currentHole.number+1)+' ';
  ui['scene-title'].textContent='Holed';
  ui['scene-detail'].textContent='Hole '+currentHole.number+' complete';
  ui.result.showModal();
 }else{
  from=end;
  const penalty=outcome==='water'||outcome==='out';
  if(penalty)strokes++;
  saveStroke();
  enter('plan',t);
  ui['scene-title'].textContent=outcome==='water'?'Water · 1 penalty stroke':outcome==='out'?'Out of bounds · 1 penalty stroke':lieNames[surface(...from)];
  ui['scene-detail'].textContent=(penalty?'Play from the position shown on the map.':activeSwing.type==='putt'?'Putt finished '+distance(from,pin).toFixed(2)+' m from the cup.':'Carry: '+carry.toFixed(1)+' m. Plan your next shot.');
  chooseAtBall();
 }
}
const smooth=t=>{t=cl(t,0,1);return t*t*(3-2*t);};
const mix3=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const grounded=p=>p==='roll'||p==='contact'||p==='rest';
function addressCamera(robot,aim,ballY,t=0,planning=false){
 const dx=aim[0]-robot[0],dz=aim[1]-robot[1],d=Math.hypot(dx,dz)||1;
 const along=[dx/d,dz/d],across=[SWING_SIDE*dz/d,-SWING_SIDE*dx/d];
 const wide=innerWidth>700;
 const orbit=smooth(t)*.38;
 const top=smooth((t-.12)/.28)*(1-smooth((t-.46)/.33));
 const outside=planning?(wide?4.7:6.25):(wide?3.72:5.1)+orbit+top*.24;
 const behind=planning?(wide?3.9:4.15):1.88-orbit+top*.28;
 const focusX=planning?(wide?-1.38:-.58):-.37;
 const focusY=planning&&!wide?ballY-.53:ballY+.89+top*.18;
 const focusZ=planning?(wide?-.76:.04):.07;
 return {
  eye:[robot[0]+across[0]*outside-along[0]*behind,ballY+(planning?1.90:1.43+top*.20),robot[1]+across[1]*outside-along[1]*behind],
  look:[robot[0]+along[0]*focusZ+across[0]*focusX,focusY,robot[1]+along[1]*focusZ+across[1]*focusX],
  along,across
 };
}
let lastCameraTime;
function update(now){
 const clock=Math.floor(Date.now()/1000);
 if(inMatch()&&clock!==mpClockTick){
  mpClockTick=clock;
  const deadline=mpState.phase==='planning'?mpState.deadline:0,remaining=Math.max(0,Math.ceil((deadline-Date.now())/1000));
  $('mp-clock').hidden=!deadline;
  $('mp-clock').textContent=Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0');
 }
 const cameraDt=cl(now-(lastCameraTime??now-16.67),1,68);
 lastCameraTime=now;
 if(roundStarted&&!inMatch()&&now-lastWeather>=750){
  lastWeather=now;weather=readWeather(now);
  audio.weather(weather);
  if(phase==='plan')adjust(target,false);
  else if(phase==='fly'||phase==='swing'||phase==='flight')rangeUpdate();
 }
 if(phase==='fly'&&now-phaseTime>=9200)ready(now);
 if(phase==='waiting'&&mpReplay?.at<=now)watchNext();
 let progress=0,pickupProgress=null,swingClub=club().loft?'full':'putt';
 if(activeSwing&&(phase==='swing'||phase==='flight')){
  if(phase==='swing'&&now<activeSwing.start&&activeSwing.pickupDuration){
   pickupProgress=cl((now-activeSwing.pickupStart)/activeSwing.pickupDuration,0,1);
  }else if(phase==='swing'&&ui['scene-detail'].textContent.startsWith('Selecting ')){
   ui['scene-detail'].textContent=(activeSwing.selectedClub.label??activeSwing.club)+' · Executing planned shot';
  }
  progress=cl((now-activeSwing.start)/activeSwing.duration,0,1);
  swingClub=activeSwing.type;
  if(swingClub==='full'&&!activeSwing.whoosh&&progress>=SWING_IMPACT-.065){
   activeSwing.whoosh=true;audio.cue('whoosh');
  }
  if(phase==='swing'&&progress>=SWING_IMPACT){
   // The strike and ball movement share the same impact clock as the robot rig.
   enter('flight',activeSwing.start+SWING_IMPACT*activeSwing.duration);
   audio.shot(swingClub);
  }
  if(phase==='flight'&&(now-phaseTime)/1000*MOTION_FPS>shot.frames.length+26)finish(now);
 }
 let eye,look,robot=from,a=distance(from,target)>1e-6?target:distance(from,pin)>1e-6?pin:[from[0],from[1]+1],b={x:from[0],z:from[1],y:height(...from)+MOTION_BALL_RADIUS},rotation=STILL_BALL,fly=false;
 if(phase==='flight'){
  const f=Math.max(0,(now-phaseTime)/1000*MOTION_FPS);
  const i=Math.min(shot.frames.length-1,Math.floor(f)),next=shot.frames[Math.min(i+1,shot.frames.length-1)],first=shot.frames[i],k=cl(f-i,0,1);
  b={x:first.x+(next.x-first.x)*k,y:first.y+(next.y-first.y)*k,z:first.z+(next.z-first.z)*k};
  if(grounded(first.phase)&&grounded(next.phase))b.y=height(b.x,b.z)+MOTION_BALL_RADIUS;
  robot=shotStart;a=aim;
  rotation=interpolatedBallRotation(activeSwing.rotation,i,k);
  const side=addressCamera(robot,a,shot.frames[0].y,progress);
  const isPutt=swingClub==='putt',remaining=shot.frames.length-i;
  const before=shot.frames[Math.max(0,i-3)],ahead=shot.frames[Math.min(shot.frames.length-1,i+5)];
  const vx=ahead.x-before.x,vz=ahead.z-before.z,speed=Math.hypot(vx,vz);
  let [dx,dz]=activeSwing.heading??side.along;
  if(speed>.10 && first.phase!=='cup'){
   const gain=1-Math.exp(-cameraDt/118);
   const targetX=dx+(vx/speed-dx)*gain,targetZ=dz+(vz/speed-dz)*gain;
   const length=Math.hypot(targetX,targetZ)||1;
   [dx,dz]=activeSwing.heading=[targetX/length,targetZ/length];
  }
  const cx=SWING_SIDE*dz,cz=-SWING_SIDE*dx;
  const ground=height(b.x,b.z),air=smooth((b.y-ground-.13)/6);
  const trail=isPutt?2.45:5.25+2.35*air, flank=isPutt?1.95:2.28;
  const x=b.x-dx*trail+cx*flank,z=b.z-dz*trail+cz*flank;
  const chase=[x,Math.max(height(x,z)+.85,ground+(b.y-ground)*(.58+.42*air)+(isPutt?1.16:1.75+1.15*air)),z];
  const lead=isPutt?.28:.65+1.13*air;
  const chaseLook=[b.x+dx*lead,b.y-(isPutt?.02:.095+.28*air),b.z+dz*lead];
  // Hold long enough to read the follow-through, then follow the flight's actual heading.
  const pan=smooth((progress-SWING_IMPACT)/(isPutt?.16:.20));
  const handover=smooth((progress-(isPutt?.75:.795))/(isPutt?.21:.205));
  eye=mix3(side.eye,chase,handover);look=mix3(side.look,chaseLook,pan);

  const events=shot.events??[];
  while(activeSwing.nextEvent<events.length&&events[activeSwing.nextEvent].frame<=i){
   const event=events[activeSwing.nextEvent++];
   if(event.kind==='cup'||event.kind==='water')audio.impact(event.kind,event.speed);
   else if(event.kind==='impact'&&(event.speed??0)>.7)audio.impact(event.surface,event.speed);
  }
  const moved=Math.floor(distance(shotStart,[b.x,b.z])/5)*5;
  if(moved!==lastDistance||remaining===1){
   lastDistance=moved;
   const msg=remaining===1?'Ball at rest':'Tracking the ball · '+moved+' m';
   if(ui['scene-detail'].textContent!==msg)ui['scene-detail'].textContent=msg;
  }
 }
 if(phase==='fly'||phase==='setup'){
    fly=true;
    const u=phase==='setup'?0:cl((now-phaseTime)/9200,0,1);
    // Reveal the hole in playing order, from low over the tee to the green.
    const t=.75*u+.25*smooth(u),arc=Math.sin(Math.PI*t);
    const z=tee[1]-29+(pin[1]-tee[1]+18)*t;
    const line=z=>currentHole.number===1?0:currentHole.fairway?.(z)??tee[0]+(pin[0]-tee[0])*t;
    const x=-20+46*Math.sin(Math.PI*.85*t)+12*t+line(z);
    eye=[x,height(x,z)+4.2+26*arc**.88+8*t,z];
    const forward=Math.min(pin[1]+4,z+45+24*arc),focus=12+15*arc-5*t+line(forward);
    look=[focus,height(focus,forward)+.6,forward];
 }
 if(!eye){
    if(phase==='swing'){
      a=aim;robot=shotStart;b=shot.frames[0];
    }
    const pose=addressCamera(robot,a,b.y,phase==='swing'?progress:0,phase==='plan');
    eye=pose.eye;look=pose.look;
    if(pickupProgress!==null){
     const [x,z]=bagCameraFocus(robot,a,pickupProgress),dx=x-robot[0],dz=z-robot[1];
     eye=[eye[0]+dx,eye[1],eye[2]+dz];look=[look[0]+dx,look[1],look[2]+dz];
    }
 }
 if(viewMemory&&phase!=='fly'&&phase!=='setup'){
  const response=1-Math.exp(-cameraDt/(phase==='flight'?34:phase==='swing'?43:64));
  eye=mix3(viewMemory.eye,eye,response);look=mix3(viewMemory.look,look,response);
 }
 viewMemory={eye,look};
 const holedAtRest=phase==='finished'&&!inMatch()&&shot?.result==='holed'||phase==='waiting'&&mpReplay?.current?.result==='holed';
 if(render&&(phase==='fly'||phase==='flight'||phase==='swing'||now-lastFrame>=40)){
   const strikeAge=(now-phaseTime)/1000;
   const turfStrike=phase==='flight'&&swingClub==='full'&&strikeAge>=0&&strikeAge<.55&&
     activeSwing.club!=='Driver'&&surface(...shotStart)!=='tee'?{from:shotStart,aim,age:strikeAge}:null;
   const swingActive=phase==='swing'||phase==='flight';
   render({pickupProgress,swingAnimation:swingActive?activeSwing?.animation:undefined,selectedClub:swingActive?activeSwing?.selectedClub:club(),bagClubs:inMatch()?playerBag(mpReplay?.player??mpSelf):soloBag,turfStrike,eye,look,ball:holedAtRest?null:b,rotation,robot,aim:a,swingProgress:phase==='swing'||phase==='flight'?progress:0,swingClub,phase,
     wet:weather.wet,rain:weather.rain,wind:weather.side,windX:weather.side,windZ:weather.tail,clock:now,parts:mpReplay?.player?.parts??(inMatch()?mpSelf?.parts:profile?.parts)??defaultParts,fly});
   lastFrame=now;
 }
 requestAnimationFrame(update);
}
function inputMap(e){return plan.inverse(plan.screen(e));}
ui.map.addEventListener('pointerdown',e=>{
 if(phase!=='plan')return;
 const mid=pathPoint(from,target,curve(),.5),p=plan.screen(e);
 drag=club().loft&&distance(plan.tx(from),plan.tx(target))>24&&distance(plan.tx(mid),p)<16?'curve':'target';
 ui.map.setPointerCapture(e.pointerId);
 if(drag==='target')adjust(inputMap(e));
});
ui.map.addEventListener('pointermove',e=>{
 if(phase!=='plan'||!drag)return;
 const p=inputMap(e);
 if(drag==='target')adjust(p);
 else {
   const d=distance(from,target)||1,m=[(from[0]+target[0])/2,(from[1]+target[1])/2],dx=target[0]-from[0],dz=target[1]-from[1];
   const c=cl(Math.round(((p[0]-m[0])*dz/d-(p[1]-m[1])*dx/d)/d*260),-55,55);
   ui.curve.value=c;adjust();
 }
});
for(const event of ['pointerup','pointercancel','lostpointercapture'])ui.map.addEventListener(event,()=>{drag=null;});
ui.map.addEventListener('keydown',e=>{
 if(phase!=='plan')return;
 const step=greenMap()?cl((e.shiftKey?6:1.75)/plan.scale,.004,.085):2,dir={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,step],ArrowDown:[0,-step]}[e.key];
 if(dir){e.preventDefault();adjust([target[0]+dir[0],target[1]+dir[1]]);}
});
ui['zoom-in'].onclick=()=>changeZoom(zoomIndex+1);
ui['zoom-out'].onclick=()=>changeZoom(zoomIndex-1);
ui['zoom-fit'].onclick=()=>changeZoom(fitZoom);
ui.map.addEventListener('wheel',e=>{
 if(phase!=='plan'||!e.deltaY||e.ctrlKey)return;
 e.preventDefault();
 const now=performance.now();if(now-lastWheel<105)return;
 lastWheel=now;changeZoom(zoomIndex+(e.deltaY<0?1:-1),inputMap(e));
},{passive:false});
ui.club.onchange=()=>{zoomIndex=fitZoom;zoomCentre=null;adjust();};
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
ui.again.onclick=()=>{
 ui.result.close();
 if(inMatch()){void leaveMultiplayer();return;}
 if(results.length===roundLength)startRound();else startHole(currentHole.number+1);
};
ui['open-menu'].onclick=()=>showMenu();
ui['menu-close'].onclick=()=>ui['main-menu'].close();
ui['main-menu'].addEventListener('cancel',e=>{if(!roundStarted&&!inMatch()){e.preventDefault();menuPanel(mp.connected?'panel-multiplayer':'home');}});
ui['main-menu'].addEventListener('close',()=>{syncPlanner();updateMap();});
ui['menu-single'].onclick=()=>{
 if(!playerName.requireName())return;
 ui['main-menu'].close();
 if(roundStarted)return;
 if(checkpoint){resumeRound();return;}
 const count=Number($('round-length').value);roundLength=ROUND_OPTIONS.includes(count)?count:18;
 if(profile)startRound();else showBuild('menu',true);
};
$('new-round').onclick=()=>{
 if(!window.confirm('Start over? Your current round score will be cleared. Your prize balance and robot will stay.'))return;
 saveCareer(null);roundStarted=false;results=[];selectHole(1);render?.setCourse();
 from=[...tee];target=[...tee];activeSwing=null;shot=null;snapshot=null;
 enter('setup');drawHoleCard();drawRoundScore();showMenu();
};
for(const name of ['multiplayer','shop','skills'])ui['menu-'+name].onclick=()=>{if(!playerName.requireName())return;menuReturn=name;menuPanel('panel-'+name);};
$('shop-brand').onchange=$('shop-slot').onchange=renderShop;
$('menu-player-name').onclick=()=>playerName.editName();
$('mp-create').onclick=()=>{const length=Number($('mp-length').value);withRobot(()=>mp.create(namedPlayer(),length));};
$('mp-join-form').onsubmit=e=>{
 e.preventDefault();const code=$('mp-code-input').value.trim().toUpperCase();
 if(!/^[A-Z0-9]{6}$/.test(code)){mpError='Enter the six-character lobby code.';drawMultiplayer();return;}
 withRobot(()=>mp.join(code,namedPlayer()));
};
$('mp-start').onclick=()=>{wakeAudio();void doMultiplayer(()=>mp.send('start'));};
$('mp-leave').onclick=()=>void leaveMultiplayer();
$('mp-copy').onclick=async()=>{
 if(!mpState)return;
 try{await navigator.clipboard.writeText(mpState.code);mpError='Lobby code copied.';}
 catch{mpError='Share this lobby code: '+mpState.code;}
 drawMultiplayer();
};
for(const button of document.querySelectorAll('[data-menu-back]'))button.onclick=()=>{if(inMatch())ui['main-menu'].close();else menuPanel('home');};
ui['menu-workshop'].onclick=()=>{
 ui['main-menu'].close();showBuild('menu');
};
ui.balance.onclick=()=>{skills={power:13,control:13,curve:12,spin:12};paintBuild();};
ui['robot-form'].onsubmit=e=>{
 e.preventDefault();if(!validBuild(skills)||!render)return;
 wakeAudio();
 profile={skills:{...skills},parts:parts.map(p=>({...p}))};save('player',profile);
 if(workshopOrigin==='multiplayer'){
  const action=mpSetup;mpSetup=null;
  ui.build.close();showMenu('panel-multiplayer');if(action)void doMultiplayer(action,true);
 }else if(workshopStartsRound){workshopOrigin='round';ui.build.close();startRound();}
 else{ui.build.close();if(phase==='plan')adjust();}
};
function sizeMap(){
 const w=Math.round(ui.map.clientWidth),h=Math.round(ui.map.clientHeight);
 if(w<80||h<80)return;
 if(ui.map.width!==w||ui.map.height!==h){ui.map.width=w;ui.map.height=h;updateMap();}
}
new ResizeObserver(sizeMap).observe(ui.map);
options();updateSound();
ui.sound.onclick=()=>{
 muted=!muted;audio.mute(muted);save('mute',muted);updateSound();
 if(!muted)wakeAudio();
};
ui.fullscreen.hidden=!document.documentElement.requestFullscreen||!document.fullscreenEnabled;
ui.fullscreen.onclick=async()=>{
 try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}
 catch(e){ui.fullscreen.title='Fullscreen is not available in this browser.';}
};
document.addEventListener('fullscreenchange',()=>ui.fullscreen.setAttribute('aria-pressed',String(Boolean(document.fullscreenElement))));
$('menu-player-value').textContent=playerName.getName()??'Set your name';
drawHoleCard();drawRoundScore();enter('setup');showMenu();
if(playerName.requireName()){mpResuming=mp.resume();if(mpResuming)showMenu('panel-multiplayer');}
requestAnimationFrame(update);

mountBuildUpdate({
 button:$('update-game'),status:$('update-status'),current:document.querySelector('meta[name=agm-build]')?.content,
 canReload:()=>!['swing','flight'].includes(phase)&&mpState?.phase!=='replay',
 askReload:()=>!mp.connected||window.confirm('Reload now? If this update changes multiplayer rules, you may need to join a new lobby.'),
});
