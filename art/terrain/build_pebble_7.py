"""Make the Pebble 7 render overlay from existing game samples. Blender only.
Run: blender -b -t 6 --python art/terrain/build_pebble_7.py -- source.json output_dir
"""
import bpy
import json
import math
import numpy as np
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt
from pathlib import Path
import random
import sys

src, out = map(Path, sys.argv[sys.argv.index("--") + 1:])
out = out.resolve()
out.mkdir(parents=True, exist_ok=True)
data = json.loads(src.read_text())
x0, x1, z0, z1 = data["rect"]
nx, nz = data["nx"], data["nz"]
grid = np.asarray(data["grid"], dtype=np.float64).reshape((nz+1, nx+1))
lies = np.asarray(data["lies"], dtype=np.uint8).reshape((nz+1,nx+1))
palette = data["palette"]
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
rng = random.Random(756170)
land = bpy.data.collections.new("PEBBLE_7_LAND_RENDER_ONLY")
bpy.context.scene.collection.children.link(land)
flora = bpy.data.collections.new("FESCUE_PROTOTYPES")
bpy.context.scene.collection.children.link(flora)
raw_exact = {(x,z):h for x,z,h in data["exact"]}

def smooth(a,b,x):
    t=max(0.,min(1.,(x-a)/(b-a)))
    return t*t*(3.-2.*t)

def vtx(x,z,y=None):
    return (x,-z,H(x,z) if y is None else y)

def cells(x,z):
    return max(0.,min(nx-1.e-6,(x-x0)/(x1-x0)*nx)), max(0.,min(nz-1.e-6,(z-z0)/(z1-z0)*nz))

def H(x,z):
    # All modeled surfaces use survey height interpolation; there is no
    # manufactured depression or new physical geometry at a sand boundary.
    if (x,z) in raw_exact:
        return raw_exact[(x,z)]
    u,v=cells(x,z)
    i,j=int(u),int(v);a,b=u-i,v-j
    return (1-b)*((1-a)*grid[j,i]+a*grid[j,i+1])+b*((1-a)*grid[j+1,i]+a*grid[j+1,i+1])

def read_lie(x,z):
    i,j=cells(x,z)
    return palette[lies[round(j),round(i)]]

def inring(r,x,z):
    close=False;a,b=r[-1]
    for c,d in r:
        if ((b>z)!=(d>z)) and x < a+(c-a)*(z-b)/(d-b):
            close=not close
        a,b=c,d
    return close

def subdivide(ring,maxlen=.31):
    result=[]
    for a,b in zip(ring,ring[1:]+ring[:1]):
        d=math.dist(a,b)
        if d<1.e-4:continue
        n=math.ceil(d/maxlen)
        result.extend((a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n) for i in range(n))
    return result

def texture_save(name,values,normal=False):
    n=values.shape[0]
    if values.ndim==2: values=np.repeat(values[:,:,None],3,axis=-1)
    rgba=np.ones((n,n,4),dtype=np.float32)
    if not normal:
        values=np.where(values<=.0031308,12.92*values,1.055*np.power(values,1/2.4)-.055)
    rgba[:,:,:3]=np.clip(values,0.,1.)
    img=bpy.data.images.new(name,n,n,alpha=False)
    img.colorspace_settings.name="Non-Color" if normal else "sRGB"
    img.pixels.foreach_set(rgba.ravel())
    img.file_format="PNG"
    img.filepath_raw=str(out/(name+".png"))
    img.save()
    img.pack()
    return img

def periodic_noise(count,n=512,seed=1,stretch=1):
    r=np.random.default_rng(seed)
    f=r.random((count,count*stretch))
    axis=np.arange(n)*count/n
    yr=np.floor(axis).astype(int); fy=(axis-yr); fy=fy*fy*(3-2*fy)
    xr=np.floor(axis*stretch).astype(int); fx=(axis*stretch-xr); fx=fx*fx*(3-2*fx)
    a=f[yr[:,None],xr[None,:]]
    b=f[yr[:,None],(xr+1)[None,:]%(count*stretch)]
    c=f[(yr+1)[:,None]%count,xr[None,:]]
    d=f[(yr+1)[:,None]%count,(xr+1)[None,:]%(count*stretch)]
    return ((1-fy[:,None])*((1-fx[None,:])*a+fx[None,:]*b)+fy[:,None]*((1-fx[None,:])*c+fx[None,:]*d))

