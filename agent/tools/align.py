#!/usr/bin/env python3
"""Word timings for captions.
usage: align.py PROJECT_DIR SCRIPT.txt   (reads PROJECT/assets/voice/voice.wav)
writes PROJECT/assets/caption-words.json  [{text,start,end,brk,id}]"""
import sys, json, re, difflib
from faster_whisper import WhisperModel
proj, script = sys.argv[1], sys.argv[2]
sw = open(script, encoding="utf-8").read().split()
m = WhisperModel("base.en", device="cpu", compute_type="int8")
segs, _ = m.transcribe(f"{proj}/assets/voice/voice.wav", word_timestamps=True, language="en",
                       condition_on_previous_text=False)
ws = [w for s in segs for w in (s.words or []) if w.word.strip()]
n = lambda s: re.sub(r"[^a-z0-9]", "", s.lower())
A = [n(x) for x in sw]; B = [n(w.word) for w in ws]
st = [None] * len(sw); en = [None] * len(sw)
for a, b, k in difflib.SequenceMatcher(None, A, B, autojunk=False).get_matching_blocks():
    for i in range(k):
        st[a + i] = ws[b + i].start; en[a + i] = ws[b + i].end
print("matched", sum(x is not None for x in st), "of", len(sw))
idx = [i for i in range(len(sw)) if st[i] is not None]
for i in range(len(sw)):
    if st[i] is None:
        p = max([j for j in idx if j < i], default=None); q = min([j for j in idx if j > i], default=None)
        t0 = en[p] if p is not None else 0; t1 = st[q] if q is not None else t0 + .4 * (len(sw) - i)
        cnt = (q if q is not None else len(sw)) - (p if p is not None else -1)
        k = i - (p if p is not None else -1); d = (t1 - t0) / cnt
        st[i] = t0 + d * (k - 1) + .02; en[i] = t0 + d * k
OFF = 0.15  # the voice <audio> starts at 0.15 s in index.html
out = [{"text": t, "start": round(st[i] + OFF, 2), "end": round(en[i] + OFF, 2),
        "brk": bool(re.search(r'[.,!?:]"?$', t)), "id": f"w{i}"} for i, t in enumerate(sw)]
json.dump(out, open(f"{proj}/assets/caption-words.json", "w"))
print(" ".join(f"{o['text']}@{o['start']}" for o in out))
