"""Original, Blender-authored street kit for the AI Golf Masters city course.

Run: blender -b --python city-street.py -- /tmp/agm-city-props
Export coordinates: +X right, +Y up, +Z back; mm, indexed material groups.
The saved editable scene lays individually centered asset collections out on a sheet.
"""
import bpy
import json
import math
import sys
from pathlib import Path
from mathutils import Vector

OUT = Path(sys.argv[sys.argv.index('--')+1]) if '--' in sys.argv else Path.cwd()
OUT.mkdir(parents=True,exist_ok=True)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
PALETTE=[
 # Name, sRGB chosen for the golf renderer, PBR slot
 ('Graphite iron',(.14,.20,.25),23), ('Forged brass',(.59,.43,.23),23),
 ('Warm amber mantle',(1,.66,.28),45), ('Vanilla glass core',(1,.87,.59),45),
 ('Ivory limestone',(.61,.55,.44),21), ('Dark concrete',(.23,.25,.28),21),
 ('Oiled mahogany',(.43,.25,.14),21), ('Warm slat edge',(.54,.34,.19),21),
 ('Brick red burgundy',(.46,.20,.17),21), ('Cypress foliage',(.17,.37,.31),8),
 ('Young foliage',(.26,.46,.36),8), ('Copper leaf',(.52,.38,.20),8),
 ('Tire and seals',(.10,.12,.15),22), ('Stonewall silver',(.65,.69,.70),23),
 ('Deep laminated glass',(.22,.37,.47),20), ('Window inner blue',(.28,.44,.55),20),
 ('Merlot lacquer',(.43,.14,.19),20), ('Merlot pearl',(.57,.21,.23),20),
 ('Taxi ochre',(.87,.60,.21),20), ('Taxi gold crest',(.99,.74,.29),20),
 ('Parcel cream',(.68,.66,.57),20), ('Parcel white trim',(.81,.80,.69),21),
 ('Red diffuser',(.91,.18,.12),45), ('Front pearl bulb',(.92,.85,.66),45),
 ('Reflective plate',(.83,.82,.71),21), ('Asphalt dusk',(.22,.255,.29),21),
 ('Asphalt aggregate',(.24,.27,.30),21), ('Paving limestone',(.43,.44,.42),21),
 ('Paving darker',(.39,.40,.39),21), ('Road paint',(.70,.68,.55),21),
 ('Amber lane paint',(.83,.63,.30),21), ('Bottle green vitreous finish',(.19,.32,.28),20),
 ('Cream lettering',(.77,.74,.60),21), ('Copper patina',(.28,.43,.40),23),
 ('Blue-green signal',(.26,.73,.60),45), ('Soil',(.20,.17,.13),21),
]
MATS=[]
for n,c,k in PALETTE:
 m=bpy.data.materials.new(n);m.diffuse_color=(*c,1);m.use_nodes=True;m['golf_material_id']=k
 bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=(*c,1)
 bs.inputs['Metallic'].default_value=.60 if k==23 else .38 if k==20 else 0
 bs.inputs['Roughness'].default_value=.29 if k in (20,23,45) else .62
 if k==45:
  bs.inputs['Emission Color'].default_value=(*c,1);bs.inputs['Emission Strength'].default_value=2.1
 MATS.append(m)

# All coordinates passed to primitives are game meters (x, height, depth).
def bvec(p):return Vector((p[0],-p[2],p[1]))
objects={}
COL=None
def start(name):
 global COL
 COL=bpy.data.collections.new(name);bpy.context.scene.collection.children.link(COL)
 objects[name]=[]
def register(o,name,mat):
 o.name=name
 o.data.materials.append(MATS[mat])
 for c in list(o.users_collection):c.objects.unlink(o)
 COL.objects.link(o);objects[COL.name].append(o)
 return o
def mesh(name,verts,faces,mat):
 m=bpy.data.meshes.new(name);m.from_pydata([bvec(v) for v in verts],[],faces);m.update()
 return register(bpy.data.objects.new(name,m),name,mat)
