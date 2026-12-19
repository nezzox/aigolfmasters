/** The existing Blender vegetation exports wood and leaves in the same mesh
 * and material. Their baked linear palettes are intentionally separate:
 * red > green > blue for wood, green-dominant for crowns. Use face, not
 * vertex, flags so every corner takes the same flat shader branch. */
export const NATIVE_BARK=45;
export const nativeTreeMesh=name=>/^Plant_(Coastal|Pine|Broadleaf|Palm)_/.test(name);
export function bakedBarkFaces(colors,index,count){
 const result=new Uint8Array(Math.floor(count/3));
 if(!colors)return result;
 for(let f=0;f<result.length;f++){
  let warm=0;
  for(let i=0;i<3;i++){
   const j=index?index.getX(3*f+i):3*f+i;
   const r=colors.getX(j),g=colors.getY(j),b=colors.getZ(j);
   warm+=Number(r>g*1.012&&g>b*1.08);
  }
  result[f]=Number(warm>=2);
 }
 return result;
}
