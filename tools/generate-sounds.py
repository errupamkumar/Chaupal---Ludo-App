"""Synthesises Chaupal's background tune (original, licence-free) as an OGG file.

Everything is generated from code (no samples), so the audio is reproducible and owned by the
project. Requires numpy and ffmpeg on PATH.

    python tools/generate-sounds.py mobile/android/app/src/main/res/raw

Since redesign round 2 (2026-12-13) the sound effects are the "Mela" set in docs/redesign/sounds
(dice.ogg, token_step.ogg, ...), copied into res/raw as they are. The first effects this script
made (sfx_*) are kept below for reference but no longer written: only music_mela is.

Android resource names must be lowercase letters, digits and underscores.
"""
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

import numpy as np

RATE = 22050
RNG = np.random.default_rng(20261011)


def t(seconds: float) -> np.ndarray:
    return np.arange(int(seconds * RATE)) / RATE


def env(length: int, attack: float = 0.005, decay: float = 8.0) -> np.ndarray:
    """Fast attack, exponential decay envelope."""
    x = np.arange(length) / RATE
    a = np.clip(x / max(attack, 1e-4), 0, 1)
    return a * np.exp(-decay * x)


def tone(freq: float, seconds: float, decay: float = 6.0, harmonics=(1.0, 0.4, 0.15)) -> np.ndarray:
    x = t(seconds)
    wave_ = sum(amp * np.sin(2 * np.pi * freq * (i + 1) * x) for i, amp in enumerate(harmonics))
    return wave_ * env(len(x), decay=decay)


def bell(freq: float, seconds: float = 0.6) -> np.ndarray:
    """Bell-like: inharmonic partials with different decays."""
    x = t(seconds)
    partials = [(1.0, 1.0, 5), (2.76, 0.5, 8), (5.4, 0.25, 12), (8.9, 0.12, 18)]
    out = np.zeros_like(x)
    for ratio, amp, dec in partials:
        out += amp * np.sin(2 * np.pi * freq * ratio * x) * np.exp(-dec * x)
    return out * np.clip(x / 0.003, 0, 1)


def pluck(freq: float, seconds: float, brightness: float = 0.5) -> np.ndarray:
    """Karplus-Strong plucked string (santoor / sitar-like)."""
    n = int(seconds * RATE)
    period = int(RATE / freq)
    buf = RNG.uniform(-1, 1, period)
    out = np.empty(n)
    blend = 0.5 + 0.49 * brightness
    for i in range(n):
        j = i % period
        out[i] = buf[j]
        nxt = buf[(j + 1) % period]
        buf[j] = 0.996 * (blend * buf[j] + (1 - blend) * nxt)
    return out * np.clip(np.arange(n) / (0.002 * RATE), 0, 1)


def noise(seconds: float) -> np.ndarray:
    return RNG.uniform(-1, 1, int(seconds * RATE))


def lowpass(signal: np.ndarray, alpha: float) -> np.ndarray:
    out = np.empty_like(signal)
    acc = 0.0
    for i, s in enumerate(signal):
        acc += alpha * (s - acc)
        out[i] = acc
    return out


def place(canvas: np.ndarray, sound: np.ndarray, at: float, gain: float = 1.0) -> None:
    start = int(at * RATE)
    end = min(len(canvas), start + len(sound))
    canvas[start:end] += gain * sound[: end - start]


def mix(*signals: np.ndarray) -> np.ndarray:
    """Sums signals of different lengths (shorter ones are padded with silence)."""
    out = np.zeros(max(len(x) for x in signals))
    for x in signals:
        out[: len(x)] += x
    return out


def normalise(signal: np.ndarray, peak: float = 0.85) -> np.ndarray:
    top = np.max(np.abs(signal)) or 1.0
    fade = np.ones_like(signal)
    tail = min(len(signal), int(0.01 * RATE))
    fade[-tail:] = np.linspace(1, 0, tail)
    return signal / top * peak * fade


# --- Effects -----------------------------------------------------------------------------------