def rgb(c):
    return tuple((v/255.)/12.92 if v/255.<=.04045 else ((v/255.+.055)/1.055)**2.4 for v in c)

def make_mat(name,c,roughness,kind):
    n=512
    a=periodic_noise(25,seed=41);b=periodic_noise(70,seed=82);cnoise=periodic_noise(91,seed=139,stretch=3)
    p=periodic_noise(8,seed=73);dust=periodic_noise(173,seed=7,stretch=2)
    if kind=="sand":
        axis=np.arange(n)[:,None]/n
        # Roughly one narrow rake tooth spacing; break the line with tracked sand.
        track=np.sin(2*np.pi*(44*axis+cnoise*.075 + p*.29))
        dark=(track*.5+.5)**8
        grooves=dark*(.24+.37*a+.27*p)
        mottling=.87+a*.18+p*.15+dust*.083-grooves*.14
        heights=p*.08+b*.10+dust*.31-grooves*.20
    elif kind=="rock":
        layer=periodic_noise(21,seed=5,stretch=5)
        mottling=.64+layer*.27+p*.32 + dust*.15
        heights=layer*.3+dust*.14+b*.19
    else:
        blades=periodic_noise(54,seed=24,stretch=6)
        greens=kind=="green"
        mottling=.77+p*.17+a*.20+blades*(.26 if not greens else .20)+b*.18
        heights=(.16 if greens else .21)*blades + a*.10+b*.14+dust*.16
    albedo=np.asarray(rgb(c))[None,None,:]*mottling[:,:,None]
    dx=(np.roll(heights,-1,axis=1)-np.roll(heights,1,axis=1))*1.40
    dy=(np.roll(heights,-1,axis=0)-np.roll(heights,1,axis=0))*1.37
    norm=np.stack((-dx,-dy,np.ones((n,n))),axis=-1)
    norm=norm/np.linalg.norm(norm,axis=-1,keepdims=True)
    m=bpy.data.materials.new(name)
    m.use_nodes=True;m.diffuse_color=(*rgb(c),1)
    nodes=m.node_tree.nodes
    shader=nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value=roughness
    tex=nodes.new("ShaderNodeTexImage")
    tex.image=texture_save(name+"_albedo",albedo)
    # GroundTint carries the mowing pass, local shade, and soft bunker edge.
    layer=nodes.new("ShaderNodeVertexColor")
    layer.layer_name="GroundTint"
    mix=nodes.new("ShaderNodeMixRGB");mix.blend_type="MULTIPLY"
    mix.inputs[0].default_value=1.
    m.node_tree.links.new(tex.outputs["Color"],mix.inputs[1])
    m.node_tree.links.new(layer.outputs["Color"],mix.inputs[2])
    m.node_tree.links.new(mix.outputs["Color"],shader.inputs["Base Color"])
    normal=nodes.new("ShaderNodeTexImage")
    normal.image=texture_save(name+"_normal",.5+.5*norm,True)
    nmap=nodes.new("ShaderNodeNormalMap")
    nmap.inputs["Strength"].default_value=.82 if kind=="sand" else .62
    m.node_tree.links.new(normal.outputs["Color"],nmap.inputs["Color"])
    m.node_tree.links.new(nmap.outputs["Normal"],shader.inputs["Normal"])
    return m

# Kinds share exactly the original contour, but contrast comes from real
# separate PBR materials, directional rake/brushed detail and micro-normals.
materials={
 "green":make_mat("Putting_green",(92,110,43),.91,"green"),
 "fairway":make_mat("Mowed_fairway",(104,116,53),.93,"turf"),
 "rough":make_mat("Coastal_rough",(117,110,67),.97,"turf"),
 "sand":make_mat("Raked_sand",(199,166,118),.91,"sand"),
 "rock":make_mat("Shale_and_soil",(122,110,94),.95,"rock"),
}
materials["tee"]=materials["fairway"];materials["heavy"]=materials["rough"]
materials["water"]=materials["rock"];materials["out"]=materials["rock"];materials["gravel"]=materials["rock"]

