"""Offline build/validation for course geometry and a grid of measured elevations.

Requires Python, NumPy, Rasterio and PyProj. No network calls.
Example:
  python scripts/build-course-source.py pebble --osm cache/pebble.xml --dem cache/pebble.tif
See docs/course-source-manifest.md for source instructions and license boundaries.
"""
from argparse import ArgumentParser
from base64 import b64encode
from hashlib import sha256
from pathlib import Path
from math import floor, ceil, hypot, isfinite
from collections import defaultdict
import json
import re
import xml.etree.ElementTree as ET

import numpy as np
from pyproj import Transformer
import rasterio

APP_ROOT = Path(__file__).resolve().parents[1]
# Explicit OSM route way IDs, ordered by playing hole, are required when
# an extract includes more than one layout (or alternate practice routes).
SELECTION = {
    "ullna":list(range(1527309585,1527309603)),
    "ulriksdal":[1527897797,1527897798,1527897796,1527897795,1527897799,1527897800,1527897801,1527897802,1527897803],
    "augusta":[854913181,854915607,854940639,854940645,854940652,854940657,854949697,855188617,854913182,855188624,855657864,855657869,855657881,855658985,856563246,856563253,856563261,856563268],
    "pebble":[671717506,697017037,697018630,697017030,697017031,697017032,697017033,697017034,697017035,671717503,671717505,697017025,697017026,697017027,697017028,697017029,697848719,671717507],
    "pine-valley":[700010878,700082380,699786050,699787932,699788840,699789048,699789408,699789661,699789763,699789848,699790983,699791819,699792680,700222989,699793294,699793295,699793373,699793448],
    "royal-county-down":list(range(1063115952,1063115970)),
    "torrey-pines":[695765684,695765685,695766707,695766708,695766709,695766710,695766711,695766712,902987175,695766714,695766715,695766716,695766717,695766718,695766719,695766720,695766721,695766722],
    "sawgrass":[902255193,902255206,902255207,905172968,902255217,902255218,902255219,902255220,902255221,902255222,902255223,902255224,902255229,902255230,902255231,902255232,902255233,902255234],
    "turnberry":[970089312,970089314,970089315,970089318,970089319,970089322,970089328,970089329,969835717,969835719,969836276,969840787,969840789,970089294,970089295,970089300,970089307,970089310],
    "valderrama":[678312037,678312038,678312039,678312040,678312041,678312156,678312158,678312159,678312160,678314395,678312036,678314397,678314400,678312035,678314403,678314405,678310710,678314408],
    "prestwick":list(range(890044282,890044300)),
    "shinnecock":[923582601,923582600,880452881,880452882,880452883,880453976,880453977,880453978,880453979,880453980,880453981,880453982,880453983,880453984,880453985,880453986,880453987,880453988],
}
LAYOUT_NAMES={
    "bethpage": {"Black"},
    "carnoustie": {"The Carnoustie Championship"},
    "emirates": {"Majlis", "Majlis Course"},
    "royal-melbourne": {"West Course"},
    "wentworth": {"West Course"},
}
# Defining a scene date never implies its routing coordinates are original
# survey data. Pars and tee-to-green distances come from the selected input geometry.
# Shape verified independently from the aim-line. Bethpage Black 16's
# mapped route endpoint is ~7 m outside the front green ring due to cartography.
# Keep the original route and explicitly denote the simulated pin adaptation.
PIN_GREEN_SEEDS = {("bethpage", 16): 1108780649}
SURFACES = {
    "green":"green", "fairway":"fairway", "tee":"tee", "bunker":"sand", "rough":"rough",
    "green;fairway":"green", "driving_range":"short-grass",
    "water_hazard":"water", "lateral_water_hazard":"water",
}
WOODS = {"wood", "scrub", "shrubbery", "heath", "grassland", "wetland", "sand", "rock", "bare_rock", "beach"}
WATERWAYS = {"river", "stream", "drain", "ditch", "canal"}

def packed(path):
    return {"file": path.name, "sha256": sha256(path.read_bytes()).hexdigest()}

def tags(feature):
    return {t.attrib["k"]: t.attrib["v"] for t in feature.findall("tag")}

def roundpt(point):
    return [round(float(v), 1) for v in point]

def contains(poly, pt):
    x,y=pt
    check=False
    for (a,b),(c,d) in zip(poly,poly[1:]+poly[:1]):
        if (b>y)!=(d>y) and x<(c-a)*(y-b)/(d-b)+a: check=not check
    return check

def segment_distance(p, a, b):
    x,y=p
    dx,dy=b[0]-a[0],b[1]-a[1]
    den=dx*dx+dy*dy
    t=min(1,max(0, ((x-a[0])*dx+(y-a[1])*dy)/den)) if den else 0
    return hypot(x-a[0]-dx*t,y-a[1]-dy*t)

