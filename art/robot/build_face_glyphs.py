"""Model and triangulate the curved visor's decorative glyphs in Blender.

blender --background --python art/robot/build_face_glyphs.py
The project stores small screen-space meshes; the game wraps these over
its animated cowl at runtime. Editable solid motifs are retained in a .blend.
"""
from pathlib import Path
import math
import json
import bpy
import bmesh

ROOT = Path(__file__).resolve().parents[2]
ART = Path(__file__).resolve().parent
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
base_material = bpy.data.materials.new("Primary phosphor")
base_material.diffuse_color = (.18, .92, 1, 1)
accent_material = bpy.data.materials.new("Accent phosphor")
accent_material.diffuse_color = (1, .32, .56, 1)
glyphs = {}
active = ""
offset = (0, 0)
faces = []


def glyph(name):
    global active, offset
    active = name
    i = len(glyphs)
    offset = ((i % 5) * 2.5, (i // 5) * -2.0)
    glyphs[active] = [[], []]


def poly(points, channel=0):
    mesh = bpy.data.meshes.new(active)
    mesh.from_pydata([(x, y, 0) for x, y in points], [], [list(range(len(points)))])
    mesh.update()
    body = bpy.data.objects.new(active, mesh)
    bpy.context.collection.objects.link(body)
    body.location = (*offset, 0)
    body.data.materials.append([base_material, accent_material][channel])
    body.modifiers.new("Metal relief", "SOLIDIFY").thickness = .026
    bevel = body.modifiers.new("Rolled edge", "BEVEL")
    bevel.width, bevel.segments = .009, 3
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.triangulate(bm, faces=list(bm.faces))
    # Small spans hug the curved glass without sinking into it.
    for _ in range(3):
        long = [e for e in bm.edges if e.calc_length() > .105]
        if not long:
            break
        bmesh.ops.subdivide_edges(bm, edges=long, cuts=1, use_grid_fill=True)
        bmesh.ops.triangulate(bm, faces=list(bm.faces))
    for f in bm.faces:
        glyphs[active][channel].extend(round(v.co[i], 4) for v in f.verts for i in [0, 1])
    bm.free()


def line(ax, ay, bx, by, thickness, channel=0):
    d = math.hypot(bx - ax, by - ay)
    dx, dy = -(by - ay) * thickness / (2 * d), (bx - ax) * thickness / (2 * d)
    poly([(ax + dx, ay + dy), (ax - dx, ay - dy),
          (bx - dx, by - dy), (bx + dx, by + dy)], channel)


def chain(points, thickness, channel=0):
    for (x, y), (a, b) in zip(points, points[1:]):
        line(x, y, a, b, thickness, channel)


def ellipse(cx, cy, rx, ry, channel=0, segments=14):
    # Fan wedges avoid long triangulation chords across the curved visor.
    ring = [(cx + rx * math.cos(2 * math.pi * i / segments),
             cy + ry * math.sin(2 * math.pi * i / segments)) for i in range(segments)]
    poly(ring, channel)


def box(x, y, w, h, channel=0):
    poly([(x-w/2, y-h/2), (x+w/2, y-h/2), (x+w/2, y+h/2), (x-w/2, y+h/2)], channel)


def star(cx, cy, size, channel=0, points=5):
    poly([(cx + math.cos(a) * size * (1 if i % 2 == 0 else .44),
           cy + math.sin(a) * size * (1 if i % 2 == 0 else .44))
          for i in range(points * 2) for a in [math.pi/2 + math.pi*i/points]], channel)


glyph("sakura")
for s in [-1, 1]:
    for k in range(5):
        a = k * math.tau / 5 + math.pi / 2
        ellipse(s * .53 + .079 * math.cos(a), -.04 + .079 * math.sin(a), .056, .055, 1)
    ellipse(s * .53, -.04, .035, .035)

glyph("foxfire")
for s in [-1, 1]:
    poly([(s*.11,.17),(s*.48,.30),(s*.58,.40),(s*.51,.17),(s*.29,.09)])
    line(s*.43,-.04,s*.63,.02,.030,1)

glyph("starlight")
star(-.30, .23, .199)
star(.30, .23, .199)
star(.61, .44, .078, 1, 4)
star(-.59, -.04, .075, 1, 4)

glyph("bashful")
for s in [-1, 1]:
    for j in range(3):
        line(s*(.29+j*.085),-.045,s*(.337+j*.085),.036,.035,1)

glyph("hearts")
for cx in [-.315,.315]:
    pts=[(math.sin(a)**3*.145,(13*math.cos(a)-5*math.cos(2*a)-2*math.cos(3*a)-math.cos(4*a))*.012)
        for i in range(32) for a in [math.pi*2*i/32]]
    poly([(cx+x,.258+y) for x,y in pts], 1)
    ellipse(cx-.054,.307,.025,.025)

glyph("oni")
for s in [-1, 1]:
    poly([(s*.42,.42),(s*.55,.66),(s*.60,.36)], 1)
    poly([(s*.10,.16),(s*.48,.34),(s*.48,.14),(s*.28,.08)])
    poly([(s*.11,-.26),(s*.042,-.26),(s*.068,-.42)],1)

glyph("moonbeam")
for s in [-1, 1]:
    star(s*.51,.35,.095,1,4)
    poly([(s*.56,-.23),(s*.63,-.17),(s*.56,-.09),(s*.46,-.08),(s*.38,-.13),
          (s*.46,-.12),(s*.53,-.17),(s*.51,-.22),(s*.43,-.23)],1)

glyph("pixel")
for x,y in [(-.59,.43),(.58,.38),(-.58,-.16),(.60,-.20)]:
    box(x,y,.066,.066,1)
for x in [-.30,.30]:
    for j,h in enumerate([.133,.233,.233,.133]):
        box(x+(j-1.5)*.064,.23,.066,h)

glyph("glitch")
for ax,ay,bx,by in [(-.61,.39,-.07,.39),(-.52,.23,-.14,.23),(.08,.31,.60,.31),
                    (.14,.14,.53,.14),(-.53,-.25,-.30,-.31),(.28,-.34,.51,-.25)]:
    line(ax,ay,bx,by,.069,1)
for x,y in [(-.34,.14),(.32,.23),(-.52,-.08),(.52,.01)]:
    box(x,y,.19,.093)

glyph("powerup")
for s in [-1,1]:
    chain([(s*.12,.17),(s*.31,.37),(s*.50,.17)],.082)
    chain([(s*.16,.30),(s*.31,.45),(s*.46,.30)],.045,1)

glyph("eightbit")
for s in [-1, 1]:
    for x,y in [(0,1),(1,1),(2,0),(2,-1),(1,-1),(0,-1),(-1,0),(-1,1)]:
        box(s*.32+s*(x-.5)*.069,.23+y*.069,.079,.077)
for x in [-1,0,1]:
    box(x*.095,-.31,.098,.067,1)

glyph("warning")
for s in [-1,1]:
    chain([(s*.13,.09),(s*.49,.09),(s*.31,.42),(s*.13,.09)],.04)
    box(s*.31,.237,.04,.119,1)
    box(s*.31,.139,.04,.048,1)

glyph("shades")
for s in [-1, 1]:
    poly([(s*.051,.40),(s*.63,.39),(s*.57,.208),(s*.44,.119),(s*.23,.111),(s*.078,.21)])
    chain([(s*.19,.28),(s*.23,.33),(s*.42,.33)],.026,1)
    line(s*.23,.205,s*.32,.304,.028,1)
    line(s*.38,.174,s*.53,.297,.032,1)
line(-.074,.34,.074,.34,.047)

glyph("sleep")
for i in range(2):
    x,y,w=.23+i*.18,.44+i*.1,.145-i*.044
    chain([(x,y),(x+w,y),(x,y-.122),(x+w,y-.122)],.027,1)

glyph("cat")
for s in [-1,1]:
    for j in range(3):
        line(s*.43,-.132-j*.062,s*.65,-.10-j*.083,.028,1)
    poly([(s*.34,.43),(s*.50,.61),(s*.55,.40)],1)
poly([(-.082,-.16),(.082,-.16),(0,-.238)],1)

glyph("cyclops")
lo=[(-.54,.18),(-.43,.30),(-.24,.39),(0,.43),(.24,.39),(.43,.30),(.54,.18),
    (.39,.09),(.22,.047),(0,.02),(-.22,.047),(-.39,.09),(-.54,.18)]
chain(lo,.043)
ellipse(0,.222,.129,.143,1)
ellipse(.045,.278,.047,.048)

glyph("ghost")
for s in [-1,1]:
    chain([(s*.44,.46),(s*.57,.345),(s*.57,.15),(s*.63,.03),(s*.59,-.193)],.038,1)
    ellipse(s*.269,.232,.088,.154)
ellipse(0,-.173,.095,.160)

glyph("pirate")
for s in [-1,1]:
    for j in [-1,1]:
        line(s*.27-.087,.235+j*.089,s*.27+.087,.235-j*.089,.066)
    box(s*.106,-.376,.057,.128,1)
box(0,-.367,.062,.157,1)

glyph("frog")
for s in [-1,1]:
    ellipse(s*.31,.289,.191,.175)
    ellipse(s*.31,.282,.088,.095,1)
    ellipse(s*.35,.319,.030,.030)

glyph("thunder")
for s in [-1,1]:
    poly([(s*.19,.42),(s*.47,.42),(s*.37,.245),(s*.51,.245),
          (s*.232,.018),(s*.28,.214),(s*.157,.214)],1)

glyph("orbit")
for s in [-1, 1]:
    ellipse(s*.29,.212,.12,.12)
    ellipse(s*.29,.212,.055,.055,1)
    chain([(s*.12,.285),(s*.051,.176),(s*.147,.134),(s*.305,.176),
           (s*.444,.254),(s*.488,.32),(s*.426,.344)],.033,1)

glyph("diamond")
for s in [-1,1]:
    x=s*.31
    chain([(x-.155,.23),(x,.422),(x+.155,.23),(x,.049),(x-.155,.23)],.055)
    star(x,.235,.093,1,4)

header = "// Generated by Blender from art/robot/build_face_glyphs.py. Do not edit by hand.\n"
out = header + "export const faceGlyphs=Object.freeze({\n"
out += "\n".join(f" {json.dumps(k)}:{json.dumps(v, separators=(',', ':'))}," for k,v in glyphs.items())
(ROOT / "robot-face-glyphs.mjs").write_text(out + "\n});\n", encoding="utf-8")
bpy.ops.wm.save_as_mainfile(filepath=str(ART / "robot-face-glyphs.blend"), compress=True)
print(f"Exported {len(glyphs)} glyphs, {sum(sum(map(len,v))//6 for v in glyphs.values())} screen triangles.")
