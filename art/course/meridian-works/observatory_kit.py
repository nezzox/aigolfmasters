"""Original cream-marble and copper prefabs for The Meridian Works.
blender -b --python art/course/meridian-works/observatory_kit.py -- OUT [--render]
Blender Z-up / engine Y-up; integer indexed millimetres. Original meshes only.
"""
import json, math, sys, random
from pathlib import Path
import bpy
from mathutils import Vector

OUT=Path(sys.argv[sys.argv.index('--')+1]);OUT.mkdir(exist_ok=True,parents=True)
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
bpy.context.preferences.filepaths.save_version=0
rng=random.Random(2861991)
palette=[
 ('Ivory Carrara stone',(.84,.77,.62),21),          # 0
 ('Bone cream keystone',(.94,.857,.687),21),
 ('Warm limestone joint',(.48,.414,.33),21),
 ('Honey limestone',(.68,.57,.426),21),
 ('Burnished copper',(.734,.402,.228),23),          # 4
 ('Bright bronze edge',(.909,.617,.355),23),
 ('Deep umber copper',(.423,.211,.119),23),
 ('Turquoise copper patina',(.229,.546,.463),23),
 ('Blue-green enamel',(.063,.275,.266),23),        # 8
 ('Midnight celestial glass',(.064,.142,.197),23),
 ('Amber cabochon',(.926,.624,.244),55),
 ('Serpentine dark leaf',(.086,.203,.134),21),
 ('Ilex green leaf',(.144,.319,.185),21),
 ('Sunlit leaf clusters',(.219,.406,.209),21),
 ('Dark soil',(.237,.154,.107),21),
 ('Alabaster dial',(.982,.902,.736),21),
 ('Polished black strut',(.105,.114,.125),23),
 ('Pomegranate ceramic',(.466,.178,.137),21),
 ('Satin verdigris',(.447,.644,.519),23),
 ('Umber underbody',(.271,.214,.153),21),
]
mats=[]
for name,rgb,slot in palette:
 m=bpy.data.materials.new(name);m.diffuse_color=(*rgb,1);m.use_nodes=True
 b=m.node_tree.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=(*rgb,1)
 b.inputs['Metallic'].default_value=.59 if slot==23 else .0
 b.inputs['Roughness'].default_value=.29 if slot==23 else .67
 if slot==55:b.inputs['Emission Color'].default_value=(*rgb,1);b.inputs['Emission Strength'].default_value=.75
 mats.append(m)
def V(p):return Vector((p[0],-p[2],p[1]))
parts={};collection=None
def start(name):
 global collection
 collection=bpy.data.collections.new(name);bpy.context.scene.collection.children.link(collection);parts[name]=[]
def mesh(name,verts,faces,paint):
 m=bpy.data.meshes.new(name);m.from_pydata([V(p) for p in verts],[],faces);m.update()
 rows=list(dict.fromkeys(paint));lookup={k:i for i,k in enumerate(rows)}
 for k in rows:m.materials.append(mats[k])
 for f,j in zip(m.polygons,paint):f.material_index=lookup[j]
 ob=bpy.data.objects.new(name,m);collection.objects.link(ob);parts[collection.name].append(ob)
 return ob
def block(name,x,y,z,w,h,d,m):
 a=w/2;b=h/2;c=d/2
 q=[(x+u*a,y+v*b,z+s*c) for v in [-1,1] for u,s in [(-1,-1),(-1,1),(1,1),(1,-1)]]
 return mesh(name,q,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],[m]*6)
def lathe(name,x,z,rings,n=32,phase=0):
 q=[];faces=[];colors=[]
 for h,r,j in rings:
  for i in range(n):
   a=math.tau*i/n+phase
   q.append((x+r*math.cos(a),h,z+r*math.sin(a)))
 for k in range(len(rings)-1):
  for i in range(n):
   j=(i+1)%n;faces.append((k*n+i,(k+1)*n+i,(k+1)*n+j,k*n+j));colors.append(rings[k][2])
 faces.extend((tuple(range(n)),tuple(range(len(q)-n,len(q)))[::-1]));colors.extend((rings[0][2],rings[-1][2]))
 return mesh(name,q,faces,colors)
