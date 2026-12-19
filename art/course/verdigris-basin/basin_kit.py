"""Original models for Verdigris Basin. Blender 4.5, editable named collections.

Usage: blender --background --python art/course/verdigris-basin/basin_kit.py --
       OUT [--render]
Blender uses Z-up; export world orientation is X, up, forward. Entries are
indexed in integer millimetres. Generated originals; no third-party assets.
"""
import json, math, sys, random
from pathlib import Path
import bpy
from mathutils import Vector
from math import sin, cos, pi, tau

out=Path(sys.argv[sys.argv.index('--')+1]); out.mkdir(parents=True,exist_ok=True)
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
bpy.context.preferences.filepaths.save_version=0
rng=random.Random(13722950)
palette=[
 ('Wet quarry stone',(.265,.319,.273),21),
 ('Warm laterite',(.503,.372,.236),21),
 ('Carved shadow',(.142,.217,.191),21),
 ('Pale lichen',(.580,.574,.433),21),
 ('Moss in joints',(.355,.483,.255),21),
 ('Viridian ceramic',(.126,.482,.383),23),
 ('Ceramic trim',(.311,.620,.469),23),
 ('Aged copper',(.546,.388,.162),23),
 ('Kapok bark shade',(.193,.137,.093),21),
 ('Kapok bark gray',(.327,.251,.175),21),
 ('Sunlit lenticels',(.487,.366,.210),21),
 ('Vine stem',(.251,.277,.116),21),
 ('Forest olive',(.287,.476,.149),21),
 ('Dark kapok foliage',(.117,.310,.211),21),
 ('Kapok jade foliage',(.245,.521,.345),21),
 ('Kapok canopy mint',(.386,.623,.395),21),
 ('Fern midrib',(.545,.641,.275),21),
 ('Emerald fern cuticle',(.261,.514,.170),21),
 ('Dark fern leaflet',(.109,.313,.119),21),
 ('Orchid outer carmine',(.693,.216,.346),21),
 ('Orchid coral',(.890,.466,.482),21),
 ('Orchid pale centre',(.947,.734,.507),21),
 ('Clear water edge tiles',(.134,.411,.370),23),
 ('Stone light sandstone',(.442,.465,.362),21),
 ('Rust vein',(.460,.259,.132),21),
 ('Dark jade',(.171,.313,.210),21),
 ('Fern young curl',(.449,.598,.209),21),
]
materials=[]
for k,(name,col,mode) in enumerate(palette):
 m=bpy.data.materials.new(name);m.diffuse_color=(*col,1);m.use_nodes=True
 p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*col,1)
 p.inputs['Roughness'].default_value=.31 if mode==23 else .79
 p.inputs['Metallic'].default_value=.19 if mode==23 else 0
 materials.append(m)
def V(p):return Vector((p[0],-p[2],p[1]))
parts={}
def section(key):
 global active
 active=bpy.data.collections.new(key.title());bpy.context.scene.collection.children.link(active);parts[key]=[]
def mesh(name,verts,faces,paint):
 m=bpy.data.meshes.new(name);m.from_pydata([V(p) for p in verts],[],faces);m.update()
 slots=list(dict.fromkeys(paint))
 for j in slots:m.materials.append(materials[j])
 slot={j:k for k,j in enumerate(slots)}
 for polygon,j in zip(m.polygons,paint):polygon.material_index=slot[j]
 ob=bpy.data.objects.new(name,m);active.objects.link(ob)
 parts[next(k for k in reversed(parts))].append(ob)
 return ob
