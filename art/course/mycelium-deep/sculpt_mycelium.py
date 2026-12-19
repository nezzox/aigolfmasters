"""Original Mycelium Deep Blender artist kit (Linux/Blender 4.5+).
blender --background --python art/course/mycelium-deep/sculpt_mycelium.py -- OUT [--render]
"""
import bpy,json,math,random,sys
from pathlib import Path
from mathutils import Vector
from math import sin,cos,tau,hypot,pi

out=Path(sys.argv[sys.argv.index('--')+1]);out.mkdir(parents=True,exist_ok=True)
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
bpy.context.preferences.filepaths.save_version=0
rng=random.Random(1371031)
P=[
 ('Manganese mud',(.145,.118,.218),21),('Blue-black limestone',(.109,.192,.245),21),('Mica seam',(.205,.307,.386),23),
 ('Brown root skin',(.275,.163,.270),21),('Veiner lavender stem',(.554,.430,.626),21),('Tissue ridges',(.356,.255,.452),21),
 ('Stem wet bulb',(.757,.710,.813),21),('Gills deep blue black',(.147,.219,.384),21),('Gill edges frosted lilac',(.533,.502,.766),21),
 ('Foxfire skin',(.134,.380,.583),21),('Citron turning to ink',(.232,.538,.698),21),('Thin pale turquoise windows',(.599,.940,.994),45),
 ('Moonbell violet skin',(.299,.179,.538),21),('Moonbell satin rim',(.568,.304,.725),21),('Luminous lavender lamella',(.673,.445,1.),45),
 ('Parasol wax plum',(.347,.149,.420),21),('Parasol scarlet band',(.591,.231,.434),21),('Rim lantern rose',(.984,.476,.743),45),
 ('Travertine floor',(.228,.233,.324),21),('Glassy teal quartz',(.168,.548,.682),23),('Quartz facet dark',(.139,.336,.552),23),
 ('Crystal glare milky cyan',(.487,.950,1.),45),('Rose quartz facet',(.542,.303,.688),23),('Rose crystal seam',(.896,.528,1.),45),
 ('Velvet mint lichen',(.217,.576,.493),21),('Light-green coral tips',(.427,.975,.777),45),('Deep shale violet',(.244,.186,.326),21),
 ('Chalk growth scale',(.588,.494,.648),21),('Ochre fungal veil',(.591,.435,.291),21),('Gold light fungus',(.974,.776,.480),45),
 ('Deep blue crystal face',(.194,.339,.567),23),('Cave lip turquoise',(.292,.430,.469),21),
]
M=[]
for name,rgb,slot in P:
 mat=bpy.data.materials.new(name);mat.diffuse_color=(*rgb,1);mat.use_nodes=True
 bs=mat.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=(*rgb,1)
 bs.inputs['Metallic'].default_value=.32 if slot==23 else 0
 bs.inputs['Roughness'].default_value=.24 if slot==23 else .73
 if slot==45:
  bs.inputs['Emission Color'].default_value=(*rgb,1);bs.inputs['Emission Strength'].default_value=1.9
 M.append(mat)
def v(p): return Vector((p[0],-p[2],p[1]))
assets={}
def start(name):
 global collection
 collection=bpy.data.collections.new(name);bpy.context.scene.collection.children.link(collection);assets[name]=[]
def mesh(name,coordinates,faces,paint,smooth=False):
 data=bpy.data.meshes.new(name);data.from_pydata([v(p) for p in coordinates],[],faces);data.update()
 keys=list(dict.fromkeys(paint))
 for c in keys:data.materials.append(M[c])
 for face,c in zip(data.polygons,paint):
  face.material_index=keys.index(c);face.use_smooth=smooth
 ob=bpy.data.objects.new(name,data);collection.objects.link(ob);assets[collection.name].append(ob)
 return ob

