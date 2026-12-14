"""Build the render-only coastal shelf, Blender ocean spectrum and golf ball."""
import math
import random
import sys
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector
from mathutils.kdtree import KDTree

OUT = Path(sys.argv[sys.argv.index("--") + 1])
OUT.mkdir(parents=True, exist_ok=True)
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)

# One periodic tile from Blender's Phillips-spectrum Ocean modifier. Pack the
# evaluated height and two slopes, not a rendered sky baked into the water.
bpy.ops.mesh.primitive_plane_add()
ocean = bpy.context.object
mod = ocean.modifiers.new("Pacific open-water swell", "OCEAN")
N, SIZE = 64, 95
mod.resolution = mod.viewport_resolution = 8
mod.spatial_size, mod.wind_velocity, mod.wave_scale = SIZE, 13, .80
mod.choppiness, mod.time = 0, 8
eval_obj = ocean.evaluated_get(bpy.context.evaluated_depsgraph_get())
tile = [[0.0] * N for _ in range(N)]
for v in eval_obj.data.vertices:
    x, y, z = v.co
    i, j = round((x / SIZE + .5) * N), round((y / SIZE + .5) * N)
    if i < N and j < N:
        tile[j][i] = z
def byte(v):
    return round(min(1, max(0, v)) * 255)
pixels = bytearray()
for j, row in enumerate(tile):
    for i, h in enumerate(row):
        dx = (row[(i + 1) % N] - row[(i - 1) % N]) * N / (2 * SIZE)
        dy = (tile[(j + 1) % N][i] - tile[(j - 1) % N][i]) * N / (2 * SIZE)
        pixels.extend((byte(h * .55 + .5), byte(dx * 2.8 + .5), byte(dy * 2.8 + .5), 255))
(OUT / "blender-ocean-spectrum.rgba").write_bytes(pixels)
bpy.data.objects.remove(ocean, do_unlink=True)

def shelf(name, xmin, xmax, zmin, zmax, nx, nz):
    verts = [(xmin + (xmax - xmin) * i / nx, -(zmin + (zmax-zmin) * j / nz), 0)
             for j in range(nz + 1) for i in range(nx + 1)]
    faces = []
    for j in range(nz):
        for i in range(nx):
            k = j * (nx + 1) + i
            faces.append((k, k+nx+1, k+nx+2, k+1))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    for poly in mesh.polygons:
        poly.use_smooth = True
    return obj

# Dense water near the true coast and four adjoining low-poly horizon panels.
shelf("Coastal_Shelf", -250, 150, 0, 240, 136, 84)
shelf("Outer_Water_W", -1650, -250, -1500, 1650, 14, 21)
shelf("Outer_Water_E", 150, 1650, -1500, 1650, 15, 21)
shelf("Outer_Water_N", -250, 150, -1500, 0, 12, 14)
shelf("Outer_Water_S", -250, 150, 240, 1650, 12, 14)

# Real dimples cut into the render shell. Its supporting outer sphere is
# exactly Ø42.70 mm, matching the game's unchanged physical display radius.
bm = bmesh.new()
bmesh.ops.create_icosphere(bm, subdivisions=6, radius=1)
KD = KDTree(336)
golden = math.pi * (3 - math.sqrt(5))
for k in range(336):
    z = 1 - 2 * (k + .5) / 336
    r = math.sqrt(1 - z * z)
    KD.insert((r * math.cos(k * golden), r * math.sin(k * golden), z), k)
KD.balance()
for v in bm.verts:
    _, _, distance = KD.find(v.co)
    inside = max(0, 1 - (distance / .068) ** 2)
    v.co *= .02135 * (1 - .020 * inside ** 1.5)
mesh = bpy.data.meshes.new("Dimpled_ball_shell")
bm.to_mesh(mesh)
bm.free()
ball = bpy.data.objects.new("Golf_Ball", mesh)
bpy.context.collection.objects.link(ball)
for p in mesh.polygons:
    p.use_smooth = True