def box(name,p,d,mat,bevel=0, yaw=0):
 bpy.ops.mesh.primitive_cube_add(size=1,location=bvec(p));o=bpy.context.object
 o.dimensions=(d[0],d[2],d[1]);o.rotation_euler[2]=-yaw
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 if bevel:
  mod=o.modifiers.new('Rounded fabricated edge','BEVEL');mod.width=bevel;mod.segments=2
 return register(o,name,mat)
def cyl(name,a,b,r1,r2,mat,sides=12):
 u,v=bvec(a),bvec(b);delta=v-u
 bpy.ops.mesh.primitive_cone_add(vertices=sides,radius1=r1,radius2=r2,depth=delta.length,location=(u+v)*.5)
 o=bpy.context.object;o.rotation_euler=delta.to_track_quat('Z','Y').to_euler()
 for f in o.data.polygons:f.use_smooth=len(f.vertices)==4
 return register(o,name,mat)
def lathe(name,cent,rings,mat,n=12):
 x,z=cent
 verts=[(x+r*math.cos(j*math.tau/n),h,z+r*math.sin(j*math.tau/n)) for h,r in rings for j in range(n)]
 faces=[]
 for i in range(len(rings)-1):
  for j in range(n):
   jj=(j+1)%n;faces.append((i*n+j,(i+1)*n+j,(i+1)*n+jj,i*n+jj))
 faces.extend([tuple(range(n)),tuple(range((len(rings)-1)*n,len(rings)*n))[::-1]])
 return mesh(name,verts,faces,mat)
def sphere(name,p,d,mat):
 bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=1,location=bvec(p));o=bpy.context.object
 o.scale=(d[0],d[2],d[1]);return register(o,name,mat)
def run(name,pts,r,col,n=10):
 for i,(a,b) in enumerate(zip(pts,pts[1:])):
  cyl(name+' '+str(i+1),a,b,r,r,col,n)
def face(name,vertices,mat):
 return mesh(name,vertices,[tuple(range(len(vertices)))],mat)

start('streetlamp')
lathe('Cast fluted plinth',(0,0),[(0,.27),(.06,.27),(.09,.23),(.22,.23),(.30,.155),(.54,.145),(.59,.123)],0,16)
for i in range(10):
 phi=i*math.tau/10;x=.142*math.cos(phi);z=.142*math.sin(phi)
 cyl('Plinth reeding',(x,.23,z),(x,.53,z),.014,.011,1,6)
lathe('Tapered standard',(0,0),[(.58,.116),(.70,.113),(2.24,.094),(4.65,.072),(5.70,.066)],0)
for y,r in [(.75,.127),(1.24,.118),(2.29,.110),(4.64,.088),(5.55,.085)]:
 lathe('Brass moulding',(0,0),[(y-.034,r*.85),(y-.018,r),(y+.018,r),(y+.02,r*.83)],1)
run('Swan-neck arm',[(0,5.47,0),(0,5.72,-.06),(0,6.03,-.21),(0,6.26,-.49),(0,6.36,-.84),(0,6.32,-1.16),(0,6.13,-1.42)],.056,0)
run('Forged scroll brace',[(0,5.12,0),(0,5.27,-.28),(0,5.50,-.59),(0,5.79,-.56),(0,5.87,-.33),(0,5.74,-.23)],.029,1,8)
cyl('Threaded lantern stem',(0,6.15,-1.42),(0,5.96,-1.42),.051,.065,1)
lathe('Copper lantern roof',(0,-1.42),[(5.90,.255),(5.93,.285),(5.97,.24),(6.035,.10),(6.055,.052)],0,12)
lathe('Amber tapered panes',(0,-1.42),[(5.55,.144),(5.59,.160),(5.90,.242)],2,6)
lathe('Frosted burner',(0,-1.42),[(5.60,.073),(5.70,.096),(5.87,.076)],3,8)
lathe('Lantern lower finial',(0,-1.42),[(5.48,.022),(5.54,.07),(5.57,.164),(5.60,.16)],1,12)
for i in range(6):
 phi=i*math.tau/6;u,w=math.cos(phi),math.sin(phi)
 run('Octagonal lantern rib',[(.152*u,5.58,-1.42+.152*w),(.249*u,5.92,-1.42+.249*w)],.014,1,6)
