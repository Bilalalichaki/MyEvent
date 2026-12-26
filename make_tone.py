"""Generate 4 distinct, clean notification tones into android/app/src/main/res/raw/.
Usage: python3 make_tone.py [out_dir_or_wav_path]
"""
import math, os, struct, sys, wave

RATE = 44100


def note(freq, dur, vol=0.5, harm=(1.0, 0.3, 0.1), decay=5.0, attack=0.006):
    n = int(RATE * dur)
    out = []
    norm = sum(harm) or 1.0
    for i in range(n):
        t = i / RATE
        env = min(1.0, t / attack) * math.exp(-t * decay)
        s = sum(w * math.sin(2 * math.pi * freq * (idx + 1) * t) for idx, w in enumerate(harm)) / norm
        out.append(s * env * vol)
    return out


def mix(parts, total):
    buf = [0.0] * int(RATE * total)
    for start, data in parts:
        o = int(RATE * start)
        for i, v in enumerate(data):
            if o + i < len(buf):
                buf[o + i] += v
    return buf


def save_wav(path, buf):
    peak = max(abs(v) for v in buf) or 1.0
    with wave.open(path, 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(b''.join(struct.pack('<h', int(max(-1.0, min(1.0, v / peak * 0.9)) * 32767)) for v in buf))


TONES = {
    'myevent_chime.wav': mix([
        (0.00, note(659.25, 0.70, 0.50, (1.0, 0.25, 0.08), 5.5)),
        (0.14, note(880.00, 0.75, 0.50, (1.0, 0.25, 0.08), 5.0)),
        (0.28, note(1174.66, 0.95, 0.45, (1.0, 0.20, 0.06), 4.2)),
        (0.42, note(1318.51, 1.10, 0.40, (1.0, 0.15, 0.04), 3.6)),
    ], 1.65),
    'myevent_bell.wav': mix([
        (0.00, note(987.77, 0.95, 0.55, (1.0, 0.42, 0.18, 0.05), 4.4, 0.003)),
        (0.24, note(1318.51, 1.25, 0.60, (1.0, 0.38, 0.15, 0.04), 3.5, 0.003)),
    ], 1.6),
    'myevent_marimba.wav': mix([
        (0.00, note(523.25, 0.32, 0.60, (1.0, 0.14, 0.03), 10.5, 0.002)),
        (0.11, note(659.25, 0.32, 0.60, (1.0, 0.14, 0.03), 10.5, 0.002)),
        (0.22, note(783.99, 0.36, 0.60, (1.0, 0.14, 0.03), 9.5, 0.002)),
        (0.34, note(1046.50, 0.75, 0.65, (1.0, 0.12, 0.02), 5.8, 0.002)),
    ], 1.2),
    'myevent_pulse.wav': mix([
        (0.00, note(880.00, 0.40, 0.55, (1.0, 0.20), 8.5, 0.004)),
        (0.16, note(1396.91, 0.75, 0.60, (1.0, 0.18), 5.2, 0.004)),
    ], 1.05),
}


if __name__ == '__main__':
    arg = sys.argv[1] if len(sys.argv) > 1 else '.'
    if arg.endswith('.wav'):
        out_dir = os.path.dirname(arg) or '.'
        os.makedirs(out_dir, exist_ok=True)
        save_wav(arg, TONES['myevent_chime.wav'])
        for fname, samples in TONES.items():
            save_wav(os.path.join(out_dir, fname), samples)
    else:
        os.makedirs(arg, exist_ok=True)
        for fname, samples in TONES.items():
            save_wav(os.path.join(arg, fname), samples)
