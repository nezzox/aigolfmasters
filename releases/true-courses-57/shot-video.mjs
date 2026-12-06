const FPS=24,INTERVAL=1000/FPS,MAX_BYTES=16*1024*1024;
const FORMATS=['video/webm;codecs=vp8','video/mp4','video/webm'];
export function replayVideoSize(width,height){
 const scale=Math.min(1,960/width,540/height);
 const even=x=>Math.max(2,Math.floor(x*scale/2)*2);
 return [even(width),even(height)];
}

export function shotVideoCapture(source,changed=()=>{}){
 let current=null,last=null,pending=null;
 function clearLatest(){if(last?.url)URL.revokeObjectURL(last.url);last=null;}
 const supported=typeof globalThis.MediaRecorder==='function'&&typeof source?.captureStream==='function';
 function close(job,keep){
  if(current!==job)return;
  current=null;job.keep=keep;
  if(keep){
   if(pending)settled(pending,false);
   clearLatest();pending=job;changed();
   // An encoder that never returns must not retain buffers or hide a later clip.
   job.timeout=setTimeout(()=>settled(job,false),5000);
  }
  try{if(job.recorder.state!=='inactive')job.recorder.stop();else settled(job,false);}
  catch{settled(job,false);}
  if(!keep)settled(job,false);
 }
 function settled(job,ok){
  if(job.settled)return;
  job.settled=true;clearTimeout(job.timeout);
  if(current===job)current=null;
  for(const track of job.stream.getTracks())track.stop();
  if(pending===job){
   pending=null;
   if(ok&&job.keep&&job.frames>=2&&job.bytes){
    const type=job.chunks[0]?.type||job.recorder.mimeType||'video/webm';
    try{
     const ext=type.includes('mp4')?'mp4':'webm',url=URL.createObjectURL(new Blob(job.chunks,{type}));
     const name='ai-golf-'+job.info.course+'-hole-'+job.info.hole+'-shot-'+job.info.stroke+'.'+ext;
     last={...job.info,url,name,ext};
    }catch{/* Leave the export hidden if the browser cannot prepare a download. */}
   }
   changed();
  }
  job.chunks.length=0;
 }
 function start(key,info){
  if(!supported)return;
  if(current)close(current,false);
  let stream;
  try{
   const canvas=source.ownerDocument.createElement('canvas');
   [canvas.width,canvas.height]=replayVideoSize(source.width,source.height);
   const ctx=canvas.getContext('2d',{alpha:false});
   if(!ctx)return;
   stream=canvas.captureStream(0);
   let track=stream.getVideoTracks()[0],manual=typeof track?.requestFrame==='function';
   if(!manual){for(const t of stream.getTracks())t.stop();stream=canvas.captureStream(FPS);track=stream.getVideoTracks()[0];}
   if(!track)throw Error('No video track');
   const mimeType=FORMATS.find(type=>MediaRecorder.isTypeSupported?.(type));
   const recorder=new MediaRecorder(stream,{...(mimeType?{mimeType}:{}),videoBitsPerSecond:1800000});
   const job={key,info,canvas,ctx,stream,track,manual,recorder,chunks:[],bytes:0,frames:0,next:0,keep:false};
   recorder.ondataavailable=({data})=>{
    if((current!==job&&pending!==job)||!data.size)return;
    job.bytes+=data.size;
    if(job.bytes>MAX_BYTES){
     if(current===job)close(job,false);
     else settled(job,false);
     return;
    }
    job.chunks.push(data);
   };
   recorder.onstop=()=>settled(job,true);
   recorder.onerror=()=>{if(current===job)close(job,false);else settled(job,false);};
   recorder.start(500);current=job;
  }catch{for(const t of stream?.getTracks()??[])t.stop();}
 }
 return {
  start,
  frame(key,now){
   const job=current;
   if(!job||job.key!==key||now<job.next)return;
   // Called immediately after the WebGL draw, before its back buffer is cleared.
   job.next=Math.max(now-INTERVAL*.18,job.next)+INTERVAL;
   try{
    job.ctx.drawImage(source,0,0,job.canvas.width,job.canvas.height);
    if(job.manual)job.track.requestFrame();
    job.frames++;
   }catch{close(job,false);}
  },
  finish(key){
   if(current?.key===key){close(current,true);return;}
   // A newer shot with no complete capture must not advertise an older video.
   if(pending)settled(pending,false);
   clearLatest();changed();
  },
  discardExcept(key){
   if(current&&current.key!==key)close(current,false);
  },
  get latest(){return last;},

 };
}
