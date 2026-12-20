/** Let a visible progress stage paint before synchronous geometry or GPU work. */
export function yieldForPaint(){
 return new Promise(resolve=>{
  let frame=0,second=0;
  const finish=()=>{clearTimeout(timer);cancelAnimationFrame(frame);cancelAnimationFrame(second);resolve();};
  const timer=setTimeout(finish,90); // rAF is paused in background tabs.
  frame=requestAnimationFrame(()=>{second=requestAnimationFrame(finish);});
 });
}

export function courseLoading(dialog){
 const title=dialog.querySelector('h2'),detail=dialog.querySelector('p'),bar=dialog.querySelector('progress');
 dialog.addEventListener('cancel',event=>event.preventDefault());
 let revision=0;
 return function begin(name,first){
  const current=++revision;
  title.textContent=name;
  detail.textContent=first;
  bar.value=0;
  if(!dialog.open)dialog.showModal();
  return {
   stage(value,message){
    if(revision!==current)return;
    bar.value=value;detail.textContent=message;
   },
   finish(){
    if(revision===current&&dialog.open)dialog.close();
   },
  };
 };
}
