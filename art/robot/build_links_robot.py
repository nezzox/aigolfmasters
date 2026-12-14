"""Generate the modular links golfer. Blender 4.5 LTS; output .blend and glTF."""
import math
import random
import numpy as np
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

paint, pc = mat("Ivory powder coat", (.71, .66, .55), .56, .055, .065)
warm, _ = mat("Trim ceramic", (.49, .448, .353), .57, .09, .06)
gasket, _ = mat("Graphite joint elastomer", (.036, .037, .033), .79)
rib, _ = mat("Reinforced rib rubber", (.051, .053, .049), .74)
metal, _ = mat("Brushed titanium", (.265, .255, .223), .44, .75)
dark_metal, _ = mat("Anodized hardware", (.066, .068, .064), .40, .78)
visor, vc = mat("Smoked visor", (.010, .013, .014), .24, .24, .25)
sole, _ = mat("Sole tread", (.055, .048, .038), .85)
joint_tan, _ = mat("Satin ceramic joint cap", (.66, .597, .486), .52, .12, .07)
seam, _ = mat("Ceramic recessed seal", (.12, .103, .071), .82)
cable, _ = mat("Braided harness sheath", (.043, .048, .045), .71)
lace, _ = mat("Sandstone woven boot lace", (.43, .377, .273), .87)

# Baked material maps encoded into the GLB: off-white paint, a matte
# fine-grain clearcoat, subtle scratches, worn tile edges and dark chips.
# The shading survives browser export without evaluating Blender nodes.
N=512
rng=np.random.default_rng(1174153)
Y,X=np.mgrid[0:N,0:N]
u=(X+.5)/N;v=(Y+.5)/N
grain=rng.normal(0.,1.,(N,N))
broad=(.48*np.sin(u*math.tau*3 + .8*np.sin(v*math.tau*2))+
       .24*np.cos(u*math.tau*8-v*math.tau*5)+.28*np.sin(v*math.tau*4+u*math.tau*5))
scratch_field=np.zeros((N,N))
chip=np.zeros((N,N))
nearest_edge=np.minimum(np.minimum(u,1-u),np.minimum(v,1-v))
for i in range(79):
    cx=rng.uniform(12,N-12);cy=rng.uniform(12,N-12)
    theta=rng.uniform(-.48,.76) if i%4 else rng.uniform(0,math.tau)
    dx=np.cos(theta);dy=np.sin(theta)
    span=rng.uniform(2,13) if i<62 else rng.uniform(11,25)
    xx=(X-cx)*dx+(Y-cy)*dy; yy=-(X-cx)*dy+(Y-cy)*dx
    scratch_field=np.maximum(scratch_field,np.exp(-((yy/rng.uniform(.39,1.10))**2+(xx/span)**4))*rng.uniform(.24,.91))
for i in range(74):
    cx=rng.uniform(.0,N);cy=rng.uniform(.0,N)
    if i<54:
        cy=rng.choice([rng.uniform(1,N*.064),N-rng.uniform(2,N*.075)])
    sx,sy=rng.uniform(.45,2.1,2)
    chip=np.maximum(chip,np.exp(-((X-cx)/sx)**2-((Y-cy)/sy)**2)*rng.uniform(.24,.87))
scuff=np.exp(-nearest_edge*64)*(.056+.021*np.sin(u*math.tau*38+v*math.tau*31))
base=np.asarray((.842,.793,.712))
alp=base[None,None,:]+(.013*broad+grain*.0033-scratch_field*.145-chip*.23-scuff)[:,:,None]
alp[:,:,0]+=chip*.020;alp[:,:,2]-=chip*.013
rough=np.clip(.54+.055*broad+.027*grain+scratch_field*.21+chip*.19,.39,.83)
h=grain*.041-scratch_field*.24-chip*.38
nx=(np.roll(h,1,1)-np.roll(h,-1,1))*.22
ny=(np.roll(h,1,0)-np.roll(h,-1,0))*.22
norm=np.stack((nx,ny,np.ones_like(h)),axis=-1)
norm=norm/np.linalg.norm(norm,axis=-1,keepdims=True)*.5+.5

