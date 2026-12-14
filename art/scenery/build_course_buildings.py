"""Reusable Blender golf-course architecture kit.
blender -b -t 6 --python art/scenery/build_course_buildings.py -- output_dir
Native model units: metres. Faces look out in Blender -Y (GLTF +Z).
"""
import math
from pathlib import Path
import sys
import bpy
import numpy as np

OUT=Path(sys.argv[sys.argv.index("--")+1]).resolve();OUT.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
S=256
Y,X=np.mgrid[0:S,0:S];u=X/S;v=Y/S
r=np.random.default_rng(7950)
noise=r.normal(0,.026,(S,S))
cloud=.048*np.sin(u*math.tau*3 + np.cos(v*math.tau*2))+.023*np.cos(v*math.tau*11-u*math.tau*4)

def rgb(h):
    x=tuple(int(h[i:i+2],16)/255 for i in [0,2,4])
    return tuple(v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in x)

def image(name,values,norm=False):
    if values.ndim==2:values=np.repeat(values[:,:,None],3,axis=-1)
    rgba=np.ones((S,S,4),dtype=np.float32);rgba[:,:,:3]=np.clip(values,0,1)
    im=bpy.data.images.new(name,S,S,alpha=False)
    im.colorspace_settings.name="Non-Color" if norm else "sRGB"
    im.pixels.foreach_set(rgba.ravel());im.filepath_raw=str(OUT/(name+".png"));im.file_format="PNG"
    im.save();im.pack()
    return im

def material(name,color,rough=.7,metal=0,style=None):
    m=bpy.data.materials.new(name);m.use_nodes=True;m.diffuse_color=(*rgb(color),1)
    nodes=m.node_tree.nodes;links=m.node_tree.links
    p=nodes.get("Principled BSDF")
    p.inputs["Base Color"].default_value=(*rgb(color),1)
    p.inputs["Roughness"].default_value=rough;p.inputs["Metallic"].default_value=metal
    if not style:return m
    # Detail tiles use a 0.9–1.4 metre repeat set by the render adapter.
    # Staggered courses have actual bump response, not painted white outlines.
    height=noise*.23
    grain=noise+cloud
    if style in ("ashlar","brick","tile","slate"):
        rows={"ashlar":4,"brick":11,"tile":5,"slate":5}[style]
        cols={"ashlar":3,"brick":4,"tile":4,"slate":5}[style]
        row=np.floor(v*rows);uu=np.mod(u*cols+row*.50+.036*np.sin(v*math.tau*3),1)
        vv=np.mod(v*rows,1)
        vertical=np.minimum(uu,1-uu)
        horizontal=np.minimum(vv,1-vv)
        flag=np.minimum(vertical,horizontal)
        mortar=np.clip((.056-flag)/.045,0,1)
        varied=.065*np.sin(np.floor(u*cols+row*.50)*14.4+row*6.51)
        height+=(1-mortar)*(.19 if style in ("tile","slate") else .26)
        grain+=(varied-.18*mortar) if style in ("tile","slate") else varied-.15*mortar
        if style=="tile":
            height+=np.cos(uu*math.tau)*.10
            grain+=np.cos(uu*math.tau)*.071
    elif style in ("timber","steel"):
        wave=np.mod((v if style=="timber" else u)*(7 if style=="timber" else 8),1)
        seam=np.clip((wave-.84)/.137,0,1)
        height+=.23*seam
        grain+=-.12*seam + .013*np.sin((u if style=="timber" else v)*math.tau*22)
    elif style=="plaster":
        height+=cloud*.43
        grain+=.05*np.cos(v*math.tau*2)
    c=np.array(tuple(int(color[j:j+2],16)/255 for j in [0,2,4]))
    vals=c[None,None,:]*(1+grain[:,:,None])
    tex=nodes.new("ShaderNodeTexImage");tex.image=image(name+"_A",vals)
    links.new(tex.outputs["Color"],p.inputs["Base Color"])
    dx=(np.roll(height,1,1)-np.roll(height,-1,1))*1.45
    dy=(np.roll(height,1,0)-np.roll(height,-1,0))*1.45
    normal=np.stack((dx,dy,np.ones_like(dx)),axis=-1)
    normal=normal/np.linalg.norm(normal,axis=-1,keepdims=True)*.5+.5
    nm=nodes.new("ShaderNodeTexImage");nm.image=image(name+"_N",normal,True)
    nmap=nodes.new("ShaderNodeNormalMap");nmap.inputs["Strength"].default_value=.65
    links.new(nm.outputs["Color"],nmap.inputs["Color"]);links.new(nmap.outputs["Normal"],p.inputs["Normal"])
    return m

