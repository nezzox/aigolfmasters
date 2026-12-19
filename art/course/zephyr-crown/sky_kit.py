"""Original Zephyr Crown skyborne assets for AI Golf Masters.

blender --background --python art/course/zephyr-crown/sky_kit.py -- OUT [--render]
Blender Z-up / engine Y-up; integer millimetres, indexed material runs.
Each prefab is a separate editable collection with named geometry.
"""
import json
import math
import random
import sys
from pathlib import Path
import bpy
from mathutils import Vector

OUT = Path(sys.argv[sys.argv.index('--')+1])
OUT.mkdir(parents=True, exist_ok=True)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
bpy.context.preferences.filepaths.save_version = 0
rng = random.Random(773202)

palette=[
 ('Pearl limestone',(.83,.79,.69),21),
 ('White carved alabaster',(.99,.93,.79),21),
 ('Recessed mauve stone',(.57,.48,.56),21),
 ('Glazed celadon ceramic',(.40,.70,.65),21),
 ('Gilt florentine reinforcements',(.91,.67,.32),23),
 ('Warm brass shadow',(.48,.31,.18),23),
 ('Pale sky blue glass',(.56,.82,.86),23),
 ('Midnight enamel',(.163,.30,.41),21),
 ('Dark basalt undershelf',(.25,.285,.37),21),
 ('Weathered slate facing',(.392,.435,.53),21),
 ('Silver mica layer',(.56,.60,.67),21),
 ('Overgrowth shelf moss',(.343,.50,.30),21),
 ('Violet crocus',(.49,.26,.70),21),
 ('Lavender petals',(.751,.566,.89),21),
 ('Rose flower tips',(.97,.735,.91),21),
 ('Leaf jade',(.277,.49,.40),21),
 ('Stem jade-grey',(.393,.55,.44),21),
 ('Weathered chestnut',(.49,.32,.294),21),
 ('Ivory fabric envelope',(.95,.86,.75),21),
 ('Warm rosy sail stripes',(.75,.49,.55),21),
 ('Cerulean enamel stripes',(.37,.56,.67),21),
 ('Small lantern glass',(.97,.75,.49),45),
 ('Leaf trim',(.43,.64,.48),21),
]
materials = []
for name, rgb, mode in palette:
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*rgb,1)
    m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (*rgb,1)
    b.inputs['Roughness'].default_value = .27 if mode == 23 else .83
    b.inputs['Metallic'].default_value = .28 if mode == 23 else 0
    if mode == 45:
        b.inputs['Emission Color'].default_value = (*rgb,1)
        b.inputs['Emission Strength'].default_value = 1.65
    materials.append(m)

def v(xyz):
    return Vector((xyz[0], -xyz[2], xyz[1]))

assets = {}
collection = None

def start(key):
    global collection
    collection = bpy.data.collections.new(key)
    bpy.context.scene.collection.children.link(collection)
    assets[key] = []

def geom(name, verts, faces, mats):
    mesh = bpy.data.meshes.new(name)
    # Game-frame rings are written clockwise as seen from up (Y).
    mesh.from_pydata([v(p) for p in verts], [], faces)
    mesh.update()
    slots = list(dict.fromkeys(mats))
    for k in slots:
        mesh.materials.append(materials[k])
    local = {k:i for i,k in enumerate(slots)}
    for poly, k in zip(mesh.polygons, mats):
        poly.material_index = local[k]
    ob = bpy.data.objects.new(name, mesh)
    collection.objects.link(ob)
    assets[collection.name].append(ob)
    return ob

