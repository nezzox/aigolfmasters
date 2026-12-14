"""A meter-scale, edit-friendly Blender kit for the area outside a golf clubhouse."""
import math
import random
import sys
from pathlib import Path
import bpy
from mathutils import Vector

output = Path(sys.argv[sys.argv.index("--") + 1])
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
parts = []

def material(name, color, rough=.70, metallic=0):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    p=m.node_tree.nodes.get("Principled BSDF")
    p.inputs["Base Color"].default_value=(*color,1)
    p.inputs["Roughness"].default_value=rough
    p.inputs["Metallic"].default_value=metallic
    return m

ivory=material("Caddie Ivory",(.77,.74,.57),.33,.16)
graphite=material("Powder coat",(.031,.039,.037),.56,.38)
blue=material("Estate midnight blue",(.020,.087,.124),.28,.49)
glass=material("Tinted vehicle glass",(.046,.108,.133),.105,.62)
rubber=material("Rubber graphite",(.018,.021,.022),.93)
silver=material("Brushed spokes",(.45,.46,.43),.32,.66)
black=material("Seat and course grips",(.046,.049,.043),.77)
white=material("Headlamp opal",(.76,.83,.80),.20,.12)
rear=material("Tail lamp garnet",(.54,.022,.018),.28,.11)
leather=material("Waxed canvas green",(.12,.21,.097),.77)
bag=material("Midnight golf bag",(.055,.105,.17),.79)
pine=material("Oiled teak",(.37,.218,.109),.67)
pine_dark=material("Teak end grain",(.217,.109,.055))
white_steel=material("Warm anodized trim",(.76,.70,.48),.43,.25)
pot=material("Pale clay",(.51,.428,.30),.81)
soil=material("Potting earth",(.091,.059,.030),.93)
leaves=[material("Leaf "+str(i),c,.86) for i,c in enumerate([(.095,.20,.041),(.18,.30,.066),(.122,.244,.065)])]
flowers=[material("Flower "+str(i),c,.72) for i,c in enumerate([(.66,.34,.22),(.64,.54,.24),(.64,.37,.31)])]

def use(o,m):
    o.data.materials.append(m)
    parts.append(o)
    return o

def bevel(o,width,segments=2):
    if not width:return
    bpy.context.view_layer.objects.active=o
    mod=o.modifiers.new("Machined radius","BEVEL")
    mod.width=width;mod.segments=segments
    bpy.ops.object.modifier_apply(modifier=mod.name)
    n=o.modifiers.new("Weighted metal normals","WEIGHTED_NORMAL")
    bpy.ops.object.modifier_apply(modifier=n.name)

def cube(m,at,dim,r=.014):
    bpy.ops.mesh.primitive_cube_add(size=1,location=at)
    o=bpy.context.object;o.scale=dim;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    bevel(o,r);return use(o,m)

def tube(m,A,B,r1,r2=None,verts=12):
    a,b=Vector(A),Vector(B);delta=b-a
    bpy.ops.mesh.primitive_cone_add(vertices=verts,radius1=r1,radius2=r1 if r2 is None else r2,
                                    depth=delta.length,location=(a+b)*.5)
    o=bpy.context.object;o.rotation_euler=delta.to_track_quat("Z","Y").to_euler()
    for f in o.data.polygons:f.use_smooth=len(f.vertices)==4
    return use(o,m)

def panel(m,pts):
    mesh=bpy.data.meshes.new("Coachwork panel")
    mesh.from_pydata(pts,[],[tuple(range(len(pts)))])
    mesh.update()
    o=bpy.data.objects.new("Coachwork panel",mesh);bpy.context.collection.objects.link(o)
    t=o.modifiers.new("Glazed thickness","SOLIDIFY");t.thickness=.009
    bpy.context.view_layer.objects.active=o;bpy.ops.object.modifier_apply(modifier=t.name)
    return use(o,m)

def shell(m,stations,r=.050):
    verts=[]
    for y,width,low,belt,top in stations:
        for x,z in [(-width*.73,low),(width*.73,low),(width,belt),(width*.81,top),(-width*.81,top),(-width,belt)]:
            verts.append((x,y,z))
    faces=[tuple(range(6))]
    for k in range(len(stations)-1):
        for i in range(6):
            j=(i+1)%6;u=k*6
            faces.append((u+j,u+i,u+i+6,u+j+6))
    faces.append(tuple(reversed(range(len(verts)-6,len(verts)))))
    mesh=bpy.data.meshes.new("Lofted side panel")
    mesh.from_pydata(verts,[],faces);mesh.update()
    o=bpy.data.objects.new("Coachwork",mesh);bpy.context.collection.objects.link(o)
    bpy.ops.object.select_all(action="DESELECT");o.select_set(True);bevel(o,r,3)
    return use(o,m)

