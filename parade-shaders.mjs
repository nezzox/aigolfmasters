import {PARADE_WATER,PARADE_FALL,PARADE_MIST,PARADE_MOTE,PARADE_GLOW,ARCADE_INK} from './parade-venue-art.mjs';

// Composed into the existing shader rather than adding texture samplers.
// Each world gets a distinct palette, fog and water, leaving older courses
// byte-equivalent in their selected branches.
export const paradeSkyGLSL=`
   }else if(landscapeCode==20){
     float air=smoothstep(-.21,.65,ray.y);
     bg=mix(vec3(.78,.845,.907),vec3(.269,.46,.74),air);
     float sunBloom=pow(max(0.,dot(ray,normalize(vec3(-.72,.13,.61)))),10.);
     bg+=sunBloom*vec3(.19,.132,.057);
     vec2 q=ray.xz/max(.067,.27+abs(ray.y))*1.68;
     float cloud=noise(q+vec2(elapsed*.008,-.25))*.57+noise(q*2.7+vec2(2.4,1.3))*.28+noise(q*5.1)*.15;
     float rim=smoothstep(.43,.69,cloud),bank=smoothstep(.02,.31,-ray.y+.15)*rim;
     bg=mix(bg,mix(vec3(.58,.65,.799),vec3(.944,.909,.94),smoothstep(.48,.78,cloud)),max(bank*.90,rim*(1.-smoothstep(.10,.30,abs(ray.y)))*.32));
   }else if(landscapeCode==21){
     float glow=noise(ray.xz*4.3+ray.y*11.3),strata=noise(ray.xz*18.0+ray.y*23.0);
     bg=mix(vec3(.049,.041,.092),vec3(.118,.133,.227),glow*.57+strata*.23);
     float bend=pow(1.-abs(ray.y),6.)*smoothstep(.35,.76,noise(ray.xz*11.0+ray.y*4.));
     bg+=bend*vec3(.054,.133,.15);
   }else if(landscapeCode==22){
     float rise=smoothstep(.015,.66,ray.y);
     vec3 copper=mix(vec3(.88,.637,.459),vec3(.32,.44,.62),rise);
     float halo=pow(max(0.,dot(ray,normalize(vec3(.77,.21,-.59)))),12.);
     float curls=(.63*noise(ray.xz*9.3+ray.y*18.)+.37*noise(ray.xz*27.3-ray.y*21.));
     bg=mix(copper,copper*.78+vec3(.13,.080,.067),smoothstep(.4,.69,curls)*.61);
     bg+=halo*vec3(.39,.21,.08);
   }else if(landscapeCode==23){
     float rise=smoothstep(.015,.75,ray.y);
     vec3 jungle=mix(vec3(.81,.86,.688),vec3(.216,.49,.59),rise);
     float billow=.65*noise(ray.xz*9.5+ray.y*18.)+.35*noise(ray.xz*18.-ray.y*27.);
     bg=mix(jungle,vec3(.88,.89,.76),smoothstep(.45,.71,billow)*(1.-rise)*.79);
   }else if(landscapeCode==24){
     float rise=smoothstep(-.04,.62,ray.y);
     vec3 overcast=mix(vec3(.63,.65,.66),vec3(.245,.31,.40),rise);
     vec2 q=ray.xz*4.4+vec2(ray.y*11.7,ray.y*8.6);
     float layers=.69*noise(q+vec2(elapsed*.005,.7))+.22*noise(q*3.1)+.09*noise(q*7.9);
     float bank=smoothstep(.35,.68,layers);
     float breakLight=pow(max(0.,dot(ray,normalize(vec3(-.72,.13,.61)))),10.);
     bg=mix(overcast,overcast*vec3(.63,.70,.81)+vec3(.05,.055,.064),bank);
     bg+=breakLight*vec3(.24,.16,.075)*(1.-bank*.73);

   }else if(landscapeCode==25){
     float horizon=exp(-abs(ray.y)*8.8);
     float p=atan(ray.x,ray.z)*2.86479+.14;
     float lane=abs(fract(p)-.5);
     float seam=1.-smoothstep(.017,.041,lane);
     float ceiling=1.-smoothstep(.028,.052,abs(ray.y-.36));
     float accent=(.54+.46*sin(floor(p)*2.39));
     bg=mix(vec3(.023,.018,.076),vec3(.11,.066,.235),horizon);
     bg+=seam*vec3(.17,.18,.43)*smoothstep(-.10,.14,ray.y)*(1.-smoothstep(.32,.44,ray.y))*(.36+.45*accent);
     bg+=ceiling*vec3(.22,.14,.42)*(.37+.72*accent);
     bg+=horizon*(.25+.75*noise(ray.xz*7.))*vec3(.074,.05,.118);

`;