def paint_image(name,values,linear=False):
    if values.ndim==2:
        values=np.repeat(values[:,:,None],3,axis=-1)
    rgba=np.ones((N,N,4),dtype=np.float32)
    rgba[:,:,:3]=np.clip(values,0.,1.)
    image=bpy.data.images.new(name,N,N,alpha=False)
    image.colorspace_settings.name="Non-Color" if linear else "sRGB"
    image.pixels.foreach_set(rgba.ravel())
    image.file_format="PNG"
    image.filepath_raw=str(OUT/(name+".png"))
    image.save(); image.pack()
    node=paint.node_tree.nodes.new("ShaderNodeTexImage")
    node.image=image
    return node

nodes,links=paint.node_tree.nodes,paint.node_tree.links
albedo=paint_image("Ivory_coat_albedo",alp)
normal=paint_image("Ivory_coat_normal",norm,True)
roughness=paint_image("Ivory_coat_roughness",rough,True)
m=nodes.new("ShaderNodeNormalMap")
m.inputs["Strength"].default_value=.31
rc=nodes.new("ShaderNodeSeparateColor")
links.new(albedo.outputs["Color"],pc.inputs["Base Color"])
links.new(normal.outputs["Color"],m.inputs["Color"])
links.new(m.outputs["Normal"],pc.inputs["Normal"])
links.new(roughness.outputs["Color"],rc.inputs["Color"])
links.new(rc.outputs["Green"],pc.inputs["Roughness"])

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
        b.segments=1 if width<.0010 else 2 if width<.0026 else 3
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

def tube(name, path, radius, material, group, sides=8):
    points=list(map(Vector,path))
    vs=[]; faces=[]
    for j,p in enumerate(points):
        tan=(points[min(len(points)-1,j+1)]-points[max(0,j-1)]).normalized()
        hint=Vector((0,0,1)) if abs(tan.z)<.88 else Vector((1,0,0))
        left=tan.cross(hint).normalized()
        other=tan.cross(left).normalized()
        r=radius[j] if isinstance(radius,list) else radius
        vs.extend(tuple(p+(left*math.cos(k*math.tau/sides)+other*math.sin(k*math.tau/sides))*r)
                  for k in range(sides))
        if j==0:continue
        for k in range(sides):
            i=(j-1)*sides; n=(k+1)%sides
            faces.append((i+k,i+n,i+sides+n,i+sides+k))
    me=bpy.data.meshes.new(name)
    me.from_pydata(vs,[],faces);me.update()
    o=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(o)
    return finish(o,name,material,group)

def ring_sample(profile,z,angle,power=.72,offset=0):
    lo,hi=profile[0],profile[-1]
    for i,(a,b) in enumerate(zip(profile,profile[1:])):
        if a[0]<=z<=b[0]:
            lo,hi=a,b
            break
    t=max(0.,min(1.,(z-lo[0])/max(.000001,hi[0]-lo[0])))
    _,rx,ry,cx,cy=[a+(b-a)*t for a,b in zip(lo,hi)]
    x,y=math.cos(angle),math.sin(angle)
    return Vector((cx+(rx+offset)*math.copysign(abs(x)**power,x),
                   cy+(ry+offset)*math.copysign(abs(y)**power,y),z))