paint = bpy.data.materials.new("Warm urethane shell")
paint.use_nodes = True
bsdf = paint.node_tree.nodes.get("Principled BSDF")
bsdf.inputs["Base Color"].default_value = (.86, .84, .75, 1)
bsdf.inputs["Roughness"].default_value = .37
ball.data.materials.append(paint)
# Rocky intertidal silhouettes, with strata and rough facet colors authored
# on Blender geometry. The browser only scatters above measured seabed.
stone = bpy.data.materials.new("Weathered sandstone")
stone.use_nodes = True
stone.node_tree.nodes.get("Principled BSDF").inputs["Roughness"].default_value = .84
vc = stone.node_tree.nodes.new("ShaderNodeVertexColor")
vc.layer_name = "Stone_Colors"
stone.node_tree.links.new(vc.outputs["Color"], stone.node_tree.nodes.get("Principled BSDF").inputs["Base Color"])

for j in range(3):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=1)
    rock = bpy.context.object
    rock.name = f"Shore_Stone_{j}"
    luck = random.Random(640+j*9)
    for vertex in rock.data.vertices:
        x,y,z = vertex.co
        shape = 1+.17*math.sin(5.2*x+2.9*y+j)*math.cos(4.5*y-2.7*z)+luck.uniform(-.08,.08)
        vertex.co = (x*shape+.15*z,y*shape+.14*z,z*shape*.65+.12*x)
    attr = rock.data.color_attributes.new(name="Stone_Colors", type="FLOAT_COLOR", domain="CORNER")
    for p in rock.data.polygons:
        c = p.center
        layer = math.sin((c.z+.31*c.x-.2*c.y)*23+1.8*math.sin(c.x*2+c.y))
        value = .46+.09*layer+luck.uniform(-.075,.075)
        wet = .65 if c.z<-.16 else 1.0
        for loop_index in p.loop_indices:
            attr.data[loop_index].color = (value*.39*wet,value*.34*wet,value*.275*wet,1)
    rock.data.color_attributes.active_color=attr
    rock.data.materials.append(stone)

# A shaped, bevelled mallet head replaces the renderer's plain box, but it
# fits the same sole, blade and shaft envelope. No change to pose anchors.
def material(name,color,roughness,metal):
    result=bpy.data.materials.new(name)
    result.use_nodes=True
    node=result.node_tree.nodes.get("Principled BSDF")
    node.inputs["Base Color"].default_value=(*color,1)
    node.inputs["Roughness"].default_value=roughness
    node.inputs["Metallic"].default_value=metal
    return result

steel=material("Bead-blasted steel",(.16,.18,.17),.31,.86)
insert=material("Face insert",(.39,.42,.38),.44,.55)
accent=material("Ivory sight line",(.67,.62,.44),.53,.1)
mallet=bpy.data.objects.new("Mallet_Putter",None)
bpy.context.collection.objects.link(mallet)
def block(name, x, y, z, dims, radius, mat):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x,y,z))
    obj=bpy.context.object
    obj.name=name
    obj.dimensions=dims
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    obj.parent=mallet
    obj.data.materials.append(mat)
    bevel=obj.modifiers.new("Machined radius","BEVEL")
    bevel.width,bevel.segments=radius,3
    normal=obj.modifiers.new("Weighted steel normals","WEIGHTED_NORMAL")
    normal.keep_sharp=True
block("Putter machined blade",0,-.013,0,(.110,.031,.028),.004,steel)
block("Putter milled face",0,-.0299,.001,(.084,.005,.019),.002,insert)
for sign in [-1,1]:
    block("Putter stabilising weight",sign*.039,.011,-.001,(.027,.035,.024),.006,steel)
block("Putter sight line",0,-.011,.0145,(.0022,.020,.0017),.0004,accent)
heel,socket=Vector((-.041,.016,.005)),Vector((-.044,.048,.024))
direction=socket-heel
bpy.ops.mesh.primitive_cone_add(vertices=18, radius1=.0104,radius2=.0079,depth=direction.length+.009,
                                location=(heel+socket)*.5)
hosel=bpy.context.object
hosel.name="Putter shaft socket"
hosel.rotation_mode="QUATERNION"
hosel.rotation_quaternion=direction.to_track_quat("Z","Y")
hosel.parent=mallet
hosel.data.materials.append(steel)
for p in hosel.data.polygons:
    p.use_smooth=len(p.vertices)==4


bpy.ops.export_scene.gltf(filepath=str(OUT / "blender-coastal-props.glb"), export_format="GLB")
