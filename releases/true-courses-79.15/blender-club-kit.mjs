import {palettes,heads} from './blender-club-kit-data.mjs';

// The render pack is quantized Blender geometry. Decode only the clubs in
// use; a fourteen-slot bag keeps no WebGL textures or network fetches per club.
const shapes=new Map(),pricesArt=new Map();
const localFinish=['metal','lacquer','ceramic','metal','rubber','metal'];
const familySlot={driver:'driver',wood:'wood-3',hybrid:'hybrid-4',iron:'iron-5',wedge:'wedge-pw',putter:'putter'};
const hexRgb=hex=>[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16)/255);
const paletteByBrand=new Map(Object.entries(palettes).map(([k,v])=>[k,v.map(hexRgb)]));
function clubAssetId(club,kind){
 const id=club?.id;
 if(Object.hasOwn(heads,id))return id;
 return 'starter/'+(familySlot[kind]??'iron-5');
}
export const blenderClubCount=Object.keys(heads).length;
export function blenderClub(club,kind=club?.kind){
 const id=clubAssetId(club,kind);
 if(shapes.has(id))return shapes.get(id);
 const brand=id.split('/')[0],bytes=Uint8Array.from(atob(heads[id]),c=>c.charCodeAt(0)),seq=new DataView(bytes.buffer);
 const n=seq.getUint16(0,true),m=seq.getUint16(2,true);
 const verts=[],triangles=[];
 for(let i=0,k=4;i<n;i++,k+=9){
  const packed=[6,7,8].map(io=>seq.getInt8(k+io)),length=Math.hypot(...packed)||1;
  verts.push({p:[0,2,4].map(io=>seq.getInt16(k+io,true)/100000),n:packed.map(v=>v/length)});
 }
 for(let i=0,k=4+9*n;i<m;i++,k+=4)triangles.push([bytes[k],bytes[k+1],bytes[k+2],bytes[k+3]]);
 const palette=paletteByBrand.get(brand),model={id,verts,triangles,palette,finish:localFinish};
 // Avoid keeping a cache tied to each shop visit during a long session.
 if(shapes.size>=68)shapes.delete(shapes.keys().next().value);
 shapes.set(id,model);
 return model;
}
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0);
const screen=(p)=>[57+(p[0]-.21*p[2])*340,40+(-.78*p[1]+.55*p[2])*340];
const colorAt=(color,shade)=>'rgb('+color.map(x=>Math.max(0,Math.min(255,Math.round(255*(x*shade+.028))))).join(',')+')';
export function clubThumbnail(club){
 const id=clubAssetId(club,club?.kind);
 if(pricesArt.has(id))return pricesArt.get(id);
 const {verts,triangles,palette}=blenderClub(club),shown=[];
 const view=[.136,.55,.78],lamp=[-.22,.81,.56];
 for(const [a,b,c,mat] of triangles){
  const [v,w,x]=[verts[a].p,verts[b].p,verts[c].p];
  const normal=cross(sub(w,v),sub(x,v)),size=Math.hypot(...normal);
  if(size<1e-10||dot(view,normal)<0)continue;
  const shade=Math.round((.69+.38*Math.max(0,dot(lamp,normal)/size))*16)/16;
  const d=dot(view,v)+dot(view,w)+dot(view,x);
  shown.push({d,color:colorAt(palette[mat],shade),points:[v,w,x].map(screen).map(q=>q.map(r=>r.toFixed(1)).join(' '))});
 }
 shown.sort((a,b)=>a.d-b.d);
 const accent=colorAt(palette[2],1.03),sole=colorAt(palette[3],.95);
 const shade=shown.map(({color,points})=>'<path fill="'+color+'" stroke="'+color+'" stroke-width=".25" d="M'+points.join('L')+'Z"/>').join('');
 const img='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 94 58"><ellipse cx="57" cy="49" rx="26" ry="3" fill="#060b17" opacity=".34"/>'+
  '<path d="M11 7l28 22" stroke="'+sole+'" stroke-width="4" stroke-linecap="round"/><path d="M12 6.7l26 20.7" stroke="#b5bdcc" stroke-width="1"/>'+
  '<path d="M10 6l10 8" stroke="'+accent+'" stroke-width="4" stroke-linecap="round"/>'+shade+'</svg>';
 const result='data:image/svg+xml,'+encodeURIComponent(img);
 if(pricesArt.size>=72)pricesArt.delete(pricesArt.keys().next().value);
 pricesArt.set(id,result);
 return result;
}
