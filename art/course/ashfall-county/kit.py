"""Original Ashfall County environment.
Build: blender -b --python art/course/ashfall-county/kit.py -- OUT [--render]
The exports use indexed millimetre positions (game X,Y-up,Z).
The editable scene preserves named parts and arranged asset collections.
"""
import json
import math
import random
import sys
from pathlib import Path
import bpy
from mathutils import Vector

OUT=Path(sys.argv[sys.argv.index('--')+1])
OUT.mkdir(parents=True,exist_ok=True)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
pal=[
 ('Bleached concrete',(.62,.54,.42),21),('Broken concrete',(.38,.31,.23),21),
 ('Oxide flake',(.54,.235,.093),21),('Deep cellar',(.17,.135,.10),21),
 ('Burnished chrome',(.57,.53,.44),23),('Weathered enamel ivory',(.80,.73,.55),21),
 ('Sage aqua paint',(.235,.47,.40),21),('Oxide red enamel',(.65,.232,.119),21),
 ('Dark rubber',(.13,.12,.105),22),('Dusty glass',(.22,.37,.31),20),
 ('Sun-bleached ochre',(.76,.55,.233),21),('Charred timber',(.28,.195,.122),21),
 ('Dry heartwood',(.54,.37,.19),21),('Warm sign tube',(.98,.49,.21),45),
 ('Sand ash',(.49,.37,.24),21),('Tar gray',(.26,.253,.22),21),
 ('Dull paint striping',(.68,.53,.285),21),('Primer steel',(.35,.38,.32),23),
 ('Bleached brick',(.52,.362,.258),21),('Dusty enamel blue',(.28,.40,.48),21),
 ('Thin residue',(.68,.56,.395),21),('Dark canvas weave',(.33,.344,.20),21)
]
M=[]
for name,rgb,slot in pal:
 mat=bpy.data.materials.new(name);mat.diffuse_color=(*rgb,1);mat.use_nodes=True
 p=mat.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*rgb,1)
 p.inputs['Roughness'].default_value=.32 if slot==20 else .43 if slot==23 else .81
 p.inputs['Metallic'].default_value=.54 if slot==23 else .2 if slot==20 else 0
 if slot==45:p.inputs['Emission Color'].default_value=(*rgb,1);p.inputs['Emission Strength'].default_value=.88
 M.append(mat)
def v(p):return Vector((p[0],-p[2],p[1]))
parts={}
col=None
rng=random.Random(822319)
def start(k):
 global col
 col=bpy.data.collections.new(k);bpy.context.scene.collection.children.link(col);parts[k]=[]
def register(o,name,mat):
 o.name=name;o.data.materials.append(M[mat])
 for c in list(o.users_collection):c.objects.unlink(o)
 col.objects.link(o);parts[col.name].append(o);return o
def mesh(name,verts,faces,mat):
 m=bpy.data.meshes.new(name);m.from_pydata([v(p) for p in verts],[],faces);m.update()
 return register(bpy.data.objects.new(name,m),name,mat)
def box(name,p,d,mat,yaw=0,bevel=0):
 bpy.ops.mesh.primitive_cube_add(size=1,location=v(p));o=bpy.context.object
 o.dimensions=(d[0],d[2],d[1]);o.rotation_euler[2]=-yaw
 if bevel:
  bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
  m=o.modifiers.new('Stamped edge','BEVEL');m.width=bevel;m.segments=1
 return register(o,name,mat)
def pipe(name,a,b,r1,r2,mat,n=10):
 u,w=v(a),v(b);d=w-u
 bpy.ops.mesh.primitive_cone_add(vertices=n,radius1=r1,radius2=r2,depth=d.length,location=(u+w)*.5)
 o=bpy.context.object;o.rotation_euler=d.to_track_quat('Z','Y').to_euler()
 for f in o.data.polygons:f.use_smooth=len(f.vertices)==4
 return register(o,name,mat)
def rail(name,ps,r,mat,n=5):
 for a,b in zip(ps,ps[1:]):pipe(name,a,b,r,r,mat,n)
def face(name,ps,mat):return mesh(name,ps,[tuple(range(len(ps)))],mat)
def lathe(name,x,z,rings,mat,n):
 ps=[(x+r*math.cos(i*math.tau/n),y,z+r*math.sin(i*math.tau/n)) for y,r in rings for i in range(n)]
 fs=[tuple(range(n))]+[(l*n+i,(l+1)*n+i,(l+1)*n+(i+1)%n,l*n+(i+1)%n) for l in range(len(rings)-1) for i in range(n)]
 fs.append(tuple(range((len(rings)-1)*n,len(rings)*n))[::-1])
 return mesh(name,ps,fs,mat)
def outline_box(name,cross,lower,upper,mat):
 n=len(cross);return mesh(name,[(x,y,z) for y in (lower,upper) for x,z in cross],
 [tuple(range(n)),tuple(range(n,2*n))[::-1]]+[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)],mat)
def text(name,message,x,y,z,size,mat):
 cu=bpy.data.curves.new(name,'FONT');cu.body=message;cu.align_x='CENTER';cu.align_y='CENTER';cu.size=size;cu.space_character=1.09;cu.resolution_u=4;cu.fill_mode='FRONT'
 o=register(bpy.data.objects.new(name,cu),name,mat);o.location=v((x,y,z));o.rotation_euler=(math.pi/2,0,math.pi)