def dice_roll() -> np.ndarray:
    out = np.zeros(int(0.62 * RATE))
    times = [0.0, 0.07, 0.13, 0.2, 0.26, 0.33, 0.41, 0.5]
    for k, at in enumerate(times):
        click = lowpass(noise(0.035), 0.35 + 0.05 * (k % 3)) * env(int(0.035 * RATE), 0.001, 90)
        knock = tone(380 + 60 * (k % 4), 0.05, decay=60, harmonics=(1.0, 0.3))
        place(out, mix(click, 0.6 * knock), at, 1.0 - 0.07 * k)
    return normalise(out)


def token_step() -> np.ndarray:
    knock = tone(820, 0.07, decay=55, harmonics=(1.0, 0.5, 0.2))
    click = lowpass(noise(0.01), 0.6) * env(int(0.01 * RATE), 0.0005, 300)
    out = np.zeros(int(0.08 * RATE))
    place(out, knock, 0)
    place(out, click, 0, 0.5)
    return normalise(out, 0.6)


def token_enter() -> np.ndarray:
    x = t(0.18)
    freq = 420 + 900 * x / 0.18
    sweep = np.sin(2 * np.pi * np.cumsum(freq) / RATE) * env(len(x), 0.004, 14)
    return normalise(sweep + 0.4 * bell(1320, 0.18), 0.75)


def capture() -> np.ndarray:
    x = t(0.55)
    freq = 950 * np.exp(-4.5 * x) + 120
    sweep = np.sin(2 * np.pi * np.cumsum(freq) / RATE) * env(len(x), 0.002, 4.5)
    swoosh = lowpass(noise(0.55), 0.2) * env(len(x), 0.02, 7)
    thud = tone(90, 0.3, decay=12, harmonics=(1.0, 0.6, 0.3))
    out = np.zeros(int(0.75 * RATE))
    place(out, sweep, 0)
    place(out, 0.7 * swoosh, 0)
    place(out, thud, 0.42, 1.2)
    return normalise(out)


def home() -> np.ndarray:
    out = np.zeros(int(0.9 * RATE))
    for i, f in enumerate([1046.5, 1318.5, 1568.0, 2093.0]):
        place(out, bell(f, 0.6), 0.08 * i, 0.9 - 0.1 * i)
    return normalise(out)


def six() -> np.ndarray:
    out = np.zeros(int(0.5 * RATE))
    for i, f in enumerate([1568.0, 2093.0, 2637.0]):
        place(out, bell(f, 0.3), 0.06 * i, 0.7)
    return normalise(out, 0.7)


def tap() -> np.ndarray:
    return normalise(tone(1500, 0.04, decay=120, harmonics=(1.0, 0.2)), 0.45)


def turn() -> np.ndarray:
    out = np.zeros(int(0.45 * RATE))
    place(out, bell(880, 0.4), 0)
    place(out, bell(1318.5, 0.35), 0.09, 0.6)
    return normalise(out, 0.6)


def ladder() -> np.ndarray:
    notes = [523.3, 587.3, 659.3, 784.0, 880.0, 1046.5, 1174.7]
    out = np.zeros(int(0.85 * RATE))
    for i, f in enumerate(notes):
        place(out, tone(f, 0.25, decay=14, harmonics=(1.0, 0.25, 0.1)), 0.07 * i, 0.8)
    return normalise(out)


def snake() -> np.ndarray:
    x = t(0.8)
    freq = 700 * np.exp(-2.2 * x) + 90
    vib = 1 + 0.04 * np.sin(2 * np.pi * 9 * x)
    slide = np.sin(2 * np.pi * np.cumsum(freq * vib) / RATE) * env(len(x), 0.01, 3)
    hiss = lowpass(noise(0.8), 0.5) * env(len(x), 0.05, 5) * 0.35
    return normalise(slide + hiss)


def win() -> np.ndarray:
    # A bright fanfare in Raag Bhupali notes (Sa Re Ga Pa Dha) on bells and a plucked string.
    melody = [(523.3, 0.0), (659.3, 0.14), (784.0, 0.28), (880.0, 0.42), (1046.5, 0.56)]
    out = np.zeros(int(2.2 * RATE))
    for f, at in melody:
        place(out, bell(f, 0.9), at, 0.7)
        place(out, pluck(f / 2, 0.8, 0.7), at, 0.5)
    for f in [1046.5, 1318.5, 1568.0]:
        place(out, bell(f, 1.4), 0.8, 0.45)
    return normalise(out)