LIGHTS={'streetlamp':[[0,5.73,-1.42]]}

# Body profiles are ringed sections, not a few stacked boxes. All cars point
# towards -Z. Wheel treads, glass, moldings and steelwork are separate shapes.
def car(body,accent,taxi=False):
 sections=[
  (-2.32,.68,.35,.62),(-2.20,.85,.30,.71),(-1.88,.96,.29,.80),(-1.06,.975,.28,.84),
  (-.45,.965,.29,.86),(.76,.958,.30,.85),(1.38,.959,.32,.82),(1.94,.905,.32,.79),
  (2.24,.78,.34,.72),(2.32,.67,.40,.64)]
 v=[]
 for z,w,b,t in sections:
  v.extend([(-w*.86,b,z),(w*.86,b,z),(w,b+.12,z),(w*.98,t-.13,z),(w*.86,t,z),(-w*.86,t,z),(-w*.98,t-.13,z),(-w,b+.12,z)])
 f=[]
 for i in range(len(sections)-1):
  for j in range(8):
   k=(j+1)%8;f.append((i*8+j,i*8+k,(i+1)*8+k,(i+1)*8+j))
 f += [tuple(range(8))[::-1],tuple(range((len(sections)-1)*8,len(sections)*8))]
 shell=mesh('Pressed and folded body shell',v,f,body)
 mod=shell.modifiers.new('Stamped panel radii','BEVEL');mod.width=.027;mod.segments=2
 box('Distinct sculpted hood',(0,.813,-1.57),(1.59,.105,1.02),accent,.055)
 box('Trunk deck and shutline',(0,.819,1.79),(1.59,.085,.65),accent,.04)
 base=[(-.83,.797,-1.10),(.83,.797,-1.10),(.83,.797,1.40),(-.83,.797,1.40)]
 top=[(-.695,1.40,-.45),(.695,1.40,-.45),(.695,1.40,.87),(-.695,1.40,.87)]
 face('Wide laminated windscreen',[base[1],base[0],top[0],top[1]],15)
 face('Curved darker rear windscreen',[base[3],base[2],top[2],top[3]],14)
 for side in (-1,1):
  x=side*.835;xx=side*.699
  face('Frameless side glass',[(x,.811,-1.096),(x,.811,1.394),(xx,1.395,.865),(xx,1.395,-.447)],14)
  for t in (0,.48,1):
   b=-1.10+2.5*t;h=-.45+1.32*t
   run('Steel pillar',[(x,.80,b),(xx,1.40,h)],.039 if t==.48 else .027,body,8)
  run('Bright window lower trim',[(x,.81,-1.08),(x,.81,1.36)],.021,13,8)
  box('Sill brightwork',(side*.951,.411,.08),(.043,.061,2.50),13,.012)
  for z in (-.43,.78):
   box('Recessed chrome door handle',(side*.982,.735,z),(.057,.053,.22),13,.012)
  box('Door shutline',(side*.963,.60,.22),(.021,.34,.022),12,.005)
  run('Wing mirror stalk',[(side*.793,.985,-.84),(side*1.029,1.022,-.84)],.031,12,8)
  box('Wing mirror cap',(side*1.04,1.04,-.83),(.25,.135,.26),body,.045)
  box('Mirror glass',(side*1.055,1.041,-.696),(.197,.075,.016),15,.02)
  for z in (-1.43,1.41):
   sign=side
   cyl('Touring tire',(.817*sign,.338,z),(1.006*sign,.338,z),.338,.338,12,24)
   cyl('Sidewall raised rib',(1.008*sign,.338,z),(1.014*sign,.338,z),.307,.307,0,24)
   cyl('Alloy rim face',(1.015*sign,.338,z),(1.035*sign,.338,z),.226,.226,13,20)
   cyl('Brake drum',(1.036*sign,.338,z),(1.039*sign,.338,z),.172,.172,0,16)
   for i in range(6):
    th=i*math.tau/6
    run('Machined wheel spoke',[(1.045*sign,.338+.057*math.cos(th),z+.057*math.sin(th)),(1.045*sign,.338+.207*math.cos(th),z+.207*math.sin(th))],.027,13,7)
   cyl('Central hub nut',(1.04*sign,.338,z),(1.063*sign,.338,z),.067,.067,13,12)
 box('Radiused formed roof',(0,1.415,.205),(1.431,.115,1.51),accent,.074)
 # Front and rear bumper rails and lamps are recessed into sculpted housings.
 for sign in (-1,1):
  for side in (-1,1):
   box('Lamp surround',(.68*side,.628,2.277*sign),(.46,.232,.113),12,.034)
   box('Lamp outer lens',(.68*side,.642,2.338*sign),(.387,.133,.029),22 if sign>0 else 23,.024)
   box('Lamp inner glint',(.65*side,.668,2.356*sign),(.233,.023,.017),3 if sign<0 else 22,.007)
  box('Brushed bumper',(0,.399,2.279*sign),(1.58,.145,.143),13,.032)
  box('Number plate',(0,.493,2.37*sign),(.364,.116,.025),24,.008)
  for x in (-.115,-.069,-.021,.025,.085,.126):
   box('Plate type',(x,.50,2.385*sign),(.019,.046,.006),12,.002)
 box('Recessed radiator',(0,.633,-2.323),(.80,.25,.05),12,.027)
 for y in (.553,.594,.635,.675,.715):box('Horizontal grille vein',(0,y,-2.354),(.74,.018,.02),13,.004)
 box('Radiator medallion',(0,.683,-2.373),(.108,.113,.020),1,.018)
 cyl('Tail pipe',(-.54,.29,2.20),(-.54,.29,2.37),.05,.05,13,10)
 for x in (-.39,.38):
  run('Parked wiper',[(x,.86,-1.03),(x+.19,.96,-.95)],.017,12,6)
 if taxi:
  box('Taxi roof sign housing',(0,1.506,.20),(.64,.112,.29),12,.04)
  box('Taxi illuminated honey glass',(0,1.564,.20),(.58,.095,.246),2,.024)
  for side in (-1,1):
   for j in range(8):
    for i in range(2):
     if (j+i)%2==0:box('Checkered break line',(side*.976,.60+i*.088,-.406+j*.137),(.022,.082,.130),12,.005)

