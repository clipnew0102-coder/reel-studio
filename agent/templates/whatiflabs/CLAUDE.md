# Job project (Reel Studio template)

This folder is a copy of an earlier finished video of this series. It already follows the HyperFrames
render contract: keep its structure and change only what the new story needs.

- Scene code: `compositions/story.html` and `assets/space.js`. Captions: `voice_caps.py .` builds `compositions/captions.html`.
- Voice + captions + all lengths in one step: `voice_caps.py .` (after writing `SCRIPT.txt`).
- Music + sfx: edit the timeline in `assets/gen_audio.py`, then `cd assets && python3 gen_audio.py`
  (it reads the length from `assets/segs.json`).
- Check: `hf check`. Look: `snap.sh`. Render: `hf render -o renders/full.mp4`.
- Do not load skills or read docs unless `hf check` shows an error you cannot understand: every read costs money.
