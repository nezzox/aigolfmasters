import {shotPhysicalPoint} from './shot-distance.mjs';
import {peerBallInk} from './ball3d.mjs';
import {surface,height,burnZ,tee,pin,bounds,currentHole,OLD_COURSE_ID} from './course.mjs';
import {dykeBunkers,dryStoneEdge} from './hole-two.mjs';
import {pathPoint} from './golf.mjs';
import {rolloutEnvelope} from './shot-forecast.mjs';
import {mapBoard,courseSheet,detailMapBounds,blitMapSheet,plannerTreePlacements,treeInk,greenSheet,greenDetailSheet,paintGreenLines} from './planner-art.mjs';
// Use the very same ground track the shot simulator gives to the replay.
export function shotMapTrack(shot,putting){
 const frames=shot?.frames??[],points=frames.map(({x,z})=>[x,z]);
 const contact=putting?0:frames.findIndex(f=>f.phase==='contact');
 const flight=putting?[]:contact<0?points:points.slice(0,contact+1);
 const roll=contact<0?[]:points.slice(contact);
 return {flight,roll,landing:!putting&&contact>=0?points[contact]:null,stop:shotPhysicalPoint(shot)};
}
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const isGreen=(x,z)=>surface(x,z)==='green';
const instrument={board:mapBoard,trace:'#89e2fa',aim:'#f5cf7a',pin:'#ff4657',peer:'#715dd2',peerLine:'#bfb3ff',light:'#edfaff',tag:'#122538'};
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
  ctx.strokeStyle=major?'#a7d6e253':'#b4d7e026';ctx.lineWidth=1;ctx.stroke();
 }
 ctx.strokeStyle='#a1f2e96b';ctx.lineWidth=1;ctx.beginPath();
 for(const [x,y,dx,dy] of [[5,5,1,1],[w-5,5,-1,1],[5,h-5,1,-1],[w-5,h-5,-1,-1]]){
  ctx.moveTo(x+dx*10,y);ctx.lineTo(x,y);ctx.lineTo(x,y+dy*10);
 }
 ctx.stroke();ctx.restore();
}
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
// Keep the familiar fit-view nudge, then step in proportion to the
// visible scale. Deep zoom no longer makes a single tap jump across the map.
export function keyboardAimStep({zoom,scale,green=false,wedge=false,shift=false}){
 const fitScale=scale/zoom;
 const base=green?clamp((shift?6:1.75)/fitScale,.004,.085):wedge?(shift?1:.05):2;
 return base/Math.max(1,zoom);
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
 let tx=p=>p,inverse=p=>p,key='',scale=1,reliefKey='',relief=null,painted=null,layout,board,course,trees=[];
 const sprites=Object.create(null);
 let trackShot,trackPutting,cachedTrack;
 const screen=e=>{
    const b=canvas.getBoundingClientRect();return [(e.clientX-b.left)*canvas.width/b.width,(e.clientY-b.top)*canvas.height/b.height];
 };
 let footprintStops,footprintLanding,footprint=[];
 function draw({from,target,max,curve,shot,landingRing,finishRing,possibleStops,previous=false,staleRing=previous,actual,enabled,hasAim=true,green=false,greenProjection=green,putting=false,zoomLevel=1,centre=null,panning=false,moving=false,otherBalls=[]}){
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
   if(layout!==currentHole){
    layout=currentHole;
    board={...layout,bounds,tee,pin};
    course=courseSheet(board,surface);trees=plannerTreePlacements(board);
    reliefKey='';relief=null;painted=null;
   }
   const reliefID=green?from.join(','):'';
   if(green&&reliefKey!==reliefID){
    reliefKey=reliefID;
    relief=greenSheet(from,pin,height,isGreen);painted=null;
   }
   const settled=!panning&&!moving,paintKey=zoomKey+','+settled;
   if(painted!==paintKey){
    painted=paintKey;
    // Keep motion cheap; re-render the visible crop at its actual scale
    // when the zoom settles. Aim-only updates still reuse this backing canvas.
    if(base.width!==w)base.width=w;
    if(base.height!==h)base.height=h;
    paper.fillStyle=instrument.board;paper.fillRect(0,0,w,h);
    const extent=settled?detailMapBounds(course,inverse,w,h,scale):null;
    blitMapSheet(paper,extent?courseSheet(board,surface,{extent,scale}):course,tx);
    if(green&&relief){
     const crop=settled?detailMapBounds(relief,inverse,w,h,scale):null;
     blitMapSheet(paper,crop?greenDetailSheet(relief,crop,scale,height,isGreen):relief,tx);
     paintGreenLines(paper,relief,scale,tx);
    }
    if(currentHole.cityBlocks){
     const paintRect=({x,z,w:bw,d},fill,edge)=>{
      const [a,b]=tx([x-bw/2,z+d/2]),[c,dn]=tx([x+bw/2,z-d/2]);
      if(c<0||dn<0||a>w||b>h)return;
      paper.fillStyle=fill;paper.fillRect(a,b,c-a,dn-b);
      if(edge){paper.strokeStyle=edge;paper.lineWidth=1;paper.strokeRect(a+.5,b+.5,c-a,dn-b);}
     };
     if(currentHole.theme==='ashfall'){
      for(const road of currentHole.cityRoads)paintRect(road,'#5a5146','#82705c');
      for(const block of currentHole.cityBlocks)paintRect(block,block.role==='obstacle'?'#67463c':'#594b3d',block.role==='obstacle'?'#f5a982':'#958168');
     }else{
      for(const road of currentHole.cityRoads)paintRect(road,road.kind==='plaza'?'#514c4c':'#352f42','#7c6875');
      for(const block of currentHole.cityBlocks)paintRect(block,block.role==='obstacle'?'#6a4455':'#303144',block.role==='obstacle'?'#ffc383':'#8c8092');
     }
    }
    drawGrid(paper,tx,inverse,w,h,scale);
    const visibleTrees=treeInk(paper,trees,tx,w,h,scale,sprites);
    paper.lineWidth=1;paper.strokeStyle='#91b3c189';paper.setLineDash([2,4]);
    if(dyke){
      paper.beginPath();
      for(let z=-13;z<=452;z+=5){const p=tx([dryStoneEdge(z),z]);z===-13?paper.moveTo(...p):paper.lineTo(...p);}
      paper.stroke();
    }else if(burn){
      const b=tx([-64,-14]),c=tx([83,381]);paper.strokeRect(b[0],c[1],c[0]-b[0],b[1]-c[1]);
    }
    paper.setLineDash([]);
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
    paper.textAlign='right';paper.fillText(green?'ELEVATION':visibleTrees?'TREE COVER':'LOCAL GRID',w-13,sy);
    if(!green&&visibleTrees)paper.drawImage(sprites.leaf??sprites.pine??sprites.palm,w-83,sy-10,13,13);
   }
   ctx.drawImage(base,0,0);
   const dot=(p,r,stroke,fill)=>{
     const [x,y]=tx(p);ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.lineWidth=1.5;ctx.strokeStyle=stroke;ctx.stroke();}
   };
   const flag=tx(pin);
   if(enabled){
     if(!green){ctx.beginPath();ctx.arc(...tx(from),max*scale,0,Math.PI*2);ctx.strokeStyle='#a6ebc36b';ctx.lineWidth=1;ctx.setLineDash([3,5]);ctx.stroke();ctx.setLineDash([]);}
   }
   if(enabled&&hasAim){
     const aim=tx(target);
     if(!cachedTrack||trackShot!==shot||trackPutting!==putting){
      trackShot=shot;trackPutting=putting;cachedTrack=shotMapTrack(shot,putting);
     }
     const track=cachedTrack;
     const ring=putting?finishRing:landingRing;
     const focused=!putting&&ring?.coreRadius>0;
     const fillRadius=focused?ring.coreRadius:ring?.radius;
     const ringPixels=fillRadius*scale;
     // Classic landing mark. The path still uses the shared simulation
     // rather than the old straight line between landing and rest.
     if(footprintStops!==possibleStops||footprintLanding!==landingRing?.center){
      footprintStops=possibleStops;footprintLanding=landingRing?.center;
      footprint=possibleStops&&footprintLanding?rolloutEnvelope([footprintLanding,...possibleStops]):[];
     }
     ctx.save();
     if(staleRing)ctx.globalAlpha=.5;
     if(!putting&&footprint.length>=3&&finishRing){
      const start=tx(landingRing.center),end=tx(finishRing.center);
      const ink=ctx.createLinearGradient(...start,...(Math.hypot(end[0]-start[0],end[1]-start[1])>.1?end:[end[0],end[1]-1]));
      ink.addColorStop(0,'#36c1c71a');ink.addColorStop(1,'#43e4d44d');
      ctx.beginPath();
      for(const [i,p] of footprint.entries())i?ctx.lineTo(...tx(p)):ctx.moveTo(...tx(p));
      ctx.closePath();ctx.fillStyle=ink;ctx.fill();
      ctx.strokeStyle='#68efdaaa';ctx.lineWidth=1.2;ctx.stroke();
     }
     if(fillRadius>0){
      ctx.beginPath();ctx.arc(...tx(ring.center),ringPixels,0,Math.PI*2);
      ctx.fillStyle='#74d4ec28';ctx.fill();
     }
     const trace=(points,dashes,outline)=>{
      if(points.length<2)return;
      ctx.save();ctx.lineJoin='round';ctx.lineCap='round';ctx.setLineDash(dashes);
      ctx.beginPath();ctx.moveTo(...tx(points[0]));
      const step=Math.max(1,Math.floor(points.length/85));
      for(let i=step;i<points.length-1;i+=step)ctx.lineTo(...tx(points[i]));
      ctx.lineTo(...tx(points.at(-1)));
      if(outline){ctx.lineWidth=3.8;ctx.strokeStyle=instrument.board;ctx.stroke();}
      ctx.lineWidth=putting?1.9:1.45;ctx.strokeStyle=instrument.trace;ctx.stroke();ctx.restore();
     };
     ctx.globalAlpha=previous ? .5 : 1;
     trace(track.flight,[4,3],false);
     trace(track.roll,putting?[4,3]:[],putting);
     ctx.restore();

     // The gold curve follows the pointer immediately, even while the
     // worker is still drawing the predicted light-blue flight and roll.
     const reach=Math.hypot(target[0]-from[0],target[1]-from[1]);
     ctx.beginPath();ctx.moveTo(...tx(from));
     for(let i=1;i<=35;i++)ctx.lineTo(...tx(pathPoint(from,target,curve,i/35)));
     ctx.lineWidth=4;ctx.strokeStyle='#111f31b9';ctx.stroke();
     ctx.lineWidth=1.8;ctx.strokeStyle=instrument.aim;ctx.stroke();
     if(!putting&&reach*scale>24)dot(pathPoint(from,target,curve,.5),5,instrument.aim,instrument.board);
     if(!putting)dot(target,6.6,instrument.aim,instrument.board);
     ctx.beginPath();
     for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const gap=putting?0:4,arm=putting?4:9;
      ctx.moveTo(aim[0]+dx*gap,aim[1]+dy*gap);ctx.lineTo(aim[0]+dx*arm,aim[1]+dy*arm);
     }
     ctx.strokeStyle=instrument.aim;ctx.lineWidth=1.2;ctx.stroke();

     ctx.save();if(staleRing)ctx.globalAlpha=.5;
     if(ring?.radius>0){
      const xy=tx(ring.center);
      if(focused&&(ring.radius-fillRadius)*scale>=1){
       ctx.beginPath();ctx.arc(...xy,ring.radius*scale,0,Math.PI*2);
       ctx.strokeStyle='#a1ecfb75';ctx.lineWidth=1;ctx.setLineDash([3,3]);ctx.stroke();ctx.setLineDash([]);
      }
      ctx.beginPath();ctx.arc(...xy,ringPixels,0,Math.PI*2);
      ctx.strokeStyle='#13243abe';ctx.lineWidth=focused?Math.min(3.1,ringPixels*.48):3.1;ctx.stroke();
      ctx.strokeStyle='#a1ecfbea';ctx.lineWidth=focused?Math.min(1.5,ringPixels*.3):1.5;
      if(!focused)ctx.setLineDash([5,3]);ctx.stroke();ctx.setLineDash([]);
     }
     ctx.globalAlpha=previous ? .5 : 1;
     if(track.stop)dot(track.stop,3.1,instrument.board,instrument.trace);
     if(track.landing)dot(track.landing,focused?clamp(ringPixels*.23,.85,3.0):4.8,instrument.trace,instrument.board);
     ctx.restore();
   }
   const f=cupMarkerPosition(...flag,w,h);
   if(f.off)offMapMarker(ctx,f,w,h,green?'CUP OFF MAP':'PIN OFF MAP');
   else{
     ctx.save();ctx.translate(f.x,f.y);
     if(green){
       ctx.beginPath();ctx.arc(0,0,6.8,0,Math.PI*2);
       ctx.strokeStyle='#192e36';ctx.lineWidth=3.5;ctx.stroke();
       ctx.strokeStyle=instrument.pin;ctx.lineWidth=1.6;ctx.stroke();
     }
     // The red pennant has a dark edge to stay visible on both light and dark turf.
     ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-10);
     ctx.lineCap='round';ctx.strokeStyle='#192e36';ctx.lineWidth=3;ctx.stroke();
     ctx.strokeStyle=instrument.light;ctx.lineWidth=1.2;ctx.stroke();
     ctx.beginPath();ctx.moveTo(0,-10);ctx.lineTo(10,-7.2);ctx.lineTo(0,-4.5);ctx.closePath();
     ctx.fillStyle=instrument.pin;ctx.fill();
     ctx.lineJoin='round';ctx.strokeStyle='#192e36';ctx.lineWidth=1.2;ctx.stroke();
     if(green){
       const bx=Math.min(w-f.x-34,Math.max(3-f.x,-14)),by=f.y<33?12:-27;
       ctx.fillStyle=instrument.tag;ctx.fillRect(bx,by,31,13);
       ctx.font='bold 9px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
       ctx.fillStyle=instrument.light;ctx.fillText('CUP',bx+15.5,by+6.7);
     }
     ctx.restore();
   }
   const badges=playerBallBadges(otherBalls,tx,w,h,[tx(actual||from),[f.x,f.y],...(hasAim?[tx(target)]:[])]);
   drawPlayerBadges(ctx,badges);
   dot(actual||from,6.6,'#89e2fa88',null);
   dot(actual||from,3.8,instrument.board,instrument.light);
   return badges;
 }
 return {draw,screen,tx:p=>tx(p),inverse:p=>inverse(p),get scale(){return scale;}};
}
