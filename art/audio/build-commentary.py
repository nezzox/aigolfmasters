"""Render original English lines in one browser-ready MP3 sprite, offline."""
from pathlib import Path
import json
import subprocess
import sys
import numpy as np
from kokoro_onnx import Kokoro

model, voices, target = map(Path, sys.argv[1:4])
kind = sys.argv[4] if len(sys.argv) > 4 else "all"
script = Path(__file__).with_name("commentary-lines.json")
categories = json.loads(script.read_text())
voice = Kokoro(str(model), str(voices))
target.mkdir(parents=True, exist_ok=True)
packs = {
    "cup": {f"cup_{n}": [f"About {n} metres to the hole.", f"Roughly {n} metres left to the cup.", f"Call that {n} metres from the flag."]
            for n in [*range(2,27), *range(30,301,5)]},
    "carry": {f"carry_{n}": [f"About {n} metres of carry.", f"That flew roughly {n} metres.",
                            f"The first bounce came after about {n} metres in the air."]
              for n in range(20,301,5)},
}
if kind == "all":
    for group in ("cup","carry"):
        subprocess.run([sys.executable,__file__,str(model),str(voices),str(target),group],check=True)
    raise SystemExit(0)
if kind != "en":
    categories=packs[kind]
    # Each record is independently decodable. Whole sentences play without
    # a stitched-word effect; browser can seek exact byte spans and never
    # has to decode a many-minute sound file into memory.
    index={}
    with (target/f"commentary-{kind}.mp3").open("wb") as stream:
        for category,lines in categories.items():
            index[category]=[]
            for i,line in enumerate(lines,1):
                clip,rate=voice.create(line,voice="bm_fable",speed=.91,lang="en-gb")
                audible=np.flatnonzero(np.abs(clip)>.003)
                if len(audible):
                    clip = clip[max(0,audible[0]-int(.05*rate)):min(len(clip),audible[-1]+int(.10*rate))]
                sample=clip.astype("<f4")
                data=subprocess.check_output(["ffmpeg","-v","error","-f","f32le","-ar",str(rate),"-ac","1","-i","pipe:0",
                    "-af","highpass=f=65,loudnorm=I=-18:TP=-2.5:LRA=11",
                    "-ar","24000","-c:a","libmp3lame","-b:a","64k","-f","mp3","pipe:1"],input=sample.tobytes())
                index[category].append({"id":f"{category}-{i:02}","text":line,"byte":stream.tell(),"bytes":len(data)})
                stream.write(data)
    # Keep each published static archive small enough for range hosts
    # and players whose server uses whole-file fallback.
    raw=(target/f"commentary-{kind}.mp3").read_bytes()
    part,cache,offset=0,bytearray(),0
    for takes in index.values():
        for take in takes:
            segment=raw[take["byte"]:take["byte"]+take["bytes"]]
            if cache and offset+len(segment)>1_550_000:
                (target/f"commentary-{kind}-{part:02}.mp3").write_bytes(cache)
                part,cache,offset=part+1,bytearray(),0
            take["archive"]=f"commentary-{kind}-{part:02}.mp3"
            take["byte"]=offset
            cache.extend(segment)
            offset+=len(segment)
    if cache:
        (target/f"commentary-{kind}-{part:02}.mp3").write_bytes(cache)
    (target/f"commentary-{kind}.mp3").unlink()
    (target/f"commentary-{kind}.json").write_text(json.dumps(index,ensure_ascii=False,separators=(",",":"))+"\n")
    print(f"{kind}: {sum(map(len,index.values()))} standalone takes",flush=True)
    raise SystemExit(0)
manifest = {}
clips = []
frames = 0
for category, lines in categories.items():
    manifest[category] = []
    for i, line in enumerate(lines, 1):
        # Identical voice, pace and language to the approved British sample.
        clip, sample_rate = voice.create(line, voice="bm_fable", speed=.91, lang="en-gb")
        audible = np.flatnonzero(np.abs(clip) > .003)
        if len(audible):
            clip = clip[max(0, audible[0]-int(.05*sample_rate)):
                        min(len(clip), audible[-1]+int(.10*sample_rate))]
        gap = int(sample_rate * .13)
        take = {"id": f"{category}-{i:02}", "text": line, "start": round(frames / sample_rate, 6),
                "duration": round((len(clip) + gap) / sample_rate, 6)}
        manifest[category].append(take)
        clips.extend([clip, np.zeros(gap * 2, np.float32)])
        frames += len(clip) + gap * 2
out = target / f"commentary-{kind}.mp3"
speech = np.concatenate(clips).astype("<f4")
subprocess.run(["ffmpeg","-v","error","-y","-f","f32le","-ar",str(sample_rate),"-ac","1","-i","pipe:0",
                "-af","highpass=f=65,loudnorm=I=-18:TP=-2.5:LRA=11",
                "-ar","24000","-c:a","libmp3lame","-b:a","96k",str(out)], input=speech.tobytes(), check=True)
(target / f"commentary-{kind}.json").write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n")
print(f"{sum(len(x) for x in manifest.values())} clips; {out.stat().st_size} bytes")