def wear(x,y,z,w,h,n,cols=(2,1)):
 # Chips are individual coplanar-offset decals; clear of deliberate add-on geometry.
 for j in range(n):
  X=x+rng.uniform(-w,w)*.5;Y=y+rng.uniform(-h,h)*.5;s=rng.uniform(.035,.22)
  face('Paint loss',[(X-s,Y-s*.45,z),(X+s*.75,Y-s*.22,z),(X+s*.32,Y+s*.45,z),(X-s*.37,Y+s*.21,z)],cols[j%len(cols)])
def oak(name,c,d,scale,mat):
 bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=1,location=v(c));o=bpy.context.object
 for k in o.data.vertices:k.co*=rng.uniform(.83,1.14)
 o.scale=(d[0]*scale,d[2]*scale,d[1]*scale);return register(o,name,mat)

start('diner')
cross=[(-9,-3.3),(-7.8,-5.1),(7.7,-5.1),(9,-3.5),(9,3.8),(7.6,5.1),(-7.8,5.1),(-9,3.7)]
outline_box('Rounded slab, original counter-car floor plan',[(x*1.022,z*1.024) for x,z in cross],0,.44,0)
outline_box('Stamped red lower body',cross,.44,1.86,7)
outline_box('Ivory sash body',cross,1.86,4.52,5)
outline_box('Curved roof cap',cross,4.52,4.83,6)
outline_box('Roof dome centre',[(x*.92,z*.89) for x,z in cross],4.83,5.27,5)
for y in (.63,.93,1.79,4.35,4.65):box('Horizontal exposed brightwork',(0,y,-5.14),(15.7,.095,.10),4,bevel=.02)
for i in [-6.4,-4.55,-2.7,2.7,4.55,6.4]:
 box('Deep window recess',(i,3.12,-5.117),(1.60,1.73,.14),3,bevel=.06)
 if i in (-6.4,2.7,6.4):
  face('Fractured surviving upper pane',[(i-.72,2.68,-5.198),(i+.18,3.1,-5.198),(i+.72,3.24,-5.198),
   (i+.70,3.91,-5.198),(i-.71,3.87,-5.198)],9)
  face('Jagged remaining lower pane',[(i-.72,2.36,-5.201),(i+.72,2.36,-5.201),(i+.71,2.51,-5.201),
   (i+.48,2.74,-5.201),(i-.71,2.48,-5.201)],9)
 else:
  face('Cracked vitrolite',[(i-.72,2.33,-5.196),(i+.73,2.33,-5.196),(i+.46,3.82,-5.196),(i-.71,3.86,-5.196)],9)
 box('Loose boarded window',(i+.19,2.61,-5.245),(1.61,.14,.08),11)
 if i in (-6.4,2.7,6.4):
  face('Diagonal broad storm board',[(i-.80,2.50,-5.294),(i-.80,2.80,-5.294),(i+.77,3.74,-5.294),(i+.79,3.49,-5.294)],12)
  face('Slivered storm board edge',[(i-.78,2.73,-5.298),(i-.75,2.79,-5.298),(i+.76,3.75,-5.298),(i+.78,3.68,-5.298)],1)
 face('Jagged remaining glazing',[(i+.69,3.82,-5.254),(i+.36,3.06,-5.254),(i+.16,2.91,-5.254),(i+.60,3.68,-5.254)],4)
for s in (-1,1):
 for j in range(3):box('Side sash', (s*9.032,3.16,(-2.2+2.18*j)),(.13,1.50,1.63),9,bevel=.07)
box('Recessed double doors',(0,2.1,-5.16),(2.27,3.34,.16),3,bevel=.055)
for s in (-1,1):
 box('Chrome framed swing door',(s*.54,2.06,-5.28),(1.02,3.14,.11),4,bevel=.045)
 box('Door glass',(s*.54,2.48,-5.347),(.83,1.85,.052),9)
 box('Push bar',(s*.54,1.97,-5.415),(.78,.075,.09),5)
box('Two wet steps',(0,.105,-5.48),(2.86,.21,1.44),1,bevel=.06)
box('Upper grated step',(0,.268,-5.35),(2.84,.13,1.15),0,bevel=.045)
box('Diner sign back',(0,6.51,-3.54),(7.22,1.35,.17),7,bevel=.13)
box('Sand-dulled sign border',(0,6.51,-3.65),(6.97,1.12,.09),5,bevel=.1)
box('Blue-green sign field',(0,6.51,-3.71),(6.76,.94,.06),6,bevel=.08)
text('Hand-lettered roadside sign','LAST MILE',0,6.49,-3.754,.86,13)
for x in (-2.64,2.64):box('Rooftop sign iron',(x,5.76,-3.53),(.15,.98,.14),17)
wear(0,1.41,-5.205,15,.53,40,(2,20,1))
wear(0,4.20,-5.205,15,.44,29,(2,1,18))
# A sprung skin folds away from the back corner. Paint peels in large
# flakes rather than uniform 'rust tint' so the wear reads from the tee.
for j in range(18):
 x=-7.65+j*.9
 if j in (2,3,4,10,12,16,17):
  w=.41+.28*rng.random();z=-5.15
  face('Diner long peeled enamel stripe',[(x-w,.65,z),(x+.42*w,.65,z-.026),(x+w,1.27,z-.021),
     (x+.62*w,1.68,z),(x-.31*w,.92,z-.035)],2 if j%2 else 1)
for j in range(4):
 x=2.86+j*1.13
 face('Low roof ash streak',[(x-1.42,5.272,-3.81),(x,5.272,-3.55),
  (x+.64,5.272,.83),(x+.32,5.272,3.8),(x-.36,5.272,1.49)],(20,14,20,1)[j])


