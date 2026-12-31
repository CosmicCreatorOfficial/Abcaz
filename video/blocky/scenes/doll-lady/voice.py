import json,sys,glob,numpy as np,soundfile as sf
from kokoro_onnx import Kokoro
m,v=sys.argv[1:3];k=Kokoro(m,v);V=dict(n=("am_puck",1.08),k=("am_puck",1.1),g=("am_echo",.92),l=("bf_isabella",.78))
S=json.load(open('script.json'));t=.1;mix=[];out=[];sr=24000
for who,line,gap in S:
    vo,sp=V[who];a,_=k.create(line,voice=vo,speed=sp,lang='en-gb' if vo[0]=='b' else 'en-us')
    i=np.where(abs(a)>.01)[0];a=a[max(0,i[0]-400):i[-1]+1200];a=a/abs(a).max()*.85
    if who=='l': # older, breathier: lower the pitch a little
        a=np.interp(np.arange(0,len(a),.9),np.arange(len(a)),a)
    out.append(dict(who=who,text=line,t=round(t,3),end=round(t+len(a)/sr,3)));mix.append((int(t*sr),a));t+=len(a)/sr+gap
buf=np.zeros(int(t*sr)+sr)
for p,a in mix:buf[p:p+len(a)]+=a
sf.write('vo/all.wav',buf,sr);json.dump(out,open('vo/lines.json','w'),indent=0)
for o in out:print(o['t'],o['end'],o['who'],o['text'])
