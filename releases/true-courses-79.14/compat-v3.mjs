import {hasPreviousGolfSeat} from './multiplayer-client.mjs?bridge=1';
let storage;
try{storage=sessionStorage;}catch{}
const newest=new URL('./',import.meta.url);
newest.search=location.search;
// Let the archived game finish its authenticated leave request first.
let missingSince=null;
setInterval(()=>{
 if(hasPreviousGolfSeat(storage)){missingSince=null;return;}
 missingSince??=performance.now();
 if(performance.now()-missingSince>=1800)location.replace(newest.href);
},600);