start('service')
box('Garage continuous foundation',(1,.19,1),(18.7,.38,12.0),0,bevel=.13)
box('Cinder block garage',(2,1.98,2),(14.6,3.34,8.75),18,bevel=.08)
for x in (-2.7,2.3):
 box('Open drive-through bay',(x,1.87,-2.41),(4.13,3.05,.11),3,bevel=.07)
 for j in range(5):box('Bent overhead roll shutter',(x,2.93+j*.13,-2.49),(3.89,.12,.10),17)
 for s in (-1,1):box('Wheel strike column',(x+s*2.15,1.93,-2.5),(.27,3.15,.42),0)
box('Side office over garage ramp',(7.46,2.02,-2.39),(2.66,2.83,.1),6)
box('Weathered office glazing',(7.66,2.44,-2.47),(1.72,1.33,.06),9)
for i in (-1,0,1):box('Office security bars',(7.66+i*.43,2.44,-2.53),(.056,1.34,.04),17)
box('Garage overhang',(2,3.76,1.94),(15.36,.41,9.37),5,bevel=.095)
box('Red eave rail',(2,3.80,-2.79),(15.38,.22,.21),7)
for j in range(9):box('Roof seam',(-4.3+j*1.57,4.00,2),(0.061,.073,7.88),4)
for x in (-7.1,2.4):
 for z in (-6.14,-3.51):
  box('Pump canopy legs',(x,2.17,z),(.25,4.34,.28),17)
  box('Flared canopy pier',(x,.115,z),(.86,.23,.74),0,bevel=.05)
box('Wing canopy',( -2.35,4.30,-4.93),(11.95,.28,4.75),6,bevel=.13)
box('Faded cream fascia',(-2.35,4.31,-7.33),(11.81,.41,.13),5,bevel=.06)
box('Red canopy stripe',(-2.35,4.27,-7.417),(11.66,.08,.056),7)
for x in (-4.65,-.07):
 box('Station pump island',(x,.11,-5.77),(2.42,.22,1.23),0,bevel=.17)
 box('Globe-era gasoline pump',(x,1.06,-5.79),(.78,1.61,.59),7,bevel=.11)
 box('Face plate',(x,1.42,-6.12),(.59,.51,.08),5,bevel=.04)
 box('Opaque hour glass readout',(x,1.47,-6.18),(.43,.17,.052),3)
 oak('Opaque pump globe',(x,1.931,-5.79),(.24,.23,.235),1,5)
 rail('Splayed rubber pump hose',[(x+.34,1.02,-5.8),(x+.54,.31,-5.82),(x+.82,.27,-5.86),(x+.87,.78,-5.93),(x+.46,.99,-5.93)],.031,8)
box('Crimped oil sign',(5.89,4.81,-2.39),(5.09,1.12,.14),6,bevel=.08)
text('Station identity','DUSTLINE',5.89,4.81,-2.471,.76,5)
for j in range(15):box('Interrupted exposed rebar',(6.34+j*.22,.12,-4.11),(.044,.045,1.51),4)
wear(2,2.24,-2.48,14,2.5,36)
for j in range(8):
 x=-4.05+j*1.57
 for k in range(4):
  if (k+j*3)%5<3:continue
  z=-1.87+k*1.9;w=.18+rng.random()*.23
  face('Sun-eaten roof tar patch',[(x-w,3.983,z),(x+w*.64,3.983,z-.24),(x+w,3.983,z+1.11),
   (x+w*.28,3.983,z+1.41),(x-w*.72,3.983,z+.82)],2 if j%2 else 20)
for x,z in [(-4.5,-4.75),(-3.85,-5.48),(1.0,-5.55),(2.62,-4.1),(4.57,-1.3)]:
 box('Shattered slab in garage forecourt',(x,.11,z),(.88,.22,.71),1,.8, .045)
 for j in range(3):face('Scattered gravel by loose slab',[(x+.05+j*.07,.008,z+.14),(x+.02+j*.07,.008,z+.45),(x+.17+j*.07,.008,z+.39)],2)


start('silo')
box('Aggregate pad',(0,.24,0),(13.5,.48,12.5),0,bevel=.20)
for x,z,sc in [(-2.74,.22,1),(2.98,1.2,.73)]:
 rr=2.63*sc;h=15.1*sc
 lathe('Riveted grain hopper',x,z,[(.94,1.18*sc),(2.64*sc,rr),(h,rr),(h+1.66,rr*.37),(h+1.85,rr*.37)],17,16)
 for i in range(7):
  y=2.75*sc+(h-2.85*sc)*i/7
  lathe('Rolled banding collar',x,z,[(y,rr+.063),(y+.09,rr+.063)],2 if i%3==0 else 4,16)
 for k in range(8):
  a=k*math.tau/8
  xx=x+math.cos(a)*(rr+.015);zz=z+math.sin(a)*(rr+.015)
  pipe('Long seam and storm straps',(xx,2.56*sc,zz),(xx,h,zz),.027,.027,2,5)
 for s in (-1,1):
  xx=x+s*rr*.73
  box('Steel I-girder hopper leg',(xx,1.43,z),(.33,2.72,.44),3)
  box('Bolted base plate',(xx,.535,z),(.69,.11,.73),4,bevel=.025)