def tube(name,coords,r,n=8,m=4):
 coords=list(map(Vector,coords));q=[];faces=[];colors=[]
 for j,p in enumerate(coords):
  tangent=(coords[min(j+1,len(coords)-1)]-coords[max(0,j-1)]).normalized()
  ref=Vector((0,1,0)) if abs(tangent.y)<.9 else Vector((1,0,0))
  u=tangent.cross(ref).normalized();v=tangent.cross(u)
  radius=r if isinstance(r,(int,float)) else r[j]
  for k in range(n):
   a=k*math.tau/n
   q.append(tuple(p+u*(radius*math.cos(a))+v*(radius*math.sin(a))))
 for j in range(len(coords)-1):
  for k in range(n):
   kk=(k+1)%n
   faces.append((j*n+k,j*n+kk,(j+1)*n+kk,(j+1)*n+k));colors.append(m)
 faces.extend((tuple(range(n))[::-1],tuple(range(len(q)-n,len(q)))));colors.extend((m,m))
 return mesh(name,q,faces,colors)
def arch_strip(name,centre,u,v,radius,width,depth,n=28,start=0,end=math.tau,m=4):
 centre,u,v=Vector(centre),Vector(u).normalized(),Vector(v).normalized();normal=u.cross(v)
 q=[];faces=[];colors=[]
 for j in range(n+1):
  a=start+(end-start)*j/n
  unit=math.cos(a)*u+math.sin(a)*v
  for rr,dd in [(radius-width/2,-depth/2),(radius+width/2,-depth/2),(radius+width/2,depth/2),(radius-width/2,depth/2)]:
   q.append(tuple(centre+rr*unit+dd*normal))
 for j in range(n):
  for k in range(4):
   kk=(k+1)%4;faces.append((j*4+k,j*4+kk,(j+1)*4+kk,(j+1)*4+k));colors.append(m)
 if end-start<math.tau-.001:
  faces.extend(((0,1,2,3),(len(q)-1,len(q)-2,len(q)-3,len(q)-4)));colors.extend((m,m))
 return mesh(name,q,faces,colors)
def orb(name,x,y,z,rx,ry,rz,m,n=16,rings=9,multi=False):
 q=[];faces=[];colors=[]
 for j in range(1,rings):
  a=j*math.pi/rings
  for k in range(n):
   v=k*math.tau/n
   q.append((x+rx*math.sin(a)*math.cos(v),y+ry*math.cos(a),z+rz*math.sin(a)*math.sin(v)))
 for j in range(rings-2):
  for k in range(n):
   k1=(k+1)%n;faces.append((j*n+k,(j+1)*n+k,(j+1)*n+k1,j*n+k1))
   colors.append(rng.choices([11,12,13],[3,6,2])[0] if multi else m)
 top,bot=len(q),len(q)+1;q+=[(x,y+ry,z),(x,y-ry,z)]
 for k in range(n):
  nxt=(k+1)%n
  faces.extend(((top,k,nxt),(bot,(rings-2)*n+nxt,(rings-2)*n+k)));colors.extend((m,m))
 return mesh(name,q,faces,colors)
def column(x,z,h,r=.37,y=0):
 return lathe('Fluted column with moulded base and Doric capital',x,z,[(y,r*1.35,2),(y+.12,r*1.35,3),(y+.21,r,1),(y+h-.32,r*.94,0),(y+h-.15,r*1.26,3),(y+h,r*1.36,1)],12)
def disc_face(name,x,y,z,rad,depth,m,n=28):
 return tube(name,[(x,y,z-depth/2),(x,y,z+depth/2)],rad,n,m)