def block(name,x,y,z,w,h,d,pal,jitter=.075,bevel=.13):
 # Octagonal footprint, hand-chipped shoulders and colored dressed facets.
 h=max(.08,h);w=max(.13,w);d=max(.13,d)
 bevel=min(bevel,w*.17,d*.17,h*.21)
 cut=bevel*min(1,w*.20/bevel,d*.20/bevel) if bevel else .003
 ring=[(-w/2+cut,-d/2),(w/2-cut,-d/2),(w/2,-d/2+cut),(w/2,d/2-cut),(w/2-cut,d/2),(-w/2+cut,d/2),(-w/2,d/2-cut),(-w/2,-d/2+cut)]
 jitterXY=min(jitter,w*.07,d*.07)
 shift=[(rng.uniform(-jitterXY,jitterXY),rng.uniform(-jitterXY,jitterXY)) for _ in ring]
 verts=[]
 for i,(high,inset) in enumerate([(0,.96),(bevel,1),(h-bevel,1),(h,.94)]):
  for j,(u,v) in enumerate(ring):
   du,dv=shift[j];dt=0 if i==0 else rng.uniform(-min(jitter,h*.09),min(jitter,h*.09))
   verts.append((x+(u+du)*inset,y+high+dt,z+(v+dv)*inset))
 faces=[tuple(range(7,-1,-1)),tuple(range(24,32))];paint=[pal[0],pal[-1]]
 for r in range(3):
  for q in range(8):
   j=(q+1)%8
   faces.append((r*8+q,r*8+j,(r+1)*8+j,(r+1)*8+q))
   paint.append(pal[0] if r==1 and q%2==0 else rng.choice(pal))
 return mesh(name,verts,faces,paint)
def wallrow(label,y,z,w,h,d,pal,shift=0):
 widths=[];count=math.ceil(w/(1.57 if h>.40 else 1.18))
 offsets=[-w/2]+[-w/2+w*j/count+rng.uniform(-.17,.17) for j in range(1,count)]+[w/2]
 for j,(a,b) in enumerate(zip(offsets,offsets[1:])):
  if (b-a)<.19:continue
  block(label,shift+(a+b)*.5+rng.uniform(-.017,.017),y,z,b-a-.068,h-rng.uniform(.012,.056),d,pal,.082,.11)
def tube(name, centres, radii, n, pal, seed=0):
 centres=list(map(Vector,centres));verts=[]
 phase=rng.random()*tau
 f=[rng.uniform(.83,1.14) for j in range(n)]
 for j,(p,r) in enumerate(zip(centres,radii)):
  t=(centres[min(j+1,len(centres)-1)]-centres[max(0,j-1)]).normalized()
  u=Vector((1,0,0))
  if abs(t.dot(u))>.92:u=Vector((0,0,1))
  u=(u-t.dot(u)*t).normalized();v=t.cross(u)
  for k in range(n):
   a=tau*k/n+phase
   verts.append(tuple(p+r*f[k]*rng.uniform(.95,1.06)*(cos(a)*u+sin(a)*v)))
 faces=[];p=[]
 for j in range(len(centres)-1):
  for k in range(n):
   q=(k+1)%n;faces.append((j*n+k,j*n+q,(j+1)*n+q,(j+1)*n+k))
   p.append(pal[(j+k+seed)%len(pal)])
 faces.extend((tuple(range(n-1,-1,-1)),tuple(range((len(centres)-1)*n,len(centres)*n))))
 p.extend((pal[0],pal[-1]))
 return mesh(name,verts,faces,p)
def ico(name,centre,scale,pal,sub=2):
 # Private temporary primitive to get a predictable triangulated envelope.
 bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub,radius=1)
 tmp=bpy.context.object
 verts=[]
 for a in tmp.data.vertices:
  u,v,w=a.co
  j=rng.uniform(.89,1.10)
  verts.append((centre[0]+u*scale[0]*j,centre[1]+w*scale[1]*j,centre[2]+v*scale[2]*j))
 faces=[tuple(p.vertices) for p in tmp.data.polygons]
 bpy.data.objects.remove(tmp,do_unlink=True)
 cols=[]
 for f in faces:
  y=sum(verts[j][1] for j in f)/len(f)
  cols.append(rng.choice(pal[1:] if y>centre[1] else pal[:max(2,len(pal)-1)]))
 return mesh(name,verts,faces,cols)
