import numpy as np, soundfile as sf, os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
SR=44100; END=__import__('json').load(open('segs.json'))['total'] if __import__('os').path.exists('segs.json') else 39.8; L=int(END*SR); rng=np.random.default_rng(5)
mus=np.zeros(L); sfx=np.zeros(L)
def tv(d): return np.arange(int(d*SR))/SR
def put(b,t,x,g=1.0):
    i=int(t*SR); j=min(L,i+len(x))
    if 0<=i<L: b[i:j]+=x[:j-i]*g
def pluck(f,d=.6,dec=5.,h=5):
    t=tv(d); return sum(np.sin(2*np.pi*f*k*t)*(0.55**(k-1)) for k in range(1,h+1))*np.minimum(1,t/.004)*np.exp(-t*dec)
def pad(f,d,att=.5):
    t=tv(d); x=sum(np.sin(2*np.pi*f*k*t+k)/k**1.6 for k in range(1,5)); return x*np.minimum(1,t/att)*np.minimum(1,np.maximum(0,(d-t)/.5))
def kick():
    t=tv(.3); f=45+55*np.exp(-t*30); return np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t*10)
def noise(d,lo,hi):
    n=rng.standard_normal(int(d*SR)); X=np.fft.rfft(n); fr=np.fft.rfftfreq(len(n),1/SR); X[(fr<lo)|(fr>hi)]=0; x=np.fft.irfft(X,len(n)); return x/np.max(np.abs(x))
# curious day theme 0-13.3
B=60/100;t=0;i=0;mel=[392,440,523.3,440,392,329.6,293.7,329.6]
while t<13.3: put(mus,t,kick(),.25); put(mus,t,pluck(mel[i%8]/2,.5,5,3),.06); put(mus,t+B/2,pluck(mel[(i+2)%8],.3,8,3),.04); t+=B;i+=1
for s0,f in [(0,130.8),(6.6,110)]: put(mus,s0,pad(f,6.9),.08)
# night adventure 13.3-19.3
t=13.3;i=0
while t<19.3: put(mus,t,kick(),.35); put(mus,t,pluck([196,233.1,261.6,233.1][i%4],.3,9,3),.07); t+=.3;i+=1
put(mus,13.3,pad(98,6.1),.1)
# mystery 19.3-end
for f,g in [(73.4,.15),(110,.08),(138.6,.04)]: put(mus,19.3,pad(f,20.5),g)
for i in range(38): put(mus,19.5+i*.5,pluck([440,415.3,392,415.3][i%4],.9,3.5,3),.04)
# sfx
put(sfx,1.0,noise(.15,300,2000)*np.exp(-tv(.15)*25),.4)  # bite
put(sfx,2.4,noise(.35,1500,6000)*np.exp(-tv(.35)*8),.25)  # paper
put(sfx,5.0,noise(.5,800,5000)*np.exp(-tv(.5)*6),.3)  # unroll
put(sfx,8.4,kick(),.6); put(sfx,8.4,np.sin(2*np.pi*880*tv(.6))*np.exp(-tv(.6)*5),.2)
for k in range(14): put(sfx,13.4+k*.23,noise(.05,200,1200)*np.exp(-tv(.05)*50),.2)  # running
put(sfx,19.3,np.sin(2*np.pi*660*tv(2))*np.exp(-tv(2)*1.5)*np.sin(2*np.pi*3*tv(2)),.15)  # shimmer
w=np.sin(2*np.pi*(900-600*tv(2.2)/2.2)*tv(2.2))*np.exp(-tv(2.2)*1.2); put(sfx,22.9,w,.18)  # falling whistle
for k,dl in enumerate([0,.35,.7]): put(sfx,26.2+dl,noise(1.2,80,500)*np.exp(-tv(1.2)*3),.45*(.6**k))  # echo rumble
put(sfx,31.0,noise(.2,400,2000)*np.exp(-tv(.2)*15),.3)
put(sfx,36.5,kick(),.4);put(sfx,37.85,kick(),.4)
def norm(x,db): r=np.sqrt(np.mean(x**2))+1e-9; return x*(10**(db/20)/r)
mus=np.clip(norm(mus,-27),-1,1); sfx=np.clip(norm(sfx,-22),-1,1)
os.makedirs('audio',exist_ok=True)
sf.write('audio/music.wav',np.stack([mus,mus],1).astype(np.float32),SR); sf.write('audio/sfx.wav',np.stack([sfx,sfx],1).astype(np.float32),SR)
print('music + sfx written',END)
