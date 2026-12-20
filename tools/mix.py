"""Offline mix: python tools/mix.py after tools/voice.ps1. NumPy and SciPy."""
from pathlib import Path
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, resample
import numpy as np
root=Path(__file__).resolve().parents[1]/'app'
out=root/'src/main/assets/audio'
voices=out/'voices'
voices.mkdir(exist_ok=True)
def render(file,sr,y,target):
    y=np.tanh(y*(target/(np.std(y)+1e-9)))
    wavfile.write(file,sr,(y*31100).astype('<i2'))
def highpass(y,hz,sr):
    return sosfilt(butter(2,hz,fs=sr,btype='highpass',output='sos'),y)
for p in sorted((root/'build/voice').glob('*.wav')):
    sr,y=wavfile.read(p)
    y=highpass(y.astype(float),115,sr)
    active=np.flatnonzero(abs(y)>np.max(abs(y))*.008)
    y=y[max(0,active[0]-330):active[-1]+550]
    y=y+.22*np.diff(y,prepend=0)
    y[:100]*=np.linspace(0,1,100)
    y[-200:]*=np.linspace(1,0,200)
    render(voices/p.name,sr,y,.205)

sr=24000
rng=np.random.default_rng(164)
def time(duration):
    return np.arange(round(sr*duration))/sr
def noise(t,hz):
    return sosfilt(butter(2,hz,fs=sr,output='sos'),rng.normal(size=len(t)))
def kick(t,f):
    return np.sin(2*np.pi*(t*f+3.5*(1-np.exp(-55*t))))*np.exp(-17*t)
def hit(t,f):
    return sum(v*np.sin(2*np.pi*t*r*f)*np.exp(-t*d) for v,r,d in [(1,1,28),(.6,1.69,45),(.36,2.02,62)])+noise(t,6200)*np.exp(-120*t)
def fx(name,y,level=.15):
    y[-200:]*=np.linspace(1,0,200)
    render(out/(name+'.wav'),sr,highpass(y,95,sr),level)
t=time(.26)
swish=highpass(noise(t,6900),500,sr)*np.exp(-((t-.049)/.034)**2)
fx('slap',swish+.72*np.roll(hit(t,435)+kick(t,198),1710)+.28*np.roll(hit(t,830),2110))
fx('stone',hit(t,985)+.57*np.roll(hit(t,1260),961)+.63*kick(t,290))
fx('wood',hit(t,565)+.7*kick(t,205))
fx('capture',hit(t,722)+np.roll(hit(t,493)+kick(t,161),1620))
fx('click',hit(t,1190)*np.exp(-18*t),.075)
t=time(.76)
fx('blast',kick(t,114)+.85*noise(t,1470)*np.exp(-6*t)+.55*np.roll(kick(t,190),2570),.19)
fx('flight',np.sin(2*np.pi*(225*t+770*t*t))*np.sin(t*np.pi/.76)**2+.43*noise(t,3000)*np.exp(-5*t),.105)
fx('rattle',sum(np.roll(np.pad(hit(time(.18),f),(0,len(t)-4320)),i*1470) for i,f in enumerate([1110,970,1080,1360,990,1200,1190,1165,910])),.115)

# Original 32-bar plucked theme. Tails wrap to preserve the loop boundary.
beat=.5
loop=np.zeros(round(32*4*beat*sr))
def add(b,y):
    ix=(round(sr*beat*b)+np.arange(len(y)))%len(loop)
    loop[ix]+=y
def pluck(b,midi,v,d=.26,deep=False):
    t=time(d*6)
    phase=2*np.pi*440*2**((midi-69)/12)*t
    tone=np.sin(phase)+.47*np.sin(2.002*phase)*np.exp(-3*t)+.23*np.sin(3.003*phase)*np.exp(-7*t)
    if not deep: tone+=.3*np.sin(phase*1.004)+.12*noise(t,5000)*np.exp(-85*t)
    y=v*tone*np.minimum(1,t/.004)*np.exp(-t/d)
    add(b,y)
    if not deep: add(b+.75,.117*y)
phrases=[
[76,79,81,0,79,76,74,0],[72,74,76,0,79,0,76,0],
[74,0,72,69,72,74,76,79],[74,0,0,0,67,0,69,72],
[76,0,79,81,84,0,81,79],[76,79,74,0,72,0,69,0],
[67,69,72,74,76,0,74,0],[72,0,0,0,0,0,67,69],
[81,0,84,86,88,0,86,84],[79,0,81,79,76,0,74,76],
[77,0,81,84,81,0,79,77],[74,0,0,0,79,0,76,74],
[72,76,79,0,81,84,81,0],[79,76,74,0,72,0,69,72],
[74,0,76,79,74,0,69,71],[72,0,0,0,0,0,0,0]]
chords=[(48,64,67),(45,60,64),(41,60,65),(43,59,62),(48,64,67),(45,60,64),(43,59,62),(48,64,67),
        (45,60,64),(40,59,64),(41,60,65),(43,59,62),(48,64,67),(45,60,64),(43,59,62),(48,64,67)]
for bar in range(32):
    b=bar*4
    bass,lo,hi=chords[bar%16]
    for step in range(4):
        if step%2==0:
            pluck(b+step,bass+7*(step//2),.55,.27,True)
            add(b+step,.39*kick(time(.28),106))
        else:
            pluck(b+step,lo,.22,.115)
            pluck(b+step+.032,hi,.21,.115)
            add(b+step,.095*hit(time(.2),861))
        t=time(.14)
        add(b+step+.56,.125*highpass(noise(t,8500),5700,sr)*np.exp(-33*t))
    for i,n in enumerate(phrases[bar%16]):
        if n:
            pos=b+i*.5+.046*(i%2)
            pluck(pos,n,.66 if i%2==0 else .46,.24 if bar<16 else .17)
            if bar>=16: pluck(pos+.015,n-12,.27,.32)
render(out/'table.wav',sr,loop,.16)
print('Voice clips',len(list(voices.glob('*.wav'))),'loop',len(loop)/sr)
