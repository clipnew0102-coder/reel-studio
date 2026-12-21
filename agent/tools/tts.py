#!/usr/bin/env python3
"""Voiceover with the free Kokoro model.
usage: tts.py SCRIPT.txt OUT.wav [voice] [speed]
Each non-empty line of SCRIPT.txt is one sentence; a short pause is put between lines.
The result is cleaned (long silences shortened) and loudness-normalised to -12.5 LUFS, 48 kHz stereo."""
import os, sys, subprocess, tempfile
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

d = os.environ.get("KOKORO_DIR", "/opt/reel-studio/models/kokoro")
script, out = sys.argv[1], sys.argv[2]
voice = sys.argv[3] if len(sys.argv) > 3 else os.environ.get("TTS_VOICE", "am_adam")
speed = float(sys.argv[4]) if len(sys.argv) > 4 else 1.02
k = Kokoro(os.path.join(d, "kokoro-v1.0.onnx"), os.path.join(d, "voices-v1.0.bin"))
lines = [l.strip() for l in open(script, encoding="utf-8") if l.strip()]
parts, sr = [], 24000
for l in lines:
    a, sr = k.create(l, voice=voice, speed=speed, lang="en-us")
    parts += [a, np.zeros(int(sr * 0.32))]
raw = tempfile.mktemp(suffix=".wav")
sf.write(raw, np.concatenate(parts), sr)
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", raw, "-af",
    "silenceremove=stop_periods=-1:stop_duration=0.5:stop_threshold=-40dB:stop_silence=0.35,loudnorm=I=-12.5:TP=-1.0",
    "-ar", "48000", "-ac", "2", out], check=True)
os.remove(raw)
dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", out],
                           capture_output=True, text=True).stdout)
print(f"voice ok {out} {dur:.2f}s")
