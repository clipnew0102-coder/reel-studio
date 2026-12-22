import json,os,re
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DUR=json.load(open('assets/segs.json'))['total'] if os.path.exists('assets/segs.json') else 82.5
ws=json.load(open('assets/caption-words.json'))
words=[[re.sub(r'^["“]+|[.,!?:;"”…]+$','',w['text']).replace('...',''),w['start'],w['end']] for w in ws]
doc=(open('assets/head.html').read()+open('assets/world.js').read()+open('assets/chars.js').read()+open('assets/extra.js').read()+open('assets/shots.js').read()).replace('__DUR__',str(DUR)).replace('__WORDS__',json.dumps(words))
open('compositions/story.html','w').write(doc)
VD=float(os.popen('ffprobe -v error -show_entries format=duration -of csv=p=0 assets/voice/voice.wav').read())
idx=f'''<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1080, height=1920" />
    <script src="assets/vendor/gsap.min.js"></script>
    <script src="assets/vendor/three.iife.js"></script>
    <script src="assets/vendor/w3d.js"></script>
    <style>
      * {{ margin: 0; padding: 0; box-sizing: border-box; }}
      html, body {{ width: 1080px; height: 1920px; overflow: hidden; background: #000; }}
      #root {{ position: relative; width: 100%; height: 100%; overflow: hidden; }}
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="{DUR}" data-width="1080" data-height="1920">
      <div id="story" data-composition-id="story" data-composition-src="compositions/story.html" data-start="0" data-duration="{DUR}" data-track-index="1" data-track-kind="graphics" data-width="1080" data-height="1920"></div>
      <audio id="voice" class="clip" src="assets/voice/voice.wav" data-start="0.15" data-duration="{VD:.2f}" data-track-index="3" data-volume="1"></audio>
      <audio id="music" class="clip" src="assets/audio/music.wav" data-start="0" data-duration="{DUR}" data-track-index="5" data-volume="1"></audio>
      <audio id="sfx" class="clip" src="assets/audio/sfx.wav" data-start="0" data-duration="{DUR}" data-track-index="6" data-volume="1"></audio>
    </div>
    <script>
      window.__timelines = window.__timelines || {{}};
      window.__timelines["main"] = gsap.timeline({{ paused: true }});
    </script>
  </body>
</html>
'''
open('index.html','w').write(idx)
json.dump({"id":"music-box-2","name":"music-box-girl"},open('meta.json','w'))
print('built',DUR,VD,len(words))