def cog(name,x,y,z,r,teeth,depth,rot=.0):
    # True cut-out bronze gear: four spoke cages over a through-ring.
    verts=[];faces=[];tint=[];n=teeth*6
    radii=[r*.86,r*.87,r,r,r*.87,r*.86]
    for i in range(n):
        a=i*math.tau/n+rot
        for rr,zz in ((r*.69,-depth/2),(radii[i%6],-depth/2),(radii[i%6],depth/2),(r*.69,depth/2)):
            verts.append((x+rr*math.cos(a),y+rr*math.sin(a),z+zz))
    for i in range(n):
        j=(i+1)%n
        for k in range(4):
            q=(k+1)%4
            faces.append((i*4+k,j*4+k,j*4+q,i*4+q));tint.append(5 if k==1 and i%6 in (2,3) else 4 if k!=3 else 6)
    mesh(name,verts,faces,tint)
    for k in range(5):
       a=k*math.tau/5+rot
       tube('Spoke with mechanical bronze bushing',[(x+r*.12*math.cos(a),y+r*.12*math.sin(a),z),(x+r*.75*math.cos(a),y+r*.75*math.sin(a),z)],r*.065,8,6)
    disc_face('Hex socket in driving axle',x,y,z,r*.17,depth*1.45,5,12)
def watch_face(name,x,y,z,r,direction=1):
 disc_face(name,x,y,z,r,.16,15,40)
 arch_strip('Bronze bevel on dial', (x,y,z+direction*.10),(1,0,0),(0,1,0),r,.12,.12,48,m=5)
 for j in range(48):
  a=j*math.tau/48
  A=r*.94; B=r*(.72 if j%4==0 else .87)
  tube('Engraved minute/gold hour register',
       [(x+B*math.cos(a),y+B*math.sin(a),z+direction*.115),(x+A*math.cos(a),y+A*math.sin(a),z+direction*.115)],
       .037 if j%4==0 else .015,5,8)
 for a,f,col in [(.21,.76,8),(2.18,.54,6)]:
  tube('Bladed hand',( (x-.17*math.cos(a),y-.17*math.sin(a),z+direction*.22),(x+r*f*math.cos(a),y+r*f*math.sin(a),z+direction*.22)), [.091,.024],6,col)
 disc_face('Chronometer spindle',x,y,z+direction*.21,r*.084,.20,10,14)

start('armillary')
lathe('Triple stepped circular garden platform',0,0,[(0,5.6,2),(.18,5.6,3),(.55,5.38,1),(.62,4.92,2),(.92,4.92,0),(.96,4.54,1),(1.2,4.54,0)],40)
lathe('Octagonal engraved pedestal and cabling',0,0,[(1.2,2.4,2),(1.38,2.36,1),(1.57,1.87,3),(2.35,1.31,0),(2.74,1.31,5),(3.00,2.04,4),(3.17,1.81,7)],12)
for i in range(8):
 a=i*math.tau/8
 lathe('Pedestal baluster',1.45*math.cos(a),1.45*math.sin(a),[(1.50,.24,19),(1.63,.24,3),(1.78,.11,1),(2.42,.09,1),(2.60,.19,4)],8)
Y=7.65
arch_strip('Outer meridian band',(0,Y,0),(1,.19,0),(-.19,1,0),4.05,.31,.23,50,m=4)
arch_strip('Polished edge of meridian band',(0,Y,.13),(1,.19,0),(-.19,1,0),4.09,.071,.061,50,m=5)
arch_strip('Axial obliquity ring',(0,Y,0),(0,0,1),(0,1,0),3.7,.26,.23,44,m=7)
arch_strip('Equatorial graduated race',(0,Y,0),(1,.36,0),(-.25,.78,.72),3.19,.28,.19,44,m=5)
arch_strip('Inner ecliptic',(0,Y,0),(1,0,0),(0,-.31,1),2.57,.14,.12,43,m=4)
arch_strip('Twin engraved eccentric',(0,Y,0),(0,1,.75),(1,0,0),2.31,.13,.14,42,m=7)
for i in range(32):
 a=i*math.tau/32
 tube('Riveted engraved longitude divisions',[(3.92*math.cos(a),Y+3.92*math.sin(a),-.17),(4.13*math.cos(a),Y+4.13*math.sin(a),-.17)],.029,5,1)