box('Screening shed',(3.17,2.16,-3.73),(5.23,3.44,3.34),1,bevel=.07)
for k in range(15):box('Corrugated panel raised line',(.91+k*.321,2.33,-5.42),(.087,2.94,.09),2)
box('HV access hatch',(3.16,1.37,-5.50),(1.05,1.76,.12),17,bevel=.04)
box('Peaked service shed roof',(3.17,4.04,-3.75),(5.73,.34,4.04),17,bevel=.06)
for x in (-3.72,-2.99):pipe('Continuous silo ladder upright',(x,.51,-2.63),(x,16.24,-2.63),.047,.047,4,8)
for i in range(35):pipe('Perforated silo ladder rung',(-3.73,.91+i*.433,-2.68),(-2.98,.91+i*.433,-2.68),.040,.04,4,6)
box('Raised catwalk grated deck',(.07,10.18,-2.07),(10.42,.15,1.24),17)
for z in (-1.48,-2.65):
 pipe('Continuous guardrail',(-5.09,11.31,z),(5.27,11.31,z),.053,.053,2)
 for k in range(10):pipe('Narrow riveted stanchion',(-4.96+k*1.11,10.22,z),(-4.96+k*1.11,11.33,z),.039,.039,4,6)
pipe('Galvanized intake line',(-2.37,16.04,.71),(-.28,19.5,.71),.37,.37,4)
pipe('Outlet return line',(-.28,19.5,.71),(3.2,12.59,.71),.34,.34,2)
for i in range(6):box('Dry grain hoppers discharge slots',(1.25+i*.64,.637,-5.35),(.22,.09,.16),17)

start('overpass')
for x in (-7.3,1.87):
 box('Aggregate pier footing',(x,.21,0),(3.74,.42,7.94),1,bevel=.15)
 for z in (-2.42,2.42):
  box('Slotted bridge pier',(x,2.63,z),(1.92,4.5,1.78),0,bevel=.17)
  for s in (-1,1):box('Water-stained panel on pier',(x+s*.972,2.72,z),(.046,2.19,1.21),20)
 box('Hammerhead pier cap',(x,4.83,0),(2.64,.72,7.22),1,bevel=.17)
top=[(-10.2,-4.36),(6.50,-4.36),(8.05,-2.60),(5.16,-1.00),(7.61,.05),(6.22,1.37),(8.9,4.36),(-10.2,4.36)]
face('Broken asphalt veneer follows deck edge',[(x,5.992,z) for x,z in reversed(top)],15)
for j in range(13):
 x=-9.5+1.23*j
 if j not in (2,6,9,12):
  face('Fragment of old centre line',[(x,6.007,-.083),(x,6.005,.074),(x+.65,6.007,.064),(x+.73,6.004,-.084)],16)
for j in range(7):
 x=-9.37+j*2.00;z=-3.48+((j*7)%7)*.98
 face('Old crushed pothole',[(x,6.011,z),(x+.49,6.011,z+.68),(x+.71,6.011,z+1.68),(x+.28,6.011,z+1.14),(x-.19,6.011,z+.60)],1)
mesh('Bridge deck with jagged broken slab',[(x,y,z) for y in (5.18,5.97) for x,z in [(-10.2,-4.36),(6.5,-4.36),(8.05,-2.6),(5.16,-1.0),(7.61,.05),(6.22,1.37),(8.9,4.36),(-10.2,4.36)]],
 [tuple(range(8)),tuple(range(8,16))[::-1]]+[(i,i+8,(i+1)%8+8,(i+1)%8) for i in range(8)],0)
for z in [-3.3,-1.1,1.1,3.3]:box('Perforated longitudinal beam',(-2.1,5.13,z),(16.0,.38,.37),17)
for z in (-4.25,4.25):
 for i in range(6):
  x=-9.44+i*2.4
  box('Decrepit crash barrier block',(x,6.39,z),(2.29,.78,.27),0,bevel=.065)
  if i%2==0:box('Peeling bridge marker',(x,.002+6.6,z-.145),(.19,.28,.05),16)
for j in range(14):
 z=-4.05+j*.64;x=6.9+math.sin(j*2.11)*1.17
 rail('Severed deck reinforcement',[(x-.53,5.36,z),(x+.77,5.19,z),(x+1.13,4.54+math.sin(j)*.53,z+.17)],.030,2,5)
for j in range(3):
 box('Road fragment grounded under break',(7.5+j*.7,.16,-2.2+j*1.9),(1.38,.32,1.06),1,j*.55, .07)
# The central obstruction is a fallen approach rather than a clear tunnel.
for z in (-2.32,0,2.38):
 for j in range(5):
  x=1.65+j*1.41;Y=.51+j*.38
  oak('Collapsed approach fill',(x,Y,z),(.99,Y,.92),1.09,1 if j%2 else 0)
 for j in range(2):box('Broken slab tipped into the bay',(5.22-j*2.7,.32,z), (2.68,.64,2.17),1,.23+j*.5, .15)

start('shelter')
box('Civil shelter heavy grade slab',(0,.30,0),(11.95,.60,10.64),1,bevel=.15)
cross=[(-5.4,-3.9),(-4.42,-4.75),(4.4,-4.75),(5.5,-3.9),(5.5,4.27),(4.68,4.71),(-4.48,4.71),(-5.4,3.8)]
outline_box('Cast retaining walls',cross,.6,3.57,0)
outline_box('Pressure cap concrete roof',[(x*.98,z*.99) for x,z in cross],3.57,4.04,1)
box('Projecting rib over blast door',(0,3.07,-4.86),(5.93,.62,1.05),0,bevel=.10)
box('Recessed diagonal-edge door frame',(0,1.82,-4.79),(3.45,2.66,.25),3,bevel=.18)
box('Sealed steel shelter door',(0,1.82,-4.954),(2.97,2.38,.11),17,bevel=.19)
pipe('Steel door axis',(-1.28,.75,-5.035),(-1.28,2.87,-5.035),.15,.15,4,10)
for j in range(5):box('Pressed door flange',(0,.9+j*.42,-5.035),(2.43,.10,.08),2)
for i in range(8):
 t=i*math.tau/8;a=(math.cos(t)*.28,1.9+math.sin(t)*.28,-5.085)
 tt=(i+1)*math.tau/8;b=(math.cos(tt)*.28,1.9+math.sin(tt)*.28,-5.085)
 pipe('Valve wheel rim',a,b,.045,.045,10,6)