export const paradeMotionGLSL=`
 if(material==${PARADE_MOTE}){
   float curl=elapsed*.53+col.z*29.;
   pos+=vec3(cos(curl)*.32,sin(curl*.68)*.22,sin(curl)*.36);
 }
`;

export const paradeSurfaceGLSL=`
 if(material==${ARCADE_INK}){
   float far=1.-exp2(-distance(eye,pos)*.0029);
   outColor=vec4(mix(c,vec3(.10,.075,.22),far*.72),1.);return;
 }
 if(material==${PARADE_WATER}){
   vec2 p=pos.xz;
   float t=elapsed*.42;
   float sheet=noise(p*.24+vec2(.12*t,-.09*t));
   float r=sin(p.x*1.52+p.y*1.04+t+noise(p*.39)*1.32);
   float b=sin(p.y*.78-p.x*.82-t*.64+noise(p*.34)*1.64);
   float fleck=smoothstep(.87,.982,(r+b)*.25+.5);
   vec3 base=landscapeCode==21?mix(vec3(.060,.126,.173),vec3(.103,.389,.418),sheet):
     landscapeCode==22?mix(vec3(.153,.287,.317),vec3(.529,.668,.637),sheet):
     landscapeCode==24?mix(vec3(.095,.16,.21),vec3(.245,.36,.39),sheet):mix(vec3(.062,.288,.286),vec3(.240,.646,.544),sheet);
   vec3 light=landscapeCode==21?vec3(.18,.67,.67):landscapeCode==22?vec3(.94,.82,.59):landscapeCode==24?vec3(.72,.79,.82):vec3(.72,.93,.82);
   vec3 tint=mix(base,light,fleck*.325);
   float shore=1.-smoothstep(.17,.79,c.r);
   tint=mix(tint,tint*.74+light*.23,shore);
   float glint=pow(max(0.,dot(normalize(eye-pos),normalize(vec3(.34,.52,.52)))),10.);
   tint+=light*glint*.13*(.37+.63*b*b);
   outColor=vec4(tint,1.);return;
 }
 if(material==${PARADE_FALL}){
   if(landscapeCode==21){
     float u=c.x-.5,h=c.y, fall=pos.y*.41+elapsed*2.7;
     float sway=(noise(vec2(h*5.1+elapsed*.31,c.z*7.1))-.5)*.11;
     float strands=noise(vec2((u-sway)*9.4+c.z*3.1,fall*.26));
     float folds=noise(vec2(u*19.7+strands*2.6,fall*2.4+c.z*3.4));
     float fine=mix(folds,.48,smoothstep(.04,.31,max(fwidth(u),fwidth(fall)*.22)));
     float edge=1.-smoothstep(.20,.49,abs(u-sway)+.085*(1.-strands));
     float pool=1.-smoothstep(.01,.13,h);
     float milk=smoothstep(.34,.81,strands*.54+fine*.46);
     vec3 tone=mix(vec3(.17,.43,.48),vec3(.60,.81,.82),.19+.57*milk+.14*pool);
     float strength=c.z>=1.?.63:.94;
     float alpha=edge*(.45+.46*milk+.07*pool)*strength;
     outColor=vec4(tone,alpha);return;
   }
   if(landscapeCode==23){
     float u=c.x-.5,h=c.y,t=pos.y*.43+elapsed*2.85;
     float shoulder=(noise(vec2(h*7.1+t*.15,c.z*11.))-.5)*.064;
     float body=noise(vec2(u*5.7+c.z*9.,t*.38));
     float threads=noise(vec2(u*17.3+body*1.7,t*1.25));
     threads=mix(threads,.5,smoothstep(.04,.31,max(fwidth(u),fwidth(t)*.24)));
     float edge=1.-smoothstep(.27,.5,abs(u-shoulder)+.049*(1.-body));
     float splash=1.-smoothstep(.015,.23,h);
     float water=smoothstep(.22,.82,.66*body+.34*threads);
     float foam=smoothstep(.63,.91,.59*body+.41*threads)*.51+splash*.29;
     vec3 tone=mix(vec3(.20,.43,.42),vec3(.46,.71,.67),water);
     tone=mix(tone,vec3(.81,.90,.81),foam);
     outColor=vec4(tone,edge*(.51+.33*water+.12*splash));return;
   }
   float y=c.y,u=c.x,t=elapsed*1.65+c.z*.67;
   float ribbons=.56+.44*sin(33.*u+3.1*noise(vec2(u*5.4,y*7.+t))+c.z*13.);
   float strata=noise(vec2(u*12.,y*17.+t*3.1));
   float thickness=smoothstep(.005,.12,u)*smoothstep(.005,.12,1.-u);
   if(thickness<.22||ribbons*.74+strata*.36+thickness*.31<.42)discard;
   vec3 deep=landscapeCode==21?vec3(.16,.48,.58):vec3(.31,.60,.63);
   vec3 surf=mix(deep,vec3(.925,.959,.945),clamp(ribbons*.57+strata*.43+pow(1.-y,6.)*.22,0.,1.));
   outColor=vec4(surf,1.);return;
 }
 if(material==${PARADE_MIST}||material==${PARADE_MOTE}){
   vec2 uv=2.*c.xy-1.;
   if(material==${PARADE_MOTE}){
     float pulse=.35+.26*sin(elapsed*1.17+c.z*17.);
     float q=length(uv);
     if(q>.32+pulse*.41)discard;
     outColor=vec4(mix(vec3(.128,.557,.582),vec3(.86,.99,.80),1.-smoothstep(.06,.60,q)),1.);return;
   }
   if(landscapeCode==21||landscapeCode==23){
     vec3 spray=landscapeCode==23?vec3(.69,.85,.77):vec3(.47,.73,.77);
     float r=length(uv);
     if(c.z<0.){
       float splash=1.-smoothstep(.05,.59,r);
       float ripples=smoothstep(.63,.99,sin(r*17.-elapsed*3.6-c.z*2.7));
       outColor=vec4(spray,splash*(.10+.16*ripples));return;
     }
     float w=sin(elapsed*.88+c.z*6.7+c.y*3.);
     float fade=(1.-smoothstep(.18,.95,length(vec2(uv.x+.14*c.y*w,c.y*.72))))*pow(1.-c.y,1.6);
     float billow=noise(vec2(uv.x*3.1+w*.24,c.y*4.4-elapsed*.65)+c.z*6.);
     outColor=vec4(landscapeCode==23?spray:vec3(.47,.67,.70),fade*(.055+.29*smoothstep(.18,.81,billow)));return;
   }
   float curl=noise(vec2(uv.x*2.9+elapsed*.45,uv.y*2.6-elapsed*.42)+c.z*5.);
   float cloud=(1.-smoothstep(.22,1.,length(uv)))*smoothstep(.09,.74,curl)*.49;
   vec2 id=mod(floor(gl_FragCoord.xy),vec2(4.));
   if(cloud<=fract((id.x+id.y*4.)*.61803398875))discard;
   vec3 mist=landscapeCode==21?vec3(.31,.55,.63):vec3(.75,.876,.86);
   outColor=vec4(mist,1.);return;
 }
`;

