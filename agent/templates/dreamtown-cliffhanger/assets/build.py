import json,os,re
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DUR=39.8
ws=json.load(open('assets/caption-words.json'))
speak=[[w['start'],w['end']] for w in ws]
old=open('assets/story.tpl.html').read()
mid=old[old.index('      const R=W.renderer(root);'):old.index('      /* ---------- HELPERS ---------- */')]
mid=mid.replace("car(-8.5,4.4,0,'#e74c3c');","car(-16,4.4,0,'#e74c3c');")
doc=(open('assets/head.html').read()+mid+open('assets/body.js').read()).replace('__DUR__',str(DUR)).replace('__SPEAK__',json.dumps(speak))
open('compositions/story.html','w').write(doc)
VD=float(os.popen('ffprobe -v error -show_entries format=duration -of csv=p=0 assets/voice/voice.wav').read())
idx=open('/home/user/samosa-thief/index.html').read()
idx=re.sub(r'data-duration="42\.6"',f'data-duration="{DUR}"',idx)
idx=re.sub(r'(id="voice"[^>]*data-duration=")[0-9.]+',lambda m:m.group(1)+f'{VD:.2f}',idx)
open('index.html','w').write(idx)
print('built',DUR,VD)
