#!/usr/bin/env python3
"""Original score + SFX for 'We Live On A Music Box'. Deterministic (fixed seed)."""
import numpy as np, wave, os
_S = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'segs.json')
SR = 48000; DUR = __import__('json').load(open(_S))['total'] if os.path.exists(_S) else 82.5; N = int(SR * DUR)
rng = np.random.default_rng(7)
D = os.path.dirname(os.path.abspath(__file__))

def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
def env_curve(points):
    """piecewise-linear gain curve from [(t,g),...]"""
    t = np.arange(N) / SR
    ts, gs = zip(*points)
    return np.interp(t, ts, gs)

def lp(x, fc):
    a = np.exp(-2 * np.pi * fc / SR); y = np.zeros_like(x); s = 0.0
    # vectorised one-pole via scipy-free loop on chunks
    from itertools import accumulate
    out = np.empty_like(x); prev = 0.0
    for i in range(0, len(x), 4096):
        seg = x[i:i+4096]; r = np.empty_like(seg)
        for j, v in enumerate(seg):
            prev = (1 - a) * v + a * prev; r[j] = prev
        out[i:i+4096] = r
    return out

mus = np.zeros((N, 2))
sfx = np.zeros((N, 2))

def add(buf, t0, sig, pan=0.0, g=1.0):
    i = int(t0 * SR)
    if i >= N: return
    sig = sig[: N - i]
    l = np.cos((pan + 1) * np.pi / 4); r = np.sin((pan + 1) * np.pi / 4)
    buf[i:i+len(sig), 0] += sig * l * g * 1.414
    buf[i:i+len(sig), 1] += sig * r * g * 1.414

def piano(m, dur=2.2, vel=1.0):
    n = int(dur * SR); t = np.arange(n) / SR; f = hz(m)
    s = (np.sin(2*np.pi*f*t) + .45*np.sin(2*np.pi*2*f*t)*np.exp(-t*3) + .18*np.sin(2*np.pi*3*f*t)*np.exp(-t*5)
         + .06*np.sin(2*np.pi*4.01*f*t)*np.exp(-t*7))
    e = np.minimum(t / .004, 1) * np.exp(-t * (1.6 + f / 900))
    return s * e * vel * .22

def pad(ms, dur, g=1.0):
    n = int(dur * SR); t = np.arange(n) / SR; s = np.zeros(n)
    for m in ms:
        for d in (-.07, 0, .07):
            f = hz(m) * 2 ** (d / 12)
            s += np.sin(2*np.pi*f*t) + .3*np.sin(2*np.pi*2*f*t + .5) + .12*np.sin(2*np.pi*3*f*t)
    a = np.minimum(t / 1.2, 1) * np.minimum((dur - t) / 1.2, 1)
    return s * np.clip(a, 0, 1) * g * .028


def mbox(m, dur=2.0, vel=1.0):
    n = int(dur * SR); t = np.arange(n) / SR; f = hz(m)
    s = np.sin(2*np.pi*f*t) + .35*np.sin(2*np.pi*3.98*f*t)*np.exp(-t*6) + .12*np.sin(2*np.pi*6.2*f*t)*np.exp(-t*12)
    return s * np.minimum(t/.002,1) * np.exp(-t*(2.4 + f/1400)) * vel * .2

MINOR = [(57, [57,60,64]), (53, [53,57,60]), (48, [48,52,55]), (55, [55,59,62])]
LIFT  = [(48, [48,52,55]), (55, [55,59,62]), (57, [57,60,64]), (53, [53,57,60])]
SAD   = [(57, [57,60,64]), (52, [52,55,59]), (53, [53,57,60]), (50, [50,53,57])]
BEAT = 60 / 80.0; BAR = BEAT * 4
MEL = [12, 16, 19, 24, 19, 16, 14, 19]  # music-box figure over the chord root

