import json,os
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
# Builds compositions/story.html from head.html + the scene code (story.tpl.html middle part + body.js).
# DUR comes from assets/segs.json (written by voice_caps.py, which also sets index.html lengths).
DUR=json.load(open('assets/segs.json'))['total']
ws=json.load(open('assets/caption-words.json'))
speak=[[w['start'],w['end']] for w in ws]
old=open('assets/story.tpl.html').read()
mid=old[old.index('      const R=W.renderer(root);'):old.index('      /* ---------- HELPERS ---------- */')]
doc=(open('assets/head.html').read()+mid+open('assets/body.js').read()).replace('__DUR__',str(DUR)).replace('__SPEAK__',json.dumps(speak))
open('compositions/story.html','w').write(doc)
print('built story.html, DUR',DUR)