# Walk original positions and clips. Use exact source curves as constrained
# edges rather than painting sand on square pixels.
shapes=[];verts=[];edges=[]
def add_ring(r):
    points=subdivide(r)
    if len(points)<3:return
    i=len(verts);verts.extend(points)
    edges.extend((i+j,i+(j+1)%len(points)) for j in range(len(points)))
    return points

add_ring([(x0,z0),(x1,z0),(x1,z1),(x0,z1)])
for shape in data["contours"]:
    r=add_ring(shape["outline"])
    if not r:continue
    for hole in shape["holes"]:add_ring(hole)
    xs,zs=zip(*r)
    shapes.append((shape["kind"],r,shape["holes"],(min(xs),max(xs),min(zs),max(zs))))

for j in range(1,159):
    z=z0+(z1-z0)*j/159
    for i in range(1,183):
        x=x0+(x1-x0)*i/183
        if not (-24<x<25 and 80<z<132):verts.append((x,z))
for j in range(187):
    z=80+52*j/186
    for i in range(179):
        x=-24+49*i/178
        verts.append((x,z))
verts.extend(raw_exact)
print("Analyzing original contour constraints",len(verts),len(edges),flush=True)
plan,_,tris,_,_,_=delaunay_2d_cdt([Vector(v) for v in verts],edges,[],0,1.e-5,False)
print("Accepted mesh",len(plan),"points",len(tris),"faces",flush=True)

# Fast local neighbor index for the contrast/shade at any real bunker lip.
near_bins={}
bunkers=[]
for kind,r,holes,rng0 in shapes:
    if kind!="sand":continue
    bunkers.append(r)
    for x,z in r:
        cell=math.floor(x),math.floor(z)
        near_bins.setdefault(cell,[]).append((x,z))
def lip_distance(x,z):
    i,j=math.floor(x),math.floor(z)
    return min((math.hypot(x-u,z-v) for a in range(i-1,i+2) for b in range(j-1,j+2) for u,v in near_bins.get((a,b),())),default=1.6)

order={"sand":4,"green":3,"tee":2,"fairway":1,"rough":0}
def zone(x,z):
    best=read_lie(x,z)
    rank=order.get(best,-1) if best not in ["sand","green","fairway","tee"] else 0
    exact=None
    for kind,outline,holes,(a,b,c,d) in shapes:
        p=order[kind]
        if (exact is None or p>rank) and a<=x<=b and c<=z<=d and inring(outline,x,z) and not any(inring(h,x,z) for h in holes):
            rank,exact=p,kind
    # The low-res terrain lookup is approximate; if surrounded by surveyed
    # outlines, source contours take precedence over a snapped lookup.
    if exact:return exact
    if best in ["sand","green","tee","fairway"] and any(kind==best and a-.65<=x<=b+.65 and c-.65<=z<=d+.65 for kind,_,_,(a,b,c,d) in shapes):
        return "rough"
    return best

verts3=[vtx(x,z) for x,z in plan]
for x,z,required in data["exact"]:
    # CDT uses float plan coordinates; reconnect the known impact/stop/cup
    # point height at nearest inserted grid vertex.
    idx=min(range(len(plan)),key=lambda i:(plan[i].x-x)**2+(plan[i].y-z)**2)
    if (plan[idx].x-x)**2+(plan[idx].y-z)**2<1.e-8:
        verts3[idx]=vtx(plan[idx].x,plan[idx].y,required)

mesh=bpy.data.meshes.new("Constrained_Pebble7_original_measured_grade")
faces=[]
for f in tris:
    if len(f)!=3:continue
    (a,b,c)=(plan[i] for i in f)
    det=(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)
    if abs(det)>1.e-10:faces.append(f[::-1] if det>0 else f)
