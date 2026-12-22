import {hasGolfSeat,V15_SESSION_KEY} from './multiplayer-client.mjs?bridge=13';
let storage;
try{storage=sessionStorage;}catch{}
const newest=new URL('./',import.meta.url);
newest.search=location.search;
let missingSince=null;
setInterval(()=>{
 if(hasGolfSeat(storage,V15_SESSION_KEY)){missingSince=null;return;}
 missingSince??=performance.now();
 if(performance.now()-missingSince>=1800)location.replace(newest.href);
},600);
