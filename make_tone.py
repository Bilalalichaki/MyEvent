"""Saaf, mehzab notification chime (do sur, halki goonj). Usage: python3 make_tone.py out.wav"""
import math, struct, sys, wave

RATE = 44100
def tone(freq, dur, vol=0.5):
    n = int(RATE * dur); out = []
    for i in range(n):
        t = i / RATE
        env = min(1.0, t / 0.008) * math.exp(-t * 4.2)
        s = (math.sin(2 * math.pi * freq * t) + 0.35 * math.sin(2 * math.pi * freq * 2 * t) + 0.12 * math.sin(2 * math.pi * freq * 3 * t)) / 1.47
        out.append(s * env * vol)
    return out

def mix(parts, total):
    buf = [0.0] * int(RATE * total)
    for start, data in parts:
        o = int(RATE * start)
        for i, v in enumerate(data):
            if o + i < len(buf): buf[o + i] += v
    return buf

buf = mix([(0.0, tone(784.0, 0.9)), (0.22, tone(1046.5, 1.1)), (0.46, tone(1318.5, 1.3, 0.45))], 1.9)
peak = max(abs(v) for v in buf) or 1
with wave.open(sys.argv[1] if len(sys.argv) > 1 else 'myevent_chime.wav', 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(RATE)
    w.writeframes(b''.join(struct.pack('<h', int(max(-1, min(1, v / peak * 0.9)) * 32767)) for v in buf))