mesh.from_pydata(verts3,[],faces);mesh.update()
obj=bpy.data.objects.new("Pebble7_terrain_render",mesh);land.objects.link(obj)
ordered=list(dict.fromkeys(materials.values()))
for m in ordered:mesh.materials.append(m)
ix={k:ordered.index(mat) for k,mat in materials.items()}
uv=mesh.uv_layers.new(name="Playable_UV")
colors=mesh.color_attributes.new(name="GroundTint",type="FLOAT_COLOR",domain="CORNER")
mesh.color_attributes.active_color=colors
color_values=np.ones((len(mesh.loops),4),dtype=np.float32)
uv_values=np.zeros((len(mesh.loops),2),dtype=np.float32)
for f in mesh.polygons:
    x,z=f.center.x,-f.center.y
    kind=zone(x,z)
    h=f.center.z
    if f.normal.z<.80 and h<data["sea"]+3.1 and kind in ("rough","heavy","out"):kind="rock"
    f.material_index=ix.get(kind,ix["rough"]);f.use_smooth=True
    for li in f.loop_indices:
        p=plan[mesh.loops[li].vertex_index]
        u,v=p.x,p.y
        if kind=="sand":
            uv_values[li]=(.87*u-.43*v,.62*u+.55*v)
            d=lip_distance(u,v)
            # Contact shading follows the real edge, independent of flight/collision.
            shade=.54+.39*smooth(.0,.68,d)+.04*math.sin(1.7*u+.28*v)*smooth(.04,.18,d)
            tint=(shade,shade*.969,shade*.914)
        else:
            uv_values[li]=(.93*u+.15*v,-.14*u+.92*v)
            stripe=(1.-(math.tanh(math.sin((u*.78-v*.56)*1.62)*3.)+1.)*.5)
            mow=(.21 if kind=="green" else .13 if kind in ("fairway","tee") else 0.)
            patch=math.sin(.88*u+.78*v)*math.cos(.40*u-.61*v)
            shade=(.977+.021*patch)* (1.-stripe*mow)
            if kind in ("rough","heavy"):
                mottling=.69+.13*math.cos(u*.81+v*.44)+.12*math.sin(u*.32-v*.52)
                shade*=mottling
            tint=(shade,shade, shade*(.97 if kind in ("rough","heavy") else 1.))
        color_values[li,:3]=tint
uv.data.foreach_set("uv",uv_values.ravel())
colors.data.foreach_set("color",color_values.ravel())
obj["datum"] = "Read-only USGS 3DEP 5 m grid sample containing exact swing-start, cup and result fixture heights"
obj["source"] = "; ".join(data["credits"])

def tint_mat(name,rough=.92):
    m=bpy.data.materials.new(name);m.use_nodes=True
    p=m.node_tree.nodes.get("Principled BSDF")
    p.inputs["Roughness"].default_value=rough
    n=m.node_tree.nodes.new("ShaderNodeVertexColor");n.layer_name="GroundTint"
    m.node_tree.links.new(n.outputs["Color"],p.inputs["Base Color"])
    m.use_backface_culling=False
    return m

def mesh_colored(name,verts,faces,col,material,collection):
    me=bpy.data.meshes.new(name)
    me.from_pydata(verts,[],faces);me.update()
    o=bpy.data.objects.new(name,me);collection.objects.link(o)
    me.materials.append(material)
    color=me.color_attributes.new(name="GroundTint",type="FLOAT_COLOR",domain="POINT")
    me.color_attributes.active_color=color
    color.data.foreach_set("color",np.asarray(col,dtype=np.float32).ravel())
    for f in me.polygons:f.use_smooth=True
    return o

# Thin turf-boundary visual relief: a stepped exposed soil lip and a ragged
# turf braid with 0–10 cm visual relief, still ABOVE the existing sand grade.
# Width remains inside the mapped bunker contour. The playable surface below
# is the ORIGINAL mesh; there is no contact change or fake deeper floor.
lip_mat=tint_mat("Bunker_turf_root_cut")
lv=[];lf=[];lc=[]
for ring in bunkers:
    n=len(ring);off=len(lv)
    for i,(x,z) in enumerate(ring):
        prev=ring[(i+n-1)%n];nxt=ring[(i+1)%n]
        ux,uz=nxt[0]-prev[0],nxt[1]-prev[1];l=math.hypot(ux,uz)
        if l<.000001:ux,uz,l=1,0,1
        dx,dz=-uz/l,ux/l
        # Point-in-polygon normal handles convex and concave sections.
        probe=inring(ring,x+dx*.055,z+dz*.055)
        if not probe:dx,dz=-dx,-dz
        k=rng.random()
        sections=[(-.053,0.007,rgb((90,107,48))),
                  (-.019,.038+.029*k,rgb((110,122,57))),
                  (.022,.025+.060*k,rgb((86,88,49))),
                  (.063,.004+.020*k,rgb((101,76,45))),
                  (.178,.007,rgb((156,125,83)))]
        for d,y,col in sections:
            X,Z=x+d*dx,z+d*dz
            lv.append(vtx(X,Z,H(X,Z)+y));lc.append((*col,1.))
    for i in range(n):
        a,b=off+i*5,off+((i+1)%n)*5
        for j in range(4):lf.append((a+j,b+j,b+j+1,a+j+1))