def armor_segment(name,a,b,width,depth,group):
    a,b=Vector(a),Vector(b)
    d=(b-a).length
    barrel(name+" inner link",a,b,width*.44,dark_metal,group,.003)
    # Slightly firmer cross-sections bring the ends inside the adjoining
    # bearing housings without changing any hinge centre or swept contact.
    cut = {
      "Thigh":[(.046,.45,.44,.28),(.11,.73,.68,.67),(.19,.91,.95,1),(.34,1,.97,.99),(.58,.93,.91,.78),(.76,.80,.74,.45),(.91,.55,.57,.07),(.935,.44,.47,.03)],
      "Shin":[(.044,.54,.56,.15),(.105,.715,.79,.69),(.19,.90,1,.96),(.42,.93,.985,1),(.63,.78,.86,.63),(.82,.62,.65,.30),(.936,.49,.52,0)],
      "Upper arm":[(.047,.45,.46,.24),(.12,.79,.77,.45),(.25,.91,.93,.66),(.43,.91,.94,.71),(.68,.75,.80,.46),(.84,.59,.63,.24),(.931,.43,.50,.11)],
      "Forearm":[(.062,.50,.52,.24),(.137,.76,.72,.54),(.29,.98,.98,.87),(.415,1,1,1),(.61,.90,.91,.79),(.77,.74,.76,.56),(.91,.49,.48,.13),(.932,.43,.42,0)],
    }[name]
    power=.61 if name in ("Thigh","Shin") else .73
    profile=[(d*t,width*w,depth*v,0,-.014*q) for t,w,v,q in cut]
    shell(name+" armor plate",profile,paint,group,power,40,(a,b))
    # Ceramic coat and fore/aft shell split follow the same curved parametric
    # surface. Tiny seal width and recessed screws keep them from reading as
    # raised decals at putting distance.
    q=(b-a).to_track_quat("Z","Y")
    def P(z,theta,extra=.0015):return a+q@ring_sample(profile,d*z,theta,power,extra)
    for sign in (-1,1):
        phase=-math.pi*.16 if sign>0 else math.pi*1.16
        points=[P(.155+.656*f,phase+.20*math.sin(math.pi*f),.0014)
                for f in [i/16. for i in range(17)]]
        tube(name+" curved clam-shell seam",points,.00118,seam,group,6)
        for t in (.245,.72):
            angle=phase+.13
            p=P(t,angle,.0011)
            outward=q@Vector((math.cos(angle),math.sin(angle),0))
            fastener(name+" service fastener",p,outward,group,
                     .0038 if name in ("Thigh","Shin") else .0031)
    for t in (.105,.865):
        # Ring sections run around the visible half only; the rear preserves
        # room for the original mobile joint and hidden structural sleeves.
        points=[P(t,(-.98+i/18*1.96)*math.pi,.00085) for i in range(19)]
        tube(name+" gasket seat",points,.00113,seam,group,6)
    u=(b-a).normalized()
    barrel(name+" lower seal",a+u*d*.899,a+u*d*.931,width*.49,gasket,group,.0018)
    barrel(name+" lower collar",a+u*d*.908,a+u*d*.920,width*.52,metal,group,.0013,16)
    # A short cable stays entirely on the same rigid part; it never
    # crosses an animated join or jams the club grip.
    if name in ("Upper arm","Forearm"):
        mid=-math.pi*.36
        points=[P(.30,.5+mid,.004),P(.365,.66+mid,.005),P(.47,.69+mid,.004),P(.56,.60+mid,.0032)]
        tube(name+" service loom",points,.0025,cable,group,7)

def fastener(name,p,d,group,rad=.007):
    p,d=Vector(p),Vector(d).normalized()
    barrel(name+" black socket",p,p+d*.0014,rad,seam,group,.0003,12)
    barrel(name+" machined head",p+d*.00105,p+d*.0022,rad*.81,metal,group,.0003,12)
    barrel(name+" recessed drive",p+d*.00205,p+d*.00235,rad*.34,dark_metal,group,0,6)

anchor("pelvis",(0,0,.94))
anchor("torso",(0,0,1.27))
anchor("head",(0,-.012,1.60))
anchor("neck",(0,0,1.49))
shell("Pelvic chassis",[(.876,.088,.062,0,.004),(.908,.133,.079,0,0),(.969,.146,.090,0,.002),
                      (1.024,.107,.068,0,.005)],gasket,"pelvis",.73)
hip_profile=[(.887,.100,.071,0,.002),(.918,.155,.095,0,.008),
             (.952,.170,.111,0,.008),(.986,.167,.112,0,.009),
             (1.014,.146,.094,0,.007),(1.046,.110,.080,0,.003),(1.057,.095,.073,0,.002)]
shell("Ceramic hip belt",hip_profile,paint,"pelvis",.70,44)
tube("Hip service panel separation",[ring_sample(hip_profile,.991+.013*math.cos(2*a),a,.70,.0011)
     for a in [-3.02+i*.1745 for i in range(36)]],.0009,seam,"pelvis",7)

# The animated waist bridge owns the bellows. Keep only the flange on the
# thorax; duplicating fixed ribs in front of it produces a lumpy join.
shell("Enclosed abdominal drive flange",[(1.087,.077,.064,0,.004),(1.111,.087,.073,0,.005),
    (1.142,.092,.079,0,.001),(1.177,.104,.085,0,0)],gasket,"torso",.72,32)
