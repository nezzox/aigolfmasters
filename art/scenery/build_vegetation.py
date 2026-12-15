"""Generate Blender-authored plants for the renderer (glTF upright Y, root at 0)."""
import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Vector

OUT = Path(sys.argv[sys.argv.index("--") + 1])
OUT.mkdir(parents=True, exist_ok=True)
CEL = "--cel" in sys.argv
ASSET = "course-vegetation-cel" if CEL else "course-vegetation"
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
TAU = math.tau
Z = Vector((0, 0, 1))
mat = bpy.data.materials.new("Bark and layered foliage · baked color")
mat.use_nodes = True
mat.use_backface_culling = False
node = mat.node_tree.nodes.get("Principled BSDF")
node.inputs["Roughness"].default_value = .88
node.inputs["Specular IOR Level"].default_value = .18
col = mat.node_tree.nodes.new("ShaderNodeVertexColor")
col.layer_name = "PlantTint"
mat.node_tree.links.new(col.outputs["Color"], node.inputs["Base Color"])


class Plant:
    def __init__(self, seed, detail):
        self.r = random.Random(seed)
        self.detail = detail
        self.v, self.f, self.c, self.timber_faces, self.crown_faces = [], [], [], [], []

    def verts(self, points, colors):
        start = len(self.v)
        self.v.extend(points)
        self.c.extend(colors)
        return start

    def timber(self, points, radii, bark=(.105, .069, .037)):
        sides = 10 if self.detail else 5
        spikes = [self.r.uniform(.86, 1.16) for _ in range(sides)]
        tones = [self.r.uniform(.69, 1.25) for _ in range(sides)]
        start = len(self.v)
        for i, (p, r) in enumerate(zip(points, radii)):
            axis = (points[min(i+1, len(points)-1)] - points[max(0, i-1)]).normalized()
            a = axis.cross(Z if abs(axis.z)<.92 else Vector((1, 0, 0))).normalized()
            b = axis.cross(a)
            wiggle = self.r.uniform(-.19, .19)
            radial = [p+r*spikes[k]*(a*math.cos(TAU*k/sides+wiggle)+
                      b*math.sin(TAU*k/sides+wiggle)) for k in range(sides)]
            self.verts(radial,[tuple(c*tones[k]*(1.02-.14*math.exp(-i)) for c in bark)
                               for k in range(sides)])
            if i:
                for k in range(sides):
                    q, j = start+(i-1)*sides, (k+1)%sides
                    self.timber_faces.append(len(self.f))
                    self.f.append((q+k, q+j, q+j+sides, q+k+sides))

    def crown(self, centre, span, raised, heading, bottom, top, squash=.84):
        # Chunky but never spherical: a scalloped skirt, flattened shoulder,
        # and a broken-width silhouette toward the rim of the light.
        first_face=len(self.f)
        sides = 14 if self.detail else 10
        phase = self.r.uniform(-1.7, 1.7)
        wobble = [1.+.11*math.sin(3*k*TAU/sides+phase)+.055*math.cos(5*k*TAU/sides-phase)+self.r.uniform(-.068,.068) for k in range(sides)]
        accent = [self.r.uniform(.82, 1.23) for _ in range(sides)]
        hh = heading
        c, s = math.cos(hh), math.sin(hh)
        start = len(self.v)
        rims = [(.24,-.65),(.58,-.54),(.87,-.37),(1.,-.04),(.92,.24),(.68,.51),(.36,.72)] if self.detail else [(.30,-.60),(.73,-.47),(1.,-.06),(.83,.33),(.37,.69)]
        for i,(r,z) in enumerate(rims):
            shadeT = min(1., (z+.68)/1.23)
            for k in range(sides):
                a = k*TAU/sides+phase
                rad = r*wobble[k]*span
                u, v = math.cos(a)*rad, math.sin(a)*rad*squash
                zf = z + .094*math.sin(3*a+phase) - .051*math.cos(2*a)
                point = centre+vec(c*u-s*v,s*u+c*v,raised*zf)
                offset = (.50 + .50*math.cos(a-.43))*shadeT
                ink = .78 + .22*accent[k]
                tint = tuple(min(1.,ink*(a0+(b-a0)*(shadeT*.76+offset*.24))) for a0,b in zip(bottom,top))
                self.verts([point],[tint])
                if i:
                    j=(k+1)%sides
                    q=start+(i-1)*sides
                    self.f.append((q+k,q+j,q+j+sides,q+k+sides))
        lo=self.verts([centre+vec(0,0,-raised*.67)],[bottom])
        hi=self.verts([centre+vec(.16*span*c,.16*span*s,raised*.81)],[top])
        q=start+(len(rims)-1)*sides
        for k in range(sides):
            j=(k+1)%sides
            self.f.extend([(lo,start+j,start+k),(q+k,q+j,hi)])
        self.crown_faces.extend(range(first_face,len(self.f)))

    def leafy_lobe(self, origin, heading, length, width, lift, bottom, top):
        # A long, unequal crown silhouette following the supporting branch:
        # missing segments leave gaps, and offset lobes interrupt every rim.
        u = vec(math.cos(heading),math.sin(heading),0)
        v = vec(-u.y,u.x,0)
        rim = [(0.,0.,0.),(.08,-.24,.05),(.26,-.75,-.10),(.45,-.58,.04),
               (.53,-1.02,-.16),(.72,-.46,.01),(.80,-.61,-.12),(1.,-.12,.04),
               (.86,.26,-.02),(.67,.38,.04),(.58,.88,-.08),(.44,.55,.09),
               (.29,.73,-.11),(.16,.29,.02)]
        if not self.detail:
            rim = [rim[i] for i in (0,1,2,4,7,9,10,12)]
        fall = self.r.uniform(-.48,.46)
        spread = self.r.uniform(.78,1.21)
        tall = max(.013, width*self.r.uniform(.49,.84))
        roll = self.r.uniform(-.62,.62)
        points, tones = [], []
        for distance, wiggle, outer in rim:
            j = math.sin(distance*math.pi)
            wobble = self.r.uniform(.80,1.22)
            points.append(origin+u*(length*distance)+v*(width*(wiggle*spread*wobble+j*fall))+
                          Z*(lift*distance+width*(outer+roll*wiggle+(wobble-1)*.52)))
            mix = max(.12,min(.74,.37+.23*distance+.25*wiggle+outer))
            tones.append(tuple(a+(b-a)*mix for a,b in zip(bottom,top)))
        ridge = origin+u*(length*.48)+v*(width*(fall+.27))+Z*(lift*.50+tall)
        lower = origin+u*(length*.64)+v*(width*(fall*.68-.31))+Z*(lift*.57-tall*.72)
        ridgeTone = shade(top,self.r.uniform(.70,.94))
        start = self.verts(points+[ridge,lower],tones+[ridgeTone,bottom])
        cap = len(rim)
        first_face = len(self.f)
        for k in range(cap):
            a,b = start+k,start+(k+1)%cap
            self.f.extend([(a,b,start+cap),(b,a,start+cap+1)])
        self.crown_faces.extend(range(first_face,len(self.f)))
        # A few broken leaf tips along the outer silhouette keep the tree
        # organic at arm's length without billboarding the whole canopy.
        if self.detail:
            for k in (4,10):
                shoot=(points[k]-ridge).normalized()
                size=width*self.r.uniform(.17,.33)
                self.leaf(points[k].lerp(ridge,.16),shoot,size,size*.24,shade(tones[k],1.09))

    def leafy_bough(self, start, heading, span, pine, coast, bark, bottom, top):
        # Each spray is attached to one tapered fork. The branch is bare at
        # first and the tip of a side fork can project beyond the main spray.
        R = self.r
        lift = span*(.15 if pine or coast else .42)
        point = twig(start,heading,span*.96,lift)
        joint = start.lerp(point,.38)
        self.timber([start,joint,point],[span*.069,span*.042,span*.008],bark)
        self.leafy_lobe(joint,heading+R.uniform(-.15,.22),span*(.88 if pine else .99),
                       span*(.51 if pine else .62),lift*.74,bottom,top)
        count = (3 if self.detail else 2) if pine else (4 if self.detail else 3)
        for n in range(count):
            frac = .31+n*.54/max(1,count-1)+R.uniform(-.055,.052)
            pivot=start.lerp(point,frac)
            sign=-1 if n%2 else 1
            azimuth=heading+sign*R.uniform(.47,1.18)
            reach=span*(1-.46*frac)*R.uniform(.63,.98)
            rise=reach*(R.uniform(-.36,.42) if pine or coast else R.uniform(-.18,.68))
            end=twig(pivot,azimuth,reach*.88,rise*.89)
            if self.detail and n!=count-1:
                self.timber([pivot,end],[span*.029,span*.004],bark)
            self.leafy_lobe(pivot.lerp(end,.24),azimuth,reach,reach*(.48 if pine else .60),rise,bottom,top)
            if self.detail and not pine and n==1:
                # Blades on the light-facing edge instead of a round cap.
                self.spray(end,reach*.21,reach*.17,shade(top,.70),4,azimuth,False)

    def leaf(self, p, a, length, width, tint):
        # A rolled midrib and serrated, tapered edge keep close silhouettes
        # organic while the small faces still read as mass in the distance.
        u = a.normalized()
        v = u.cross(Z if abs(u.z)<.92 else Vector((1, 0, 0))).normalized()
        v.rotate(float_rotation(u, self.r.uniform(-1.25, 1.25)))
        n = v.cross(u)
        outline = [(0,0),(.33,-.91),(.61,-.84),(1,0),(.64,.74),(.35,.91)] if self.detail else [(0,0),(.43,-1),(1,0),(.45,1)]
        boundary = [p+u*length*t+v*width*w-n*length*.19*t*t for t,w in outline]
        a0 = [(tint[0]*i,tint[1]*i,tint[2]*i) for i in
              [self.r.uniform(.76, 1.16) for _ in outline]]
        start = self.verts(boundary+[p+u*length*.46+n*width*.31],a0+[tint])
        for i in range(len(outline)):
            self.f.append((start+i, start+(i+1)%len(outline), start+len(outline)))

    def spray(self, centre, long, wide, color, count, angle, needle=False):
        for i in range(count):
            u = self.r.random()
            phi = i*2.399963+self.r.random()*.62
            r = wide*math.sqrt(u)
            p = centre+Vector((math.cos(phi)*r, math.sin(phi)*r, long*(self.r.random()-.5)))
            az = angle+phi*.83
            a = Vector((math.cos(az),math.sin(az),self.r.uniform(-.30,.64)))
            size = wide*((.27+self.r.random()*.49) if self.detail else (.74+self.r.random()*.56))
            ink = tuple(v*self.r.uniform(.69,1.34) for v in color)
            self.leaf(p,a,size,size*(.11 if needle else .40),ink)

    def mesh(self, name):
        data = bpy.data.meshes.new(name)
        data.from_pydata(self.v, [], self.f)
        data.update()
        for face in self.timber_faces+self.crown_faces:
            data.polygons[face].use_smooth = True
        attr = data.color_attributes.new(name="PlantTint", type="FLOAT_COLOR", domain="POINT")
        for d,c in zip(attr.data,self.c):
            d.color=(*c,1)
        data.color_attributes.active_color=attr
        data.color_attributes.render_color_index=0
        data.materials.append(mat)
        o = bpy.data.objects.new(name, data)
        bpy.context.collection.objects.link(o)


