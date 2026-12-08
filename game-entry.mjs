import {previousGolfPage} from './multiplayer-client.mjs?bridge=13';

let storage;
try{storage=sessionStorage;}catch{}
const previous=previousGolfPage(storage);
if(previous){
 const next=new URL(previous,import.meta.url);
 next.search=location.search;
 location.replace(next.href);
}else{
 const build=document.querySelector('meta[name=agm-build]')?.content;
 if(!/^[A-Za-z0-9][A-Za-z0-9._-]{0,47}$/.test(build??''))throw Error('Missing game build.');
 await import(new URL('./releases/'+build+'/app.mjs',import.meta.url));
}