tube('Polished axle through celestial sphere',[(0,3.15,0),(0,12.05,0)],.135,10,5)
orb('Smoky sapphire model planet',0,Y,0,1.22,1.22,1.22,9,24,16)
for j in range(5):
 lathe('Planetary geographic graticule',0,0,[(Y+(j-2)*.34,math.sqrt(1.23**2-((j-2)*.34)**2),5),
  (Y+(j-2)*.34+.035,math.sqrt(1.23**2-((j-2)*.34)**2),5)],32)
orb('Luminous finial',0,12.08,0,.29,.45,.29,10)
for j in range(8):
 a=j*math.tau/8
 block('Neat orthostat slabs in the terrace',4.72*math.cos(a),.70,4.72*math.sin(a),.44,.15,.44,0)

start('observatory')
lathe('Battered observatory terrace and plinth',0,0,[(0,8.25,2),(.18,8.25,3),(.45,8.01,0),(.70,7.77,1),(.94,7.36,2),(1.29,7.36,0),(1.45,7.03,1)],48)
lathe('Main octagonal marble drums',0,0,[(1.36,6.52,0),(2.45,6.52,3),(2.72,6.39,0),(7.20,6.39,2),(7.40,6.68,1),(7.78,6.69,5),(7.91,6.20,7),(8.44,6.28,5)],32)
for j in range(12):
 a=j*math.tau/12
 column(6.43*math.cos(a),6.43*math.sin(a),4.62,.39,2.68)
 # Coat-of-arms rosette in every inter-column bay (left & right legibility).
 b=a+.225
 orb('Green cabochon on keyed masonry shield',6.39*math.cos(b),5.64,6.39*math.sin(b),.31,.55,.31,8,10,5)
for j in range(6):
 block('Approach stair with ivory nosing',0,.12+j*.132,-8.51+j*.31,4.57,.24+j*.266,1.05,0 if j%2 else 1)
block('Tall double entrance and silk enamel infill',0,3.55,-6.47,2.44,3.47,.31,8)
for x in [-1.40,1.40]:
 column(x,-6.55,3.81,.27,1.4)
arch_strip('Entrance voussoir with bronze fillet',(0,4.73,-6.64),(1,0,0),(0,1,0),1.48,.29,.21,20,0,math.pi,m=5)
for x in [-.54,.54]:
 orb('Polished amber knob',x,3.16,-6.70,.115,.115,.115,10,8,6)
# Geodesic raised seams over hand-painted copper standing seams.
shell=[];faces=[];colors=[];segments=40;steps=10;r=6.30;dome_top=13.87
for row in range(steps+1):
 phi=(row/steps)*1.552
 for j in range(segments):
  a=j*math.tau/segments
  shell.append((r*math.cos(phi)*math.cos(a),8.35+(dome_top-8.35)*math.sin(phi),r*math.cos(phi)*math.sin(a)))
for row in range(steps):
 for j in range(segments):
  k=(j+1)%segments;faces.append((row*segments+j,(row+1)*segments+j,(row+1)*segments+k,row*segments+k))
  colors.append([7,4,7,18,4,7,18,7,4,7][(j+4*(row%3)+(j%4)*2)%10])
mesh('Hemispherical copper dome with aged tile courses',shell,faces,colors)
for j in range(16):
 a=j*math.tau/16
 tube('Raised standing copper rib',[(6.34*math.cos(q*.143)*math.cos(a),8.34+5.58*math.sin(q*.143),6.34*math.cos(q*.143)*math.sin(a)) for q in range(12)],.040,5,5)
