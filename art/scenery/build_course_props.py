"""Portable, meter-scale course fixtures. Blender 4.5: --background -t 2 -P this_file -- path.glb."""
import math
import sys
import bpy
from pathlib import Path

output = Path(sys.argv[sys.argv.index("--") + 1])
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
parts=[]

def material(name,color,roughness=.65,metallic=0):
    m=bpy.data.materials.new(name)
    m.diffuse_color=(*color,1)
    m.use_nodes=True
    p=m.node_tree.nodes.get("Principled BSDF")
    p.inputs["Base Color"].default_value=(*color,1)
    p.inputs["Roughness"].default_value=roughness
    p.inputs["Metallic"].default_value=metallic
    return m

timber=material("Weathered red cedar",(.34,.194,.099))
end=material("Cedar edge and end-grain",(.22,.111,.057))
enamel=material("Field enamel",(.25,.32,.27),.37)
iron=material("Matte street iron",(.043,.058,.052),.68)
steel=material("Brushed Metal",(.45,.49,.48),.43,.57)
dark=material("Rubber and slot lining",(.021,.028,.024),.90)
cream=material("Warm signage lettering",(.91,.83,.62),.50)
concrete=material("Dry aggregate base",(.30,.28,.22),.86)

def use(o,m):
    o.data.materials.append(m)
    parts.append(o)
    return o

def box(m,p,s,b=.012):
    bpy.ops.mesh.primitive_cube_add(size=1,location=p)
    o=bpy.context.object
    o.scale=s
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    if b:
        q=o.modifiers.new("Edge radius","BEVEL")
        q.width=b
        q.segments=2
        bpy.ops.object.modifier_apply(modifier=q.name)
        q=o.modifiers.new("Face normals","WEIGHTED_NORMAL")
        bpy.ops.object.modifier_apply(modifier=q.name)
    return use(o,m)

def tube(m,p,r,d,taper=None,n=12,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cone_add(vertices=n,radius1=r,radius2=taper if taper is not None else r,depth=d,location=p,rotation=rot)
    o=use(bpy.context.object,m)
    for f in o.data.polygons:f.use_smooth=len(f.vertices)==4
    return o

def finish(name):
    bpy.ops.object.select_all(action="DESELECT")
    for p in parts:p.select_set(True)
    bpy.context.view_layer.objects.active=parts[0]
    bpy.ops.object.join()
    o=bpy.context.object
    o.name=name
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
    parts.clear()

# Permanent freestanding tee sign, with a timber frame, enamel insert and plate.
for x in [-.282,.282]:
    box(end,(x,0,.027),(.115,.121,.11))
    box(timber,(x,0,.51),(.101,.107,1.04))
    box(end,(x,0,1.027),(.111,.117,.028))
box(timber,(0,0,.846),(.58,.10,.342),.018)
box(enamel,(0,-.054,.848),(.514,.018,.272),.008)
box(end,(0,-.064,.714),(.501,.009,.017),.003)
box(cream,(0,-.065,.762),(.361,.006,.007),.002)
for x in [-.227,.227]:
    for z in [.74,.948]:tube(steel,(x,-.066,z),.009,.008,n=6,rot=(math.pi/2,0,0))
for i,n in enumerate([.102,.085,.057]):
    box(cream,(-.109,-.065,.903-i*.032),(n,.008,.009),.003)
finish("Tee_Sign")

# The numeral crosses the same board face, as a second independently reusable
# Blender prototype. The game's mirrored camera projects positive local X to
# the left, so the glyphs have their horizontal strokes baked in that convention.
numbers=["abcdef","bc","abged","abgcd","fgbc","afgcd","afgecd","abc","abcdefg","abfcgd"]
segments={"a":(0,.067,0),"b":(.039,.035,1),"c":(.039,-.035,1),
          "d":(0,-.067,0),"e":(-.039,-.035,1),"f":(-.039,.035,1),"g":(0,0,0)}
for digit,strokes in enumerate(numbers):
    for key in strokes:
        dx,z,vert=segments[key]
        box(cream,(-dx,-.069,.856+z),(.015,.006,.048) if vert else (.060,.006,.015),0)
    finish("Hole_Digit_"+str(digit))

# Rotary ball washer: round moulded chamber, slim plunger and side drain.
tube(concrete,(0,0,.030),.218,.06,.198,n=14)
tube(iron,(0,0,.347),.046,.65,n=10)
tube(enamel,(0,0,.704),.143,.238,.137,n=16)
tube(iron,(0,0,.595),.148,.044,n=16)
tube(enamel,(0,0,.829),.143,.047,.124,n=16)
tube(steel,(0,0,.921),.014,.18,n=12)
tube(dark,(0,0,1.012),.028,.116,n=12,rot=(0,math.pi/2,0))
tube(steel,(.141,0,.627),.018,.048,n=8,rot=(0,math.pi/2,0))
tube(cream,(0,-.141,.732),.027,.007,n=10,rot=(math.pi/2,0,0))
finish("Ball_Washer")

# Lidded waste station with separate wooden slats and drain/weather gaps.
box(concrete,(0,0,.027),(.50,.45,.054),.013)
box(iron,(0,0,.391),(.408,.368,.69),.019)
for x in [-.162,-.081,0,.081,.162]:
    for y in [-.191,.191]:box(timber,(x,y,.392),(.071,.024,.609),.009)
for y in [-.129,-.043,.043,.129]:
    for x in [-.211,.211]:box(end,(x,y,.392),(.025,.073,.609),.009)
box(enamel,(0,0,.745),(.478,.425,.074),.021)
box(dark,(0,-.027,.777),(.172,.084,.013),.015)
finish("Lidded_Bin")

# Low shoe brush station: a cast frame, ribbed face and bristles between bars.
for x in [-.238,.238]:
    box(iron,(x,0,.034),(.106,.39,.069))
    box(enamel,(x,0,.119),(.08,.296,.14))
for y in [-.109,-.037,.037,.109]:
    box(steel,(0,y,.126),(.476,.031,.042),.006)
    for x in [-.17,-.11,-.055,0,.055,.11,.17]:
        box(dark,(x,y,.155),(.047,.036,.043),.006)
finish("Shoe_Brush")

# Cart parking posts: squared wood, capped corners, cream reflector strip.
for x in [-.563,.563]:
    box(timber,(x,0,.333),(.106,.106,.66),.016)
    box(end,(x,0,.66),(.108,.108,.054),.012)
    box(cream,(x,-.056,.51),(.073,.008,.044),.003)
box(timber,(0,.014,.489),(1.2,.073,.114),.012)
finish("Parking_Rail")

bpy.ops.export_scene.gltf(filepath=str(output),export_format="GLB",export_yup=True,export_apply=True)