def float_rotation(axis, angle):
    from mathutils import Quaternion
    return Quaternion(axis, angle)


def shade(color, v):
    return tuple(c*v for c in color)


def vec(x,y,z):
    return Vector((x,y,z))


def twig(p, a, span, z):
    return p+vec(math.cos(a)*span,math.sin(a)*span,z)


def reference_broadleaf(name, variant, detail):
    """Dense, painted-looking crown made of a shadow mass and overlapping leaf cards."""
    p = Plant(3287+variant*1223+(773 if name=="Coastal" else 0), detail)
    R = p.r
    bark = (.235,.213,.144)
    stem = [vec(*xyz) for xyz in ((0,0,-.027),(.006,-.008,.07),(.045,-.012,.21),
            (.061,.008,.37),(.042,.035,.49),(.022,.038,.62),(-.003,.04,.73))]
    p.timber(stem,[.081,.059,.044,.038,.052,.025,.005],bark)
    for k in range(5 if detail else 3):
        a=k*2.399963+variant*.60
        start=stem[3].lerp(stem[4],R.uniform(.58,1))
        q=twig(start,a,R.uniform(.105,.175),R.uniform(.085,.17))
        tip=twig(q,a+R.uniform(-.45,.45),R.uniform(.10,.19),R.uniform(.035,.19))
        p.timber([start,q,tip],[.028,.018,.004],shade(bark,R.uniform(.71,1.02)))

    # The silhouette tapers more on one side. Each longitude has bumps
    # at more than one scale, rather than a boundary built from balls.
    coast=name=="Coastal"
    cx=vec((variant-.54)*.078+(.095 if coast else 0),.027,.701 if coast else .716)
    def surface(a,t):
        x,y,z=math.cos(a)*math.sin(t),math.sin(a)*math.sin(t),math.cos(t)
        edge=1+.09*math.sin(3*a+.7+variant)*math.sin(t)+.08*math.cos(5*a+2.8*t)+.076*math.sin(11*a-6*t)+.042*math.sin(17*a+2.9*t)
        pear=1-.42*max(0,z)+.10*max(0,-z)
        return cx+vec(x*.419*pear*edge+.083*z,y*.357*pear*edge-.044*z,
                     z*(.257 if coast else .311)*(1+.07*math.sin(3*a)*math.sin(t))+.025*x)
    def color(a,t,d=0):
        sun=max(0.,-.61*math.cos(a)*math.sin(t)-.38*math.sin(a)*math.sin(t)+.70*math.cos(t))
        band=max(0,min(1,.12+.74*sun+.18*math.cos(3*a+5*t)+d))
        return tuple(lo+(hi-lo)*band for lo,hi in zip((.029,.121,.079),(.367,.641,.106)))
    sides,rings=(22,15) if detail else (14,9)
    def core(a,t):
        return cx.lerp(surface(a,t), .83)
    lower=p.verts([core(0,math.pi)],[color(0,math.pi)])
    base=len(p.v)
    for j in range(1,rings):
        t=math.pi*(1-j/rings)
        for k in range(sides):
            a=TAU*(k+.19*(j%2))/sides
            p.verts([core(a,t)],[color(a,t,R.uniform(-.12,.10))])
    upper=p.verts([core(0,0)],[color(0,0)])
    for k in range(sides):
        n=(k+1)%sides
        p.f.append((lower,base+n,base+k))
        for j in range(rings-2):
            q=base+j*sides
            p.f.append((q+k,q+n,q+n+sides,q+k+sides))
        q=base+(rings-2)*sides
        p.f.append((upper,q+k,q+n))

    p.crown_faces.extend(range(len(p.timber_faces),len(p.f)))

    def patch(a,t,size,detail_fleck=False):
        c=surface(a,t)
        normal=(surface(a+.006,t)-surface(a-.006,t)).cross(surface(a,t+.006)-surface(a,t-.006)).normalized()
        if normal.dot(c-cx)<0:
            normal.negate()
        c+=normal*(R.uniform(.025,.070) if detail_fleck else R.uniform(-.030,.031))
        side=normal.cross(Z if abs(normal.z)<.88 else vec(0,1,0)).normalized()
        side.rotate(float_rotation(normal,R.uniform(-1.35,1.35)))
        up=normal.cross(side)
        count=10 if size>.046 else 7 if detail else 6
        points=[]
        scale=R.uniform(.64,1.05)
        for k in range(count):
            phi=TAU*k/count
            rad=size*(1+.095*math.sin(3*phi+.7)+R.uniform(-.10,.10))
            points.append(c+side*(math.cos(phi)*rad)+up*(math.sin(phi)*rad*scale)+normal*R.uniform(-.017,.020))
        tint=color(a,t,R.uniform(-.22,.44))
        start=p.verts(points+[c+normal*.026],
                      [shade(tint,R.uniform(.84,1.14)) for _ in points]+[shade(tint,1.02)])
        p.f.extend((start+k,start+(k+1)%count,start+count) for k in range(count))
    count=330 if detail else 175
    for i in range(count):
        a=i*2.399963+R.uniform(-.44,.44)
        t=math.acos(1.0-2.0*(i+.5)/count)
        # Mixed readable "paint marks" and smaller flecks around the edge.
        size=R.uniform(.052,.098) if i%7<3 else R.uniform(.017,.062)
        patch(a,t,size if detail else size*1.15)
    flecks=135 if detail else 72
    for i in range(flecks):
        a=i*2.399963+R.uniform(-.31,.31)
        t=math.acos(1.0-2.0*(i+.58)/flecks)
        patch(a,t,R.uniform(.012,.036),True)
    p.mesh(f"Plant_{name}_{variant}_{'Near' if detail else 'Far'}")