def tube(name, centres, radii, n, mats, phase=0., torn=False):
    """Asymmetric bark growth, with correlated ridges and jagged breaks."""
    centres = list(map(Vector,centres))
    ridges = [rng.uniform(.78,1.22) for _ in range(n)]
    verts = []
    for j,(p,r) in enumerate(zip(centres,radii)):
        normal = (centres[min(j+1,len(centres)-1)]-centres[max(0,j-1)]).normalized()
        u = Vector((1,0,0))
        if abs(normal.dot(u)) > .90:
            u = Vector((0,0,1))
        u = (u-normal.dot(u)*normal).normalized()
        w = normal.cross(u)
        for k,ridge in enumerate(ridges):
            θ = math.tau*k/n+phase+j*.13
            q = p+r*ridge*rng.uniform(.91,1.08)*(math.cos(θ)*u+math.sin(θ)*w)
            if torn and j == len(centres)-1:
                q = q + normal*rng.uniform(-.24,.21)
            verts.append(tuple(q))
    faces, paint = [], []
    for j in range(len(centres)-1):
        for k in range(n):
            hi = (k+1)%n
            a,b,c,d = j*n+k,j*n+hi,(j+1)*n+hi,(j+1)*n+k
            faces += [(a,b,d),(b,c,d)]
            tint = mats[(k*7+rng.randrange(0,4)+j)%len(mats)]
            paint.extend((tint,tint if rng.random()<.78 else rng.choice(mats)))
    faces.extend((tuple(reversed(range(n))),tuple(range((len(centres)-1)*n,len(centres)*n))))
    paint.extend((mats[0],3 if torn else mats[-1]))
    return geom(name,verts,faces,paint)


def box(name,x,y,z,w,h,d,m):
    a=w*.5;b=d*.5
    vs=[(x+u,y+yy,z+v0) for yy in (0,h) for u,v0 in ((-a,-b),(a,-b),(a,b),(-a,b))]
    fs=[(0,1,2,3),(7,6,5,4),(1,0,4,5),(2,1,5,6),(3,2,6,7),(0,3,7,4)]
    return geom(name,vs,fs,[m]*6)

def lathe(name,x,z,rings,n=16,stretch=1,angle=0):
    vs=[(x+r*math.cos(angle+j*math.tau/n),y,z+stretch*r*math.sin(angle+j*math.tau/n))
        for y,r,m in rings for j in range(n)]
    faces=[tuple(range(n))]
    mats=[rings[0][2]]
    for i,(_,_,m) in enumerate(rings[1:],1):
        for j in range(n):
            a=(i-1)*n+j;b=(i-1)*n+(j+1)%n
            faces.append((b,a,a+n,b+n));mats.append(m)
    faces.append(tuple((len(rings)-1)*n+i for i in reversed(range(n))));mats.append(rings[-1][2])
    return geom(name,vs,faces,mats)

def column(name,x,z,y,h,r,stone=0):
    return lathe(name,x,z,[(y,r*1.25,2),(y+.11*h,r*1.24,stone),(y+.14*h,r*.90,4),(y+.78*h,r*.75,stone),
        (y+.82*h,r*.90,2),(y+.89*h,r*1.15,1),(y+.94*h,r*1.30,4),(y+h,r*1.32,stone)],12,1,math.pi/12)