def leaf(name,origin,lead,broad,rise,pal):
 x,y,z=origin;dx,dz=lead
 ell=max(.01,math.hypot(dx,dz));px,pz=-dz/ell,dx/ell
 verts=[origin,(x+dx*.27+px*broad*.84,y+rise*.70,z+dz*.27+pz*broad*.84),
   (x+dx*.62+px*broad*.73,y+rise*.82,z+dz*.62+pz*broad*.73),(x+dx,y+rise,z+dz),
   (x+dx*.62-px*broad*.70,y+rise*.72,z+dz*.62-pz*broad*.70),(x+dx*.28-px*broad*.84,y+rise*.62,z+dz*.28-pz*broad*.84),
   (x+dx*.45,y+rise*.84+.055,z+dz*.45)]
 return mesh(name,verts,[(j,(j+1)%6,6) for j in range(6)],[pal[j%len(pal)] for j in range(6)])
def vine(name,x,y,z,drop,seed):
 pts=[]
 for j in range(5):
  t=j/4;pts.append((x+.15*sin(t*7+seed),y-drop*t,z+.13*sin(t*10-seed)))
 tube(name,pts,[.046,.050,.035,.026,.014],5,[11,18,11,12])
 for j,(x,y,z) in enumerate(pts[1:]):
  a=seed+j*2.35
  for s in [-1,1]:
   leaf('Succulent hanging vine blade',(x,y,z),(.25*s*cos(a),.25*s*sin(a)),.067,-.14,[12,14,18])
def trim(name,x,y,z,w,d,mat=6):
 block(name,x,y,z,w,.16,d,[mat,mat,7],.025,.045)
def jadeband(name,z,y,w):
 block(name,0,y+.016,z,w,.34,.11,[2,23,0],.022,.03)
 for j in range(round(w/.54)):
  x=-w/2+.24+j*.54
  block('Raised cut jade tessera',x,y+.065,z-.075,.32+.04*cos(j*pi),.23,.09,[5,6,25],.015,.034)
  if j%5==2:block('Small copper inlay',x,y+.115,z-.130,.275,.045,.02,[7,7,5],.006,.011)
def temple_corner(x,z,levels=5):
 for j in range(levels):
  w=1.14-j*.093
  block('Layered erosion on corner pillar',x,j*.57,z,w,.537,w,[0,3,23,4],.067,.095)
 block('Worn copper capital',x,levels*.57,z,1.30,.31,1.28,[1,7,23],.055,.11)

section('pyramid')
block('Dry basal courtyard plinth',0,0,0,17.1,.64,13.55,[1,0,23,4],.09,.20)
# Broken processional temple, deliberately fictional geometry.
for j,(w,d) in enumerate([(16.9,12.6),(14.6,10.6),(12.3,9.3),(10.05,7.65),(8.4,6.1)]):
 base=.60+j*1.35
 block('Dark tier body',0,base,0,w-.21,1.43,d-.19,[2,0,23],.058,.16)
 for side in (-1,1):
  for row in [0,1]:
   wallrow('Lichen-streaked dressed tier row',base+row*.67,side*(d/2-.10),w,.64,.34,[0,23,3,4,1],((row+j)%2-.5)*.032)
  for k in range(round(d/1.49)):
   z=-d/2+.7+k*d/round(d/1.49)
   block('Side retaining stone',side*(w/2-.05),base+.04,z,.36,1.29,1.37,[0,3,4,23],.11,.12)
 trim('Shelf-grade jade apron',0,base+1.37,0,w+.12,d+.12,5 if j%3==1 else 23)
 if j in (0,2,4):jadeband('Carved tread glyph strip',-d/2-.25,base+1.04,w-.8)
# Treads at a convincing grade along approach.
for j in range(15):
 z=-9.05+j*.37;y=j*.407
 block('Chipped stair tread',0,y,z,3.98-j*.089,.45,.82,[1,23,3,4],.061,.12)
 for s in (-1,1):
  block('Stepped stair balustrade',s*(2.10-j*.031),y+.08,z,.44,.76,.59,[0,23,5],.068,.13)
