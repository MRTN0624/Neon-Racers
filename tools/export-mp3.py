"""Renderizado offline equivalente de las composiciones originales.
Requiere Node.js, Python con numpy/scipy, y FFmpeg. No necesita navegador.
El timbre puede diferir ligeramente del motor Web Audio de cada navegador.
"""
import json
import subprocess
from pathlib import Path
import numpy as np
from scipy.signal import lfilter
from scipy.io.wavfile import write
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'src' / 'Sounds'
OUT.mkdir(exist_ok=True)
TRACKS = json.loads(subprocess.check_output(['node', str(ROOT/'tools/audio-events.cjs')]))
RATE = 44100

def noise_buffer():
    seed = 1349
    values = np.empty(RATE)
    for i in range(RATE):
        seed = (seed * 1664525 + 1013904223) & 0xffffffff
        values[i] = seed / 2147483648 - 1
    return values

NOISE = noise_buffer()

def filter_signal(samples, kind, cutoff, rate):
    w = 2*np.pi*cutoff/rate
    c = np.cos(w)
    q = 10**(1/20) if kind in ('lowpass','highpass') else 1
    alpha = np.sin(w)/(2*q)
    if kind == 'lowpass':
        b = [(1-c)/2, 1-c, (1-c)/2]
    elif kind == 'highpass':
        b = [(1+c)/2, -(1+c), (1+c)/2]
    else:
        b = [alpha, 0, -alpha]
    return lfilter(b, [1+alpha, -2*c, 1-alpha], samples)

def oscillator(event, t):
    f0, f1 = event['frequency'], event['endFrequency']
    d = event['duration']
    k = np.log(f1/f0)/d
    phase = 2*np.pi*f0*t if abs(k)<1e-10 else 2*np.pi*f0*np.expm1(k*t)/k
    kind = event['type']
    if kind == 'sine':
        return np.sin(phase)
    harmonics = min(int((RATE/2-1)/max(f0,f1)), max(1,int(event['cutoff']*4/min(f0,f1))), 64)
    wave = np.zeros_like(phase)
    for n in range(1, harmonics+1):
        if kind == 'square' and n%2==1:
            wave += 4/np.pi/n*np.sin(n*phase)
        elif kind == 'triangle' and n%2==1:
            wave += 8/np.pi**2/n**2*(-1)**((n-1)//2)*np.sin(n*phase)
        elif kind == 'sawtooth':
            wave += 2/np.pi/n*(-1)**(n+1)*np.sin(n*phase)
    return wave

def envelope(event, t):
    d, v = event['duration'], event['volume']
    if event['kind']=='noise':
        attack = 0.004
        return np.where(t<attack,v*t/attack,v*np.exp(np.log(0.0001/v)*np.maximum(0,t-attack)/(d-attack)))
    attack = min(event['attack'],d*0.25)
    release = d*0.88
    floor = max(v*0.25,0.0001)
    decay = v*np.exp(np.log(floor/v)*np.maximum(0,t-attack)/(release-attack))
    return np.where(t<attack,v*t/attack,np.where(t<release,decay,floor*np.maximum(0,d-t)/(d-release)))

def render(track):
    rate = track['rate']
    mix = np.zeros(round(track['duration']*rate), dtype=np.float64)
    for event in track['events']:
        start = round(event['start']*rate)
        count = min(round(event['duration']*rate),len(mix)-start)
        if count<=0: continue
        t = np.arange(count)/rate
        if event['kind']=='tone':
            wave = filter_signal(oscillator(event,t),'lowpass',event['cutoff'],rate)
        else:
            wave = filter_signal(NOISE[:count],event['type'],event['cutoff'],rate)
        mix[start:start+count] += wave*envelope(event,t)*0.85
    fade = min(256,len(mix)//2)
    if fade:
        ramp = np.arange(fade)/fade
        mix[:fade] *= ramp
        mix[-fade:] *= ramp[::-1]
    peak = np.max(abs(mix))
    if peak>0: mix *= track['peak']/peak
    assert np.isfinite(mix).all() and np.max(np.abs(mix))<=1
    return (mix*32767).astype(np.int16)

with TemporaryDirectory(dir=ROOT) as temp:
    for name,track in TRACKS.items():
        wav = Path(temp)/f'{name}.wav'
        write(wav,track['rate'],render(track))
        subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(wav),
                        '-c:a','libmp3lame','-q:a','2',str(OUT/f'{name}.mp3')],check=True)
        print(f'{name}: {track["duration"]:.2f} s',flush=True)