shell("Charcoal torso underplate",[(1.108,.094,.069,0,.007),(1.159,.131,.079,0,.003),
    (1.268,.168,.093,0,0),(1.394,.180,.090,0,.003),(1.444,.140,.071,0,.004),(1.468,.066,.059,0,.003)],gasket,"torso",.67)
chest_profile=[(1.089,.079,.065,0,.002),(1.114,.094,.079,0,.006),(1.157,.123,.093,0,.008),
    (1.211,.148,.109,0,.008),(1.270,.178,.124,0,.002),(1.318,.193,.131,0,-.004),
    (1.361,.201,.128,0,-.005),(1.401,.190,.114,0,.001),
    (1.440,.147,.089,0,.005),(1.465,.074,.065,0,.005)]
shell("Main ceramic carapace",chest_profile,paint,"torso",.68,52)

def flank_panel(name, sign, lower, upper, left, right, relief):
    faces=[];verts=[]
    nu,nv=19,13
    for j in range(nv):
      v=j/(nv-1)
      for i in range(nu):
        u=i/(nu-1)
        theta=left+(right-left)*u
        if sign<0:theta=math.pi-theta
        z=lower+(upper-lower)*v + .026*math.cos((u-.14)*math.pi)*(1-.7*v)
        raised=.001+relief*(math.sin(math.pi*u)*math.sin(math.pi*v))**.45
        verts.append(ring_sample(chest_profile,z,theta,.68,raised))
    for j in range(nv-1):
      for i in range(nu-1):
        a=j*nu+i;f=(a,a+1,a+nu+1,a+nu)
        faces.append(f if sign>0 else tuple(reversed(f)))
    mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],faces);mesh.update()
    uv=mesh.uv_layers.new(name="Finish UV")
    for f in mesh.polygons:
      for li,vi in zip(f.loop_indices,f.vertices):uv.data[li].uv=(vi%nu/(nu-1),vi//nu/(nv-1))
    o=bpy.data.objects.new(name,mesh);bpy.context.scene.collection.objects.link(o)
    finish(o,name,paint,"torso")
    sol=o.modifiers.new("Molded overhang","SOLIDIFY");sol.thickness=.0033
    return bevelled(o,.0014)

for direction in (-1,1):
    flank_panel("Curved dorsal scapula armor",direction,1.314,1.442,.10,1.55,.015)
    flank_panel("Telescoped lumbar flank armor",direction,1.144,1.302,.18,1.53,.009)

for sign in (-1,1):
    phase=-.43 if sign>0 else math.pi+.43
    path=[ring_sample(chest_profile,1.211+i*.0118,phase+.26*sign*math.sin(i/17*math.pi),.68,.0017)
          for i in range(19)]
    tube("Breast and flank seam",path,.0015,seam,"torso",7)
    for z,a in [(1.224,phase), (1.309,phase+.23*sign),(1.413,phase+.08*sign)]:
        p=ring_sample(chest_profile,z,a,.68,.0014)
        fastener("Torso flush captive screw",p,(math.cos(a),math.sin(a),0),"torso",.0039)
    tube("Recessed spine harness",[(sign*.036,.125,1.332),(sign*.041,.131,1.296),
          (sign*.047,.121,1.259),(sign*.048,.103,1.217),(sign*.044,.092,1.181)],.0038,cable,"torso",8)
tube("Upper shell relief band",[ring_sample(chest_profile,1.413+.018*math.cos(a*2),a,.68,.00185)
       for a in [-2.98+i*.173 for i in range(36)]],.00145,seam,"torso",7)
for i in range(4):
    z=1.469+i*.016
    barrel("Neck accordion seal",(0,0,z),(0,0,z+.011),.060-i*.001,gasket,"neck",.0025)
# More human skull proportions: taper the chin and temples, rather than a
# sphere sitting above the collar. The visor samples this exact profile.
center=Vector((0,-.031,1.632))
def helmet_curve(theta,latitude,extra=.0011):
    c=math.cos(latitude);z=math.sin(latitude)
    jaw=.90+.11*(z+1)*.5
    rx=.111*jaw;ry=.113+.005*max(0.,-z)
    return (center.x+(rx+extra)*math.sin(theta)*c,
      center.y-(ry+extra)*math.cos(theta)*c-.011*max(0,-z),
      center.z+(.140+extra)*z)
helmet=orb("Sculpted helmet crown",center,(1,1,1),paint,"head",58,42)
for v in helmet.data.vertices:
    base=v.co.normalized()
    theta=math.atan2(base.x,-base.y)
    lat=math.asin(max(-1,min(1,base.z)))
    v.co=Vector(helmet_curve(theta,lat,0))-center
tube("Helmet rear service seam",[helmet_curve(1.337+i*.09023,.481+.072*math.sin(i/40*math.pi)**2)
      for i in range(41)],.00078,seam,"head",7)
for side in (-1,1):
    tube("Helmet temple hinge seam",[helmet_curve(side*(1.337+.026*math.sin(i/15*math.pi)),-.257+i*.0458)
          for i in range(17)],.00122,seam,"head",7)

# A curved visor is a continuous panel rather than a second full sphere.
def visor_strip():
    rows=23;steps=44
    verts=[]
    for j in range(rows):
        for i in range(steps):
            t=2*i/(steps-1)-1
            q=j/(rows-1)
            dome=max(0.,1-t*t)
            low=-.70+.34*abs(t)**3
            hi=.39+.115*abs(t)**2
            theta=t*(1.23-.13*(1-q)**3)
            lat=low+(hi-low)*q
            verts.append(helmet_curve(theta,lat,.0033+.002*dome))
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
    p=Vector((sign*.100,-.008,1.627));unit=Vector((sign,0,0))
    barrel("Helmet mount "+side,p,p+unit*.013,.035,gasket,"head",.003)
    barrel("Helmet brushed latch ring "+side,p+unit*.010,p+unit*.017,.0313,metal,"head",.0013,36)
    barrel("Ceramic ear plate "+side,p+unit*.018,p+unit*.023,.0275,joint_tan,"head",.003,40)
    barrel("Ear hub "+side,p+unit*.022,p+unit*.025,.011,metal,"head",.001)
    for k in range(4):
        a=k*math.tau/4+.785
        fastener("Helmet service screw",p+unit*.0236+Vector((0,.0185*math.cos(a),.0185*math.sin(a))),unit,"head",.004)

def joint(name,p,side,group,rad):
    u=Vector((side,0,0));p=Vector(p)
    barrel(name+" elastomer hinge",p-u*rad*.70,p+u*rad*.90,rad,gasket,group,.0041)
    barrel(name+" anodized spring washer",p+u*rad*.84,p+u*rad*1.023,rad*.87,dark_metal,group,.002,32)
    barrel(name+" outer titanium ring",p+u*rad*.997,p+u*rad*1.081,rad*.73,metal,group,.0012,30)
    barrel(name+" dust seal",p+u*rad*1.064,p+u*rad*1.113,rad*.63,seam,group,.0011,30)
    barrel(name+" central service cap",p+u*rad*1.096,p+u*rad*1.161,rad*.53,joint_tan,group,.002,28)
    for j in range(3):
        t=(j/3+.12)*math.tau
        point=p+u*rad*1.16+Vector((0,math.cos(t)*rad*.33,math.sin(t)*rad*.33))
        fastener(name+" hub bolt",point,u,group,max(.0024,rad*.038))
    barrel(name+" bearing end",p+u*rad*1.157,p+u*rad*1.178,rad*.138,metal,group,.0008,14)

for sign,side in [(-1,"L"),(1,"R")]:
    hip=(sign*.145,.01,.943);knee=(sign*.153,-.041,.542);ankle=(sign*.157,-.006,.151)
    shoulder=(sign*.215,-.004,1.396);elbow=(sign*.269,-.027,1.132);wrist=(sign*.245,-.118,.915)
    for part,origin in [("thigh",hip),("shin",knee),("boot",ankle),
                         ("upper_arm",shoulder),("forearm",elbow),("hand",wrist)]:
        anchor(f"{part}.{side}",origin)
    g=lambda part: f"{part}.{side}"
    joint("Hip",hip,sign,g("thigh"),.070)
    fastener("Pelvic earth lug", (hip[0]+sign*.023,hip[1]-.067,hip[2]+.025),(sign*.78,-.60,.07),"pelvis",.0045)
    tube("Pelvic clip gasket",[(sign*x,y,z) for x,y,z in
       [( .073,-.064,.916),(.134,-.064,.930),(.171,-.025,.949),(.176,.029,.957),(.155,.081,.955)]],.00131,seam,"pelvis",7)
    armor_segment("Thigh",hip,knee,.092,.084,g("thigh"))
    joint("Knee",knee,sign,g("shin"),.058)
    armor_segment("Shin",knee,ankle,.075,.078,g("shin"))
    orb("Recessed knee shield",(knee[0],knee[1]-.055,knee[2]-.006),(.046,.025,.049),joint_tan,g("shin"),32,20)
    tube("Knee brake hose",[(knee[0]-sign*.046,knee[1]+.040,knee[2]-.008),
      (knee[0]-sign*.040,knee[1]+.055,knee[2]-.024),
      (knee[0]-sign*.029,knee[1]+.049,knee[2]-.052),
      (knee[0]-sign*.038,knee[1]+.037,knee[2]-.066)],.0046,cable,g("shin"),8)
    joint("Ankle",ankle,sign,g("boot"),.038)
    ax=ankle[0]
    shell("Golf boot outsole",[(.017,.063,.133,ax,-.058),(.027,.064,.136,ax,-.056),
                             (.045,.058,.129,ax,-.058)],sole,g("boot"),.63,36)
    shell("Ivory perimeter welt",[(.038,.060,.130,ax,-.059),(.044,.059,.131,ax,-.058),
                             (.048,.058,.128,ax,-.057)],joint_tan,g("boot"),.68,36)
    shoe=[(.040,.059,.127,ax,-.059),(.061,.061,.132,ax,-.056),
          (.082,.059,.124,ax,-.060),(.100,.056,.113,ax,-.060),(.124,.047,.063,ax,-.024),
          (.145,.041,.045,ax,-.008)]
    shell("Golf boot upper",shoe,paint,g("boot"),.73,44)
    toe_seam=[ring_sample(shoe,.059+.014*(1-abs(2*i/20-1)),(-2.87+i/20*2.56),.73,.00145)
              for i in range(21)]
    tube("Boot curved forepart stitch",toe_seam,.00125,seam,g("boot"),6)
    for i in range(5):
        gnd=-.087-i*.016; top=.122-i*.007
        for direction in (-1,1):
            p=(ax+direction*(.024+i*.0012),gnd,top-.004)
            barrel("Machined boot eyelet",p,(p[0],p[1],p[2]+.0034),.0032,dark_metal,g("boot"),.00065,12)
        # Crossed braided arcs over the toe box, not printed stripes.
        if i<4:
            for direction in (-1,1):
                a=(ax+direction*(.025+i*.0012),gnd,top)
                b=(ax-direction*(.025+(i+1)*.0012),gnd-.016,top-.007)
                tube("Round crossed boot lace",
                     [a,(a[0]*.63+b[0]*.37,gnd-.005,top+.006),
                      (a[0]*.37+b[0]*.63,gnd-.011,top+.004),b],.0018,lace,g("boot"),7)
    for j in range(8):
        y=-.157+j*.025
        for direction in (-1,1):
            x=ax+direction*(.049 if j>1 else .043)
            barrel("Molded outsole grip", (x,y,.019),(x,y,.030),.011,sole,g("boot"),.001,12)
    joint("Shoulder",shoulder,sign,g("upper_arm"),.062)
    shoulder_pos=Vector(shoulder);side_dir=Vector((sign,0,0))
    barrel("Shoulder scalloped gasket carrier",shoulder_pos+side_dir*.002,shoulder_pos+side_dir*.043,.073,
           gasket,g("upper_arm"),.008,36)
    barrel("Shoulder circular support",shoulder_pos+side_dir*.041,shoulder_pos+side_dir*.061,.065,
           dark_metal,g("upper_arm"),.004,36)
    orb("Shoulder capped ceramic cup",shoulder_pos+side_dir*.060+Vector((0,-.007,.014)),(.035,.071,.083),paint,g("upper_arm"),44,30)
    for j in range(3):
        q=(j/3+.12)*math.tau;p=shoulder_pos+side_dir*.092+Vector((0,.042*math.cos(q),.045*math.sin(q)))
        fastener("Shoulder panel hardware",p,side_dir,g("upper_arm"),.0038)
    tube("Shoulder radial closure",[(shoulder_pos.x+sign*(.087-.023*(i/17)),shoulder_pos.y+.057*math.cos(1.3+i*.126),
         shoulder_pos.z+.064*math.sin(1.3+i*.126)) for i in range(18)],.00122,seam,g("upper_arm"),6)
    armor_segment("Upper arm",shoulder,elbow,.067,.067,g("upper_arm"))
    joint("Elbow",elbow,sign,g("forearm"),.049)
    armor_segment("Forearm",elbow,wrist,.069,.056,g("forearm"))
    orb("Glove palm",(wrist[0],wrist[1]-.003,wrist[2]-.041),(.032,.026,.057),gasket,g("hand"))
    shell("Glove tapered dorsal armor", [
      (wrist[2]-.077,.017,.012,wrist[0]+sign*.017,wrist[1]-.004),
      (wrist[2]-.063,.024,.020,wrist[0]+sign*.018,wrist[1]-.006),
      (wrist[2]-.031,.025,.020,wrist[0]+sign*.016,wrist[1]-.007),
      (wrist[2]-.008,.018,.016,wrist[0]+sign*.015,wrist[1]-.002),
    ],paint,g("hand"),.59,32)
    # Detail stays on the back of the hand; finger contact surfaces are
    # untouched so existing fit on the shaft is retained.
    for j in range(3):
        fastener("Glove knuckle rivet", (wrist[0]+sign*(.036-j*.002),wrist[1]-.009,wrist[2]-.026-j*.015),
                 (sign,0,0),g("hand"),.0024)
    for j in range(4):
        x=wrist[0]+((j-1.5)*.014)
        z=wrist[2]-.076
        coords=[(x,wrist[1],z),(x,wrist[1]-.009,z-.022),
                (x,wrist[1]-.023,z-.036),(x,wrist[1]-.037,z-.033)]
        for idx,(a,b) in enumerate(zip(coords,coords[1:])):
            barrel("Grip finger",a,b,.0075-idx*.0012,paint if idx==0 else gasket,g("hand"),.001,12)
    barrel("Pivoting thumb",(wrist[0]-sign*.019,wrist[1]-.028,wrist[2]-.042),
           (wrist[0]-sign*.044,wrist[1]-.046,wrist[2]-.056),.010,gasket,g("hand"),.0015,14)

# Editable source keeps each panel, line, and fastener independent.
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/"links-golfer.blend"))

