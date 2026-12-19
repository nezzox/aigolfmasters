"""Original meshes for the Desert Canyon course. Blender 4.5 / Python 3.

    blender -b -t 3 --python art/course/desert-canyon/model.py -- desert-canyon-meshes.mjs EDITABLE.blend

Local coordinate convention: X width, Y altitude, Z depth. All dimensions in metres.
"""
import json
import math
import random
import sys
from pathlib import Path
import bpy
from mathutils import Vector

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
TAU = math.tau
PALETTES = [
    ('Saguaro | wax highlights', (.37,.56,.27), 8),
    ('Saguaro | warm stems', (.27,.44,.21), 8),
    ('Saguaro | rib shadow', (.19,.33,.17), 8),
    ('Saguaro | dry scars', (.39,.40,.23), 8),
    ('Barrel | young flutes', (.49,.60,.25), 8),
    ('Barrel | dark grooves', (.31,.42,.18), 8),
    ('Desert plant | tawny spines', (.76,.63,.40), 8),
    ('Barrel | pale anthers', (.99,.75,.19), 8),
    ('Barrel | orange florets', (.93,.42,.13), 8),
    ('Agave | blue-green wax', (.28,.50,.46), 8),
    ('Agave | desaturated midrib', (.52,.66,.48), 8),
    ('Agave | cool undersides', (.18,.36,.33), 8),
    ('Yucca | dry blades', (.55,.53,.27), 8),
    ('Yucca | pale tepals', (.93,.84,.60), 8),
    ('Sandstone | apricot crossbeds', (.77,.43,.255), 5),
    ('Sandstone | pale buff beds', (.86,.64,.41), 5),
    ('Sandstone | shadow rust', (.49,.25,.16), 5),
    ('Sandstone | ferric red beds', (.64,.315,.195), 5),
    ('Sandstone | carbonate streaks', (.80,.59,.395), 5),
    ('Sandstone | varnished cap', (.41,.25,.19), 5),
    ('Sandstone | chipped crust', (.70,.46,.30), 5),
    ('Sandstone | raw fracture', (.88,.54,.30), 5),
]
materials = []
for name, rgb, kind in PALETTES:
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*rgb,1)
    mat['golf_material_id']=kind
    materials.append(mat)
stems = [0,1,2,3]
beds = [16,17,14,18,17,21,14,15,20,19,17,18,21]

class Kit:
    def __init__(self,group,number,name):
        self.group = group
        self.number = number
        self.name = name
        self.verts = []
        self.faces = []
        self.paints = []
        self.rng = random.Random(85111+1139*number+sum(map(ord,group))*17)

    def push(self, xyz):
        self.verts.append(tuple(xyz))
        return len(self.verts)-1

    def face(self, vs, paint):
        self.faces.append(tuple(vs))
        self.paints.append(paint)

    def band(self, a, b, ink, phase=0):
        for j in range(len(a)):
            k=(j+1)%len(a)
            col=ink(j) if callable(ink) else ink
            if (j+phase)%6==0:
                self.face((a[j],a[k],b[j]),col)
                self.face((a[k],b[k],b[j]),col)
            else:
                self.face((a[j],a[k],b[k],b[j]),col)

    def fan(self, ring, p, paint, invert=False):
        at=self.push(p)
        for j,k in enumerate(ring):
            face=(at,k,ring[(j+1)%len(ring)])
            self.face(face[::-1] if invert else face,paint)

    def object(self):
        mesh=bpy.data.meshes.new(self.name+' · baked topology')
        mesh.from_pydata([(x,-z,y) for x,y,z in self.verts], [], self.faces)
        mesh.update()
        for mat in materials:mesh.materials.append(mat)
        for f,col in zip(mesh.polygons,self.paints):f.material_index=col
        obj=bpy.data.objects.new(self.name,mesh)
        col=bpy.data.collections.get(self.group)
        if not col:
            col=bpy.data.collections.new(self.group)
            bpy.context.scene.collection.children.link(col)
        col.objects.link(obj)
        obj['artist_note']='Purpose-built for this golf course; dimensions in metres.'
        return obj

    def export(self, obj):
        mesh=obj.data
        mesh.calc_loop_triangles()
        coords=[round(a*1000) for v in mesh.vertices for a in (v.co.x,v.co.z,-v.co.y)]
        groups={}
        for t in mesh.loop_triangles:
            groups.setdefault(t.material_index,[]).extend(t.vertices)
        return [coords,[[i,faces] for i,faces in groups.items()]]

