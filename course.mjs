export const tee=[0,10],pin=[7,353],bounds=[-96,113,-32,404];
export const burnZ=x=>333+3.2*Math.sin(x*.068)-.075*x;
const ellipse=(x,z,a,b,rx,rz)=>((x-a)/rx)**2+((z-b)/rz)**2;
export function surface(x,z){
 if(x<-67-7*Math.sin(z*.023)||x>83+10*Math.sin(z*.021)||z<-13||z>382)return 'out';
 if(Math.abs(z-burnZ(x))<1.85)return 'water';
 if(ellipse(x,z,5,353,20,16)<1)return 'green';
 if(ellipse(x,z,0,10,5,10)<1)return 'tee';
 const c=16+9*Math.sin(z*.013);
 if(z>19&&z<331&&Math.abs(x-c)<(42+7*Math.sin(z*.04)))return 'fairway';
 return Math.abs(x-c)>47?'heavy':'rough';
}
export function height(x,z){
 const a=.52*Math.sin(x*.057)+.52*Math.sin(z*.054)+.24*Math.cos((x+z)*.11);
 const k=Math.exp(-ellipse(x,z,5,353,22,17));
 return a*(1-.82*k)+k*(.72+(z-351)*.022)+.95*Math.exp(-ellipse(x,z,-45,227,21,59))-.65*Math.exp(-((z-burnZ(x))**2)/8);
}
export const palette={tee:[.32,.42,.18],fairway:[.36,.45,.22],green:[.45,.54,.27],rough:[.38,.40,.22],heavy:[.37,.35,.20],out:[.30,.33,.23],water:[.16,.33,.36]};