start('sedan');car(16,17)
start('taxi');car(18,19,True)
start('delivery')
# Short urban delivery lorry, separate double skin cargo body and cab.
box('Truck frame',(0,.52,0),(1.9,.26,5.66),0,.09)
box('Cab shoulder',(0,.97,-1.68),(2.27,1.00,2.76),20,.17)
box('Bonnet lower crease',(0,.91,-2.52),(2.27,.45,.95),21,.10)
box('Glazed crew cabin',(0,1.72,-1.72),(2.17,1.02,1.45),14,.15)
box('White cab roof',(0,2.244,-1.70),(2.29,.20,1.58),21,.073)
for side in (-1,1):
 box('Cab window pillar',(.99*side,1.75,-1.97),(.14,.96,.13),20,.02)
 box('Mirror bracket',(1.11*side,1.729,-2.01),(.27,.073,.078),0,.015)
 box('Wide-angle side mirror',(1.24*side,1.70,-2.02),(.12,.29,.20),12,.037)
 box('Service step',(1.11*side,.607,-1.74),(.28,.072,.69),13,.016)
 box('Cab recessed pull',(1.16*side,1.182,-1.34),(.027,.075,.19),13,.012)
box('Parcel cargo rear box',(0,1.67,.85),(2.28,2.25,4.27),20,.104)
box('Parcel upper clerestory seam',(0,2.762,.86),(2.27,.05,4.23),21,.017)
for side in (-1,1):
 for y in (.73,1.03,1.27,2.35,2.64):
  box('Pressed horizontal cargo rib',(side*1.145,y,.90),(.030,.068,3.98),21,.01)
 box('Forest green delivery identity',(1.155*side,1.81,.61),(.038,.72,2.66),31,.019)
 for j in range(7):
  box('Parcel stripe emboss',(side*1.177,1.93+(j%2)*.08,-.28+j*.175),(.008,.20+(j%2)*.03,.122),32,.006)
 box('Parcel label underline',(side*1.178,1.63,.65),(.010,.036,1.89),32,.006)
 for z in (-1.85,1.91):
  cyl('Commercial tire',(.99*side,.427,z),(1.192*side,.427,z),.427,.427,12,20)
  cyl('Inset steel lorry rim',(1.195*side,.427,z),(1.215*side,.427,z),.278,.278,13,16)
  cyl('Brake boss',(1.216*side,.427,z),(1.235*side,.427,z),.111,.111,0,12)
  for i in range(6):
   t=math.tau*i/6
   cyl('Steel lug',(1.235*side,.427+.19*math.cos(t),z+.19*math.sin(t)),(1.249*side,.427+.19*math.cos(t),z+.19*math.sin(t)),.026,.026,0,6)
 for z in (-2.99,2.98):
  box('Marker housing',(side*.86,.74,z),(.29,.206,.109),0,.029)
  box('Illuminated diffuser',(side*.86,.74,z+math.copysign(.064,z)),(.224,.106,.019),22 if z>0 else 23,.015)
 box('Mixed metal hinge upright',(.47*side,1.62,2.997),(.044,1.85,.049),13,.009)
 for y in (.89,2.37):box('Barn door hinge',(.74*side,y,2.996),(.31,.065,.10),13,.023)
 for y in (1.38,1.51):box('Barn door grab bar',(.13*side,y,3.029),(.19,.039,.037),0,.008)
