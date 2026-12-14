"""Pebble Beach's surveyed coast, with a render-only Blender rock shell."""
import bpy
import json
import math
import random
import sys
from pathlib import Path
from mathutils import Vector, noise

source, target = map(Path, sys.argv[sys.argv.index("--") + 1:])
data = json.loads(source.read_text())
sea = data["sea"]
rows = data["rows"]
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)

def smooth(a, b, x):
    t = min(1.0, max(0.0, (x-a)/(b-a)))
    return t*t*(3-2*t)

def blend(a, b, t):
    return tuple(x+(y-x)*t for x,y in zip(a,b))

def grain(x,y,z):
    return noise.noise_vector(Vector((x,y,z)), noise_basis="PERLIN_ORIGINAL")[0]

verts, colors, geom, active = [], [], [], []
lookup = {}

def point(p):
    x,z,y,drawn,d,grade,play,edge = p
    h = y-sea
    folds = grain(x*.23,h*.09,z*.23)
    short = grain(x*1.07,h*.62,z*1.07)
    broken = grain(x*.62,h*.44,z*.62)
    bank = smooth(.31,.82,grade)
    coast = smooth(-3.2,-.55,d)*(1-smooth(5.5+3*folds,14+4*folds,d))
    upper = 1-smooth(12.5+3.0*folds,21.5+3.0*folds,h)
    cape = max(bank,smooth(-.4,.15,h)*.40*(1-smooth(3.0,6.8,h)))
    cover = coast*upper*cape*smooth(.0,2.4,play)*smooth(0,4,edge)
    # Dipping sandstone beds. Each thin recess has a lip and an overgrown face.
    bed = h*1.75 + .034*x -.042*z + .81*folds + .28*broken + .11*short
    fracture = smooth(.77,.97,math.sin(bed*math.tau))
    broad = .5+.5*math.sin(bed*math.tau*.28+.64)
    seams = smooth(.74,.97,abs(math.sin(.85*x+.57*z+.17*h+1.6*short)))
    relief = .32 + .48*folds + .24*short + .27*broad - .27*fracture - .19*seams
    # Drawn ground is only used for blending across the coarse scenery seam.
    raised = max(y,drawn) + cover*relief - (1-smooth(.10,.59,cover))*.31
    rock = (.131,.109,.089)
    rock = blend(rock,(.235,.200,.163),broad*.67+.17)
    wet = 1-smooth(.22,2.55,h+.30*short)
    rock = blend(rock,(.044,.045,.040),wet*.76)
    dirt = blend((.085,.075,.037),(.147,.130,.062),.5+.48*folds)
    color = blend(dirt,rock,smooth(.13,.62,cover)+.10*smooth(.2,.8,fracture)*(1-smooth(.25,.5,cover)))
    light = 1 + .21*short + .13*broken - .40*fracture - .13*seams
    return (x,-z,raised),tuple(c*light for c in color)+(1,), cover

def vert(i,j):
    key=(i,j)
    if key not in lookup:
        xyz,rgb,_=active[j][i]
        lookup[key]=len(verts)
        verts.append(xyz)
        colors.append(rgb)
    return lookup[key]

for row in rows:
    active.append([point(p) if p else None for p in row])
for j in range(len(rows)-1):
    for i in range(len(rows[0])-1):
        ids=[(i,j),(i+1,j),(i,j+1),(i+1,j+1)]
        values=[active[b][a] for a,b in ids]
        if all(values) and max(p[2] for p in values)>.16:
            a,b,c,d=[vert(*v) for v in ids]
            geom.extend(((a,c,d),(a,d,b)) if (i+j)%2 else ((a,c,b),(b,c,d)))
mesh=bpy.data.meshes.new("Weathered sandstone with jointed beds")
mesh.from_pydata(verts,[],geom)
mesh.update()
obj=bpy.data.objects.new("Pebble7_Connected_Rock_Strata",mesh)
bpy.context.collection.objects.link(obj)
material=bpy.data.materials.new("Weathered_sandstone")
material.use_nodes=True
shader=material.node_tree.nodes.get("Principled BSDF")
shader.inputs["Roughness"].default_value=.84
tint=material.node_tree.nodes.new("ShaderNodeVertexColor")
tint.layer_name="CoastTint"
material.node_tree.links.new(tint.outputs["Color"],shader.inputs["Base Color"])
mesh.materials.append(material)
layer=mesh.color_attributes.new(name="CoastTint",type="FLOAT_COLOR",domain="POINT")
mesh.color_attributes.active_color=layer
layer.data.foreach_set("color",[c for color in colors for c in color])
for face in mesh.polygons:
    face.use_smooth=True
# Root small wind-bent grass clusters in the actual shoulder rather than
# billboarding a uniform green surface over the top of the measured cliff.
scrub_verts, scrub_faces, scrub_colors = [], [], []
rng = random.Random(7311)
for j,row in enumerate(rows):
    for i,p in enumerate(row):
        if p is None or i%2 or j%2:
            continue
        x,z,y,drawn,d,grade,play,edge = p
        spot = grain(x*.15,9,z*.15)
        if not (4.8<d<20 and 2.8<y-sea<20 and .17<grade<1.17 and play>=3 and edge>2):
            continue
        if rng.random()>.21+.33*max(0,spot) or (x>-29 and 80<z<137):
            continue
        y = max(y,drawn)
        radius = .14+rng.random()*.42
        clump = .18+rng.random()*.24
        pale = rng.random()
        for k in range(7):
            a = (k/7+.22*rng.random())*math.tau
            cx,cy = x+math.cos(a)*radius*.56,-z+math.sin(a)*radius*.56
            f = len(scrub_verts)
            h = clump*(.62+rng.random()*.64)
            width = .023+rng.random()*.025
            lean = .085 + radius*.17
            scrub_verts.extend(((cx-width*math.sin(a),cy+width*math.cos(a),y-.07),
                                (cx+width*math.sin(a),cy-width*math.cos(a),y-.07),
                                (cx+.17*radius*math.cos(a)-lean,cy+.21*radius*math.sin(a),y+h*.66),
                                (cx+.44*radius*math.cos(a)-1.9*lean,cy+.43*radius*math.sin(a),y+h)))
            scrub_faces.extend(((f,f+1,f+2),(f+1,f+3,f+2)))
            tip = blend((.092,.106,.037),(.337,.264,.098),pale*.84)
            scrub_colors.extend((.032,.039,.013,1) for _ in range(2))
            scrub_colors.extend((tip+(1,),tuple(c*1.14 for c in tip)+(1,)))
plants = bpy.data.meshes.new("Wind-bent feathered coastal grass")
plants.from_pydata(scrub_verts,[],scrub_faces)
plants.update()
scrub = bpy.data.objects.new("Pebble7_Clifftop_Fescue",plants)
bpy.context.collection.objects.link(scrub)
grass_material = material.copy()
grass_material.name = "Coastal_dune_fescue"
grass_material.use_backface_culling = False
plants.materials.append(grass_material)
grass_tint = plants.color_attributes.new(name="CoastTint",type="FLOAT_COLOR",domain="POINT")
plants.color_attributes.active_color=grass_tint
grass_tint.data.foreach_set("color",[c for color in scrub_colors for c in color])

target.parent.mkdir(parents=True,exist_ok=True)
bpy.ops.export_scene.gltf(filepath=str(target),export_format="GLB",
                         export_draco_mesh_compression_enable=True,export_draco_mesh_compression_level=7,
                         export_draco_position_quantization=16,export_draco_normal_quantization=9,
                         export_draco_color_quantization=8)
print(len(verts), "vertices,", len(geom), "triangles")