def sweep(name,points,radii,n,swatches,smooth=False,organic=.10):
 points=list(map(Vector,points));vertices=[];faces=[];paint=[]
 ridge=[rng.uniform(1-organic,1+organic) for _ in range(n)]
 for j,(p,r) in enumerate(zip(points,radii)):
  t=(points[min(j+1,len(points)-1)]-points[max(0,j-1)]).normalized()
  ref=Vector((1,0,0)) if abs(t.x)<.9 else Vector((0,0,1))
  U=(ref-t*t.dot(ref)).normalized();V=t.cross(U)
  for k in range(n):
   a=tau*k/n+j*.097
   vertices.append(tuple(p+(U*cos(a)+V*sin(a))*r*ridge[k]))
 for j in range(len(points)-1):
  for k in range(n):
   a=j*n+k;b=j*n+(k+1)%n;c=b+n;d=a+n
   faces.extend([(a,b,c),(a,c,d)])
   tint=swatches[(k*7+j)%len(swatches)]
   paint.extend([tint,swatches[(k*7+j+(1 if (k+j)%5==0 else 0))%len(swatches)]])
 faces.extend([tuple(reversed(range(n))),tuple(range((len(points)-1)*n,len(points)*n))])
 paint.extend([swatches[0],swatches[-1]])
 return mesh(name,vertices,faces,paint,smooth)

def polyrock(name,x,z,r,h,paint,tilt=(0,0),sides=6,y=0):
 centers=[(x,y,z),(x+tilt[0]*.15,y+h*.24,z+tilt[1]*.15),(x+tilt[0]*.83,y+h*.81,z+tilt[1]*.83),(x+tilt[0],y+h,z+tilt[1])]
 sweep(name,centers,[r*.78,r,r*.79,r*.28],sides,paint,False,.23)

def teardrop(name,x,y,z,r,material,extension=.0):
 coords=[(x,y+r*.73,z),(x,y-r*(.69+extension),z)]
 for k in range(6):
  a=tau*k/6;coords.append((x+r*cos(a),y,z+r*sin(a)))
 faces=[(terminal,2+k,2+(k+1)%6) for terminal in (0,1) for k in range(6)]
 mesh(name,coords,faces,[material]*len(faces),True)

def mushroom(label,x,z,R,H,form):
 N=36
 isbell=form=='bell'
 isw=form=='wings'
 swatch={'fox':(9,10,11),'bell':(12,13,14),'wings':(15,16,17)}[form]
 base=H*(.74 if isbell else .76)
 offset=(R*.13*(1 if isbell else -.6),R*.14)
 # Twisted fluted stalk with asymmetrical fans from a raised root crown.
 stalk=[(x,0.07,z),(x-R*.077,base*.18,z+R*.041),(x+R*.023,base*.38,z+R*.12),
        (x+R*.087,base*.64,z+R*.17),(x+offset[0],base*.90,z+offset[1]),(x+offset[0],base+.3,z+offset[1])]
 radii=[R*.22,R*.16,R*.112,R*.092,R*.13,R*.21]
 sweep(label+' fluted stem',stalk,radii,18,[3,4,4,5,4,6,5],True)
 for j in range(7):
  a=tau*j/7+.23;sz=R*rng.uniform(.25,.51)
  sweep('Tapered subterranean feeder root',[(x,.40,z),(x+sz*.46*cos(a),.21,z+sz*.46*sin(a)),(x+sz*cos(a),.09,z+sz*sin(a))],
       [R*.081,R*.045,R*.018],7,[3,5,4],True)
 # Crown profile starts on the top and traces the waxy rim into the gill hub.
 profile=(
  [(.055,1.),(.32,.98),(.57,.915),(.77,.832),(.94,.769),(1.0,.746),(.96,.724),(.73,.741),(.43,.755),(.19,.769)]
  if not isbell else
  [(.065,1.08),(.30,1.045),(.50,.97),(.63,.874),(.77,.777),(1.0,.699),(.98,.685),(.73,.738),(.43,.781),(.19,.791)])
 verts=[]
 ctrx,ctrz=x+offset[0],z+offset[1]
 def vertex(r,t,k):
  a=tau*k/N
  flute=1+.036*sin(9*a+.6)+.047*cos(4*a+R) + (.17*cos(3*a+.9) if isw else .019*sin(2*a))
  frill=(.035*sin(5*a+1.4)+.022*cos(11*a))*r+(.075*cos(3*a+.45)*r if isw else 0)
  return (ctrx+cos(a)*r*R*flute,H*(t+frill),ctrz+sin(a)*r*R*flute*(.89 if isw else 1))
 for r,t in profile:
  verts.extend(vertex(r,t,k) for k in range(N))
 faces=[];paint=[]
 for j in range(len(profile)-1):
  for k in range(N):
   a=j*N+k;b=j*N+(k+1)%N
   faces.extend([(a,b,b+N),(a,b+N,a+N)])
   tint=swatch[0 if j<4 else 1] if j<7 else 7
   paint.extend([tint,swatch[1] if (k*11+j*7)%23==1 and j<4 else tint])
 faces+=[tuple(reversed(range(N))),tuple(range((len(profile)-1)*N,len(profile)*N))]
 paint += [swatch[0],7]
 mesh(label+' velvet crown and irregular fluted skirt',verts,faces,paint,True)
 # Structural gills start inside the stalk and reach the skirt's underside.
 # Their ridges carry a fine luminous line cut into each membrane.
 for k in range(N):
  E=vertex(profile[6][0]*.969,profile[6][1]-.002,k+.32)
  O=vertex(.31,profile[-1][1]-.014,k+.65)
  J=vertex(.62,profile[-2][1]-.023,k+.57)
  eps=.024*R
  mesh('Semitranslucent radiating spore membrane',[O,J,E,(J[0],J[1]-eps*2,J[2]),(O[0],O[1]-eps,O[2])],
     [(0,1,3),(1,2,3),(0,3,4)],[8 if k%4 else swatch[2],7 if k%3 else swatch[2],8],True)
  if k%5 in (0,2):
   V=vertex(.978,profile[5][1],k+.35)
   teardrop('A beaded lamp at the cap edge',V[0],V[1]-.035,V[2],R*rng.uniform(.019,.032),swatch[2],.54)
 for k in range(11):
  j=rng.choice([1,2,3]);q=vertex(profile[j][0]*rng.uniform(.96,1.01),profile[j][1],rng.uniform(0,N))
  teardrop('Raised veil scale caught in the wax',q[0],q[1]-.024,q[2],R*rng.uniform(.018,.056),27 if k%3 else swatch[1],0)

