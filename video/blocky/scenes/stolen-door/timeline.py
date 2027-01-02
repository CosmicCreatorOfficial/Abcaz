"""Cuts the takes together: tight pauses, brisk pace, one timer that really lasts 50 s. Writes vo/voices.wav, vo/timeline.json"""
import json,re,subprocess,os,numpy as np,soundfile as sf
SR=48000; os.makedirs('vo',exist_ok=True); os.makedirs('fast',exist_ok=True)
Q=[('accuse','judge',['judge1_00'],'Max! You are accused of stealing a DOOR!',0),('never','max',['max_00'],'What?! I would never steal a door!',.26),('four','judge',['judge1_01'],'Well, one of you four did!',.03),
('hurry','judge',['judge1_02'],"And hurry up! My pizza's here in fifty seconds!",.08),('nice','judge',['judge1_03'],'Nice desk.',.38),('made','max',['max_01'],'Thanks! I made it this morning.',.12),
('asleep','guard',['guard_00'],"It wasn't me! I was asleep!",.05),('youre','judge',['judge1_04'],"Asleep?! You're the GUARD!",.03),('standing','guard',['guard_01'],'I can do it standing up.',.08),
('wow','judge',['judge1_05'],'Wow. Okay. Innocent!',.85),('granny','judge',['judge1_06'],'Granny! Where were you this morning?',.1),('window','granny',['granny_00'],'Me? Oh, I was stealing a window, dear.',.22),
('notdoor','judge',['judge1_07'],'So, not a door?',.3),('today','granny',['granny_01'],'Not today.',.08),('next','judge',['judge1_08'],'Innocent! Next!',.06),('hole','builder',['builder_00'],'I was fixing a great big hole in the...',.1),
('boring','judge',['judge1_09'],'Boring! Innocent!',-.14),('where','max',['max_02'],'Hang on! Judge, where were YOU?',.1),('always','granny',['granny_02'],'I always said it was him!',.05),('ordering','judge',['judge2_00'],'Me?! I was ordering the pizza!',.06),
('myself','judge',['judge2_01'],'So, I find myself... innocent!',.3),('left','granny',['granny_03'],'Which means, the only one left is...',.25),('dont','max',['max_03'],"Don't say me.",.22),('YOU','all',['judge2_02','guard_02','granny_04','builder_01'],'YOU!',.08),
('guilty','judge',['judge2_03'],"Guilty! Court's over! Everybody out!",.1),('wait','max',['max_04','max_05','max_06'],'Wait, wait, wait! Not that way!',.02),('SPLAT',None,.85),('um','guard',['guard_03'],"Um, where's the door?",0),
('stolen','judge',['judge2_04'],'It got stolen! Keep up!',.05),('our','guard',['guard_04'],'No. OUR door.',.12),('same','judge',['judge2_05'],"Oh no. It's the same door!",.3),('bricks','judge',['judge2_06'],'So who put BRICKS there?!',.15),
('fixed','builder',['builder_02'],'Me! I told you! I fixed the hole!',.3),('quick','max',['max_07'],'Quick, the window!',.05),('this','granny',['granny_05'],'This window?',.12),('too','builder',['builder_03'],'Yep! Fixed that hole too!',.25),
('live','judge',['judge2_07'],'So, we just live here now?',.3),('lovely','granny',['granny_06','granny_07'],"Lovely! I'll hang up my window.",.15),('pizzaguy','judge',['judge2_08'],"Wait! The pizza guy says he's at the door!",.25),
('have','guard',['guard_05'],"We don't HAVE a door!",.06),('KNOCK',None,.95),('why','judge',['judge2_09'],'Max. Why does your desk...',0),('knob','judge',['judge2_10'],'have a DOORKNOB?!',.1),('drawer','max',['max_08'],"That's a drawer.",.35),
('hello','pizza',['pizza_00'],"Hello? I've got a pizza.",.8),('nobody','max',['max_09'],'Nobody answer that.',.6)]
base=dict(judge=1.16,max=1.1,guard=1.1,granny=1.13,builder=1.12,pizza=1.05)
def clip(name,tempo):
    a,_=sf.read(f'cut/{name}.wav'); w=480; e=np.sqrt(np.convolve(a*a,np.ones(w)/w,'same')); q=e<.018; keep=np.ones(len(a),bool); i=0
    while i<len(a): # shorten pauses inside a line to 0.1 s
        if q[i]:
            j=i
            while j<len(a) and q[j]: j+=1
            if j-i>.13*SR and i>0 and j<len(a): keep[i+int(.05*SR):j-int(.05*SR)]=False
            i=j
        else: i+=1
    pos=np.cumsum(keep)/SR/tempo; f=f'fast/{name}.wav'; sf.write('fast/_.wav',a[keep],SR); subprocess.run(['ffmpeg','-v','error','-y','-i','fast/_.wav','-af',f'rubberband=tempo={tempo:.4f}:formant=preserved:pitchq=quality','-ar',str(SR),f],check=True)
    b,_=sf.read(f); ws=[(float(pos[min(len(pos)-1,int(x['start']*SR))]),float(pos[min(len(pos)-1,int(x['end']*SR))])) for s in json.load(open(f'cut/{name}.json'))['segments'] for x in s['words']]
    return b,ws