lathe('Cupola stack, periscope mount and finial',0,0,[(13.5,.96,6),(13.8,.85,5),(14,.67,8),(14.7,.67,7),(14.88,.84,4),(15.21,.70,5),(15.70,.20,4)],20)
orb('Topological sphere on cupola',0,15.92,0,.34,.45,.34,10)
# The dome telescope sticks just beyond an armoured shutter.
tube('Optical brass barrel and telescope trim',[(.08,11.02,-4.40),(.08,12.90,-7.41)],[.56,.64],16,16)
for t,ra in [(.26,.65),(.75,.72),(.97,.78)]:
 y=11.02+1.88*t;z=-4.40-3.01*t
 tube('Copper objective ring',[(.08,y,z),(.08,y+.09,z-.14)],ra,16,5)
tube('Inset blue-green objective lens',[(.08,12.89,-7.43),(.08,12.915,-7.47)],.59,16,9)

start('clock')
for j,(h,w,d,mat) in enumerate([(.24,9.3,7.65,2),(.57,8.94,7.41,0),(.84,8.63,7.18,1),(1.10,7.62,6.61,3)]):
 block('Decorative squared footing course',0,h/2+j*.075,0,w,h,d,mat)
block('Tapering clock tower masonry envelope',0,5.79,0,6.72,9.27,5.92,0)
for x in [-3.34,3.34]:
 for z in [-2.91,2.91]:column(x,z,9.8,.29,.93)
for y,w,d,c in [(2.4,6.95,6.24,2),(8.05,7.17,6.37,1),(10.42,7.47,6.56,5),(10.72,7.18,6.34,2),(11.03,6.7,6.12,3)]:
 block('Storey belt and cornice',0,y,0,w,.17,d,c)
block('Clock enamel backing and cabin arch',0,6.62,-3.05,5.42,5.98,.24,8)
watch_face('Front enamel chronometer',0,7.67,-3.30,1.68,-1)
for j,(x,y,r,k) in enumerate([(-1.22,4.94,.97,19),(.40,5.12,.77,15),(1.51,4.60,.57,13),(.36,3.76,.91,18)]):
 cog('Exposed meshing pinion %d'%j,x,y,-3.45,r,k,.24,j*.25)
arch_strip('Enamel arched viewing window', (0,5.4,-3.34),(1,0,0),(0,1,0),2.28,.115,.13,26,0,math.pi,m=5)
for x in [-2.79,2.79]:
 block('Low vertical garden-facing bronze pilaster',x,3.36,-3.15,.33,4.65,.21,6)
lathe('Pyramidal brass bell roof with dark weathered panes',0,0,[(10.92,4.04,3),(11.38,3.95,5),(11.67,3.63,4),(13.96,2.44,7),(15.20,1.04,5),(16.0,.30,4),(17.12,.10,6)],8,math.pi/8)
orb('Crown point gilding',0,16.79,0,.36,.48,.36,10)
# Back face remains articulated in flyby, with a second smaller instrument.
disc_face('Rear astronomical register enamel',0,7.62,3.065,1.41,.14,8,32)
for r,m in [(.88,5),(1.37,5),(.48,18)]:
 arch_strip('Concentric rear astronomical ring',(0,7.62,3.15),(1,0,0),(0,1,0),r,.065,.08,34,m=m)
for j in range(8):
 a=j*math.tau/8;orb('Rear lunar station',1.10*math.cos(a),7.62+1.10*math.sin(a),3.19,.09,.09,.066,15,8,5)

start('topiary')
lathe('Three mouldings on the terracotta jardiniere',0,0,[(0,1.04,2),(.13,1.04,3),(.24,.91,1),(.40,1.12,17),(.57,1.19,0),(.72,1.18,17),(.79,1.03,14)],24)
for k in range(12):
 a=k*math.tau/12
 tube('Inlaid bronze jardiniere register',[(1.11*math.cos(a),.36,1.11*math.sin(a)),(1.18*math.cos(a),.62,1.18*math.sin(a))],.044,5,5)
