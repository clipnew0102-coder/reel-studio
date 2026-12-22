# Original synth music + SFX for "What if Earth had rings?" (deterministic)
import numpy as np, soundfile as sf, os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
SR=44100; END=__import__('json').load(open('segs.json'))['total'] if os.path.exists('segs.json') else 33.3; L=int(END*SR)
mus=np.zeros(L); sfx=np.zeros(L); rng=np.random.default_rng(7)
def tv(d): return np.arange(int(d*SR))/SR
def put(b,t,x,g=1.0):
    i=int(t*SR); j=min(L,i+len(x))
    if 0<=i<L: b[i:j]+=x[:j-i]*g
def pluck(f,d=.6,dec=5.,h=5):
    t=tv(d); x=sum(np.sin(2*np.pi*f*k*t)*(0.55**(k-1)) for k in range(1,h+1)); return x*np.minimum(1,t/.004)*np.exp(-t*dec)
def pad(f,d,att=.6):
    t=tv(d); x=sum(np.sin(2*np.pi*f*k*t+k)/k**1.6 for k in range(1,5)); env=np.minimum(1,t/att)*np.minimum(1,np.maximum(0,(d-t)/.6)); return x*env
def kick():
    t=tv(.35); f=40+60*np.exp(-t*30); return np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t*8)
def noise(d,lo,hi):
    n=rng.standard_normal(int(d*SR)); X=np.fft.rfft(n); fr=np.fft.rfftfreq(len(n),1/SR); X[(fr<lo)|(fr>hi)]=0; x=np.fft.irfft(X,len(n)); return x/np.max(np.abs(x))
def env(x,a,r):
    t=np.arange(len(x))/SR; d=len(x)/SR; return x*np.minimum(1,t/a)*np.minimum(1,np.maximum(0,(d-t)/r))
def whoosh(d,up=True):
    x=noise(d,300,5000); t=np.arange(len(x))/SR; e=np.sin(np.pi*t/d)**2; return x*e
def tick(): t=tv(.05); return np.sin(2*np.pi*1800*t)*np.exp(-t*90)
# hook: space pad + shimmer
def shimmer(d):
    t=tv(d); return sum(np.sin(2*np.pi*f*t)*np.exp(-t*2.5) for f in [1318.5,1760,2093,2637])
for f,g in [(65.4,.13),(98,.08),(130.8,.05)]: put(mus,0,pad(f,2.4,.2),g)
put(sfx,.1,shimmer(2.0),.3)
seq=[392,493.9,587.3,784,587.3,493.9]
for i in range(int((18.2-2.3)/.3)): put(mus,2.3+i*.3,pluck(seq[i%6],.9,3.2,3),.045)
for st,d,f in [(2.3,4.5,49),(6.85,2.7,55),(9.5,3.5,43.7),(12.95,5.3,41.2)]:
    put(mus,st,pad(f,d+.4,.5),.15); put(mus,st,pad(f*1.5,d+.4,.5),.07)
put(sfx,2.3,whoosh(1.2),.25); put(sfx,12.95,whoosh(1.2),.3)
put(sfx,13.2,env(noise(5,200,1400),1.0,1.2),.12)
# meteors
for i in range(14): put(sfx,18.3+i*.33,whoosh(.5),.18)
for f,g in [(46.2,.15),(69.3,.08)]: put(mus,18.25,pad(f,5.2,.4),g)
put(sfx,22.9,whoosh(.9),.5)
put(sfx,23.75,kick(),1.0); put(sfx,23.75,env(noise(2.6,20,180),.01,1.8),1.0); put(sfx,23.8,env(noise(1.0,400,6000),.01,.8),.3)
# rocket roar
put(sfx,25.4,env(noise(3.8,40,900),.4,.8),.7)
for f,g in [(55,.14),(82.4,.08)]: put(mus,25.4,pad(f,3.8,.4),g)
for f,g in [(65.4,.13),(98,.08),(130.8,.06)]: put(mus,29.15,pad(f,4.1,.4),g)
for i in range(int((33.1-29.3)/.4)): put(mus,29.3+i*.4,pluck([523.3,659.3,784][i%3],.8,4,3),.05)
def norm(x,db): r=np.sqrt(np.mean(x**2))+1e-9; return x*(10**(db/20)/r)
mus=np.clip(norm(mus,-27),-1,1); sfx=np.clip(norm(sfx,-22),-1,1)
os.makedirs('audio',exist_ok=True); sf.write('audio/music.wav',np.stack([mus,mus],1),SR); sf.write('audio/sfx.wav',np.stack([sfx,sfx],1),SR); print('ok')