mats={}
for args in [
 ("Wall_Ashlar","aa9e88",.92,0,"ashlar"),("Wall_CoastalSiding","c4bcaa",.87,0,"timber"),
 ("Wall_RedBrick","a88067",.94,0,"brick"),("Wall_CreamPlaster","d6c6ab",.89,0,"plaster"),
 ("Wall_Sandstone","c9aa81",.95,0,"ashlar"),("Wall_OiledTimber","8f846a",.85,0,"timber"),
 ("Roof_GreySlate","555957",.91,0,"slate"),("Roof_Terracotta","92533c",.91,0,"tile"),
 ("Roof_StandingSeam","67726c",.68,.22,"steel"),("Roof_FlatMasonry","a49372",.94,0,"plaster"),
 ("Trim_Limestone","c3b292",.88,0,None),("Trim_Painted","ded5c0",.69,.06,None),
 ("Trim_Bronze","5e5546",.64,.32,None),("Trim_DarkTimber","544b41",.89,0,None),
 ("Glass_Reflection","566f72",.30,.42,None),("Shade_Reveal","30302d",.93,0,None),
 ("Door_Painted","495952",.63,.02,None),("Door_FadedBlue","537171",.63,.02,None),
 ("Glass_Warm","607476",.38,.26,None),("Hinge_Metal","5e5853",.56,.64,None),
]:
    mats[args[0]]=material(*args)
buckets={};root=None

def start(name):
    global root,buckets
    root=bpy.data.objects.new(name,None);bpy.context.scene.collection.objects.link(root);buckets={}

def finish():
    for m,(verts,faces) in buckets.items():
        mesh=bpy.data.meshes.new(root.name+"_"+m)
        mesh.from_pydata(verts,[],faces);mesh.update()
        uv=mesh.uv_layers.new(name="MetreUV")
        for p in mesh.polygons:
            axis=max(range(3),key=lambda d:abs(p.normal[d]))
            for i in p.loop_indices:
                a,b,c=verts[mesh.loops[i].vertex_index]
                uv.data[i].uv=(b,c) if axis==0 else (a,c) if axis==1 else (a,b)
        ob=bpy.data.objects.new(root.name+"_"+m,mesh);bpy.context.scene.collection.objects.link(ob)
        ob.data.materials.append(mats[m]);ob.parent=root

def block(m,x,z,w,h,out=.02,d=.04):
    # x: horizontal centre, z: vertical centre; out: centre depth.
    verts,faces=buckets.setdefault(m,([],[]));s=len(verts)
    a,b=x-w*.5,x+w*.5;c,e=z-h*.5,z+h*.5;g,j=-out-d*.5,-out+d*.5
    verts.extend([(a,g,c),(b,g,c),(b,g,e),(a,g,e),(a,j,c),(b,j,c),(b,j,e),(a,j,e)])
    faces.extend(tuple(s+i for i in f) for f in (
      (0,1,2,3),(7,6,5,4),(1,5,6,2),(4,0,3,7),(3,2,6,7),(4,5,1,0)))

def window(name,w,h,trim,sill,glazed,shutters=False,arch=False):
    start(name);block("Shade_Reveal",0,h*.5,w+.108,h+.10,.023,.042)
    block(glazed,0,h*.5,w-.069,h-.060,.042,.024)
    for x in (-w/2,w/2):block(trim,x,h*.5,.087,h+.10,.083,.101)
    block(trim,0,h-.001,w+.092,.105,.093,.132)
    block(sill,0,-.061,w+.224,.102,.164,.312)
    block(trim,0,h*.59,w-.05,.043,.066,.041)
    block(trim,0,h*.5,.043,h-.09,.074,.044)
    if shutters:
        for i in (-1,1):
            block("Door_FadedBlue",i*(w/2+.189),h*.51,.255,h-.01,.052,.061)
            for rail in range(6):block("Trim_Bronze",i*(w/2+.189),h*.16+rail*h*.13,.204,.014,.088,.012)
    if arch:
        for k in range(7):
            x=(k-3)*(w+.08)/7
            y=h+.08+.14*math.cos(x/(w+.09)*math.pi)
            block(sill,x,y,(w+.09)/6.7,.095,.105,.137)
    finish()

window("Sash_Stone",1.24,1.35,"Trim_Painted","Trim_Limestone","Glass_Reflection",arch=True)
window("Sash_Coastal",1.27,1.34,"Trim_Painted","Trim_DarkTimber","Glass_Reflection",shutters=True)
window("Sash_Mediterranean",1.13,1.38,"Trim_DarkTimber","Trim_Limestone","Glass_Reflection",shutters=True,arch=True)
window("Sash_Clubhouse",1.93,1.69,"Trim_Painted","Trim_Limestone","Glass_Warm")
window("Sash_Desert",1.81,1.46,"Trim_Bronze","Trim_Limestone","Glass_Reflection")
window("Sash_Service",.67,.67,"Trim_DarkTimber","Trim_DarkTimber","Glass_Reflection")

