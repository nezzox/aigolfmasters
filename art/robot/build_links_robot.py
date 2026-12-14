"""Generate the modular links golfer. Blender 4.5 LTS; output .blend and glTF."""
import math
import os
import random
import sys
from pathlib import Path
import bpy
from mathutils import Vector

OUT = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
OUT.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)

def mat(name, color, roughness, metallic=0, coat=0):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*color, 1)
    m.use_nodes = True
    p = m.node_tree.nodes.get("Principled BSDF")
    for key, v in {"Base Color": (*color, 1), "Roughness": roughness, "Metallic": metallic,
                   "Coat Weight": coat, "Coat Roughness": .32}.items():
        p.inputs[key].default_value = v
    return m, p

paint, pc = mat("Ivory powder coat", (.71, .66, .55), .51, .08, .10)
warm, _ = mat("Trim ceramic", (.49, .448, .353), .53, .10, .08)
gasket, _ = mat("Graphite joint elastomer", (.021, .023, .022), .78)
rib, _ = mat("Reinforced rib rubber", (.039, .041, .038), .68)
metal, _ = mat("Brushed titanium", (.265, .255, .223), .44, .75)
dark_metal, _ = mat("Anodized hardware", (.066, .068, .064), .40, .78)
visor, vc = mat("Smoked visor", (.012, .018, .020), .235, .26, .26)
sole, _ = mat("Sole tread", (.055, .048, .038), .85)

# UV image albedo is part of the actual GLB, unlike procedural Blender nodes.
n = 256
random.seed(61)
tex = bpy.data.images.new("Ivory finish albedo", n, n, alpha=False)
pixels = []
for j in range(n):
    for i in range(n):
        grain = random.uniform(-.027, .027)
        mottling = (.023 * math.sin(i*.107+j*.156)*math.cos(j*.086-i*.066)
                    + .014*math.sin(i*.027-j*.041))
        wear = -.10 if random.random() < .012 else 0
        pixels.extend((.874+grain+mottling+wear, .843+grain+mottling+wear, .773+grain+mottling+wear, 1))
tex.pixels = pixels
tex.pack()
image_node = paint.node_tree.nodes.new("ShaderNodeTexImage")
image_node.image = tex
paint.node_tree.links.new(image_node.outputs["Color"], pc.inputs["Base Color"])

root = bpy.data.objects.new("LINKS_GOLFER", None)
bpy.context.scene.collection.objects.link(root)
root["scale"] = "meters"
root["component_units"] = "pivot origins carry runtime anchor names"
groups = {}

def anchor(name, origin):
    o = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(o)
    o.parent = root
    o.location = origin
    groups[name] = o

# Set the parent while preserving authored world coordinates.
def finish(o, name, material, group, smooth=True):
    o.name = name
    o.data.materials.append(material)
    if smooth:
        for f in o.data.polygons:
            f.use_smooth = True
    bpy.context.view_layer.update()
    world = o.matrix_world.copy()
    o.parent = groups[group]
    o.matrix_world = world
    return o

def orb(name, p, r, material, group, seg=32, rings=20):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=rings, location=p)
    o = bpy.context.object
    o.scale = r
    return finish(o, name, material, group)

def barrel(name, a, b, radius, material, group, bevel=.002, vertices=24, radius2=None):
    a,b = Vector(a),Vector(b)
    d = b-a
    bpy.ops.mesh.primitive_cone_add(vertices=vertices, radius1=radius,
        radius2=radius2 if radius2 is not None else radius, depth=d.length, location=(a+b)*.5)
    o=bpy.context.object
    o.rotation_euler=d.to_track_quat("Z", "Y").to_euler()
    return bevelled(finish(o,name,material,group),bevel)

def bevelled(o, width):
    if width:
        b=o.modifiers.new("Machined bevel","BEVEL")
        b.width=width
        b.segments=3
        b.limit_method="ANGLE"
        b.harden_normals=True
        w=o.modifiers.new("Weighted normals","WEIGHTED_NORMAL")
        w.keep_sharp=True
    return o