box('Truck front grille',(0,.998,-3.01),(1.18,.37,.058),12,.037)
for j in range(6):box('Three-cylinder grille slat',(0,.855+j*.050,-3.051),(1.08,.021,.022),13,.004)
box('Rear hopper bumper',(0,.478,3.035),(1.96,.14,.12),13,.03)
box('Front safety bumper',(0,.475,-3.021),(1.96,.14,.14),13,.029)

start('bench')
for x in (-.79,.79):
 for z in (-.244,.253):
  box('Cast bench mounting pad',(x,.035,z),(.32,.07,.29),0,.025)
  run('Cast iron leg',[(x,.08,z),(x,.27,z*.92),(x,.45,z*.72)],.066,0,10)
 for i in (0,1):
  run('Swept armrest',[(x,.445,.07),(x,.675,.18),(x,.70,-.012),(x,.69,-.251)],.038,1,8)
  run('Rear iron brace',[(x,.43,.275),(x,.70,.387),(x,.927,.417)],.040,0,10)
for j in range(5):box('Oiled timber seat slat',(0,.467,-.235+j*.122),(1.90,.069,.113),6 if j%2 else 7,.024)
for j in range(4):box('Reclined timber back slat',(0,.607+j*.100,.307+j*.043),(1.90,.078,.073),7 if j%2 else 6,.022)
for x in (-.79,.79):
 for j in range(5):cyl('Recessed bench grommet',(x,.495,-.235+j*.122),(x,.509,-.235+j*.122),.018,.018,1,8)

start('planter')
lathe('Eight-sided terrazzo planter',(0,0),[(0,.39),(.035,.48),(.18,.51),(.61,.64),(.66,.673),(.76,.672),(.79,.613)],4,8)
lathe('Pot bronze band',(0,0),[(.696,.678),(.719,.678)],1,8)
lathe('Pottery inset dark compost',(0,0),[(.76,.602),(.775,.602)],35,8)
cyl('Juniper short trunk',(0,.762,0),(.032,1.34,.04),.073,.028,6)
for i in range(15):
 phi=i*2.399963;h=1.02+(i%6)*.093;r=.12+.21*(1-(i%6)/6)
 q=(math.cos(phi)*r,h,math.sin(phi)*r)
 cyl('Local shrub branch',(0,.89,0),q,.025,.010,6,6)
 sphere('Layered trimmed juniper foliage',q,(.225,.175,.195),9+(i%5==1)+(i%8==4))