def cluster_floor(x,z,r,count,paint=(18,1,26,2)):
 for j in range(count):
  a=rng.uniform(0,tau);rr=rng.uniform(0,r)
  polyrock('Wet layered ledge',x+cos(a)*rr,z+sin(a)*rr,rng.uniform(.18,.50)*r,rng.uniform(.06,.18)*r,paint,(.15,-.13),7)
for key,f,R,H in [('foxfire','fox',4.95,12.7),('moonbell','bell',3.65,8.75),('parasol','wings',6.4,14.6)]:
 start(key)
 cluster_floor(0,0,R*.30,6)
 mushroom('Main '+key,0,0,R,H,f)
 for j in range(3):
  a=.28+j*2.15
  mushroom('Near offshoot '+str(j),R*.62*cos(a),R*.61*sin(a),R*(.18+.035*j),H*(.23+.065*j),f)

def crystal(label,x,z,r,h,red,tilt,y=.08,rot=.1):
 # Layered prism, long inner beveled facets, six planes at the base;
 # the tip shifts and bevels deliberately do not share rotational symmetry.
 n=6
 sides=[rng.uniform(.82,1.15) for _ in range(n)]
 verts=[]
 for sy,scale in [(0,.75),(.16,1.),(.76,.88),(.85,.76)]:
  for k in range(n):
   a=rot+tau*k/n
   verts.append((x+r*scale*sides[k]*cos(a)+tilt[0]*sy,y+sy*h,z+r*scale*sides[k]*sin(a)+tilt[1]*sy))
 verts.extend([(x+tilt[0],y+h,z+tilt[1]),(x+tilt[0]-.23*r,y+h*.932,z+tilt[1]+.28*r)])
 faces=[];paint=[]
 sw=[22,22,23,12,22,30] if red else [19,20,19,21,30,19]
 for j in range(3):
  for k in range(n):
   a=j*n+k;b=j*n+(k+1)%n
   faces+=[(a,b,b+n),(a,b+n,a+n)]
   m=sw[k]
   paint+=[m, m if j!=2 or k%2 else (23 if red else 21)]
 for k in range(n):
  faces.append((3*n+k,3*n+(k+1)%n,len(verts)-1 if k%3==0 else len(verts)-2))
  paint.append(23 if red else 21 if k%2 else 19)
 faces.append(tuple(reversed(range(n))));paint.append(26 if red else 1)
 mesh(label,verts,faces,paint)