lip=mesh_colored("Bunker_cut_turf_root_visual_only",lv,lf,lc,lip_mat,land)
lip["visual_relief_limit_m"]=.10

grass=tint_mat("Wind_combed_fescue")
for k in range(8):
    gv=[];gf=[];gc=[]
    # Uneven crowns, fine narrow blades, a few pale inflorescences. Cluster
    # groups are rig-free meshes run as GPU instances in the browser.
    for j in range(13+k%3):
        angle=rng.random()*math.tau
        dx,dz=math.cos(angle),math.sin(angle)
        ox,oz=rng.uniform(-.135,.135),rng.uniform(-.10,.10)
        blade_h=rng.uniform(.25,.68)*(.79 if j<9 else 1.13)
        width=rng.uniform(.008,.025)
        bend=rng.uniform(.24,.57)
        shade=rng.random()
        low=rgb((70+int(30*shade),71+int(25*shade),31))
        high=rgb((146+int(47*shade),142+int(31*shade),69+int(27*shade)))
        base=len(gv)
        for t in (0.,.24,.50,.76,.93,1.):
            x=ox+dx*bend*t*t+.06*t*t;z=oz+dz*bend*t*t
            y=blade_h*(t-.165*t*t*t)
            w=width*(1.-t)**.53+.003 if t<1 else .00015
            cc=tuple(a+(b-a)*t*.91 for a,b in zip(low,high))
            gv.extend(((x-dz*w,-(z+dx*w),y),(x+dz*w,-(z-dx*w),y)))
            gc.extend(((*cc,1.),(*cc,1.)))
        for p in range(5):gf.append((base+p*2,base+p*2+1,base+p*2+3,base+p*2+2))
        if j>=12 and k%3==0:
            # Fine seed on the tall silhouette (four sides, less than 2 cm).
            v=gv[-1]
            for i in range(4):
                t=i*math.pi*.5
                t1=t+math.pi*.5
                r=.009
                ix0=len(gv)
                gv.extend(((v[0]+r*math.cos(t),v[1]+r*math.sin(t),v[2]),
                           (v[0]+r*math.cos(t1),v[1]+r*math.sin(t1),v[2]),
                           (v[0]+.043*dx,v[1]-.043*dz,v[2]+.091)))
                gc.extend([(*rgb((183,162,100)),1.)]*3)
                gf.append((ix0,ix0+1,ix0+2))
    tuft=mesh_colored(f"Fescue_Prototype_{k}",gv,gf,gc,grass,flora)
    tuft.location=(0,0,0)

bpy.context.scene.world.color=(.35,.35,.35)
bpy.ops.wm.save_as_mainfile(filepath=str(out/"pebble-7-dryland.blend"))
bpy.ops.export_scene.gltf(filepath=str(out/"pebble-7-dryland.glb"),export_format="GLB",
                         export_animations=False,export_vertex_color="ACTIVE",
                         export_all_vertex_colors=False,
                         export_draco_mesh_compression_enable=True,
                         export_draco_mesh_compression_level=7,
                         export_draco_position_quantization=19,
                         export_draco_normal_quantization=12,
                         export_draco_texcoord_quantization=17,
                         export_draco_color_quantization=11,
                         export_image_format="WEBP",export_image_quality=94,
                         export_extras=True)
print("Built",len(faces),"land faces, ",len(lf),"root lip faces, and eight Blender fescue prototypes.",flush=True)