for x,z in [(-3,-2),(3,-2),(-3,2),(3,2)]:
 for j in range(4):
  block('Temple upper post stack',x,7.2+j*.59,z,.83-j*.055,.57,.84,[0,23,3,4],.058,.10)
 block('Temple capital bronze',x,9.52,z,1.1,.37,1.09,[5,7,23],.034,.10)
block('Lintel visible through empty sanctuary',0,9.87,0,7.05,.63,5.13,[1,23,0],.071,.19)
for j in range(4):
 block('Pitched roof masonry course',0,10.39+j*.68,0,6.7-j*1.42,.71,4.76-j*.928,[0,23,5,4],.081,.19)
for x in [-7.2,-4.5,4.0,6.2]:
 for j in [0,1,2]:
  vine('Roots clinging to old masonry',x+j*.21,3.28+(j%2)*.17,-5.22,.67+rng.uniform(.2,1.1),x+j)
for x in [-4.6,5.0]:
 temple_corner(x,-7.03,3)
for j in range(31):
 x=(rng.random()-.5)*18.4;z=(rng.random()-.5)*15.9
 if abs(x)>4.12:block('Tumbled ceremonial fragments',x,.04,z,rng.uniform(.28,1.2),rng.uniform(.18,.67),rng.uniform(.24,.91),[1,0,4],.081,.12)

section('kapok')
tr=[(0,.14,0),(.35,2.1,.04),(.22,4.8,-.25),(.11,7.2,-.37),(-.28,10.0,-.17),(.35,12.1,.43),(.63,13.6,.57)]
tube('Old kapok fluted bark and stem',tr,[1.52,1.03,.86,.72,.52,.33,.15],14,[8,9,9,10,8,11,9])
for j in range(8):
 a=j*tau/8+.15;s=2.7+rng.random()*1.23
 root=[(0,1.74,0),(.97*cos(a),1.10,.97*sin(a)),(s*.59*cos(a),.61,s*.59*sin(a)),(s*cos(a),.112,s*sin(a))]
 tube('Tapered kapok buttress root',root,[.54,.46,.27,.078],7,[8,9,10,4,9,11])
 for m in range(2):
  b=a+(m-.5)*.59;z=root[-2][2];x=root[-2][0]
  tube('Secondary exposed root',[(x,.46,z),(x+.76*cos(b),.21,z+.76*sin(b)),(x+1.89*cos(b),.046,z+1.89*sin(b))],[.17,.13,.033],6,[8,9,4,11])
for j in range(10):
 a=tau*j/10+sin(j*3)*.35;arm=(3.1+rng.random()*2.2); y=6.15+(j%4)*1.13
 x,z=arm*cos(a),arm*sin(a)
 p=[(.09,y,-.31),(x*.42,y+.81,z*.39),(x*.76,y+2.01,z*.68),(x,y+3.01,z)]
 tube('Canopy seed-bearing branch',p,[.52,.38,.20,.067],8,[8,9,9,10,11])
 for m in range(3):
  aa=a+(m-1)*.52;u=p[2][0]+2.31*cos(aa);v=p[2][2]+2.31*sin(aa)
  target=(u,p[2][1]+1.7+rng.random(),v)
  tube('Bright crown branchlet',[p[2],(target[0]*.91,target[1]-.59,target[2]*.94),target],[.157,.092,.032],6,[9,8,11,10])
  ico('Irregular crown canopy lobe',target,(1.76+rng.random()*.94,.81+rng.random()*.70,1.62+rng.random()*.79),[13,14,14,15,12])
  for f in range(3):
   a2=rng.random()*tau;l=rng.uniform(.73,1.34)
   leaf('Visible terminal kapok blade',(target[0]+.88*cos(a2),target[1]-.25+rng.random()*.57,target[2]+.88*sin(a2)),(l*cos(a2),l*sin(a2)),.24,rng.uniform(-.46,.25),[13,14,12,15])
 if j%2==0:vine('Thin suspended creeper',p[-1][0],p[-1][1]-.28,p[-1][2],2.20+rng.random()*2.1,j)
