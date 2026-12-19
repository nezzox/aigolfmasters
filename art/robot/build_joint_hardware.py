"""Model the golf robot's pelvic bearings and telescoping boot sockets.

Run from any folder with Blender 4.5: blender -b --python build_joint_hardware.py
Parts have a shared local frame; animated mounting happens in robot3d.mjs.
The ankle collection is displayed in metres here, then its axial coordinate
is normalized for the in-game moving shin-to-boot span.
"""
from pathlib import Path
import math
import json
import bpy
import bmesh

ROOT = Path(__file__).resolve().parents[2]
ART = Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)


def material(name, color, metal, roughness):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    bs = mat.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value = (*color, 1)
    bs.inputs['Metallic'].default_value = metal
    bs.inputs['Roughness'].default_value = roughness
    return mat


MATS = [
    material('Shell – player dyed ceramic', (.47, .57, .41), .10, .45),
    material('High-density graphite bellows', (.073, .085, .089), .03, .79),
    material('Titanium bearing and hardware', (.39, .44, .46), .61, .38),
    material('Indexed inlay – player dyed', (.53, .59, .54), .14, .43),
]
parts = {}


def collection(name, offset):
    col = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(col)
    parts[name] = (col, offset)
    return col, offset


def mesh_obj(col, offset, name, verts, faces, materials):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    body = bpy.data.objects.new(name, mesh)
    col.objects.link(body)
    body.location = offset
    for m in MATS:
        body.data.materials.append(m)
    for poly, mat in zip(mesh.polygons, materials):
        poly.material_index = mat
        poly.use_smooth = len(poly.vertices) == 4
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    assert all(edge.is_manifold for edge in bm.edges), name
    bm.to_mesh(mesh)
    bm.free()
    return body


def loft(dest, name, rings, materials, axis='x', n=24, center=(0, 0), power=1):
    """Machined ring stack, including recessed steps and smooth shoulders."""
    col, offset = dest
    verts = []
    for axial, a, b in rings:
        for i in range(n):
            angle = i * math.tau / n
            y, z = math.cos(angle), math.sin(angle)
            y = center[0] + a * math.copysign(abs(y)**power, y)
            z = center[1] + b * math.copysign(abs(z)**power, z)
            verts.append((axial, y, z) if axis == 'x' else (y, axial, z))
    faces = [tuple(range(n-1, -1, -1))]
    groups = [materials[0]]
    for j in range(len(rings)-1):
        for i in range(n):
            k = (i+1) % n
            faces.append((j*n+i, j*n+k, (j+1)*n+k, (j+1)*n+i))
            groups.append(materials[j])
    faces.append(tuple((len(rings)-1)*n+i for i in range(n)))
    groups.append(materials[-1])
    return mesh_obj(col, offset, name, verts, faces, groups)


housing = collection('hip-housing', (-.25, 0, 0))
loft(housing, 'Recessed pelvic socket', [
    (-.032,.053,.045),(-.012,.067,.058),(.009,.076,.065),(.019,.076,.064),
    (.029,.070,.060),(.034,.059,.049),(.036,.054,.045),(.032,.050,.041),
], [1,1,1,0,0,2,1], center=(-.013,0),n=14,power=.93)
for z in [-.042,.042]:
    for y in [.023,-.043]:
        loft(housing,'Four capture bolts',[
            (.025,.0065,.0060),(.031,.0065,.0060),(.034,.0048,.0048),
        ],[2,2],center=(y,z),n=5)

rotor = collection('hip-rotor', (0, 0, 0))
loft(rotor,'Seated thigh-rotation bearing',[
  (.014,.044,.038),(.029,.049,.043),(.037,.045,.040),(.042,.041,.035),
  (.043,.037,.031),(.043,.027,.023),(.045,.022,.019),(.046,.018,.016),
],[1,1,2,2,1,1,0],center=(-.013,0),n=14)
# Cold ceramic concentric cap and a pair of alignment marks. They move
# with the femur and remain tied to the actual hip joint.
for z in [-.021,.021]:
    loft(rotor,'Indexed movement mark',[(.043,.0052,.0038),(.046,.005,.0033)],
         [3],center=(-.006,z),n=4)

ankle = collection('ankle-coupling', (.24, 0, 0))
loft(ankle,'Gaiter and upper/lower ferules',[
    (0,.033,.036),(.005,.040,.043),(.012,.042,.044),(.018,.035,.037),
    (.021,.033,.034),(.026,.036,.038),(.029,.036,.038),(.033,.032,.034),
    (.037,.035,.036),(.041,.036,.037),(.045,.033,.035),(.049,.036,.038),
    (.053,.038,.040),(.057,.041,.043),(.066,.042,.043),(.074,.039,.037),
    (.082,.032,.033),(.090,.029,.029),
],[1,0,0,2,1,1,1,1,1,1,1,1,2,0,0,1,1],axis='y',n=14,power=.88)
for x in [-.034,.034]:
    loft(ankle,'Visible articulated transverse fastener',[
        (x-.004,.0084,.0084),(x+.004,.0084,.0084),
    ],[2],center=(.042,0),n=8)


def export(g):
    col, _ = g
    verts, triangles, seen = [], [], {}
    for obj in col.objects:
        mesh = obj.data
        mesh.calc_loop_triangles()
        for t in mesh.loop_triangles:
            idx = []
            for loop in t.loops:
                p, n = list(mesh.vertices[mesh.loops[loop].vertex_index].co), list(mesh.corner_normals[loop].vector)
                if col.name == 'ankle-coupling':
                    p[1] /= .09
                    n[1] *= .09
                value = tuple(round(v,5) for v in [*p,*n])
                if value not in seen:
                    seen[value] = len(verts)
                    verts.append(value)
                idx.append(seen[value])
            triangles.append((*idx,t.material_index))
    return dict(vertices=verts,triangles=triangles)


out = {key:export(group) for key,group in parts.items()}
assert all(len(p['triangles'])<850 for p in out.values())
text = '// Generated geometry from art/robot/build_joint_hardware.py.\n'
text += 'export const jointHardware='+json.dumps(out,separators=(',',':'))+';\n'
(ROOT/'robot-joint-hardware.mjs').write_text(text,encoding='utf-8')
bpy.ops.wm.save_as_mainfile(filepath=str(ART/'robot-joint-hardware.blend'),compress=True)
print({name:(len(p['vertices']),len(p['triangles'])) for name,p in out.items()})