def door(name,width,height,frame,finish_,club=False):
    start(name)
    block("Shade_Reveal",0,height*.5,width+.113,height+.08,.024,.044)
    block(finish_,0,height*.50,width-.065,height-.074,.056,.053)
    for x in (-width/2,width/2):block(frame,x,height*.53,.102,height*1.04,.101,.142)
    block(frame,0,height-.014,width+.15,.128,.116,.153)
    block("Trim_Limestone",0,.055,width+.266,.112,.156,.30)
    for i in (-1,1):
        block("Hinge_Metal",i*width*.406,height*.45,.032,height*.54,.091,.022)
    block("Trim_Bronze",width*.28,height*.478,.072,.036,.122,.054)
    if club:
        block("Glass_Warm",-.38,height*.62,width*.31,height*.47,.090,.034)
        block("Glass_Warm",.38,height*.62,width*.31,height*.47,.090,.034)
        for x in (-width*.59,width*.59):block(frame,x,height*.6,.16,height*.94,.141,.231)
        block("Roof_GreySlate",0,height+.113,width+.49,.122,.283,.51)
    else:
        for t in (.26,.68):block(frame,0,height*t,width*.70,.036,.091,.025)
    finish()

door("Entry_House",1.19,2.34,"Trim_Painted","Door_Painted")
door("Entry_Club",2.0,2.48,"Trim_Limestone","Trim_DarkTimber",True)
door("Entry_Shed",1.70,2.16,"Trim_DarkTimber","Door_FadedBlue")
start("Eave_Coastal")
block("Trim_Painted",0,0,1,.150,.035,.126)
block("Trim_Bronze",0,.041,1,.068,.077,.089)
finish()
start("Eave_Stone")
block("Trim_Limestone",0,0,1,.159,.039,.127)
block("Trim_DarkTimber",0,.055,1,.059,.065,.09)
finish()
start("Eave_Desert")
block("Wall_CreamPlaster",0,0,1,.28,.022,.120)
block("Trim_Limestone",0,.12,1,.10,.043,.137)
finish()
start("Chimney_Stack")
block("Wall_RedBrick",0,.45,.48,.9,0,.51)
block("Trim_Limestone",0,.89,.56,.11,0,.575)
for x in (-.11,.11):block("Roof_Terracotta",x,1.013,.16,.22,0,.175)
finish()
start("Club_Pediment")
verts,faces=buckets.setdefault("Trim_Limestone",([],[]))
verts.extend([(-2.22,-.31,0),(2.22,-.31,0),(0,-.31,1.43),
              (-2.22,-.03,0),(2.22,-.03,0),(0,-.03,1.43)])
faces.extend([(0,1,2),(5,4,3),(3,4,1,0),(1,4,5,2),(0,2,5,3)])
block("Trim_Limestone",0,0,4.62,.155,.184,.39)
block("Trim_DarkTimber",0,.117,4.04,.073,.308,.085)
for x in [-1.57,-.63,.63,1.57]:
    block("Trim_Painted",x,-.21,.185,.31,.152,.30)
block("Trim_Painted",0,.55,.44,.47,.319,.117)
block("Glass_Reflection",0,.55,.319,.352,.387,.022)
finish()
start("Drainpipe")
block("Trim_Bronze",0,.50,.056,1,.101,.056)
for y in (.22,.73):block("Hinge_Metal",0,y,.075,.035,.095,.064)
finish()
# Expose the wall and roof materials without a visible sample prop. These
# do not appear in the runtime scene; they carry baked Blender PBR maps.
start("Material_Library")
for n,m in enumerate(mats):
    block(m,n*.08,0,.05,.05)
finish()
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/"course-buildings.blend"))
bpy.ops.export_scene.gltf(filepath=str(OUT/"course-buildings.glb"),export_format="GLB",
    export_animations=False,export_image_format="WEBP",export_image_quality=90,
    export_draco_mesh_compression_enable=True,export_draco_mesh_compression_level=7,
    export_draco_position_quantization=15,export_draco_normal_quantization=10,
    export_draco_texcoord_quantization=13)
print("BLENDER_HOUSE_LIBRARY",len([o for o in bpy.data.objects if o.type=="EMPTY"]), (OUT/"course-buildings.glb").stat().st_size,flush=True)