for idx,(key,red) in enumerate([('quartz',False),('roseQuartz',True)]):
 start(key)
 cluster_floor(0,0,2.25,8)
 crystal('Giant twinned crystal prism',-.32,.17,1.08,6.35,red,(1.08+idx*.22,.29),rot=pi/7)
 for j in range(11):
  a=j*2.399963;d=rng.uniform(.73,2.47);r=rng.uniform(.24,.57);h=rng.uniform(1.0,4.27)*(1.2-d*.10)
  crystal('Acicular daughter crystal',d*cos(a),d*.76*sin(a),r,h,red,(d*.42*cos(a),d*.39*sin(a)),rot=a+.48)
 for j in range(5):
  a=j*2.4+.88;d=rng.uniform(.54,1.58)
  teardrop('Cyan lamplight mineral nodule',d*cos(a),.36,d*sin(a),rng.uniform(.12,.22),23 if red else 21)
start('shelf')
cluster_floor(0,0,1.7,6,(0,1,26,3))
for j in range(8):
 mushroom('Overlapping foamy shelf whorl',-.88+j*.225,-.50+sin(j*3.1)*.52,.44+(j%4)*.075,.84+j*.186,'fox' if j%3 else 'wings')
 for k in range(2):
  teardrop('Mint bioluminescent lamp bead',-.75+j*.21,.48+j*.07,.81+k*.12,.07,25)
start('starCoral')
cluster_floor(0,0,1.45,7)
for j in range(16):
 a=j*2.4;d=rng.uniform(.25,1.72);x=cos(a)*d;z=sin(a)*d;y=rng.uniform(.45,2.05)
 sweep('Coral-like sporocarp finger',[(x*.81,.18,z*.85),(x,.32,z),(x+.11,y*.75,z+.12),(x+.14,y,z+.17)],[.18,.16,.098,.047],7,[26,24,24,25,4])
 for k in range(2+(j%2)):
  e=a+k*2.4
  tip=(x+cos(e)*.27,y+rng.uniform(.11,.47),z+sin(e)*.27)
  sweep('Drifting branching coral crown',[(x+.11,y*.74,z+.12),(x+cos(e)*.18,y*.91,z+sin(e)*.18),tip],[.074,.052,.026],6,[24,24,25])
  teardrop('Light-green star bead',*tip,.067,25)
start('reef')
cluster_floor(0,0,2.45,11,(0,18,1,26))
for j in range(13):
 a=j*2.4;r=rng.uniform(.34,2.78)
 x=r*cos(a);z=r*.68*sin(a)
 if j%3:crystal('Bedded amethyst reef crystal',x,z,.24+rng.random()*.15,.66+rng.random()*2.2,j%2==0,(.39*cos(a),.39*sin(a)),rot=a)
 else:mushroom('Myrtle cap holding a vein',x,z,.59+rng.random()*.33,1.24+rng.random()*1.23,'bell')

start('spires')
cluster_floor(0,0,3.8,11)
for j in range(10):
 a=j*2.39173;r=rng.uniform(.60,4.7);h=18-(r*2.01)+rng.uniform(-2.1,2.5)
 polyrock('Carved rising wet stone rib',r*cos(a),r*.78*sin(a),rng.uniform(.87,2.32),h,[1,31,26,1,18,2,0],(rng.uniform(-.86,.86),rng.uniform(-1.46,1.30)),rng.choice([6,7,9]))
 for k in range(2):
  crystal('Quartz fracture growing from ledge',r*cos(a)+.98*k,r*.78*sin(a)+1.04*k,.43+k*.13,(r*.52+.48)*(.60+k*.68),j%3==1,(.37*cos(a),.37*sin(a)),rot=a+.2)

start('roof')
# Continuous cave shell with fluted limestone and bioluminescent fault
# veins. Developed in the studio at ~36 x 56 m and widened in the game to
# put the skirt well outside the ball, flyover, and spectator cameras.
NX,NZ=28,37
def roof_height(x,z):
 u=x/18;v=z/29;r=max(abs(u),abs(v)*.75)
 return 7.5+2.60*(1-r*r)+.49*sin(x*.74+z*.13)+.64*cos(z*.38+x*.36)+.74*sin(z*.49-x*.21)
slab=[(x,roof_height(x,z),z) for j in range(NZ+1) for i in range(NX+1)
      for x,z in [(-18+i*36/NX,-29+j*58/NZ)]]
