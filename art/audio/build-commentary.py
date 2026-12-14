"""Render original English lines in one browser-ready MP3 sprite, offline."""
from pathlib import Path
import json
import subprocess
import sys
import numpy as np
from kokoro_onnx import Kokoro

model, voices, target = map(Path, sys.argv[1:])
script = Path(__file__).with_name("commentary-lines.json")
categories = json.loads(script.read_text())
voice = Kokoro(str(model), str(voices))
target.mkdir(parents=True, exist_ok=True)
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
out = target / "commentary-en.mp3"
speech = np.concatenate(clips).astype("<f4")
subprocess.run(["ffmpeg","-v","error","-y","-f","f32le","-ar",str(sample_rate),"-ac","1","-i","pipe:0",
                "-af","highpass=f=65,loudnorm=I=-18:TP=-2.5:LRA=11",
                "-ar","24000","-c:a","libmp3lame","-b:a","96k",str(out)], input=speech.tobytes(), check=True)
(target / "commentary-en.json").write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n")
print(f"{sum(len(x) for x in manifest.values())} clips; {out.stat().st_size} bytes")