# Browser glTF joins rigid detail by material within EACH pivot. This avoids
# hundreds of extra depth and color calls, with no cross-pivot welding. Baked
# modifier normals and all authored transforms are kept.
for anchor_name,pivot in groups.items():
    by_material={}
    for child in list(pivot.children):
        if child.type=="MESH":
            by_material.setdefault(child.data.materials[0],[]).append(child)
    for material,parts in by_material.items():
        bpy.ops.object.select_all(action="DESELECT")
        for part in parts:part.select_set(True)
        active=parts[0];bpy.context.view_layer.objects.active=active
        bpy.ops.object.convert(target="MESH")
        if len(parts)>1:bpy.ops.object.join()
        active=bpy.context.view_layer.objects.active
        active.name=f"{anchor_name} | {material.name}"
        active["rigid_blender_components"]=len(parts)

bpy.ops.export_scene.gltf(filepath=str(OUT/"links-golfer.glb"),export_format='GLB',export_animations=False,
                         export_materials='EXPORT',export_yup=True,export_apply=True,export_extras=True,
                         export_image_format="WEBP",export_image_quality=94,
                         export_draco_mesh_compression_enable=True,
                         export_draco_mesh_compression_level=7,
                         export_draco_position_quantization=17,
                         export_draco_normal_quantization=12,
                         export_draco_texcoord_quantization=15)
print("GLTF_READY",sum(o.type=='MESH' for o in bpy.data.objects), (OUT/"links-golfer.glb").stat().st_size)
