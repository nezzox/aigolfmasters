import {hasGolfSeat,SESSION_KEY as V20_SESSION_KEY} from './releases/true-courses-78.5/multiplayer-client.mjs';
let storage;
try{storage=sessionStorage;}catch{}
const newest=new URL('./',import.meta.url);
newest.search=location.search;
let missingSince=null;
setInterval(()=>{
 if(hasGolfSeat(storage,V20_SESSION_KEY)){missingSince=null;return;}
 missingSince??=performance.now();
 if(performance.now()-missingSince>=1800)location.replace(newest.href);
},600);