for j in range(8):
 a=j*tau/8;ico('High peak canopy assembly',(.63+1.7*cos(a),12.8+rng.random()*1.65,.57+1.7*sin(a)),(1.82,.81,1.69),[13,14,15,12])

section('fern')
for j in range(4):block('Organic planting mound',(j-1.6)*.18,0,(j%2)*.15,.84,.21,.70,[2,4,25],.09,.10)
for j in range(10):
 a=j*tau/10+rng.uniform(-.24,.24); reach=1.35+rng.random()*.78
 dx,dz=cos(a),sin(a);pnx,pnz=-dz,dx;pts=[]
 for k in range(8):
  t=k/7;y=.15+1.44*sin(t*pi*.65)-t**3*.47+.31*sin(j)
  pts.append((.78*t*reach*dx,y,.78*t*reach*dz))
 tube('Unfurling fern frond stem',pts,[.045*(1-k/9) for k in range(len(pts))],5,[11,16,16,12])
 for k,p in enumerate(pts[1:-1],1):
  ll=.40*sin(k*pi/7)+.09
  for s in (-1,1):
   leaf('Pinnate fern leaflet',p,(pnx*s*ll+dx*.18,pnz*s*ll+dz*.18),.112*(1-k*.058),-.05-.03*k,[17,12,18,16,17])
 for k in [-2,-1]:
  leaf('Fern tip',pts[k],(.22*dx,.22*dz),.050,-.061,[17,26,12])
section('fallwall')
block('Spillway foundation',0,0,0,20.0,.90,5.25,[2,23,4],.14,.28)
for j in range(10):
 y=.85+j*.93
 w=19.7-j*.46; z=-.43+j*.14
 block('Structural sandstone spillway',0,y+.031,z+.5,w,.95,4.55-j*.084,[2,0,23,4],.12,.12)
 wallrow('Spillway dressed joints',y,z-1.62,w,.92,.59,[0,23,1,3,4],(j%2-.5)*.11)
 # Beam through the centre meters: layered, chipped turbine-free sluice.
 for s in [-1,1]:
  block('Side retaining buttress',s*(w*.42),y-.02,z-1.40,1.58-j*.062,.93,1.93-j*.105,[0,23,1,4],.12,.14)
 if j in [1,4,7]:jadeband('Rain-polished carved rim',z-1.89,y+.58,w*.75)
for j in range(7):
 x=-3.29+j*1.07
 block('Overflow lip worn smooth',x,10.05,-.90,1.06,.36,1.58,[0,22,23],.072,.12)
for side in [-1,1]:
 for j in range(19):
  h=rng.uniform(.09,.55);x=side*rng.uniform(3.7,9.3);z=rng.uniform(-2.39,-1.15)
  block('Broken lower bank masonry',x,0.015,z,rng.uniform(.56,1.34),h,rng.uniform(.32,.68),[0,1,4,23],.079,.12)
 for x in [4.6,6.8,8.0]:
  for j in range(3):
   vine('Braid of jungle creeper at spillway edge',side*x+.13*j,8.04-j*.69,-1.28-j*.20,1.48+rng.random()*.83,j*x)

section('lintel')
block('Surveyed gateway plinth',0,0,0,11.9,.45,4.3,[0,23,4],.07,.15)
for side in (-1,1):
 x=side*3.97
 for j in range(7):
  w=1.98-j*.107
  block('Stone voussoir column',x,.41+j*.62,0,w,.597,1.96-j*.115,[0,23,4,1],.06,.13)
  if j%2==0:
   block('High copper panel under moss',x,.61+j*.62,-.91+j*.045,.52,.33,.13,[7,25,5],.024,.042)
 block('Worn arch cap',x,4.66,0,2.1,.42,2.04,[6,23,1],.062,.17)
 for j in range(3):
  vine('Ancient entrance trailing leaf',x+(j-1)*.43,4.57-(j%2)*.19,-1.04,1.44+.40*rng.random(),x+j)
