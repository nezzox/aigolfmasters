import {peerBallInk} from './ball3d.mjs';
import {surface,height,burnZ,tee,pin,bounds,currentHole,OLD_COURSE_ID} from './course.mjs';
import {dykeBunkers,dryStoneEdge} from './hole-two.mjs';
import {pathPoint} from './golf.mjs';
import {greenElevationRange,greenShade,greenPalette,drawGreenContours} from './green-relief.mjs';
const isGreen=(x,z)=>surface(x,z)==='green';
const ink={out:'#102632',heavy:'#1b393a',rough:'#234a46',fairway:'#397360',green:'#50a17e',tee:'#638878',water:'#1c5470',sand:'#8c6844',gravel:'#5e6772'};
const instrument={board:'#0b1722',trace:'#89e2fa',aim:'#f5cf7a',pin:'#ffae93',peer:'#715dd2',peerLine:'#bfb3ff',light:'#edfaff',tag:'#122538'};
const mapUnits=[.01,.02,.05,.1,.2,.5,1,2,5,10,20,50,100,200,500];
export function tacticalGridStep(scale){
 return mapUnits.find(step=>step*scale>=36)??mapUnits.at(-1);
}
function drawGrid(ctx,project,inverse,w,h,scale){
 if(!Number.isFinite(scale)||scale<=0)return;
 const step=tacticalGridStep(scale);
 const [left,top]=inverse([0,0]),[right,bottom]=inverse([w,h]);
 ctx.save();
 for(let major=0;major<=1;major++){
  ctx.beginPath();
  const layer=(start,end,fn)=>{
   for(let i=Math.ceil(start/step);i*step<=end;i++){
    if(Number(i%5===0)!==major)continue;
    fn(i*step);
   }
  };
  layer(left,right,x=>{const [sx]=project([x,0]);ctx.moveTo(sx,0);ctx.lineTo(sx,h);});
  layer(bottom,top,z=>{const [,sy]=project([0,z]);ctx.moveTo(0,sy);ctx.lineTo(w,sy);});
  ctx.strokeStyle=major?'#a1f2e936':'#94efdf21';ctx.lineWidth=1;ctx.stroke();
 }
 ctx.strokeStyle='#a1f2e96b';ctx.lineWidth=1;ctx.beginPath();
 for(const [x,y,dx,dy] of [[5,5,1,1],[w-5,5,-1,1],[5,h-5,1,-1],[w-5,h-5,-1,-1]]){
  ctx.moveTo(x+dx*10,y);ctx.lineTo(x,y);ctx.lineTo(x,y+dy*10);
 }
 ctx.stroke();ctx.restore();
}
const random=n=>{const x=Math.sin(n*12.9898)*43758.5453;return x-Math.floor(x);};
export function cupMarkerPosition(x,y,w,h){
 const inset=26,cx=w/2,cy=h/2,dx=x-cx,dy=y-cy;
 if(x>=12&&x<=w-12&&y>=12&&y<=h-12)return {x,y,off:false};
 const t=Math.min((cx-inset)/Math.abs(dx),(cy-inset)/Math.abs(dy));
 return {x:cx+dx*t,y:cy+dy*t,off:true,angle:Math.atan2(dy,dx)};
}
// Keep the anchor at the public world position. Badges can fan out, since
// everyone may start at the same tee, but never move the actual ball.
export function playerBallBadges(players,project,w,h,reserved=[]){
 const inset=13,cx=w/2,cy=h/2;
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
 const inFrame=([x,y])=>x>=inset&&x<=w-inset&&y>=inset&&y<=h-inset;
 const taken=reserved.filter(([x,y])=>x>=0&&x<=w&&y>=0&&y<=h);
 return players.map(({number,ball})=>{
  const [x,y]=project(ball),dx=x-cx,dy=y-cy,off=!inFrame([x,y]);
  const t=off?Math.min(1,(cx-inset)/Math.max(Math.abs(dx),.001),(cy-inset)/Math.max(Math.abs(dy),.001)):1;
  const anchor=[cx+dx*t,cy+dy*t];
  let badge=anchor,best=-Infinity;
  for(const radius of [0,20,36,53]){
   const attempts=radius===0?1:12;
   for(let j=0;j<attempts;j++){
    const angle=j*Math.PI*2/attempts-Math.PI/2;
    const q=[clamp(anchor[0]+radius*Math.cos(angle),inset,w-inset),
      clamp(anchor[1]+radius*Math.sin(angle),inset,h-inset)];
    const nearest=Math.min(23,...taken.map(([u,v])=>Math.hypot(q[0]-u,q[1]-v)));
    const cost=nearest-.085*Math.hypot(q[0]-anchor[0],q[1]-anchor[1]);
    if(cost>best){best=cost;badge=q;}
   }
  }
  taken.push(badge);
  return {number,anchor,badge,off,angle:Math.atan2(dy,dx)};
 });
}
function drawPlayerBadges(ctx,markers){
 ctx.save();
 for(const {number,anchor,badge,off,angle} of markers){
  const [x,y]=badge,ink=peerBallInk(number);
  if(Math.hypot(x-anchor[0],y-anchor[1])>2){
   ctx.strokeStyle=ink;ctx.lineWidth=1.35;
   ctx.beginPath();ctx.moveTo(...anchor);ctx.lineTo(x,y);ctx.stroke();
   if(!off){ctx.fillStyle=instrument.peer;ctx.beginPath();ctx.arc(...anchor,2.1,0,Math.PI*2);ctx.fill();}
  }
  if(off){
   ctx.save();ctx.translate(x,y);ctx.rotate(angle);
   ctx.beginPath();ctx.moveTo(12,0);ctx.lineTo(3,-4.5);ctx.lineTo(3,4.5);ctx.closePath();
   ctx.fillStyle=instrument.peer;ctx.fill();ctx.strokeStyle=ink;ctx.lineWidth=1;ctx.stroke();ctx.restore();
  }
  ctx.beginPath();ctx.arc(x,y,7.5,0,Math.PI*2);ctx.fillStyle=instrument.peer;ctx.fill();
  ctx.strokeStyle=ink;ctx.lineWidth=1.4;ctx.stroke();
  ctx.fillStyle=instrument.light;ctx.font='bold 9px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText(number,x,y+.4);
 }
 ctx.restore();
}
// A drag keeps the same world point under the pointer. The map's screen Y
// axis is the inverse of its course-forward Z axis at every zoom level.
export function panMapCentre(centre,dx,dy,scale,limits){
 const [x0,x1,z0,z1]=limits;
 return [Math.max(x0,Math.min(x1,centre[0]-dx/scale)),
         Math.max(z0,Math.min(z1,centre[1]+dy/scale))];
}
export function zoomMapCentre(centre,focus,oldZoom,newZoom){
 const ratio=oldZoom/newZoom;
 return focus.map((v,i)=>v+(centre[i]-v)*ratio);
}
function offMapMarker(ctx,m,w,h,label){
 ctx.save();
 ctx.translate(m.x,m.y);
 ctx.save();ctx.rotate(m.angle);
 ctx.fillStyle=instrument.tag;ctx.strokeStyle=instrument.light;ctx.lineWidth=1.5;
 ctx.beginPath();ctx.moveTo(10,0);ctx.lineTo(-2,-5.7);ctx.lineTo(-2,5.7);ctx.closePath();ctx.fill();ctx.stroke();
 ctx.restore();
 ctx.font='bold 9px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
 const tw=Math.ceil(ctx.measureText(label).width)+10;
 const bx=Math.min(w-m.x-tw-3,Math.max(3-m.x,-tw/2)),by=m.y<33?12:-22;
 ctx.fillStyle=instrument.tag;ctx.fillRect(bx,by,tw,13);
 ctx.fillStyle=instrument.light;ctx.fillText(label,bx+tw/2,by+6.7);ctx.restore();
}
export function planner(canvas){
 const ctx=canvas.getContext('2d'),base=document.createElement('canvas'),paper=base.getContext('2d');
 let tx=p=>p,inverse=p=>p,key='',scale=1,reliefKey='',relief,painted=null;
 const screen=e=>{
    const b=canvas.getBoundingClientRect();return [(e.clientX-b.left)*canvas.width/b.width,(e.clientY-b.top)*canvas.height/b.height];
 };
 function draw({from,target,max,curve,shot,actual,enabled,hasAim=true,green=false,greenProjection=green,putting=false,zoomLevel=1,centre=null,panning=false,moving=false,otherBalls=[]}){
   const w=canvas.width,h=canvas.height,old=currentHole.courseId===OLD_COURSE_ID,dyke=old&&currentHole.number===2,burn=old&&currentHole.number===1;
   const [x0,x1,z0,z1]=bounds;
   const dist=Math.hypot(pin[0]-from[0],pin[1]-from[1]),near=dist<35||greenProjection;
   const zoom=greenProjection?Math.max(.92,dist*1.08+.55):near?Math.max(14,dist*1.15):0;
   const xMid=centre?.[0]??(near?(from[0]+pin[0])/2:burn||dyke?6:(x0+x1)/2),zMid=centre?.[1]??(near?(from[1]+pin[1])/2:dyke?219:burn?181:(z0+z1)/2);
   const layer=[currentHole.courseId,currentHole.number,w,h,zoom,green,greenProjection].join(',');
   const zoomKey=[layer,zoomLevel,xMid,zMid].join(',');
   if(zoomKey!==key){
    key=zoomKey;
    scale=zoomLevel*(greenProjection?Math.min(h-40,w-34)/(zoom*2):zoom?(h-54)/(zoom*2):Math.min((h-45)/(dyke?465:burn?377:z1-z0),(w-32)/(burn||dyke?195:x1-x0)));
    tx=([x,z])=>[w/2+(x-xMid)*scale,h/2-(z-zMid)*scale];
    inverse=([x,y])=>[xMid+(x-w/2)/scale,zMid-(y-h/2)/scale];
   }
   const live=panning||moving;
   const rasterInView=()=>{
    if(painted?.layer!==layer)return false;
    const ratio=scale/painted.scale,[x,y]=tx([painted.xMid,painted.zMid]);
    const halfW=w*ratio/2,halfH=h*ratio/2;
    const overlap=(size,at,half)=>Math.max(0,Math.min(size,at+half)-Math.max(0,at-half));
    return overlap(w,x,halfW)*overlap(h,y,halfH)>=w*h*.82;
   };
   if(!(live&&rasterInView())&&(painted?.key!==zoomKey||painted.coarse&&!live)){
    painted={key:zoomKey,layer,xMid,zMid,scale,coarse:live};
    base.width=w;base.height=h;
    paper.fillStyle=instrument.board;paper.fillRect(0,0,w,h);
    const step=live?8:2;
    const reliefID=green?[currentHole.courseId,currentHole.number,...from].join(','):'';
    if(reliefKey!==reliefID){
      reliefKey=reliefID;
      const centre=pin.map((v,i)=>(v+from[i])*.5),radius=Math.max(1.05,Math.min(45,dist*1.10+.55));
      relief=green?greenElevationRange(pin,height,isGreen,{centre,radius}):null;
    }
    for(let j=0;j<h;j+=step)for(let i=0;i<w;i+=step){
      const [x,z]=inverse([i,j]),s=surface(x,z);
      if(!zoom&&(burn||dyke?(z<-13||z>(dyke?452:382)||Math.abs(x)>95):(z<z0||z>z1||x<x0||x>x1)))continue;
      const shaded=relief&&s==='green';
      paper.globalAlpha=shaded?1:.83+.15*random(i*231+j);
      paper.fillStyle=shaded?greenPalette[greenShade(height(x,z),relief)]:ink[s];paper.fillRect(i,j,step,step);
    }
    paper.globalAlpha=1;
    drawGrid(paper,tx,inverse,w,h,scale);
    paper.lineWidth=1;paper.strokeStyle='#91b3c189';paper.setLineDash([2,4]);
    if(dyke){
      paper.beginPath();
      for(let z=-13;z<=452;z+=5){const p=tx([dryStoneEdge(z),z]);z===-13?paper.moveTo(...p):paper.lineTo(...p);}
      paper.stroke();
    }else if(burn){
      const b=tx([-64,-14]),c=tx([83,381]);paper.strokeRect(b[0],c[1],c[0]-b[0],b[1]-c[1]);
    }
    paper.setLineDash([]);
    if(relief&&!live)drawGreenContours(paper,w,h,inverse,height,isGreen,relief,false);
    const label=(s,p,dX=0,dY=0,col='#b4cfd5')=>{
      const [x,y]=tx(p);paper.font='9px ui-monospace, monospace';paper.textAlign='left';
      paper.lineWidth=2.7;paper.lineJoin='round';paper.strokeStyle='#0b1722d9';
      paper.strokeText(s,x+dX,y+dY);paper.fillStyle=col;paper.fillText(s,x+dX,y+dY);
    };
    if(dyke){
     if(!zoom){
      label("Cheape's bunker",dykeBunkers[0].slice(0,2),-54,-6,'#f4ca89');
      label('Double green (2 / 16)',[-18,438],-42,-8);
      label('Gorse',[56,160],3,1);label('Second tee',tee,11,0);
     }
    }else if(burn){
     label('Swilcan Burn',[16,burnZ(16)],8,-8,'#9bdefb');
     if(!zoom){label('Burn',[23,353],9,-9);label('Shared fairway',[-2,175],-3,3);label('First tee',tee,11,0);label('Rough',[-46,232],-8,0);}
    }
    if(!old&&!zoom&&currentHole.route?.length){
     paper.strokeStyle='#96b7bf60';paper.lineWidth=1.1;paper.setLineDash([6,5]);
     paper.beginPath();
     currentHole.route.forEach((point,i)=>i===0?paper.moveTo(...tx(point)):paper.lineTo(...tx(point)));
     paper.stroke();paper.setLineDash([]);
    }
    if(!burn&&!dyke&&!zoom){
     for(const [name,x,z] of currentHole.landmarks??[]){
      const [px,py]=tx([x,z]);paper.font='9px ui-monospace, monospace';
      const offset=px+paper.measureText(name).width+11<w?7:-paper.measureText(name).width-7;
      if(py>15&&py<h-16)label(name,[x,z],offset,-5);
     }
     label('Tee',tee,11,0);
    }
    const bar=[100,50,20,10,5,2,1,.5,.25,.1,.05].find(v=>v*scale<=w*.24)??.025,sx=14,sy=h-11;
    paper.strokeStyle='#9cbcc8';paper.beginPath();paper.moveTo(sx,sy-3);paper.lineTo(sx,sy);paper.lineTo(sx+bar*scale,sy);paper.lineTo(sx+bar*scale,sy-3);paper.stroke();
    paper.fillStyle='#b9dbe5';paper.textAlign='left';paper.font='9px ui-monospace, monospace';paper.fillText(bar+' m',sx,sy-5);
    paper.textAlign='right';paper.fillText(green?'ELEVATION':'LOCAL GRID',w-13,sy);
   }
   ctx.fillStyle=instrument.board;ctx.fillRect(0,0,w,h);
   const ratio=scale/painted.scale,[rx,ry]=tx([painted.xMid,painted.zMid]);
   ctx.drawImage(base,rx-w*ratio/2,ry-h*ratio/2,w*ratio,h*ratio);
   const dot=(p,r,stroke,fill)=>{
     const [x,y]=tx(p);ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.lineWidth=1.5;ctx.strokeStyle=stroke;ctx.stroke();}
   };
   const flag=tx(pin);
   if(!green){
     const m=cupMarkerPosition(...flag,w,h);
     if(m.off)offMapMarker(ctx,m,w,h,'PIN OFF MAP');
     else{
       ctx.strokeStyle=instrument.pin;ctx.fillStyle=instrument.pin;ctx.lineWidth=1.1;
       ctx.beginPath();ctx.moveTo(m.x,m.y+3);ctx.lineTo(m.x,m.y-11);ctx.lineTo(m.x+9,m.y-8);ctx.lineTo(m.x,m.y-5);ctx.stroke();ctx.fill();
     }
   }
   if(enabled){
     if(!green){ctx.beginPath();ctx.arc(...tx(from),max*scale,0,Math.PI*2);ctx.strokeStyle='#a6ebc36b';ctx.lineWidth=1;ctx.setLineDash([3,5]);ctx.stroke();ctx.setLineDash([]);}
   }
   if(enabled&&hasAim){
     const landing=tx(target);
     if(shot&&!putting){
       ctx.strokeStyle=instrument.trace;ctx.lineWidth=1.45;ctx.setLineDash([4,3]);ctx.beginPath();
       ctx.moveTo(...tx(from));
       const landingFrame=shot.frames.findIndex(f=>f.phase==='contact');
       const stop=landingFrame>=0?landingFrame:shot.frames.length-1;
       for(let i=3;i<stop;i+=3){const f=shot.frames[i];ctx.lineTo(...tx([f.x,f.z]));}
       ctx.lineTo(...tx(shot.landing));ctx.stroke();
       ctx.beginPath();ctx.moveTo(...tx(shot.landing));ctx.lineTo(...tx(shot.result==='water'||shot.result==='out'?shot.landing:shot.end));ctx.stroke();ctx.setLineDash([]);
       dot(shot.landing,3.8,instrument.trace,shot.result==='water'||shot.result==='out'?'#d99252':instrument.board);
       if(shot.result==='stopped')dot(shot.end,3,instrument.trace);
     }
     let reach=Math.hypot(target[0]-from[0],target[1]-from[1]);
     ctx.beginPath();ctx.moveTo(...tx(from));
     for(let i=1;i<=35;i++)ctx.lineTo(...tx(pathPoint(from,target,curve,i/35)));
     ctx.lineWidth=4;ctx.strokeStyle='#111f31b9';ctx.stroke();ctx.lineWidth=1.8;ctx.strokeStyle=instrument.aim;ctx.stroke();
     if(!putting&&reach*scale>24)dot(pathPoint(from,target,curve,.5),5,instrument.aim,instrument.board);
     if(putting){
      ctx.strokeStyle=instrument.aim;ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(landing[0]-4,landing[1]);ctx.lineTo(landing[0]+4,landing[1]);ctx.moveTo(landing[0],landing[1]-4);ctx.lineTo(landing[0],landing[1]+4);ctx.stroke();
      if(shot?.frames.length>1){
       ctx.save();ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(...tx(from));
       const end=shot.frames.length-1,skip=Math.max(1,Math.floor(end/85));
       for(let i=skip;i<end;i+=skip){const f=shot.frames[i];ctx.lineTo(...tx([f.x,f.z]));}
       const last=shot.frames[end];ctx.lineTo(...tx([last.x,last.z]));
       ctx.setLineDash([4,3]);ctx.lineWidth=3.8;ctx.strokeStyle=instrument.board;ctx.stroke();
       ctx.lineWidth=1.9;ctx.strokeStyle=instrument.trace;ctx.stroke();ctx.restore();
       if(shot.result==='stopped')dot(shot.end,3.8,instrument.trace,instrument.board);
      }
     }else{
      dot(target,6.6,instrument.aim,instrument.board);
      ctx.beginPath();
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
       ctx.moveTo(landing[0]+dx*4,landing[1]+dy*4);ctx.lineTo(landing[0]+dx*9,landing[1]+dy*9);
      }
      ctx.strokeStyle=instrument.aim;ctx.lineWidth=1.1;ctx.stroke();
     }
   }
   if(green){
     const m=cupMarkerPosition(...flag,w,h);
     if(m.off)offMapMarker(ctx,m,w,h,'CUP OFF MAP');
     else{
       ctx.save();ctx.translate(m.x,m.y);
       ctx.beginPath();ctx.arc(0,0,6.8,0,Math.PI*2);ctx.strokeStyle=instrument.light;ctx.lineWidth=3.5;ctx.stroke();
       ctx.strokeStyle='#192e36';ctx.lineWidth=1.6;ctx.stroke();
       const hoverY=m.y<33?12:-22;
       const bx=Math.min(w-m.x-34,Math.max(3-m.x,-14)),by=hoverY;
       ctx.fillStyle=instrument.tag;ctx.fillRect(bx,by,31,13);
       ctx.font='bold 9px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
       ctx.fillStyle=instrument.light;ctx.fillText('CUP',bx+15.5,by+6.7);ctx.restore();
     }
   }
   const f=cupMarkerPosition(...flag,w,h);
   const badges=playerBallBadges(otherBalls,tx,w,h,[tx(actual||from),[f.x,f.y],...(hasAim?[tx(target)]:[])]);
   drawPlayerBadges(ctx,badges);
   dot(actual||from,6.6,'#89e2fa88',null);
   dot(actual||from,3.8,instrument.board,instrument.light);
   return badges;
 }
 return {draw,screen,tx:p=>tx(p),inverse:p=>inverse(p),get scale(){return scale;}};
}