for s in (-1,1):
 box('Concrete front buttress',(s*4.02,1.59,-4.86),(.77,2.2,.53),0,bevel=.10)
 pipe('Service pressure vent',(s*3.71,4.02,1.6),(s*3.71,4.65,1.6),.33,.33,17)
 pipe('Vent eyebrow',(s*3.71,4.64,1.6),(s*3.71,4.77,1.6),.41,.29,2)
box('Faded civil protection sign',(0,3.65,-4.781),(4.08,.59,.071),10,bevel=.024)
text('Shelter stencil','SHELTER 08',0,3.65,-4.826,.52,3)
for j in range(6):
 x=-4.5+j*1.8
 face('Diagonal caution stripe',[(x,.63,-4.77),(x+.46,.63,-4.77),(x+.98,1.07,-4.77),(x+.53,1.07,-4.77)],10)
wear(0,2.07,-4.775,10,2.65,27,(18,1,20))

start('shack')
box('Irregular low stone threshold',(0,.16,0),(9.05,.32,6.64),1,bevel=.18)
box('Back of lean-to',(0,1.55,3.1),(8.64,2.74,.19),11)
for s in (-1,1):
 box('Side of lean-to',(s*4.20,1.53,0),(.17,2.68,6.25),12)
 for j in range(11):box('Vertically broken wooden slat',(s*4.32,1.59,-2.83+j*.56),(.082,2.51-rng.random()*.23,.49),11 if j%3 else 12,bevel=.018)
for x in [-4.16,-2.89,1.29,4.13]:
 box('Roof bearing full height post',(x,1.76,-3.12),(.25,2.93,.28),11)
for j in range(10):
 x=-4.16+j*.42
 box('Split nailed front plank',(x,1.06,-3.15),(.37,1.61 if j>1 else 2.26,.084),12 if j%3 else 11)
for j in range(15):
 x=-4.64+j*.637
 if j not in (2,3,8,9,10):
  mesh('Oilcan corrugation roof strip',[(x,2.66,3.53),(x+.61,2.70,3.53),(x+.61,3.41,-3.56),(x,3.38,-3.55)],
   [(0,1,2,3)],2 if j%4 else 17)
  pipe('Raised roofing fold',(x,2.673,3.52),(x,3.397,-3.55),.042,.042,17,5)
for j in (2,3,8,9,10):
 x=-4.64+j*.637
 face('Bent roofing strip collapsed inward',[(x,2.66,3.50),(x+.58,2.66,3.50),(x+.62,2.21,1.10),
  (x+.27,2.47,.56),(x-.03,2.29,1.85)],2 if j%2 else 17)
 pipe('Exposed roof truss line',(x,2.66,3.50),(x,3.39,-3.49),.079,.077,11,6)
for x in (-3.82,-1.34,.87,3.59):box('Dirty roof cant beam',(x,2.71,-2.94),(.17,1.36,.16),11)
box('Crooked solar lens sheet',(2.62,3.09,-.91),(1.54,.103,2.2),9,.21, .03)
for i in range(5):box('Panel conduction stripe',(2.03+i*.29,3.15,-.91),(.025,.025,1.95),4,.21)
for x,z,n in [(2.25,-2.7,7),(3.35,-1.77,6),(3.78,1.1,5)]:
 box('Crate bottom and stacked lumber',(x,.23,z),(.91,.46,.74),11,bevel=.042)
 for i in range(3):box('Crate nail slat',(x,.15+i*.13,z-.39),(.92,.10,.07),12)

def vehicle_wheel(x,y,z,r,large):
 u=.27 if large else .19
 pipe('Flattened charcoal tire',(x-u,y,z),(x+u,y,z),r,r,8,12)
 s=1 if x>0 else -1
 pipe('Corroded hub rim',(x+s*u,y,z),(x+s*(u+.04),y,z),r*.63,r*.63,4,12)
 pipe('Oxidized center cap',(x+s*(u+.043),y,z),(x+s*(u+.077),y,z),r*.32,r*.32,2,8)