tube('Central trained ilex trunk',[(0,.73,0),(-.12,1.52,0),(.10,2.36,-.10),(-.06,3.20,.10)], [.105,.092,.063,.029],10,19)
for k in range(7):
 y=1.36+k*.32;a=k*1.48;r=.37*(1-k/8)
 orb('Hand-clipped overlapping spiral foliage',r*math.cos(a),y,r*math.sin(a),.83-k*.049,.39-k*.014,.74-k*.043,12,12,8,True)
orb('Crowned half sphere',.02,3.40,.01,.40,.34,.42,12,12,8,True)

start('terrace')
for y,w,d,h,k in [(.15,8.03,2.73,.30,2),(.40,7.78,2.51,.25,0),(.62,7.54,2.32,.19,1)]:
 block('Chamfered terrace podium',0,y,0,w,h,d,k)
for x in [-3.62,3.62]:
 block('Square bearing pier of balustrade',x,1.13,0,.62,1.40,.66,0)
 block('Cream limestone pier capital',x,1.89,0,.78,.22,.79,1)
for x in [-2.94,-2.16,-1.38,-.60,.18,.96,1.74,2.52,3.0]:
 lathe('Marble vase turned balusters',x,0,[(.71,.16,2),(.82,.14,1),(.98,.24,0),(1.18,.25,0),(1.40,.14,3),(1.58,.13,1),(1.70,.23,0)],9)
block('Long sloping stone handrail',0,1.78,0,7.46,.17,.48,1)
block('Bronze stripe in handrail',0,1.88,0,7.52,.045,.36,5)
for x in [-3.62,3.62]:
 orb('Copper pine cone pier crown',x,2.14,0,.27,.39,.27,4,12,8)

start('arcade')
for y,w,d,h,k in [( .13,10.40,4.80,.26,2),(.38,10.08,4.44,.26,1),(.58,9.77,4.11,.16,3)]:
 block('Grand pergola stone keys',0,y,0,w,h,d,k)
for x in [-4.18,-1.42,1.42,4.18]:
 for z in [-1.62,1.62]:
  column(x,z,3.82,.33,.62)
for z in [-1.62,1.62]:
 for x in [-2.80,0,2.80]:
  arch_strip('Voussoir arcade open Roman arch',(x,3.98,z),(1,0,0),(0,1,0),1.37,.29,.44,20,0,math.pi,m=0)
  arch_strip('Fine copper underside band',(x,3.97,z-.02),(1,0,0),(0,1,0),1.22,.056,.45,20,0,math.pi,m=4)
 block('Open-air lintel and cornice',0,5.47,z,9.58,.24,.63,1)
 block('Oxidized copper strip on railing',0,5.71,z,9.50,.15,.66,7)
for x in [-4.48,-3.83,-3.15,-2.50,-1.83,-1.14,-.46,.22,.88,1.55,2.20,2.88,3.56,4.25]:
 block('Open pergola copper shade beam',x,5.93,0,.15,.20,3.97,6)
for x in [-4.08,4.08]:
 for z in [-1.62,1.62]:
  orb('Ornamental bronze garden crest',x,6.02,z,.23,.31,.23,5,12,8)

start('lamp')
lathe('Dark ringed iron lamp footing',0,0,[(0,.49,2),(.14,.49,0),(.28,.34,4),(.38,.30,7),(.50,.21,6),(.6,.11,5),(2.99,.09,4),(3.12,.16,5),(3.23,.27,4)],14)
lathe('Warm glass lantern panes with copper hood',0,0,[(3.18,.29,4),(3.29,.29,10),(3.71,.31,10),(3.77,.35,5),(3.85,.38,4),(4.06,.17,4),(4.20,.10,5)],8)
for j in range(8):
 a=j*math.tau/8
 tube('Dark copper lantern tracery',[(.286*math.cos(a),3.29,.286*math.sin(a)),(.314*math.cos(a),3.74,.314*math.sin(a))],.026,5,6)