def distance_to_polygon(p, poly):
    if contains(poly,p):
        return 0
    return min(segment_distance(p,a,b) for a,b in zip(poly,poly[1:]+poly[:1]))

def area(poly):
    return abs(sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(poly,poly[1:]+poly[:1]))) / 2

def stitch(parts):
    """Assemble closed outer/inner rings without guessing at missing nodes."""
    todo=[p[:] for p in parts]
    rings=[]
    while todo:
        line=todo.pop(0)
        while line[0]!=line[-1]:
            for i,adj in enumerate(todo):
                if adj[0]==line[-1]:
                    line.extend(adj[1:]);todo.pop(i);break
                if adj[-1]==line[-1]:
                    line.extend(adj[-2::-1]);todo.pop(i);break
            else:
                return None
        if len(line)<4:
            return None
        rings.append(line)
    return rings

def compile_map(identifier, paths, dem_path, step, dest):
    inputs=sorted(paths)
    roots=[ET.parse(path).getroot() for path in inputs]
    if any(r.tag!="osm" for r in roots):
        raise ValueError("Expected OpenStreetMap API XML map extracts")
    objects=defaultdict(dict)
    for r in roots:
        for el in r:
            if el.tag in ("node","way","relation"):
                if int(el.get("version","0"))>=int(objects[el.tag].get(el.get("id"),{}).get("version","0")):
                    objects[el.tag][el.get("id")]=el
    nodes=objects["node"]
    ways=objects["way"]
    way_refs={wid:[m.get("ref") for m in o.findall("nd")] for wid,o in ways.items()}
    way_tags={wid:tags(o) for wid,o in ways.items()}
    routes=defaultdict(list)
    named=LAYOUT_NAMES.get(identifier)
    for wid,t in way_tags.items():
        reference=t.get("ref","")
        pattern={"pinehurst":r"([1-9]|1[0-8]) - #2","royal-melbourne":r"([1-9]|1[0-8])W"}.get(identifier,r"(?:[A-Za-z ]+ - )?([1-9]|1[0-8])")
        match=re.fullmatch(pattern,reference)
        if t.get("golf")!="hole" or not match or named and t.get("golf:course:name") not in named:
            continue
        if all(n in nodes for n in way_refs[wid]):
            routes[int(match.group(1))].append(wid)
    count=9 if identifier=="ulriksdal" else 18
    explicit=SELECTION.get(identifier)
    if explicit:
        route_ids=[str(w) for w in explicit]
        if len(route_ids)!=count or len(set(route_ids))!=count or any(w not in routes[i] for i,w in enumerate(route_ids,1)):
            raise ValueError(f"{identifier} approved {count}-route selection absent from source")
    else:
        invalid={i:routes[i] for i in range(1,count+1) if len(routes[i])!=1}
        if invalid:
            raise ValueError(f"{identifier} incomplete or ambiguous routes: {invalid}")
        route_ids=[routes[i][0] for i in range(1,count+1)]
    if not all(re.fullmatch(r"[3456]",way_tags[w].get("par","")) for w in route_ids):
        raise ValueError(f"{identifier} missing or invalid mapped par")
    # Use the raster's own metric reference frame. On geometry-only imports,
    # use a single local UTM zone for distance and orientation.
    representative=nodes[way_refs[route_ids[0]][0]]
    lon0,lat0=float(representative.get("lon")),float(representative.get("lat"))
    if dem_path:
        with rasterio.open(dem_path) as dataset: crs=dataset.crs
    else:
        crs=rasterio.crs.CRS.from_epsg((32600 if lat0>=0 else 32700)+int((lon0+180)//6)+1)
    proj=Transformer.from_crs(4326,crs,always_xy=True)
    coordinates={}
    def project(ref):
        if ref not in coordinates:
            node=nodes[ref]
            coordinates[ref]=proj.transform(float(node.get("lon")),float(node.get("lat")))
        return coordinates[ref]
    projected_routes=[[project(ref) for ref in way_refs[wid]] for wid in route_ids]
    base_x=floor(min(x for a in projected_routes for x,_ in a)/100)*100
    base_y=floor(min(y for a in projected_routes for _,y in a)/100)*100
    origin=[base_x,base_y]
    def local(en):
        return roundpt((en[0]-base_x,en[1]-base_y))
    route_local=[[local(v) for v in p] for p in projected_routes]
    play_points=[p for row in route_local for p in row]
    margin=220
    limits=[floor(min(p[0] for p in play_points))-margin,floor(min(p[1] for p in play_points))-margin,
            ceil(max(p[0] for p in play_points))+margin,ceil(max(p[1] for p in play_points))+margin]
    def relevant(points):
        return points and max(p[0] for p in points)>=limits[0] and min(p[0] for p in points)<=limits[2] \
          and max(p[1] for p in points)>=limits[1] and min(p[1] for p in points)<=limits[3]
    polys=[]
    lines=[]
    landmarks=[]
    traces=[]
    def kind(t):
        if t.get("golf") in SURFACES: return SURFACES[t["golf"]]
        if t.get("natural")=="water" or t.get("landuse")=="reservoir": return "water"
        if t.get("natural") in WOODS: return t["natural"]
        if t.get("landuse")=="forest": return "wood"
        if t.get("building") not in (None,"no"): return "building"
        return None
    def add_polygon(k,pk,outer,inset,source_name):
        if not relevant(outer) or area(outer)<.7:
            return
        polys.append([k,pk,outer,inset,source_name] if source_name else [k,pk,outer,inset])
    for wid,refs in way_refs.items():
        t=way_tags[wid]
        k=kind(t)
        line_kind=("coastline" if t.get("natural")=="coastline" else
            t["waterway"] if t.get("waterway") in WATERWAYS else
            "cartpath" if t.get("golf") in ("path","cartpath") else None)
        if not (k or line_kind) or not refs or not all(n in nodes for n in refs):continue
        vs=[local(project(n)) for n in refs]
        if line_kind and len(vs)>1 and relevant(vs):
            lines.append([line_kind,int(wid),vs])
        if k and len(vs)>3 and refs[0]==refs[-1]:
            add_polygon(k,int(wid),vs[:-1],[],t.get("name"))
    incomplete_relations=[]
    for rid,el in objects["relation"].items():
        t=tags(el)
        k=kind(t)
        if t.get("type")!="multipolygon" or not k:continue
        parts=defaultdict(list)
        members=[member for member in el.findall("member") if member.get("type")=="way"]
        for m in members:
            refs=way_refs.get(m.get("ref"))
            if not refs or not all(n in nodes for n in refs):break
            parts[m.get("role") or "outer"].append(refs)
        else:
            outer=stitch(parts["outer"])
            inner=stitch(parts["inner"])
            if outer is not None and inner is not None:
                outer=[[local(project(r)) for r in ring[:-1]] for ring in outer]
                inner=[[local(project(r)) for r in ring[:-1]] for ring in inner]
                for ring in outer:
                    add_polygon(k,-int(rid),ring,[cand for cand in inner if contains(ring,cand[0])],t.get("name"))
                continue
        incomplete_relations.append(int(rid))
    for nid,el in nodes.items():
        if not el.findall("tag"):continue
        t=tags(el)
        if t.get("natural")!="tree":continue
        p=local(project(nid))
        if relevant([p]): landmarks.append(["tree",int(nid),p,t.get("leaf_type","")])
    green_gaps=[]
    for idx,(wid,ln) in enumerate(zip(route_ids,route_local),1):
        t=way_tags[wid]
        pin=ln[-1]
        greens=[p for p in polys if p[0]=="green" and contains(p[2],pin)]
        chosen=min(greens,key=lambda g:area(g[2])) if greens else None
        override=None
        if chosen is None and (identifier,idx) in PIN_GREEN_SEEDS:
            expected=PIN_GREEN_SEEDS[(identifier,idx)]
            mapped=next((p for p in polys if p[0]=="green" and p[1]==expected),None)
            if mapped and distance_to_polygon(pin,mapped[2]) < 12:
                poly=mapped[2]
                center=roundpt([sum(p[i] for p in poly)/len(poly) for i in [0,1]])
                if contains(poly,center):
                    chosen=mapped
                    override={"pin":center,"pinSource":"center-of-mapped-green"}
        if chosen is None: green_gaps.append(idx)
        label=t.get("name") or None
        traces.append({"number":idx,"osmWay":int(wid),"name":label,"par":int(t["par"]),
                      "line":ln,"distance":round(sum(hypot(a[0]-b[0],a[1]-b[1]) for a,b in zip(ln,ln[1:])),1),
                      "greenId":chosen[1] if chosen else None,**(override or {})})
    bounds=[floor(limits[0]/step)*step,floor(limits[1]/step)*step,
            ceil(limits[2]/step)*step,ceil(limits[3]/step)*step]
    geometry={
        "format":1,"id":identifier,"crs":str(crs),"origin":origin,"bounds":bounds,
        "license":"ODbL-1.0","credit":"© OpenStreetMap contributors","licensingUrl":"https://www.openstreetmap.org/copyright",
        "sourceFiles":[packed(source) for source in inputs],"holeRoutes":traces,"polygons":polys,"lines":lines,"points":landmarks,
        "missingGreens":green_gaps,"unavailableMultipolygons":incomplete_relations,
    }
    write(dest/f"{identifier}.geo.json",geometry)
    print(f"{identifier}: {len(traces)} holes; {len(polys)} polygons; {len(lines)} lines; {len(landmarks)} trees; "
          f"missing green at hole(s) {green_gaps}; {len(incomplete_relations)} edge/incomplete relations",flush=True)
    if dem_path:
        compile_terrain(identifier,dem_path,bounds,origin,step,traces,dest)

def write(path, data):
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text(json.dumps(data,ensure_ascii=False,separators=(",",":"),allow_nan=False)+"\n",encoding="utf-8")

def compile_terrain(identifier, inp, bounds, origin, step, routes, dest):
    """Sample nearest raster pixel in native projection; no fabricated NoData fill."""
    with rasterio.open(inp) as src:
        west,south,east,north=bounds
        xs=origin[0]+np.arange(west,east+1,step)
        ys=origin[1]+np.arange(south,north+1,step)
        # Read raster only once to avoid remote tile I/O (GeoTIFF is a local input).
        raw=src.read(1,masked=True)
        raster=array_at(raw,src.transform,xs,ys)
        actual_resolution=[abs(src.transform.a),abs(src.transform.e)]
        with_gaps=False
        for trace in routes:
            for x,y in (trace["line"][0],trace.get("pin",trace["line"][-1])):
                col=int(round((x-west)/step))
                row=int(round((y-south)/step))
                if not isfinite(raster[row,col]):
                    with_gaps=True
                    print(f"{identifier}: missing tee or pin terrain, hole {trace['number']}",flush=True)
    if with_gaps:
        raise ValueError(f"{identifier} DEM lacks tee or pin coverage")
    finite=np.isfinite(raster)
    samples=np.rint(raster[finite]*8)
    if not samples.size or float(np.ptp(samples))<8:
        raise ValueError(f"{identifier} DEM lacks valid variation; reject a constant export")
    if np.any((samples<=-32768)|(samples>32767)):
        raise ValueError("Elevation samples exceed the signed-eighth-metre format")
    v=np.full(raster.shape,-32768,dtype='<i2')
    v[finite]=samples
    # ZigZag row differences via LEB128; the reserved signed value marks NoData.
    # Row restarts make output reproducible and don’t bleed across the terrain.
    stream=bytearray()
    for row in v:
        prev=0
        for z in row:
            value=int(z)
            d=value-prev
            q=(d<<1) if d>=0 else ((-d<<1)-1)
            while q>=128:
                stream.append((q&127)|128)
                q>>=7
            stream.append(q)
            prev=value
    count=int(finite.sum())
    record={"format":1,"id":identifier,"source":packed(inp),"crs":str(src.crs),"rasterPixel":actual_resolution,
            "grid":{"start":[west,south],"step":step,"width":len(xs),"height":len(ys),"valid":count,
                    "total":v.size,"scale":.125,"fill":-32768,"codec":"zigzag-leb128-delta-rows",
                    "data":b64encode(stream).decode("ascii")}}
    write(dest/f"{identifier}.height.json",record)
    print(f"{identifier}: terrain {len(xs)}×{len(ys)} at {step}m; {count} valid cells; "
          f"underlying raster pixels {actual_resolution}",flush=True)

def array_at(raw, transform, xs, ys):
    if transform.b or transform.d or transform.a<=0 or transform.e>=0:
        raise ValueError("Expected a north-up raster in metres")
    xpix=np.floor((xs-transform.c)/transform.a).astype(int)
    ypix=np.floor((ys-transform.f)/transform.e).astype(int)
    okx=(0<=xpix)&(xpix<raw.shape[1])
    oky=(0<=ypix)&(ypix<raw.shape[0])
    out=np.full((len(ys),len(xs)),np.nan)
    src=raw[np.ix_(ypix[oky],xpix[okx])].astype(np.float64).filled(np.nan)
    # Some image services use the float minimum with no declared NoData tag.
    src[(src < -1000) | (src > 9000)] = np.nan
    out[np.ix_(oky,okx)]=src
    return out

if __name__=="__main__":
    p=ArgumentParser(description=__doc__)
    p.add_argument("course")
    p.add_argument("--osm",nargs="+",type=Path,required=True)
    p.add_argument("--dem",type=Path)
    p.add_argument("--step",type=int,default=5,choices=range(3,51),metavar="3..50")
    p.add_argument("--out",type=Path,default=APP_ROOT/"courses")
    a=p.parse_args()
    compile_map(a.course,a.osm,a.dem,a.step,a.out)
