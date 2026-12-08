const BUILD=/^[a-zA-Z0-9._-]{1,64}$/;
export function newerBuild(current,manifest){
 const build=manifest?.build;
 return typeof current==='string'&&BUILD.test(current)&&typeof build==='string'&&BUILD.test(build)&&build!==current?build:null;
}
export function updateUrl(href,build){
 if(typeof build!=='string'||!BUILD.test(build))throw new TypeError('Invalid update build.');
 const url=new URL(href);
 url.searchParams.set('build',build);
 return url;
}

export function mountBuildUpdate({button,status,menuButton,menuStatus,current,canReload,askReload}){
 let candidate=null,running=false,opening=false;
 const announce=message=>{status.textContent=message;if(menuStatus)menuStatus.textContent=message;};
 // Compatibility pages keep an earlier multiplayer protocol until its seat is
 // released. Reloading from there cannot apply the latest game build.
 if(document.querySelector('meta[name=agm-compatibility]')){
  status.textContent='';
  const note='This lobby uses an earlier version. The latest version loads when you leave the lobby.';
  if(menuStatus)menuStatus.textContent=note;
  for(const control of [button,menuButton].filter(Boolean)){
   control.dataset.available='false';
   control.disabled=true;
   control.title=note;
   control.setAttribute('aria-label','Update managed by the active lobby');
  }
  return;
 }
 const buttonRef=button;
 function paint(){
  for(const button of [buttonRef,menuButton].filter(Boolean)){
  button.dataset.available=String(Boolean(candidate));
  button.disabled=!candidate||opening;
  button.title=candidate?'An update is available. Reload to apply.':'No update detected';
  button.setAttribute('aria-label',candidate?'Update available. Reload the game.':'No update detected');
  }
 }
 async function check(){
  if(running||document.visibilityState==='hidden')return;
  running=true;
  try{
   const url=new URL('./version.json',location.href);
   url.searchParams.set('check',String(Date.now()));
   const response=await fetch(url,{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(6000)});
   if(!response.ok)return;
   const next=newerBuild(current,await response.json());
   if(next&&!candidate)announce('Game update available.');
   if(!next&&candidate)announce('');
   candidate=next;paint();
  }catch{/* A short network interruption should not interrupt a round. */}
  finally{running=false;}
 }
 async function reload(){
  if(!candidate||opening)return;
  if(!canReload()){announce('Wait for the shot or replay to finish, then update.');return;}
  opening=true;paint();
  const build=candidate;
  try{
   if(!await askReload())return;
   const url=updateUrl(location.href,build);
   url.searchParams.set('check',String(Date.now()));
   const response=await fetch(url,{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(7000)});
   const doc=response.ok?new DOMParser().parseFromString(await response.text(),'text/html'):null;
   if(doc?.querySelector('meta[name=agm-build]')?.content!==build){
    announce('The new version is still publishing. Try again in a moment.');return;
   }
   if(!canReload()){announce('Wait for the shot or replay to finish, then update.');return;}
   location.replace(url.href);
  }catch{announce('Could not load the update. Try again when online.');}
  finally{opening=false;paint();}
 }
 for(const control of [button,menuButton].filter(Boolean))control.addEventListener('click',reload);
 paint();void check();
 setInterval(check,60_000);
 addEventListener('focus',check);
 document.addEventListener('visibilitychange',check);
}
