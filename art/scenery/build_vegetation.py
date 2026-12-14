"""Generate Blender-authored plants for the renderer (glTF upright Y, root at 0)."""
import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Vector

OUT = Path(sys.argv[sys.argv.index("--") + 1])
OUT.mkdir(parents=True, exist_ok=True)
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
TAU = math.tau
Z = Vector((0, 0, 1))
mat = bpy.data.materials.new("Bark and layered foliage · baked color")
mat.use_nodes = True
mat.use_backface_culling = False
node = mat.node_tree.nodes.get("Principled BSDF")
node.inputs["Roughness"].default_value = .88
node.inputs["Specular IOR Level"].default_value = .18
col = mat.node_tree.nodes.new("ShaderNodeVertexColor")
col.layer_name = "PlantTint"
mat.node_tree.links.new(col.outputs["Color"], node.inputs["Base Color"])


class Plant:
    def __init__(self, seed, detail):
        self.r = random.Random(seed)
        self.detail = detail
        self.v, self.f, self.c, self.timber_faces = [], [], [], []

    def verts(self, points, colors):
        start = len(self.v)
        self.v.extend(points)
        self.c.extend(colors)
        return start

    def timber(self, points, radii, bark=(.105, .069, .037)):
        sides = 10 if self.detail else 5
        spikes = [self.r.uniform(.86, 1.16) for _ in range(sides)]
        tones = [self.r.uniform(.69, 1.25) for _ in range(sides)]
        start = len(self.v)
        for i, (p, r) in enumerate(zip(points, radii)):
            axis = (points[min(i+1, len(points)-1)] - points[max(0, i-1)]).normalized()
            a = axis.cross(Z if abs(axis.z)<.92 else Vector((1, 0, 0))).normalized()
            b = axis.cross(a)
            wiggle = self.r.uniform(-.19, .19)
            radial = [p+r*spikes[k]*(a*math.cos(TAU*k/sides+wiggle)+
                      b*math.sin(TAU*k/sides+wiggle)) for k in range(sides)]
            self.verts(radial,[tuple(c*tones[k]*(1.02-.14*math.exp(-i)) for c in bark)
                               for k in range(sides)])
            if i:
                for k in range(sides):
                    q, j = start+(i-1)*sides, (k+1)%sides
                    self.timber_faces.append(len(self.f))
                    self.f.append((q+k, q+j, q+j+sides, q+k+sides))

    def leaf(self, p, a, length, width, tint):
        # A rolled midrib and serrated, tapered edge keep close silhouettes
        # organic while the small faces still read as mass in the distance.
        u = a.normalized()
        v = u.cross(Z if abs(u.z)<.92 else Vector((1, 0, 0))).normalized()
        v.rotate(float_rotation(u, self.r.uniform(-1.25, 1.25)))
        n = v.cross(u)
        outline = [(0,0),(.33,-.91),(.61,-.84),(1,0),(.64,.74),(.35,.91)] if self.detail else [(0,0),(.43,-1),(1,0),(.45,1)]
        boundary = [p+u*length*t+v*width*w-n*length*.19*t*t for t,w in outline]
        a0 = [(tint[0]*i,tint[1]*i,tint[2]*i) for i in
              [self.r.uniform(.76, 1.16) for _ in outline]]
        start = self.verts(boundary+[p+u*length*.46+n*width*.31],a0+[tint])
        for i in range(len(outline)):
            self.f.append((start+i, start+(i+1)%len(outline), start+len(outline)))

    def spray(self, centre, long, wide, color, count, angle, needle=False):
        for i in range(count):
            u = self.r.random()
            phi = i*2.399963+self.r.random()*.62
            r = wide*math.sqrt(u)
            p = centre+Vector((math.cos(phi)*r, math.sin(phi)*r, long*(self.r.random()-.5)))
            az = angle+phi*.83
            a = Vector((math.cos(az),math.sin(az),self.r.uniform(-.30,.64)))
            size = wide*((.27+self.r.random()*.49) if self.detail else (.74+self.r.random()*.56))
            ink = tuple(v*self.r.uniform(.69,1.34) for v in color)
            self.leaf(p,a,size,size*(.11 if needle else .40),ink)

    def mesh(self, name):
        data = bpy.data.meshes.new(name)
        data.from_pydata(self.v, [], self.f)
        data.update()
        for face in self.timber_faces:
            data.polygons[face].use_smooth = True
        attr = data.color_attributes.new(name="PlantTint", type="FLOAT_COLOR", domain="POINT")
        for d,c in zip(attr.data,self.c):
            d.color=(*c,1)
        data.color_attributes.active_color=attr
        data.color_attributes.render_color_index=0
        data.materials.append(mat)
        o = bpy.data.objects.new(name, data)
        bpy.context.collection.objects.link(o)


def float_rotation(axis, angle):
    from mathutils import Quaternion
    return Quaternion(axis, angle)


def shade(color, v):
    return tuple(c*v for c in color)


def vec(x,y,z):
    return Vector((x,y,z))


def twig(p, a, span, z):
    return p+vec(math.cos(a)*span,math.sin(a)*span,z)


