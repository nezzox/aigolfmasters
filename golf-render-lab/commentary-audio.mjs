import {createLinePicker} from './commentary-lines.mjs';

const dir=new URL('./assets/commentary/',import.meta.url);
const pref='ai-golf-preview-commentary';
const AudioClass=window.AudioContext||window.webkitAudioContext;

const fetchAsset=async(file)=>{
 const res=await fetch(new URL(file,dir));
 if(!res.ok)throw Error('Missing commentary '+file);
 return res;
};

// This controller has no gameplay inputs and never queues a late line.
export function makeCommentary(button,caption){
 let enabled=false,loadPromise,buffer,manifest,context,source,hideTimer;
 let last=null,spoken=0,lastError=false,loadState='idle';
 const take=createLinePicker();
 try{enabled=localStorage.getItem(pref)==='on';}catch{}
 const update=()=>{
  button.setAttribute('aria-pressed',String(enabled));
  button.textContent=enabled?(loadState==='loading'?'Kommentator: laddar':'Kommentator: på'):'Kommentator: av';
  button.title=enabled&&lastError?'Ljudet är inte tillgängligt; repliken visas som text.':'Engelsk kommentator';
 };
 function stop(){
  clearTimeout(hideTimer);caption.hidden=true;
  if(source){const previous=source;source=null;try{previous.stop();}catch{}}
 }
 function unlock(){
  if(!enabled)return;
  try{
   if(AudioClass&&!context)context=new AudioClass();
   if(context&&context.state!=='running')context.resume().catch(()=>{lastError=true;update();});
  }catch{lastError=true;}
  if(loadPromise)return;
  loadState='loading';update();
  const text=fetchAsset('commentary-en.json?voice=british-a').then(r=>r.json()).then(data=>{manifest=data;});
  const audio=context?fetchAsset('commentary-en.mp3?voice=british-a').then(r=>r.arrayBuffer()).then(bytes=>context.decodeAudioData(bytes))
   .then(decoded=>{buffer=decoded;}):Promise.reject(Error('No Web Audio'));
  loadPromise=Promise.allSettled([text,audio]).then(results=>{
   lastError=results.some(r=>r.status==='rejected');loadState=lastError?'unavailable':'ready';update();
   if(!manifest)loadPromise=null;
  });
 }
 function play(category,{urgent=false}={}){
  if(!enabled||!category||!manifest||document.hidden)return false;
  if(source&&!urgent)return false;
  const line=take(category,manifest[category]);if(!line)return false;
  stop();
  last={id:line.id,category,text:line.text};
  caption.textContent=line.text;caption.hidden=false;
  hideTimer=setTimeout(()=>{caption.hidden=true;},Math.max(2400,(line.duration+.55)*1000));
  if(!context||context.state!=='running'||!buffer)return true;
  try{
   const audio=context.createBufferSource(),gain=context.createGain();
   gain.gain.value=.59;audio.buffer=buffer;
   audio.connect(gain);gain.connect(context.destination);
   source=audio;
   audio.onended=()=>{audio.disconnect();gain.disconnect();if(source===audio)source=null;};
   audio.start(0,line.start,line.duration);spoken++;
  }catch{lastError=true;update();}
  return true;
 }
 button.addEventListener('click',()=>{
  enabled=!enabled;
  try{localStorage.setItem(pref,enabled?'on':'off');}catch{}
  if(enabled)unlock();else stop();update();
 });
 addEventListener('pagehide',stop);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
 update();
 return {unlock,play,stop,get enabled(){return enabled;},
  status:()=>({enabled,loadState,last,spoken,playing:Boolean(source),context:context?.state??null})};
}