def wheel(x,y,r,width):
    direction=1 if x>0 else -1
    tube(rubber,(x-width*.54,y,r),(x+width*.54,y,r),r*.99,r*.99,24)
    tube(silver,(x,y,r),(x+direction*width*.58,y,r),r*.58,r*.58,16)
    tube(graphite,(x+direction*width*.57,y,r),(x+direction*width*.62,y,r),r*.25,r*.25,16)
    for k in range(5):
        a=k*math.tau/5
        a1=(x+direction*width*.64,y+math.cos(a)*r*.23,r+math.sin(a)*r*.23)
        b1=(a1[0],y+math.cos(a)*r*.52,r+math.sin(a)*r*.52)
        tube(white_steel,a1,b1,r*.042,verts=6)

def golf_bag(x,y,z,m):
    tube(m,(x,y,z),(x,y+.20,z+.66),.132,.109,16)
    tube(graphite,(x,y,z),(x,y+.026,z+.085),.132,.134,16)
    tube(black,(x,y+.17,z+.56),(x,y+.20,z+.68),.113,.113,16)
    cube(m,(x+.115,y+.05,z+.32),(.10,.19,.32),.036)
    for k in range(4):
        dx=(k%2-.5)*.09;dy=k//2*.071
        tube(silver,(x+dx,y+.16+dy,z+.49),(x+dx*.92,y+.23+dy,z+.78+k*.046),.010,verts=8)
        cube(graphite,(x+dx*.92,y+.25+dy,z+.78+k*.046),(.084,.048,.036),.014)

def complete(name):
    bpy.ops.object.select_all(action="DESELECT")
    for p in parts:p.select_set(True)
    bpy.context.view_layer.objects.active=parts[0]
    bpy.ops.object.join()
    o=bpy.context.object;o.name=name
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
    # Keep one named GLB mesh per kit object, with its visible materials.
    parts.clear()

# Two-seat electric golf buggy, open cabin and matching golf club bags.
cube(graphite,(0,0,.25),(1.15,2.38,.22),.056)
shell(ivory,[(-1.28,.39,.27,.39,.47),(-1.14,.55,.24,.53,.61),(-.74,.56,.27,.58,.67),
             (-.42,.51,.28,.50,.53),(.31,.52,.25,.44,.47),(.87,.54,.28,.52,.60),(1.18,.51,.26,.45,.53)],.047)
cube(graphite,(0,-.015,.34),(1.19,.94,.045),.024)
cube(graphite,(0,.15,.41),(1.08,.14,.12),.03)
for x in [-.28,.28]:
    cube(black,(x,.21,.56),(.52,.46,.18),.053)
    cube(black,(x,.405,.78),(.51,.13,.43),.052)
for x in [-.51,.51]:
    for y in [-.77,.69]:
        wheel(x,y,.228,.18)
for x in [-.49,.49]:
    tube(graphite,(x,-.65,.57),(x,-.54,1.66),.031)
    tube(graphite,(x,.54,.47),(x,.57,1.65),.027)
    cube(white,(x*.76,-1.202,.41),(.20,.045,.089),.024)
    cube(rear,(x*.73,1.166,.429),(.15,.021,.069),.013)
    tube(graphite,(x,-.24,.55),(x,-.24,.79),.021)
cube(ivory,(0,-.02,1.685),(1.24,1.46,.076),.038)
cube(graphite,(0,.004,1.641),(1.16,1.35,.025),.010)
cube(graphite,(0,-.61,.64),(1.04,.23,.12),.033)
tube(graphite,(-.255,-.55,.65),(-.255,-.39,.89),.028)
bpy.ops.mesh.primitive_torus_add(location=(-.255,-.39,.91),major_radius=.143,minor_radius=.017,
        major_segments=24,minor_segments=6,rotation=(.46,0,0))
use(bpy.context.object,black)
for y in [-1.22,1.145]:cube(graphite,(0,y,.27),(.96,.16,.12),.040)
for x,m in [(-.28,leather),(.25,bag)]:golf_bag(x,.81,.45,m)
complete("Golf_Cart")

# Compact unbranded estate: bevelled body shell and coachbuilt glass strips.
shell(blue,[(-2.27,.63,.24,.51,.63),(-2.11,.82,.22,.68,.77),(-1.54,.897,.23,.72,.83),
            (-.97,.91,.24,.74,.87),(.21,.91,.24,.77,.89),(1.39,.91,.24,.74,.84),
            (1.96,.86,.27,.70,.84),(2.20,.71,.29,.61,.78)],.068)
shell(blue,[(-1.02,.715,.74,.78,.85),(-.50,.761,.77,1.15,1.40),(-.26,.778,.82,1.24,1.51),
            (1.28,.77,.79,1.25,1.52),(1.56,.729,.77,1.13,1.41),(1.92,.687,.75,.93,1.14)],.060)
