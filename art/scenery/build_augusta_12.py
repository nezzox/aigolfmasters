"""Rae's Creek visual detail. Input sites: sample_augusta_12.mjs."""
import bpy
import json
import math
import random
import sys
from pathlib import Path

source, output = sys.argv[sys.argv.index("--") + 1:]
sites = json.loads(Path(source).read_text())
assert 15 <= len(sites) <= 150
rng = random.Random(1212)
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
materials = []
for name, color in (
    ("Slate damp", (.115,.115,.079)), ("Slate warm", (.21,.186,.121)),
    ("Slate gray", (.245,.253,.183)), ("Moss", (.103,.162,.055)),
    ("Rim grass", (.072,.19,.044)), ("Rim grass sun", (.155,.28,.068)),
):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = .88
    materials.append(mat)

verts, faces, slots = [], [], []
def vert(x, y, z):
    verts.append((x, -z, y))
    return len(verts)-1

def face(indices, slot):
    faces.append(indices)
    slots.append(slot)

def stone(s, offset=0, size=1):
    a = s["angle"] + rng.uniform(-.23,.23)
    ux, uz, vx, vz = math.cos(a), math.sin(a), -math.sin(a), math.cos(a)
    x = s["x"] + s["wetX"] * offset
    z = s["z"] + s["wetZ"] * offset
    y = s["y"] + rng.uniform(-.13,.025)
    w, d = s["width"] * size, s["depth"] * size
    rise = (.08 + s["rise"] * rng.uniform(.22,.80)) * size
    start, n = len(verts), 7
    radii = [rng.uniform(.74,1.10) for _ in range(n)]
    for j, (yy, radius) in enumerate(((-.24,.84),(.015,1),(.67,.89),(1,.64))):
        for k,r in enumerate(radii):
            ang = k*math.tau/n
            p, q = math.cos(ang)*w*r*radius, math.sin(ang)*d*r*radius
            top = y+rise*yy+rng.uniform(-.055,.052)*(j>0)
            vert(x+ux*p+vx*q, top, z+uz*p+vz*q)
    for j in range(3):
        for k in range(n):
            t=(k+1)%n
            face((start+j*n+k,start+(j+1)*n+k,start+(j+1)*n+t,start+j*n+t),
                 0 if j==0 else rng.choices((0,1,2,3), (2,4,3,1))[0])
    face(tuple(reversed(range(start+3*n,start+4*n))), rng.choice((1,2,3,3)))
    return x, y+rise*.91, z

for spec in sites:
    x,y,z = stone(spec)
    if rng.random() < .58:
        stone(spec,rng.uniform(.18,.34),rng.uniform(.31,.53))
    if rng.random() < .36:
        stone(spec,rng.uniform(.31,.47),rng.uniform(.19,.32))
    if not spec["grass"]:
        continue
    for _ in range(rng.randint(9,17)):
        ang=rng.random()*math.tau
        dx,dz=math.cos(ang),math.sin(ang)
        px,pz=x+rng.uniform(-.14,.14),z+rng.uniform(-.09,.09)
        h=rng.uniform(.12,.34);w=rng.uniform(.011,.026)
        lean=rng.uniform(.03,.11)
        a=vert(px-dz*w,y-.055,pz+dx*w);b=vert(px+dz*w,y-.055,pz-dx*w)
        c=vert(px+dx*lean*.48,y+h*.54,pz+dz*lean*.48)
        d=vert(px+dx*lean,y+h,pz+dz*lean)
        face((a,b,c),rng.choice((4,5)))
        face((a,c,d),rng.choice((4,5)))

mesh = bpy.data.meshes.new("Rae creek chipped slate and grass")
mesh.from_pydata(verts, [], faces)
mesh.update()
obj = bpy.data.objects.new("Augusta12_Bank",mesh)
bpy.context.collection.objects.link(obj)
for mat in materials:
    mesh.materials.append(mat)
for poly, idx in zip(mesh.polygons,slots):
    poly.material_index=idx
bpy.ops.export_scene.gltf(filepath=output, export_format="GLB")
print(f"Augusta: {len(sites)} clusters, {len(verts)} vertices, {len(faces)} faces")
