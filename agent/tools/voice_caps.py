#!/usr/bin/env python3
"""One step for voice + captions + lengths (saves the agent several paid turns).
usage: voice_caps.py [PROJECT_DIR=.]   (reads PROJECT/SCRIPT.txt)
  1. tts.py   -> assets/voice/voice.wav           (length V)
  2. DUR = V + 0.7 (rounded to 0.1)               -> assets/segs.json
  3. align.py -> assets/caption-words.json
  4. build_caps.py -> compositions/captions.html  (if the project has captions)
  5. index.html: every data-duration = DUR, the voice <audio> = V
Prints: V, DUR and the time of every sentence (use these to time the shots)."""
import json, os, re, subprocess, sys

proj = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else ".")
tools = os.path.dirname(os.path.abspath(__file__))
py = sys.executable
script = os.path.join(proj, "SCRIPT.txt")
wav = os.path.join(proj, "assets", "voice", "voice.wav")
os.makedirs(os.path.dirname(wav), exist_ok=True)

def run(*a):
    r = subprocess.run(list(a), capture_output=True, text=True)
    if r.returncode:
        sys.exit(f"FAILED: {' '.join(a[:2])}\n{(r.stderr or r.stdout)[-1500:]}")
    return r.stdout

run(py, os.path.join(tools, "tts.py"), script, wav)
V = float(run("ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", wav).strip())
DUR = round(V + 0.7 + 0.15, 1)
json.dump({"total": DUR}, open(os.path.join(proj, "assets", "segs.json"), "w"))
run(py, os.path.join(tools, "align.py"), proj, script)
if os.path.exists(os.path.join(proj, "compositions", "captions.html")):
    run(py, os.path.join(tools, "build_caps.py"), proj)

idx_p = os.path.join(proj, "index.html")
idx = open(idx_p).read()
def fix(m):
    tag = m.group(0)
    val = f"{V:.2f}" if re.search(r'id="voice"', tag) else f"{DUR}"
    return re.sub(r'data-duration="[0-9.]+"', f'data-duration="{val}"', tag)
idx = re.sub(r"<(div|audio|video)\b[^>]*data-duration=\"[0-9.]+\"[^>]*>", fix, idx)
open(idx_p, "w").write(idx)

# Sentence times, so the agent can time shots without opening caption-words.json.
words = json.load(open(os.path.join(proj, "assets", "caption-words.json")))
lines = [l.strip() for l in open(script, encoding="utf-8") if l.strip()]
print(f"voice V={V:.2f}s  video DUR={DUR}s  (index.html, segs.json, captions updated)")
i = 0
for n, l in enumerate(lines, 1):
    k = len(l.split())
    seg = words[i:i + k]; i += k
    if seg:
        print(f"  line {n}: {seg[0]['start']:.2f}-{seg[-1]['end']:.2f}  {l[:70]}")