def tree(name, v, detail):
    if CEL and name in ("Broadleaf", "Coastal"):
        return reference_broadleaf(name, v, detail)
    p = Plant(599+91*v+len(name)*991, detail)
    R = p.r
    coast, pine = name=="Coastal", name=="Pine"
    bark = (.123,.087,.052) if pine else (.098,.073,.051) if coast else (.104,.081,.055)
    green = (.070,.142,.051) if pine else (.065,.136,.075) if coast else (.099,.185,.049)
    if CEL:
        bark = (.157,.079,.037) if pine else (.140,.081,.051) if coast else (.165,.092,.044)
        green = (.059,.171,.053) if pine else (.055,.164,.081) if coast else (.086,.204,.059)
        shade_leaf = (.030,.083,.061) if pine else (.027,.082,.070) if coast else (.035,.107,.076)
        top_leaf = (.219,.414,.072) if pine else (.196,.382,.104) if coast else (.281,.463,.069)
    def at(t):
        lean = .17 if coast else .056 if pine else .10
        return vec(lean*t*t+.029*math.sin(10.3*t)*t, .054*math.sin(5.9*t)*t, t)
    tip = .99 if pine else .84 if coast else .94
    ts = [-.025,.062,.105,.18,.26,.34,.43,.54,.67,.76,tip]
    p.timber([at(t) for t in ts],[.034*(1-max(0,t)/tip)**.83+.0032 for t in ts],bark)
    for k in range(13 if detail else 8):
        a = k*2.399963+R.uniform(-.28,.28)+v*.41
        ratio = k/(12 if detail else 7)
        h = (.28 if pine else .32 if coast else .35)+ratio*(.64 if pine else .39)
        if CEL:
            h = (.33 if pine else .34 if coast else .38)+ratio*(.61 if pine else .38)
        start = at(h)
        span = (.26 if pine else .37 if coast else .35)*(1-.66*ratio**1.25)*R.uniform(.74,1.21)
        end = twig(start,a,span,.025+R.uniform(0,.12)+(0 if pine else .08))
        if coast:
            end += vec(.04+.037*math.cos(a),0,0)
        mid = start.lerp(end,.53)+vec(0,0,.032 if pine else -.033)
        rr = (.012 if pine else .021)*(1-.61*ratio)
        p.timber([start,mid,end],[rr,rr*.61,rr*.11],bark)
        for i in range(3 if detail else 2):
            stem = mid.lerp(end,R.uniform(.05,.70))
            skew = a+(-1 if i%2 else 1)*R.uniform(.46,1.12)
            branch = twig(stem,skew,span*R.uniform(.19,.42),R.uniform(.021,.078))
            p.timber([stem,branch],[rr*.47,rr*.09],shade(bark,.85))
            width = (span*(.21 if pine else .30)+.021)*R.uniform(.77,1.11)
            if CEL:
                p.leafy_bough(stem.lerp(branch,.69),skew,width*(1.52 if pine else 1.68),
                              pine,coast,shade(bark,.85),shade_leaf,top_leaf)
            else:
                p.spray(branch+vec(0,0,.021), width*(.70 if coast else 1.11),width,green,
                        25 if detail else 7,skew,pine or coast)
        if CEL:
            span2=span*(.54 if pine or coast else .63)+.048
            p.leafy_bough(mid.lerp(end,.70),a,span2,pine,coast,bark,shade_leaf,top_leaf)
            if detail and not pine and k%3==1:
                p.leafy_bough(mid.lerp(end,.48),a-1.10,span2*.76,pine,coast,bark,
                              shade_leaf,shade(top_leaf,.87))
        else:
            p.spray(end,.072 if pine else .12,span*.29+.017,green,36 if detail else 8,a,pine or coast)
    if CEL:
        for i in range(3 if detail else 2):
            h = (.90 if pine else .75 if coast else .84)+i*.033
            a = i*2.39+v*.49
            wide = (.104 if pine else .145 if coast else .151)*(1.-i*.15)
            p.leafy_bough(at(h),a,wide,pine,coast,bark,shade_leaf,top_leaf)
    elif pine:
        p.spray(at(.96),.085,.067,green,48 if detail else 12,0,True)
    p.mesh(f"Plant_{name}_{v}_{'Near' if detail else 'Far'}")


