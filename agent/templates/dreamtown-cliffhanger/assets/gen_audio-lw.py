# Background music (original synth, deterministic) + SFX for "The Samosa Thief".
import numpy as np, soundfile as sf, subprocess, os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
SR=44100; END=50.0; L=int(END*SR)
mus=np.zeros(L); sfx=np.zeros(L); rng=np.random.default_rng(3)
def tv(d): return np.arange(int(d*SR))/SR
def put(b,t,x,g=1.0):
    i=int(t*SR); j=min(L,i+len(x))
    if 0<=i<L: b[i:j]+=x[:j-i]*g
def pluck(f,d=.6,dec=5.,h=6):
    t=tv(d); x=sum(np.sin(2*np.pi*f*k*t)*(0.6**(k-1)) for k in range(1,h+1)); return x*np.minimum(1,t/.004)*np.exp(-t*dec)
def pad(f,d,att=.4):
    t=tv(d); x=sum(np.sin(2*np.pi*f*k*t+k)/k**1.6 for k in range(1,5)); env=np.minimum(1,t/att)*np.minimum(1,(d-t)/.5); return x*env
def kick():
    t=tv(.25); f=50+60*np.exp(-t*35); return np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t*12)
def shk():
    n=rng.standard_normal(int(.06*SR)); X=np.fft.rfft(n); fr=np.fft.rfftfreq(len(n),1/SR); X[fr<5000]=0; return np.fft.irfft(X,len(n))*np.exp(-tv(.06)*60)*.4
N={'C':261.63,'D':293.66,'E':329.63,'F':349.23,'G':392.0,'A':440.0,'B':493.88}
CH={'C':['C','E','G'],'Am':['A','C','E'],'F':['F','A','C'],'G':['G','B','D']}
def happy(t0,t1,amp=1.):
    B=60/104; prog=['C','Am','F','G']; b=0; t=t0
    while t<t1-.05:
        ch=CH[prog[(b//4)%4]]
        put(mus,t,kick(),.5*amp)
        put(mus,t+B/2,shk(),.5*amp)
        notes=[ch[0],ch[1],ch[2],ch[1]]
        put(mus,t,pluck(N[notes[b%4]]),.22*amp); put(mus,t+B/2,pluck(N[notes[(b+2)%4]]*2,.4,7),.10*amp)
        if b%4==0: put(mus,t,pluck(N[ch[0]]/4,1.6,1.8,3),.35*amp)
        t+=B; b+=1
def suspense(t0,t1):
    for f,g in [(110,.16),(130.81,.1),(164.81,.08)]: put(mus,t0,pad(f,t1-t0,1.2),g)
    B=.55; t=t0+.5
    while t<t1-.2:
        put(mus,t,pluck(220 if int((t-t0)/B)%2==0 else 207.65,.5,6,4),.12); t+=B
END=39.0;L=int(END*SR);mus=np.zeros(L);sfx=np.zeros(L)
def pulse(t0,t1,B,f,g):
    t=t0
    while t<t1-.05: put(mus,t,pluck(f,.35,8,3),g); put(mus,t,kick(),g*1.2); t+=B
pulse(0.0,6.05,.36,220,.1)
happy(6.1,13.25,1.0)
for f,g in [(98,.15),(116.5,.1),(146.8,.07)]: put(mus,13.3,pad(f,6.1,.4),g)
pulse(13.3,19.35,.6,196,.09)
happy(19.4,21.45,.55)
pulse(21.5,28.55,.45,207.65,.11)
for f,g in [(110,.12),(130.8,.07)]: put(mus,28.6,pad(f,3.3,.3),g)
t=28.6
while t<31.85: put(mus,t,kick(),.4); put(mus,t+.22,kick(),.22); t+=.85
for f,g in [(110,.14),(164.8,.09)]: put(mus,31.9,pad(f,END-31.9,.2),g)
t=31.9
while t<END-.3: put(mus,t,kick(),.45); put(mus,t+.25,kick(),.25); t+=.9
fe=int((END-1.0)*SR); mus[fe:]*=np.linspace(1,0,L-fe)**2
def load(n):
    raw=subprocess.run(['ffmpeg','-v','error','-i',f'/home/user/.claude/skills/media-use/audio/assets/sfx/{n}.mp3','-f','f32le','-ac','1','-ar',str(SR),'-'],capture_output=True).stdout
    return np.frombuffer(raw,dtype=np.float32).astype(float)
def noise(d,lo,hi,dec):
    n=rng.standard_normal(int(d*SR));X=np.fft.rfft(n);fr=np.fft.rfftfreq(len(n),1/SR);X[(fr<lo)|(fr>hi)]=0;x=np.fft.irfft(X,len(n));return x/np.max(np.abs(x))*np.exp(-tv(d)*dec)

for n,t,g in [('impact-bass-1',0.0,.9),('whoosh-short',0.02,.6),('sparkle',0.1,.5),('ping',2.9,.5),('whoosh-short',1.6,.4),('whoosh-short',3.0,.35),('whoosh',4.2,.4),('whoosh-short',5.3,.35),
  ('whoosh-short',6.1,.35),('pop',7.9,.6),('whoosh-short',8.5,.3),('pop',8.6,.6),('pop',9.4,.6),('pop',10.7,.7),('whoosh',11.45,.4),('pop',11.6,.5),('impact-bass-2',13.3,.6),('whoosh-short',14.6,.35),
  ('click',16.1,.6),('whoosh-short',16.4,.4),('impact-bass-1',18.55,.8),('glitch-1',18.6,.3),('chime',19.4,.4),('whoosh-short',21.5,.35),('whoosh-short',23.2,.3),('impact-bass-2',24.25,.7),
  ('whoosh-short',25.0,.35),('riser',25.9,.25),('impact-bass-1',27.0,.85),('impact-bass-2',27.65,.6),('whoosh',28.6,.35),('whoosh-short',30.6,.35),('impact-bass-2',31.9,.5),('pop',34.07,.6),('pop',35.43,.6)]:
    put(sfx,t,load(n),g)
def norm(x,I,path):
    x=x/(np.max(np.abs(x))+1e-9)*.8; sf.write(path+'_raw.wav',np.stack([x,x],1),SR)
    subprocess.run(['ffmpeg','-y','-v','error','-i',path+'_raw.wav','-af',f'loudnorm=I={I}:TP=-2','-ar','48000',path+'.wav']); os.remove(path+'_raw.wav')
norm(mus,-27,'audio/music'); norm(sfx,-22,'audio/sfx')
print('ok')