for k,base in [('wreck',6),('bus',10)]:
 start(k)
 bus=k=='bus'
 W=1.35 if bus else .96; L=4.46 if bus else 2.24
 y=.55 if bus else .37
 rr=y
 for s in (-1,1):
  for z in [-L*.65,L*.57]:vehicle_wheel(s*(W-.19),rr,z,rr,bus)
 box('Low pressed chassis',(0,y+.045,0),(W*1.96,.29,L*1.94),17,bevel=.075)
 cross=[(-W,-L*.9),(-W*.75,-L),(W*.70,-L),(W,-L*.90),(W,L*.78),(W*.89,L),(-W*.89,L),(-W,L*.80)]
 outline_box('Pressed enamel lower shell',cross,y+.12,y+(1.12 if bus else .55),base)
 for s in (-1,1):
  for z in (-L*.65,L*.57):
   arch=[(s*(W+.009),y+.011,z-rr*1.22),(s*(W+.012),y+.53*rr,z-rr*.88),
        (s*(W+.012),y+.9*rr,z-rr*.47),(s*(W+.012),y+rr,z),
        (s*(W+.012),y+.9*rr,z+rr*.47),(s*(W+.012),y+.53*rr,z+rr*.88),
        (s*(W+.012),y+.011,z+rr*1.22)]
   for i in range(len(arch)-1):pipe('Wheel arch piping',arch[i],arch[i+1],.035,.035,2,5)
 for s in (-1,1):box('Broken aluminum bumper',(0,y+.107,s*L*.976),(W*1.84,.22,.21),4,bevel=.062)
 if bus:
  upper=[(x*.975,z*.987) for x,z in cross]
  outline_box('Cream bus waist rail',upper,y+1.12,1.84,5)
  outline_box('Cream rail above seats',upper,2.73,2.94,5)
  box('Remaining metal rear wall',(0,2.29,L*.985),(1.80,.93,.12),17,bevel=.041)
  for s in (-1,1):
   box('Front body steel pillar',(s*1.082,2.29,-L*.862),(.18,.93,.18),17,bevel=.032)
   for zz in [-3.35,-3.11,-2.0,-.87,.31,1.43,2.59,3.32,3.73]:
    box('Vertical window section rib',(s*(W-.044),2.27,zz),(.112,.91,.121),5,bevel=.021)
   box('Lower rear window join return',(s*(W-.092),2.26,L*.903),(.16,.88,.68),5,bevel=.027)
  outline_box('Squared-off roof stamping',[(x*.95,z*.97) for x,z in cross],2.94,3.31,17)
  for s in (-1,1):
   box('Blackened sill chrome trim',(s*(W-.002),1.61,0),(.062,.12,L*1.84),4)
   for j in range(6):
    z=-2.56+j*1.14
    if j%3!=1:
     face('Remaining jagged glazing',((s*(W+.014),1.85,z-.455),(s*(W+.014),1.85,z+.455),
      (s*(W+.014),2.28,z+.162),(s*(W+.014),2.73,z+.452),(s*(W+.014),2.73,z-.448),
      (s*(W+.014),2.26,z-.44)),9)
    else:
     face('Tiny surviving corner of broken window',((s*(W+.010),1.88,z-.47),(s*(W+.010),1.88,z-.13),
      (s*(W+.010),2.09,z-.27),(s*(W+.010),2.35,z-.457)),9)
    box('Decayed bench visible by window',(s*(W-.18),1.89,z-.26),(.42,.17,.63),11)
  for s in (-1,1):
   box('Front windshield split',(s*.59,2.26,-L*.99),(1.05,.97,.08),9,bevel=.12)
   box('Upper glass seal',(s*.59,2.81,-L*.989),(1.09,.064,.11),4)
  box('Route number enamel',(0,2.995,-L*.98),(1.9,.26,.057),3)
  text('Dead transit route stencil','COUNTY 07',0,3.00,-L*.993,.227,5)
  for i in range(4):box('Roadside rust patch riveted steel',(W+.008,1.27,-1.92+i*1.23),(.047,.24,.68),2,i*.001, .012)
 else:
  asm=[(-.83,-.80),(-.74,-.99),(.73,-.99),(.84,-.74),(.88,.97),(.70,1.12),(-.70,1.12),(-.86,.94)]
  outline_box('Crushed chromium driprail roof',[(x*.95,z*.85+.14) for x,z in asm],1.45,1.58,5)
  box('Hood peeled into the windshield',(-.057,.94,-1.39),(1.55,.087,1.26),base,bevel=.075)
  box('Missing trunk exposes storage',(0,.94,1.54),(1.45,.072,.77),3,bevel=.079)
  for s in (-1,1):
   pipe('A pillar folded steel',(s*.83,.87,-.84),(s*.72,1.47,-.66),.047,.047,4,7)
   pipe('C pillar folded steel',(s*.89,.88,1.00),(s*.72,1.47,.94),.056,.056,4,7)
   face('Shattered remaining front glass',[(s*.72,1.44,-.68),(s*.84,.93,-.9),(s*.24,.93,-.9),(s*.56,1.25,-.76)],9)
   box('Sun-collapsed driver seat',(s*.41,1.04,.26),(.50,.29,.49),11,bevel=.075)
 for j in range(24):
  y0=.56+(j*13%19)*(.088 if bus else .019);z=(j*31%49)/49*(L*1.72)-L*.86
  x=W+.023
  span=.093+.145*rng.random()
  for side in (-1,1):
   face('Broad sheet metal rust burst',[(side*x,y0-span*.51,z-span*.73),(side*x,y0-span*.48,z+span*.79),
    (side*x,y0+span*.49,z+span*.87),(side*x,y0+span*.57,z-span*.39)],(2,1,18)[j%3])
 if bus:
  box('Dented side access door',(W+.032,1.27,2.4),(.073,.70,.94),2,bevel=.082)
  box('Vent grille panel',(W+.080,1.25,2.41),(.041,.47,.69),17,bevel=.032)
  for yy in (1.07,1.17,1.27,1.37):box('Engine vent cut',(W+.105,yy,2.41),(.037,.045,.58),3)
 else:
  # Torn bonnet replaces the impression of an intact toy car; edges of the
  # hole use thin visible body metal above a dark stamped engine insert.
  box('Burnished bonnet crease',(-.34,1.00,-1.59),(.064,.061,.92),2,.09)
  for j in range(5):box('Creased front grille bar',(0,y-.025+j*.077,-L-.007),(1.56,.037,.046),17)
  for t in (-1,1):
   box('Crumpled headlamp housing',(t*.72,.70,-L+.06),(.33,.31,.093),4,bevel=.057)
   box('Smoked-out headlamp',(t*.72,.70,-L-.013),(.232,.173,.051),3,bevel=.032)

start('pylon')
box('Stake survey pad',(0,.14,0),(4.82,.28,4.68),1,bevel=.22)
def boom(y,s,t):
 k=1.99-1.37*min(y,10.0)/10
 return (s*k,y,t*k)
