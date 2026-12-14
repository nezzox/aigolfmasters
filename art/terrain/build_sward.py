"""Bake periodic blade-scale data and short undergrowth with Blender.
blender -b -t 3 --python art/terrain/build_sward.py -- golf-render-lab/assets
"""
import math
from pathlib import Path
import sys
import bpy
import numpy as np

out = Path(sys.argv[sys.argv.index("--") + 1])
out.mkdir(parents=True, exist_ok=True)
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
N = 512

def noise(count, rng):
    n = rng.uniform(0, 1, (count, count))
    a = np.arange(N)*count/N
    i = a.astype(int)
    f = a-i
    f = f*f*(3-2*f)
    b = i[:,None]
    return (n[b,i]*(1-f)+n[b,(i+1)%count]*f)*(1-f[:,None])+(n[(b+1)%count,i]*(1-f)+n[(b+1)%count,(i+1)%count]*f)*f[:,None]

for kind,n,low,high,width,spread,seed in [
    ('rough',4300,9,38,3.8,1.52,71),
    ('fairway',7200,6,24,2.7,.67,72),
    ('green',10500,4,13,1.9,.45,73)
]:
    rng=np.random.default_rng(seed)
    patch=noise(16,rng); rooting=noise(46,rng); grain=noise(171,rng)
    surface=(.14+.09*rooting+.06*grain).astype(np.float32)
    color=(.27+.11*patch+.15*grain).astype(np.float32)
    dry=np.zeros_like(color)
    for sz in range(n):
        cx,cy=rng.integers(0,N,2)
        length=rng.uniform(low,high)
        brush_angle=.46+(.73*math.sin(cx*.016)+.55*math.cos(cy*.019))*.39
        # Recover an independently sampled signed direction without flipping
        # the long mowing-scale stripe already baked into the terrain.
        angle=brush_angle+rng.uniform(-spread,spread)+(math.pi if rng.random()<.30 else 0)
        dx,dy=math.cos(angle),math.sin(angle)
        thickness=rng.uniform(width*.48,width)
        bend=rng.uniform(-.135,.135)
        xmin,xmax=sorted((0,dx*length));ymin,ymax=sorted((0,dy*length))
        pad=int(thickness+abs(bend)*length+2)
        yy,xx=np.mgrid[math.floor(ymin)-pad:math.ceil(ymax)+pad+1,math.floor(xmin)-pad:math.ceil(xmax)+pad+1]
        along=(xx*dx+yy*dy)/length
        t=np.clip(along,0,1)
        across=xx*dy-yy*dx-bend*length*t*t
        wide=thickness*(.23+.77*(1-t)**.61)
        rim=np.clip((wide-np.abs(across))*.85+.16,0,1)
        root=np.clip(along*4,0,1)*np.clip((1-along)*5,0,1)
        mask=rim*root
        ridge=np.clip(1.-np.abs(across)/(wide+.08),0,1)
        lift=mask*(.34+.37*rng.random())*(.44+.56*t)*(0.55+.45*ridge)
        iy,ix=(cy+yy)%N,(cx+xx)%N
        h=surface[iy,ix]
        raised=lift>h*.87
        leaf=.46+.48*rng.random()
        shade=np.clip(leaf*(.74+.28*ridge)+.16*t,0,1)
        color[iy,ix]=np.where(raised,np.maximum(color[iy,ix]*.70,shade*mask),color[iy,ix])
        dry[iy,ix]=np.where(raised,rng.uniform(0,.95)*mask,dry[iy,ix])
        surface[iy,ix]=np.maximum(h,lift)
    slope_scale={'rough':1.32,'fairway':.84,'green':.64}[kind]
    sx=(np.roll(surface,-1,1)-np.roll(surface,1,1))*slope_scale
    sy=(np.roll(surface,-1,0)-np.roll(surface,1,0))*slope_scale
    data=np.dstack((.5-.5*sx,.5-.5*sy,color,np.clip(.18+.21*patch+.42*dry,0,1))).astype(np.float32)
    image=bpy.data.images.new('Sward '+kind,width=N,height=N,alpha=True)
    image.colorspace_settings.name='Non-Color'
    image.alpha_mode='CHANNEL_PACKED'
    image.pixels.foreach_set(np.clip(data,0,1).ravel())
    image.filepath_raw=str(out/f'sward-{kind}.png')
    image.file_format='PNG'
    image.save()

mat=bpy.data.materials.new('Short_sward_blades')
mat.use_nodes=True
p=mat.node_tree.nodes.get('Principled BSDF')
p.inputs['Base Color'].default_value=(.092,.131,.026,1)
p.inputs['Roughness'].default_value=.82
mat.use_backface_culling=False
for i in range(3):
    rng=np.random.default_rng(38+i)
    verts=[];faces=[]
    for j in range(7):
        x,y=rng.uniform(-.078,.078,2)
        ang=rng.uniform(0,2*math.pi);sin,cos=math.sin(ang),math.cos(ang)
        h=rng.uniform(.035,.104)
        width=rng.uniform(.0028,.0068)
        outwards=rng.uniform(.015,.058)
        base=len(verts)
        for t,side in [(0,-1),(0,1),(.48,-.62),(.48,.62),(1,0)]:
            bend=outwards*t*t
            verts.append((x+cos*bend-sin*width*side,y+sin*bend+cos*width*side,h*(t-.018)))
        faces.extend(((base,base+1,base+3),(base,base+3,base+2),(base+2,base+3,base+4)))
    me=bpy.data.meshes.new(f'Low grass {i}');me.from_pydata(verts,[],faces)
    o=bpy.data.objects.new(f'Sward_Prototype_{i}',me);bpy.context.collection.objects.link(o)
    o.data.materials.append(mat)
    for face in o.data.polygons:face.use_smooth=True
bpy.ops.export_scene.gltf(filepath=str(out/'sward-undergrowth.glb'),export_format='GLB')