export const paradeLightingGLSL=`
 if(landscapeCode==25){
   if(trueGround){
     vec2 q=pos.xz;
     vec2 uv=clamp((q-paintBounds.xy)/paintBounds.zw,vec2(0.),vec2(1.));
     vec4 ink=textureLod(sourcePaint,uv,clamp(log2(1.+dist*.021),0.,3.));
     float cut=smoothstep(.22,.73,ink.b),green=smoothstep(.22,.73,ink.r),sand=smoothstep(.28,.67,ink.g);
     float attr=clamp(groundData.w,.0,.98);
     float streak=noise(q*vec2(.13,.049))*.64+noise(q*.46)*.36;
     float glow=.46+.54*sin(pos.y*.52+q.y*.046);
     vec3 lane=mix(vec3(.109,.292,.377),vec3(.151,.493,.553),glow*.42+streak*.38);
     vec3 side=mix(vec3(.18,.102,.32),vec3(.407,.214,.52),streak*.53+glow*.19);
     vec3 grass=mix(lane,side,attr*.9);
     grass=mix(grass,lane,cut*.72);
     grass=mix(grass,.35*arcadePalette+vec3(.11,.12,.17),.16+streak*.13);
     grass=mix(grass,mix(vec3(.14,.43,.475),vec3(.25,.68,.542),streak*.52+glow*.21),green);
     grass=mix(grass,mix(vec3(.49,.281,.25),vec3(.75,.49,.31),streak),sand);
     float arena=smoothstep(8.7,11.3,groundData.w);
     float sheen=pow(max(0.,dot(normalize(sun+view),n)),17.);
     float floor=1.-smoothstep(.018,.075,abs(fract(q.x*.094+.5)-.5));
     vec3 rim=mix(vec3(.042,.035,.092),vec3(.109,.079,.186),streak)+floor*vec3(.022,.02,.036);
     srgb=mix(grass*(.63+.37*NoL)*mix(.54,1.,shadow)+sheen*vec3(.08,.14,.23),rim,arena);
   }
 }
 if(landscapeCode>=20&&landscapeCode<=24){
   if(trueGround){
     float other=smoothstep(8.7,11.3,groundData.w);
     float mineral=.63*noise(pos.xz*.074)+.37*noise(pos.xz*.61);
     vec3 outer=landscapeCode==20?mix(vec3(.38,.410,.49),vec3(.70,.666,.68),mineral):
       landscapeCode==21?mix(vec3(.13,.117,.18),vec3(.35,.277,.37),mineral):
       landscapeCode==22?mix(vec3(.44,.365,.249),vec3(.75,.622,.439),mineral):
       landscapeCode==24?mix(vec3(.20,.228,.206),vec3(.387,.385,.318),mineral):
       mix(vec3(.148,.224,.165),vec3(.349,.391,.249),mineral);
     outer*=mix(.67,1.,shadow)*mix(.79,1.12,NoL);
     vec3 turf=landscapeCode==21?srgb*vec3(.66,.83,.95)+vec3(.017,.046,.048):
       landscapeCode==20?srgb*vec3(.98,1.,1.06):landscapeCode==22?srgb*vec3(1.05,.97,.86):
       landscapeCode==24?srgb*vec3(.88,.96,1.04):srgb*vec3(.85,.96,.89);
     srgb=mix(turf,outer,other);
   }
   if(landscapeCode==21){
    float pool=0.,blue=0.;
    for(int i=0;i<12;i++){
     if(i>=cityLightCount)break;
     vec3 light=cityLamps[i].xyz-pos;
     float d=dot(light,light);
     if(d>900.)continue;
     float p=cityLamps[i].w*(1.-smoothstep(45.,900.,d))*7./(3.9+d*.098);
     pool+=p;
     blue+=p*(.52+.48*sin(cityLamps[i].x*1.7+cityLamps[i].z*.74));
    }
    srgb=srgb*vec3(.84,.9,1.07)+min(1.0,pool)*vec3(.14,.37,.45)*(srgb*.72+.16);
    srgb+=min(1.0,blue)*vec3(.101,.008,.075);
   }
   if(material==45||material==${PARADE_GLOW}){
    vec3 shine=clamp(c*1.23+vec3(.02,.014,.032),0.,1.);
    srgb=mix(srgb,shine,.82);
   }
 }
`;