faces=[];paint=[]
for j in range(NZ):
 for i in range(NX):
  a=j*(NX+1)+i;b=a+1;c=b+NX+1;d=c-1
  faces.extend([(a,b,c),(a,c,d)] if (j+i)%2==0 else [(a,b,d),(b,c,d)])
  v0=sin(i*1.04+j*.48)+cos(i*.47-j*.73)+rng.uniform(-1.3,1.3)
  sw=0 if v0<-.64 else 26 if v0<.25 else 1 if v0<1.6 else 2
  paint.extend((sw,sw if rng.random()>.09 else 18))
mesh('Vault, continuous chiseled underside',slab,faces,paint,False)
for j in range(43):
 x=rng.uniform(-17.4,17.4);z=rng.uniform(-28.5,28.5);y=roof_height(x,z)
 h=rng.uniform(.8,2.52)*(1+.25*abs(x/18));dx,dz=rng.uniform(-.42,.42),rng.uniform(-.37,.37)
 r=rng.uniform(.25,.55)
 sweep('Ceiling-grown limestone tooth',[(x,y+.20,z),(x+dx*.42,y-h*.28,z+dz*.11),
       (x+dx*.79,y-h*.68,z+dz*.83),(x+dx,y-h,z+dz)],[r,r*.73,r*.32,.017],6,
       [0,1,26,1,2,18],False,.28)
 if j%5==1:
  col=21 if j%2==0 else 23
  teardrop('Ceiling mineral luminescence',x+dx*.70,y-h*.67,z+dz*.77,.15,col,.38)
def vein(label,ax,az,l,phase,sw):
 points=[]
 for j in range(22):
  t=j/21; x=ax+l*t;z=az+3.1*sin(t*3.1+phase)+.36*sin(t*14.1+phase)
  points.append((x,roof_height(x,z)-.63,z))
 sweep(label,points,[.017+.049*sin(pi*j/21)**.72 for j in range(22)],5,sw,False,.25)
for j in range(3):
 vein('Glowing fracture between wet stone plates',-11+j*.7,-15+j*14,22,.59+j*1.1,[21,20,19,21,30] if j%2==0 else [22,23,26,23,22])
for sgn in [-1,1]:
 # The outer scalloped edge turns down into each cavern wall. The two
 # bands are intentionally dark, not free-standing ceiling islands.
 points=[];faces=[];paint=[]
 for j in range(NZ+1):
  z=-29+j*58/NZ;y=roof_height(sgn*18,z)
  points.extend([(sgn*18,y,z),(sgn*(18.1-.18*sin(z)),y-1.42+.44*sin(z*.77),z),
                 (sgn*(17.92+.19*cos(z)),y-2.85+.36*cos(z*.57),z)])
 for j in range(NZ):
  for i in range(2):
   a=j*3+i;faces.append((a,a+1,a+4,a+3) if sgn==1 else (a+3,a+4,a+1,a))
   paint.append([1,0,26,1,0,18][(j+i)%6])
 mesh('Cavern lip of laminated shale',points,faces,paint)

