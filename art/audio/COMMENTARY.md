# English golf commentary prototype

The game shows and plays original lines in response to the existing shot
timeline and actual finish; it doesn't let a model describe the shot or
feed any state into physics. The starter bank uses full sentences and
shuffles without repeating a take until a category's alternatives have
played. Openings are sparse; early landing lines require observed contact
and enough room for separate result commentary. One channel, no backlog,
and an immediate mute keep the audio out of the way.

The preview defaults to off. Press **Kommentator: av**, wait for the local
audio to load, then **Prova putt**. Current gameplay integration is the
graphics lab's actual practice putt. The classifier also handles shot events
such as water, bunkers and tree contact, but the main game's full round flow
and multiplayer are not wired; the browser test does not claim a mobile
hardware listen. No API credentials, voice service, or synthesis package
is shipped to the browser. The recording plus caption manifest load from
the same static origin after opt-in.

## Build and attribution

Original written dialogue in `commentary-lines.json`. Approved British voice
A: `bm_fable` from [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M),
rendered at the audition's 0.91 speed and `en-gb`, then gently levelled and
encoded as mono 24 kHz / 96 kbps MP3. Build tools: [kokoro-onnx
0.6.1 and the v1.0 model assets](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0),
and FFmpeg. The model and runtime libraries are not shipped; only the newly
synthesized audio and caption timings are committed.

```sh
python art/audio/build-commentary.py /path/to/kokoro-v1.0.int8.onnx /path/to/voices-v1.0.bin golf-render-lab/assets/commentary
node --test golf-render-lab/commentary-lines.test.mjs
node golf-render-lab/verify-commentary-browser.mjs
```

Asset generation is authoring only; it is not required for anyone trying the preview.

## Composable callouts

The main stroke cue is a whole sentence. When the observable game data
supplies a valid distance, an independently voiced sentence can follow it:
remaining distance to the hole or carry to the first recorded landing.
The actual value is rounded and spoken as an estimate; a penalty's safe
recovery position is not announced as its finish. Skip any optional line
that would arrive late, overlap another cue or lack timeline evidence.
A new stroke or mute cancels both parts. Optional recordings are indexed by
byte range to decode only one small clip rather than the whole bank.