def lose() -> np.ndarray:
    out = np.zeros(int(1.2 * RATE))
    for i, f in enumerate([659.3, 587.3, 523.3]):
        place(out, pluck(f, 0.7, 0.4), 0.22 * i, 0.8)
    return normalise(out, 0.7)


# --- Background tune -------------------------------------------------------------------------


def music_loop() -> np.ndarray:
    """A calm 16-beat loop: santoor-like plucks in Raag Bhupali over a soft tabla-like groove."""
    bpm = 96
    beat = 60 / bpm
    bars = 8
    length = bars * 4 * beat
    out = np.zeros(int(length * RATE))
    sa = 261.6
    scale = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2]  # Sa Re Ga Pa Dha Sa'
    phrase = [0, 2, 3, 4, 3, 2, 1, 0, 2, 3, 5, 4, 3, 2, 3, None,
              4, 5, 4, 3, 2, 3, 2, 1, 0, 1, 2, 3, 2, 1, 0, None]
    for i, degree in enumerate(phrase):
        if degree is None:
            continue
        at = i * beat
        f = sa * scale[degree]
        place(out, pluck(f, beat * 1.8, 0.6), at, 0.55)
        if i % 4 == 0:
            place(out, pluck(f / 2, beat * 3, 0.3), at, 0.35)  # drone-ish bass
    # Tabla-like: "dha" (low thump) on 1 and 3, "na" (tick) on the off-beats.
    dha = lowpass(tone(110, 0.35, decay=9, harmonics=(1.0, 0.5)), 0.5)
    na = mix(bell(1900, 0.12) * 0.5, lowpass(noise(0.05), 0.5) * env(int(0.05 * RATE), 0.001, 70) * 0.3)
    for b in range(bars * 4):
        at = b * beat
        if b % 2 == 0:
            place(out, dha, at, 0.5)
        place(out, na, at + beat / 2, 0.25)
    # A soft tanpura-like drone underneath (Sa and Pa).
    x = t(length)
    drone = 0.06 * (np.sin(2 * np.pi * sa / 2 * x) + 0.6 * np.sin(2 * np.pi * sa * 3 / 4 * x))
    out += drone * (0.8 + 0.2 * np.sin(2 * np.pi * x / length))
    peak = np.max(np.abs(out)) or 1.0
    return out / peak * 0.7  # no fade: it loops seamlessly


# The first effect set (replaced by docs/redesign/sounds); not written any more.
OLD_EFFECTS = {
    "sfx_dice": dice_roll,
    "sfx_step": token_step,
    "sfx_enter": token_enter,
    "sfx_capture": capture,
    "sfx_home": home,
    "sfx_six": six,
    "sfx_tap": tap,
    "sfx_turn": turn,
    "sfx_ladder": ladder,
    "sfx_snake": snake,
    "sfx_win": win,
    "sfx_lose": lose,
}

SOUNDS = {
    "music_mela": music_loop,
}


def write_ogg(signal: np.ndarray, target: Path, quality: int) -> None:
    pcm = (np.clip(signal, -1, 1) * 32767).astype("<i2")
    with tempfile.TemporaryDirectory() as tmp:
        wav_path = Path(tmp) / "sound.wav"
        with wave.open(str(wav_path), "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(RATE)
            w.writeframes(pcm.tobytes())
        subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", "-i", str(wav_path),
             "-c:a", "libvorbis", "-q:a", str(quality), str(target)],
            check=True,
        )


def main() -> None:
    out_dir = Path(sys.argv[1] if len(sys.argv) > 1 else "mobile/android/app/src/main/res/raw")
    out_dir.mkdir(parents=True, exist_ok=True)
    for name, make in SOUNDS.items():
        target = out_dir / f"{name}.ogg"
        write_ogg(make(), target, quality=2 if name.startswith("music") else 3)
        print(f"{target}  {target.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
