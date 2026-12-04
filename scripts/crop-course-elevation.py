"""Crop and merge reusable elevation GeoTIFFs using the course's source bounds.

This preprocesses TIFF tiles before invoking build-course-source.py --dem.
Pass explicit paths or public Cloud Optimized GeoTIFF URLs; no credentials
are required for the sources listed in docs/course-source-manifest.md.
"""
from argparse import ArgumentParser
import json
from math import floor, ceil
from pathlib import Path

from pyproj import CRS, Transformer
import rasterio
from rasterio.enums import Resampling
from rasterio.merge import merge

def crop(geometry, sources, output, pixel):
    layer = json.loads(geometry.read_text())
    west, south, east, north = layer["bounds"]
    e, n = layer["origin"]
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR",
                      GDAL_HTTP_CONNECTTIMEOUT="12", GDAL_HTTP_TIMEOUT="30"):
        with rasterio.open(sources[0]) as data:
            dst_crs = data.crs
        destination = CRS.from_user_input(dst_crs)
        if not destination.is_projected or not all(a.unit_conversion_factor == 1 for a in destination.axis_info[:2]):
            raise ValueError("Expected north-up elevation GeoTIFFs in a metric CRS")
        transform = Transformer.from_crs(layer["crs"], destination, always_xy=True)
        converted = [transform.transform(e+x, n+y) for x in (west,east) for y in (south,north)]
        min_x, min_y = (min(p[i] for p in converted) for i in [0,1])
        max_x, max_y = (max(p[i] for p in converted) for i in [0,1])
        # Include sufficient margin for a different source projection and, when
        # subsequently decoded, for bilinear height interpolation at the edge.
        bounds = [floor(min_x/5)*5-8, floor(min_y/5)*5-8, ceil(max_x/5)*5+8, ceil(max_y/5)*5+8]
        selected = []
        for source in sources:
            with rasterio.open(source) as data:
                if data.crs != dst_crs:
                    raise ValueError("Input geographic reference systems differ")
                area=data.bounds
                if area.left < bounds[2] and area.bottom < bounds[3] and area.right > bounds[0] and area.top > bounds[1]:
                    selected.append(source)
        if not selected:
            raise ValueError("No inputs overlap the course bounds")
        output.parent.mkdir(parents=True, exist_ok=True)
        # Fix destination NoData to a representable value. Some inputs use
        # the exact float32 minimum, which rasterio may reject during merge.
        merge(selected, bounds=bounds, res=pixel, nodata=-9999, dtype='float32',
              resampling=Resampling.bilinear, dst_path=output)
    print("Cropped elevation",layer["id"],bounds,dst_crs,pixel,"m from",len(selected),"tiles")

if __name__=="__main__":
    p=ArgumentParser(description=__doc__)
    p.add_argument("geometry",type=Path)
    p.add_argument("output",type=Path)
    p.add_argument("sources",nargs="+")
    p.add_argument("--pixel",type=float,default=2.5)
    a=p.parse_args()
    if not 1<=a.pixel<=10:p.error("pixel interval must be between 1 and 10 metres")
    crop(a.geometry,a.sources,a.output,a.pixel)