def build(k):
    t=.06; L=[];parts=[]
    for q in Q:
        if q[1] is None: L.append(dict(id=q[0],t=round(t,3),end=round(t+q[2],3))); t+=q[2]; continue
        i,who,names,text,gap=q; t+=gap if gap<0 else gap*(1.0 if k>1 else 1); t0=t; words=[]; E=t
        for n in names:
            a,ws=clip(n,base.get(who,1.1)*k); parts.append((t if who!='all' else t0,a,(n[:5]=='judge' and 'judge') or n.split('_')[0]))
            words+=[(t+x,t+y) for x,y in ws]; E=max(E,t+len(a)/SR-.06)
            if who!='all': t+=len(a)/SR-.05
        t=E; tx=text.split()
        if who=='all': words=words[:1]
        if len(words)!=len(tx):
            n=sum(len(x)+2 for x in tx);p=t0;words=[]
            for x in tx: d=(E-t0)*(len(x)+2)/n; words.append((p,p+d)); p+=d
        L.append(dict(id=i,who=who,text=text,t=round(t0,3),end=round(E,3),words=[dict(word=x,t=round(a,3),end=round(b,3)) for x,(a,b) in zip(tx,words)]))
    return L,parts,t
k=1.0
for _ in range(4):
    L,parts,end=build(k); D={l['id']:l for l in L}; start=next(w['t'] for w in D['hurry']['words'] if w['word'].startswith('fifty')); span=D['KNOCK']['t']-start; print('tempo',round(k,3),'timer span',round(span,2),'total',round(end,1))
    if abs(span-50)<.12: break
    k*=span/50
total=round(end+.75,3); buf=np.zeros(int(total*SR)+SR); tracks={}
for t,a,who in parts:
    if who=='pizza': # behind a door
        sf.write('fast/_.wav',a,SR); subprocess.run(['ffmpeg','-v','error','-y','-i','fast/_.wav','-af','lowpass=f=1500,equalizer=f=420:t=q:w=1:g=5,volume=1.2','fast/_p.wav'],check=True); a,_=sf.read('fast/_p.wav')
    i=int(t*SR); lev=dict(max=1.5,granny=1.12,guard=1.1,builder=1.05).get(who,1); g=.62 if any(abs(t-D['YOU']['t'])<.01 for _ in [0]) else 1; buf[i:i+len(a)]+=a*g*lev; tracks.setdefault(who,np.zeros(len(buf)))[i:i+len(a)]+=a
buf=np.tanh(buf*1.05)/np.tanh(1.05); sf.write('vo/voices.wav',buf[:int(total*SR)]*.95,SR)
mouth={}
for who,x in tracks.items():
    h=SR//30; r=np.array([np.sqrt((x[i:i+h]**2).mean()) for i in range(0,len(x)-h,h)]); r=np.clip(r/np.percentile(r[r>.01],88),0,1)**.8; r=np.convolve(r,[.2,.6,.2],'same'); mouth[who]=[[round(i/30,3),round(float(v),2)] for i,v in enumerate(r) if v>.03 or (i and r[i-1]>.03) or (i+1<len(r) and r[i+1]>.03)]
json.dump(dict(total=total,timerStart=round(D['KNOCK']['t']-50,3),lines=L,mouth=mouth),open('vo/timeline.json','w'))
n=sum(len(l['text'].split()) for l in L if 'text' in l); print('total',total,'s;',n,'words;',round(n/total,2),'words/s')
print(' '.join(f"{l['id']}:{l['t']:.2f}-{l['end']:.2f}" for l in L))