for s in [-1,1]:
    pane=[(-.57,.82,-.26,1.37),(-.19,.82,.51,1.37),(.566,.82,1.295,1.37),(1.35,.83,1.63,1.216)]
    for start,bottom,end,top in pane:
        panel(glass,[(s*.755,start,bottom),(s*.762,end,bottom),(s*.648,end-.037,top),(s*.637,start+.10,top)])
    for y in [-.32,.61]:
        cube(graphite,(s*.888,y,.777),(.040,.17,.041),.016)
        cube(graphite,(s*.899,y,.385),(.043,.85,.042),.012)
    cube(blue,(s*.84,-.692,1.045),(.26,.26,.123),.038)
    cube(white,(s*.58,-2.16,.639),(.31,.106,.108),.027)
    cube(rear,(s*.67,2.108,.684),(.26,.07,.155),.029)
    tube(graphite,(s*.495,-.35,1.48),(s*.488,1.42,1.493),.023)
    for y in [-1.42,1.35]:wheel(s*.82,y,.327,.20)
panel(glass,[(-.60,-.981,.849),(.60,-.981,.849),(.536,-.293,1.433),(-.536,-.293,1.433)])
panel(glass,[(-.537,1.475,1.391),(.537,1.475,1.391),(.565,1.907,1.131),(-.565,1.907,1.131)])
cube(graphite,(0,-2.178,.432),(1.34,.154,.18),.057)
cube(graphite,(0,2.154,.373),(1.29,.164,.143),.045)
cube(white_steel,(0,-2.258,.389),(.41,.026,.097),.010)
cube(white_steel,(0,2.24,.541),(.39,.020,.10),.011)
for z in [.63,.67]:cube(graphite,(0,-2.239,z),(.68,.042,.026),.008)
complete("Estate_Car")

# Slatted teak bench with iron underframe.
for y in [-.72,.72]:
    tube(graphite,(-.26,y,.012),(-.17,y,.46),.033,verts=8)
    tube(graphite,(.25,y,.013),(.17,y,.48),.035,verts=8)
    tube(graphite,(.17,y,.46),(.225,y,.92),.033,verts=8)
    tube(graphite,(-.27,y,.46),(.24,y,.46),.033,verts=8)
for i in range(6):
    cube([pine,pine_dark][int(i==3)],(-.256+i*.093,0,.5),(.081,1.88,.045),.012)
for i in range(4):
    cube(pine,(.202+i*.018,0,.59+i*.087),(.048,1.88,.069),.012)
complete("Yard_Bench")

# Stone-look planter with hand-placed low foliage and blossoms.
tube(pot,(0,0,.0),(0,0,.46),.28,.402,18)
tube(pot,(0,0,.405),(0,0,.488),.407,.424,18)
tube(soil,(0,0,.474),(0,0,.49),.388,.391,18)
rng=random.Random(631)
for i in range(67):
    a=rng.random()*math.tau;rr=.39*math.sqrt(rng.random());x=rr*math.cos(a);y=rr*math.sin(a)
    z=.58+rng.random()*.27
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=1,location=(x,y,z))
    o=bpy.context.object;o.scale=(.115,.067,.041);o.rotation_euler=(.28,.27,a)
    use(o,leaves[i%3])
    if i%7==0:
        tube(leaves[0],(x*.72,y*.72,.48),(x,y,z+.03),.008,verts=6)
        for k in range(5):
            phi=k/5*math.tau
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=1,location=(x+.031*math.cos(phi),y+.031*math.sin(phi),z+.033))
            o=bpy.context.object;o.scale=(.037,.028,.019);o.rotation_euler.z=phi;use(o,flowers[i%3])
complete("Flower_Planter")

for y in [-.55,.55]:
    tube(graphite,(-.24,y,.015),(-.24,y,.54),.025,verts=8)
    tube(graphite,(.24,y,.015),(.24,y,.54),.025,verts=8)
for x in [-.24,.24]:cube(graphite,(x,0,.54),(.047,1.2,.047),.012)
for y,m in [(-.35,bag),(.1,leather),(.43,ivory)]:golf_bag(0,y,.035,m)
complete("Bag_Stand")

tube(pine_dark,(0,0,.014),(0,0,1.06),.078,.075,8)
cube(leather,(0,0,.94),(.58,.095,.34),.018)
cube(white_steel,(0,-.054,.94),(.31,.009,.038),.003)
panel(white_steel,[(.105,-.061,.879),(.255,-.061,.94),(.105,-.061,1.001)])
complete("Wayfinding")

output.parent.mkdir(parents=True,exist_ok=True)
bpy.ops.export_scene.gltf(filepath=str(output),export_format="GLB",
                         export_draco_mesh_compression_enable=True,export_draco_mesh_compression_level=7,
                         export_draco_position_quantization=14,export_draco_normal_quantization=10)
