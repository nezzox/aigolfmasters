import {roundedTimber} from './vegetation.mjs';

// Original spring garden meshes, in the same position/RGB/material stream
// as the rest of the course. No extra scene, texture fetch or draw pass.
const TAU=Math.PI*2;
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const shade=(c,k)=>c.map(v=>Math.min(1,v*k));
const shift=(p,x,y,z)=>[p[0]+x,p[1]+y,p[2]+z];
const random=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296;};
const petals=[
 [.97,.64,.77], [.88,.40,.59], [1,.78,.85],
 [.99,.54,.73], [.78,.32,.49], [1,.85,.86]
];

export function drawSakuraTree({tri,quad,foliage,MAT,track,H,R,seed,detail=1}){
 const r=random(seed^0x087221e5),yaw=r()*TAU;
 const bark=shade([.31,.209,.204],.83+.28*r());
 const trunk=[-.018,.16,.34,.52,.70,.85,.96];
 roundedTimber(foliage,MAT.bark,trunk.map(t=>[track(t),R*(1.025-.67*t)]),
   bark,detail===2?9:6,{seed,flare:.175,knurl:.068});
 const blossom=MAT.sakuraBlossom??MAT.foliage; // packed RGB, unlike pine or treeLeaves texture cards

 // Three elevations and a biased outline form shallow, layered sprays.
 // Offset neighbouring sprays so the canopy never becomes one round ball.
 function spray(c,rx,ry,rz,tone,turn,key){
   const next=random(key),N=detail===2?6:5;
   const lobes=Array.from({length:N},()=>.70+.39*next());
   const top=shift(c,.19*rx,ry,-.13*rz),lower=shift(c,-.12*rx,-.69*ry,.15*rz);
   const upper=[],middle=[];
   for(let i=0;i<N;i++){
     const a=turn+i*TAU/N,w=lobes[i],u=rx*Math.cos(a)*w,v=rz*Math.sin(a)*w;
     upper.push(shift(c,.71*u+.12*rx,ry*(.52+.25*next()),.71*v-.05*rz));
     middle.push(shift(c,u,-ry*(.01+.28*next()),v));
   }
   for(let i=0;i<N;i++){
     const j=(i+1)%N, light=.92+next()*.14;
     if(detail===0){
       tri(foliage,shade(tone,light),blossom,top,middle[i],middle[j]);
     }else{
       tri(foliage,shade(tone,light*1.04),blossom,top,upper[i],upper[j]);
       quad(foliage,shade(tone,light*.98),blossom,upper[i],middle[i],middle[j],upper[j]);
     }
     tri(foliage,shade(tone,light*.77),blossom,lower,middle[j],middle[i]);
   }
 }
 // The nearest silhouettes have small notched five-petal flowers. They
 // point in alternating directions and sit on flowering branch ends.
 function flower(c,a,s,col){
   const dx=Math.cos(a),dz=Math.sin(a),slope=.32+.32*r();
   const pos=(u,v)=>shift(c,s*(dx*u-dz*v*slope),s*v*(1-slope),s*(dz*u+dx*v*slope));
   for(let i=0;i<5;i++){
     const t=a+i*TAU/5,p=(q,d)=>pos(Math.cos(t+q)*d,Math.sin(t+q)*d);
     quad(foliage,shade(col,.94+i*.025),blossom,p(0,.14),p(-.38,.83),p(-.12,1),p(.05,.91));
     quad(foliage,col,blossom,p(0,.14),p(.05,.91),p(.30,1),p(.43,.71));
   }
 }

 const crownTrack=track(.88),branchCount=detail>0?7:5;
 for(let j=0;j<branchCount;j++){
   const a=yaw+j*2.399963+(r()-.5)*.51,u=Math.cos(a),v=Math.sin(a);
   const up=.56+.325*r(),base=track(.31+.065*(j%4)+.065*r());
   const reach=H*(.18+.16*r())*(j%3===0?1.12:1),top=crownTrack[1]+(up-.88)*H;
   const elbow=shift(base,u*reach*.52,(top-base[1])*.64,v*reach*.52);
   const tip=[base[0]+u*reach-v*H*.033,top,base[2]+v*reach+u*H*.033];
   const drawLimb=detail>0||j%2===0;
   if(drawLimb){
     const rootRadius=R*(j%3===0?.55:.39);
     roundedTimber(foliage,MAT.bark,[[base,rootRadius],[elbow,rootRadius*.63],[tip,rootRadius*.13]],
       shade(bark,.92+r()*.19),detail===2?6:4,{seed:seed+j*111,knurl:.06});
   }
   for(let k=0;k<(detail===0?2:detail===1?3:4);k++){
     const t=k*.57-.83, distance=H*(.065+.057*r());
     const centre=shift(mix(elbow,tip,.72+.18*r()),distance*(u*Math.cos(t)-v*Math.sin(t)),
       H*(.015+.086*r()+.039*k),distance*(v*Math.cos(t)+u*Math.sin(t)));
     // Keep the index positive for negative map point IDs as well.
     const col=petals[((seed+j*3+k*5)>>>0)%petals.length];
     const scale=H*(.087+.049*r()),hub=mix(tip,centre,.63);
     if(drawLimb&&k<(detail===2?2:1))roundedTimber(foliage,MAT.bark,[[elbow,R*.21],[hub,R*.078],[centre,R*.028]],
       bark,4,{seed:seed+41*j+k,knurl:.026});
     spray(centre,scale*(.95+.37*r()),scale*(.43+.28*r()),scale*(.78+.32*r()),
       shade(col,.90+.12*r()),a+k*1.27,seed+j*107+k*131);
     if(detail===2&&k<3){
       const end=shift(centre,u*scale*.77,scale*.34,v*scale*.77);
       flower(end,a+.7*k,scale*(.16+.1*r()),shade(col,1.10));
     }
   }
 }
 // A high, airy spray breaks the central silhouette without hiding
 // the exposed forks and spreading, low branch habit underneath.
 for(let i=0;i<3;i++){
   const a=yaw+i*TAU/3,q=H*(.05+.055*r());
   spray(shift(crownTrack,Math.cos(a)*q,H*(.026+.059*r()),Math.sin(a)*q),
     H*(.084+.032*r()),H*.061,H*(.083+.038*r()),petals[(i*2+2)%petals.length],a,seed^i*1037);
 }
}

