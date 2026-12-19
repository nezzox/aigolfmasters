"""Original meter-scale downtown architecture, authored with Blender Python.

blender -b -t 3 --python model.py -- city-buildings-meshes.mjs City-Architecture.blend
Engine convention: X width, Y altitude, Z depth; full bounds are centred on X/Z.
The primary shopfront looks toward -Z. Editable .blend uses named assemblies.
"""
import json, math, random, sys
from pathlib import Path
import bpy

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
P = [
 ('Coal | cut granite',(.16,.19,.23),5), ('Slate | blue-grey enamel',(.29,.34,.40),8),
 ('Pewter | belt courses',(.47,.52,.57),9), ('Salt | limestone',(.68,.62,.52),5),
 ('Chalk | cornice limestone',(.84,.77,.64),5), ('Sienna | pressed brick',(.47,.26,.23),5),
 ('Terracotta | brick dressings',(.63,.36,.28),5), ('Khaki | glazed brick',(.39,.46,.39),8),
 ('Jade | patinated copper',(.29,.48,.43),9), ('Tarnished brass',(.63,.46,.26),9),
 ('Night glass',(.13,.21,.30),7), ('Twilight blue glass',(.22,.31,.43),7), ('Sage blue glass',(.17,.28,.31),7),
 ('Honey | softly lit interior',(.83,.58,.31),45), ('Warm linen | lit interior',(.99,.78,.49),45),
 ('Distant office | muted light',(.62,.67,.68),45), ('Ivory | shop lettering and interior',(.99,.86,.63),45),
 ('Aubergine | painted fascia',(.25,.13,.22),8), ('Ox-blood | canvas awning',(.44,.12,.17),8),
 ('Champagne | canopy canvas',(.71,.55,.37),8), ('Cypress | painted fascia',(.13,.30,.28),8),
 ('Steelwork | dark',(.17,.22,.28),9), ('Indigo | ceramic spandrel',(.19,.26,.36),8),
 ('Bottle glass | lit shade',(.48,.62,.53),45), ('Coral | entry lighting',(.95,.48,.35),45),
 ('Concrete | parapet',(.51,.46,.43),5), ('Rust | brick shadow',(.28,.18,.18),5),
 ('Plaster | ivory variation',(.74,.67,.52),8), ('Amber | lit shop display',(.99,.68,.39),45),
 ('Dark | bitumen roof',(.24,.25,.27),8), ('Painted steel | service door',(.36,.39,.42),8),
 ('Plant | dark verdigris',(.20,.33,.28),8), ('Fluorescent cobalt | city mark',(.40,.56,.77),45),
 ('Carved stone | brass sign plate',(.31,.28,.24),5), ('Rust red | masonry scar',(.41,.19,.18),5),
]
MAT = []
for name, rgb, kind in P:
    mat=bpy.data.materials.new(name)
    mat.diffuse_color=(*rgb,1)
    mat['golf_material_id']=kind
    mat.use_nodes=True
    shader=mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=(*rgb,1)
    shader.inputs['Roughness'].default_value=.27 if kind in (7,9) else .74
    if kind==9: shader.inputs['Metallic'].default_value=.56
    if kind==45:
        shader.inputs['Emission Color'].default_value=(*rgb,1)
        shader.inputs['Emission Strength'].default_value=1.65
    MAT.append(mat)

