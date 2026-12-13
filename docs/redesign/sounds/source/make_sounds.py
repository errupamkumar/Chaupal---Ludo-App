"""Chaupal "Mela" sound set: original synthesized effects (wood, dholak, temple bell, ghungroo),
tuned to the Bhupali pentatonic scale (Sa Re Ga Pa Dha) in D. Writes 44.1 kHz mono WAVs."""
import numpy as np, wave, os, sys
from scipy.signal import butter, sosfilt

SR = 44100
rng = np.random.default_rng(7)
SA = 293.66
SCALE = [1, 9/8, 5/4, 3/2, 5/3, 2, 9/4, 5/2, 3, 10/3, 4]   # Sa Re Ga Pa Dha Sa' ...
out = sys.argv[1] if len(sys.argv) > 1 else "wav"
os.makedirs(out, exist_ok=True)

def t(d): return np.arange(int(SR * d)) / SR
def env(n, a=0.002, d=0.2):
    x = np.arange(n) / SR
    return np.minimum(1, x / a) * np.exp(-x / d)
def bp(x, lo, hi, o=2):
    return sosfilt(butter(o, [lo, hi], btype="band", fs=SR, output="sos"), x)
def lp(x, f, o=2):
    return sosfilt(butter(o, f, btype="low", fs=SR, output="sos"), x)
def mix(dur, *parts):
    y = np.zeros(int(SR * dur))
    for start, s in parts:
        i = int(SR * start); j = min(len(y), i + len(s)); y[i:j] += s[: j - i]
    return y

def modal(freqs, amps, decs, dur, attack=0.001):
    x = t(dur); y = np.zeros_like(x)
    for f, a, d in zip(freqs, amps, decs):
        y += a * np.sin(2 * np.pi * f * x + rng.uniform(0, 6.28)) * np.exp(-x / d)
    return y * np.minimum(1, x / attack)

def wood(f=1000, dur=0.09, bright=1.0):
    y = modal([f, f * 2.57, f * 4.1], [1, 0.45 * bright, 0.2 * bright], [0.025, 0.012, 0.006], dur)
    n = bp(rng.standard_normal(int(SR * 0.01)), 1500, 6000) * env(int(SR * 0.01), 0.0005, 0.002) * 0.6
    return mix(dur, (0, y), (0, n))

def marimba(f, dur=0.45, vel=1.0):
    return vel * modal([f, f * 3.93, f * 9.2], [1, 0.25, 0.06], [0.22, 0.05, 0.015], dur, 0.002)

def bell(f, dur=1.6, vel=1.0):
    r = [0.5, 1, 1.19, 1.56, 2.0, 2.51, 2.66, 3.01]
    a = [0.35, 1, 0.5, 0.35, 0.6, 0.22, 0.18, 0.12]
    d = [1.4, 1.1, 0.7, 0.55, 0.45, 0.3, 0.25, 0.2]
    y = modal([f * k for k in r], a, [x * dur / 1.6 for x in d], dur, 0.0015)
    return vel * y

def dholak_low(f0=150, f1=72, dur=0.45, vel=1.0):
    x = t(dur); f = f1 + (f0 - f1) * np.exp(-x / 0.04)
    ph = 2 * np.pi * np.cumsum(f) / SR
    y = np.sin(ph) * np.exp(-x / 0.16) + 0.3 * np.sin(2 * ph) * np.exp(-x / 0.06)
    click = bp(rng.standard_normal(len(x)), 800, 4000) * np.exp(-x / 0.004) * 0.35
    return vel * (y + click)

def tabla_tin(f, dur=0.13, vel=1.0):
    x = t(dur); fr = f * (1 + 0.06 * np.exp(-x / 0.01))
    ph = 2 * np.pi * np.cumsum(fr) / SR
    y = np.sin(ph) * np.exp(-x / 0.05) + 0.35 * np.sin(2.0 * ph) * np.exp(-x / 0.025) + 0.15 * np.sin(3.01 * ph) * np.exp(-x / 0.015)
    click = bp(rng.standard_normal(len(x)), 2000, 7000) * np.exp(-x / 0.0025) * 0.4
    return vel * (y + click) * np.minimum(1, x / 0.0008)

def ghungroo(dur=0.5, density=60, vel=1.0):
    y = np.zeros(int(SR * dur))
    for _ in range(int(density * dur)):
        s = rng.uniform(0, dur * 0.7); f = rng.uniform(4200, 7800)
        g = modal([f, f * 1.41, f * 2.13], [1, 0.5, 0.3], [0.05, 0.03, 0.02], 0.12) * rng.uniform(0.2, 1)
        y = mix(dur, (0, y), (s, g * np.exp(-s / (dur * 0.5))))
    return vel * bp(y, 2500, 12000)