const lacquer=[.76,.233,.158], lacquerDark=[.45,.125,.095], deep=[.195,.214,.229];
const redWood=[.42,.235,.193], timber=[.298,.220,.178], plank=[.54,.369,.250];
const granite=[.405,.448,.419], moss=[.32,.40,.287], warm=[.86,.665,.371];

export function drawSakuraProps({tri,quad,box,bar,built,MAT,groundHeight,points}){
 for(const {kind,location:[x,z],tag} of points){
   if(!['torii','lantern','pavilion','bridge'].includes(kind))continue;
   const y=groundHeight(x,z),yaw=Number.isFinite(tag)?tag:Number.isFinite(tag?.yaw)?tag.yaw:0;
   const u=Math.cos(yaw),v=Math.sin(yaw);
   const at=(a,b,c)=>[x+u*a-v*c,y+b,z+v*a+u*c];
   const section=(b,x0,x1,z0,z1)=>[at(x0,b,z0),at(x1,b,z0),at(x1,b,z1),at(x0,b,z1)];
   const slab=(b,t,x0,x1,z0,z1,col,mat)=>{
     const p=section(b,x0,x1,z0,z1),q=section(b+t,x0,x1,z0,z1);
     if(Math.abs(yaw)<.00001){box(built,x+(x0+x1)/2,y+b+t/2,z+(z0+z1)/2,x1-x0,t,z1-z0,col,mat);return;}
     quad(built,shade(col,.83),mat,...p);
     quad(built,col,mat,...q);
     for(let i=0;i<4;i++){const j=(i+1)%4;quad(built,shade(col,.88+i*.024),mat,p[i],p[j],q[j],q[i]);}
   };
   const beam=(a,b,w,col,mat)=>bar(built,at(...a),at(...b),w,col,mat);
   function taper(a,z0,b,t,bottom,top,col,mat,N=8){
     const ring=(h,r)=>Array.from({length:N},(_,i)=>at(a+r*Math.cos(i*TAU/N),h,z0+r*Math.sin(i*TAU/N)));
     const p=ring(b,bottom),q=ring(b+t,top);
     for(let i=0;i<N;i++){
       const j=(i+1)%N;quad(built,shade(col,.85+i%4*.055),mat,p[i],p[j],q[j],q[i]);
       if(i>0&&i<N-1)tri(built,col,mat,q[0],q[i],q[j]);
     }
   }
   function roof(zero,w,d,H,col){
     // Pitched Japanese eaves: flat dark underside and subtly upturned
     // ends, with small rolled caps rather than a blocky point roof.
     const rows=12,tile=Math.min(.48,w/14);
     for(const side of [-1,1])for(let i=0;i<rows;i++){
       const a=-w/2+i*w/rows,b=a+w/rows;
       const top=(x,z)=>at(x,zero+H*(1-Math.pow(Math.abs(z)/(d/2),.73))+.29*Math.pow(2*x/w,4),z);
       const q=side*d/2,h=side*d*.275;
       for(const [l,f] of [[0,h],[h,q]])quad(built,shade(col,.91+.11*((i%3)/2)),MAT.roof,top(a,l),top(b,l),top(b,f),top(a,f));
       beam([a,zero+.29*Math.pow(2*a/w,4),q],[b,zero+.29*Math.pow(2*b/w,4),q],tile*.37,shade(col,.77),MAT.roof);
     }
     for(const side of [-1,1]){
       const a=side*w/2;
       tri(built,redWood,MAT.bark,at(a,zero+.20,-d/2),at(a,zero+H+.24,0),at(a,zero+.20,d/2));
     }
     beam([-w*.52,zero+H+.31,0],[w*.52,zero+H+.31,0],.18,deep,MAT.roof);
     for(const side of [-1,1])beam([side*w*.48,zero+H+.31,0],[side*w*.56,zero+H+.59,0],.15,deep,MAT.roof);
   }
   if(kind==='torii'){
     for(const a of [-1.57,1.57]){
       taper(a,0,-.17,.43,.33,.31,granite,MAT.stone);
       // Slightly inward posts, dark collars and red bracket.
       beam([a,.1,0],[a*.91,3.54,0],.38,lacquer,MAT.paint);
       slab(.13,.21,a-.234,a+.234,-.23,.23,deep,MAT.paint);
       slab(2.84,.22,a*.93-.25,a*.93+.25,-.28,.28,lacquerDark,MAT.paint);
     }
     slab(2.61,.24,-2.16,2.16,-.17,.17,lacquer,MAT.paint);
     slab(2.84,.60,-.20,.20,-.11,.11,lacquerDark,MAT.paint);
     slab(2.95,.32,-.13,.13,-.126,-.11,warm,MAT.paint);
     for(let i=-4;i<4;i++){
       const a=i*.60,b=a+.6,z0=.27;
       const rise=a=>.35*Math.pow(Math.abs(a)/2.4,2.2);
       beam([a,3.52+rise(a),0],[b,3.52+rise(b),0],.33,lacquer,MAT.paint);
       const cap=[at(a,3.67+rise(a),-z0),at(b,3.67+rise(b),-z0),at(b,3.67+rise(b),z0),at(a,3.67+rise(a),z0)];
       const top=cap.map(([x,y,z])=>[x,y+.17,z]);
       quad(built,deep,MAT.roof,...top);
       quad(built,deep,MAT.roof,cap[0],cap[1],top[1],top[0]);quad(built,deep,MAT.roof,cap[2],cap[3],top[3],top[2]);
       if(i===-4||i===3){const j=i===-4?0:1,k=i===-4?3:2;quad(built,deep,MAT.roof,cap[j],cap[k],top[k],top[j]);}
     }
   }else if(kind==='lantern'){
     taper(0,0,-.12,.24,.45,.37,moss,MAT.stone,6);
     taper(0,0,.12,.19,.34,.19,granite,MAT.stone,6);
     taper(0,0,.31,.62,.155,.13,granite,MAT.stone,6);
     taper(0,0,.92,.16,.22,.35,granite,MAT.stone,6);
     slab(1.05,.14,-.27,.27,-.27,.27,granite,MAT.stone);
     for(const a of [-.205,.205])for(const c of [-.205,.205])slab(1.19,.33,a-.052,a+.052,c-.052,c+.052,granite,MAT.stone);
     slab(1.25,.25,-.125,.125,-.125,.125,warm,MAT.paint);
     taper(0,0,1.49,.22,.415,.27,moss,MAT.stone,6);
     taper(0,0,1.70,.14,.27,.11,granite,MAT.stone,6);
     taper(0,0,1.84,.14,.102,.018,granite,MAT.stone,6);
   }else if(kind==='pavilion'){
     slab(-.21,.38,-3.18,3.18,-2.35,2.35,granite,MAT.stone);
     slab(.16,.18,-3.1,3.1,-2.33,2.33,plank,MAT.paint);
     for(const a of [-2.7,0,2.7])for(const c of [-1.9,1.9]){
       if(a===0&&c===-1.9)continue;
       slab(.32,2.45,a-.128,a+.128,c-.125,c+.125,timber,MAT.paint);
       slab(2.5,.20,a-.29,a+.29,c-.22,c+.22,lacquerDark,MAT.paint);
     }
     for(const c of [-1.9,1.9])beam([-3.12,2.59,c],[3.12,2.59,c],.28,redWood,MAT.paint);
     for(const a of [-2.7,2.7])for(const c of [-1.9,1.9])beam([a,1.72,c],[a,2.55,c*.62],.13,timber,MAT.paint);
     slab(2.73,.14,-3.59,3.59,-2.65,2.65,redWood,MAT.paint);
     for(let i=0;i<8;i++)slab(.34,.075,-2.55+i*.65,-2.48+i*.65,1.72,2.36,timber,MAT.paint);
     roof(2.86,7.3,5.7,1.25,[.27,.31,.343]);
   }else{
     const length=Math.max(7,Math.min(22,Number(tag?.length)||10));
     const turn=c=>1-(2*c/length)**2;
     const groundEnd=c=>groundHeight(x-v*c,z+u*c);
     const deckY=c=>.23+(1.42+.052*length)*turn(c)+
      ((groundEnd(-length/2)-y)*(1-(c/length+.5))+(groundEnd(length/2)-y)*(c/length+.5));
     const n=Math.ceil(length/.46), span=length/n, W=1.38;
     for(let i=0;i<n;i++){
       const c=-length/2+i*span,d=c+span,A=deckY(c),B=deckY(d),p=shade(plank,.89+(i%5)*.035);
       quad(built,p,MAT.paint,at(-W,A,c),at(W,A,c),at(W,B,d-.025),at(-W,B,d-.025));
       for(const a of [-W,W]){
         beam([a,A-.13,c],[a,B-.13,d],.29,redWood,MAT.paint);
         beam([a,A+.96,c],[a,B+.96,d],.153,lacquer,MAT.paint);
         beam([a,A+.53,c],[a,B+.53,d],.073,lacquerDark,MAT.paint);
         if(i%3===0||i===n-1){
           beam([a,A-.11,c],[a,A+1.06,c],.15,lacquer,MAT.paint);
           beam([a,A+1.02,c],[a,A+1.13,c],.19,deep,MAT.roof);
         }
       }
     }
   }
 }
}