def tube(kit, controls, radii, phase, N, paint, depth=.96, ribs=.0):
    """Eccentric section rings follow a 3D tangent, supporting both cactus elbows
    and eroded arches. Vary radius within and between rings to avoid cylinders."""
    centers=[Vector(p) for p in controls]
    rings=[]
    for i,c in enumerate(centers):
        t=(centers[min(i+1,len(centers)-1)]-centers[max(0,i-1)]).normalized()
        # Z is the approximate binormal, keeping equivalent ribs aligned
        # through curved branches. Offsets also prevent identical silhouettes.
        u=t.cross(Vector((0,0,1))).normalized()
        v=u.cross(t)
        ring=[]
        for j in range(N):
            a=j*TAU/N+phase
            r=radii[i]*(1+(ribs if j%2==0 else -.56*ribs)+.024*math.sin(3*a+phase))
            ring.append(kit.push(c+math.cos(a)*u*r+math.sin(a)*v*r*depth))
        if i:
            kit.band(rings[-1],ring,lambda j:paint(i,j),phase=i)
        rings.append(ring)
    kit.fan(rings[0],centers[0],paint(0,0),True)
    kit.fan(rings[-1],centers[-1],paint(len(centers)-1,0))
    return rings

def cone(kit, a, b, r, color, sides=6):
    aa,bb=Vector(a),Vector(b)
    axis=(bb-aa).normalized()
    u=axis.cross(Vector((0,0,1) if abs(axis.z)<.88 else (0,1,0))).normalized()
    v=axis.cross(u)
    ring=[kit.push(aa+r*(u*math.cos(j*TAU/sides)+v*math.sin(j*TAU/sides))) for j in range(sides)]
    kit.fan(ring,bb,color)

def saguaro(kit, low=False):
    rng=kit.rng
    H=[5.55,4.35,6.20][kit.number]
    N=12 if low else 24
    c=[(.019,-.57,-.024),(.005,.16,0),(.04,.79,.01),(.09,H*.53,-.075),
       (.14,H*.82,-.10),(.10,H-.13,-.09),(.11,H-.026,-.07),(.12,H,-.065)]
    ribs=tube(kit,c,[.32,.34,.31,.287,.277,.23,.145,.065],.02,N,
              lambda i,j: [0,1,2,2][j%4] if i>1 else ([1,3,2,3][j%4]),ribs=.14)
    directions=[(1,.15),(-.85,-.37),(.33,.90)]
    for j in range([2,1,3][kit.number]):
        sx,sz=directions[(j+kit.number)%3]
        y=H*(.31+j*.108)+rng.uniform(-.13,.14)
        a=.76+j*.13+rng.random()*.25
        rise=H*(.23+j*.025)+rng.uniform(.22,.75)
        points=[(.070+sx*.13,y,-.035+sz*.13),(.075+sx*.47,y+.015,sz*.47),
            (.084+sx*a*.91,y+.19,sz*a*.93),(.084+sx*a,y+.51,sz*a),
            (.096+sx*a,y+rise-.22,sz*a),(.104+sx*(a-.026),y+rise-.058,sz*a),
            (.10+sx*(a-.035),y+rise,sz*a)]
        tube(kit,points,[.233,.226,.219,.209,.198,.145,.063],j*.45,N if not low else 10,
             lambda i,k:[0,1,2,2][k%4],ribs=.11)
    if not low:
        for i,k in [(2,0),(2,8),(3,3),(3,16),(4,7),(4,20),(5,0),(5,11)]:
            p=Vector(kit.verts[ribs[i][k]]);a=(p-Vector(c[i])).normalized()
            cone(kit,p,p+a*.112+Vector((0,.026,0)),.019,6,4)
        # Small dead pads on a stem read as aging, not candy highlights.
        for i in [2,3,4]:
            j=(kit.number*3+i*5)%N
            a,b=Vector(kit.verts[ribs[i][j]]),Vector(kit.verts[ribs[i+1][(j+1)%N]])
            mid=a.lerp(b,.40);axis=(mid-Vector(c[i])).normalized()
            p=mid+axis*.011;u=Vector((.021,.096,.014));v=axis.cross(u)*.34
            kit.face([kit.push(q) for q in [p-u-v,p+u-v,p+u+v,p-u+v]],3)

