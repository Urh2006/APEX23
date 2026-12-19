"""Rebuild the original Unit 5 loops with Python, NumPy and FFmpeg.
Only RPM estimates from the reference listening session are used. No audio inputs.
"""
from pathlib import Path
import subprocess
import numpy as np


def motor(name, rpm, firing, resonances, roughness):
    # An integral number of four-stroke cycles makes the signal periodic.
    rng = np.random.default_rng(rpm)
    cycles = round(2.4 * rpm / 120)
    n = round(cycles * 120 * 48000 / rpm)
    t = np.arange(n) / n
    phase = cycles*t + .004*np.sin(2*np.pi*3*t) + .002*np.cos(2*np.pi*7*t)
    pulses = np.zeros(n)
    for i, amplitude in enumerate(firing):
        pos = np.mod(phase - i/len(firing), 1) * len(firing)
        pulses += amplitude * np.exp(-pos*8) * (1 - np.exp(-pos*100))
    pulses *= 1 + .071*np.sin(2*np.pi*11*t) + .037*np.sin(2*np.pi*5*t)
    # Shape the exhaust pulses and turbulent intake noise in the frequency domain.
    hz = np.fft.rfftfreq(n, 1/48000)
    response = .17 + sum(gain / (1 + ((hz-centre)/width)**2)
                         for centre, width, gain in resonances)
    response *= hz**2 / (hz**2 + 38**2) / (1+(hz/5200)**4)
    noise = rng.normal(size=n)
    source = pulses + roughness * (.36 + pulses) * noise
    signal = np.fft.irfft(np.fft.rfft(source)*response, n)
    signal = np.tanh(.37 * signal / np.std(signal))
    signal *= .15 / np.std(signal)
    path = Path('src/data') / (name+'.ogg')
    for offset in range(0, 5000, 173):
        subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar','48000','-ac','1',
                        '-i','-','-c:a','libvorbis','-q:a','6',str(path)],
                       input=np.roll(signal,offset).astype('<f4').tobytes(),check=True)
        decoded = subprocess.check_output(['ffmpeg','-v','error','-i',str(path),'-f','f32le','-'])
        x = np.frombuffer(decoded, dtype='<f4')
        if abs(x[0]-x[-1]) < 1.6*np.std(np.diff(x)):
            return
    raise RuntimeError(f"Check loop seam for {name}")


four = [1,.84,.96,.78]
crossplane = [1,.49,.52,1,.54,1,.93,.47]
motor('sportLow',1395,four,[(94,31,2),(390,102,1),(1480,450,.4)],.25)
motor('sportMid',2910,four,[(104,43,2),(380,72,.72),(920,178,.57)],.16)
motor('sportHigh',4290,four,[(150,58,1.3),(322,52,.9),(815,170,1.12),(2250,344,.49)],.19)
motor('eightLow',960,crossplane,[(68,24,1.7),(127,46,2),(426,72,.71)],.29)
motor('eightTruck',4680,crossplane,[(155,63,2.4),(296,71,1.6),(634,132,.72)],.23)
motor('eightGT',5820,crossplane,[(197,39,1),(392,86,2),(1190,170,.82),(2440,320,.4)],.16)
