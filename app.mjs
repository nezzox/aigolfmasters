import {tee,pin,height,surface,burnZ} from './course.mjs';
import {clubs,skillNames,validBuild,maxCarry,limitTarget,pathPoint,simulate} from './golf.mjs';
import {view3d} from './view3d.mjs';
import {planner} from './planner.mjs';
import {SWING_IMPACT} from './robot3d.mjs';
import {createGolfAudio} from './audio.mjs';

const $=id=>document.getElementById(id);
const ui=Object.fromEntries(['scene','map','view-label','scene-title','scene-detail','skip-fly','replay-fly','fatal','weather','weather-text','open-build','club','curve','spin','curve-value','spin-value','yards','lie','swing','strokes','build','close-build','portrait','parts','skills','steps-left','balance','robot-form','start','result','rating','result-line','purse','again','shot-planner','fullscreen','sound'].map(id=>[id,$(id)]));
const cl=(n,a,b)=>Math.max(a,Math.min(n,b)), distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const swedish={tee:'Tee',fairway:'Fairway',green:'Green',rough:'Ruff',heavy:'Djup ruff',water:'Vatten',out:'Out of bounds'};
const skillLabels={power:'Kraft',control:'Kontroll',curve:'Kurva',spin:'Spin'};
const partLabels=['Huvud','Armar','Torso','Ben'];
const defaultParts=[{model:8,color:'#101820'},{model:17,color:'#17232a'},{model:3,color:'#dbe3e6'},{model:11,color:'#293641'}];
const weatherOptions={
 breeze:{side:3.2,tail:1.6,wet:0,label:'↗ 3,6 m/s · Torr bana'},
 calm:{side:0,tail:0,wet:0,label:'0 m/s · Torr bana'},
 wet:{side:-3,tail:-5,wet:1,label:'↙ 5,8 m/s · Våt bana'}
};
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('agm.'+key))??fallback;}catch{return fallback;}};
const save=(key,value)=>{try{localStorage.setItem('agm.'+key,JSON.stringify(value));}catch{/* private mode */}};
let profile=read('player',null);
if(profile&&(!validBuild(profile.skills??{})||!Array.isArray(profile.parts)||profile.parts.length!==4||profile.parts.some(x=>!Number.isInteger(x?.model)||x.model<0||x.model>49||!/^#[0-9a-f]{6}$/i.test(x.color))))profile=null;
let parts,skills,from=[...tee],target=[0,178],aim=[0,178],strokes=0,weather=weatherOptions.breeze;
let phase='setup',phaseTime=performance.now(),shot,shotStart,render,snapshot=null,drag=null,lastFrame=0;
let activeSwing=null,lastDistance=-1,viewMemory=null;
let muted=Boolean(read('mute',false));
const audio=createGolfAudio();
audio.mute(muted);
function wakeAudio(){audio.unlock();audio.weather(weather);}
function updateSound(){
 ui.sound.textContent=muted?'Ljud av':'Ljud på';
 ui.sound.setAttribute('aria-label',muted?'Slå på ljud':'Stäng av ljud');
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
   const s=document.createElement('select');s.id=label.htmlFor;s.setAttribute('aria-label',partLabels[i]+' modell');
   for(let j=0;j<50;j++)s.add(new Option(String(j+1).padStart(2,'0'),j));
   const c=document.createElement('input');c.type='color';c.id='color-'+i;c.setAttribute('aria-label',partLabels[i]+' färg');
   s.addEventListener('change',()=>{parts[i].model=Number(s.value);paintBuild();});
   c.addEventListener('input',()=>{parts[i].color=c.value;paintBuild();});
   line.append(label,s,c);ui.parts.append(line);
 }
 ui.skills.textContent='';
 for(const k of skillNames){
   const row=document.createElement('div');row.className='skill-line';
   const name=document.createElement('span');name.textContent=skillLabels[k];
   const minus=document.createElement('button');minus.id='minus-'+k;minus.type='button';minus.textContent='−';minus.setAttribute('aria-label','Minska '+skillLabels[k].toLowerCase());
   const out=document.createElement('output');out.id='skill-'+k;
   const plus=document.createElement('button');plus.id='plus-'+k;plus.type='button';plus.textContent='+';plus.setAttribute('aria-label','Öka '+skillLabels[k].toLowerCase());
   minus.onclick=()=>{if(skills[k]>0){skills[k]--;paintBuild();}};plus.onclick=()=>{if(used()<50){skills[k]++;paintBuild();}};
   row.append(name,minus,out,plus);ui.skills.append(row);
 }
}
const used=()=>skillNames.reduce((n,k)=>n+skills[k],0);
const pct=x=>(x*.5).toLocaleString('sv-SE')+' %';
function paintBuild(){
 for(let i=0;i<4;i++){$('part-'+i).value=parts[i].model;$('color-'+i).value=parts[i].color;}
 const remaining=50-used();
 for(const k of skillNames){
  $('skill-'+k).value=pct(skills[k]);$('minus-'+k).disabled=skills[k]===0;$('plus-'+k).disabled=remaining===0;
 }
 ui['steps-left'].textContent=remaining+' / 50 steg kvar';ui.start.disabled=remaining!==0||!render;
 const [h,a,t,l]=parts,m=parts.map(p=>p.model%10),detail=parts.map(p=>Math.floor(p.model/10));
 const grad=(id,c)=>'<linearGradient id="'+id+'" x1="0%" x2="95%" y1="0%" y2="100%">'+
   '<stop offset="0" stop-color="#f0fcf8"/><stop offset=".14" stop-color="'+c+'"/><stop offset=".62" stop-color="'+c+'"/><stop offset="1" stop-color="#10171c"/></linearGradient>';
 const poly=(d,c,stroke='#c4e1d994')=>'<path d="'+d+'" fill="'+c+'" stroke="'+stroke+'" stroke-width=".8" stroke-linejoin="round"/>';
 const mark=(x,y,r)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="#091115" stroke="#799097"/><circle cx="'+x+'" cy="'+y+'" r="'+r*.70+'" fill="#151d22" stroke="#506e70"/><circle cx="'+x+'" cy="'+y+'" r="'+r*.22+'" fill="#c6f4e3"/>';
 const hw=24+m[0]*.85,tw=29+m[2]*.73,hue=detail[0]%2?'#b9afd0':'#b8e3dc';
 ui.portrait.innerHTML=
 '<defs>'+grad('head-alloy',h.color)+grad('arm-alloy',a.color)+grad('torso-alloy',t.color)+grad('leg-alloy',l.color)+
 '<linearGradient id="glass-vis" x2="1" y2="1"><stop stop-color="#0b151c"/><stop offset=".42" stop-color="#33535c"/><stop offset=".75" stop-color="#091419"/><stop offset="1" stop-color="#122329"/></linearGradient></defs>'+
 '<ellipse cx="110" cy="183" rx="63" ry="9" fill="#101d22" stroke="#50949a" stroke-dasharray="2 4"/><path d="M37 178H183M110 8V186" stroke="#718974" stroke-dasharray="3 5" opacity=".6"/>'+
 [1,-1].map(side=>'<g transform="translate('+ (110+side*(15+detail[3]))+' 121) rotate('+side*(3+m[3])+')">'+
 mark(0,7,9)+poly('M-10 10Q-4 7 8 9L11 29Q10 35 5 35H-9Q-14 30 -11 24Z','url(#leg-alloy)')+mark(0,34,6)+
 poly('M-7 37Q0 35 7 36L12 51L8 57H-10L-12 49Z','url(#leg-alloy)')+poly('M-11 54L8 53L16 57L17 63H-14V59Z','#3c5a60')+
 '<path d="M0 39 V51" stroke="#8ab6b3" stroke-width="1"/></g>').join('')+
 poly('M90 110L130 110L131 126Q110 137 89 126Z','#202d35')+
 [1,-1].map(side=>'<g transform="translate('+(110+side*(tw+5))+' 72) rotate('+side*(4+m[1])+')">'+
 mark(0,13,9)+poly('M-10 1Q0 -7 '+(10+detail[1])+' 5Q15 12 11 16L3 25L-11 20Q-15 10 -10 1Z','url(#arm-alloy)')+
 poly('M-7 20L7 23L7 35L1 41L-8 35Z','url(#arm-alloy)')+mark(0,41,5)+
 poly('M-6 44L6 44L9 52L4 57H-5L-9 53Z','url(#arm-alloy)')+
 '<path d="M-1 48V57" stroke="#98b9b8" stroke-width="1"/><path d="M-4 58L-2 64M1 58L2 65M5 57L6 62" stroke="#8da7a6" stroke-width="2.2"/></g>').join('')+
 poly('M'+(110-tw)+' 74Q91 62 100 66H120Q129 62 '+(110+tw)+' 74L'+(112+tw)+' 90Q130 113 119 115H101Q90 113 '+(108-tw)+' 90Z','url(#torso-alloy)')+
 '<path d="M90 73Q102 79 110 75Q118 79 130 73M95 103Q110 110 125 103" stroke="#ffffffbf" stroke-width="1.1" fill="none"/>'+
 mark(110,91,7+detail[2]*.8)+
 poly('M101 61H119V71Q110 74 101 71Z','#253540')+
 poly('M'+(110-hw)+' 38Q'+(109-hw)+' 17 106 17Q'+(112+hw)+' 15 '+(111+hw)+' 35Q'+(114+hw)+' 55 126 62Q109 68 93 60Q'+(108-hw)+' 51 '+(110-hw)+' 38Z','url(#head-alloy)','#b9cecc')+
 poly('M'+(115-hw)+' 34Q94 26 104 26Q124 25 '+(108+hw)+' 33L'+(107+hw)+' 44Q122 50 99 49L'+(114-hw)+' 43Z','url(#glass-vis)','#52747c')+
 '<path d="M100 33Q116 '+(27+detail[0])+' 129 35" fill="none" stroke="'+hue+'" stroke-width="1.35" opacity=".85"/><path d="M102 22q6 -2 14 -1m-15 4q6 -2 18 -1" stroke="#fff" stroke-width="1.6" opacity=".78" fill="none"/>'+
 mark(110-hw,42,6+detail[0]*.4)+mark(110+hw,42,6+detail[0]*.4);

}
function showBuild(){
 parts=profile?.parts.map(p=>({...p}))??defaultParts.map(p=>({...p}));
 skills=profile?{...profile.skills}:{power:0,control:0,curve:0,spin:0};
 ui['close-build'].hidden=!profile;
 ui.start.firstChild.textContent=profile?'Spara roboten ':'Starta rundan ';
 paintBuild();ui.build.showModal();syncPlanner();
}
const club=()=>clubs[Number(ui.club.value)]||clubs[0];
const curve=()=>club().loft?Number(ui.curve.value):0;
const spin=()=>club().loft?Number(ui.spin.value):0;
const max=()=>maxCarry(from,club(),profile?.skills??{power:0},weather,curve());
function rangeUpdate(){
 const isPlan=phase==='plan',canSpin=Boolean(club().loft);
 for(const id of ['club','weather','open-build','replay-fly'])ui[id].disabled=!isPlan;
 ui['replay-fly'].hidden=!isPlan;
 ui.weather.closest('.weather-bar').hidden=!isPlan;
 ui.curve.disabled=!isPlan||!canSpin;ui.spin.disabled=!isPlan||!canSpin;
 ui.swing.disabled=!isPlan||!render||distance(from,target)<(club().loft?.38:.12);
 const c=curve(),s=spin();
 ui['curve-value'].value=c===0?'Rak':(c<0?'Draw ':'Fade ')+Math.abs(c);
 ui['spin-value'].value=s===0?'Neutral':(s<0?'Topspin ':'Backspin ')+Math.abs(s);
 ui['weather-text'].textContent=weather.label;
 ui.yards.textContent=profile?(club().loft?'Carry ':'Putt ')+distance(from,target).toLocaleString('sv-SE',{maximumFractionDigits:1})+' m':'—';
 ui.lie.textContent=swedish[surface(...from)]+' · till flagg '+distance(from,pin).toLocaleString('sv-SE',{maximumFractionDigits:1})+' m';
 ui.strokes.textContent=strokes;
}
function updateMap(){
 if(ui['shot-planner'].hidden)return;
 plan.draw({from,target,max:max(),curve:curve(),shot:snapshot?.preview,enabled:true});
}
function adjust(raw=target){
 target=limitTarget(from,raw,max());
 if(profile&&phase==='plan')snapshot={preview:simulate({from,target,club:club(),curve:curve(),spin:spin(),skills:profile.skills,weather})};
 rangeUpdate();updateMap();
}
function chooseAtBall(){
 const dist=distance(from,pin), lie=surface(...from);
 let i=lie==='green'?4:dist<60?3:dist<105?2:dist<175?1:0;
 ui.curve.value=0;ui.spin.value=0;
 if(i!==4&&dist<120&&from[1]<burnZ(from[0])-1.85){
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
   // Give a readable initial line; player can tune pace and line on the zoomed green.
   adjust(pin);
 } else {
   const intended=dist<r?pin:[from[0]+(pin[0]-from[0])*.65,from[1]+(pin[1]-from[1])*.65];
   const safe=distance(from,intended)>r*.94?limitTarget(from,intended,r*.94):intended;
   adjust(safe);
 }
}
function syncPlanner(){
 const show=phase==='plan'&&!ui.build.open&&!ui.result.open;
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
 ui['view-label'].textContent={setup:'01 / BANVY',fly:'01 / FLYOVER',plan:'02 / VID BOLLEN',swing:'03 / ROBOTEN SLÅR',flight:'04 / BOLLKAMERA',finished:'05 / RESULTAT'}[p];
 rangeUpdate();updateMap();
}
function startFly(reset=false){
 if(reset){from=[...tee];strokes=0;shot=null;activeSwing=null;}
 ui['scene-title'].textContent='Burn';
 ui['scene-detail'].textContent='Old Course · St Andrews';
 enter('fly');
}
function ready(t){
 enter('plan',t);
 ui['scene-title'].textContent='Planera slaget';
 ui['scene-detail'].textContent='Klicka på skissen. Dra linjen för kurva.';
 if(strokes===0)chooseAtBall();else adjust();
}
function lock(){
 if(phase!=='plan'||!render||distance(from,target)<(club().loft?.38:.12))return;
 strokes++;aim=target.slice();shotStart=from.slice();
 shot=simulate({from,target,club:club(),curve:curve(),spin:spin(),skills:profile.skills,weather,seed:strokes+23});
 const type=club().loft?'full':'putt';
 wakeAudio();audio.cue('servo');
 enter('swing');
 activeSwing={type,duration:type==='putt'?1500:2450,start:phaseTime,whoosh:false,landed:false,ended:false};
 activeSwing.landingIndex=type==='full'
   ? shot.frames.findIndex((f,i)=>i>0&&Math.hypot(f.x-shot.landing[0],f.z-shot.landing[1])<1e-5)
   : -1;
 lastDistance=-1;
 ui['scene-title'].textContent='Slag '+strokes;
 ui['scene-detail'].textContent=club().name+' · roboten utför planerat slag';
}
function finish(t){
 const end=shot.end.slice(),outcome=shot.result,carry=distance(shotStart,shot.landing);
 if(outcome==='holed'){
  from=end;
  enter('finished',t);
  const score=strokes-4,reward=score<=-3?750:score===-2?500:score===-1?300:score===0?175:0;
  let bank=Number(read('bank',0));if(!Number.isFinite(bank)||bank<0)bank=0;
  save('bank',bank+reward);
  ui.rating.textContent=(strokes===1?'Hole in one':score<=-3?'Albatross':score===-2?'Eagle':score===-1?'Birdie':score===0?'Par':score===1?'Bogey':'Hål klart')+'.';
  ui['result-line'].textContent=strokes+' slag på par 4'+(score>0?' · +'+score:score<0?' · '+score:'');
  ui.purse.textContent='Prispengar '+reward+' kr · saldo '+(bank+reward)+' kr';
  ui['scene-title'].textContent='I kopp';
  ui['scene-detail'].textContent='Hål 1 avslutat';
  ui.result.showModal();
 }else{
  from=end;
  const penalty=outcome==='water'||outcome==='out';
  if(penalty)strokes++;
  enter('plan',t);
  ui['scene-title'].textContent=outcome==='water'?'Vatten · +1 straffslag':outcome==='out'?'Out · +1 straffslag':'Bollen ligger på '+swedish[surface(...from)].toLowerCase();
  ui['scene-detail'].textContent=(penalty?'Fortsätt från läget på skissen.':'Slaget bar '+carry.toFixed(1).replace('.',',')+' m. Planera nästa slag.');
  chooseAtBall();
 }
}
const smooth=t=>{t=cl(t,0,1);return t*t*(3-2*t);};
const mix3=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
function addressCamera(robot,aim,ballY,t=0,planning=false){
 const dx=aim[0]-robot[0],dz=aim[1]-robot[1],d=Math.hypot(dx,dz)||1;
 const along=[dx/d,dz/d],across=[dz/d,-dx/d];
 const wide=innerWidth>700;
 const orbit=smooth(t)*.18;
 const outside=planning?(wide?4.7:6.25):(wide?4.15:5.1)+orbit;
 const behind=planning?(wide?3.9:4.15):2.1-orbit;
 const focusX=planning?(wide?-1.38:-.58):-.28;
 const focusY=planning&&!wide?ballY-.53:ballY+.89;
 const focusZ=planning?(wide?-.76:.04):.05;
 return {
  eye:[robot[0]+across[0]*outside-along[0]*behind,ballY+(planning?1.90:1.55),robot[1]+across[1]*outside-along[1]*behind],
  look:[robot[0]+along[0]*focusZ+across[0]*focusX,focusY,robot[1]+along[1]*focusZ+across[1]*focusX],
  along,across
 };
}
function update(now){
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
  if(phase==='flight'&&(now-phaseTime)/1000*48>shot.frames.length+26)finish(now);
 }
 let eye,look,robot=from,a=target,b={x:from[0],z:from[1],y:height(...from)+.055},swing=0,fly=false;
 if(phase==='flight'){
  const f=(now-phaseTime)/1000*48;
  const i=Math.min(shot.frames.length-1,Math.floor(f)),next=shot.frames[Math.min(i+1,shot.frames.length-1)],first=shot.frames[i],k=cl(f-i,0,1);
  b={x:first.x+(next.x-first.x)*k,y:first.y+(next.y-first.y)*k,z:first.z+(next.z-first.z)*k};
  robot=shotStart;a=aim;
  swing=1.22*smooth(progress); // bridge while older renderers still use the legacy input
  const side=addressCamera(robot,a,shot.frames[0].y,progress);
  const isPutt=swingClub==='putt',remaining=shot.frames.length-i;
  const [dx,dz]=side.along,[cx,cz]=side.across;
  const chase=isPutt?[b.x-2.95*dx+2.35*cx,b.y+1.62,b.z-2.95*dz+2.35*cz]:[b.x-7.5*dx+2.35*cx,b.y+3.1,b.z-7.5*dz+2.35*cz];
  const chaseLook=isPutt?[b.x+dx*.5,b.y-.07,b.z+dz*.5]:[b.x+dx*1.6,b.y-.59,b.z+dz*1.6];
  const handover=smooth((progress-(isPutt?.74:.81))/(isPutt?.22:.18));
  eye=mix3(side.eye,chase,handover);look=mix3(side.look,chaseLook,handover);
  const landing=activeSwing.landingIndex;
  if(!activeSwing.landed&&landing>=0&&i>=landing){
   const f0=shot.frames[landing-1],f1=shot.frames[landing];
   activeSwing.landed=true;
   audio.impact(surface(f1.x,f1.z),Math.hypot(f1.x-f0.x,f1.y-f0.y,f1.z-f0.z)*48);
  }
  if(!activeSwing.ended&&remaining<=1){
   activeSwing.ended=true;
   if(shot.result==='holed'||(shot.result==='water'&&surface(...shot.landing)!=='water'))
     audio.impact(shot.result==='holed'?'cup':'water',6);
  }
  const moved=Math.floor(distance(shotStart,[b.x,b.z])/5)*5;
  if(moved!==lastDistance||remaining===1){
   lastDistance=moved;
   const msg=remaining===1?'Bollen stannar':'Följer bollen · '+moved+' m';
   if(ui['scene-detail'].textContent!==msg)ui['scene-detail'].textContent=msg;
  }
 }
 if(phase==='fly'||phase==='setup'){
    fly=true;
    const u=phase==='setup'?0:cl((now-phaseTime)/9200,0,1),t=smooth(u);
    const theta=Math.PI*t;
    const z=352-348*t, x=42-24*Math.sin(theta)-40*t;
    eye=[x,7+36*Math.sin(Math.PI*(.17+.80*t)),z+31*(1-t)-5*t];
    look=[x*.3,1.8,z-61+71*t];
 }
 if(!eye){
    if(phase==='swing'){
      swing=-1.55*Math.sin(cl(progress/SWING_IMPACT,0,1)*Math.PI);
      a=aim;robot=shotStart;b=shot.frames[0];
    }
    const pose=addressCamera(robot,a,b.y,phase==='swing'?progress:0,phase==='plan');
    eye=pose.eye;look=pose.look;
 }
 if(viewMemory&&phase!=='fly'&&phase!=='setup'){
  const response=phase==='flight'?.29:phase==='swing'?.34:.24;
  eye=mix3(viewMemory.eye,eye,response);look=mix3(viewMemory.look,look,response);
 }
 viewMemory={eye,look};
 if(render&&(phase==='fly'||phase==='flight'||phase==='swing'||now-lastFrame>=40)){
   render({eye,look,ball:b,robot,aim:a,swing,swingProgress:phase==='swing'||phase==='flight'?progress:0,swingClub,phase,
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
 const step=surface(...from)==='green'?.2:2,dir={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,step],ArrowDown:[0,-step]}[e.key];
 if(dir){e.preventDefault();adjust([target[0]+dir[0],target[1]+dir[1]]);}
});
ui.club.onchange=()=>adjust();
ui.curve.oninput=ui.spin.oninput=()=>adjust();
ui.weather.onchange=()=>{weather=weatherOptions[ui.weather.value];audio.weather(weather);adjust();};
ui['skip-fly'].onclick=()=>ready(performance.now());
ui['replay-fly'].onclick=()=>startFly();
ui.swing.onclick=lock;
ui['open-build'].onclick=showBuild;
ui['close-build'].onclick=()=>ui.build.close();
ui.build.addEventListener('close',()=>{syncPlanner();updateMap();});
ui.build.addEventListener('cancel',e=>{if(!profile)e.preventDefault();});
ui.result.addEventListener('cancel',e=>e.preventDefault());
ui.again.onclick=()=>{ui.result.close();startFly(true);};
ui.balance.onclick=()=>{skills={power:13,control:13,curve:12,spin:12};paintBuild();};
ui['robot-form'].onsubmit=e=>{
 e.preventDefault();if(!validBuild(skills)||!render)return;
 wakeAudio();
 const first=!profile;profile={skills:{...skills},parts:parts.map(p=>({...p}))};save('player',profile);ui.build.close();
 if(first)startFly(true);else adjust();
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
 catch(e){ui.fullscreen.title='Webbläsaren kan inte växla helskärmsläge här.';}
};
document.addEventListener('fullscreenchange',()=>ui.fullscreen.setAttribute('aria-pressed',String(Boolean(document.fullscreenElement))));
if(profile)startFly(true);else{enter('setup');showBuild();}
requestAnimationFrame(update);
