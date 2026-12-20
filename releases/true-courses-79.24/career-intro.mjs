let pending=null;

export function playCareerIntro({muted=false,volume=1}={}){
 if(pending)return pending;
 const dialog=document.createElement('dialog');
 dialog.className='career-intro';
 dialog.setAttribute('aria-label','AI Golf Masters career introduction');
 const video=document.createElement('video');
 video.playsInline=true;
 video.muted=muted;
 video.volume=volume;
 video.preload='none';
 video.setAttribute('aria-label','Career introduction video');
 const footer=document.createElement('footer');
 const play=document.createElement('button'),skip=document.createElement('button');
 play.type=skip.type='button';
 play.className='glass small';skip.className='primary';
 play.textContent='Play intro';play.hidden=true;
 skip.textContent='Skip intro';skip.autofocus=true;
 footer.append(play,skip);dialog.append(video,footer);
 document.body.append(dialog);

 const result=new Promise(resolve=>{
  let finished=false,timer,attempt=0,index=0;
  const formats=['webm','mp4'];
  const finish=()=>{
   if(finished)return;
   finished=true;
   clearTimeout(timer);
   video.pause();
   video.removeAttribute('src');video.load();
   if(dialog.open)dialog.close();
   dialog.remove();
   resolve();
  };
  const start=()=>{
   if(finished)return;
   const ticket=++attempt;
   play.hidden=true;
   const playback=video.play();
   playback?.catch(error=>{
    if(finished||ticket!==attempt)return;
    if(error.name==='NotAllowedError'){play.hidden=false;play.focus();}
    else if(error.name!=='AbortError')fallback();
   });
  };
  const source=()=>{
   video.src=new URL('./media/career-intro.'+formats[index],document.baseURI).href;
   start();
  };
  const fallback=()=>{
   if(finished)return;
   if(++index>=formats.length){finish();return;}
   source();
  };
  dialog.addEventListener('close',finish);
  video.addEventListener('ended',finish);
  video.addEventListener('error',()=>{if(video.error)fallback();});
  video.addEventListener('playing',()=>clearTimeout(timer));
  skip.onclick=finish;play.onclick=start;
  try{dialog.showModal();}
  catch{finish();return;}
  timer=setTimeout(()=>{if(play.hidden)finish();},9500);
  source();
 });
 pending=result.finally(()=>{pending=null;});
 return pending;
}
