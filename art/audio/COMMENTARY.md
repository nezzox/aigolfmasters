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

Original written dialogue in `commentary-lines.json`. Starter test voice:
[Piper catalog en_US-ljspeech-medium](https://huggingface.co/rhasspy/piper-voices/blob/8906ee338f2b6ae9049217f711d93875525f4eb6/en/en_US/ljspeech/medium/MODEL_CARD),
[MIT model catalog](https://huggingface.co/rhasspy/piper-voices), trained on
the [public-domain LJ Speech Dataset](https://keithito.com/LJ-Speech-Dataset/).
Only the newly synthesized audio is committed. Build tools: Piper 1.4.1
and FFmpeg (model and tool dependencies not redistributed in the game).

```sh
python art/audio/build-commentary.py /path/to/en_US-ljspeech-medium.onnx golf-render-lab/assets/commentary
node --test golf-render-lab/commentary-lines.test.mjs
node golf-render-lab/verify-commentary-browser.mjs
```

On an exceptionally long local checkout, the vendored eSpeak data path in
Piper 1.4.1 may require a short symlink. Set `ESPEAK_DATA_PATH` to a short
directory containing the bundled `espeak-ng-data` folder. Asset generation
is authoring only; it is not required for anyone trying the preview.