def section(t0, t1, prog, vel=1.0, padg=1.0, density=2, bass=True, stretch=None):
    t = t0; k = 0
    while t < t1 - .3:
        root, tri = prog[k % len(prog)]
        L = min(BAR * 2, t1 - t)
        add(mus, t, pad([m + 12 for m in tri], L + 1.0, padg), 0)
        if bass: add(mus, t, piano(root - 12, 4.0, .7), -.1)
        step = BEAT / density; i = 0; tt = t
        while tt < t + L - .05:
            m = tri[0] + 12 + MEL[i % len(MEL)]
            add(mus, tt, mbox(m, 2.0, vel * (1 if i % 4 == 0 else .75)), .3 if i % 2 else -.3)
            st = step
            if stretch: st = step * stretch(tt)
            tt += st; i += 1
        t += BAR * 2; k += 1

section(0.0, 1.25, LIFT, .8, .7, 1, bass=False)
section(1.25, 3.2, MINOR, .5, .8, 1, bass=False)
section(3.2, 17.9, LIFT, .9, 1.0, 2)
section(17.9, 28.4, MINOR, .7, .9, 1)
# reveal: low drone + slow music box
n = int((35.7 - 28.4) * SR); tt = np.arange(n) / SR
add(mus, 28.4, (np.sin(2*np.pi*hz(38)*tt) + .5*np.sin(2*np.pi*hz(50)*tt)) * np.minimum(tt/1.5,1) * np.minimum((35.7-28.4-tt)/1,1) * .04, 0)
for i,(tm,m) in enumerate([(29.8,81),(30.6,79),(31.4,76),(32.2,79),(33.6,84),(34.4,81)]): add(mus, tm, mbox(m, 2.5, .6), .2 if i%2 else -.2)
section(35.7, 44.0, SAD, .65, 1.0, 1)
section(44.0, 50.1, MINOR, .8, .9, 3)
section(50.1, 58.0, LIFT, .85, 1.0, 2)
# morning tension: sparse notes
for i,(tm,m) in enumerate([(58.2,76),(59.4,74),(60.5,72),(61.6,71),(62.3,69)]): add(mus, tm, mbox(m, 2.6, .55), .2 if i%2 else -.2)
n = int(2.4 * SR); tt = np.arange(n) / SR
add(mus, 60.5, pad([60, 64, 67, 72], 2.4, 1.0)[:n] * (tt / 2.4) ** 2 * 2.0, 0)
# the brand new song
NEW = [12, 19, 16, 24, 21, 19, 16, 14]
def newsong(t0, t1, prog, vel, padg, dens):
    t = t0; k = 0
    while t < t1 - .3:
        root, tri = prog[k % len(prog)]; L = min(BAR * 2, t1 - t)
        add(mus, t, pad([m + 12 for m in tri], L + 1.0, padg), 0); add(mus, t, piano(root - 12, 4.0, .7), -.1)
        step = BEAT / dens; i = 0; tt = t
        while tt < t + L - .05:
            add(mus, tt, mbox(tri[0] + 12 + NEW[i % len(NEW)], 2.0, vel * (1 if i % 4 == 0 else .75)), .3 if i % 2 else -.3); tt += step; i += 1
        t += BAR * 2; k += 1
newsong(62.85, 72.4, LIFT, 1.0, 1.25, 4)
newsong(72.4, 81.4, LIFT, .85, 1.1, 2)
add(mus, 81.2, pad([60, 64, 67, 72], 1.3, .8), 0); add(mus, 81.2, mbox(84, 3, .6), 0)
mus *= env_curve([(0, 0), (.2, 1), (28.3, 1), (28.45, .2), (28.9, 1), (62.6, 1), (62.85, 1.25), (72.3, 1.15), (72.5, 1), (81.5, .9), (82.4, 0), (82.5, 0)])[:, None]

# --- SFX ----------------------------------------------------------------
def tick(g=1.0, pitch=2600):
    n = int(.07 * SR); t = np.arange(n) / SR
    s = (np.sin(2*np.pi*pitch*t) * np.exp(-t*90) + rng.standard_normal(n) * np.exp(-t*260) * .6
         + np.sin(2*np.pi*180*t) * np.exp(-t*45) * .8)
    return s * g * .5

def boom(dur=2.5, f0=55, g=1.0):
    n = int(dur * SR); t = np.arange(n) / SR
    f = f0 * (1 + .6 * np.exp(-t * 6))
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-t * 2.2) * np.minimum(t / .01, 1) * g * .7

