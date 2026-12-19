"""Original club collection. Run with:
blender -b -t 2 -P art/club/build_clubs.py -- [--blend path/to/editable.blend]
The web pack encodes Blender mesh positions, evaluated normals and material triangles.
The optional .blend retains each complete editable head, fitted shaft and grip.
"""
import base64, json, math, re, struct, sys
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
# Architecture, shell, inlay, hardcoated sole. The shell topology responds to the
# line's intended use (shallow runners, high-launch wings, deep stabilizing tails).
LINES = {
 'starter': ('blade','d8dfe3','3d687d','394957'),
 'ball-away': ('racer','ca302a','efdfc1','3c1824'),
 'pinwright': ('split','19294b','efc98b','505775'),
 'custommade': ('arrow','392f3d','ff7a2c','792a24'),
 'pong': ('anchor','185642','8be3a5','203d37'),
 'mirazuno': ('blade','8eaec7','95ebff','244776'),
 'dunebridge': ('wedge','826247','f9d998','584455'),
 'rixen': ('cut','932325','f2ac75','382b35'),
 'airvista': ('wing','cdd8f2','80d5f6','5f6992'),
 'python': ('racer','405323','d6ee47','201e24'),
 'fair-edge': ('cut','455d70','92e7d2','334059'),
 'billson': ('round','772d4f','f5c5b2','472743'),
 'aspengolf': ('wing','25584a','b1dc7d','293b42'),
 'tanner-armour': ('anchor','4c5462','e0b376','252a31'),
 'par-x': ('arrow','30234d','c270e8','1d192c'),
 'takora': ('blade','396374','d1e8df','1d3540'),
 'under-seventy': ('split','734734','fabd90','322a32'),
 'macgarden': ('round','35524c','eac89b','312e2b'),
 'ramble': ('wedge','705041','f4aa56','47423a'),
 'bowman': ('arrow','502930','ee9880','2f252c'),
 'hanora': ('wing','c1884b','fff2b0','5d393c'),
 'venna': ('round','334c81','89e2fa','282f50'),
 'tee-fourteen': ('split','4b3972','c5b6fb','332743'),
 'edgebloom': ('anchor','437468','b6f0bb','213b3d'),
 'next-lie': ('cut','8c4d2f','ffd088','4a393a'),
 'redbreast': ('wing','8a2936','ffd9ab','402f46'),
 'fairway-sticks': ('blade','596982','a9d8f6','37384f'),
 'extra-golf': ('racer','556533','e8ec87','333a31'),
 'brassmill': ('round','9d6f35','fff0b0','483331'),
 'hawthorn': ('wedge','294d42','a3d8aa','2f3c3a'),
 'wishcraft': ('split','374d77','a1aef6','262a49'),
 'viper-sight': ('racer','62570c','f8e477','282a26'),
 'cairn': ('cut','466169','a7cadb','3f424b'),
 'murano': ('arrow','6b345d','ffc1dd','39253a'),
}
# heel/toe radius, half height, depth, toe-rise, aft height/width, loft plane.
FAMILIES = {
 'driver':(.070,.026,.097,.003,.44,.74,-.045),
 'wood':(.061,.020,.073,.001,.50,.70,.045),
 'hybrid':(.052,.020,.053,.005,.60,.77,.14),
 'iron':(.052,.026,.026,.011,.58,.87,.37),
 'wedge':(.052,.029,.030,.006,.56,.81,.63),
 'putter':(.065,.013,.061,0,.80,.89,0),
}
# Width, vertical and depth multipliers, perimeter mass shift.
STYLES = {
 'blade':(.96,.92,.89,.05), 'racer':(1.02,1.02,1.13,.14),
 'split':(1.01,.92,1.09,.18), 'arrow':(1.03,1.04,1.03,.28),
 'anchor':(1.08,.94,1.15,.10), 'wedge':(1.03,1.02,1.16,.19),
 'cut':(1.04,.87,.98,.15), 'wing':(1.07,1.08,1.16,.24), 'round':(.99,.99,1.11,.02),
}
RINGS = ((.018,.62),(.032,.88),(.09,1),(.26,1),(.47,.96),(.69,.85),(.88,.64),(.98,.33))
FACES = ('insert', 'body', 'inlay', 'sole', 'inset', 'scoreline')
N = 18

def cosi(i): return math.cos(2 * math.pi * i / N)
def sini(i): return math.sin(2 * math.pi * i / N)
def sp(x, e): return math.copysign(abs(x) ** e, x)
def rgb(value): return [int(value[i:i+2],16)/255 for i in (0,2,4)]
def linear(v): return v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4

