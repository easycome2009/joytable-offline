"""Render natural Chinese table voices locally into the build staging area.
Usage: python tools/table_voices.py /path/to/Qwen3-TTS-12Hz-1.7B-CustomVoice
Requires qwen-tts 0.1.1, CUDA PyTorch, soundfile. Does not process voice references.
"""
import os,sys,time
from pathlib import Path
import soundfile as sf
import torch
os.environ["HF_HUB_OFFLINE"]="1"
from qwen_tts import Qwen3TTSModel
out=Path(__file__).resolve().parents[1]/'app/build/voice-studio/calls'
out.mkdir(exist_ok=True,parents=True)
calls=dict(bid0='不叫。',bid1='一分！',bid2='两分！',bid3='三分！',pass_='不出。',skip='要不起。',triple='三个！',three1='三带一！',three2='三带一对！',straight='顺子！',pairs='连对！',plane='飞机！',plane1='飞机带翅膀！',plane2='飞机带对！',four2='四带二！',four22='四带两对！',bomb='炸弹！',rocket='王炸！',hu='胡啦！',zimo='自摸！',chi='吃！',peng='碰！',gang='杠！',check='将军！',draw='流局。',wait0='快点呀，我等得花儿都谢啦！',wait1='轮到你啦，出牌吧！',wait2='想好了吗？该你啦！')
calls['pass']=calls.pop('pass_')
for n,r in enumerate("三 四 五 六 七 八 九 十 勾 圈 凯 尖 二 小王 大王".split(),3):
    calls['single'+str(n)]=r+'！'
    if n<16:calls['pair'+str(n)]='对'+r+'！'
for i,name in enumerate([a+b for b in '万筒条' for a in '一二三四五六七八九']+'东风 南风 西风 北风 红中 发财 白板'.split()):
    calls['mj'+str(i)]=name+'！'
def direction(sex,key):
    if sex.startswith('mah'):
        persona={'m':'爽朗的男青年','f':'温暖清亮的年轻女性','j':'阳光有活力的青年男声','z':'浑厚沉稳的中年男声'}[sex[3]]
        return persona+'。自然地和朋友打麻将，标准普通话，语速轻快，发音清楚，保持平时说话的声线，不喊叫。'
    if sex.startswith('j'):return '用标准普通话，年轻阳光的男声，清亮自信，和朋友打牌。咬字清晰，短促有力，不拖音。'
    if sex.startswith('z'):return '标准普通话，浑厚沉稳的中年男声，轻松地和朋友打麻将，清晰干脆地报牌。'
    if sex.startswith('pick'):return '普通话女青年，干脆利落地报牌，发音标准，清亮自然。'
    if sex=='new':return '成熟甜美的年轻女性，用自然平常说话的声音，标准普通话，带着笑意，清楚轻快地报出牌名。'
    start=('温暖清亮的年轻女声，有亲和力，带笑意，音调自然，不要尖细。' if sex=='f' else '爽朗自然的男声，像朋友在牌桌边聊天。')
    if key.startswith('wait'):return start+'亲切地开个小玩笑，俏皮地催一下对方。'
    if key in ('rocket','bomb','hu','zimo','check'):return start+'打出一手好牌，惊喜又得意，有爆发力但不尖叫。'
    if key in ('bid0','pass','skip','draw'):return start+'无奈又好笑，轻松地说。'
    return start+'轻快、干脆地报出牌名。标准普通话，咬字清晰，不拖音。'
