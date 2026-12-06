const KEY='agm.playerName';
const unsafeName=/[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/u;

export function cleanPlayerName(value){
 if(typeof value!=='string')return null;
 const name=value.trim().normalize('NFC');
 const length=[...name].length;
 return length>=2&&length<=24&&!unsafeName.test(name)?name:null;
}

export function playerNameSetup({onName=()=>{},onCancel=()=>{}}={}){
 const byId=id=>document.getElementById(id);
 const dialog=byId('player-name'),form=byId('player-name-form'),input=byId('player-name-input');
 const alert=byId('player-name-error'),cancel=byId('player-name-cancel');
 let name=null;
 try{name=cleanPlayerName(localStorage.getItem(KEY));}catch{/* Storage is optional for the current session. */}
 function showError(text=''){
  alert.textContent=text;
  if(text)input.setAttribute('aria-invalid','true');else input.removeAttribute('aria-invalid');
 }
 function open(){
  input.value=name??'';
  cancel.hidden=!name;
  showError();
  if(!dialog.open)dialog.showModal();
  input.focus();
 }
 function closeEdit(){
  if(!name)return;
  dialog.close();
  onCancel();
 }
 input.addEventListener('input',()=>showError());
 cancel.addEventListener('click',closeEdit);
 dialog.addEventListener('cancel',e=>{e.preventDefault();closeEdit();});
 form.addEventListener('submit',e=>{
  e.preventDefault();
  const next=cleanPlayerName(input.value);
  if(!next){showError('Enter a name with 2 to 24 characters and no control characters.');input.focus();return;}
  const firstTime=!name;
  name=next;
  try{localStorage.setItem(KEY,name);}catch{/* The validated name still works until the page closes. */}
  dialog.close();
  onName(name,{firstTime});
 });
 return {getName:()=>name,requireName:()=>{if(!name){open();return false;}return true;},editName:open};
}
