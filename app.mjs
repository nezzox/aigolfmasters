import {tee,pin,height,surface} from './course.mjs';
import {clubs,skillNames,validBuild,maxCarry,limitTarget,pathPoint,simulate} from './golf.mjs';
import {view3d} from './view3d.mjs';
import {planner} from './planner.mjs';

const $=id=>document.getElementById(id);
const ui=Object.fromEntries(['scene','map','view-label','scene-title','scene-detail','skip-fly','replay-fly','fatal','weather','weather-text','open-build','club','curve','spin','curve-value','spin-value','yards','lie','swing','strokes','build','close-build','portrait','parts','skills','steps-left','balance','robot-form','start','result','rating','result-line','purse','again'].map(id=>[id,$(id)]));
const cl=(n,a,b)=>Math.max(a,Math.min(n,b)), distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const swedish={tee:'Tee',fairway:'Fairway',green:'Green',rough:'Ruff',heavy:'Djup ruff',water:'Vatten',out:'Out of bounds'};
const skillLabels={power:'Kraft',control:'Kontroll',curve:'Kurva',spin:'Spin'};
const partLabels=['Huvud','Armar','Torso','Ben'];
const defaultParts=[{model:8,color:'#d5b970'},{model:17,color:'#769b82'},{model:3,color:'#749377'},{model:11,color:'#758384'}];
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
let phase='setup',phaseTime=performance.now(),shot,shotStart,shown,render,snapshot=null,cameraPrev=null,drag=null,lastFrame=0;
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
 const rect=(x,y,w,hh,r,c)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+hh+'" rx="'+r+'" fill="'+c+'" />';
 const hoff=m[0]*2,tOff=m[2]*2;
 ui.portrait.innerHTML=
 '<ellipse cx="110" cy="183" rx="66" ry="9" fill="#121e1b"/><path d="M37 178H183M110 8V186" stroke="#718974" stroke-dasharray="3 5" opacity=".6"/>'+
 rect(82-hoff/2,24,56+hoff,42,m[0],h.color)+rect(90-hoff/2,34,40+hoff,15,4,'#182c27')+
 rect(97,39,26,3,1,'#e0e97a')+rect(104,65,12,10,2,'#a5a17c')+
 rect(76-tOff/2,74,68+tOff,53,2+m[2],t.color)+rect(94,89,32,14,2,'#293c32')+
 rect(100-detail[2],94,20+2*detail[2],3,1,'#e0e97a')+
 [1,-1].map(s=>'<g transform="translate('+ (110+s*(45+tOff/2)) +' 78) rotate('+s*(9+m[1])+')">'+rect(-7,0,14+detail[1]*2,52+m[1],3,a.color)+rect(-3,6,6+detail[1],15,1,'#dad0a0')+'</g>').join('')+
 [1,-1].map(s=>'<g transform="translate('+ (110+s*17) +' 123) rotate('+s*(4+m[3])+')">'+rect(-8,0,16+detail[3]*1.6,50+m[3]*.5,2,l.color)+rect(-9,45+m[3]*.5,23,9,2,'#b4ab7f')+'</g>').join('')+
 '<path d="M110 24 V'+(18-detail[0]*3)+'" stroke="#d7e480" stroke-width="2"/><circle cx="110" cy="'+(18-detail[0]*3)+'" r="2" fill="#d7e480"/>';
}
function showBuild(){
 parts=profile?.parts.map(p=>({...p}))??defaultParts.map(p=>({...p}));
 skills=profile?{...profile.skills}:{power:0,control:0,curve:0,spin:0};
 ui['close-build'].hidden=!profile;
 ui.start.firstChild.textContent=profile?'Spara roboten ':'Starta rundan ';
 paintBuild();ui.build.showModal();
}
const club=()=>clubs[Number(ui.club.value)]||clubs[0];
const curve=()=>club().loft?Number(ui.curve.value):0;
const spin=()=>club().loft?Number(ui.spin.value):0;
const max=()=>maxCarry(from,club(),profile?.skills??{power:0},weather,curve());
function rangeUpdate(){
 const isPlan=phase==='plan',canSpin=Boolean(club().loft);
 for(const id of ['club','weather','open-build','replay-fly'])ui[id].disabled=!isPlan;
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
 plan.draw({from,target,max:max(),curve:curve(),shot:snapshot?.preview,actual:phase==='flight'&&shown?[shown.x,shown.z]:null,enabled:phase==='plan'});
}
function adjust(raw=target){
 target=limitTarget(from,raw,max());
 if(profile&&phase==='plan')snapshot={preview:simulate({from,target,club:club(),curve:curve(),spin:spin(),skills:profile.skills,weather})};
 rangeUpdate();updateMap();
}
function chooseAtBall(){
 const dist=distance(from,pin), lie=surface(...from);
 const i=lie==='green'?4:dist<60?3:dist<105?2:dist<175?1:0;
 ui.club.value=i;ui.curve.value=0;ui.spin.value=0;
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
function enter(p,t=performance.now()){
 phase=p;phaseTime=t;cameraPrev=null;
 ui['skip-fly'].hidden=p!=='fly';
 ui['view-label'].textContent={setup:'01 / BANVY',fly:'01 / FLYOVER',plan:'02 / VID BOLLEN',swing:'03 / ROBOTEN SLÅR',flight:'04 / BOLLKAMERA',finished:'05 / RESULTAT'}[p];
 rangeUpdate();updateMap();
}
function startFly(reset=false){
 if(reset){from=[...tee];strokes=0;shot=null;shown=null;}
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
 shown=shot.frames[0];enter('swing');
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
function update(now){
 const elapsed=(now-phaseTime)/1000;
 let eye,look,robot=from,a=target,b={x:from[0],z:from[1],y:height(...from)+.055},swing=0,fly=false;
 if(phase==='fly'&&elapsed>9.2)ready(now);
 if(phase==='swing'&&elapsed>=.96)enter('flight',now);
 if(phase==='flight'){
  const f=(now-phaseTime)/1000*48;
  if(f>shot.frames.length+26)finish(now);
  else{
   const i=Math.min(shot.frames.length-1,Math.floor(f)),next=shot.frames[Math.min(i+1,shot.frames.length-1)],first=shot.frames[i],k=cl(f-i,0,1);
   shown={x:first.x+(next.x-first.x)*k,y:first.y+(next.y-first.y)*k,z:first.z+(next.z-first.z)*k};
   robot=shotStart;a=aim;b=shown;swing=1.28*cl(f/15,0,1);
   const d=[aim[0]-shotStart[0],aim[1]-shotStart[1]],l=Math.hypot(...d)||1;
   eye=[b.x-8*d[0]/l+3*d[1]/l,b.y+3.1,b.z-8*d[1]/l-3*d[0]/l];
   look=[b.x+d[0]/l*1.6,b.y-.7,b.z+d[1]/l*1.6];
   const mix=cl(f/20,0,1);
   const start=[robot[0]-d[0]/l*5.7+d[1]/l*3.1,height(...robot)+2.25,robot[1]-d[1]/l*5.7-d[0]/l*3.1];
   eye=eye.map((v,i)=>start[i]*(1-mix)+v*mix);
   if(i%4===0)updateMap();
   ui['scene-detail'].textContent=(i<shot.frames.length-1?'Följer bollen':'Bollen stannar')+' · '+distance(shotStart,[b.x,b.z]).toFixed(0)+' m';
  }
 }
 if(phase==='fly'||phase==='setup'){
    fly=true;
    const u=phase==='setup'?0:cl((now-phaseTime)/9200,0,1),t=u*u*(3-2*u);
    const theta=Math.PI*t;
    const z=352-348*t, x=42-24*Math.sin(theta)-40*t;
    eye=[x,7+36*Math.sin(Math.PI*(.17+.80*t)),z+31*(1-t)-5*t];
    look=[x*.3,1.8,z-61+71*t];
 }
 if(!eye){
    if(phase==='swing'){
      const t=cl((now-phaseTime)/960,0,1);
      swing=t<.66?-1.55*Math.sin(t/.66*Math.PI/2):-1.55*(1-(t-.66)/.34);
      a=aim;robot=shotStart;b=shot.frames[0];
    }
    const dx=a[0]-robot[0],dz=a[1]-robot[1],d=Math.hypot(dx,dz)||1;
    const offset=phase==='finished'?3:5.7;
    eye=[robot[0]-dx/d*offset+dz/d*3.15,b.y+2.26,robot[1]-dz/d*offset-dx/d*3.15];
    look=[robot[0]+dx/d*7.5,b.y+1.12,robot[1]+dz/d*7.5];
 }
 if(phase==='flight'){
   if(cameraPrev)eye=eye.map((v,i)=>cameraPrev[i]+(v-cameraPrev[i])*.21);
   cameraPrev=eye;
 }
 if(render&&(phase==='fly'||phase==='flight'||phase==='swing'||now-lastFrame>=40)){
   render({eye,look,ball:b,robot,aim:a,swing,wet:weather.wet,clock:now,parts:profile?.parts??defaultParts,fly});lastFrame=now;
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
ui.weather.onchange=()=>{weather=weatherOptions[ui.weather.value];adjust();};
ui['skip-fly'].onclick=()=>ready(performance.now());
ui['replay-fly'].onclick=()=>startFly();
ui.swing.onclick=lock;
ui['open-build'].onclick=showBuild;
ui['close-build'].onclick=()=>ui.build.close();
ui.build.addEventListener('cancel',e=>{if(!profile)e.preventDefault();});
ui.result.addEventListener('cancel',e=>e.preventDefault());
ui.again.onclick=()=>{ui.result.close();startFly(true);};
ui.balance.onclick=()=>{skills={power:13,control:13,curve:12,spin:12};paintBuild();};
ui['robot-form'].onsubmit=e=>{
 e.preventDefault();if(!validBuild(skills)||!render)return;
 const first=!profile;profile={skills:{...skills},parts:parts.map(p=>({...p}))};save('player',profile);ui.build.close();
 if(first)startFly(true);else adjust();
};
function sizeMap(){
 const w=Math.max(280,Math.round(ui.map.clientWidth)),h=Math.max(260,Math.round(ui.map.clientHeight));
 if(ui.map.width!==w||ui.map.height!==h){ui.map.width=w;ui.map.height=h;updateMap();}
}
new ResizeObserver(sizeMap).observe(ui.map);
options();
if(profile)startFly(true);else{enter('setup');showBuild();}
requestAnimationFrame(update);
