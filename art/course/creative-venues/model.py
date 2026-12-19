"""Generate the original arena and polar scene meshes in Blender 4.5.
blender -b -t 3 --python art/course/creative-venues/model.py -- OUTPUT_JS OUTPUT_BLEND
Static material assignments are adapted to the game's illustrated renderer.
"""
import bpy
import json
import math
import random
import sys
from pathlib import Path
from mathutils import Vector

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
meshes = {}
colls = {}
palette = []
MAT = {}
def color(name, rgb, kind):
    material = bpy.data.materials.new(name)
    material.diffuse_color = (*rgb, 1)
    material["renderer"] = kind
    material["palette"] = len(palette)
    palette.append([*rgb, kind])
    MAT[name] = material

color('Tall rib steel', (.27,.34,.43), 9)
color('Blue enamel', (.18,.27,.39), 8)
color('Warm zinc', (.56,.55,.49), 9)
color('Panel midnight', (.14,.21,.31), 8)
color('Panel blue', (.21,.30,.40), 8)
color('Charcoal', (.081,.111,.160), 8)
color('Safety tangerine', (.99,.56,.14), 8)
color('Worn concrete', (.47,.49,.52), 5)
color('Opal LEDs', (.72,.90,1), 24)
color('Amber LEDs', (.96,.57,.27), 24)
color('Display glass', (.046,.15,.25), 41)
color('Signal turquoise', (.27,.89,.92), 24)
color('Display white', (.91,.98,1), 24)
color('Display background', (.055,.15,.28), 8)
color('Frost face', (.77,.93,.97), 42)
color('Glacier turquoise', (.37,.73,.92), 42)
color('Glacier blue', (.26,.53,.73), 42)
color('Fresh snow', (.91,.97,.99), 43)
color('Snow block edges', (.72,.84,.92), 43)
color('Snow block seams', (.49,.65,.79), 43)
color('Moss blue scarf', (.055,.31,.50), 8)
color('Scarlet wool', (.66,.075,.15), 8)
color('Carrot', (.97,.35,.095), 8)
color('Twig', (.31,.20,.17), 5)

group='arena_bay'
def add(obj,name):
    if group not in colls:
        colls[group] = bpy.data.collections.new(group)
        bpy.context.scene.collection.children.link(colls[group])
    coll=colls[group]
    for current in list(obj.users_collection):
        current.objects.unlink(obj)
    coll.objects.link(obj)
    obj.data.materials.append(MAT[name])
    meshes.setdefault(group,[]).append(obj)

def gp(p):
    # Right-handed rotation between Blender Z-up and the game's Y-up.
    return Vector((p[0],-p[2],p[1]))

def face_mesh(vertices,faces,name):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata([gp(p) for p in vertices],[],faces)
    mesh.update()
    obj=bpy.data.objects.new(name,mesh)
    add(obj,name)
    return obj

def block(x,y,z,w,h,d,name,bevel=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=gp((x,y,z)))
    obj=bpy.context.object
    obj.dimensions=(w,d,h)
    if bevel:
        bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
        mod=obj.modifiers.new('Manufactured edge radius','BEVEL')
        mod.width=bevel
        mod.segments=1
    add(obj,name)
    return obj

def beam(a,b,w,d,name,bevel=0):
    A,B=gp(a),gp(b)
    bpy.ops.mesh.primitive_cube_add(size=1,location=(A+B)*.5)
    obj=bpy.context.object
    obj.rotation_mode='QUATERNION'
    obj.rotation_quaternion=(B-A).to_track_quat('Z','Y')
    obj.dimensions=(w,d,(B-A).length)
    if bevel:
        bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
        mod=obj.modifiers.new('Rolled edge','BEVEL');mod.width=bevel;mod.segments=1
    add(obj,name)

def ico(x,y,z,rx,ry,rz,name,detail=2):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=detail,radius=1,location=gp((x,y,z)))
    obj=bpy.context.object
    obj.scale=(rx,rz,ry)
    add(obj,name)
    return obj