def palm(v, detail):
    p = Plant(39011+101*v,detail)
    R=p.r
    ring_count = 22 if detail else 10
    trunk=[vec(t*t*(.14+.025*v), .011*math.sin(t*7),t) for t in [i/ring_count for i in range(ring_count+1)]]
    p.timber(trunk,[.024*(1-i/(ring_count*2.5))*(1.12 if i%2==0 else .86) for i in range(ring_count+1)],
             (.153,.110,.062))
    for j in range(14 if detail else 9):
        a=j*2.399963+v*.80
        base=trunk[-1]
        run=R.uniform(.24,.34)*(1.02-.032*j)
        def arc(t):
            return twig(base,a,run*t,.12*math.sin(math.pi*t)-(.075+.002*j)*t*t)
        p.timber([arc(i/6) for i in range(7)],[.009,.008,.006,.004,.003,.0015,.0006],(.175,.145,.045))
        for i in range(3,24,1 if detail else 3):
            t=i/25
            for sign in (-1,1):
                heading=a+sign*(1.18-.58*t)
                width=run*(.16+.20*math.sin(t*math.pi))*(1-.55*t)
                direction=vec(math.cos(heading),math.sin(heading),-.38+t*.19)
                color=shade((.107,.203,.046),R.uniform(.70,1.26) if j%5 else R.uniform(.80,1.06))
                p.leaf(arc(t),direction,width,width*.12,color)
    p.mesh(f"Plant_Palm_{v}_{'Near' if detail else 'Far'}")