def material(name, col, kind):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = tuple(linear(x) for x in rgb(col)) + (1,)
    mat.use_nodes = True
    pbr = mat.node_tree.nodes.get('Principled BSDF')
    pbr.inputs['Base Color'].default_value = mat.diffuse_color
    pbr.inputs['Metallic'].default_value = (.86,.48,.56,.70,.30,.62)[kind]
    pbr.inputs['Roughness'].default_value = (.31,.34,.29,.40,.48,.62)[kind]
    return mat

def head(brand_i, brand, slot_i, slot, kind):
    architecture, shell, inlay, sole = LINES[brand]
    ww, hh, dd, contour = STYLES[architecture]
    width,height,depth,toe,rear_height,rear_width,loft = FAMILIES[kind]
    # Each slot has a different lofted envelope within its lineage. Strike
    # center and attached club position remain on the pre-existing physics rig.
    v = ((brand_i * 31 + slot_i * 13) % 17 - 8)/100
    width *= ww * (1+v*.54 + ((slot_i%4)-1)*.025)
    depth *= dd * (1-v*.57 + ((slot_i%3)-1)*.037)
    height *= hh * (1+v*.58 + ((slot_i%5)-2)*.016)
    shaft_side = -.003*(1 if brand_i%2 else -1)
    exponent = {'blade':.59,'racer':.78,'split':.57,'arrow':.65,'anchor':.54,
                'wedge':.68,'cut':.51,'wing':.71,'round':.91}[architecture]
    if kind=='putter': exponent*=.75
    def point(r, i):
        d, w = RINGS[r]
        c,g = cosi(i),sini(i)
        x = sp(c,exponent) * width * w * (1-d*(1-rear_width)*.66)
        x *= 1 + .055*c + d*contour*c
        x += (d**1.5)*shaft_side
        y = sp(g,exponent) * height * w * (1-d*(1-rear_height)*.65)
        y += toe*c*w - height*d*(.1+.08*math.cos(3*c))
        if g>0:
            chimney = (1-abs(c))*g*d
            y += height*chimney*(.16 if architecture in ('wing','arrow','racer') else -.09)
        scoop = 0
        if kind=='putter' or architecture=='split':
            scoop = (1-min(1,abs(c)))**2 * depth * d**2 * (.29 if kind=='putter' else .17)
        z = .005 - depth*d + loft*y + scoop
        return (x,y,z)
    xyz = [(0,0,.005), (shaft_side,-height*.045,.005-depth)]
    xyz.extend(point(r,i) for r in range(len(RINGS)) for i in range(N))
    faces=[]; ids=[]
    def add(f,m): faces.append(f); ids.append(m)
    for i in range(N):
        k=(i+1)%N
        add((0,2+i,2+k),0)
        add((1,2+(len(RINGS)-1)*N+k,2+(len(RINGS)-1)*N+i),3)
        for r in range(len(RINGS)-1):
            a=2+r*N;b=a+N
            angle=(i+.5)*math.tau/N
            c,g=math.cos(angle),math.sin(angle)
            # Each lineup has a unique inlay layout, modeled as material slots
            # in the crown facets rather than a runtime painted stock texture.
            accent = {
              'blade':r in (2,3) and abs(c)<.39,
              'racer':r>=2 and abs(c-.35)<.20,
              'split':r>=3 and .32<abs(c)<.70,
              'arrow':r>=2 and abs(abs(c)-(.77-.124*r))<.17,
              'anchor':r in (3,5) and abs(c)>.14,
              'wedge':r in (2,5) and c<.53,
              'cut':r>=2 and abs(c+(.80-.23*r))<.21,
              'wing':r>=2 and .29<abs(c)<.78 and abs(c)>.9-r*.17,
              'round':r in (2,4,5) and abs(c)<.34,
            }[architecture]
            m=0 if r==0 else (2 if g>0 and accent else (1 if g>.07 else (4 if r in (3,4) and abs(c)<.78 else 3)))
            add((a+i,b+i,b+k,a+k),m)
    # Milled segmented score lines. Kept in the original contact plane and
    # shallow enough to read as tooling, not raised tracks.
    for j in range(3 if kind=='putter' else 5):
        y=(j-(1 if kind=='putter' else 2))*height*.19
        x=width*(.43-.035*abs(j-2))
        u=len(xyz);zz=.005+loft*y-.002
        xyz.extend([(-x,y,zz-.00045),(x,y,zz-.00045),(x*.95,y+.00062,zz),( -x*.95,y+.00062,zz)])
        add((u,u+1,u+2,u+3),5)
    insert = 'b1bcc5' if brand not in ('python','tanner-armour','par-x','rixen') else '77818d'
    colors=(insert,shell,inlay,sole,'28313c','2a303d')
    return xyz,faces,ids,colors