for s,t in [(1,1),(-1,1),(-1,-1),(1,-1)]:
 a=boom(.28,s,t);b=boom(11.62,s,t)
 pipe('Flaring lattice angle iron',a,b,.092,.063,17,7)
 box('Bolted foot shoe',(a[0],.36,a[2]),(.51,.16,.51),2,bevel=.035)
for t in range(5):
 y0=.56+t*1.93;y1=y0+1.93
 for s1,t1,s2,t2 in [(1,1,1,-1),(1,-1,-1,-1),(-1,-1,-1,1),(-1,1,1,1)]:
  pipe('Lateral tension brace',boom(y0,s1,t1),boom(y1,s2,t2),.052,.049,17,6)
  pipe('Outer angle tie',boom(y0,s1,t1),boom(y0,s2,t2),.058,.058,2,6)
for yy,l in [(9.36,5.92),(11.19,3.58)]:
 for z in (-.43,.43):box('Triangular fall-arrest spreader',(0,yy,z),(l,.14,.12),17)
 for x in (-l*.46,l*.46):
  pipe('Porcelain insulator stem',(x,yy,0),(x,yy-.77,0),.062,.062,4,7)
  for j in range(4):pipe('Porcelain umbrella',(x,yy-.18-j*.124,0),(x,yy-.103-j*.124,0),.22,.13,20,8)
  rail('Severed dangling wire',[(x,yy-.77,0),(x+.25,yy-1.19,.3),(x+.61,yy-2.12,.47),(x+.55,yy-2.75,.51)],.024,3,6)

start('deadTree')
root=(0,.21,0)
trunk=[root,(-.17,1.38,.17),(.16,2.68,.10),(-.09,3.95,.34),(.41,5.27,.20)]
for i in range(4):
 pipe('Split charred bark trunk',trunk[i],trunk[i+1],(.42,.29,.20,.12)[i],(.31,.22,.137,.037)[i],11,8)
for j in range(6):
 a=j*math.tau/6+.19;co,si=math.cos(a),math.sin(a);rr=1+rng.random()*.59
 rail('Ground-hugging spreading root',[(0,.31,0),(.51*co,.175,.53*si),(rr*co,.068,rr*si)],.064,12,6)
for j in range(8):
 side=-1 if j%2 else 1;y=1.8+j*.395;x=side*(.81+.19*(j%3));z=math.sin(j*.68)
 a=(.02,y,.15);b=(x*.73,y+.61,z*.66);c=(x*1.42,y+1.32,z*1.49)
 pipe('Broken lower limb',a,b,.117-j*.009,.069-j*.005,12,7)
 pipe('Carbonized branch end',b,c,.073-j*.005,.016,11,6)
 pipe('Split branch leading off-axis',b,(x*.52,y+1.60,z*1.13),.049,.011,12,6)
 if j%2==0:pipe('Bifurcated dry twig',b,(x*1.62,y+.96,z*1.43+.4),.039,.009,11,6)

start('debris')
for k in range(15):
 x=rng.uniform(-1.59,1.59);z=rng.uniform(-1.27,1.27);h=rng.uniform(.09,.31)
 oak('Roadway fragment',(x,h,z),(rng.uniform(.19,.62),h*.91,rng.uniform(.18,.37)),1.0,1 if k%3 else 0)
for k in range(6):
 x=-1.38+k*.54
 box('Broken rusted plate',(x,.10,-.04+k*.13),(.65,.20,.42),2,.31*k, .05)
 pipe('Exposed rusted reinforcement',(x,.29,-.39),(x+.51,.18,.55),.022,.022,2,6)
for x,z in [(-.71,-.11),(.95,.50)]:
 pipe('Steel oil drum', (x,.02,z),(x,.82,z),.31,.31,7,10)
 for y in (.075,.37,.73):lathe('Drum repair band',x,z,[(y,.328),(y+.034,.328)],4,10)
 for i in range(3):box('Hand-painted caution plate',(x,.42+i*.082,z-.306),(.23,.042,.022),10,-.01)

start('road')
face('Ground plane original asphalt tile',[(-.5,0,-.5),(-.5,0,.5),(.5,0,.5),(.5,0,-.5)],15)
for j in range(8):
 x0=rng.uniform(-.476,.433);z=-.45+j*.114
 face('Loose chips in repaired asphalt',[(x0,.006,z),(min(.5,x0+.071),.006,z+.016),(x0+.055,.006,z+.064),(x0-.008,.006,z+.051)],1 if j%2 else 14)
for j in range(2):
 for i in range(3):
  z=-.43+i*.31+(j*.051)
  face('Interrupted yellow median paint',[(j*.039-.030,.008,z),(j*.039-.019,.008,z),(j*.039-.018,.008,z+.16),(j*.039-.029,.008,z+.159)],16)
for j in (-1,1):
 for i in range(4):
  z=-.45+i*.25
  face('Bleached road shoulder stripe',[(j*.392-.007,.008,z),(j*.392+.008,.008,z),(j*.391+.008,.008,z+.174),(j*.396-.007,.008,z+.176)],20)
for j in range(6):
 x=-.5+rng.random()*.64;zz=-.29+j*.107
 points=[(x,zz),(x+.13,zz+.041),(x+.20,zz+.012),(min(.498,x+.35),zz+.069)]
 for (a,b),(c,d) in zip(points,points[1:]):
  face('Crazed asphalt seam',[(a,.012,b),(c,.012,d),(c,.012,d+.009),(a,.012,b+.006)],3)