def barrel(kit, low=False):
    H=[.69,.99,.58][kit.number];R=[.51,.64,.44][kit.number];N=16 if low else 28
    roots=[-.17,.04,H*.31,H*.61,H*.84,H*.97,H]
    rad=[.76*R,.84*R,R,.96*R,.73*R,.40*R,.15*R]
    rings=tube(kit,[(0,y,0) for y in roots],rad,kit.number*.36,N,lambda i,j:4 if j%2==0 else 5,depth=.91,ribs=.19)
    if low:return
    for i in range(2,6):
        for j in range((i%2)*2,N,4):
            x,y,z=kit.verts[rings[i][j]]
            axis=Vector((x,.2,z)).normalized()
            cone(kit,(x,y,z),Vector((x,y,z))+axis*(.12+.05*(i%2)),.020,6,4)
    if kit.number!=1:
        for j in range(5+kit.number):
            t=j*2.39
            x,z=.16*math.cos(t),.16*math.sin(t)
            c=(x,H-.022,z)
            cone(kit,c,(x,H+.115,z),.084,8,7)
            for k in range(5):
                a=k*TAU/5+t
                cone(kit,(x,H+.022,z),(x+.081*math.cos(a),H+.07,z+.075*math.sin(a)),.046,7,5)

def yucca(kit, low=False):
    rng=kit.rng
    N=(13 if low else 23) if kit.number!=2 else (10 if low else 17)
    spin=rng.uniform(0,TAU)
    for j in range(N):
        a=j*2.39996323+spin
        outward=Vector((math.cos(a),0,math.sin(a)))
        perpendicular=Vector((-math.sin(a),0,math.cos(a)))
        row=j/N
        reach=(1.03 if kit.number!=2 else 1.24)*(1-.70*row)*rng.uniform(.86,1.12)
        top=(.65+row*.64)*rng.uniform(.83,1.12)
        wide=(.147 if kit.number==0 else .111 if kit.number==1 else .081)*(1-.58*row)*rng.uniform(.82,1.19)
        distort=rng.uniform(-.16,.16)
        rows=[]
        for i,t in enumerate([0,.27,.54,.81,1] if low else [0,.16,.34,.54,.73,.88,1]):
            base=Vector((0,-.077+top*(1.70*t-.77*t*t)*(1-.32*(1-row)*t),0))+outward*(reach*t)+perpendicular*(distort*t*t)
            R=wide*([.87,1.0,.95,.62,.034][i] if low else [.67,.91,1,.97,.72,.44,.027][i])
            ridge=Vector((0,R*.34,0))
            rows.append([kit.push(base-perpendicular*R),kit.push(base+ridge),kit.push(base+perpendicular*R),kit.push(base-ridge*.51)])
        for k in range(1,len(rows)):
            A,B=rows[k-1],rows[k]
            kit.face((A[0],A[1],B[1],B[0]),9 if j%3 else 10)
            kit.face((A[1],A[2],B[2],B[1]),9 if k%3 else 10)
            kit.face((A[3],A[0],B[0],B[3]),11 if j%4 else 12)
            kit.face((A[2],A[3],B[3],B[2]),11 if j%5 else 12)
    if kit.number==2:
        for j in range(1 if low else 3):
            x=(j-1)*.14;z=-.05+j*.10
            a=(x,-.045,z);b=(x-.08,1.83-j*.16,z+.13)
            cone(kit,a,b,.032,12,5)
            if not low:
                for k in range(5):
                    ang=k*2.7+j
                    c=(b[0]+math.cos(ang)*.076,b[1]-.02-k*.13,b[2]+math.sin(ang)*.070)
                    cone(kit,c,(c[0]+math.cos(ang)*.085,c[1]+.137,c[2]+math.sin(ang)*.086),.047,13,5)