sphere('Lush irregular juniper apex',(.025,1.615,-.052),(.208,.223,.201),10)

start('bollard')
lathe('Weighted brass bollard',(0,0),[(0,.155),(.044,.155),(.065,.112),(.80,.104),(.88,.16),(.98,.143),(1.03,.057),(1.051,.012)],0,12)
lathe('Amber reflective ring',(0,0),[(.76,.106),(.795,.106)],2,12)
lathe('Satin cap',(0,0),[(.83,.135),(.87,.162),(.90,.155)],1,12)

start('signal')
lathe('Signal post cast shoe',(0,0),[(0,.19),(.12,.19),(.14,.125),(.24,.125),(.25,.072),(3.8,.072)],0)
box('Lantern body',(0,3.70,-.14),(.361,.97,.35),0,.045)
for j,(h,m) in enumerate([(3.99,22),(3.71,2),(3.43,34)]):
 cyl('Signal lamp barrel',(0,h,-.314),(0,h,-.388),.129,.129,12)
 cyl('Long life signal optic',(0,h,-.388),(0,h,-.405),.096,.096,m)
 box('Lamp visor shade',(0,h+.075,-.444),(.245,.085,.256),0,.021)
box('Pedestrian call button',(0,1.23,-.12),(.231,.29,.182),1,.03)
cyl('Backlit call button',(0,1.253,-.21),(0,1.253,-.236),.048,.048,2,12)
LIGHTS['signal']=[[0,3.99,-.405],[0,3.71,-.405],[0,3.43,-.405]]

start('kiosk')
box('Newsstand pedestal',(0,.12,0),(1.69,.24,1.43),5,.05)
box('Bottle green newsstand',(0,1.25,0),(1.58,2.03,1.27),31,.045)
box('Glazed display aperture',(0,1.455,-.644),(1.34,1.141,.07),14,.019)
box('Moulded counter ledge',(0,1.036,-.748),(1.634,.12,.31),6,.025)
for x in (-.53,-.147,.237,.57):
 box('Vertical bronze sash',(x,1.487,-.696),(.049,1.233,.055),1,.015)
for j in range(2):
 box('Magazine rail',(0,1.216+j*.36,-.698),(1.39,.035,.075),1,.009)
 for i in range(7):
  mat=[32,8,2,34,4,22,10][(i+j*3)%7]
  box('Poster and newspaper colour block',(-.586+i*.19,1.278+j*.36,-.687),(.132,.126,.024),mat,.008)
for x in (-.766,.766):
 for y in (.297,.95,1.64,2.23):box('Iron side beading',(x,y,.007),(.094,.049,1.42),1,.015)
box('Lantern sign mount',(0,2.065,-.699),(1.46,.309,.115),0,.039)
box('Illuminated newsstand fascia',(0,2.065,-.767),(1.27,.189,.026),2,.024)
for i in range(8):box('Fascia raised lettering',(-.47+i*.133,2.054+(i%2)*.022,-.79),(.067,.098,.021),0,.005)
box('Seam roof eaves',(0,2.38,0),(2.021,.16,1.72),0,.076)
for x in (-.74,-.40,0,.40,.74):box('Standing seam',(x,2.467,0),(.044,.069,1.58),33,.013)
box('Coin-return side panel',(.797,.87,-.079),(.099,.202,.24),1,.014)

# City ground planes. They stay planar for the game to sample true terrain.
def tile(name,xyz,col):
 x0,x1,z0,z1,h=xyz
 face(name,[(x0,h,z0),(x0,h,z1),(x1,h,z1),(x1,h,z0)],col)
start('road')
for i in range(3):
 for j in range(5):
  tile('Asphalt cut panel',(-.5+i/3,-.5+(i+1)/3,-.5+j/5,-.5+(j+1)/5,0),25+int(i==1 and j==2))