for j in range(7):
 x=-4.5+j*1.47
 block('Lintel decomposed top block',x,5.02,0,1.42,.84-j%3*.07,1.64,[0,1,4,23],.12,.19)
trim('Dark low shadow bevel',0,5.03,-.83,10.7,.30,2)
jadeband('Fictional script band',-1.05,5.31,9.98)
for j in range(12):
 x=-5.0+j*.91
 block('Crumbled roof pediment fragment',x,5.91,0,.79,.53+.69*math.exp(-(x/3.2)**2),1.24,[0,5,4,23],.08,.14)

section('idol')
for y,w,d,h in [(0,5.44,4.45,.64),(.59,4.8,4.0,.43),(1.0,4.27,3.54,.42),(1.38,3.45,3.05,.34)]:
 block('Temple obelisk stepped stand',0,y,0,w,h,d,[0,23,5,1],.088,.14)
# An abstract ceramic guardian marking a water level, not a copied idol.
for j,(w,d) in enumerate([(2.81,2.37),(2.81,2.29),(2.71,2.21),(2.52,2.1),(2.26,1.97),(1.86,1.83)]):
 y=1.69+j*.79
 block('Weathered ceramic-clad marker torso',0,y,0,w,.77,d,[25,5,22,4],.073,.17)
 block('Green ceramic smoked panel',0,y+.18,-d*.52,.91,.33,.12,[2,25,5],.032,.04)
 for s in [-1,1]:
  block('Raised copper marker bands',s*(.65-.035*j),y+.32,-d*.56,.22,.11,.08,[5,6,7],.023,.035)
 trim('Carved water-line etch',0,y+.706,-d*.52,w*.82,.23,7 if j%3==0 else 6)
block('Capstone with stylised leaf finial',0,6.35,0,1.87,.55,1.63,[5,22,7],.09,.16)
for s in (-1,1):
 leaf('Flattened ceramic spindle',(0,6.62,0),(s*.55,.21),.34,.55,[25,22,5,6,7])
for j in range(7):
 vine('Guardian trailing vines',-1.08+j*.27,4.28+(.16*(j%3)),.96,.79+rng.random()*.61,j+2)

section('orchid')
block('Epiphyte rooted on collapsed stone shard',0,0,0,2.30,.241,1.65,[0,4,23],.09,.14)
for j in range(13):
 a=j*tau/13; l=.45+rng.random()*.56
 leaf('Lance-shaped orchid leaves',(.27*cos(a),.21,.27*sin(a)),(l*cos(a),l*sin(a)),.16,.19+rng.random()*.26,[18,12,17,14])
for j in range(8):
 a=j*tau/8;r=.72+rng.random()*.35;y=.87+rng.random()*.77
 x,z=r*cos(a),r*sin(a)
 tube('Copper-red orchid stem',[(.1*cos(a),.21,.1*sin(a)),(.67*x,.67*y,.67*z),(x,y,z)],[.035,.030,.021],6,[11,12,19])
 for k in range(5):
  ang=a+k*tau/5
  l=.25+rng.random()*.15
  leaf('Layered wax orchid petal',(x,y,z),(l*cos(ang),l*sin(ang)),.135,.059+.060*sin(j+k),[19,20,20,21,19])
 ico('Four orchid grains', (x,y+.065,z),(.105,.078,.099),[20,21],1)

section('rubble')
for j in range(39):
 a=rng.random()*tau;r=rng.random()**.59
 x=cos(a)*r*3.41;z=sin(a)*r*2.7
 pal=[0,3,23,4] if j%3 else [1,23,5,7]
 block('Individually broken green stone scrap',x,0,z,rng.uniform(.32,1.24),rng.uniform(.20,.75),rng.uniform(.44,1.09),pal,.105,.15)