def strata(kit, radius, profile, height, Z=.78, base=(0,0,0), collapsed=False, phase=0.0, strata_palette=beds):
    """Solid rock with actual bedding corners and worn erosion profiles. The
    colour contrasts follow horizontal deposits, with crossbeds in the face."""
    bx,by,bz=base
    rng=kit.rng
    N=12 if collapsed else 20
    a=[j*TAU/N+phase+rng.uniform(-.036,.036) for j in range(N)]
    jitt=[rng.uniform(.86,1.18) for j in range(N)]
    rings=[]
    for i,(h,reach) in enumerate(profile):
        move=radius*(.07*math.sin(4.1*h+phase)+.101*h)
        skew=height*min(.05,.022*h)
        r=radius*reach
        rings.append([kit.push((bx+move+math.cos(t)*r*jitt[j]*(1+.07*math.cos(t*3+i*.3)),
          by+h*height+skew*(.58*math.sin(t*2+phase)+.33*math.sin(t*5-i*.45)+rng.uniform(-.36,.36)),
          bz-.05*radius*h+math.sin(t)*r*jitt[j]*Z*(1+.07*math.sin(t*4-i*.2)))) for j,t in enumerate(a)])
        col=strata_palette[(i+kit.number)%len(strata_palette)]
        if i:
            kit.band(rings[-2],rings[-1],lambda j: (20 if (j+i)%11==1 and h>.62 else 16 if (j-i)%21==2 else col),phase=i)
    kit.fan(rings[-1],(bx+radius*.12,by+profile[-1][0]*height+height*.025,bz+.072*radius),strata_palette[-1])
    kit.fan(rings[0],(bx,by+profile[0][0]*height,bz),16,True)
    return rings

def mesa(kit, low=False):
    H=[10.9,13.4,8.75][kit.number];R=[12.3,9.55,13.14][kit.number]
    prof=[(-.19,.97),(.03,1.03),(.13,1.01),(.21,.986),(.27,.93),(.36,.936),(.41,.90),(.46,.867),(.57,.866),
          (.61,.825),(.75,.816),(.79,.768),(.86,.727),(.90,.73),(.98,.633),(1,.602)]
    if low:prof=prof[::2]+[(1,.602)]
    strata(kit,R,prof,H,Z=.67+kit.number*.07,collapsed=low,phase=.7+kit.number*.5)
    if not low:
        for j in range(3):
            t=j*2.6
            strata(kit,R*.22,[(-.16,1.29),(.1,1.08),(.35,.91),(.66,.8),(.96,.41)],H*.25,
                Z=.71,base=(math.cos(t)*R*.77,-.32,math.sin(t)*R*.58),collapsed=True,phase=t)

def spire(kit, low=False):
    R=[2.19,2.52,1.92][kit.number];H=[9.4,10.6,7.8][kit.number]
    prof=[(-.25,1.22),(.015,1.08),(.14,.84),(.27,.68),(.35,.65),(.46,.61),
          (.56,.57),(.67,.54),(.73,.70),(.79,.80),(.84,.84),(.90,.73),(.94,.58),(1.,.34)]
    if kit.number==1:prof=[(h,u*(1+.18*math.sin(i*1.1))) for i,(h,u) in enumerate(prof)]
    if low:prof=prof[::2]+[(1,.34)]
    strata(kit,R,prof,H,Z=.87,collapsed=low,phase=kit.number*.6)