def cylinder(a,b,base,tip,name,segments=12):
    A,B=gp(a),gp(b)
    bpy.ops.mesh.primitive_cone_add(vertices=segments,radius1=base,radius2=tip,depth=(B-A).length,location=(A+B)*.5)
    obj=bpy.context.object
    obj.rotation_mode='QUATERNION'
    obj.rotation_quaternion=(B-A).to_track_quat('Z','Y')
    add(obj,name)

def lettering(body,x,y,z,size,name):
    data=bpy.data.curves.new(body,'FONT')
    data.body=body
    data.align_x='CENTER'
    data.align_y='CENTER'
    data.size=size
    data.resolution_u=3
    obj=bpy.data.objects.new(body,data)
    obj.location=gp((x,y,z))
    obj.rotation_euler=(math.pi/2,0,0)
    add(obj,name)

# The 26 m repeating section is an actual clear-span roof. No roof posts
# or screens protrude over the playable routing.
def roof(x):
    return 66+21*(1-(abs(x)/60)**2)

for s in [-1,1]:
    # Seamed bulkhead panels, exposed steel posts, railings and utility lighting.
    for j in range(6):
        z=2.16+j*4.333
        for y,h,mat in [(3.5,15,'Worn concrete'),(23,23,'Panel midnight'),(47,25,'Panel blue'),(62,8,'Panel midnight')]:
            block(s*60.1,y,z,.26,h,4.28,mat)
    for x in [s*59.4,s*56.1]:
        beam((x,-6,0),(x,66,0),.78,1.1,'Tall rib steel',.05)
    for j in range(7):
        y=j*8+9
        beam((s*59.3,y,0),(s*56.1,y+7,0),.27,.26,'Warm zinc')
    for y in [4.6,13.2,39,58.4]:
        block(s*59.24,y,13,.44,.38,26,'Blue enamel')
    for y in [2,17]:
        block(s*58.9,y,13,.19,.26,25.9,'Safety tangerine')
        for z in [3.4,11.3,19.1]:
            block(s*58.65,y-.21,z,.28,.59,2.1,'Charcoal')
    for z in [3.3,9.8,16.3,22.7]:
        block(s*58.9,22,z,.23,.44,2.1,'Amber LEDs')
    for y in [21,40,59]:
        block(s*57.78,y,0,2.7,.74,2.1,'Warm zinc',.045)
for j in range(16):
    x=-60+j*7.5
    x2=x+7.5
    y,y2=roof(x),roof(x2)
    face_mesh([(x,y,0),(x2,y2,0),(x2,y2,26),(x,y,26)],[(0,1,2,3),(3,2,1,0)],'Panel blue' if j%4 else 'Panel midnight')
    beam((x,y-1.6,0),(x2,y2-1.6,0),.88,1.22,'Tall rib steel')
    beam((x,y-4.8,0),(x2,y2-4.8,0),.52,.68,'Warm zinc')
    beam((x,y-4.8,0),(x2,y2-1.6,0),.28,.32,'Tall rib steel')
    if j%2==0:
        X=x+3.75
        block(X,roof(X)-2.4,13,.80,.36,20,'Charcoal')
        block(X,roof(X)-2.64,13,.57,.18,19.1,'Opal LEDs' if j%4==0 else 'Amber LEDs')
    block(x,y-1.12,13,.21,.27,26,'Blue enamel')

group='arena_bulkhead'
for j in range(16):
    x=-60+7.5*j
    x2=x+7.5
    # Corrugated hangar end wall, in long steel sections.
    face_mesh([(x,-9,0),(x2,-9,0),(x2,roof(x2),0),(x,roof(x),0)],[(0,1,2,3),(3,2,1,0)],'Panel blue' if j%2 else 'Panel midnight')
    beam((x,-5,-.28),(x,roof(x)-.3,-.28),.53,.81,'Tall rib steel')
for y in [10,23,37,52]:
    block(0,y,-.4,119,.7,.62,'Warm zinc')