for j in range(5):
 a=j*tau/5;x=.64*cos(a);z=.52*sin(a);y=.54+(j%3)*.10
 block('Centrepiece collapsed pilaster',x,y,z,.81,.62,1.13,[1,5,23,2],.10,.14)
 for m in range(3):
  phi=m*1.96+a
  leaf('Pioneer leaves growing from rubble',(x,y+.32,z),(.67*cos(phi),.67*sin(phi)),.177,.30+.06*m,[18,17,14,15])

# Freeze the exact Blender geometry used by the game. Leave the collection
# transformed only after export: the file is a browsable, editable kit.
from mathutils import Vector
def encode(objects):
 pts=[];runs={};dep=bpy.context.evaluated_depsgraph_get()
 for ob in objects:
  work=ob.evaluated_get(dep);m=work.to_mesh();m.calc_loop_triangles()
  off=len(pts)
  for v in m.vertices:
   p=ob.matrix_world@v.co;pts.append((round(p.x*1000),round(p.z*1000),round(-p.y*1000)))
  for t in m.loop_triangles:
   if t.area < 1e-10:continue
   mat=next(i for i, original in enumerate(materials) if original.name == m.materials[t.material_index].name)
   a,b,c=(off+j for j in t.vertices)
   a0,b0,c0=map(Vector,[pts[a],pts[b],pts[c]])
   if (b0-a0).cross(c0-a0).length_squared<.5:continue
   runs.setdefault(mat,[]).extend((a,b,c))
  work.to_mesh_clear()
 actual=[f(p[j] for p in pts) for f in (min,max) for j in range(3)]
 centres=[round((actual[0]+actual[3])*.5), actual[1], round((actual[2]+actual[5])*.5)]
 coords=[p[j]-centres[j] for p in pts for j in range(3)]
 bounds=[(x-centres[j%3])*.001 for j,x in enumerate(actual)]
 assert bounds[1]==0 and max(abs(bounds[0]+bounds[3]),abs(bounds[2]+bounds[5]))<=.00101
 assert all(min(g)>=0 and max(g)<len(pts) and len(g)%3==0 for g in runs.values())
 return [coords,list(runs.items())],bounds,centres