start('plaza')
tile('Baseline mortar',(-.5,.5,-.5,.5,0),28)
for i in range(4):
 for j in range(5):
  tile('Coursed sidewalk flagstone',(-.5+i/4+.004,-.5+(i+1)/4-.004,-.5+j/5+.004,-.5+(j+1)/5-.004,.003),27+(i+j*3)%7//6)
start('roadline');tile('Ivory thermoplastic road paint',(-.5,.5,-.5,.5,0),29)
start('amberline');tile('Reflective amber lane paint',(-.5,.5,-.5,.5,0),30)
start('crosswalk')
for i in range(6):
 a=-.5+i/6
 tile('Zebra crossing stripe',(a+.031,a+.135,-.5,.5,0),29)
start('curb')
box('Chamfered limestone kerb as unit block',(0,.065,0),(1,.13,1),4,.025)

scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene.unit_settings.length_unit='METERS'
scene['About']='Original urban golf scenery; warm amber lights against an indigo dusk. All prefabs before exhibit translation have feet at y=0.'
scene['Game export convention']='X east, Y elevation, Z depth; own centers. Millimetre indexed triangle arrays. Material 45 is lamp emission.'
PAINT_INDEX={m.name:i for i,m in enumerate(MATS)}
def export_obj(o,verts,meshgroups):
 dg=bpy.context.evaluated_depsgraph_get();ev=o.evaluated_get(dg);m=ev.to_mesh();m.calc_loop_triangles()
 offset=len(verts)//3
 for v in m.vertices:
  q=ev.matrix_world@v.co;verts.extend([round(q.x*1000),round(q.z*1000),round(-q.y*1000)])
 for t in m.loop_triangles:
  idx=PAINT_INDEX[m.materials[t.material_index].name]
  meshgroups.setdefault(idx,[]).extend(offset+i for i in t.vertices)
 ev.to_mesh_clear()

output={};bounds={};stats={}
for name,items in objects.items():
 verts=[];groups={}
 for o in items:export_obj(o,verts,groups)
 axes=[verts[i::3] for i in range(3)]
 bounds[name]=[round(f(a)*.001,4) for f in (min,max) for a in axes]
 output[name]=[verts,list(groups.items())]
 stats[name]={'vertices':len(verts)//3,'triangles':sum(len(v)//3 for v in groups.values()),'groups':len(groups),'bounds':bounds[name]}
 assert bounds[name][1]>=-.001, f'{name} extends below grade: {bounds[name]}'
 for vs in groups.values():assert min(vs)>=0 and max(vs)<len(verts)//3
 (objects[name][0])['play_area_check']='Place all rotated footprint corners on street/plaza or an intended scenery pad; never on golf turf.'
 (objects[name][0])['export_bounds_m']=bounds[name]
 if name in LIGHTS:objects[name][0]['lamp_emitter_m_flat']=[j for p in LIGHTS[name] for j in p]
# Silhouette-first mobile/far-view meshes. Retain the recognizable lamps,
# glass, tires, alloy hubs and bench slats; drop bevel tessellation and
# micro-detail that cannot be read from across the street.
low_car=('Pressed and folded body shell','Distinct sculpted hood','Trunk deck and shutline','Wide laminated windscreen','Curved darker rear windscreen','Frameless side glass','Wing mirror cap','Touring tire','Alloy rim face','Radiused formed roof','Lamp outer lens','Brushed bumper','Taxi illuminated honey glass')
lod_roles={
 'sedan':low_car,
 'taxi':low_car,
 'delivery':('Truck frame','Cab shoulder','Bonnet lower crease','Glazed crew cabin','White cab roof','Wide-angle side mirror','Parcel cargo rear box','Forest green delivery identity','Parcel stripe emboss','Commercial tire','Inset steel lorry rim','Illuminated diffuser','Truck front grille','Front safety bumper','Rear hopper bumper'),
 'streetlamp':('Cast fluted plinth','Tapered standard','Swan-neck arm','Copper lantern roof','Amber tapered panes','Lantern lower finial','Octagonal lantern rib'),
 'bench':('Cast bench mounting pad','Cast iron leg','Swept armrest','Rear iron brace','Oiled timber seat slat','Reclined timber back slat'),
}
lods={}
for name,roles in lod_roles.items():
 items=[o for o in objects[name] if o.name.startswith(roles) and not (name=='bench' and o.name.startswith('Rear iron brace 1'))]
 mods=[m for o in items for m in o.modifiers if m.type=='BEVEL' and m.show_viewport]
 for m in mods:m.show_viewport=False
 bpy.context.view_layer.update()
 verts=[];groups={}
 for o in items:export_obj(o,verts,groups)
 lods[name]=[verts,list(groups.items())]
 stats[name]['lod_triangles']=sum(len(v)//3 for v in groups.values())
 stats[name]['lod_bounds']=[round(f(verts[i::3])*.001,4) for f in (min,max) for i in range(3)]
 assert stats[name]['lod_bounds'][1]==0
 for m in mods:m.show_viewport=True
values={'cityStreetPalette':[[*c,k] for _,c,k in PALETTE],'cityStreetMeshes':output,'cityStreetLods':lods,'cityStreetBounds':bounds,'cityStreetLights':LIGHTS}
(OUT/'city-street-meshes.mjs').write_text('// Original Blender city props. Native indexed positions in millimetres. Materials 45 emit warm light.\n'+''.join('export const '+k+'='+json.dumps(v,ensure_ascii=True,separators=(',',':'))+';\n' for k,v in values.items()))
(OUT/'city-street-manifest.json').write_text(json.dumps({'dimensions':'X, Y-up, Z in meters, object-local bounds','assets':stats,'emitters':LIGHTS},indent=2))
# Lay out an editable kit sheet only after the local-origin game export.
sheet=[(-8,0,-1),(-5.4,0,3.8),(.2,0,3.4),(5.5,0,3.3),(-7,0,-4),(-4.3,0,-4.5),(-1.6,0,-3.6),(.6,0,-5),(3,0,-4.6)]
for i,(name,items) in enumerate(objects.items()):
 loc=bvec(sheet[i] if i<len(sheet) else (-8+(i-len(sheet))*2.35,0,-7.3))
 for o in items:o.location+=loc
for name,pts in LIGHTS.items():
 loc=sheet[list(objects).index(name)]
 for j,pt in enumerate(pts):
  if name!='streetlamp':continue
  l=bpy.data.lights.new('Dusk practical amber pool','POINT');l.energy=380;l.color=(1,.55,.18);l.shadow_soft_size=.30
  o=bpy.data.objects.new(l.name,l);scene.collection.objects.link(o);o.location=bvec(tuple(a+b for a,b in zip(pt,loc)))
scene.world.color=(.18,.21,.33)
for name,type_,color,energy,pos in [('Blue hour sky bounce','AREA',(.35,.50,1),2500,(2,11,7)),('Warm street wash','AREA',(1,.61,.32),1800,(-6,9,-4))]:
 l=bpy.data.lights.new(name,type_);l.energy=energy;l.color=color;l.shape='DISK';l.size=9
 o=bpy.data.objects.new(name,l);scene.collection.objects.link(o);o.location=bvec(pos)
 o.rotation_euler=(bvec((0,0,0))-o.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.013));floor=bpy.context.object;floor.name='Exhibit surface (not exported)';floor.data.materials.append(MATS[25])
cam=bpy.data.cameras.new('Street kit overview');cam.lens=48
o=bpy.data.objects.new(cam.name,cam);scene.collection.objects.link(o);o.location=bvec((10,11,-22))
o.rotation_euler=(bvec((-1,1,0))-o.location).to_track_quat('-Z','Y').to_euler();scene.camera=o
scene.render.engine='BLENDER_EEVEE_NEXT';scene.render.resolution_x=1400;scene.render.resolution_y=850;scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG';scene.render.filepath=str(OUT/'City-Street-Kit.png')
scene.view_settings.view_transform='AgX'
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'City-Street-Kit.blend'))
if '--render' in sys.argv:bpy.ops.render.render(write_still=True)
print(json.dumps({'exported':stats,'lighting':LIGHTS},separators=(',',':')),flush=True)
