#!/usr/bin/env python3
"""Filters `hyperframes render` output: writes progress to a JSON file for the dashboard
and passes only meaningful lines (not thousands of per-frame lines) to the agent."""
import json, os, re, sys, time
out = sys.argv[1]
buf, last_print, started = b"", -1, time.time()
def handle(line):
    global last_print
    if "@hf-progress" in line:
        try:
            d = json.loads(line.split("@hf-progress", 1)[1])
            d["t"], d["started"] = time.time(), started
            tmp = out + ".tmp"
            with open(tmp, "w") as f: json.dump(d, f)
            os.replace(tmp, out)
            pct = int(d.get("pct", 0))
            if pct // 10 != last_print // 10:
                last_print = pct
                print(f"render {pct}% ({d.get('code')} {d.get('done')}/{d.get('total')})", flush=True)
        except Exception:
            pass
        return
    if re.search(r"Streaming frame|█|░", line) or not line.strip():
        return
    print(line, flush=True)
while True:
    chunk = sys.stdin.buffer.read1(4096) if hasattr(sys.stdin.buffer, "read1") else sys.stdin.buffer.read(4096)
    if not chunk: break
    buf += chunk
    parts = re.split(rb"[\r\n]", buf)
    buf = parts.pop()
    for p in parts: handle(p.decode("utf-8", "replace"))
if buf: handle(buf.decode("utf-8", "replace"))
