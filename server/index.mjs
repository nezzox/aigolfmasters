import http from 'node:http';
import {pathToFileURL} from 'node:url';
import {realpathSync} from 'node:fs';
import {createGame,GameError,PROTOCOL_VERSION} from './game.mjs';

const DEFAULT_ORIGIN='https://nezzox.github.io';
const BODY_LIMIT=4096, MAX_RATE_BUCKETS=4096;
const minute=60_000;
const RATE={all:540,write:150,create:7,join:32};
const exactOrigin=s=>{
 try{const u=new URL(s);return (u.protocol==='https:'||u.protocol==='http:')&&u.origin===s;}catch{return false;}
};
export function createServer({origins=[],trustProxy=false,clock=Date.now,maxRooms=80,sweepInterval=5000,allowDraft=false}={}){
 const allow=new Set([DEFAULT_ORIGIN,...origins]);
 if(![...allow].every(exactOrigin))throw new Error('All origins must be exact http(s) origins without a trailing slash.');
 const game=createGame({clock,maxRooms,allowDraft});
 const rates=new Map();
 function prune(){
   const now=clock();
   game.prune(now);
   const bucket=Math.floor(now/minute);
   for(const [key,value] of rates)if(value.bucket!==bucket)rates.delete(key);
 }
 const server=http.createServer({requestTimeout:12_000,headersTimeout:8000,keepAliveTimeout:5000,maxHeaderSize:8192},async(req,res)=>{
   const origin=req.headers.origin;
   res.setHeader('X-AGM-Protocol',PROTOCOL_VERSION);
   res.setHeader('Cache-Control','no-store');
   res.setHeader('Content-Type','application/json; charset=utf-8');
   res.setHeader('X-Content-Type-Options','nosniff');
   res.setHeader('Vary','Origin');
   function reply(status,value){res.writeHead(status);res.end(value===undefined?undefined:JSON.stringify(value));}
   try{
     if(origin!==undefined){
       if(!allow.has(origin))throw new GameError(403,'origin_denied','This site is not allowed to use multiplayer.');
       res.setHeader('Access-Control-Allow-Origin',origin);
       res.setHeader('Access-Control-Expose-Headers','X-AGM-Protocol');
     }
     if(!req.url||req.url.length>256||!req.url.startsWith('/'))throw new GameError(400,'invalid_request','Invalid route.');
     const url=new URL(req.url,'http://127.0.0.1');
     const path=url.pathname;
     const get=path==='/api/health'||path==='/api/state';
     const post=path==='/api/create'||path==='/api/join'||path==='/api/command';
     if(!get&&!post)throw new GameError(404,'route_not_found','Multiplayer route not found.');
     const method=get?'GET':'POST';
     res.setHeader('Allow',method+', OPTIONS');
     if(req.method==='OPTIONS'){
       const requestedMethod=req.headers['access-control-request-method'];
       if(requestedMethod&&requestedMethod!==method)throw new GameError(405,'method_not_allowed','Method not allowed.');
       res.setHeader('Access-Control-Allow-Methods',method+', OPTIONS');
       res.setHeader('Access-Control-Allow-Headers','Content-Type, Authorization');
       res.setHeader('Access-Control-Max-Age','600');
       reply(204);return;
     }
     if(req.method!==method)throw new GameError(405,'method_not_allowed','Method not allowed.');
     if(path==='/api/health'){reply(200,{ok:true,protocol:PROTOCOL_VERSION});return;}
     const ip=req.socket.remoteAddress??'';
     const forwarded=req.headers['x-real-ip'];
     const key=trustProxy&&['127.0.0.1','::1','::ffff:127.0.0.1'].includes(ip)&&typeof forwarded==='string'&&/^([a-fA-F\d:.]{1,50})$/.test(forwarded)?forwarded:ip;
     const bucket=Math.floor(clock()/minute);
     let counter=rates.get(key);
     if(!counter||counter.bucket!==bucket){
       if(rates.size>=MAX_RATE_BUCKETS)prune();
       if(rates.size>=MAX_RATE_BUCKETS&&!counter)throw new GameError(429,'rate_limited','Too many requests. Try again shortly.');
       counter={bucket,all:0,write:0,create:0,join:0};rates.set(key,counter);
     }
     if(++counter.all>RATE.all||(post&&++counter.write>RATE.write)||
       (path==='/api/create'&&++counter.create>RATE.create)||(path==='/api/join'&&++counter.join>RATE.join)){
       res.setHeader('Retry-After',Math.ceil((minute-clock()%minute)/1000));
       throw new GameError(429,'rate_limited','Too many requests. Try again shortly.');
     }
     if(path==='/api/state'){
       const code=url.searchParams.get('code'),after=url.searchParams.get('chatAfter');
       if(!code||url.searchParams.size!==(after===null?1:2)||url.searchParams.getAll('code').length!==1||
          (after!==null&&(!/^\d{1,16}$/.test(after)||!Number.isSafeInteger(Number(after)))))
         throw new GameError(400,'invalid_request','Provide a lobby code and, optionally, a chat position.');
       reply(200,game.read(code,bearer(req),after===null?undefined:Number(after)));return;
     }
     if(url.search)throw new GameError(400,'invalid_request','Unexpected query parameters.');
     const body=await readJson(req);
     if(path==='/api/create'){reply(201,await game.create(body));return;}
     if(path==='/api/join'){reply(200,game.join(body));return;}
     const token=bearer(req);
     if(token!==undefined){
       if(body.token!==undefined&&body.token!==token)throw new GameError(401,'unauthorized','Conflicting credentials.');
       body.token=token;
     }
     reply(200,game.command(body));
   }catch(error){
     if(res.destroyed||res.headersSent)return;
     // Do not log request payloads, query strings, tokens or room codes.
     if(!(error instanceof GameError))console.error('AI Golf server:',error?.stack??error?.name??'Unknown error');
     reply(error instanceof GameError?error.status:500,{error:error instanceof GameError?error.message:'Multiplayer is temporarily unavailable.',errorCode:error instanceof GameError?error.code:'server_error'});
     if(!req.complete)req.resume();
   }
 });
 server.maxConnections=160;
 server.game=game;
 const timer=setInterval(prune,sweepInterval);
 timer.unref();
 server.once('close',()=>clearInterval(timer));
 return server;
}
function bearer(req){
 const h=req.headers.authorization;
 if(h===undefined)return undefined;
 const token=typeof h==='string'&&(/^Bearer ([A-Za-z0-9_-]{32})$/i.exec(h)?.[1]);
 if(!token)throw new GameError(401,'unauthorized','Use the lobby session token.');
 return token;
}
async function readJson(req){
 const type=req.headers['content-type']?.split(';')[0].trim().toLowerCase();
 if(type!=='application/json')throw new GameError(415,'json_required','Use application/json.');
 if(Number(req.headers['content-length']??0)>BODY_LIMIT)throw new GameError(413,'body_too_large','Request body is too large.');
 const chunks=[];
 let n=0;
 // Drain an oversized chunked request without retaining it or destroying the
 // socket before the 413 response can be sent.
 for await(const part of req){
   n+=part.length;
   if(n<=BODY_LIMIT)chunks.push(part);
   else chunks.length=0;
 }
 if(n>BODY_LIMIT)throw new GameError(413,'body_too_large','Request body is too large.');
 try{
   const obj=JSON.parse(Buffer.concat(chunks).toString('utf8'));
   if(!obj||typeof obj!=='object'||Array.isArray(obj))throw Error();
   return obj;
 }catch{throw new GameError(400,'invalid_json','Request body must be a JSON object.');}
}
if(process.argv[1]&&pathToFileURL(realpathSync(process.argv[1])).href===import.meta.url){
 const host=process.env.AGM_HOST||'127.0.0.1';
 const port=Number(process.env.AGM_PORT||8793);
 if(!Number.isInteger(port)||port<1||port>65535)throw new Error('Invalid AGM_PORT.');
 const origins=(process.env.AGM_ALLOWED_ORIGINS??'').split(',').map(x=>x.trim()).filter(Boolean);
 const server=createServer({origins,trustProxy:process.env.AGM_TRUST_PROXY==='1'});
 server.listen(port,host,()=>console.log('AI Golf multiplayer is listening on '+host+':'+port));
 process.once('SIGINT',()=>server.close());
 process.once('SIGTERM',()=>server.close());
}
