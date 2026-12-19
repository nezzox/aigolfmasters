"""Original Ragnarök volcanic assets for AI Golf Masters.

blender --background --python art/course/ragnarok/forge_kit.py -- OUT [--render]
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

palette = [
    ('Burnt pitch', (.118,.091,.077), 21),    # 0
    ('Longitudinal char', (.198,.153,.127), 21),
    ('Grey ash bloom', (.338,.293,.255), 21),
    ('Dry split heartwood', (.435,.283,.183), 21),
    ('Oxblood char', (.287,.132,.093), 21),
    ('Black basalt', (.137,.127,.144), 21),   # 5
    ('Layered slate basalt', (.225,.218,.231), 21),
    ('Cooled crust', (.295,.275,.267), 21),
    ('Rust-stained scoria', (.367,.165,.099), 21),
    ('Soot pockets', (.082,.077,.081), 21),
    ('Obsidian', (.122,.137,.178), 23),       # 10
    ('Obsidian fractured bevel', (.229,.240,.292), 23),
    ('Copper heat stain', (.364,.194,.157), 21),
    ('Sinter red seam', (.680,.157,.052), 45),
    ('Deep molten orange', (.992,.327,.055), 45),
    ('Pale molten vein', (1.,.740,.286), 45),
    ('Ash-blasted tips', (.428,.380,.347), 21), # 16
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
        b.inputs['Emission Strength'].default_value = {13:.70,14:2.,15:3.1}[len(materials)]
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

def bark_root(dx,dz,length,rot):
    tube('Scraped root against the ash',[(0,.36,0),(dx*.55,.27,dz*.55),(dx*length,.087,dz*length)],
         [.22,.135,.041],6,[0,1,1,2],rot)

start('snag')
tube('Ancient split trunk in graphite scales',
    [(0,.25,0),(-.15,.88,.06),(.02,1.78,-.19),(.17,2.52,-.14),(.05,3.54,.02),(.30,4.46,.21),(.39,5.51,.02),(.29,6.45,.23)],
    [.68,.47,.38,.29,.26,.24,.15,.06],12,[0,1,1,2,4,0,1,16],torn=True)
for k in range(7):
    θ=k*math.tau/7+.2
    bark_root(math.cos(θ),math.sin(θ),rng.uniform(.85,1.22),θ)
branches = [
    ([(.05,3.54,.02),(-.69,3.86,.13),(-1.32,4.25,.25),(-1.92,4.58,.63),(-2.39,4.73,.86)], [.25,.17,.13,.076,.027]),
    ([(.14,3.08,-.09),(.70,3.23,-.27),(1.60,3.80,-.48),(2.07,4.68,-.46),(2.32,5.04,-.35)], [.23,.18,.12,.064,.022]),
    ([(.32,4.51,.20),(.44,4.68,.78),(.80,4.87,1.19),(1.08,5.42,1.67),(1.01,5.60,2.07)], [.17,.12,.089,.055,.021]),
    ([(.18,2.53,-.14),(-.20,2.82,-.82),(-.17,3.09,-1.49),(-.44,3.58,-1.89)], [.19,.14,.075,.026]),
    ([(.39,5.31,.07),(-.02,5.64,.01),(-.29,6.12,-.38),(-.64,6.43,-.57)], [.12,.092,.05,.024]),
]
for j,(path,radii) in enumerate(branches):
    tube('Carbonised limb %d'%j,path,radii,8,[0,1,1,2,4,16],j*.57,torn=True)
    for k in range(1,len(path)-1,1 if j<2 else 2):
        x,y,z = path[k]
        s = 1 if x >= 0 else -1
        tube('Fork with shattered wood end',
             [(x,y,z),(x+s*.2,y+.30,z+(.3 if k%2 else -.3)),(x+s*.13,y+.67,z+(.41 if k%2 else -.39))],
             [radii[k]*.63,radii[k]*.35,.016],6,[0,1,2,3],.3*k,torn=True)
# Exposed silver-grey flake faces intersect the trunk, never detached.
for j in range(10):
    y=.67+.46*j;x=.02+math.sin(j*.83)*.10;z=-.35+.019*j
    geom('Lenticular bark spall',[(x-.13,y,z+.035),(x+.09,y+.04,z),(x+.10,y+.52,z+.033),(x-.07,y+.61,z+.045)],
         [(0,1,2),(0,2,3)],[2,1])

start('stump')
tube('Torn shattered stump core',
    [(0,.22,0),(-.07,.59,.04),(.11,1.06,.08),(.20,1.37,.03)],
    [.65,.55,.44,.38],11,[0,1,2,4,1,16],.22,torn=True)
for j in range(8):
    θ=j*math.tau/8
    bark_root(math.cos(θ),math.sin(θ),1.2,θ+.7)
    a=.34*math.cos(θ);c=.34*math.sin(θ)
    if j%3!=1:
        tube('Shards of upright pale split timber',[(a,.88,c),(a*1.17,1.36,c*1.16),(a*1.22,1.62+rng.uniform(-.18,.18),c*1.08)],
             [.164,.110,.015],5,[0,1,3,16],θ,torn=True)
# Concentric breaks in top read as real exposed growth rings from tee height.
for j in range(3):
    verts = []
    for k in range(16):
        θ=math.tau*k/16+.21*j
        r=(.112+j*.081)*(1+.11*math.sin(θ*3+j))
        for dr in (0,.018):
            verts.append((.19+(r+dr)*math.cos(θ),1.469-j*.015,.028+(r+dr)*math.sin(θ)))
    geom('Seared growth arc',verts,[(k*2,k*2+1,(k*2+3)%32,(k*2+2)%32) for k in range(16) if (k+j)%5!=0],
         [3 if j!=0 else 4]*12 + ([3] if j else []))

def stone(name,x,z,w,d,h,n,kind,phase):
    column = kind == 'column'
    glass = kind == 'glass'
    rings = [0,.16,.41,.62,.87,1] if column else [0,.18,.52,.79,1]
    thickness = [1,.99,.94,.92,.89,.76] if column else [1,.96,.80,.62,.38]
    ridge = [rng.uniform(.76,1.11) for _ in range(n)]
    verts = []
    tilt = rng.uniform(-.32,.37)
    for j,(y,s) in enumerate(zip(rings,thickness)):
        for k,r in enumerate(ridge):
            θ=math.tau*k/n+phase+(j*.035 if column else j*.10)
            broken = rng.uniform(-.075,.075)*h if 0<j<len(rings)-1 else (rng.uniform(-.15,.028)*h if j else 0)
            verts.append((x+math.cos(θ)*w*.5*r*s+tilt*y,y*h+broken,z+math.sin(θ)*d*.5*r*s*(1+.09*y)))
    vertices, faces, colours = verts, [], []
    for j in range(len(rings)-1):
        for k in range(n):
            a,b,c,d1 = j*n+k,j*n+(k+1)%n,(j+1)*n+(k+1)%n,(j+1)*n+k
            faces += [(a,d1,b),(b,d1,c)]
            swatch = ([5,6,6,7,5,12,9] if column else [10,10,11,5,11,12] if glass else [7,5,8,9,8,6])
            m=swatch[(j*3+k*2+rng.randrange(4))%len(swatch)]
            colours += [m,m if rng.random()<.68 else rng.choice(swatch)]
    bottom=len(rings)-1
    faces += [tuple(range(n)),tuple(reversed(range(bottom*n,(bottom+1)*n)))]
    colours += [9,11 if glass else 7]
    geom(name,vertices,faces,colours)
    # Surface streaks that share their rock face's supporting triangulation.
    for j in range(1,len(rings)-2):
        for k in range(n):
            if rng.random()>.64:
                continue
            a,b,c=map(Vector,[verts[j*n+k],verts[j*n+(k+1)%n],verts[(j+1)*n+k]])
            nrm=(c-a).cross(b-a).normalized()*.012
            s=a.lerp(b,rng.uniform(.11,.49)); t=s.lerp(b,.49)
            u=s.lerp(c,.40);q=s.lerp(c,.29)
            geom('Iron oxide fracture plate', [tuple(p+nrm) for p in (s,t,u,q)],[(0,1,2),(0,2,3)],
                [rng.choice([6,7,8,12]),rng.choice([5,6,7,9,12])])

start('basalt')
for j,(x,z,w,d,h) in enumerate([
    (-.29,.35,1.80,1.75,5.55),(-1.59,-.34,1.60,1.51,3.65),(1.31,.14,1.68,1.62,4.13),
    (.78,-1.30,1.43,1.43,2.74),(-1.37,1.06,1.31,1.66,2.32),(.04,1.37,1.52,1.55,3.24),
    (1.96,1.17,1.17,1.38,1.56),(-2.1,-.99,1.12,1.13,1.79),(-.46,-1.40,1.56,1.44,2.56),
]):
    stone('Jointed polygon pillar %02d'%j,x,z,w,d,h,6,'column',math.pi/6+j*.11)
for j in range(15):
    θ=rng.uniform(0,math.tau);r=rng.uniform(1.55,2.53)
    w=rng.uniform(.24,.63)
    stone('Loose column-foot fragments',r*math.cos(θ),r*.81*math.sin(θ),w,w*.81,rng.uniform(.16,.59),5,'cinder',θ)

start('obsidian')
for j,(x,z,w,d,h) in enumerate([
    (-.29,.21,2.22,1.76,7.36),(.97,-.38,1.58,1.50,5.35),(-1.16,-.46,1.37,1.47,3.18),
    (-1.26,.78,1.28,1.25,4.22),(.48,.97,1.40,1.20,2.72),(1.46,.38,1.3,1.07,2.07),
]):
    stone('Cleaved long glass splinter %02d'%j,x,z,w,d,h,5,'glass',j*.83)
for j in range(14):
    θ=rng.uniform(0,math.tau);r=rng.uniform(1.27,2.05)
    w=rng.uniform(.17,.57)
    stone('Glass splinters welded at the base',r*math.cos(θ),r*.78*math.sin(θ),w,w*.76,rng.uniform(.23,.89),5,'glass',θ)

start('cinder')
for j in range(22):
    θ=rng.uniform(0,math.tau);r=rng.uniform(.15,1.65)
    a=rng.uniform(.21,.72)*(1.08-r*.29)
    stone('Vesicular rust-red fragment',r*math.cos(θ),r*.72*math.sin(θ),2*a,1.57*a,
        a*rng.uniform(.65,1.28),6,'cinder',θ)
stone('Lead ash-covered clinker',-.36,.21,1.33,1.09,1.27,7,'cinder',.7)

start('fissure')
# Bound directly to a flat volcanic placement pad. Red/orange geometry
# under cracked plates is static scenery, not part of any playable lava pool.
line=[(-2.5,-1.15),(-1.70,-.74),(-.84,-.59),(-.17,.23),(.59,.36),(1.28,1.03),(2.41,1.17)]
for j,((ax,az),(bx,bz)) in enumerate(zip(line,line[1:])):
    length=math.hypot(bx-ax,bz-az)
    u=-(bz-az)/length
    w=(bx-ax)/length
    for s in (1,-1):
        pts=[(ax,.047,az),(bx,.051,bz),(bx+u*s*.21,.074,bz+w*s*.23),(ax+u*s*.18,.071,az+w*s*.19)]
        geom('Welded orange cooling fracture',pts,[(0,1,2),(0,2,3)],[15,14])
        pts=[(ax+u*s*.18,.071,az+w*s*.19),(bx+u*s*.21,.074,bz+w*s*.23),
             (bx+u*s*.39,.119,bz+w*s*.46),(ax+u*s*.43,.117,az+w*s*.44)]
        geom('Red sinter inside swollen lip',pts,[(0,1,2),(0,2,3)],[14,13])
        for k in (.21,.68):
            x=ax+(bx-ax)*k+u*s*.46; z=az+(bz-az)*k+w*s*.47
            stone('Crust on rim of a hot fracture',x,z,rng.uniform(.38,.57),rng.uniform(.29,.50),rng.uniform(.26,.46),5,'cinder',j*.87+s)
for j in range(11):
    θ=rng.uniform(0,math.tau);r=rng.uniform(.54,1.49)
    stone('Cold outer crust scales',r*math.cos(θ),r*.87*math.sin(θ),.34,.27,rng.uniform(.17,.26),5,'column',θ)

# Export before prefabs are placed in the render scene. Center X/Z and
# normalize the lowest point to ground so the in-game routing owns grade.
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene['About']='Original volcanic Ragnarök scenery. Dark ore, heat cracks, withered branch silhouettes and hand-layered fractures.'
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
header='// Original Blender Ragnarök prefabs; indexed mm, game Y-up. Source art/course/ragnarok/forge_kit.py.\n'
with (OUT/'ragnarok-meshes.mjs').open('w') as f:
    f.write(header)
    for k,o in [('ragnarokMeshes',meshes),('ragnarokPalette',[[*rgb,slot] for _,rgb,slot in palette]),('ragnarokBounds',bounds)]:
        f.write('export const '+k+'='+json.dumps(o,separators=(',',':'))+';\n')
(OUT/'Ragnarok-Asset-Manifest.json').write_text(json.dumps(meta,indent=2))

# Art-only display stage; not part of the prefab exports.
stage={'snag':(-8,0,3),'basalt':(-.5,0,3.8),'obsidian':(7,0,3.8),'stump':(-7,0,-3),'cinder':(-2.2,0,-3.3),'fissure':(4.6,0,-4)}
for key,items in assets.items():
    center=meta[key]['native_origin_mm']
    for ob in items:
        ob.location+=v(tuple(stage[key][i]-center[i]*.001 for i in range(3)))
bpy.ops.mesh.primitive_plane_add(size=200, location=(0,0,-.045))
base=bpy.context.object
base.name='Exhibit ash; not exported'
soil=bpy.data.materials.new('Display ground: fine silicate ash')
soil.use_nodes=True
nodes=soil.node_tree.nodes
bs=nodes.get('Principled BSDF')
tex=nodes.new('ShaderNodeTexNoise')
tex.inputs['Scale'].default_value=1.9
tex.inputs['Detail'].default_value=4.2
ramp=nodes.new('ShaderNodeValToRGB')
ramp.color_ramp.elements[0].position=.22
ramp.color_ramp.elements[0].color=(.029,.023,.025,1)
ramp.color_ramp.elements[1].position=.83
ramp.color_ramp.elements[1].color=(.137,.095,.075,1)
bump=nodes.new('ShaderNodeBump')
bump.inputs['Strength'].default_value=.31
bump.inputs['Distance'].default_value=.12
soil.node_tree.links.new(tex.outputs['Fac'],ramp.inputs['Fac'])
soil.node_tree.links.new(ramp.outputs['Color'],bs.inputs['Base Color'])
soil.node_tree.links.new(tex.outputs['Fac'],bump.inputs['Height'])
soil.node_tree.links.new(bump.outputs['Normal'],bs.inputs['Normal'])
bs.inputs['Roughness'].default_value=.94
base.data.materials.append(soil)

def aim(ob,at):
    ob.rotation_euler=(v(at)-ob.location).to_track_quat('-Z','Y').to_euler()
def lamp(name,kind,color,energy,xyz,at,size=None):
    data=bpy.data.lights.new(name,kind);data.color=color;data.energy=energy
    if size is not None:
        if kind=='AREA':data.size=size
        else:data.shadow_soft_size=size
    o=bpy.data.objects.new(name,data);scene.collection.objects.link(o);o.location=v(xyz);aim(o,at)
    return data

scene.world.use_nodes=True
background=scene.world.node_tree.nodes.get('Background')
background.inputs['Color'].default_value=(.24,.28,.40,1)
background.inputs['Strength'].default_value=.21
sun=lamp('Grey alpine sun', 'SUN',(.73,.79,1.),2.40,(-12,10,-8),(1,0,4))
sun.angle=.25
lamp('Warm bounce from the volcanic shield', 'AREA',(1,.34,.15),3300,(4,4,7),(0,2,0),10)
lamp('Soft northern sky', 'AREA',(.60,.72,1.),1800,(5,8,-9),(0,2,2),13)
lamp('Lava glints', 'POINT',(1,.24,.035),340,(4.5,.51,-4.0),(0,0,0),.9)
camera=bpy.data.cameras.new('Volcanic Field Kit')
camera.type='ORTHO'
camera.ortho_scale=25.3
ob=bpy.data.objects.new(camera.name,camera)
scene.collection.objects.link(ob)
ob.location=v((-8.3,10.8,-19.5))
aim(ob,(0,2.6,.6))
scene.camera=ob
scene.render.engine='BLENDER_EEVEE_NEXT'
scene.render.resolution_x=1560
scene.render.resolution_y=1000
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.render.filepath=str(OUT/'Ragnarok-Blender-Assets.png')
scene.view_settings.view_transform='AgX'
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'Ragnarok-Assets.blend'))
print(json.dumps(meta,separators=(',',':')),flush=True)
if '--render' in sys.argv:bpy.ops.render.render(write_still=True)