def arc(name,x,y,z,inner,thick,width,start=0,end=math.pi,n=16,detail=True):
    # Every carved arch uses two layers, with individually separated keyed
    # stone blocks carrying the arch over columns rather than floating.
    for j in range(n):
        d=(end-start)/n
        a=start+d*(j+.026 if detail else j)
        b=start+d*(j+1-.026 if detail else j+1)
        vs=[(x+rr*math.cos(t),y+rr*math.sin(t),z+zz) for zz in (-width/2,width/2)
             for rr,t in ((inner,a),(inner+thick,a),(inner+thick,b),(inner,b))]
        geom(name+' carved block',vs,[(0,1,2,3),(7,6,5,4),(1,0,4,5),(2,1,5,6),(3,2,6,7),(0,3,7,4)],
             [1 if j%4 else 0,0,2,0,1,4 if j==n//2 else 1])

def balusters(x0,x1,y,z):
    for j in range(math.ceil((x1-x0)/.9)+1):
        x=x0+(x1-x0)*j/math.ceil((x1-x0)/.9)
        lathe('Baluster with turned bowl',x,z,[(y,.154,0),(y+.19,.14,2),(y+.32,.105,0),(y+.66,.13,1),(y+.74,.19,2)],7)
    box('Balustrade cap',.5*(x0+x1),y+.72,z,x1-x0+.21,.13,.43,1)

def rock_shell(simple=False):
    n=48 if not simple else 28
    L=[(0,.034),(2,.21),(6,.38),(10,.62),(15,.79),(20,.93),(23,1),(24,1)]
    verts=[]
    local=random.Random(582)
    sectors=[local.uniform(.81,1.14) for j in range(n)]
    depth=[local.uniform(-1.45,1.25) for j in range(n)]
    for k,(y,r) in enumerate(L):
        for j in range(n):
            a=math.tau*j/n
            f=(sectors[j]*(.96+.06*math.sin(1.47*k+j*.36))) if k<6 else 1
            dy=depth[j]*(.55+(.3*math.sin(k))) if 0<k<6 else 0
            verts.append((r*f*math.cos(a)*12 + ((5.9-y)*.06 if k<6 else 0),y+dy,r*f*math.sin(a)*12))
    faces=[tuple(range(n))]
    mats=[8]
    for k in range(len(L)-1):
        for j in range(n):
            a=k*n+j;b=k*n+(j+1)%n;c=a+n;d=b+n
            faces.extend(((b,a,c),(d,b,c)))
            m=[8,8,9,10,9,10,11][k]
            mats.extend((m, (m if (j%7)==2 or k==6 else max(8,m-1))))
    faces.append(tuple((len(L)-1)*n+i for i in reversed(range(n))));mats.append(11)
    geom('Basalt masses with a bright mica seam',verts,faces,mats)
    if simple:return
    # Weathering striations project into the central sloping rock body;
    # every fine rock flake is welded into the main shell for game export.
    for j in range(19):
        a=R*j/19
        rings=[(14,8.0),(18,9.3),(21,10.6),(22.7,11.3),(23.6,11.68)]
        vs=[]
        for i,(y,r) in enumerate(rings):
            for d in (-.039, .015+.012*math.sin(i*1.7+j)):
                z=r*math.sin(a+d);x=r*math.cos(a+d)
                vs.append((x,y,z))
        geom('Mica veins and moss runoff',vs,[(2*i,2*i+1,2*i+3,2*i+2) for i in range(len(rings)-1)], [9,10,10,11])

R=math.tau
start('island')
rock_shell()
start('isle')
rock_shell(True)

start('arch')
for s in (-1,1):
    for i in range(3):box('Broad approach stair',s*.8,.16*i,-1.7+i*.42,9.6-i*.22,.20,3.8-i*.8,1 if i%2 else 0)
    column('Fluted freestanding arch column',s*3.35,0,.50,5.0,.76)
    column('Pilaster behind impost',s*3.35,.76,.35,4.91,.54,2)
arc('Pearl stone crown',0,5.02,0,2.54,1.45,1.56)
arc('Braided gold moulding',0,5.02,-.88,3.64,.15,.18,n=24,detail=False)
arc('Celadon painted inner lip',0,5.02,-.90,2.61,.14,.15,n=22)
for j in range(6):
    a=.42+j*(math.pi-.84)/5
    lathe('Ornamental finial',4.01*math.cos(a),0,[(5.02+4.0*math.sin(a),.22,5),(5.45+4.0*math.sin(a),.15,4),(5.61+4.0*math.sin(a),.04,21)],8)

start('spire')
lathe('Layered limestone tower core',0,0,[(0,2.5,2),(.27,2.5,0),(.46,2.22,1),(.85,1.97,0),(1.15,1.78,4),
 (1.42,1.67,1),(5.83,1.53,0),(6,2.0,2),(6.16,2.04,4),(6.41,1.86,1),(7.13,1.79,4),(7.43,1.67,1),
 (8.5,1.21,3),(9.05,.72,3),(10.05,.15,4),(10.45,.09,21)],12)
for i in range(10):
    t=i*R/10;x=math.cos(t);z=math.sin(t)
    column('Vertical inset moulding',x*1.54,z*1.54,1.04,4.86,.19,1)
    column('Crown railing',x*1.72,z*1.72,6.35,.74,.1,4)

start('villa')
for i in range(3):box('Terraced entrance plinth',0,i*.16,0,11.8-i*.54,.19,8.1-i*.20,0)
box('Rear wall under vaulted roof',0,.42,2.87,10.1,4.57,.62,0)
for i in (-1,1):box('Inner masonry side wall',4.83*i,.42,.6,.51,4.59,4.8,1)
for x in (-4.2,-1.4,1.4,4.2):
    column('Pearlescent entry colonnade',x,-2.16,.41,4.21,.41,1)
for x in (-2.8,0,2.8):arc('Colonnade voussoir',x,3.92,-2.16,1.03,.49,.67,n=8)
box('Heavy architrave',0,5.21,0,10.58,.44,6.72,1)
box('Turquoise horizontal fascia',0,5.46,0,10.69,.35,6.81,3)
g=[(-5.4,5.81,-3.45),(5.4,5.81,-3.45),(5.4,5.81,3.45),(-5.4,5.81,3.45),(0,7.85,-3.45),(0,7.85,3.45)]
geom('Glazed hipped ceramic roof',g,[(0,3,5,4),(4,5,2,1),(2,5,3),(0,4,1)], [3,20,1,1])
for s in (-1,1):
    for j in range(13):
        z=-3.3+j*.55
        tube('Distinct raised roof shingle seam',[(s*5.40,5.82,z),(s*2.7,6.88,z),(0,7.91,z)],[.035,.035,.035],5,[6],j*.5)
box('Gold roof edge',0,7.88,0,.19,.12,7.1,4)

start('aqueduct')
for x in (-6.6,-2.2,2.2,6.6):
    column('Plinth and fan-shaped aqueduct pier',x,0,0,4.48,.61)
for x in (-4.4,0,4.4):
    arc('Raised aqueduct ring',x,3.72,0,1.51,.59,1.82,n=11)
    arc('Inset sandstone coping',x,3.72,-.99,1.74,.19,.29,n=12)
box('Stone cistern runner',0,5.96,0,15.2,.51,2.28,1)
for z in (-1.09,1.09):
    balusters(-7.3,7.3,6.44,z)
box('Glazed turquoise basin',0,6.43,0,14.64,.09,1.63,3)
for j in range(7):
    x=-6.66+j*2.21
    box('Gilt channel brace',x,6.34,0,.11,.14,2.33,4)

start('garden')
lathe('Stone garden planter with rim moulding',0,0,[(0,1.62,2),(.20,1.77,1),(.31,1.69,4),(.38,1.64,1),(.47,1.61,11)],16, .91)
for i in range(40):
    a=i*2.39996323;r=1.44*math.sqrt((i+.35)/40)
    x=r*math.cos(a);z=.82*r*math.sin(a);h=.69+.49*rng.random()
    tx=x+.08*math.cos(a);tz=z+.08*math.sin(a)
    tube('Lean lavender stem',[(x,.40,z),(tx,.4+h*.9,tz)],[.019,.011],4,[16])
    lathe('Dense whorl of lavender florets',tx,tz,[(.4+h*.72,.053,12),(.42+h*.79,.105,12),(.46+h*.93,.104,13),(.51+h*1.09,.042,14)],5)
    if i%4==0:
        q=.20
        geom('Architectural leaf',[ (x,.51,z),(x+q*math.cos(a),.81,z+q*math.sin(a)),(x+.09,.76,z-.10)],[(0,1,2)],[22])

start('orchard')
lathe('Pearl orchard planter with blue trim',0,0,[(0,1.72,2),(.22,1.84,0),(.34,1.82,4),(.49,1.66,11)],16)
tube('Polished chestnut trunk',[(0,.47,0),(.15,1.74,0),(-.12,2.75,.12),(.35,4,.2),(.42,5,.3)],[.31,.27,.230,.135,.08],9,[17,5])
for j in range(9):
    a=j*2.399963;z=1.86*math.sin(a);x=1.79*math.cos(a);y=3.12+j*.25
    tube('Orchard fork',[(0,y-.81,0),(x*.59,y-.21,z*.57),(x,y+.42,z)],[.09,.07,.040],6,[17,5],j)
    for k in range(3):
        q=a+k*2.09
        cx=x+.64*math.cos(q);cz=z+.62*math.sin(q);cy=y+.40+k*.24
        lathe('Layered airy orchard crown',cx,cz,[(cy-.42,.38,15),(cy,.89,15),(cy+.48,.87,22),(cy+.75,.55,13),(cy+.88,.18,14)],7,.92,a+k)
    for k in range(4):
        t=a+k*1.57;bx=x+.66*math.cos(t);bz=z+.66*math.sin(t)
        lathe('Crocus cluster in bloom',bx,bz,[(y+.56,.15,12),(y+.82,.31,13),(y+.98,.29,14),(y+1.06,.02,14)],5,.94,t)

start('moor')
lathe('Round stepped mooring pier',0,0,[(0,2.18,2),(.20,2.18,0),(.38,1.92,1),(.49,1.91,3)],12)
column('Mooring capstan',0,0,.46,3.33,.79)
lathe('Guiding flame lamp',0,0,[(3.80,.52,5),(4.03,.66,21),(4.74,.54,21),(4.93,.77,4),(5.23,.57,1),(5.62,.054,4)],9)
for i in range(4):
    t=i*R/4
    x=.726*math.cos(t);z=.726*math.sin(t)
    tube('Lantern brace',[(x,3.83,z),(x*.88,4.95,z*.88)],[.050,.042],6,[4])

start('pavilion')
lathe('Octagonal terraced pavilion foundation',0,0,[(0,3.9,2),(.18,3.9,0),(.30,3.62,1),(.46,3.55,3),(.55,3.55,1)],8,1,math.pi/8)
for i in range(8):
    a=(i+.5)*R/8
    column('Octagonal gallery peristyle',2.92*math.cos(a),2.92*math.sin(a),.47,3.86,.40,1)
lathe('Gilded band and ceramic canopy',0,0,[(4.26,3.39,2),(4.51,3.70,1),(4.65,3.70,4),(4.95,3.08,3),
    (5.66,2.22,3),(6.45,.86,6),(6.62,.62,4),(6.98,.40,1),(7.23,.13,21)],24,1,math.pi/8)
for i in range(8):
    a=(i+.5)*R/8
    pts=[(math.cos(a)*r,y,math.sin(a)*r) for r,y in [(3.7,4.68),(3.1,5),(2.21,5.69),(.86,6.47),(.61,6.65)]]
    tube('Bronze rain seams',pts,[.055,.052,.044,.038,.03],6,[4,5])

start('bells')
lathe('Hexagonal belfry platform',0,0,[(0,2.25,2),(.17,2.25,1),(.32,1.88,1),(.52,1.77,3)],6)
for i in range(6):
    a=i*R/6
    column('Long belfry column',1.50*math.cos(a),1.50*math.sin(a),.52,5.4,.25,1)
lathe('Ceramic belfry crown',0,0,[(5.92,1.94,1),(6.12,2.22,4),(6.25,2.02,3),(6.93,1.10,3),(7.60,.46,6),(8.2,.14,21)],12)
lathe('Hanging cast bell',0,0,[(3.17,.82,4),(3.25,.84,4),(3.54,.67,5),(4.28,.48,4),(4.76,.18,4),(5.78,.11,5)],20)
lathe('Bell clapper',0,0,[(2.91,.16,4),(3.11,.22,4),(3.24,.13,5),(3.97,.086,5)],12)

start('airship')
# A strongly sculpted eye-shaped balloon: subtly pointed at the bow and
# fastened to a wave-cut gondola by thick and visibly connected rigging.
length=28
n=24;verts=[]
for j in range(19):
    t=j/18;q=(math.sin(math.pi*t))**.81 if j not in (0,18) else .042
    for i in range(n):
        a=R*i/n;r=q*(1+.025*math.cos(a*12))
        verts.append((math.cos(a)*r*5.25,10.85+math.sin(a)*r*4.44,-length/2+length*t))
faces=[tuple(reversed(range(n)))];mats=[18]
for j in range(18):
    for i in range(n):
        a=j*n+i;b=j*n+(i+1)%n
        faces.append((a,b,b+n,a+n));mats.append([18,18,18,19,18,18,18,20][i%8])
faces.append(tuple(18*n+i for i in range(n)));mats.append(18)
geom('Seamed ivory and rose lifting envelope',verts,faces,mats)
for i in range(0,n,3):
    a=i*R/n
    pts=[]
    for j in range(1,18):
        t=j/18;q=math.sin(math.pi*t)**.81
        pts.append((math.cos(a)*q*5.32,10.85+math.sin(a)*q*4.50,-length/2+length*t))
    tube('Reinforced longitudinal balloon seam',pts,[.034]*len(pts),5,[5],a)
# Bulwarks and simple curves form a proper wooden boat hull with a
# brass nose, bright windows and airship spars rather than a box.
rings=[(-8.9,.26,.84),(-7.8,1.12,.65),(-5.,2.15,.42),(0,2.55,.16),(5.1,2.16,.30),(7.6,1.33,.51),(8.9,.33,.79)]
verts=[(r*math.cos(j*math.pi/7), h+2.35*(1-math.sin(j*math.pi/7)),z) for z,r,h in rings for j in range(8)]
faces=[]
for i in range(len(rings)-1):
    for j in range(7):
        a=i*8+j
        faces.append((a,a+1,a+9,a+8))
    a=i*8
    faces.append((a+7,a,a+8,a+15))
faces.extend((tuple(range(8)),tuple((len(rings)-1)*8+i for i in reversed(range(8)))))
geom('Ribbed varnished airship gondola',verts,faces,[17 if i%8 not in (1,7) else 5 for i in range(len(faces))])
for side in (-1,1):
    tube('Gold gondola sheer rail',[(side*r,2.45+h,z) for z,r,h in rings],[.11]*len(rings),8,[4])
    for z in (-5.6,-3.0,3.2,5.0):
        tube('Load-bearing strut',[(side*1.91,2.20,z),(side*2.57,5.2,z*.91),(side*3.80,8.20,z*.92)],[.062,.042,.034],6,[5])
        box('Warm porthole plate',side*2.23,1.92,z,.20,.43,.69,4)
        box('Lantern glows through window glass',side*2.35,1.97,z,.09,.31,.53,21)
    tube('Tail fin frame',[(0,10.24,13.07),(side*4.55,10.21,17.1),(side*.24,10.20,11.35),(0,10.24,13.07)],[.058]*4,5,[4])
    geom('Cerulean stabilizer sail',[(0,10.25,13.07),(side*4.55,10.25,17.1),(side*.24,10.25,11.35)],[(0,1,2)],[20])
geom('Signal sail',[(0,12.6,10.5),(0,16.3,16.3),(0,9.76,16.3),(0,9.7,12.83)],[(0,1,2,3)],[19])
box('Bridge atop gondola',0,2.51,-4.55,2.03,1.02,3.02,20)
for s in (-1,1):
    box('Bridge bow window',s*.52,2.83,-6.12,.79,.44,.07,21)
lathe('Foremast',0,-7.7,[(0,.19,4),(2.95,.11,5),(4.05,.06,4),(4.22,.025,21)],7)


# Export before prefabs are placed in the render scene. Center X/Z and
# normalize the lowest point to ground so the in-game routing owns grade.
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene['About']='Original Zephyr Crown scenery: weathered pearlescent ruins, levitating isles, terraces, and buoyant ships.'
deps=bpy.context.evaluated_depsgraph_get()
lookup={m.name:i for i,m in enumerate(materials)}
meshes,bounds,meta={},{},{}
for name,items in assets.items():
    verts=[];groups={}
    for obj in items:
        ev=obj.evaluated_get(deps)
        model=ev.to_mesh();model.calc_loop_triangles()
        offset=len(verts)//3
        for vertex in model.vertices:
            p=ev.matrix_world@vertex.co
            verts.extend([round(p.x*1000),round(p.z*1000),round(-p.y*1000)])
        for tri in model.loop_triangles:
            if tri.area<1e-10:continue
            k=lookup[model.materials[tri.material_index].name]
            a,b,c=(offset+i for i in tri.vertices)
            A,B,C=(Vector(verts[i*3:i*3+3]) for i in (a,b,c))
            if (B-A).cross(C-A).length_squared<.5:continue
            groups.setdefault(k,[]).extend((a,b,c))
        ev.to_mesh_clear()
    extent=[f(verts[i::3]) for f in (min,max) for i in range(3)]
    cx,cz=(round((extent[i]+extent[i+3])*.5) for i in (0,2))
    center=[cx,extent[1],cz]
    verts=[x-center[i%3] for i,x in enumerate(verts)]
    box=[(x-center[i%3])*.001 for i,x in enumerate(extent)]
    assert box[1]==0 and max(abs(box[0]+box[3]),abs(box[2]+box[5]))<=.00101
    assert all(min(group)>=0 and max(group)<len(verts)//3 for group in groups.values())
    meshes[name]=[verts,list(groups.items())]
    bounds[name]=box
    meta[name]=dict(vertices=len(verts)//3,triangles=sum(len(g)//3 for g in groups.values()),bounds=box,native_origin_mm=center)
header='// Original Blender Zephyr Crown prefabs; indexed mm, game Y-up. Source art/course/zephyr-crown/sky_kit.py.\n'
with (OUT/'zephyr-crown-meshes.mjs').open('w') as f:
    f.write(header)
    for k,o in [('worldMeshes',meshes),('worldPalette',[[*rgb,slot] for _,rgb,slot in palette]),('worldBounds',bounds)]:
        f.write('export const '+k+'='+json.dumps(o,separators=(',',':'))+';\n')
(OUT/'Zephyr-Crown-Asset-Manifest.json').write_text(json.dumps(meta,indent=2))

# Editable exhibit stands separate from the individual exports.
stage={'island':(23,-15,14),'isle':(43,-11,24),'arch':(-10,0,11),'villa':(-22,0,-3),
       'spire':(-5,0,17),'aqueduct':(6,0,5),'garden':(-10,0,-10),'orchard':(-3,0,-9),
       'moor':(15,0,-7),'pavilion':(6,0,-9),'bells':(19,0,2),'airship':(36,8,0)}
for key,items in assets.items():
    center=meta[key]['native_origin_mm']
    for ob in items:
        ob.location+=v(tuple(stage[key][i]-center[i]*.001 for i in range(3)))

def aim(o,point):
    o.rotation_euler=(v(point)-o.location).to_track_quat('-Z','Y').to_euler()
def lamp(name,kind,color,energy,xyz,point,size=12):
    l=bpy.data.lights.new(name,kind)
    l.color=color;l.energy=energy
    if kind=='AREA':l.size=size
    o=bpy.data.objects.new(name,l);scene.collection.objects.link(o);o.location=v(xyz);aim(o,point)
    return l

bpy.ops.mesh.primitive_plane_add(size=200, location=(0,0,-.05))
o=bpy.context.object;o.name='Blank pearl exhibit stage, not exported';o.data.materials.append(materials[2])
o.scale=(.52,.62,1.)
scene.world.use_nodes=True
scene.world.node_tree.nodes.get('Background').inputs['Color'].default_value=(.51,.60,.78,1)
scene.world.node_tree.nodes.get('Background').inputs['Strength'].default_value=.31
sun=lamp('Warm early sun','SUN',(1.,.84,.69),2.35,(-12,21,-4),(0,2,5));sun.angle=.28
lamp('Cool high sky rim','AREA',(.58,.73,1),2400,(3,19,26),(10,4,0),35)
lamp('Soft cloud fill','AREA',(.76,.80,1),2400,(19,15,-9),(6,3,4),23)
camera=bpy.data.cameras.new('Zephyr Crown scenery exhibit')
camera.type='ORTHO';camera.ortho_scale=82
o=bpy.data.objects.new(camera.name,camera);scene.collection.objects.link(o);o.location=v((-20,43,-74));aim(o,(11,4,4))
scene.camera=o
scene.render.engine='BLENDER_EEVEE_NEXT'
scene.render.resolution_x=1700
scene.render.resolution_y=1120
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.render.filepath=str(OUT/'Zephyr-Crown-Blender-Assets.png')
scene.view_settings.view_transform='AgX'
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'Zephyr-Crown-Assets.blend'))
print(json.dumps(meta,separators=(',',':')),flush=True)
if '--render' in sys.argv:bpy.ops.render.render(write_still=True)