def tree(name, v, detail):
    p = Plant(599+91*v+len(name)*991, detail)
    R = p.r
    coast, pine = name=="Coastal", name=="Pine"
    bark = (.123,.087,.052) if pine else (.098,.073,.051) if coast else (.104,.081,.055)
    green = (.070,.142,.051) if pine else (.065,.136,.075) if coast else (.099,.185,.049)
    def at(t):
        lean = .17 if coast else .056 if pine else .10
        return vec(lean*t*t+.029*math.sin(10.3*t)*t, .054*math.sin(5.9*t)*t, t)
    tip = .99 if pine else .84 if coast else .94
    ts = [-.025,.062,.105,.18,.26,.34,.43,.54,.67,.76,tip]
    p.timber([at(t) for t in ts],[.034*(1-max(0,t)/tip)**.83+.0032 for t in ts],bark)
    for k in range(13 if detail else 8):
        a = k*2.399963+R.uniform(-.28,.28)+v*.41
        ratio = k/(12 if detail else 7)
        h = (.28 if pine else .32 if coast else .35)+ratio*(.64 if pine else .39)
        start = at(h)
        span = (.26 if pine else .37 if coast else .35)*(1-.66*ratio**1.25)*R.uniform(.74,1.21)
        end = twig(start,a,span,.025+R.uniform(0,.12)+(0 if pine else .08))
        if coast:
            end += vec(.04+.037*math.cos(a),0,0)
        mid = start.lerp(end,.53)+vec(0,0,.032 if pine else -.033)
        rr = (.012 if pine else .021)*(1-.61*ratio)
        p.timber([start,mid,end],[rr,rr*.61,rr*.11],bark)
        for i in range(3 if detail else 2):
            stem = mid.lerp(end,R.uniform(.05,.70))
            skew = a+(-1 if i%2 else 1)*R.uniform(.46,1.12)
            branch = twig(stem,skew,span*R.uniform(.19,.42),R.uniform(.021,.078))
            p.timber([stem,branch],[rr*.47,rr*.09],shade(bark,.85))
            width = (span*(.21 if pine else .30)+.021)*R.uniform(.77,1.11)
            p.spray(branch+vec(0,0,.021), width*(.70 if coast else 1.11),width,green,
                    25 if detail else 7,skew,pine or coast)
        p.spray(end,.072 if pine else .12,span*.29+.017,green,36 if detail else 8,a,pine or coast)
    if pine:
        p.spray(at(.96),.085,.067,green,48 if detail else 12,0,True)
    p.mesh(f"Plant_{name}_{v}_{'Near' if detail else 'Far'}")


def palm(v, detail):
    p = Plant(39011+101*v,detail)
    R=p.r
    ring_count = 22 if detail else 10
    trunk=[vec(t*t*(.14+.025*v), .011*math.sin(t*7),t) for t in [i/ring_count for i in range(ring_count+1)]]
    p.timber(trunk,[.024*(1-i/(ring_count*2.5))*(1.12 if i%2==0 else .86) for i in range(ring_count+1)],
             (.153,.110,.062))
    for j in range(14 if detail else 9):
        a=j*2.399963+v*.80
        base=trunk[-1]
        run=R.uniform(.24,.34)*(1.02-.032*j)
        def arc(t):
            return twig(base,a,run*t,.12*math.sin(math.pi*t)-(.075+.002*j)*t*t)
        p.timber([arc(i/6) for i in range(7)],[.009,.008,.006,.004,.003,.0015,.0006],(.175,.145,.045))
        for i in range(3,24,1 if detail else 3):
            t=i/25
            for sign in (-1,1):
                heading=a+sign*(1.18-.58*t)
                width=run*(.16+.20*math.sin(t*math.pi))*(1-.55*t)
                direction=vec(math.cos(heading),math.sin(heading),-.38+t*.19)
                color=shade((.107,.203,.046),R.uniform(.70,1.26) if j%5 else R.uniform(.80,1.06))
                p.leaf(arc(t),direction,width,width*.12,color)
    p.mesh(f"Plant_Palm_{v}_{'Near' if detail else 'Far'}")


def shrub(kind,v):
    p=Plant(63147+v*15+len(kind)*211, True)
    heath=kind=="Heath"
    for j in range(10):
        a=j*2.399963+v*.73
        start=vec(0,0,-.015)
        mid=twig(start,a,.27+.08*p.r.random(),.25+.17*p.r.random())
        end=twig(mid,a,.15+.10*p.r.random(),.26+.32*p.r.random())
        if j<4:
            end.z+=.14
        p.timber([start,mid,end],[.016,.009,.0009],(.107,.081,.047))
        for tip in (mid,end,mid.lerp(end,.56)):
            p.spray(tip,.13,.14,(.082,.157,.046) if not heath else (.130,.146,.069),5,a,heath)
            if (j*7+v)%5==0:
                color=(.48,.14,.245) if heath else (.69,.44,.037)
                p.spray(tip+vec(0,0,.03),.045,.044,color,5,a)
    p.mesh(f"Plant_{kind}_{v}_Near")


for detail in (True,False):
    for v in (0,1):
        for name in ("Coastal","Pine","Broadleaf"):
            tree(name,v,detail)
        palm(v,detail)
for v in (0,1):
    for name in ("Shrub","Heath"):
        shrub(name,v)

if "--blend" in sys.argv:
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT/"course-vegetation.blend"))

bpy.ops.export_scene.gltf(filepath=str(OUT/"course-vegetation.glb"),export_format="GLB",
                         export_draco_mesh_compression_enable=True,export_draco_mesh_compression_level=7,
                         export_draco_position_quantization=15,export_draco_normal_quantization=9,
                         export_draco_color_quantization=9)
