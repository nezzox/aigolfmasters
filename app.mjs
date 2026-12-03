import {tee,pin,height,surface,burnZ,currentHole,selectHole} from './course.mjs';
import {clubs,skillNames,validBuild,maxCarry,limitTarget,pathPoint,simulate,MOTION_FPS,MOTION_BALL_RADIUS,PHYSICAL_BALL_RADIUS} from './golf.mjs';
import {view3d} from './view3d.mjs';
import {robotStudio} from './robot-studio.mjs';
import {planner} from './planner.mjs';
import {SWING_IMPACT} from './robot3d.mjs';
import {createGolfAudio} from './audio.mjs';
import {ballRotationTrack,interpolatedBallRotation,STILL_BALL} from './ball3d.mjs';

import {holeResult,roundTotal,scoreLabel} from './round.mjs';

const $=id=>document.getElementById(id);
const ui=Object.fromEntries(['scene','map','view-label','scene-title','scene-detail','skip-fly','replay-fly','fatal','weather','weather-text','open-build','club','curve','spin','curve-value','spin-value','yards','lie','swing','strokes','build','close-build','portrait','parts','skills','steps-left','balance','robot-form','start','result','rating','result-line','purse','again','shot-planner','fullscreen','sound','green-tools','zoom-in','zoom-out','zoom-fit','zoom-value','putt-tools','pace','pace-value','green-read','aim-legend','rest-legend','main-menu','open-menu','menu-home','menu-single','menu-multiplayer','menu-shop','menu-skills','menu-panel-multiplayer','menu-panel-shop','menu-panel-skills','menu-workshop','menu-close','hole-card','hole-par','hole-length','hole-icon','hole-sketch','round-score','result-kicker'].map(id=>[id,$(id)]));
const cl=(n,a,b)=>Math.max(a,Math.min(n,b)), distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const lieNames={tee:'Tee',fairway:'Fairway',green:'Green',rough:'Rough',heavy:'Deep rough',sand:'Bunker',water:'Water',out:'Out of bounds'};
const skillLabels={power:'Power',control:'Control',curve:'Curve',spin:'Spin'};
const partLabels=['Head','Arms','Torso','Legs'];
const defaultParts=[{model:8,color:'#101820'},{model:17,color:'#17232a'},{model:3,color:'#dbe3e6'},{model:11,color:'#293641'}];
const weatherOptions={
 breeze:{side:3.2,tail:1.6,wet:0,label:'↗ 3.6 m/s · Dry'},
 calm:{side:0,tail:0,wet:0,label:'0 m/s · Dry'},
 wet:{side:-3,tail:-5,wet:1,label:'↙ 5.8 m/s · Wet'}
};
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('agm.'+key))??fallback;}catch{return fallback;}};
const save=(key,value)=>{try{localStorage.setItem('agm.'+key,JSON.stringify(value));}catch{/* private mode */}};
let profile=read('player',null);
if(profile&&(!validBuild(profile.skills??{})||!Array.isArray(profile.parts)||profile.parts.length!==4||profile.parts.some(x=>!Number.isInteger(x?.model)||x.model<0||x.model>49||!/^#[0-9a-f]{6}$/i.test(x.color))))profile=null;
let parts,skills,from=[...tee],target=[0,178],aim=[0,178],strokes=0,weather=weatherOptions.breeze;
let phase='setup',phaseTime=performance.now(),shot,shotStart,render,snapshot=null,drag=null,lastFrame=0;
const ROUND_LENGTH=2;
let results=[],roundStarted=false,workshopOrigin='round',workshopStartsRound=false;
let activeSwing=null,lastDistance=-1,viewMemory=null;
const numberLabel=()=>String(currentHole.number).padStart(2,'0');
const money=n=>n.toLocaleString('en-GB')+' SEK';
function cash(){
 const n=Number(read('bank',0));return Number.isFinite(n)&&n>=0?n:0;
}
function drawHoleCard(){
 ui['hole-card'].replaceChildren(numberLabel()+' ',Object.assign(document.createElement('small'),{textContent:currentHole.name}));
 ui['hole-par'].textContent=currentHole.par;
 ui['hole-length'].replaceChildren(currentHole.length+' ',Object.assign(document.createElement('small'),{textContent:'m'}));
 ui['hole-icon'].textContent=numberLabel();
 document.querySelector('.terrain-credit').textContent=currentHole.hasBurn?'LiDAR terrain · prototype':'Modelled links terrain · prototype';
 ui['hole-sketch'].textContent=numberLabel()+' / COURSE SKETCH';
}
function drawRoundScore(){
 const total=roundTotal(results);
 ui['round-score'].textContent=results.length?scoreLabel(total.score):'—';
 ui['round-score'].title=results.map(h=>h.name+': '+h.strokes+' strokes ('+scoreLabel(h.score)+')').join(' · ');
}
const zoomLevels=[1,1.5,2.25,3.4,5.1,7.6];
let zoomIndex=0,zoomCentre=null,lastWheel=0;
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
 ui.club.replaceChildren(...clubs.map((c,i)=>new Option(c.name,i)));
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
const club=()=>clubs[Number(ui.club.value)]||clubs[0];
const curve=()=>club().loft?Number(ui.curve.value):0;
const spin=()=>club().loft?Number(ui.spin.value):0;
const pace=()=>club().loft?1:Number(ui.pace.value)/100;
const minStroke=()=>club().loft?.38:.018;
const greenMap=()=>surface(...from)==='green'||!club().loft&&distance(from,pin)<35;
function changeZoom(index,anchor=pin){
 index=cl(index,0,zoomLevels.length-1);
 if(index===zoomIndex||!greenMap()||phase!=='plan')return;
 if(index===0)zoomCentre=null;
 else{
  const c=plan.inverse([ui.map.width/2,ui.map.height/2]),ratio=zoomLevels[zoomIndex]/zoomLevels[index];
  zoomCentre=anchor.map((v,i)=>v+(c[i]-v)*ratio);
 }
 zoomIndex=index;rangeUpdate();updateMap();
}
const max=()=>maxCarry(from,club(),profile?.skills??{power:0},weather,curve());
function rangeUpdate(){
 const isPlan=phase==='plan',canSpin=Boolean(club().loft);
 for(const id of ['club','weather','open-build','replay-fly'])ui[id].disabled=!isPlan;
 ui['replay-fly'].hidden=!isPlan;
 ui['open-menu'].disabled=!isPlan;
 ui.weather.closest('.weather-bar').hidden=!isPlan;
 ui.curve.disabled=!isPlan||!canSpin;ui.spin.disabled=!isPlan||!canSpin;
 ui.curve.closest('label').hidden=!canSpin;ui.spin.closest('label').hidden=!canSpin;
 ui['putt-tools'].hidden=canSpin;ui.pace.disabled=!isPlan||canSpin;
 ui['pace-value'].value=Math.round(pace()*100)+'%';
 const showZoom=isPlan&&greenMap();
 ui['green-tools'].hidden=!showZoom;
 ui['zoom-out'].disabled=ui['zoom-fit'].disabled=zoomIndex===0;
 ui['zoom-in'].disabled=zoomIndex===zoomLevels.length-1;
 ui['zoom-value'].value=zoomLevels[zoomIndex]+'×';
 ui['aim-legend'].textContent=canSpin?'Landing':'Aim point';
 ui['rest-legend'].hidden=!canSpin;
 ui['green-read'].textContent=showZoom?'Arrows point downhill. Adjust aim and pace for the break.':'Select a line on the map and adjust the pace.';
 ui.map.setAttribute('aria-label',showZoom?'Green map. CUP marks the hole or points to it off the map. Click or tap to aim. Use arrow keys to fine-tune or scroll to zoom.':'Course map. Click or tap to aim. Use the arrow keys to fine-tune.');
 ui.swing.disabled=!isPlan||!render||distance(from,target)<minStroke();
 const c=curve(),s=spin();
 ui['curve-value'].value=c===0?'Straight':(c<0?'Draw ':'Fade ')+Math.abs(c);
 ui['spin-value'].value=s===0?'Neutral':(s<0?'Topspin ':'Backspin ')+Math.abs(s);
 ui['weather-text'].textContent=weather.label;
 ui.yards.textContent=profile?(club().loft?'Carry ':'Putt ')+distance(from,target).toLocaleString('en-GB',{maximumFractionDigits:canSpin?1:2})+' m':'—';
 ui.lie.textContent=lieNames[surface(...from)]+' · to the pin '+distance(from,pin).toLocaleString('en-GB',{maximumFractionDigits:1})+' m';
 ui.strokes.textContent=strokes;
}
function updateMap(){
 if(ui['shot-planner'].hidden)return;
 const green=greenMap(),putting=!club().loft;
 plan.draw({from,target,max:max(),curve:curve(),shot:putting?null:snapshot?.preview,enabled:true,green,putting,
   zoomLevel:green?zoomLevels[zoomIndex]:1,centre:green?zoomCentre:null});
}
function adjust(raw=target){
 target=limitTarget(from,raw,max());
 if(profile&&phase==='plan')snapshot=club().loft?{preview:simulate({from,target,club:club(),curve:curve(),spin:spin(),skills:profile.skills,weather})}:null;
 rangeUpdate();updateMap();
}
function chooseAtBall(){
 zoomIndex=0;zoomCentre=null;ui.pace.value=100;
 const dist=distance(from,pin), lie=surface(...from);
 let i=lie==='green'?4:dist<60?3:dist<105?2:dist<175?1:0;
 ui.curve.value=0;ui.spin.value=0;
 if(lie==='sand')i=3;
 if(currentHole.hasBurn&&i!==4&&dist<120&&from[1]<burnZ(from[0])-1.85){
   // Burn: suggested carry must reach the green, not the water immediately short of it.
   // Change the suggested club, not the player's available distances or manual aim.
   const green=limitTarget(from,pin,Math.max(0,dist-2));
   while(i>0&&maxCarry(from,clubs[i],profile.skills,weather)*.94<distance(from,green))i--;
   ui.club.value=i;
   if(distance(from,green)<=max()*.94){adjust(green);return;}
 }
 ui.club.value=i;
 const r=max();
 if(i===4) {
   // Start with a straight reference, not a solved putting line.
   adjust(pin);
 } else {
   const intended=dist<r?pin:[from[0]+(pin[0]-from[0])*.65,from[1]+(pin[1]-from[1])*.65];
   const safe=distance(from,intended)>r*.94?limitTarget(from,intended,r*.94):intended;
   adjust(safe);
 }
}
function syncPlanner(){
 const show=phase==='plan'&&!ui.build.open&&!ui.result.open&&!ui['main-menu'].open;
 ui['shot-planner'].hidden=!show;
 if(!show)drag=null;
}
function enter(p,t=performance.now()){
 const fromPhase=phase;
 phase=p;phaseTime=t;
 document.body.dataset.state=p;
 if(fromPhase==='fly'||p==='fly'||p==='setup'||p==='finished')viewMemory=null;
 syncPlanner();
 ui['skip-fly'].hidden=p!=='fly';
 ui['view-label'].textContent={setup:'01 / COURSE VIEW',fly:'01 / FLYOVER',plan:'02 / AT THE BALL',swing:'03 / ROBOT SWING',flight:'04 / BALL CAM',finished:'05 / SCORE'}[p];
 rangeUpdate();updateMap();
}
function startFly(){
 ui['scene-title'].textContent=currentHole.name;
 ui['scene-detail'].textContent='Old Course · St Andrews';
 enter('fly');
}
function startHole(number){
 if(number!==currentHole.number){selectHole(number);render?.setCourse();}
 from=[...tee];strokes=0;shot=null;activeSwing=null;snapshot=null;
 target=[tee[0]+(pin[0]-tee[0])*.4,tee[1]+(pin[1]-tee[1])*.4];
 zoomIndex=0;zoomCentre=null;ui.club.value=0;ui.curve.value=0;ui.spin.value=0;ui.pace.value=100;
 drawHoleCard();drawRoundScore();startFly();
}
function startRound(){
 results=[];roundStarted=true;wakeAudio();startHole(1);
}
const menuSections=['home','panel-multiplayer','panel-shop','panel-skills'];
let menuReturn='single';
function menuPanel(panel){
 for(const section of menuSections)ui['menu-'+section].hidden=section!==panel;
 if(panel==='panel-shop')$('menu-balance').value=money(cash());
 if(ui['main-menu'].open){
  const focus=panel==='home'?ui['menu-'+menuReturn]:ui['menu-'+panel].querySelector('[data-menu-back]');
  focus?.focus();
 }
}
function showMenu(){
 menuReturn='single';menuPanel('home');
 ui['menu-close'].hidden=!roundStarted;
 ui['menu-single'].querySelector('small')?.replaceChildren(roundStarted?'Resume the current round':'St Andrews · Two-hole round');
 if(!ui['main-menu'].open)ui['main-menu'].showModal();
 syncPlanner();
}
function ready(t){
 enter('plan',t);
 ui['scene-title'].textContent='Plan your shot';
 ui['scene-detail'].textContent=club().loft?'Click the map to aim. Drag the line to shape the shot.':'Read the green, then choose a line and pace.';
 if(strokes===0)chooseAtBall();else adjust();
}
function lock(){
 if(phase!=='plan'||!render||distance(from,target)<minStroke())return;
 strokes++;aim=target.slice();shotStart=from.slice();
 shot=simulate({from,target,club:club(),curve:curve(),spin:spin(),skills:profile.skills,weather,pace:pace(),seed:strokes+23});
 const type=club().loft?'full':'putt';
 wakeAudio();audio.cue('servo');
 enter('swing');
 activeSwing={type,club:club().name,duration:type==='putt'?1500:2450,start:phaseTime,whoosh:false,
   nextEvent:0,rotation:ballRotationTrack(shot.frames,spin(),PHYSICAL_BALL_RADIUS),heading:null};
 lastDistance=-1;
 ui['scene-title'].textContent='Stroke '+strokes;
 ui['scene-detail'].textContent=club().name+' · Executing planned shot';
}
function finish(t){
 const end=shot.end.slice(),outcome=shot.result,carry=distance(shotStart,shot.landing);
 if(outcome==='holed'){
  from=end;
  enter('finished',t);
  const result=holeResult(currentHole,strokes);
  results.push(result);
  drawRoundScore();
  const total=roundTotal(results),final=results.length===ROUND_LENGTH;
  const bank=cash()+result.reward;
  save('bank',bank);
  ui['result-kicker'].textContent=final?'OLD COURSE · ROUND COMPLETE':'OLD COURSE · HOLE '+numberLabel();
  ui.rating.textContent=final?'Round complete.':result.rating+'.';
  ui['result-line'].textContent=final
   ?results.map(h=>h.name+' '+h.strokes).join(' · ')+' · '+total.strokes+' strokes, par '+total.par+' ('+scoreLabel(total.score)+')'
   :strokes+(strokes===1?' stroke':' strokes')+' · Par '+result.par+' · Round '+scoreLabel(total.score);
  ui.purse.textContent=(final?'Round prize: '+money(total.reward):'Hole prize: '+money(result.reward))+' · Balance: '+money(bank);
  ui.again.firstChild.textContent=final?'Play round again ':'Continue to hole '+(currentHole.number+1)+' ';
  ui['scene-title'].textContent='Holed';
  ui['scene-detail'].textContent='Hole '+currentHole.number+' complete';
  ui.result.showModal();
 }else{
  from=end;
  const penalty=outcome==='water'||outcome==='out';
  if(penalty)strokes++;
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
 const along=[dx/d,dz/d],across=[dz/d,-dx/d];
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
 const cameraDt=cl(now-(lastCameraTime??now-16.67),1,68);
 lastCameraTime=now;
 if(phase==='fly'&&now-phaseTime>=9200)ready(now);
 let progress=0,swingClub='full';
 if(activeSwing&&(phase==='swing'||phase==='flight')){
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
 let eye,look,robot=from,a=target,b={x:from[0],z:from[1],y:height(...from)+MOTION_BALL_RADIUS},rotation=STILL_BALL,fly=false;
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
  const cx=dz,cz=-dx;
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
    const line=tee[0]+(pin[0]-tee[0])*t,x=-20+46*Math.sin(Math.PI*.85*t)+12*t+(currentHole.hasBurn?0:line);
    eye=[x,height(x,z)+4.2+26*arc**.88+8*t,z];
    const focus=12+15*arc-5*t+(currentHole.hasBurn?0:line),forward=Math.min(pin[1]+4,z+45+24*arc);
    look=[focus,height(focus,forward)+.6,forward];
 }
 if(!eye){
    if(phase==='swing'){
      a=aim;robot=shotStart;b=shot.frames[0];
    }
    const pose=addressCamera(robot,a,b.y,phase==='swing'?progress:0,phase==='plan');
    eye=pose.eye;look=pose.look;
 }
 if(viewMemory&&phase!=='fly'&&phase!=='setup'){
  const response=1-Math.exp(-cameraDt/(phase==='flight'?34:phase==='swing'?43:64));
  eye=mix3(viewMemory.eye,eye,response);look=mix3(viewMemory.look,look,response);
 }
 viewMemory={eye,look};
 if(render&&(phase==='fly'||phase==='flight'||phase==='swing'||now-lastFrame>=40)){
   const strikeAge=(now-phaseTime)/1000;
   const turfStrike=phase==='flight'&&swingClub==='full'&&strikeAge>=0&&strikeAge<.55&&
     activeSwing.club!=='Driver'&&surface(...shotStart)!=='tee'?{from:shotStart,aim,age:strikeAge}:null;
   render({turfStrike,eye,look,ball:b,rotation,robot,aim:a,swingProgress:phase==='swing'||phase==='flight'?progress:0,swingClub,phase,
     wet:weather.wet,wind:weather.side,clock:now,parts:profile?.parts??defaultParts,fly});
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
ui['zoom-fit'].onclick=()=>changeZoom(0);
ui.map.addEventListener('wheel',e=>{
 if(phase!=='plan'||!greenMap()||!e.deltaY||e.ctrlKey)return;
 e.preventDefault();
 const now=performance.now();if(now-lastWheel<105)return;
 lastWheel=now;changeZoom(zoomIndex+(e.deltaY<0?1:-1),inputMap(e));
},{passive:false});
ui.club.onchange=()=>{if(!greenMap()){zoomIndex=0;zoomCentre=null;}adjust();};
ui.curve.oninput=ui.spin.oninput=ui.pace.oninput=()=>adjust();
ui.weather.onchange=()=>{weather=weatherOptions[ui.weather.value];audio.weather(weather);adjust();};
ui['skip-fly'].onclick=()=>ready(performance.now());
ui['replay-fly'].onclick=()=>startFly();
ui.swing.onclick=lock;
ui['open-build'].onclick=()=>showBuild();
ui['close-build'].onclick=()=>ui.build.close();
ui.build.addEventListener('close',()=>{
 if(workshopOrigin==='menu')showMenu();
 else{syncPlanner();updateMap();}
});
ui.result.addEventListener('cancel',e=>e.preventDefault());
ui.again.onclick=()=>{
 ui.result.close();
 if(results.length===ROUND_LENGTH)startRound();else startHole(currentHole.number+1);
};
ui['open-menu'].onclick=showMenu;
ui['menu-close'].onclick=()=>ui['main-menu'].close();
ui['main-menu'].addEventListener('cancel',e=>{if(!roundStarted){e.preventDefault();menuPanel('home');}});
ui['main-menu'].addEventListener('close',()=>{syncPlanner();updateMap();});
ui['menu-single'].onclick=()=>{
 ui['main-menu'].close();
 if(roundStarted)return;
 if(profile)startRound();else showBuild('menu',true);
};
for(const name of ['multiplayer','shop','skills'])ui['menu-'+name].onclick=()=>{menuReturn=name;menuPanel('panel-'+name);};
for(const button of document.querySelectorAll('[data-menu-back]'))button.onclick=()=>menuPanel('home');
ui['menu-workshop'].onclick=()=>{
 ui['main-menu'].close();showBuild('menu');
};
ui.balance.onclick=()=>{skills={power:13,control:13,curve:12,spin:12};paintBuild();};
ui['robot-form'].onsubmit=e=>{
 e.preventDefault();if(!validBuild(skills)||!render)return;
 wakeAudio();
 profile={skills:{...skills},parts:parts.map(p=>({...p}))};save('player',profile);
 if(workshopStartsRound){workshopOrigin='round';ui.build.close();startRound();}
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
drawHoleCard();drawRoundScore();enter('setup');showMenu();
requestAnimationFrame(update);
