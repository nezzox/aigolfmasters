// Alternate ground material for graphics compatibility. Use the same
// terrain mesh and paint maps without derivatives, bump or shadow maps.
export const stableTerrainGLSL=(cupRadius)=>`
 if(stableGround&&material==1){
   if(distance(pos.xz,cupCentre)<${cupRadius})discard;
   vec2 world=pos.xz;
   vec2 uv=(world-paintBounds.xy)/paintBounds.zw;
   float range=length(eye-pos);
   float green=0.,cut=0.,sand=0.,heavy=0.,fringe=0.,water=0.;
   if(all(greaterThanEqual(uv,vec2(0.)))&&all(lessThanEqual(uv,vec2(1.)))){
     // The scale grows smoothly with distance rather than using helper
     // fragments that may straddle a triangle or branch on this path.
     float mip=clamp(log2(1.+range*.019)-.24,0.,3.2);
     vec4 ink=textureLod(sourcePaint,uv,mip);
     water=min(ink.r,min(ink.g,ink.b));
     green=smoothstep(.22,.78,max(0.,ink.r-water));
     cut=smoothstep(.32,.68,max(0.,ink.b-water));
     sand=smoothstep(.32,.68,max(0.,ink.g-water));
     vec2 roughInk=textureLod(detailTurfMap,uv,0.).rg;
     heavy=smoothstep(.35,.68,roughInk.r)*(1.-max(max(green,sand),max(cut,water)));
     fringe=max(0.,smoothstep(.26,.72,ink.a)-green)*(1.-max(sand,water));
   }
   vec3 base=clamp(c,0.,1.);
   float stone=smoothstep(8.7,11.3,groundData.w);
   float pigment=.55*noise(world*.39)+.45*noise(world*.86);
   float stripe=.5+.5*cos(dot(world,vec2(.55,.38)));
   float bank=smoothstep(.30,.80,noise(world*vec2(.22,.42)));
   if(animeArt>.5){
     vec3 grass=mix(vec3(.18,.443,.225),vec3(.32,.546,.273),bank);
     vec3 deep=mix(vec3(.114,.334,.219),vec3(.245,.469,.245),bank);
     vec3 fair=mix(vec3(.374,.616,.228),vec3(.469,.708,.27),stripe);
     vec3 putting=mix(vec3(.326,.638,.275),vec3(.392,.699,.306),stripe*.42);
     base=mix(grass,deep,heavy);
     base=mix(base,fair,cut);
     base=mix(base,vec3(.355,.615,.245),fringe);
     base=mix(base,putting,green);
     vec3 beach=mix(surveyedSand,vec3(.94,.82,.59),.29+.17*pigment);
     base=mix(base,beach,sand);
     if(landscapeCode>=14){
       vec3 earth=clamp(c,0.,1.);
       if(landscapeCode==14)earth=mix(earth,vec3(.84,.9,.95),.54);
       base=mix(base,earth*(.88+.20*pigment),stone);
     }
   }else{
     base=mix(base,surveyedSand,sand);
   }
   if(landscapeCode==25){
     vec3 field=mix(vec3(.19,.11,.34),vec3(.15,.43,.51),cut);
     field=mix(field,.36*arcadePalette+vec3(.12,.14,.18),.21);
     field=mix(field,vec3(.19,.56,.47),green);
     field=mix(field,vec3(.62,.38,.26),sand);
     base=mix(field,vec3(.07,.056,.13),stone);
   }
   base=mix(base,vec3(.24,.40,.34),water*.64);
   float normalLength=dot(groundData.xyz,groundData.xyz);
   vec3 upNormal=normalLength>.1?normalize(groundData.xyz):vec3(0.,1.,0.);
   float facing=max(0.,dot(upNormal,sun));
   float shading=clamp(.81+.24*facing,.77,1.05);
   float coarseGrain=(pigment-.5)*(1.-smoothstep(25.,73.,range));
   base=base*(shading+coarseGrain*.105)*(1.-.20*wet);
   if(golfBallShadow.w>0.){
     vec2 d=(world-golfBallShadow.xy)/golfBallShadow.z;
     base*=1.-golfBallShadow.w*(1.-smoothstep(.20,1.,dot(d,d)));
   }
   float air=landscapeCode==21?.00240:landscapeCode>=17?.00204:landscapeCode==15?.00039:.00103;
   vec3 haze=landscapeCode==21?vec3(.116,.16,.217):landscapeCode==24?vec3(.46,.51,.56):
     landscapeCode==19?vec3(.365,.218,.204):landscapeCode==17?vec3(.261,.22,.316):vec3(.64,.74,.80);
   float fog=(1.-exp2(-max(0.,range-6.)*(air+.00285*wet+.00115*rain)))*.87;
   outColor=vec4(mix(base,haze,fog),1.);return;
 }
`;
