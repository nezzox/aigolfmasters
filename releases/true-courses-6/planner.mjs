import {surface,height,burnZ,tee,pin,bounds,currentHole,OLD_COURSE_ID} from './course.mjs';
import {dykeBunkers,dryStoneEdge} from './hole-two.mjs';
import {pathPoint} from './golf.mjs';
import {greenElevationRange,greenShade,greenPalette,drawGreenContours} from './green-relief.mjs';
const isGreen=(x,z)=>surface(x,z)==='green';
const ink={out:'#e0d9bd',heavy:'#c5c6a4',rough:'#cfceb0',fairway:'#daddb9',green:'#c6d3a8',tee:'#c0caa1',water:'#92b0aa',sand:'#c09f72',gravel:'#afa891'};
const random=n=>{const x=Math.sin(n*12.9898)*43758.5453;return x-Math.floor(x);};
export function cupMarkerPosition(x,y,w,h){
 const inset=26,cx=w/2,cy=h/2,dx=x-cx,dy=y-cy;
 if(x>=12&&x<=w-12&&y>=12&&y<=h-12)return {x,y,off:false};
 const t=Math.min((cx-inset)/Math.abs(dx),(cy-inset)/Math.abs(dy));
 return {x:cx+dx*t,y:cy+dy*t,off:true,angle:Math.atan2(dy,dx)};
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
 ctx.fillStyle='#192e36';ctx.strokeStyle='#fbf6df';ctx.lineWidth=1.5;
 ctx.beginPath();ctx.moveTo(10,0);ctx.lineTo(-2,-5.7);ctx.lineTo(-2,5.7);ctx.closePath();ctx.fill();ctx.stroke();
 ctx.restore();
 ctx.font='bold 9px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
 const tw=Math.ceil(ctx.measureText(label).width)+10;
 const bx=Math.min(w-m.x-tw-3,Math.max(3-m.x,-tw/2)),by=m.y<33?12:-22;
 ctx.fillStyle='#192e36';ctx.fillRect(bx,by,tw,13);
 ctx.fillStyle='#fff9e8';ctx.fillText(label,bx+tw/2,by+6.7);ctx.restore();
}
export function planner(canvas){
 const ctx=canvas.getContext('2d'),base=document.createElement('canvas'),paper=base.getContext('2d');
 let tx=p=>p,inverse=p=>p,key='',scale=1,reliefKey='',relief;
 const screen=e=>{
    const b=canvas.getBoundingClientRect();return [(e.clientX-b.left)*canvas.width/b.width,(e.clientY-b.top)*canvas.height/b.height];
 };
 function draw({from,target,max,curve,shot,actual,enabled,hasAim=true,green=false,putting=false,zoomLevel=1,centre=null,panning=false}){
   const w=canvas.width,h=canvas.height,old=currentHole.courseId===OLD_COURSE_ID,dyke=old&&currentHole.number===2,burn=old&&currentHole.number===1;
   const [x0,x1,z0,z1]=bounds;
   const dist=Math.hypot(pin[0]-from[0],pin[1]-from[1]),near=dist<35||green;
   const zoom=green?Math.max(.92,dist*1.08+.55):near?Math.max(14,dist*1.15):0;
   const xMid=centre?.[0]??(near?(from[0]+pin[0])/2:burn||dyke?6:(x0+x1)/2),zMid=centre?.[1]??(near?(from[1]+pin[1])/2:dyke?219:burn?181:(z0+z1)/2);
   const zoomKey=[currentHole.courseId,currentHole.number,w,h,zoom,zoomLevel,xMid,zMid,green,panning].join(',');
   if(zoomKey!==key){
    key=zoomKey;
    scale=zoomLevel*(green?Math.min(h-40,w-34)/(zoom*2):zoom?(h-54)/(zoom*2):Math.min((h-45)/(dyke?465:burn?377:z1-z0),(w-32)/(burn||dyke?195:x1-x0)));
    tx=([x,z])=>[w/2+(x-xMid)*scale,h/2-(z-zMid)*scale];
    inverse=([x,y])=>[xMid+(x-w/2)/scale,zMid-(y-h/2)/scale];
    base.width=w;base.height=h;
    paper.fillStyle='#eee8cf';paper.fillRect(0,0,w,h);
    const step=panning?4:2;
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
      paper.globalAlpha=shaded?1:.72+.23*random(i*231+j);
      paper.fillStyle=shaded?greenPalette[greenShade(height(x,z),relief)]:ink[s];paper.fillRect(i,j,step,step);
      if(!shaded&&!panning&&j%8===0&&i%10===0){
        paper.strokeStyle=s==='water'?'#557f7d':'#5f714c';paper.globalAlpha=.08+.21*random(i+j*w);
        const slope=height(x+.5,z)-height(x,z+.5);
        paper.beginPath();paper.moveTo(i,j);paper.lineTo(i+3+random(j)*(s==='fairway'?4:2),j-2+slope*14);paper.stroke();
      }
    }
    paper.globalAlpha=.46;
    paper.lineWidth=1;paper.strokeStyle='#7a8a6c';paper.setLineDash([2,4]);
    if(dyke){
      paper.beginPath();
      for(let z=-13;z<=452;z+=5){const p=tx([dryStoneEdge(z),z]);z===-13?paper.moveTo(...p):paper.lineTo(...p);}
      paper.stroke();
    }else if(burn){
      const b=tx([-64,-14]),c=tx([83,381]);paper.strokeRect(b[0],c[1],c[0]-b[0],b[1]-c[1]);
    }
    paper.setLineDash([]);
    for(let n=0;n<1250;n++){
      const i=random(n+9)*w,j=random(n+713)*h;
      paper.globalAlpha=n%7===0?.12:.04;paper.fillStyle=n%2?'#77755c':'#fdf7df';paper.fillRect(i,j,n%4+1,1);
    }
    paper.globalAlpha=1;
    if(relief)drawGreenContours(paper,w,h,inverse,height,isGreen,relief,panning);
    const label=(s,p,dX=0,dY=0,col='#4c6052')=>{let [x,y]=tx(p);paper.fillStyle=col;paper.font='italic 13px Georgia';paper.textAlign='left';paper.fillText(s,x+dX,y+dY);};
    if(dyke){
     if(!zoom){
      label("Cheape's bunker",dykeBunkers[0].slice(0,2),-117,-6,'#856141');
      label('Double green (2 / 16)',[-18,438],-42,-8);
      label('Gorse',[56,160],3,1);label('Second tee',tee,11,0);
     }
    }else if(burn){
     label('Swilcan Burn',[16,burnZ(16)],8,-8,'#315d61');
     if(!zoom){label('Burn',[23,353],9,-9);label('Shared fairway',[-2,175],-3,3);label('First tee',tee,11,0);label('Rough',[-46,232],-8,0);}
    }
    if(!old&&!zoom&&currentHole.route?.length){
     paper.strokeStyle='#4f685040';paper.lineWidth=1.1;paper.setLineDash([6,5]);
     paper.beginPath();
     currentHole.route.forEach((point,i)=>i===0?paper.moveTo(...tx(point)):paper.lineTo(...tx(point)));
     paper.stroke();paper.setLineDash([]);
    }
    if(!burn&&!dyke&&!zoom){
     for(const [name,x,z] of currentHole.landmarks??[]){
      const [px,py]=tx([x,z]);paper.font='italic 13px Georgia';
      const offset=px+paper.measureText(name).width+11<w?7:-paper.measureText(name).width-7;
      if(py>15&&py<h-16)label(name,[x,z],offset,-5);
     }
     label('Tee',tee,11,0);
    }
    const bar=[100,50,20,10,5,2,1,.5,.25,.1,.05].find(v=>v*scale<=w*.24)??.025,sx=14,sy=h-11;
    paper.strokeStyle='#58694e';paper.beginPath();paper.moveTo(sx,sy-3);paper.lineTo(sx,sy);paper.lineTo(sx+bar*scale,sy);paper.lineTo(sx+bar*scale,sy-3);paper.stroke();
    paper.fillStyle='#58694e';paper.textAlign='left';paper.font='10px system-ui';paper.fillText(bar+' m',sx,sy-5);
   }
   ctx.clearRect(0,0,w,h);ctx.drawImage(base,0,0);
   const dot=(p,r,stroke,fill)=>{
     const [x,y]=tx(p);ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.lineWidth=1.5;ctx.strokeStyle=stroke;ctx.stroke();}
   };
   const flag=tx(pin);
   if(!green){
     const m=cupMarkerPosition(...flag,w,h);
     if(m.off)offMapMarker(ctx,m,w,h,'PIN OFF MAP');
     else{
       ctx.strokeStyle='#722f29';ctx.fillStyle='#a04f34';ctx.lineWidth=1.1;
       ctx.beginPath();ctx.moveTo(m.x,m.y+3);ctx.lineTo(m.x,m.y-11);ctx.lineTo(m.x+9,m.y-8);ctx.lineTo(m.x,m.y-5);ctx.stroke();ctx.fill();
     }
   }
   if(enabled){
     if(!green){ctx.beginPath();ctx.arc(...tx(from),max*scale,0,Math.PI*2);ctx.strokeStyle='#778669';ctx.lineWidth=1;ctx.setLineDash([3,5]);ctx.stroke();ctx.setLineDash([]);}
   }
   if(enabled&&hasAim){
     const landing=tx(target);
     if(shot){
       ctx.strokeStyle='#215c6b';ctx.lineWidth=1.45;ctx.setLineDash([4,3]);ctx.beginPath();
       ctx.moveTo(...tx(from));
       const landingFrame=shot.frames.findIndex(f=>f.phase==='contact');
       const stop=landingFrame>=0?landingFrame:shot.frames.length-1;
       for(let i=3;i<stop;i+=3){const f=shot.frames[i];ctx.lineTo(...tx([f.x,f.z]));}
       ctx.lineTo(...tx(shot.landing));ctx.stroke();
       ctx.beginPath();ctx.moveTo(...tx(shot.landing));ctx.lineTo(...tx(shot.result==='water'||shot.result==='out'?shot.landing:shot.end));ctx.stroke();ctx.setLineDash([]);
       dot(shot.landing,3.8,'#215c6b',shot.result==='water'||shot.result==='out'?'#d99252':'#f3e5cd');
       if(shot.result==='stopped')dot(shot.end,3,'#215c6b');
     }
     let reach=Math.hypot(target[0]-from[0],target[1]-from[1]);
     ctx.beginPath();ctx.moveTo(...tx(from));
     for(let i=1;i<=35;i++)ctx.lineTo(...tx(pathPoint(from,target,curve,i/35)));
     ctx.lineWidth=2;ctx.strokeStyle='#8c4937';ctx.stroke();
     if(!putting&&reach*scale>24)dot(pathPoint(from,target,curve,.5),5,'#8c4937','#f3e5cd');
     if(putting){
      ctx.strokeStyle='#932e24';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(landing[0]-4,landing[1]);ctx.lineTo(landing[0]+4,landing[1]);ctx.moveTo(landing[0],landing[1]-4);ctx.lineTo(landing[0],landing[1]+4);ctx.stroke();
     }else dot(target,4.7,'#f8eaca','#a64f35');
   }
   if(green){
     const m=cupMarkerPosition(...flag,w,h);
     if(m.off)offMapMarker(ctx,m,w,h,'CUP OFF MAP');
     else{
       ctx.save();ctx.translate(m.x,m.y);
       ctx.beginPath();ctx.arc(0,0,6.8,0,Math.PI*2);ctx.strokeStyle='#fbf6df';ctx.lineWidth=3.5;ctx.stroke();
       ctx.strokeStyle='#192e36';ctx.lineWidth=1.6;ctx.stroke();
       const hoverY=m.y<33?12:-22;
       const bx=Math.min(w-m.x-34,Math.max(3-m.x,-14)),by=hoverY;
       ctx.fillStyle='#192e36';ctx.fillRect(bx,by,31,13);
       ctx.font='bold 9px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
       ctx.fillStyle='#fff9e8';ctx.fillText('CUP',bx+15.5,by+6.7);ctx.restore();
     }
   }
   dot(actual||from,4.8,'#fdf1da','#243e2e');
 }
 return {draw,screen,tx:p=>tx(p),inverse:p=>inverse(p),get scale(){return scale;}};
}