for s in [-1,1]:
    block(s*20,13,-.9,22,25,.7,'Charcoal')
    for y in range(2,25,2):
        block(s*20,y,-1.31,20.8,.56,.40,'Tall rib steel')
    block(s*20,26,-1.37,22,.50,.40,'Safety tangerine')
    for x in [s*9,s*31]:
        block(x,13,-1.42,.51,25,.51,'Safety tangerine')
block(0,51,-1,36,9,.61,'Charcoal')
lettering('SKYFOUNDRY',0,51,-1.34,5.1,'Display white')
lettering('CHAMPIONSHIP HANGARS',0,46,-1.34,2.1,'Signal turquoise')

def billboard(name):
    for x in [-12.9,12.9]:
        block(x,5,.79,1.24,10.6,1.37,'Tall rib steel',.09)
        block(x,.23,.58,2.45,.46,2.87,'Worn concrete',.07)
        block(x,5.17,-.02,.16,9.3,.13,'Safety tangerine')
    block(0,9,.40,29,15.2,.76,'Charcoal',.15)
    block(0,9,-.08,27.68,13.86,.24,'Tall rib steel',.13)
    for y in [2.4,15.6]:
        block(0,y,-.30,27.4,.15,.10,'Signal turquoise')
    block(0,9,-.33,26.8,12.87,.07,name)

group='arena_promo'
billboard('Display background')
# Artwork is original geometry: fleet silhouettes, helmed wheelhouse,
# rough waves and a warm horizon, not a third-party image/banner.
for j,(x,y) in enumerate([(-1.6,4.1),(5,5.2),(8.2,6.1),(-7,6.9)]):
    coords=[(x-11,y,-.44-j*.008),(x-3,y+.21,-.44-j*.008),(x+2,y-.51,-.44-j*.008),(x+6,y+.21,-.44-j*.008),(x+10,y-.45,-.44-j*.008)]
    coords=[(max(-13.3,min(13.3,u)),v,z) for u,v,z in coords]
    face_mesh(coords+[(coords[-1][0],2.65,coords[-1][2]),(coords[0][0],2.65,coords[0][2])],[tuple(range(7))],
              ['Panel blue','Blue enamel','Charcoal','Panel midnight'][j])
face_mesh([(-11,6.9,-.55),(-7,5.5,-.55),(3.8,5.5,-.55),(10.8,7.36,-.55),(10.6,7.81,-.55),(5.5,7.44,-.55),(-11.1,7.42,-.55)],[(0,1,2,3,4,5,6)],'Worn concrete')
block(-3.1,8.35,-.61,7.3,1.72,.05,'Display white')
block(-3.7,9.56,-.63,3.8,.68,.05,'Blue enamel')
for j in range(5):block(-6+j*1.14,8.68,-.65,.71,.46,.05,'Amber LEDs')
beam((-2.0,9.52,-.65),(-2.0,10.3,-.65),.14,.11,'Display white')
lettering('DANGEROUS WATERS',0,12.22,-.49,2.38,'Display white')
lettering('WORK THE BERING SEA',0,3.83,-.61,1.16,'Signal turquoise')

group='arena_live'
billboard('Display background')
# Rectangle is the exact screen-relative frame used by the game for live
# positions. Static face art and live data are separate meshes.
block(0,8.87,-.44,25.1,8.1,.05,'Display glass')
lettering('LIVE  /  SHOT TRACKER',0,14.01,-.48,1.65,'Display white')
lettering('PLAYER POSITIONS     ·     BALL TRACK',0,3.49,-.50,.81,'Signal turquoise')

