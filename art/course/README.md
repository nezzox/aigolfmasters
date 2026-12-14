# Blender ocean and ball
Generate the browser assets and the 64×64 Blender Ocean spectrum, without downloading anything:

```sh
blender -b -t 3 --python art/course/build_coastal_props.py -- golf-render-lab/assets
```

The measured coast controls water level, shore foam and decorative rock placement. The Blender water shelf, Blender spectrum, rock variants, and 42.7 mm dimpled ball are visual assets only. The lab reads the original round trajectory and terrain dimensions unchanged. Rolling spin in the demo is visual interpolation from the existing shot frames.