def encode(mesh):
    mesh.calc_loop_triangles()
    normals=mesh.vertex_normals
    out=bytearray(struct.pack('<HH',len(mesh.vertices),len(mesh.loop_triangles)))
    for i,v in enumerate(mesh.vertices):
        out.extend(struct.pack('<3h3b', *[round(a*100000) for a in v.co], *[round(a*127) for a in normals[i].vector]))
    for tri in mesh.loop_triangles:
        mat=mesh.polygons[tri.polygon_index].material_index
        out.extend(struct.pack('<4B',*tri.vertices,mat))
    return base64.b64encode(out).decode('ascii')

def assembly(collection, key, origin, kind, materials):
    """Add the editable tapered shaft, grip, butt end and ferrule to a head."""
    lengths={'driver':.998,'wood':.95,'hybrid':.90,'iron':.85,'wedge':.79,'putter':.76}
    metallized,body,accent,sole,inset,_=materials
    axis=Vector((-.20,.979,-.021)).normalized()
    foot=Vector((-.037,.008,-.011))
    extra=.012 if kind=='putter' else .0
    reach=lengths[kind]
    bands=[('shaft',.0,reach-.17,.0078,.0068,sole),
           ('grip',reach-.214,reach-.010,.014,.017+extra*.25,inset),
           ('butt cap',reach-.014,reach,.016+extra*.25,.017+extra*.25,accent),
           ('ferrule',.007,.036,.0102,.0089,accent),
           ('hosel',-.010,.018,.0109,.0107,metallized)]
    side=axis.cross(Vector((0,0,1))).normalized();other=side.cross(axis)
    for name,start,end,r0,r1,mat in bands:
        coords=[foot+axis*t+r*(math.cos(k*math.tau/N)*side+math.sin(k*math.tau/N)*other)
                for t,r in [(start,r0),(end,r1)] for k in range(N)]
        faces=[(i,(i+1)%N,(i+1)%N+N,i+N) for i in range(N)]
        faces.extend([tuple(reversed(range(N))),tuple(range(N,2*N))])
        mesh=bpy.data.meshes.new(key+' · '+name)
        mesh.from_pydata(coords,[],faces);mesh.materials.append(mat)
        for f in mesh.polygons:f.use_smooth=f.index<N
        obj=bpy.data.objects.new(key+' · '+name,mesh);collection.objects.link(obj)
        obj.location=origin

def build():
    source=(ROOT/'equipment.mjs').read_text()
    slots=re.findall(r"^ \['([^']+)','[^']*','(driver|wood|hybrid|iron|wedge|putter)'",source,re.M)
    brands=['starter']+re.findall(r"^ \['([^']+)','[^']*','[^']*','[^']*','#[0-9a-f]{6}'",source,re.M)
    assert len(slots)==14 and len(brands)==34 and set(brands)==set(LINES)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    if args: assert len(args)==2 and args[0]=='--blend'
    pack={}; palettes={}
    for bi, brand in enumerate(brands):
        # Blender collections keep e.g. all 14 matched Featherwing variants
        # together, with each club selectable/replaceable independently.
        collection=bpy.data.collections.new(brand)
        bpy.context.scene.collection.children.link(collection)
        for si,(slot,kind) in enumerate(slots):
            club_id=brand+'/'+slot
            vs,fs,ms,cs=head(bi,brand,si,slot,kind)
            mesh=bpy.data.meshes.new(club_id)
            mesh.from_pydata(vs,[],fs)
            if si==0:
                palettes[brand]=cs
                materials=[material(brand+' · '+label,color,k) for k,(label,color) in enumerate(zip(FACES,cs))]
            for mat in materials:mesh.materials.append(mat)
            for poly,mi in zip(mesh.polygons,ms):
                poly.material_index=mi
                poly.use_smooth=mi not in (0,5)
            b=bmesh.new();b.from_mesh(mesh)
            bmesh.ops.recalc_face_normals(b,faces=list(b.faces))
            b.to_mesh(mesh);b.free();mesh.update()
            obj=bpy.data.objects.new(club_id,mesh);collection.objects.link(obj)
            obj.location=(si*.24,-bi*(1.12 if args else .19),0)
            if args:assembly(collection,club_id,obj.location,kind,materials)
            pack[club_id]=encode(mesh)
    dest=ROOT/'blender-club-kit-data.mjs'
    encode_json=lambda x:json.dumps(x,ensure_ascii=True,separators=(',',':'))
    dest.write_text('// Generated from Blender by art/club/build_clubs.py. Do not edit by hand.\n'+
         'export const palettes='+encode_json(palettes)+';\nexport const heads={\n'+',\n'.join(encode_json(k)+':'+encode_json(v) for k,v in pack.items())+'\n};\n')
    print(f'Baked {len(pack)} Blender heads, {dest.stat().st_size} bytes')
    if args:bpy.ops.wm.save_as_mainfile(filepath=str(Path(args[1]).resolve()),compress=True)

if __name__=='__main__': build()
