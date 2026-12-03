// A game-scale recreation of the 2022 Open layout. See docs/hole-02.md.
export const dykeTee=[0,10], dykePin=[15,423], dykeBounds=[-89,105,-32,471];
export const dryStoneEdge=z=>85-5*Math.sin(.014*z+.65);
export const dykeFairway=z=>3+13*Math.sin((z-34)*.006)+2.5*Math.sin(z*.023);
export const secondGreen=[-2,423,34,19];
export const sharedPin=[-23,427];
export const dykeBunkers=[
 [-18,280,8.5,6.8,1.35],
 [44,407,6.8,5.2,.92],
 [49,424,5.3,4.4,.84],
];
const ellipse=(x,z,[cx,cz,rx,rz])=>((x-cx)/rx)**2+((z-cz)/rz)**2;
const bunkerR=(x,z,b)=>{
 const u=(x-b[0])/b[2],v=(z-b[1])/b[3];
 return u*u+v*v+.18*u*v+.12*u*(v*v-u*u);
};
export function dykeSurface(x,z){
 if(x<-77-4*Math.cos(z*.017)||x>dryStoneEdge(z)||z<-13||z>452)return 'out';
 if(dykeBunkers.some(b=>Math.abs(x-b[0])<b[2]*1.3&&Math.abs(z-b[1])<b[3]*1.3&&bunkerR(x,z,b)<1))return 'sand';
 if(ellipse(x,z,secondGreen)<1 || ellipse(x,z,[-20,427,27,15])<1)return 'green';
 if(ellipse(x,z,[0,10,5.5,9])<1)return 'tee';
 const lateral=Math.abs(x-dykeFairway(z));
 const width=24+5*Math.sin(z*.028+.5)-4*Math.exp(-((z-150)**2)/1700);
 if(z>19&&z<416&&lateral<width)return 'fairway';
 return lateral>35?'heavy':'rough';
}
export function dykeHeight(x,z){
 const c=dykeFairway(z),q=x-c;
 const apron=.65*Math.sin(z*.049+.27)*Math.exp(-((z-45)**2)/1170)
            +.68*Math.sin(z*.031+x*.046)*Math.exp(-((z-184)**2)/11400);
 const dunes=(1-Math.exp(-q*q/1300))*(1.15+.92*Math.sin(z*.061+x*.068)+.58*Math.sin(z*.104-x*.076));
 const ridge=1.26*Math.exp(-((z-391+.35*(x-9))**2)/45-(q*q)/1850);
 const ground=1.7+.35*Math.sin(z*.041+x*.016)+.22*Math.cos(z*.067-x*.052)+apron+dunes+ridge;
 const green=Math.exp(-ellipse(x,z,[-4,425,42,19])*1.8);
 const crown=1.95+.014*(z-423)+.024*(x-10)+.42*Math.cos(x*.084+z*.035);
 let y=ground*(1-green)+crown*green;
 for(const b of dykeBunkers){
  if(Math.abs(x-b[0])>b[2]*1.3||Math.abs(z-b[1])>b[3]*1.3)continue;
  const r=bunkerR(x,z,b);
  if(r<1.38){
   const t=Math.max(0,Math.min(1,(1.27-r)/.72));
   y-=b[4]*t*t*(3-2*t);
  }
 }
 return y;
}