palette_index={m.name:i for i,m in enumerate(M)}
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene['About']='Original golf scenery only. Retro roadside America after the Ashfall. Each collection is an independent modeled prefab; the export normalises its base and XZ centre.'
deps=bpy.context.evaluated_depsgraph_get()
all_meshes={};all_bounds={};report={}
def export(items):
 verts=[];groups={}
 for obj in items:
  ev=obj.evaluated_get(deps);m=ev.to_mesh();m.calc_loop_triangles()
  offset=len(verts)//3
  for u in m.vertices:
   p=ev.matrix_world@u.co
   # Only glyphs compensate for the game's horizontal camera reflection.
   # The editable Blender sign and all physical silhouette bounds stay put.
   x=2*ev.matrix_world.translation.x-p.x if obj.type=='FONT' else p.x
   verts.extend([round(x*1000),round(p.z*1000),round(-p.y*1000)])
  for t in m.loop_triangles:
   if t.area < 1e-10:continue
   idx=palette_index[m.materials[t.material_index].name]
   a,b,c=(offset+i for i in t.vertices)
   A=verts[3*a:3*a+3];B=verts[3*b:3*b+3];C=verts[3*c:3*c+3]
   u=Vector([B[i]-A[i] for i in range(3)]);w=Vector([C[i]-A[i] for i in range(3)])
   if u.cross(w).length_squared<.5:continue
   groups.setdefault(idx,[]).extend((a,c,b) if obj.type=='FONT' else (a,b,c))
  ev.to_mesh_clear()
 actual=[f(verts[i::3]) for f in (min,max) for i in range(3)]
 centres=[round((actual[0]+actual[3])*.5),actual[1],round((actual[2]+actual[5])*.5)]
 for i in range(len(verts)):verts[i]-=centres[i%3]
 bounds=[(x-centres[j%3])*.001 for j,x in enumerate(actual)]
 assert bounds[1]==0 and max(abs(bounds[0]+bounds[3]),abs(bounds[2]+bounds[5]))<=.00101
 assert all(min(g)>=0 and max(g)<len(verts)//3 and len(g)%3==0 for g in groups.values())
 return [verts,list(groups.items())],bounds,centres
for k,items in parts.items():
 exported,bounds,centre=export(items)
 all_meshes[k]=exported;all_bounds[k]=bounds
 report[k]={'vertices':len(exported[0])//3,'triangles':sum(len(v)//3 for _,v in exported[1]),'bounds':bounds,'native_origin_m':centre}
keys={'ashfallMeshes':all_meshes,'ashfallPalette':[[*rgb,slot] for _,rgb,slot in pal],'ashfallBounds':all_bounds}
(OUT/'ashfall-meshes.mjs').write_text('// Original Blender environment meshes for AI Golf Masters. Indexed millimetres, Y up. See art/course/ashfall-county/kit.py.\n'+''.join('export const '+k+'='+json.dumps(data,separators=(',',':'))+';\n' for k,data in keys.items()))
(OUT/'Ashfall-County-Asset-Manifest.json').write_text(json.dumps(report,indent=2))
# Exhibit scene: keep source objects assembled and editable inside named collections.
stage={'diner':(-13,0,9),'service':(8,0,8),'silo':(28,0,7),'overpass':(26,0,23),'shelter':(-15,0,-5),'shack':(1,0,22),
 'wreck':(-9,0,-15),'bus':(8,0,-10),'pylon':(19,0,-9),'deadTree':(-22,0,-12),'debris':(.8,0,-15),'road':(2,0,-16)}
for k,items in parts.items():
 cx,cy,cz=[i*.001 for i in report[k]['native_origin_m']]
 place=stage[k]
 for obj in items:obj.location+=v((place[0]-cx,place[1]-cy,place[2]-cz))
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.023))
bpy.context.object.name='Ash dust exhibit surface (not exported)';bpy.context.object.data.materials.append(M[14])
cam=bpy.data.cameras.new('Ashfall Prefabs Study');cam.type='ORTHO';cam.ortho_scale=76
o=bpy.data.objects.new(cam.name,cam);scene.collection.objects.link(o);o.location=v((-34,47,-65))
o.rotation_euler=(v((3,2,3))-o.location).to_track_quat('-Z','Y').to_euler();scene.camera=o
scene.world.use_nodes=True;scene.world.node_tree.nodes.get('Background').inputs['Color'].default_value=(.24,.27,.39,1)
scene.world.node_tree.nodes.get('Background').inputs['Strength'].default_value=.40
sun=bpy.data.lights.new('Bitter late-afternoon sun','SUN');sun.energy=3.0;sun.color=(1,.76,.53);sun.angle=.16
o=bpy.data.objects.new('Bitter late-afternoon sun',sun);scene.collection.objects.link(o)
o.rotation_euler=Vector((.45,-.58,-.54)).to_track_quat('-Z','Y').to_euler()
fill=bpy.data.lights.new('Blue sky fill','AREA');fill.energy=3800;fill.color=(.54,.69,1);fill.size=35
o=bpy.data.objects.new('Blue sky fill',fill);scene.collection.objects.link(o);o.location=v((24,35,0));o.rotation_euler=(v((1,1,6))-o.location).to_track_quat('-Z','Y').to_euler()
scene.render.engine='BLENDER_EEVEE_NEXT';scene.render.resolution_x=1500;scene.render.resolution_y=1000;scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG';scene.render.filepath=str(OUT/'Ashfall-County-Blender-Assets.png')
scene.view_settings.view_transform='AgX'
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'Ashfall-County-Assets.blend'))
print(json.dumps(report,separators=(',',':')),flush=True)
if '--render' in sys.argv:bpy.ops.render.render(write_still=True)