def arch(kit, low=False):
    X=[6.5,7.7][kit.number];H=[8.45,9.51][kit.number]
    coords=[
        (-X,-1.7,-.63),(-X*.91,1.41,-.49),(-X*.79,3.8,-.34),(-X*.65,5.60,-.12),(-X*.50,H*.88,.06),
        (-X*.16,H*.997,.30),(X*.16,H*.925,.36),(X*.42,H*.824,.33),(X*.59,H*.68,.40),
        (X*.73,4.21,.17),(X*.79,1.72,.05),(X*.80,-1.5,-.10)
    ]
    radii=[2.02,1.72,1.38,1.23,1.26,1.38,1.19,1.12,1.37,1.34,1.68,1.91]
    # Stone colour follows each face's altitude, preserving horizontal
    # sediment bands through the top instead of colouring around the hole.
    N=8 if low else 14
    def stone(i,j):
        q=coords[i][1]
        a=j*TAU/N
        v=q+1.24*math.sin(a)+.21*math.cos(i*.9+j)
        ink=math.floor((1.1*v+.19*math.sin(.75*j+i))%7)
        return [14,17,18,15,20,14,16][ink]
    tube(kit,coords,radii,phase=.16,N=N,paint=stone,depth=1.30,ribs=.15)
    for x,z,S in [(-X*.95,-.64,1),(X*.81,.21,.94)]:
        strata(kit,2.48*S,[(-.35,1.19),(.03,1.15),(.20,1),(.43,.88),(.53,.87),(.74,.67),(1,.48)],
              3.32*S,Z=.81,base=(x,.0,z),collapsed=True,phase=.8+kit.number)
    if not low:
        strata(kit,1.10,[(-.10,1.25),(.16,1.07),(.41,.93),(.87,.64),(1,.43)],1.32,
             Z=.85,base=(-X-.93,-.03,1.64),collapsed=True)

def slab(kit, low=False):
    strata(kit,[1.78,1.31,1.48][kit.number],[(-.35,.90),(-.04,1.03),(.16,1.09),(.38,.93),(.48,.88),
      (.59,.84),(.73,.70),(.82,.63),(1.,.41)],[1.11,1.45,.82][kit.number],Z=[.67,.51,.89][kit.number],
      collapsed=True,phase=kit.number*1.1,strata_palette=[16,17,20,15,17,18,16,19,21])

results={}
groups=[('saguaro',saguaro,3),('barrel',barrel,3),('yucca',yucca,3),('spire',spire,3),('mesa',mesa,3),('arch',arch,2),('slab',slab,3)]
for index,(group,builder,count) in enumerate(groups):
    variants=[]
    for i in range(count):
        lods=[]
        for low in [False,True]:
            if group=='slab' and low:
                lods.append(lods[0])
                continue
            name=f'{group.title()} {i+1} {("· light silhouette" if low else "· detail")}'
            kit=Kit(group,i,name)
            builder(kit,low)
            assert all(math.isfinite(x) for v in kit.verts for x in v)
            obj=kit.object()
            lods.append(kit.export(obj))
            # Order the editable .blend as a labelled kit instead of stacking
            # all meshes at the origin. Runtime exports precede the layout.
            obj.location.x=index*36+i*9
            obj.location.y=10 if low else -18
            print(name,len(kit.verts),len(obj.data.loop_triangles))
        variants.append(lods)
    results[group]=variants

args=sys.argv[sys.argv.index('--')+1:]
out=Path(args[0]);out.parent.mkdir(parents=True,exist_ok=True)
text='// Generated with Blender by art/course/desert-canyon/model.py. Vertices in millimetres.\n'
text+='export const desertPalette='+json.dumps([[*rgb,M] for _,rgb,M in PALETTES],separators=(',',':'))+';\n'
text+='export const desertMeshes='+json.dumps(results,separators=(',',':'))+';\n'
out.write_text(text)
if len(args)>1:
    scene=bpy.context.scene
    scene.unit_settings.system='METRIC'
    scene['Description']='Original saguaro, barrel, agave, yucca and sedimentary rock kit for Canyon Golf.'
    bpy.ops.wm.save_as_mainfile(filepath=args[1],compress=True)
