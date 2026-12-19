import {createLinePicker} from './commentary-lines.mjs';

const dir=new URL('./assets/commentary/',import.meta.url);
const defaultPref='ai-golf-preview-commentary';
const labelsSv={off:'Kommentator: av',on:'Kommentator: på',loading:'Kommentator: laddar',title:'Engelsk kommentator',unavailable:'Ljudet är inte tillgängligt; repliken visas som text.'};
const AudioClass=window.AudioContext||window.webkitAudioContext;

const fetchAsset=async(file,opts)=>{
 const res=await fetch(new URL(file,dir),opts);
 if(!res.ok)throw Error('Missing commentary '+file);
 return res;
};

const indexes=new Map(), compressed=new Map();

async function followupClip(category,take,context){
 const pack=category.split('_')[0];
 if(!['cup','carry'].includes(pack))return null;
 if(!indexes.has(pack))indexes.set(pack,fetchAsset(`commentary-${pack}.json`).then(r=>r.json()).catch(e=>{indexes.delete(pack);throw e;}));
 const index=await indexes.get(pack),line=take(category,index[category]);
 if(!line)return null;
 const begin=line.byte,end=begin+line.bytes;
 const filename=line.archive;
 if(!new RegExp(`^commentary-${pack}-[0-9]{2}\\.mp3$`).test(filename??''))return null;
 let archive=compressed.get(filename),bytes;
 if(!archive){
  const res=await fetchAsset(filename,{headers:{Range:`bytes=${begin}-${end-1}`}});
  if(res.status===206)bytes=await res.arrayBuffer();
  else{
   archive=await res.arrayBuffer();
   if(compressed.size>=2)compressed.delete(compressed.keys().next().value);
   compressed.set(filename,archive);
  }
 }
 if(archive)bytes=archive.slice(begin,end);
 if(!bytes||bytes.byteLength!==line.bytes)throw Error('Incorrect golf voice range');
 return {line,audio:await context.decodeAudioData(bytes)};
}

// This controller has no gameplay inputs and never queues a late line.
export function makeCommentary(button,caption,{preferenceKey=defaultPref,labels={}}={}){
 const copy={...labelsSv,...labels};
 let enabled=false,loadPromise,buffer,manifest,context,source,hideTimer;
 let last=null,spoken=0,lastError=false,loadState='idle',turn=0,volume=1,activeGain;
 const take=createLinePicker();
 try{enabled=localStorage.getItem(preferenceKey)==='on';}catch{}
 const update=()=>{
  button.setAttribute('aria-pressed',String(enabled));
  button.textContent=enabled?(loadState==='loading'?copy.loading:copy.on):copy.off;
  button.title=enabled&&lastError?copy.unavailable:copy.title;
 };
 function stop(){
  turn++;clearTimeout(hideTimer);caption.hidden=true;
  if(source){const previous=source;source=null;activeGain=null;try{previous.stop();}catch{}}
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
 function cue(line,category,audioData,offset=0,duration=audioData?.duration,next){
  clearTimeout(hideTimer);
  last={id:line.id,category,text:line.text};
  caption.textContent=line.text;caption.hidden=false;
  hideTimer=setTimeout(()=>{caption.hidden=true;},Math.max(2400,(duration+.55)*1000||2400));
  if(!context||context.state!=='running'||!audioData)return true;
  try{
   const audio=context.createBufferSource(),gain=context.createGain();
   gain.gain.value=.59*volume;audio.buffer=audioData;
   audio.connect(gain);gain.connect(context.destination);
   source=audio;activeGain=gain;
   audio.onended=()=>{
    audio.disconnect();gain.disconnect();
    if(source===audio){source=null;activeGain=null;next?.();}
   };
   audio.start(0,offset,duration);spoken++;
  }catch{lastError=true;update();}
  return true;
 }

 function play(category,{urgent=false,followups=[]}={}){
  if(!enabled||!category||!manifest||document.hidden)return false;
  if(source&&!urgent)return false;
  const line=take(category,manifest[category]);if(!line)return false;
  stop();
  const ticket=turn;
  const addition=followups.length&&context?followupClip(followups[0],take,context).catch(()=>null):null;
  let ready;
  addition?.then(clip=>{ready=clip;});
  // A slow request simply stays silent; nothing wakes up after mute,
  // tab hiding, a new stroke, or the end of the context that requested it.
  return cue(line,category,buffer,line.start,line.duration,()=>{
   if(ticket===turn&&enabled&&!document.hidden&&ready)cue(ready.line,followups[0],ready.audio);
  });
 }
 button.addEventListener('click',()=>{
  enabled=!enabled;
  try{localStorage.setItem(preferenceKey,enabled?'on':'off');}catch{}
  if(enabled)unlock();else stop();update();
 });
 addEventListener('pagehide',stop);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
 update();
 function setVolume(value){
  volume=typeof value==='number'&&Number.isFinite(value)?Math.min(1,Math.max(0,value)):1;
  if(activeGain)activeGain.gain.setTargetAtTime(.59*volume,context.currentTime,.035);
 }
 return {unlock,play,stop,setVolume,get enabled(){return enabled;},
  status:()=>({enabled,loadState,last,spoken,playing:Boolean(source),context:context?.state??null})};
}
