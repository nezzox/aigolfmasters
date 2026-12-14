"""Render original English lines in one browser-ready MP3 sprite, offline."""
from io import BytesIO
from pathlib import Path
import json
import subprocess
import sys
import wave
from piper import PiperVoice, SynthesisConfig

model, target = map(Path, sys.argv[1:])
script = Path(__file__).with_name("commentary-lines.json")
categories = json.loads(script.read_text())
voice = PiperVoice.load(str(model))
speech = SynthesisConfig(length_scale=.98, noise_scale=.45, noise_w_scale=.63)
target.mkdir(parents=True, exist_ok=True)
manifest = {}
clips = []
frames = 0
for category, lines in categories.items():
    manifest[category] = []
    for i, line in enumerate(lines, 1):
        content = BytesIO()
        with wave.open(content, "wb") as w:
            voice.synthesize_wav(line, w, syn_config=speech, set_wav_format=True)
        with wave.open(BytesIO(content.getvalue()), "rb") as w:
            assert w.getnchannels() == 1 and w.getsampwidth() == 2, "expected 16-bit mono"
            sample_rate = w.getframerate()
            clip = w.readframes(w.getnframes())
        gap = int(sample_rate * .13)
        take = {"id": f"{category}-{i:02}", "text": line, "start": round(frames / sample_rate, 6),
                "duration": round((len(clip) // 2 + gap) / sample_rate, 6)}
        manifest[category].append(take)
        clips.extend([clip, b"\0\0" * (gap * 2)])
        frames += len(clip) // 2 + gap * 2
out = target / "commentary-en.mp3"
subprocess.run(["ffmpeg","-v","error","-y","-f","s16le","-ar",str(sample_rate),"-ac","1","-i","pipe:0",
                "-af","highpass=f=82,acompressor=threshold=-19dB:ratio=2:attack=6:release=100,alimiter=limit=.9",
                "-c:a","libmp3lame","-b:a","32k",str(out)], input=b"".join(clips), check=True)
(target / "commentary-en.json").write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n")
print(f"{sum(len(x) for x in manifest.values())} clips; {out.stat().st_size} bytes")
