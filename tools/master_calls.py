"""Trim, compress and loudness-match reviewed takes. Keep the original pitch."""
from pathlib import Path
import subprocess,tempfile,math
import numpy as np
from scipy.signal import butter,sosfilt
from scipy.io import wavfile as wav
import imageio_ffmpeg
root=Path(__file__).resolve().parents[1]
source=root/'app/build/voice-studio/calls'
dest=root/'app/src/main/assets/audio/voices'
def clean(x,sr):
    x=sosfilt(butter(2,90,fs=sr,btype='highpass',output='sos'),x.astype(float))
    idx=np.flatnonzero(abs(x)>max(abs(x))*.019)
    x=x[max(0,idx[0]-720):idx[-1]+1000]
    x[:100]*=np.linspace(0,1,100);x[-220:]*=np.linspace(1,0,220)
    return x
def faster(x,sr,tempo):
    if tempo<1.015:return x
    args=[imageio_ffmpeg.get_ffmpeg_exe(),'-hide_banner','-loglevel','error','-f','f32le','-ar',str(sr),'-ac','1','-i','pipe:0','-af',f'atempo={tempo:.4f}','-f','f32le','pipe:1']
    return np.frombuffer(subprocess.check_output(args,input=(x/32768).astype('<f4').tobytes()),dtype='<f4')*32768
def selected(sex,key):
    if sex=='m':return 'm'
    if key in 'wait0 wait1 wait2'.split():return 'alt'
    if key in 'straight gang mj7 mj16 mj18 mj22 mj30 mj32 pair11 single13'.split():return 'pick'
    if key in 'hu check mj0 single4 skip'.split():return 'pick2'
    if key in ['single12','single11']:return 'f'
    return 'new'
if __name__=='__main__':
    for p in sorted(source.glob('m_*.wav')):
        key=p.stem[2:]
        for sex in 'mf':
            sr,x=wav.read(source/(selected(sex,key)+'_'+key+'.wav'))
            x=clean(x,sr)
            limit=2.8 if key.startswith('wait') else (.80 if key.startswith(('three','plane','four')) else .694)
            x=faster(x,sr,max(1,len(x)/(limit*sr)))
            x=np.tanh(.204*x/np.std(x))
            wav.write(dest/(sex+'_'+key+'.wav'),sr,(x*30500).astype('<i2'))
    assert len(list(dest.glob('*.wav')))==180