class Kit:
    def __init__(self,key):
        self.key=key
        self.rng=random.Random(92639+sum(ord(x)*i for i,x in enumerate(key,1)))
        self.parts={}
        self.game_sign_vertices={}
        self.section='01 · Structural massing'
    def add(self,p,f,m):
        pts,faces,paint=self.parts.setdefault(self.section,([],[],[]))
        o=len(pts)
        pts.extend(p); faces.extend(tuple(o+k for k in a) for a in f)
        paint.extend([m]*len(f))
    def face(self,p,m):
        self.add(p,[tuple(range(len(p)))],m)
    def prism(self,poly,b,t,m):
        ln=len(poly)
        p=[(x,b,z) for x,z in poly]+[(x,t,z) for x,z in poly]
        f=[tuple(range(ln)),tuple(range(2*ln-1,ln-1,-1))]
        for i in range(ln):
            j=(i+1)%ln
            f.append((i,i+ln,j+ln,j))
        self.add(p,f,m)
    def box(self,x,y,z,w,h,d,m):
        assert min(w,h,d)>0
        self.prism([(x-w/2,z-d/2),(x+w/2,z-d/2),(x+w/2,z+d/2),(x-w/2,z+d/2)],y-h/2,y+h/2,m)
    def mass(self,w,d,b,t,m,cut=.0,x=0,z=0):
        if cut<=.001:
            self.box(x,(b+t)/2,z,w,t-b,d,m)
            return
        a=w/2;q=d/2;c=cut
        poly=[(-a+c,-q),(a-c,-q),(a,-q+c),(a,q-c),(a-c,q),(-a+c,q),(-a,q-c),(-a,-q+c)]
        self.prism([(u+x,v+z) for u,v in poly],b,t,m)
    def rect(self,S,u,y,extent,w,h,m):
        at=lambda a,b: orient(S,a,b,extent)
        self.face([at(u-w/2,y-h/2),at(u-w/2,y+h/2),at(u+w/2,y+h/2),at(u+w/2,y-h/2)],m)
    def lip(self,S,u,y,extent,w,h,d,m):
        x,h0,z=orient(S,u,y,extent)
        self.box(x,h0,z,w if S%2==0 else d,h,d if S%2==0 else w,m)
    def slab(self,S,u,y_top,y_end,extent,w,len,m):
        i,o=extent+.035,extent+len
        at=lambda a,b,c:orient(S,a,b,c)
        self.face([at(u-w/2,y_top,i),at(u+w/2,y_top,i),at(u+w/2,y_end,o),at(u-w/2,y_end,o)],m)
        self.face([at(u-w/2,y_end-.105,o-.045),at(u+w/2,y_end-.105,o-.045),at(u+w/2,y_top-.05,i),at(u-w/2,y_top-.05,i)],m)
    def text(self,S,caption,u,y,extent,scale,m):
        total=len(caption)*4-1
        for n,ch in enumerate(caption):
            glyph=GLYPHS.get(ch,GLYPHS[' '])
            for row,pattern in enumerate(glyph):
                for i,ink in enumerate(pattern):
                    if ink=='1':
                        start=len(self.parts[self.section][0])
                        self.rect(S,u-((4*n+i+.5)-total/2)*scale,y+(2-row)*scale,extent,scale*1.01,scale*1.01,m)
                        # The game viewport horizontally reflects the world.
                        # Flip only this sign-run in the export, not the
                        # Blender source, glazing, awning, or facade itself.
                        group=self.game_sign_vertices.setdefault(self.section,{})
                        ax=0 if S%2==0 else 2
                        pivot=orient(S,u,y,extent)[ax]
                        for index in range(start,start+4):group[index]=ax,pivot
    def finish(self,offset):
        verts_all=[p for pts,_,_ in self.parts.values() for p in pts]
        mn=[min(p[i] for p in verts_all) for i in range(3)]
        mx=[max(p[i] for p in verts_all) for i in range(3)]
        assert abs(mn[1])<1e-6 and 10<=mx[1]<=70, (self.key,mn,mx)
        width, depth, elevation = (round(mx[0]-mn[0],3),round(mx[2]-mn[2],3),round(mx[1],3))
        xc,zc=(mn[0]+mx[0])/2,(mn[2]+mx[2])/2
        collection=bpy.data.collections.new(self.key+' | editable factory collections')
        bpy.context.scene.collection.children.link(collection)
        root=bpy.data.objects.new(self.key,None)
        root.empty_display_size=1
        collection.objects.link(root)
        root.location.x=offset
        root['dimensions_xyz_metres']=(width,elevation,depth)
        root['shopfront']='Game-local -Z'
        allcoords=[]; groups={}; indices={}
        for name,(pts,faces,paints) in self.parts.items():
            vertices=[(x-xc,-(z-zc),y) for x,y,z in pts]
            mesh=bpy.data.meshes.new(self.key+' | '+name)
            mesh.from_pydata(vertices,[],faces)
            mesh.update()
            for mat in MAT: mesh.materials.append(mat)
            for poly,id in zip(mesh.polygons,paints): poly.material_index=id
            assert not mesh.validate(), (self.key,name)
            obj=bpy.data.objects.new(name,mesh)
            collection.objects.link(obj)
            obj.parent=root
            mesh.calc_loop_triangles()
            lut=[]
            reflected=self.game_sign_vertices.get(name,{})
            for v in mesh.vertices:
                xyz=[v.co.x,v.co.z,-v.co.y]
                if v.index in reflected:
                    ax,pivot=reflected[v.index]
                    centre=xc if ax==0 else zc
                    xyz[ax]=2*(pivot-centre)-xyz[ax]
                p=tuple(round(a*1000) for a in xyz)
                if p not in indices:
                    indices[p]=len(allcoords)//3; allcoords.extend(p)
                lut.append(indices[p])
            for t in mesh.loop_triangles:
                simplex=[lut[v] for v in t.vertices]
                if t.vertices[0] in reflected:
                    assert all(v in reflected for v in t.vertices)
                    simplex.reverse() # Restore the exterior face normal.
                if len(set(simplex))!=3: raise ValueError(f'Triangulation degeneracy {name}')
                groups.setdefault(t.material_index,[]).extend(simplex)
        count=sum(len(g)//3 for g in groups.values())
        assert count<7000
        print(f'{self.key}: bounds {(width,depth,elevation)}, {len(indices)} vertices, {count} triangles; {len(self.parts)} editable layers',flush=True)
        return [allcoords,[[i,idx] for i,idx in sorted(groups.items())]], [width,depth,elevation]

# Oriented facade coordinates; the associated rectangle winds outward.
def orient(S,u,y,e):
    if S==0: return (u,y,-e)
    if S==1: return (e,y,u)
    if S==2: return (-u,y,e)
    return (-e,y,-u)

GLYPHS={
 'A':('010','101','111','101','101'),'B':('110','101','110','101','110'),
 'C':('111','100','100','100','111'),'D':('110','101','101','101','110'),
 'E':('111','100','110','100','111'),'F':('111','100','110','100','100'),
 'G':('111','100','101','101','111'),'H':('101','101','111','101','101'),
 'I':('111','010','010','010','111'),'J':('111','001','001','101','111'),
 'K':('101','101','110','101','101'),'L':('100','100','100','100','111'),
 'M':('101','111','111','101','101'),'N':('101','111','111','111','101'),
 'O':('111','101','101','101','111'),'P':('110','101','110','100','100'),
 'Q':('111','101','101','111','001'),'R':('110','101','110','101','101'),
 'S':('111','100','111','001','111'),'T':('111','010','010','010','010'),
 'U':('101','101','101','101','111'),'V':('101','101','101','101','010'),
 'W':('101','101','111','111','101'),'X':('101','101','010','101','101'),
 'Y':('101','101','010','010','010'),'Z':('111','001','010','100','111'),
 ' ':('000','000','000','000','000')
}

def skin(k,w,d,b,t,cut,material,trim,glass_type,lite,look):
    k.section='02 · Glazing, mullions and belt courses'
    story=2.95 if look in ('glass','slate','jade') else 3.14
    floors=max(1,int((t-b-.2)/story))
    story=(t-b-.12)/floors
    for S in range(4):
        side=w if S%2==0 else d; e=(d if S%2==0 else w)/2
        available=side-2*cut-1.10
        bays=max(2,round(available/(2.42 if look in ('glass','slate') else 2.90)))
        bay=available/bays
        # The façade rhythm persists at distance: broad piers, spandrels,
        # seated metal sills, recesses and real uneven occupied-floor lighting.
        horizon=k.rng.randrange(3)
        for i in range(floors):
            story_y=b+(i+.50)*story
            if look in ('glass','slate','jade') and i%3==1:
                k.lip(S,0,story_y-story*.46,e+.045,available+.78,.095,.15,trim)
            elif look in ('brick','ivory','corner') and i%2==0:
                k.lip(S,0,story_y-story*.47,e+.055,available+.78,.102,.18,trim)
            for j in range(bays):
                u=(j+.5-bays/2)*bay
                pane_w=bay*(.83 if look=='glass' else .80 if look in ('slate','jade') else .61)
                pane_h=story*(.77 if look in ('glass','slate','jade') else .66)
                dark=k.rng.choice(glass_type)
                occ=k.rng.random()<(.48 if look=='glass' else .41)
                if i%5==horizon: occ=occ and k.rng.random()<.54
                light=k.rng.choice(lite) if occ else dark
                k.rect(S,u,story_y,e+.018,pane_w+.13,pane_h+.14,0 if look!='glass' else 21)
                k.rect(S,u,story_y,e+.031,pane_w,pane_h,light)
                # Two depth planes at street-visible heights plus image-level
                # interior splits on upper floors, avoiding needless geometry.
                if i<2 or (look=='brick' and i<4):
                    k.lip(S,u,story_y-pane_h*.53,e+.088,pane_w+.27,.10,.27,trim)
                    k.lip(S,u,story_y+.03,e+.065,.061,pane_h,.13,trim)
                    k.rect(S,u,story_y-pane_h*.07,e+.035,pane_w-.04,.042,trim)
                elif (j+i)%2==0 or look in ('glass','jade'):
                    k.rect(S,u,story_y,e+.035,.072,pane_h,trim)
                    if occ and k.rng.random()<.43:
                        k.rect(S,u+.22*pane_w,story_y+.30*pane_h,e+.035,pane_w*.42,pane_h*.35,dark)
            if look=='brick' and i<4:
                for j in range(bays):
                    edge=(j-bays/2)*bay
                    k.rect(S,edge,story_y,e+.011,.16,.40,k.rng.choice((26,34,6)))
        for j in range(bays+1):
            if look in ('glass','slate','ivory','jade'):
                k.lip(S,(j-bays/2)*bay,(b+t)/2,e+.072,.13 if j in (0,bays) else .105,t-b,.19,trim)

def shops(k,w,d,h,cut,base,trim,fascia,awning,signs):
    k.section='03 · High-street arcades, doors and lettering'
    for S in range(4):
        side=w if S%2==0 else d; e=(d if S%2==0 else w)/2
        short=side-2*cut
        k.lip(S,0,.24,e+.080,short+.50,.48,.245,0)
        k.lip(S,0,h-.19,e+.08,short+.45,.24,.31,trim)
        if S in (1,3):
            # Side arcade: bakery windows, loading doors and stone piers.
            bays=3 if side<16 else 4
            bay=(short-1.4)/bays
            for j in range(bays):
                u=(j+.5-bays/2)*bay
                if j==bays-1:
                    k.rect(S,u,1.56,e+.033,bay*.62,2.77,30)
                    k.lip(S,u,2.94,e+.11,bay*.68,.105,.27,21)
                    k.lip(S,u+.21,1.31,e+.07,.11,.08,.11,9)
                    k.rect(S,u,2.31,e+.062,bay*.43,.49,0)
                else:
                    k.rect(S,u,1.97,e+.036,bay*.77,2.85,21)
                    k.rect(S,u,2.01,e+.053,bay*.71,2.67,[13,14,23,16][(j+S)%4])
                    for ox in [-.24,0,.24]:
                        k.lip(S,u+ox*bay,2.0,e+.074,.087,2.74,.07,21)
                    k.rect(S,u,1.48,e+.075,bay*.69,.070,21)
                    k.lip(S,u,1.0,e+.071,bay*.77,.15,.22,trim)
            continue
        bays=2
        bw=(short-1.37)/bays
        for j in range(bays):
            u=(j-.5)*bw
            k.lip(S,u,3.98,e+.065,bw-.18,.76,.19,fascia)
            k.lip(S,u,4.36,e+.110,bw-.19,.06,.22,trim)
            k.lip(S,u,3.61,e+.110,bw-.19,.06,.22,trim)
            caption=signs[(j+S)%len(signs)]
            k.text(S,caption,u,3.98,e+.177,min(.111,(bw-.42)/(len(caption)*4)),16)
            front=1 if (k.rng.random()<.65 and S==0) else .66
            if j==0 or S==0:
                awning_w=bw-.68
                stripes=7
                for a in range(stripes):
                    cx=u+((a+.5)/stripes-.5)*awning_w
                    awn=awning if a%2==0 else 19
                    k.slab(S,cx,3.57,3.16,e,awning_w/stripes+.002,front,awn)
                    k.lip(S,cx,3.07,e+front,awning_w/stripes+.001,.17,.072,awn)
                for q in (-.43,.43):
                    k.lip(S,u+q*awning_w,3.14,e+front/2,.055,.064,front-.05,21)
            k.rect(S,u,1.62,e+.024,bw-.72,2.98,21)
            dsize=(bw-.80)*.31
            for s in [-1,1]:
                x=u+s*(dsize*.5+(bw-.80)*.172)
                win=(bw-.80)*.34
                k.rect(S,x,1.76,e+.038,win,2.52,28 if j==0 else 13)
                # Display backing profiles and merchandise shelf silhouettes.
                k.rect(S,x,1.06,e+.049,win*.91,.38,k.rng.choice((17,20,24,9)))
                k.rect(S,x,2.30,e+.048,win*.83,.066,9)
                for i in [-1,0,1]:
                    k.rect(S,x+i*win*.23,1.42,e+.067,win*.16,.28,k.rng.choice((23,13,16,6)))
                k.lip(S,x,1.72,e+.093,win,.052,.11,21)
            k.rect(S,u,1.57,e+.052,dsize,2.82,21)
            for s in [-1,1]:
                x=u+s*dsize*.244
                k.rect(S,x,1.61,e+.062,dsize*.405,2.45,14)
                k.lip(S,x-s*dsize*.112,1.49,e+.077,.045,.30,.08,9)
            k.lip(S,u,.24,e+.087,dsize,.09,.19,trim)
        for u in [-short/2+.24,0,short/2-.24]:
            k.lip(S,u,2.47,e+.113,.29,4.79,.325,base)
            k.lip(S,u,4.62,e+.162,.37,.22,.325,trim)

def roof(k,w,d,t,cut,alt,trim,key):
    k.section='04 · Roofs, parapets and equipment'
    k.mass(w+.4,d+.38,t-.16,t+.22,trim,cut)
    k.mass(w-.08,d-.08,t+.20,t+.42,29,cut)
    for S in range(4):
        s=w if S%2==0 else d; e=(d if S%2==0 else w)/2
        k.lip(S,0,t+.65,e-.10,s-2*cut-.28,.65,.42,trim)
        k.lip(S,0,t+.99,e-.10,s-2*cut-.21,.095,.51,alt)
    k.box(-w*.11,t+1.65,d*.10,w*.34,2.51,d*.30,alt)
    k.box(-w*.11,t+2.94,d*.10,w*.36,.18,d*.32,trim)
    k.lip(0,-w*.16,t+1.47,-d*.10+d*.15,.83,1.71,.074,21)
    for j in [-1,1]:
        ux=w*(.22+.04*j); hz=t+.82
        zv=d*(-.24+.17*(j+1))
        k.box(ux,hz,zv,w*.15,.80,d*.13,30)
        k.box(ux,hz+.42,zv,w*.154,.05,d*.133,0)
        for i in range(4):
            k.box(ux+(i-1.5)*w*.024,hz+.444,zv,w*.012,.025,d*.11,21)
    if key=='glassNeedle':
        k.mass(w*.60,d*.60,t+.2,t+3.4,22,cut*.40)
        k.mass(w*.43,d*.44,t+3.4,t+4.0,2,cut*.29)
        k.mass(w*.34,d*.33,t+4.0,t+6.05,22,cut*.23)
        k.box(0,t+7.13,0,.31,2.20,.31,2)
        k.box(0,t+8.22,0,.43,.20,.43,32)
    elif key in ('slateTower','jadeCrown'):
        c=1.8 if key=='slateTower' else 2.4
        k.mass(w*.68,d*.68,t+.40,t+c,alt,cut*.50)
        k.mass(w*.72,d*.72,t+c,t+c+.25,trim,cut*.52)
        for S in range(4):
            e=((d if S%2==0 else w)*.68)/2
            for j in [-1,0,1]:
                k.rect(S,j*2.15,t+c*.63,e+.025,1.26,.105,9)
    elif key=='ivoryExchange':
        for q in [-1,1]:
            k.box(q*w*.31,t+1.55,d*.30,.77,2.32,.82,3)
            k.box(q*w*.31,t+2.69,d*.30,.93,.12,.96,27)

SPECS=[
 # key,width,depth,top,corner,rain bands,natural trim,street trim,store fascia,awning,style,shops
 ('brickMercantile',17.2,15.2,19.5,.20,5,6,9,17,18,'brick',('CAFE','BOOKS','VINYL','SHOP')),
 ('ivoryExchange',19.0,16.9,32.4,.78,3,4,27,20,20,'ivory',('BAKERY','METRO','TEA','ART')),
 ('slateTower',20.2,20.0,44.0,1.55,1,2,21,17,18,'slate',('CINEMA','ARCADE','CAFE','HOTEL')),
 ('glassNeedle',17.6,18.0,48.1,1.44,22,2,1,20,20,'glass',('ORBIT','LOBBY','BISTRO','CITY')),
 ('jadeCrown',18.5,16.2,30.2,.95,7,8,9,20,20,'jade',('JADE','TEA','GALLERY','SHOP')),
 ('amberCorner',13.5,12.8,12.6,.38,26,6,19,17,18,'corner',('AMBER','DINER','BREAD','DELI')),
]
def skyline(k,w,d,t,cut,base,trim,street,look,full_bound):
    k.mass(w,d,0,t,base,cut)
    k.mass(w+.32,d+.34,4.7,5.02,trim,cut)
    floors=max(3,min(12,math.floor((t-5.0)/3.2)))
    step=(t-5.4)/floors
    k.section='02 · Broad window lighting'
    for S in range(4):
        span=(w if S%2==0 else d)-2*cut
        e=(d if S%2==0 else w)/2
        # Each bay covers multiple actual windows; do not generate nearly
        # invisible mullions or tiny text in the distant skyline.
        cols=2+(look in ('glass','jade','slate','ivory'))
        pitch=(span-.75)/cols
        for row in range(floors):
            for col in range(cols):
                u=(col+.5-cols/2)*pitch
                hi=(k.rng.random()<.54 and (row+col+S)%7!=0)
                color=k.rng.choice((13,14,15,23)) if hi else k.rng.choice((10,11,12))
                k.rect(S,u,5.07+(row+.51)*step,e+.022,pitch*.68,step*.60,color)
            if row%3==0:
                k.rect(S,0,5.05+row*step,e+.029,span-.42,.095,trim)
        for u in (-span*.30,0,span*.30):
            k.rect(S,u,2.1,e+.033,span*.22,2.76,13 if (S+int(u))%2 else 28)
        k.rect(S,0,3.8,e+.042,span-.45,.47,street)
    k.section='04 · Silhouette'
    k.mass(w+.40,d+.38,t-.16,t+.22,trim,cut)
    max_h=full_bound[2]
    if look=='glass':
        k.mass(w*.60,d*.60,t+.2,t+3.4,22,cut*.40)
        k.mass(w*.43,d*.44,t+3.4,t+4.0,2,cut*.29)
        k.mass(w*.34,d*.33,t+4.0,t+6.05,22,cut*.23)
        k.box(0,t+7.13,0,.31,2.20,.31,2)
        k.box(0,max_h-.10,0,.43,.20,.43,32)
    else:
        if look in ('slate','jade'):
            c=1.8 if look=='slate' else 2.4
            k.mass(w*.66,d*.64,t+.12,t+c,base,cut*.50)
            k.mass(w*.70,d*.70,t+c,t+c+.25,trim,cut*.52)
        k.box(-w*.11,(t+max_h)/2,d*.10,w*.34,max_h-t,d*.30,base)
        k.box(-w*.11,max_h-.06,d*.10,w*.36,.12,d*.32,trim)
    # Symmetric apron lip captures the full prefab envelope and seats LOD
    # bases at the same terrain datum as the detailed source.
    k.box(0,.041,0,full_bound[0],.082,full_bound[1],0)

A={}
D={}
L={}
for i,(key,w,d,t,cut,base,trim,street,fascia,awning,look,labels) in enumerate(SPECS):
    k=Kit(key)
    k.mass(w,d,0,t,base,cut)
    k.mass(w+.24,d+.24,0,.18,0,cut)
    k.mass(w+.32,d+.34,4.72,5.02,trim,cut)
    if look in ('ivory','brick','corner'):
        k.mass(w+.21,d+.19,5.12,5.22,street,cut)
        k.mass(w+.21,d+.19,t-.50,t-.34,street,cut)
    if look=='slate':
        for side in (-1,1):
            k.box(side*(w*.5-.18),(t+5)/2,0,.32,t-5,d*.82,21)
    if look=='glass':
        for S in range(4):
            e=(d if S%2==0 else w)*.50
            k.lip(S,0,(t+4.9)/2,e+.064,.14,t-4.9,.26,2)
    skin(k,w,d,5.25,t-.34,cut,base,trim,(10,11,12),(13,14,15,23),look)
    shops(k,w,d,5.0,cut,street,trim,fascia,awning,labels)
    roof(k,w,d,t,cut,base,trim,key)
    A[key],D[key]=k.finish((i%3)*32)
    root=bpy.data.objects[key];root.location.y=-(i//3)*37.0
    low=Kit(key+'__skyline')
    skyline(low,w,d,t,cut,base,trim,street,look,D[key])
    L[key],lod_bound=low.finish((i%3)*32)
    assert lod_bound==D[key], (key,lod_bound,D[key])
    count=sum(len(ix)//3 for _,ix in L[key][1])
    assert 180<=count<900, (key,count)
    bpy.data.objects[low.key].location.y=root.location.y-86.0

args=sys.argv[sys.argv.index('--')+1:]
out=Path(args[0]);out.parent.mkdir(parents=True,exist_ok=True)
text='// Original Blender architecture for the AI Golf Masters city course. Millimetre coordinates.\n'
for key,value in [('cityBuildingPalette',[[*rgb,kind] for _,rgb,kind in P]),('cityBuildingMeshes',A),('cityBuildingBounds',D),('cityBuildingLods',L)]:
    text += f'export const {key}='+json.dumps(value,separators=(',',':'))+';\n'
out.write_text(text,encoding='utf-8')
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene['Asset scheme']='Original night-city kit | origin at ground, front facade faces local engine -Z.'
scene['Export units']='Integer millimetres; returned bounds [width, depth, elevation] include awnings/roof dressing.'
if len(args)>1:
    bpy.ops.wm.save_as_mainfile(filepath=args[1],compress=True)