start('astrolabe')
lathe('Broached compass pedestal',0,0,[(0,2.22,2),(.22,2.22,0),(.43,2.01,1),(.49,1.74,3),(.65,1.51,1),(.79,1.22,0),(1.81,1.11,4),(2.0,1.45,5),(2.14,1.31,8)],28)
for x in [-1.41,1.41]:
 tube('Fork of bronze astrolabe frame',[(x*.56,1.68,0),(x,2.55,0),(x*1.25,3.81,0),(x*1.15,4.55,0)], [.26,.18,.15,.15],9,4)
watch_face('Circular astrolabe projection',0,4.06,.12,1.85)
watch_face('Reversed astrolabe projection',0,4.06,-.12,1.85,-1)
arch_strip('Above horizon astrolabe ratchet',(0,4.06,0),(1,0,0),(0,1,0),2.16,.19,.33,40,m=7)
for s in [-1,1]:
 orb('Amber bearing marker',s*1.84,4.06,.22,.20,.21,.19,10,12,8)
tube('Declared alignment sight and top vane',[(.10,4.33,.26),(.64,5.39,.26),(1.25,5.86,.26)], [.078,.048,.045],7,5)

# Low planted borders and parquet paths repeat around terraces without
# duplicating the cost of the sculpted hero props.
start('hedge')
for z in [-2.32,0,2.32]:
 block('Low honey-limestone planter footing  ',0,.16,z,1.58,.32,2.30,1)
 block('Ceramic inset along roots',0,.32,z,1.38,.19,2.28,17)
 for j in range(3):
  c=z+(j-1)*.70
  orb('Clipped hedge leaf crowns',0,.76,c,.77,.57,.60,11+j%3,8,4)
for z in [-3.33,3.33]:
 for y,w,d,h,mat in [(.22,1.48,.78,.44,2),(.46,1.45,.75,.19,1),(.62,.95,.53,.18,4)]:
  block('Garden end post with copper capital',0,y,z,w,h,d,mat)
start('walk')
block('Recessed limestone walkway foundation',0,.045,0,3.8,.09,7.44,2)
for i in range(6):
 z=(i-2.5)*1.23
 for j in range(3):
  x=(j-1)*1.22
  block('Individually cut parquet flagstone',x,.105,z,1.196,.104,1.209,[0,1,3,15][(i+j*3)%4])
for x in [-1.98,1.98]:
 block('Stone edging with inset brass trim',x,.130,0,.24,.14,7.5,1)
 block('Thin oxidized metal inlay',x,.203,0,.06,.02,7.49,4)