# Export original Blender geometry to the game. Translation is reported
# so the Blender stage can carry a separate turntable view.
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene['About']='Mycelium Deep. Original AI Golf Masters Blender sculptables. Foamed stalk roots, folded wax skirts, radiating gills and separate glowing prismatic inclusions.'
deps=bpy.context.evaluated_depsgraph_get();lookup={m.name:j for j,m in enumerate(M)}
meshes,bounds,meta={},{},{}
for name,items in assets.items():
 verts=[];groups={}
 for obj in items:
  ev=obj.evaluated_get(deps);model=ev.to_mesh();model.calc_loop_triangles();offset=len(verts)//3
  for vertex in model.vertices:
   p=ev.matrix_world@vertex.co
   verts.extend([round(p.x*1000),round(p.z*1000),round(-p.y*1000)])
  for tri in model.loop_triangles:
   if tri.area<1e-10:continue
   j=lookup[model.materials[tri.material_index].name];a,b,c=(offset+i for i in tri.vertices)
   A,B,C=(Vector(verts[i*3:i*3+3]) for i in (a,b,c))
   if (B-A).cross(C-A).length_squared<.5:continue
   groups.setdefault(j,[]).extend((a,b,c))
  ev.to_mesh_clear()
 ext=[f(verts[i::3]) for f in (min,max) for i in range(3)]
 shift=[round((ext[0]+ext[3])/2),ext[1],round((ext[2]+ext[5])/2)]
 norm=[x-shift[j%3] for j,x in enumerate(verts)]
 box=[(x-shift[j%3])*.001 for j,x in enumerate(ext)]
 assert box[1]==0 and max(abs(box[0]+box[3]),abs(box[2]+box[5]))<=.00101
 assert all(min(group)>=0 and max(group)<len(verts)//3 and len(group)%3==0 for group in groups.values())
 meshes[name]=[norm,list(groups.items())];bounds[name]=box
 meta[name]=dict(vertices=len(verts)//3,triangles=sum(len(g)//3 for g in groups.values()),bounds=box,native_origin_mm=shift)
with (out/'mycelium-deep-meshes.mjs').open('w') as f:
 f.write('// Mycelium Deep original Blender kit: indexed millimetres, game-frame Y up. Source art/course/mycelium-deep/sculpt_mycelium.py.\n')
 for name,p in [('worldMeshes',meshes),('worldPalette',[[*rgb,slot] for _,rgb,slot in P]),('worldBounds',bounds)]:
  f.write('export const '+name+'='+json.dumps(p,separators=(',',':'))+';\n')
(out/'Mycelium-Deep-Asset-Manifest.json').write_text(json.dumps(meta,indent=2))
stage={'foxfire':(-10,0,3),'moonbell':(-.9,0,4.3),'parasol':(10,0,6),'quartz':(-4.3,0,-5),'roseQuartz':(5.1,0,-5.7),
 'shelf':(-9,0,-7),'starCoral':(9,0,-6.8),'spires':(18,0,6.8),'reef':(1.1,0,-7),'roof':(1,15.2,9)}
for name,items in assets.items():
 shift=meta[name]['native_origin_mm']
 for ob in items:ob.location+=v(tuple(stage[name][j]-shift[j]*.001 for j in range(3)))
bpy.ops.mesh.primitive_plane_add(size=200, location=(0,0,-.045))
ob=bpy.context.object;ob.name='Wet exhibit substratum: not exported';ob.data.materials.append(M[26])
def aim(o,p):o.rotation_euler=(v(p)-o.location).to_track_quat('-Z','Y').to_euler()
def lamp(name,kind,color,energy,xyz,at,size):
 data=bpy.data.lights.new(name,kind);data.color=color;data.energy=energy
 if kind=='AREA':data.size=size
 else:data.shadow_soft_size=size
 o=bpy.data.objects.new(name,data);scene.collection.objects.link(o);o.location=v(xyz);aim(o,at)
scene.world.use_nodes=True
world=scene.world.node_tree.nodes.get('Background')
world.inputs['Color'].default_value=(.105,.084,.193,1);world.inputs['Strength'].default_value=.32
lamp('Violet softbox', 'AREA',(.63,.46,1.),4200,(3,16,-14),(0,6,1),20)
lamp('Rim of teal from pool', 'AREA',(.24,.74,.98),8600,(-14,10,8),(-1,5,1),17)
lamp('Backlighting the vault', 'AREA',(.47,.35,1.),4400,(15,13,12),(1,4,2),13)
lamp('Soft keys below the gills', 'AREA',(.54,1.0,.84),2200,(-3,4,-6),(-1,7,2),12)
lamp('Quartz fill', 'POINT',(.42,.88,1.),1000,(-3,3,-4),(0,0,0),.7)
lamp('Magenta quartz fill', 'POINT',(1,.41,.76),1100,(6,3,-5),(0,0,0),.7)
camera=bpy.data.cameras.new('Mycelium Deep – gallery')
camera.type='ORTHO';camera.ortho_scale=36.5
o=bpy.data.objects.new(camera.name,camera);scene.collection.objects.link(o)
o.location=v((-11,11,-36));aim(o,(1.0,8.3,.75));scene.camera=o
scene.render.engine='BLENDER_EEVEE_NEXT'
scene.render.resolution_x=1620;scene.render.resolution_y=1080;scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG';scene.render.filepath=str(out/'Mycelium-Deep-Blender-Assets.png')
scene.view_settings.view_transform='AgX'
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Mycelium-Deep-Assets.blend'))
print(json.dumps(meta,separators=(',',':')),flush=True)
if '--render' in sys.argv:bpy.ops.render.render(write_still=True)
