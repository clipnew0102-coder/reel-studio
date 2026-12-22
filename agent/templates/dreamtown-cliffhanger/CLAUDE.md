# Job project (Reel Studio template)

This folder is a copy of an earlier finished video of this series. It already follows the HyperFrames
render contract: keep its structure and change only what the new story needs.

- Scene code: `assets/body.js` (props, characters, shots and on-screen text) and the world part of `assets/story.tpl.html`. Build with `python3 assets/build.py` (writes `compositions/story.html`; never edit that file by hand).
- Voice + captions + all lengths in one step: `voice_caps.py .` (after writing `SCRIPT.txt`).
- Music + sfx: edit the timeline in `assets/gen_audio.py`, then `cd assets && python3 gen_audio.py`
  (it reads the length from `assets/segs.json`).
- Check: `hf check`. Look: `snap.sh`. Render: `hf render -o renders/full.mp4`.
- Do not load skills or read docs unless `hf check` shows an error you cannot understand: every read costs money.