def note(i): return SA * SCALE[i]

def finish(y, peak=0.89, fade=0.01):
    y = y - np.mean(y)
    n = int(SR * fade); y[-n:] *= np.linspace(1, 0, n)
    return y / (np.max(np.abs(y)) + 1e-9) * peak

def save(name, y, peak=0.89):
    y = finish(y, peak)
    with wave.open(f"{out}/{name}.wav", "w") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((y * 32767).astype(np.int16).tobytes())

# 1 dice: wooden dice rattling on a cloth-covered wooden board, settles
times = [0, 0.06, 0.13, 0.2, 0.29, 0.4]; vel = [1, 0.8, 0.9, 0.6, 0.45, 0.3]
parts = [(tm, v * wood(rng.uniform(780, 1250), 0.09, rng.uniform(0.6, 1.2))) for tm, v in zip(times, vel)]
cloth = bp(rng.standard_normal(int(SR * 0.45)), 300, 2500) * np.exp(-t(0.45) / 0.18) * 0.12
save("dice", mix(0.55, *parts, (0, cloth)))

# 2 token step: soft tabla "tin" on Pa (rate-shifted per square in code)
save("token_step", tabla_tin(note(5) * 1.0, 0.13), 0.75)

# 3 token enters the board: Sa-Ga-Pa bell-marimba lift + small ghungroo
save("token_enter", mix(0.6, (0, marimba(note(5), 0.4)), (0.07, marimba(note(7), 0.4)), (0.14, marimba(note(8), 0.45)), (0.12, 0.25 * ghungroo(0.4, 40))))

# 4 six: ghungroo shimmer + high bell
save("six", mix(0.9, (0, ghungroo(0.6, 90)), (0.05, 0.6 * bell(note(10), 0.8))))

# 5 capture: dholak "dhum" + falling whoosh
x = t(0.5); fw = 1400 * np.exp(-x / 0.12) + 200
whoosh = bp(rng.standard_normal(len(x)), 300, 3000) * np.exp(-x / 0.12) * 0.25
glide = np.sin(2 * np.pi * np.cumsum(fw) / SR) * np.exp(-x / 0.15) * 0.35
save("capture", mix(0.55, (0, dholak_low(170, 70, 0.5)), (0, whoosh), (0.02, glide)))

# 6 token home: temple bell
save("token_home", mix(1.6, (0, bell(note(5) * 1.0, 1.6)), (0, 0.2 * tabla_tin(note(5))) ))

# 7 ladder: rising pentatonic marimba run
save("ladder", mix(0.9, *[(i * 0.065, marimba(note(i + 3), 0.35, 0.7 + i * 0.05)) for i in range(7)]))

# 8 snake: playful slide down + soft hiss
x = t(0.8); fs = note(8) * np.exp(-x * 1.9)
sl = np.sin(2 * np.pi * np.cumsum(fs) / SR) * (1 + 0.25 * np.sin(2 * np.pi * 9 * x)) * np.exp(-x / 0.45)
hiss = bp(rng.standard_normal(len(x)), 4000, 9000) * np.minimum(1, x / 0.05) * np.exp(-x / 0.25) * 0.15
save("snake", lp(sl, 3000) * 0.8 + hiss)

# 9 losing: gentle Pa-Ga-Sa, warm, not sad
save("losing", mix(1.2, (0, marimba(note(3), 0.5, 0.8)), (0.22, marimba(note(2), 0.5, 0.7)), (0.44, marimba(note(0), 0.7, 0.75))), 0.7)

# 10 win: dholak groove + bell arpeggio + chord
beat = 0.16; g = []
pat = [(0, "L"), (1, "H"), (2, "H"), (3, "L"), (4, "L"), (5, "H"), (6, "H"), (7, "H")]
for k, ty in pat:
    g.append((k * beat, dholak_low(160, 80, 0.3, 0.8) if ty == "L" else tabla_tin(note(5), 0.12, 0.6)))
arp = [(0.0 + i * 0.16, marimba(note(i * 2 % 11), 0.5, 0.6)) for i in range(5)]
chord = [(1.3, bell(note(5), 1.2, 0.8)), (1.3, 0.6 * bell(note(7), 1.2)), (1.3, 0.5 * bell(note(8), 1.2)), (1.28, 0.35 * ghungroo(0.7, 80))]
save("win", mix(2.6, *g, *arp, *chord))

# 11 tap: small wood knock (buttons, cards)
save("tap", wood(1500, 0.06, 0.6), 0.6)

# 12 your turn: Sa -> Pa bell pair
save("your_turn", mix(0.9, (0, 0.8 * bell(note(5), 0.7)), (0.16, bell(note(8), 0.7))), 0.7)
print("done")
