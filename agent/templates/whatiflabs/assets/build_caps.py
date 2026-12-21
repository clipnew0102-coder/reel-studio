import json, sys, html
proj = sys.argv[1]
TOTAL = json.load(open(f"{proj}/assets/segs.json"))["total"]
words = json.load(open(f'{proj}/assets/caption-words.json'))
phrases, cur = [], []
for w in words:
    cur.append(w)
    if w['brk']: phrases.append(cur); cur = []
if cur: phrases.append(cur)
import math
groups = []
for ph in phrases:
    k = math.ceil(len(ph) / 3); n = len(ph)
    sizes = [n // k + (1 if i < n % k else 0) for i in range(k)]
    i = 0
    for z in sizes: groups.append(ph[i:i+z]); i += z
els, js = [], []
for gi, g in enumerate(groups):
    start = 0.0 if gi == 0 else max(0.1, g[0]["start"] - 0.06)
    nxt = groups[gi + 1][0]['start'] - 0.06 if gi + 1 < len(groups) else TOTAL
    end = min(nxt, g[-1]['end'] + 0.35) if gi + 1 < len(groups) else nxt - 0.05
    spans = ' '.join(f'<span class="cw" id="cap-{w["id"]}">{html.escape(w["text"])}</span>' for w in g)
    els.append(f'    <div id="cap-g{gi}" class="cg clip" data-layout-allow-safe-zone data-layout-allow-caption-zone data-start="{start:.2f}" data-duration="{end-start:.2f}" data-track-index="1"><div class="in"><span class="bx">{spans}</span></div></div>')
    js.append(f'      {"G0" if gi == 0 else "G"}("#cap-g{gi}", {start:.3f}, {end:.3f});')
    for w in g:
        js.append(f'      W("#cap-{w["id"]}", {w["start"]:.3f}, {w["end"]:.3f});')
doc = f'''<template>
  <style>
    #root {{ position: absolute; inset: 0; pointer-events: none; }}
    .cg {{ position: absolute; left: 60px; right: 60px; bottom: 150px; text-align: center; overflow: visible; }}
    .cg .bx {{ display: inline; font-family: "Inter"; font-weight: 900; font-size: 68px; line-height: 1.25; color: #f4f1ea;
      -webkit-text-stroke: 12px #000; paint-order: stroke fill; text-shadow: 0 6px 18px rgba(0,0,0,0.6);
      -webkit-box-decoration-break: clone; box-decoration-break: clone; }}
    .cw {{ display: inline-block; }}
  </style>
  <div id="root" data-composition-id="captions" data-width="1080" data-height="1920">
{chr(10).join(els)}
  </div>
  <script>
    (function () {{
      const tl = gsap.timeline({{ paused: true }});
      function G(sel, s, e) {{
        tl.fromTo(sel + " .in", {{ opacity: 0, scale: 0.94 }}, {{ opacity: 1, scale: 1, duration: 0.12, ease: "power3.out" }}, s);
        tl.to(sel + " .in", {{ opacity: 0, duration: 0.1, ease: "power2.in" }}, e - 0.1);
        tl.set(sel + " .in", {{ opacity: 0, visibility: "hidden" }}, e);
      }}
      function G0(sel, s, e) {{
        tl.to(sel + " .in", {{ opacity: 0, duration: 0.1, ease: "power2.in" }}, e - 0.1);
        tl.set(sel + " .in", {{ opacity: 0, visibility: "hidden" }}, e);
      }}
      function W(sel, s, e) {{
        tl.set(sel, {{ color: "#ffc24a" }}, s);
        tl.set(sel, {{ color: "#f4f1ea" }}, e);
      }}
{chr(10).join(js)}
      window.__timelines["captions"] = tl;
    }})();
  </script>
</template>
'''
open(f'{proj}/compositions/captions.html', 'w').write(doc)
print(len(groups), 'groups')
for g in groups: print(' ', ' '.join(w['text'] for w in g))