# Segmented igloo masonry with recessed panel edges and an arched entrance.
group='polar_igloo'
baseR=2.72
stacks=8
N=20
rnd=random.Random(9217)
for layer in range(stacks):
    t0,t1=(layer+.08)*math.pi/(2*stacks),(layer+.94)*math.pi/(2*stacks)
    for j in range(N-2*(layer//3)):
        n=N-2*(layer//3)
        a,b=((j+.05+.5*(layer%2))/n*math.tau,(j+.95+.5*(layer%2))/n*math.tau)
        angle=(a+b)*.5
        if layer<3 and abs((angle+math.pi)%math.tau-math.pi)<.35:continue
        radial=.94+rnd.random()*.11
        def at(t,q,r):
            return (math.cos(t)*math.sin(q)*r,-.15+math.sin(t)*r*.86,-math.cos(t)*math.cos(q)*r)
        R=baseR*radial
        outer=[at(t0,a,R),at(t0,b,R),at(t1,b,R),at(t1,a,R)]
        inner=[at(t0,a,R-.21),at(t0,b,R-.21),at(t1,b,R-.21),at(t1,a,R-.21)]
        face_mesh(outer+inner,[(0,1,2,3),(4,7,6,5),(0,4,5,1),(3,2,6,7),(0,3,7,4),(1,5,6,2)],'Fresh snow' if j%4 else 'Snow block edges')
for j in range(12):
    a,b=(j+.06)*math.pi/12,(j+.94)*math.pi/12
    R,r=1.09,.79
    def at(t,u,z):return (math.cos(t)*u,math.sin(t)*u+.28,z)
    coords=[at(t,u,z) for z in [-3.34,-2.16] for u,t in [(R,a),(R,b),(r,b),(r,a)]]
    face_mesh(coords,[(0,1,2,3),(4,7,6,5),(0,4,5,1),(3,2,6,7),(0,3,7,4),(1,5,6,2)],'Fresh snow' if j%2 else 'Snow block edges')
block(0,.29,-2.76,2.16,.60,1.17,'Snow block edges',.11)
ico(0,.80,-2.07,.72,.69,.19,'Charcoal')
block(0,-.08,0,5.72,.36,5.60,'Fresh snow',.16)
block(-1.8,.23,-2.32,.37,.52,.33,'Blue enamel',.05)
block(-1.8,.32,-2.53,.24,.31,.09,'Amber LEDs',.04)
# Three snowballs, knit scarf and pompom hat; coal, gloves and asymmetric branches.
group='polar_snowman'
for x,y,z,r in [(0,.72,0,.79),(.03,1.55,-.03,.60),(-.035,2.28,-.02,.46)]:
    ico(x,y,z,r,r*.94,r*.96,'Fresh snow',3)
for j in range(3):
    ico(.02-.04*j,.99+j*.19,-.49-.03*j,.071,.073,.06,'Charcoal')
for s in [-1,1]:
    ico(s*.151-.025,2.34,-.404,.058,.068,.060,'Charcoal')
    beam((s*.44,1.63,.02),(s*1.07,1.98,-.10),.063,.059,'Twig')
    for j in range(3):
        beam((s*.99,1.935,-.085),(s*(1.16-j*.09),2.13+(j%2)*.07,-.19+.13*j),.027,.023,'Twig')
    ico(s*.65,1.75,.004,.14,.12,.13,'Moss blue scarf')
cylinder((-.026,2.24,-.41),(-.061,2.217,-.78),.106,.013,'Carrot')
for j in range(5):
    x=(j-2)*.068
    ico(x-.025,2.097+.024*abs(j-2),-.471+abs(j-2)*.014,.028,.024,.021,'Charcoal',1)
cylinder((0,1.914,0),(0,2.04,0),.46,.449,'Scarlet wool',24)
beam((.302,1.985,-.32),(.45,1.56,-.45),.23,.077,'Scarlet wool')
beam((.434,1.59,-.48),(.553,1.47,-.55),.20,.074,'Moss blue scarf')
cylinder((-.03,2.62,-.015),(-.05,2.72,-.03),.45,.395,'Moss blue scarf',24)
ico(-.066,2.776,-.037,.338,.24,.31,'Moss blue scarf',2)
ico(-.083,3.011,-.077,.123,.123,.12,'Fresh snow',2)

group='polar_crystals'
for j in range(8):
    theta=j*2.39
    r=.01+.29*j
    x,z=math.sin(theta)*r,math.cos(theta)*r
    H=1.55+rnd.random()*2.9
    cylinder((x,-.18,z),(x+.64*math.sin(theta),H-.61,z+.64*math.cos(theta)),.14+rnd.random()*.31,.11+rnd.random()*.16,['Glacier turquoise','Frost face','Glacier blue'][j%3],6)
    cylinder((x+.64*math.sin(theta),H-.61,z+.64*math.cos(theta)),(x+.95*math.sin(theta),H,z+.95*math.cos(theta)),.23,.012,'Frost face',6)
ico(0,.09,0,2.3,.51,2.18,'Snow block edges')

group='polar_marker'
for x in [-.54,.54]:
    cylinder((x,-.2,0),(x,1.74,0),.096,.092,'Twig',10)
    ico(x,1.79,0,.136,.14,.14,'Amber LEDs',2)
block(0,1.5,0,1.46,.54,.27,'Moss blue scarf',.06)
block(0,1.49,-.17,1.22,.07,.07,'Opal LEDs',.025)

group='polar_icefield'
for j in range(9):
    x=(j%3-1)*6.1+rnd.uniform(-1.5,1.5)
    z=(j//3-1)*6.1+rnd.uniform(-1.7,1.7)
    R=rnd.uniform(4.0,7.7)
    h=rnd.uniform(2.8,8.1)
    points=[]
    for level in range(4):
        for k in range(7):
            a=k*math.tau/7+j*3
            f=[1.0,.91,.71,.24][level]*(.89+rnd.random()*.20)*R
            points.append((x+math.cos(a)*f+.39*level,-.80+level*(h/3)*(.83+rnd.random()*.35),z+math.sin(a)*f*.60))
    for level in range(3):
        for k in range(7):
            faces=[points[level*7+k],points[level*7+(k+1)%7],points[(level+1)*7+(k+1)%7],points[(level+1)*7+k]]
            face_mesh(faces,[(0,1,2,3)],['Glacier turquoise','Glacier blue','Frost face'][level])
    face_mesh(points[21:],[(0,1,2,3,4,5,6)],'Fresh snow')
    ico(x,.27,z,6.5,.7,4.1,'Fresh snow',2)

def packed(objects):
    """Deduplicate positions; group triangles by palette index."""
    verts={}
    ordered=[]
    faces={}
    dg=bpy.context.evaluated_depsgraph_get()
    for obj in objects:
        evaluated=obj.evaluated_get(dg)
        mesh=evaluated.to_mesh()
        mesh.calc_loop_triangles()
        indices=[]
        for v in mesh.vertices:
            p=evaluated.matrix_world @ v.co
            pos=tuple(round(x*1000) for x in (p.x,p.z,-p.y))
            if pos not in verts:
                verts[pos]=len(verts)
                ordered.extend(pos)
            indices.append(verts[pos])
        for tri in mesh.loop_triangles:
            ids=[indices[k] for k in tri.vertices]
            if len(set(ids))!=3:continue
            material=mesh.materials[tri.material_index]["palette"]
            faces.setdefault(material,[]).extend(ids)
        evaluated.to_mesh_clear()
    return [ordered, [[mat,coords] for mat,coords in faces.items()]]

paths=sys.argv[sys.argv.index('--')+1:]
out=Path(paths[0]);out.parent.mkdir(parents=True,exist_ok=True)
asset={name:packed(objs) for name,objs in meshes.items()}
out.write_text('// Generated from Blender meshes by art/course/creative-venues/model.py. Positions in millimetres.\nexport const venuePalette='+json.dumps(palette,separators=(',',':'))+';\nexport const venueMeshes='+json.dumps(asset,separators=(',',':'))+';\n')
if len(paths)>1:
    # Fan the model kit out so the editing scene opens with every asset visible.
    for i,objects in enumerate(meshes.values()):
        for obj in objects:
            obj.location.x+=(i%3)*144
            obj.location.y-=(i//3)*80
    bpy.ops.wm.save_as_mainfile(filepath=paths[1],compress=True)
for name,(positions,materials) in asset.items():
    print(name,len(positions)//3,sum(len(ids)//3 for _,ids in materials))