torch.set_num_threads(6)
torch.manual_seed(711 if '--second' in sys.argv else 12345)
model=Qwen3TTSModel.from_pretrained(str(Path(sys.argv[1]).resolve()),device_map='cuda:0',dtype=torch.bfloat16,attn_implementation="sdpa")
def produce(batch,limit):
    b=time.time()
    with torch.inference_mode():
        ys,sr=model.generate_custom_voice(text=[calls[k].rstrip('！。')+'。' if sex=='new' else calls[k] for sex,k,v in batch],language='Chinese',
            speaker=[v for sex,k,v in batch],instruct=[direction(sex,k) for sex,k,v in batch],
            non_streaming_mode=True,max_new_tokens=limit,temperature=.69,subtalker_temperature=.74)
    for (sex,k,v),y in zip(batch,ys):sf.write(str(out/(sex+'_'+k+'.wav')),y,sr)
    print(batch[0],len(batch),round(time.time()-b,1),flush=True)
if '--kong' in sys.argv:
    torch.manual_seed(195)
    calls.update(angang='暗杠。',bugang='补杠。',minggang='明杠。')
    for n in [3,4]:
        if n==4:calls.update(angang='暗杠！',bugang='补杠！',minggang='明杠！')
        produce([(s+str(n),k,v) for s,v in [('j','Ryan'),('z','Uncle_Fu'),('mahf','Vivian')]
                 for k in ('angang','bugang','minggang')],30)
    sys.exit()
if '--mahjong' in sys.argv:
    torch.manual_seed(1945)
    calls.update(angang='暗杠！',bugang='补杠！',minggang='明杠！',hu='胡了！')
    for s,v,extra in [('f','Vivian','mj0 mj3 mj6 mj9 mj22 mj24 mj32 peng'),
                      ('j','Ryan','mj9 mj12 mj13 mj25 mj26 mj31'),
                      ('m','Dylan','mj2 mj13 mj31'),('z','Uncle_Fu','mj4 mj13 mj24 mj25 mj27 mj29')]:
        keys=('angang bugang minggang hu zimo '+extra).split()
        for i in (1,2):
            for k in keys:calls[k]=calls[k].rstrip('！。')+('。' if i==1 else '！')
            produce([('mah'+s+str(i),k,v) for k in keys],34)
    sys.exit()
if '--retake' in sys.argv:
    torch.manual_seed(612)
    for s,v,keys in [('j','Ryan','pair4 pair6 pair9 four2 four22 single16 single17 mj9 mj12 mj30 mj31'),
                     ('z','Uncle_Fu','mj4 mj13 mj15 mj17 mj27 mj28 mj29 mj31 gang chi')]:
        for i in (1,2):
            for k in keys.split():calls[k]=calls[k].rstrip('！。')+('。' if i==1 else '！')
            produce([(s+str(i),k,v) for k in keys.split()],32)
    sys.exit()
if '--seats' in sys.argv:
    for s,v in [('j','Ryan'),('z','Uncle_Fu')]:
        todo=[(s,k,v) for k in calls if not (out/(s+'_'+k+'.wav')).exists()
              and (s=='j' or k.startswith(('mj','wait')) or k in ('chi','peng','gang','hu','zimo','draw'))]
        for suffix,limit in [(True,62),(False,32)]:
            batch=[row for row in todo if row[1].startswith('wait')==suffix]
            for i in range(0,len(batch),12):produce(batch[i:i+12],limit)
    sys.exit()
if '--pick' in sys.argv:
    torch.manual_seed(801)
    calls.update(gang='杠牌！',check='将军！',mj16='八筒！',mj22='五条！',mj30='北风！',mj32='发财！')
    for p in ['pick','pick2']:
        produce([(p,k,'Vivian') for k in 'straight gang check hu mj0 mj7 mj16 mj18 mj22 mj30 mj32 pair11 single13 single4 skip'.split()],32)
    sys.exit()
voices=[('f','Serena'),('m','Dylan')]
if '--second' in sys.argv:voices=[('new','Vivian')]
else:produce([(s,k,v) for s,v in voices+[('alt','Vivian')] for k in ('wait0','wait1','wait2','rocket','pair8','mj32')],62)
for s,v in voices:
    todo=[(s,k,v) for k in calls if not (out/(s+'_'+k+'.wav')).exists()]
    for i in range(0,len(todo),16):produce(todo[i:i+16],30)