def shrub(kind,v):
    p=Plant(63147+v*15+len(kind)*211, True)
    heath=kind=="Heath"
    for j in range(10):
        a=j*2.399963+v*.73
        start=vec(0,0,-.015)
        mid=twig(start,a,.27+.08*p.r.random(),.25+.17*p.r.random())
        end=twig(mid,a,.15+.10*p.r.random(),.26+.32*p.r.random())
        if j<4:
            end.z+=.14
        p.timber([start,mid,end],[.016,.009,.0009],(.107,.081,.047))
        for tip in (mid,end,mid.lerp(end,.56)):
            if CEL:
                p.crown(tip,.136,.108,a,(.034,.112,.060) if not heath else (.089,.117,.072),(.254,.404,.071) if not heath else (.289,.300,.131))
            else:
                p.spray(tip,.13,.14,(.082,.157,.046) if not heath else (.130,.146,.069),5,a,heath)
            if (j*7+v)%5==0:
                color=(.48,.14,.245) if heath else (.69,.44,.037)
                p.spray(tip+vec(0,0,.03),.045,.044,color,5,a)
    p.mesh(f"Plant_{kind}_{v}_Near")


for detail in (True,False):
    for v in (0,1):
        for name in ("Coastal","Pine","Broadleaf"):
            tree(name,v,detail)
        palm(v,detail)
for v in (0,1):
    for name in ("Shrub","Heath"):
        shrub(name,v)

if "--blend" in sys.argv:
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT/(ASSET+".blend")))

bpy.ops.export_scene.gltf(filepath=str(OUT/(ASSET+".glb")),export_format="GLB",
                         export_draco_mesh_compression_enable=True,export_draco_mesh_compression_level=7,
                         export_draco_position_quantization=12 if CEL else 15,
                         export_draco_normal_quantization=7 if CEL else 9,
                         export_draco_color_quantization=7 if CEL else 9)