scene=bpy.context.scene;scene.unit_settings.system='METRIC';scene['About']='Original Meridian Works astronomical garden assets. Each asset collection is editable. Art layout not in exported meshes.'
deps=bpy.context.evaluated_depsgraph_get();inputs={m.name:i for i,m in enumerate(mats)}
meshes={};bounds={};meta={}
for name,assets in parts.items():
 vertices=[];groups={}
 for ob in assets:
  ev=ob.evaluated_get(deps);m=ev.to_mesh();m.calc_loop_triangles();offset=len(vertices)//3
  for v in m.vertices:
   p=ev.matrix_world@v.co;vertices.extend([round(p.x*1000),round(p.z*1000),round(-p.y*1000)])
  for t in m.loop_triangles:
   if t.area<1e-10:continue
   at=inputs[m.materials[t.material_index].name]
   a,b,c=(offset+i for i in t.vertices)
   A,B,C=(Vector(vertices[k*3:k*3+3]) for k in [a,b,c])
   if (B-A).cross(C-A).length_squared<.5:continue
   groups.setdefault(at,[]).extend([a,b,c])
  ev.to_mesh_clear()
 ext=[f(vertices[i::3]) for f in (min,max) for i in range(3)]
 center=[round((ext[0]+ext[3])*.5),ext[1],round((ext[2]+ext[5])*.5)]
 vertices=[v-center[i%3] for i,v in enumerate(vertices)]
 box=[(x-center[i%3])*.001 for i,x in enumerate(ext)]
 assert box[1]==0 and max(abs(box[0]+box[3]),abs(box[2]+box[5]))<=.00101
 assert all(min(group)>=0 and max(group)<len(vertices)//3 and len(group)%3==0 for group in groups.values())
 meshes[name]=[vertices,list(groups.items())];bounds[name]=box
 meta[name]=dict(vertices=len(vertices)//3,triangles=sum(len(g)//3 for g in groups.values()),bounds=box,native_origin_mm=center)
header='// Original Blender Meridian Works prefabs; indexed mm, game Y-up. Source art/course/meridian-works/observatory_kit.py.\n'
with (OUT/'meridian-works-meshes.mjs').open('w') as f:
 f.write(header)
 for k,o in [('worldMeshes',meshes),('worldPalette',[[*v,s] for _,v,s in palette]),('worldBounds',bounds)]:
  f.write('export const '+k+'='+json.dumps(o,separators=(',',':'))+';\n')
(OUT/'Meridian-Works-Asset-Manifest.json').write_text(json.dumps(meta,indent=2))

stage={'armillary':(-10,0,5),'observatory':(12,0,10),'clock':(-23,0,5),'topiary':(-3,0,-8),
       'terrace':(-9,0,-6),'arcade':(8,0,-6),'lamp':(3,0,-10),'astrolabe':(-18,0,-7),'hedge':(14,0,-10),'walk':(20,0,-11)}
for name,assets in parts.items():
 c=meta[name]['native_origin_mm']
 for ob in assets:ob.location+=V(tuple(stage[name][k]-c[k]*.001 for k in range(3)))
bpy.ops.mesh.primitive_plane_add(size=200, location=(0,0,-.06))
ob=bpy.context.object;ob.name='Exhibit stone; not exported';base=bpy.data.materials.new('Display gray marble');base.diffuse_color=(.22,.254,.253,1);ob.data.materials.append(base)
def aim(ob,at):ob.rotation_euler=(V(at)-ob.location).to_track_quat('-Z','Y').to_euler()
def lamp(name,kind,color,energy,xyz,at,size=None):
 data=bpy.data.lights.new(name,kind);data.color=color;data.energy=energy
 if size is not None:data.size=size
 ob=bpy.data.objects.new(name,data);scene.collection.objects.link(ob);ob.location=V(xyz);aim(ob,at)
 return data
scene.world.use_nodes=True
b=scene.world.node_tree.nodes.get('Background');b.inputs['Color'].default_value=(.22,.31,.47,1);b.inputs['Strength'].default_value=.29
sun=lamp('Golden garden morning', 'SUN',(1.,.80,.53),3.17,(-28,18,-7),(3,2,6));sun.angle=.20
lamp('Cool courtyard skylight','AREA',(.63,.82,1.),7100,(8,20,-15),(-4,3,2),21)
lamp('Amber marble return','AREA',(1,.64,.27),4300,(13,12,10),(-2,3,2),20)
camera=bpy.data.cameras.new('Meridian model collection');camera.type='ORTHO';camera.ortho_scale=60.2
ob=bpy.data.objects.new(camera.name,camera);scene.collection.objects.link(ob);ob.location=V((-19,24,-47));aim(ob,(-4,5,2));scene.camera=ob
scene.render.engine='BLENDER_EEVEE_NEXT';scene.render.resolution_x=1620;scene.render.resolution_y=1000;scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG';scene.render.filepath=str(OUT/'Meridian-Works-Blender-Assets.png')
scene.view_settings.view_transform='AgX'
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'Meridian-Works-Assets.blend'))
print(json.dumps(meta,separators=(',',':')),flush=True)
if '--render' in sys.argv:bpy.ops.render.render(write_still=True)