def whoosh(dur=1.0, up=True, g=1.0):
    n = int(dur * SR); t = np.arange(n) / SR
    w = rng.standard_normal(n)
    w = lp(w, 1800 if up else 1400)
    e = (t / dur) ** 2 if up else (1 - t / dur) ** 1.5
    return w * e * np.minimum((dur - t) / .05, 1) * g * .9

def chime(m, g=1.0):
    n = int(3 * SR); t = np.arange(n) / SR; f = hz(m)
    s = np.sin(2*np.pi*f*t) + .4*np.sin(2*np.pi*2.76*f*t)*np.exp(-t*2) + .2*np.sin(2*np.pi*5.4*f*t)*np.exp(-t*4)
    return s * np.exp(-t * 1.3) * g * .3

def ratchet(t0, t1, rate, g=1.0):
    t = t0
    while t < t1:
        add(sfx, t, tick(g, 1700), .15); t += 1 / rate

def flap(t0, n=10, g=1.0):
    for i in range(n):
        m = int(.09 * SR); tt = np.arange(m) / SR
        s = lp(rng.standard_normal(m), 900) * np.sin(np.pi * tt / .09)
        add(sfx, t0 + i * .17 + rng.uniform(0, .05), s * .9 * g, rng.uniform(-.6, .6))


add(sfx, 0.05, chime(88, .7), 0)
add(sfx, 1.25, boom(2.5, 44, .7), 0)
def creak(t0, dur, g=1.0):
    n = int(dur * SR); t = np.arange(n) / SR
    f = 90 + 40 * np.sin(t * 7)
    s_ = np.sin(2*np.pi*np.cumsum(f)/SR) * (1 + .5*rng.standard_normal(n)*.3) * np.sin(np.pi*t/dur)
    add(sfx, t0, lp(s_, 900) * g * .6, 0)
creak(7.9, 1.1, 1.0); creak(58.9, .8, 1.0)
ratchet(16.5, 17.9, 5, .4)
add(sfx, 21.4, whoosh(1.4, True, .5), 0)
add(sfx, 28.5, boom(3.5, 40, 1.0), 0); add(sfx, 28.5, whoosh(.8, False, .6), 0)
def bigratchet(t0, t1, rate, g=1.0):
    t = t0
    while t < t1:
        add(sfx, t, tick(g, 700), .1); add(sfx, t, boom(.3, 70, g*.4), 0); t += 1 / rate
bigratchet(33.5, 35.0, 2.2, .8); bigratchet(61.2, 62.8, 2.0, .8); bigratchet(72.5, 74.2, 2.2, .7)
add(sfx, 40.4, boom(2.0, 50, .6), 0)
add(sfx, 41.6, whoosh(1.5, False, .5), 0)
for i in range(6): add(sfx, 53.8 + i * .22, tick(.6, 3200), -.3)
for i in range(5): add(sfx, 55.0 + i * .12, chime(76 + i * 2, .25), .3)
add(sfx, 62.85, boom(3.0, 55, 1.0), 0); add(sfx, 62.85, chime(84, 1.0), 0); add(sfx, 63.0, chime(91, .7), .2)
add(sfx, 62.3, whoosh(.6, True, .7), 0)
add(sfx, 66.5, tick(.8, 1200), 0)
add(sfx, 68.2, chime(88, .6), -.2); add(sfx, 68.5, chime(93, .5), .2)
add(sfx, 78.3, chime(81, .5), -.2); add(sfx, 80.4, chime(93, .45), .3)

def norm(x, db):
    rms = np.sqrt(np.mean(x ** 2)) + 1e-12
    x = x * (10 ** (db / 20) / rms)
    pk = np.max(np.abs(x))
    return x * (.89 / pk) if pk > .89 else x

def save(x, name):
    x = (np.clip(x, -1, 1) * 32767).astype('<i2')
    with wave.open(os.path.join(D, 'audio', name), 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(x.tobytes())

save(norm(mus, -27), 'music.wav')
save(norm(sfx, -22), 'sfx.wav')
print('ok')