bpy.context.view_layer.update()
meshes={};bounds={};manifest={}
for k,objects in parts.items():
 packed,box,center=encode(objects);meshes[k]=packed;bounds[k]=box
 manifest[k]={'triangles':sum(len(v)//3 for _,v in packed[1]),'vertices':len(packed[0])//3,'bounds':box,'native_origin_m':center}
 print(k,manifest[k],flush=True)
# Secondary Blender geometry for distance: run Blender's quadric collapse
# on the full assembled kit, retaining the original coordinate frame. Dense
# sculpts still render near playable turf, while silhouettes remain aligned
# at browser distance. Temporary LOD assembly is not persisted in the .blend.
lod_ratio={'pyramid':.28,'kapok':.29,'fern':.32,'fallwall':.34,'lintel':.32,'idol':.35,'orchid':.55,'rubble':.33}
lods={}
for k,(coords,groups) in meshes.items():
 pvec=[V(tuple(coords[i+j]*.001 for j in range(3))) for i in range(0,len(coords),3)]
 fs=[];ms=[]
 for material,ix in groups:
  fs.extend(tuple(ix[i:i+3]) for i in range(0,len(ix),3)); ms.extend([material]*(len(ix)//3))
 m=bpy.data.meshes.new(k+' distance prototype');m.from_pydata(pvec,[],fs);m.update()
 for material in materials:m.materials.append(material)
 for f,material in zip(m.polygons,ms):f.material_index=material
 ob=bpy.data.objects.new(k+' distance prototype',m);bpy.context.scene.collection.objects.link(ob)
 md=ob.modifiers.new('Distance silhouette reduction', 'DECIMATE');md.ratio=lod_ratio[k]
 md.use_collapse_triangulate=True
 bpy.context.view_layer.update()
 (lv,lg),_,shift=encode([ob])
 lv=[v+shift[i%3] for i,v in enumerate(lv)]
 # Quadric collapse can overshoot very slightly on seams. Preserve the full
 # collision/footprint envelope and floor plane used by the near model.
 limits=[round(x*1000) for x in bounds[k]]
 lv=[min(limits[i%3+3],max(limits[i%3],x)) for i,x in enumerate(lv)]
 lods[k]=[lv,lg]
 manifest[k]['lod_triangles']=sum(len(v)//3 for _,v in lg)
 print(k,'LOD',manifest[k]['lod_triangles'],flush=True)
 bpy.data.objects.remove(ob,do_unlink=True);bpy.data.meshes.remove(m)
rows={'worldMeshes':meshes,'worldLods':lods,'worldPalette':[[*rgb,slot] for _,rgb,slot in palette],'worldBounds':bounds}
(out/'verdigris-basin-meshes.mjs').write_text('// Original Blender environment meshes for AI Golf Masters. Indexed millimetres, Y up. See art/course/verdigris-basin/basin_kit.py.\n'+''.join('export const '+k+'='+json.dumps(v,separators=(',',':'))+';\n' for k,v in rows.items()))
(out/'Verdigris-Basin-Asset-Manifest.json').write_text(json.dumps(manifest,indent=2))
stage={'pyramid':(-12,0,12),'kapok':(12,0,11),'fern':(1,0,-11),'fallwall':(14,0,30),'lintel':(10,0,-12),'idol':(-16,0,-10),'orchid':(-6,0,-13),'rubble':(24,0,-12)}
for k,objects in parts.items():
 a,b,c=[i*.001 for i in manifest[k]['native_origin_m']]
 x,y,z=stage[k]
 for ob in objects:ob.location+=V((x-a,y-b,z-c))
bpy.ops.mesh.primitive_plane_add(size=220,location=(0,0,-.015))
ob=bpy.context.object;ob.name='Asset sheet footing (not exported)';ob.data.materials.append(materials[23])
cam=bpy.data.cameras.new('Verdigris Kit: high three-quarter');cam.type='ORTHO';cam.ortho_scale=79
camera=bpy.data.objects.new(cam.name,cam);bpy.context.scene.collection.objects.link(camera)
camera.location=V((-33,47,-61));camera.rotation_euler=(V((2,2,7))-camera.location).to_track_quat('-Z','Y').to_euler()
sc=bpy.context.scene;sc.camera=camera
sc.world.use_nodes=True;sc.world.node_tree.nodes.get('Background').inputs['Color'].default_value=(.24,.34,.29,1)
sc.world.node_tree.nodes.get('Background').inputs['Strength'].default_value=.39
def light(name,kind,p,q,color,strength,size):
 l=bpy.data.lights.new(name,kind);l.color=color;l.energy=strength
 if kind=='AREA':l.size=size
 else:l.angle=size
 o=bpy.data.objects.new(name,l);sc.collection.objects.link(o);o.location=V(p)
 o.rotation_euler=(V(q)-o.location).to_track_quat('-Z','Y').to_euler()
light('Warm sunlight on unfinished stone','SUN',(-18,37,-16),(1,3,5),(1,.81,.58),2.65,.17)
light('Green skylight','AREA',(23,18,0),(1,2,5),(.56,.82,.71),2400,28)
sc.render.engine='BLENDER_EEVEE_NEXT';sc.render.resolution_x=1560;sc.render.resolution_y=1000;sc.render.resolution_percentage=100
sc.render.image_settings.file_format='PNG';sc.render.filepath=str(out/'Verdigris-Basin-Blender-Assets.png')
sc.view_settings.view_transform='AgX'
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Verdigris-Basin-Assets.blend'))
if '--render' in sys.argv:bpy.ops.render.render(write_still=True)