def shell(name, profile, surface, group, power=.86, sides=32, direction=None):
    # Profile rings (z, width, depth, x offset, y offset).
    vs=[]
    for z,rx,ry,cx,cy in profile:
        for i in range(sides):
            a=math.tau*i/sides
            c,s=math.cos(a),math.sin(a)
            vs.append((cx+rx*math.copysign(abs(c)**power,c),cy+ry*math.copysign(abs(s)**power,s),z))
    faces=[tuple(range(sides-1,-1,-1))]
    k=len(profile)
    for j in range(k-1):
        for i in range(sides):
            n=(i+1)%sides
            faces.append((j*sides+i,j*sides+n,(j+1)*sides+n,(j+1)*sides+i))
    faces.append(tuple((k-1)*sides+i for i in range(sides)))
    me=bpy.data.meshes.new(name)
    me.from_pydata(vs,[],faces)
    me.update()
    uv=me.uv_layers.new(name="Finish UV")
    for face in me.polygons:
        side = 0 < face.index < len(me.polygons)-1
        i=(face.index-1)%sides if side else 0
        for li,vi in zip(face.loop_indices, face.vertices):
            v=vs[vi]
            u=vi%sides/sides
            if side and i==sides-1 and vi%sides==0: u=1
            uv.data[li].uv=(u,vi//sides/(k-1)) if side else (.5+v[0],.5+v[1])
    o=bpy.data.objects.new(name,me)
    bpy.context.scene.collection.objects.link(o)
    if direction:
        start,end=map(Vector,direction)
        o.location=start
        o.rotation_euler=(end-start).to_track_quat("Z","Y").to_euler()
    return bevelled(finish(o,name,surface,group),.0035)

def armor_segment(name,a,b,width,depth,group):
    a,b=Vector(a),Vector(b)
    d=(b-a).length
    barrel(name+" inner link",a,b,width*.44,dark_metal,group,.003)
    profile=[(d*t,width*w,depth*v,0,-.013*q) for t,w,v,q in
             [(.10,.51,.51,0),(.16,.83,.80,.6),(.27,.98,.98,1),
              (.63,.93,.95,1),(.79,.76,.76,.6),(.87,.57,.53,0)]]
    shell(name+" armor plate",profile,paint,group,.72,28,(a,b))
    # Gasket delineates the lower break in the shell.
    u=(b-a).normalized()
    barrel(name+" lower seal",a+u*d*.87,a+u*d*.91,width*.52,gasket,group,.0018)

def fastener(name,p,d,group,rad=.007):
    p,d=Vector(p),Vector(d).normalized()
    barrel(name,p,p+d*.003,rad,dark_metal,group,.0007,12)
    barrel(name+" center",p+d*.003,p+d*.0037,rad*.48,metal,group,0,6)

anchor("pelvis",(0,0,.94))
anchor("torso",(0,0,1.27))
anchor("head",(0,-.012,1.60))
anchor("neck",(0,0,1.49))
shell("Pelvic chassis",[(.89,.103,.071,0,.010),(.925,.172,.095,0,0),(.988,.152,.113,0,-.005),
                      (1.025,.127,.080,0,.01)],gasket,"pelvis",.73)
shell("Ceramic hip belt",[(.908,.140,.089,0,.012),(.938,.179,.104,0,.012),(.98,.183,.116,0,.007),
                        (1.008,.146,.094,0,.008)],paint,"pelvis",.69)
for i in range(7):
    z=.999+i*.018
    w=.103+.014*math.sin(i*.58)
    shell("Abdominal flex band %02d"%i,
          [(z-.006,w*.96,.074,0,.012),(z,w,.079,0,.012),(z+.006,w*.96,.075,0,.012)],rib,"torso",.72,24)
shell("Charcoal torso underplate",[(1.108,.116,.080,0,.012),(1.159,.148,.106,0,.010),
    (1.268,.192,.117,0,.01),(1.394,.203,.119,0,.016),(1.458,.165,.093,0,.012),(1.485,.080,.072,0,.007)],gasket,"torso",.63)
shell("Main ceramic carapace",[(1.143,.100,.094,0,-.025),(1.181,.153,.104,0,-.022),
    (1.258,.190,.126,0,-.013),(1.366,.213,.134,0,-.007),(1.436,.175,.108,0,.012),(1.464,.093,.076,0,.01)],paint,"torso",.68,40)
for sign in (-1,1):
    for z,y in [(1.228,-.119),(1.364,-.133),(1.406,-.114)]:
        fastener("Chest flush fastener",(sign*.113,y,z),(sign*.15,-1,0),"torso",.006)
    p0=(sign*.141,.098,1.291);p1=(sign*.135,.103,1.402)
    barrel("Rear inset brace",p0,p1,.013,dark_metal,"torso",.002)
for i in range(4):
    z=1.469+i*.016
    barrel("Neck accordion seal",(0,0,z),(0,0,z+.011),.060-i*.001,gasket,"neck",.0025)
orb("Helmet shell",(0,-.033,1.633),(.118,.118,.139),paint,"head",44,32)

# A curved visor is a continuous panel rather than a second full sphere.
def visor_strip():
    rows=19;steps=38
    verts=[]
    for j in range(rows):
        for i in range(steps):
            t=(2*i/(steps-1)-1); v=j/(rows-1)
            a=t*1.21; bevel=max(0,abs(t)-.77)*.28
            z=1.586+.102*v+(1-v)*bevel+v*(-bevel*.18)
            r=math.sqrt(max(.035,1-((z-1.633)/.139)**2))
            verts.append((.121*r*math.sin(a),-.033-.124*r*math.cos(a)-.003,z))
    faces=[(j*steps+i,j*steps+i+1,(j+1)*steps+i+1,(j+1)*steps+i)
           for j in range(rows-1) for i in range(steps-1)]
    me=bpy.data.meshes.new("Continuous curved visor")
    me.from_pydata(verts,[],faces)
    o=bpy.data.objects.new("Continuous curved visor",me)
    bpy.context.scene.collection.objects.link(o)
    finish(o,o.name,visor,"head")
    sol=o.modifiers.new("Laminated insert thickness","SOLIDIFY");sol.thickness=.0033
    return bevelled(o,.0016)

visor_strip()
for sign,side in [(-1,"L"),(1,"R")]:
    p=Vector((sign*.109,-.007,1.625));unit=Vector((sign,0,0))
    barrel("Helmet mount "+side,p,p+unit*.014,.041,gasket,"head",.003)
    barrel("Ceramic ear plate "+side,p+unit*.012,p+unit*.023,.034,paint,"head",.003)
    barrel("Ear hub "+side,p+unit*.023,p+unit*.026,.014,metal,"head",.001)
    for k in range(4):
        a=k*math.tau/4+.785
        fastener("Helmet service screw",p+unit*.022+Vector((0,.024*math.cos(a),.024*math.sin(a))),unit,"head",.004)

def joint(name,p,side,group,rad):
    u=Vector((side,0,0));p=Vector(p)
    barrel(name+" hinge core",p-u*rad*.70,p+u*rad*.96,rad,gasket,group,.0045)
    barrel(name+" outer titanium ring",p+u*rad*.89,p+u*rad*1.05,rad*.78,metal,group,.002)
    barrel(name+" central service cap",p+u*rad*1.04,p+u*rad*1.14,rad*.51,dark_metal,group,.002)

for sign,side in [(-1,"L"),(1,"R")]:
    hip=(sign*.145,.01,.943);knee=(sign*.153,-.041,.542);ankle=(sign*.157,-.006,.151)
    shoulder=(sign*.215,-.004,1.396);elbow=(sign*.269,-.027,1.132);wrist=(sign*.245,-.118,.915)
    for part,origin in [("thigh",hip),("shin",knee),("boot",ankle),
                         ("upper_arm",shoulder),("forearm",elbow),("hand",wrist)]:
        anchor(f"{part}.{side}",origin)
    g=lambda part: f"{part}.{side}"
    joint("Hip",hip,sign,g("thigh"),.082)
    armor_segment("Thigh",hip,knee,.092,.084,g("thigh"))
    joint("Knee",knee,sign,g("shin"),.070)
    armor_segment("Shin",knee,ankle,.080,.077,g("shin"))
    orb("Recessed knee shield",(knee[0],knee[1]-.061,knee[2]),(.055,.024,.048),warm,g("shin"),28,16)
    joint("Ankle",ankle,sign,g("boot"),.038)
    shell("Golf boot outsole",[(.017,.063,.133,ankle[0],-.058),(.027,.064,.136,ankle[0],-.056),
                             (.045,.058,.129,ankle[0],-.058)],sole,g("boot"),.63,32)
    shell("Golf boot top",[(.035,.059,.127,ankle[0],-.059),(.06,.062,.133,ankle[0],-.054),
                         (.093,.058,.113,ankle[0],-.056),(.124,.049,.067,ankle[0],-.022),
                         (.143,.042,.044,ankle[0],-.009)],paint,g("boot"),.72,32)
    for i in range(4):
        gnd=-.120-i*.010
        barrel("Lacing inset",(ankle[0]-.028,gnd,.103-i*.004),
               (ankle[0]+.028,gnd,.103-i*.004),.0035,gasket,g("boot"),.0005,10)
    joint("Shoulder",shoulder,sign,g("upper_arm"),.080)
    orb("Shoulder floating ceramic shell",(shoulder[0]+sign*.023,shoulder[1],1.389),
        (.097,.105,.101),paint,g("upper_arm"),36,24)
    armor_segment("Upper arm",shoulder,elbow,.067,.067,g("upper_arm"))
    joint("Elbow",elbow,sign,g("forearm"),.049)
    armor_segment("Forearm",elbow,wrist,.069,.056,g("forearm"))
    orb("Glove palm",(wrist[0],wrist[1]-.003,wrist[2]-.041),(.032,.026,.057),gasket,g("hand"))
    orb("Glove backplate",(wrist[0]+sign*.018,wrist[1]-.009,wrist[2]-.041),(.020,.025,.048),paint,g("hand"))
    for j in range(4):
        x=wrist[0]+((j-1.5)*.014)
        z=wrist[2]-.076
        coords=[(x,wrist[1],z),(x,wrist[1]-.009,z-.022),
                (x,wrist[1]-.023,z-.036),(x,wrist[1]-.037,z-.033)]
        for idx,(a,b) in enumerate(zip(coords,coords[1:])):
            barrel("Grip finger",a,b,.0075-idx*.0012,paint if idx==0 else gasket,g("hand"),.001,12)
    barrel("Pivoting thumb",(wrist[0]-sign*.019,wrist[1]-.028,wrist[2]-.042),
           (wrist[0]-sign*.044,wrist[1]-.046,wrist[2]-.056),.010,gasket,g("hand"),.0015,14)

scene=bpy.context.scene
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/"links-golfer.blend"))
bpy.ops.export_scene.gltf(filepath=str(OUT/"links-golfer.glb"),export_format='GLB',export_animations=False,
                         export_materials='EXPORT',export_yup=True,export_apply=True)
print("GLTF_READY",sum(o.type=='MESH' for o in bpy.data.objects), (OUT/"links-golfer.glb").stat().st_size)
