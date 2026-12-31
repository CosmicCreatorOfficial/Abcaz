import json,sys,re
W,H=(int(v) for v in (sys.argv[1] if len(sys.argv)>1 else '720x1280').split('x'))
L=json.load(open('vo/lines.json'));ww=[w for s in json.load(open('vo/all.json'))['segments'] for w in s['words']]
words=[]
for l in L:
    t=re.sub(r'\.\.\.','',l['text']).split();c=[w for w in ww if l['t']-.12<=(w['start']+w['end'])/2<=l['end']+.12]
    if len(c)==len(t): ts=[max(l['t'],w['start']) for w in c]
    else:
        tot=sum(len(x)+2 for x in t);a=l['t'];ts=[]
        for x in t: ts.append(a);a+=(l['end']-l['t'])*(len(x)+2)/tot
    col={'n':None,'k':None,'g':'#ffe14d','l':'#ff9bd2'}[l['who']]
    for i,x in enumerate(t):
        w=dict(word=x.strip('.,?'),t=round(ts[i],3),end=round(ts[i+1] if i+1<len(t) else l['end'],3))
        if col:w['color']=col
        if L.index(l) in (14,18,21):w['y']=.12
        words.append(w)
T=[l['t'] for l in L];E=[l['end'] for l in L];dur=round(E[-1]+1.0,2)
def wt(line,word): return next(w['t'] for w in words if w['t']>=T[line]-.01 and w['word'].lower()==word)
skinA,skinB,skinC='#f2c79b','#8d5a3a','#e0a878'
actors=dict(
 max=dict(skin=skinA,face='flat',shirt='#ffc93c',stripes='#1f7a8c',pants='#2b3252',shoes='#d6453d',hair=dict(style='messy',color='#3a2318'),pocket='#17606f'),
 gus=dict(skin=skinC,face='bored',shirt='#6a4bb0',pants='#3d4657',shoes='#2b2b2f',hair=dict(style='beanie',color='#3fa35b')),
 pip=dict(skin=skinB,face='bored',shirt='#e8604c',pants='#33405e',shoes='#eee',hair=dict(style='curly',color='#21150f')),
 liv=dict(skin=skinA,face='bored',shirt='#5bbf8a',pants='#5a4a7a',shoes='#fff',hair=dict(style='long',color='#e9b949')),
 kai=dict(skin='#c98d5f',face='bored',shirt='#3f7fd0',pants='#3a3a42',shoes='#f2f2f2',hair=dict(style='messy',color='#14110f',seed=9)),
 lady=dict(skin='#efe0d2',face='evil',shirt='#2d8a83',pants='#2a1f33',shoes='#1c1420',skirt='#4a2d63',hair=dict(style='bun',color='#c9ccd6',glasses='#e5484d'),size=dict(leg=3.5,torsoW=1.45,torsoH=2.3,torsoD=.9,arm=.5,armLen=1.75,foreLen=2.7,hand=1.0,finger=2.1,neck=.3),holds=dict(handR=dict(prop='ball',at=[.45,-.5,0],turn=[90,0,-90],scale=1.5))),
 dmax=dict(doll=True,scale=.34,skin='#cf9f62',face='doll',shirt='#ffc93c',stripes='#1f7a8c',pants='#2b3252',shoes='#8a5a30',hair=dict(style='messy',color='#3a2318')),
 dgus=dict(doll=True,scale=.34,skin='#cf9f62',face='doll',shirt='#6a4bb0',pants='#3d4657',shoes='#8a5a30',hair=dict(style='beanie',color='#3fa35b')),
 dlady=dict(doll=True,scale=.34,skin='#cf9f62',face='doll',shirt='#2d8a83',pants='#2a1f33',shoes='#1c1420',skirt='#4a2d63',hair=dict(style='bun',color='#c9ccd6',glasses='#e5484d'),size=dict(leg=2.4,torsoW=1.4,arm=.5,armLen=1.1,foreLen=1.3)),
 dog=dict(kind='dog'),fly=dict(kind='prop',prop='ball',text='G54'))
S=[]
def shot(t,set_,cam,cast,**k): S.append(dict(t=round(t,3),set=set_,cam=cam,cast=cast,**k))
def cam(at,look,fov=42,to=None,**k): return dict(at=at,look=look,fov=fov,**({'to':to} if to else {}),**k)
hang=dict(at=[.32,-.5,0],rot=[180,0,0])   # doll held upside down by the legs
desk=lambda x,z:dict(at=[x,0,z-2.1],pose='sit')
# 0 the shop, the doll
shot(0,'street',cam([2.4,3.8,13],[.1,5.6,-5],50,to=dict(at=[1.2,4.2,8.6],look=[.1,5.3,-5.5])),dict(max=dict(at=[-1.3,0,-2],turn=200,face='happy',do=['breathe']),lady=dict(at=[1.7,0,-5.75],turn=-6,pose='show',face='evil',do=['breathe']),dmax=dict(**{'in':'lady'},**hang)))
shot(wt(0,'doll')if wt(0,'doll')>1.2 else 2.1,'tabletop',cam([1.1,2.0,6.4],[0,1.35,0],34,to=dict(at=[.3,1.8,4.3],look=[0,1.5,0])),dict(dmax=dict(at=[0,0,0],turn=12,do=['breathe'])))
# 1 the rule: same move, doll then kid
j=[['star',0]]
shot(T[1],'tabletop',cam([0,1.7,5.8],[0,1.05,0],36),dict(dmax=dict(at=[0,0,0],pose='stand',to=dict(pose='star'),over=.35,wait=.25)))
shot((T[1]+E[1])/2+.05,'bedroom',cam([1.6,4.4,9.6],[1.4,3.1,-2],44),dict(max=dict(at=[1.4,0,-2],pose='stand',to=dict(pose='star'),over=.35,wait=.2,faces=[[.2,'worry']],face='happy')))
# 2-3 the wash
shot(T[2],'laundry',cam([0,4.6,9],[0,4.2,-1],42,to=dict(at=[0,4.3,6],look=[0,4.1,-1])),dict(dmax=dict(at=[0,2.6,-.4],do=[['spin',1]],pose='flop')))
shot(E[2]+.12,'classroom',cam([.6,4.8,10.2],[0,4.3,-5],46),dict(max=dict(**desk(0,-4),face='flat',faces=[[.55,'worry'],[.95,'shout']],do=[['wind',1,.5]]),gus=dict(**desk(-6,-4),turn=0,face='bored'),liv=dict(**desk(6,-4),face='bored')),splash=dict(at=[0,5.1,-6],after=1.1))
shot(T[3]-.1,'classroom',cam([0,5,4.6],[0,5.9,-6],50),dict(max=dict(at=[0,3.1,-6.1],face='fine',do=[['spin',1.5]],pose='sit')),splash=dict(at=[0,6.1,-6]))
# 4-5 the dog
shot(T[4],'yard',cam([3.6,2.9,10],[0,2.1,.4],44,to=dict(at=[2.8,2.7,8.2])),dict(dog=dict(at=[0,0,-.6],turn=22,do=['x']),dgus=dict(**{'in':'dog'},at=[-.75,0,.25],rot=[0,0,-90],pose='flop')))
shot(E[4]+.1,'classroom',cam([-3.4,4.9,7.6],[-6,4.6,-5],44),dict(gus=dict(at=[-6,1.7,-6],pose='flop',face='fine',do=[['shake',1]]),max=dict(**desk(0,-4),face='worry')))
shot(T[5]-.12,'classroom',cam([-5.8,5.7,.6],[-6,5.6,-6],36),dict(gus=dict(at=[-6,1.7,-6],pose='flop',face='fine',do=[['shake',.45]])))
# 6-7 gone, then the legs
shot(T[6],'bedroom',cam([4.2,5,8.4],[1.4,3.6,-2.4],44,to=dict(at=[3.2,4.8,6.4])),dict(max=dict(at=[1.4,0,-2.4],turn=10,pose='hold2',face='worry',faces=[[.8,'shout']],to=dict(pose='shocked'),wait=.8,over=.2,do=['breathe'])))
shot(T[7],'bedroom',cam([-1.6,6.6,3.2],[-6.4,2.6,-5],44),dict(max=dict(at=[-6.5,2.5,-5.4],pose='lie',face='sleep',faces=[[1.15,'flat'],[1.45,'worry']],y=2.5,do=[['walk',1,.75]])))
shot(wt(7,'rest')-.12,'bedroom',cam([-1,3.7,9.6],[-1.4,3.1,-1],46,to=dict(at=[2.8,3.7,9.6],look=[2.6,3.1,-1]),ease='linear'),dict(max=dict(at=[-2,0,-1],turn=78,pose='lean',face='shout',faces=[[.9,'fine']],to=dict(at=[3.4,0,-1]),ease='linear',do=['walk'])))
# 8 the woods
shot(T[8],'woods',cam([1.2,4.6,15],[0,8.4,-14],52,to=dict(at=[.8,4.4,9])),dict(max=dict(at=[0,.1,4],turn=180,pose='lean',to=dict(at=[0,.1,-3]),ease='linear',do=['walk'])))
shot(wt(8,'i')-.05,'woods',cam([.7,3.9,3.4],[0,3.9,-5],42,to=dict(at=[.7,3.9,6.2],look=[0,3.9,-2])),dict(max=dict(at=[0,.1,-5],pose='lean',face='bored',to=dict(at=[0,.1,-2]),ease='linear',do=['walk'])))
# 9-10 there she is
shot(T[9]-.05,'woods',cam([.4,2.4,-12.6],[-.7,6,-27],48,to=dict(at=[.1,2.6,-14.4],look=[-.7,6.2,-27])),dict(lady=dict(at=[0,.1,-27],turn=8,pose='show',face='evil',do=['breathe']),dmax=dict(**{'in':'lady'},**hang)))
shot(T[10]-.05,'woods',cam([.5,5.9,-19.6],[0,6.4,-27],38,to=dict(at=[.2,6.2,-21.8],look=[0,6.5,-27])),dict(lady=dict(at=[0,.1,-27],turn=0,pose='loom',face='evil',do=['talk'])))
# 11 the shelves
kids=lambda **k:dict(gus=dict(at=[-3.6,0,-6.6],pose='sit',**k),pip=dict(at=[-1.2,0,-6.6],pose='sit',**k),liv=dict(at=[1.2,0,-6.6],pose='sit',**k),kai=dict(at=[3.6,0,-6.6],pose='sit',**k))
shot(T[11]-.05,'tower',cam([0,2.2,9],[0,9.6,-11],54,to=dict(at=[0,2.6,5.5],look=[0,10.4,-11])),dict(pip=dict(at=[-3.2,6.6,-12],pose='stand',face='flat'),liv=dict(at=[2.6,6.6,-12],pose='stand',face='flat'),kai=dict(at=[-1,12.6,-12.4],pose='stand',face='flat'),gus=dict(at=[5.4,12.6,-11],turn=-15,pose='stand',face='flat')),hide=['party'])
shot(wt(11,'not')-.05,'tower',cam([-2.6,4.1,1.6],[-2.5,4,-7],38,to=dict(at=[2.6,4.1,1.6],look=[2.5,4,-7]),ease='linear'),kids(face='flat'),hide=['party'])
# 12-13 the question
shot(T[12]-.1,'tower',cam([.5,4.9,11],[.5,5,2],42,to=dict(at=[.5,4.9,9.8])),dict(max=dict(at=[0,0,2],pose='shocked',face='shout',faces=[[1.05,'worry']],do=['tremble']),lady=dict(at=[1.5,0,-1.4],turn=-10,pose='loom',face='evil',do=['breathe'])),hide=['party'])
shot(E[12]+.35,'tower',cam([0,5.8,6.6],[0,6.6,-1],38,to=dict(at=[0,6.2,3.6],look=[0,6.7,-1]),ease='linear'),dict(lady=dict(at=[0,0,-1],pose='loom',face='evil',do=['breathe'])),hide=['party'])
rev=E[13]+.3
allk=kids(face='bored');allk.update(lady=dict(at=[5.7,0,-6.6],turn=-22,pose='show',face='happy',ball=1),max=dict(at=[-3.7,0,2.8],turn=165,pose='sag'))
shot(rev,'tower',cam([.8,6,15.5],[.8,5.6,-6],54,to=dict(at=[.8,5.8,14.4])),allk)
shot(T[14]-.08,'tower',cam([-3.2,4,1],[-3.5,3.7,-7],40,to=dict(at=[-3.3,3.9,0])),kids(face='bored',do=['breathe']))
shot(T[15]-.05,'tower',cam([3.2,5.2,5],[4.9,5.7,-6],46,to=dict(at=[3.6,5.4,3.8])),dict(lady=dict(at=[5.7,0,-6.6],turn=-18,pose='show',face='happy',ball=1,do=['talk']),ball=None,kai=allk['kai']))
# 16-18 the doll of her
shot(T[16],'tower',cam([-2.2,4.3,12],[-3.1,3.7,2],44,to=dict(at=[-2.6,4.3,10.4])),dict(max=dict(at=[-3,0,2],turn=8,pose='stand',face='flat',faces=[[1.0,'evil']],to=dict(pose=dict(shoulderR=[-36,-16,0],elbowR=[-66,0,0],shoulderL=[2,0,8],elbowL=[-10,0,0])),wait=.55,over=.25),dlady=dict(**{'in':'max'},at=[.1,-.5,.2],rot=[102,0,0])))
shot(wt(16,'doll')-.45,'tabletop',cam([.5,1.8,4.6],[0,1.45,0],36,to=dict(at=[.2,1.75,3.7])),dict(dlady=dict(at=[0,0,0],turn=-8)))
shot(T[17]-.08,'tower',cam([4.8,6.3,1.6],[5.7,6.6,-6.6],36,to=dict(at=[5,6.3,.6])),dict(lady=dict(at=[5.7,0,-6.6],turn=-8,pose='stand',face='happy',faces=[[.25,'worry']],do=['breathe'])))
dn=E[17]+.2
shot(dn,'tower',cam([-1.6,4.5,11.2],[-2.1,4,1.6],44),dict(max=dict(at=[-3,0,1.6],turn=12,pose='hold2',face='glee',do=['dance']),dlady=dict(at=[-.7,2.6,3.6],turn=-6,do=['dance'],y=2.6)),party=1)
shot(dn+.8,'tower',cam([0,4.6,12.5],[0,5.2,-1],52),dict(lady=dict(at=[0,0,-1],pose='stand',face='shout',faces=[[.7,'glee']],do=['dance'])),)
pk={k:dict(v,pose='stand',at=[x,0,-.6],face='glee',do=['dance']) for (k,v),x in zip(kids().items(),(0,-.4,3.0,4.5))}; pk['gus']=kids(face='bored')['gus']
shot(dn+1.75,'tower',cam([0,5.6,16],[0,5.1,-4],54,to=dict(at=[0,5.6,14.8])),dict(**pk,lady=dict(at=[1.4,0,-2.6],pose='stand',face='glee',do=['dance']),max=dict(at=[1.3,0,1.6],face='glee',do=['dance'])))
shot(T[18]-.35,'tower',cam([-3.2,4,1],[-3.5,3.7,-7],38,to=dict(at=[-3.3,3.9,.2])),kids(face='bored',do=['breathe']))
# 19-21 the wash, again
shot(T[19],'woods',cam([1.6,4,9.6],[0,3.6,0],44,to=dict(at=[1.6,4,11.6],look=[0,3.6,2])),dict(max=dict(at=[0,.1,0],pose='stand',face='happy',to=dict(at=[0,.1,2.4]),ease='linear',do=['walk','arms']),dmax=dict(**{'in':'max'},hand='torso',scale=.23,at=[.34,.02,.7],rot=[0,6,-8]),dlady=dict(**{'in':'max'},hand='torso',scale=.23,at=[-.34,.02,.7],rot=[0,-6,8])))
shot(T[20]-.05,'laundry',cam([0,4.6,11],[0,4.6,-1],44,to=dict(at=[0,4.4,8.4],look=[0,4.3,-1])),dict(dmax=dict(at=[-.95,3.0,-.3],pose='flop',do=[['spin',1]]),dlady=dict(at=[1.0,3.0,-.3],pose='flop',do=[['spin',1]])))
shot(E[20]+.25,'bedroom',cam([1.8,4.9,9.6],[1.4,4.6,-2],46),dict(max=dict(at=[1.4,0,-2],face='happy',faces=[[.3,'flat']],do=[['wind',1,.35]])),splash=dict(at=[1.4,4.9,-2],after=1.0))
lw=E[20]+1.6
gag=dict(kids(face='bored'));gag.update(lady=dict(at=[.2,1.6,-1],pose='star',face='shout',do=[['spin',1.2]]))
shot(lw,'tower',cam([.2,5.8,16.5],[.2,5.4,-4],54),gag,splash=dict(at=[.2,5.1,-1]))
cx=[-3.6,2.5,-2.72]; hit=[cx[0]+.29,cx[1]-.15,cx[2]+.35]
gag['fly']=dict(at=[4,8.5,-1],to=dict(at=[-1,14,9]),wait=.75,over=.35,ease='linear',do=[['spin',2]]); S[-1]['cast']=gag
shot(lw+1.1,'tower',cam([-3.5,3.1,3.2],[-3.6,2.75,-2.72],36,to=dict(at=[-3.55,3,2.6])),dict(kids(face='bored'),fly=dict(at=[-1.4,5.4,1],to=dict(at=hit),over=.22,ease='in')),show=[])
shot(lw+1.38,'tower',cam([-3.55,3,2.6],[-3.6,2.75,-2.72],36,to=dict(at=[-3.55,2.95,1.6])),dict(kids(face='bored'),fly=dict(at=hit,to=dict(at=[-2.6,.4,-1]),wait=.1,over=.35,ease='in')),show=['_win'])
shot(T[21]-.75,'tower',cam([-3.4,3.9,3.6],[-3.6,3.55,-5],42,to=dict(at=[-3.5,3.8,2.6])),kids(face='bored'),show=['_win'])
for s in S:
    s['cast']={k:v for k,v in s['cast'].items() if v}
snd=[dict(play='musicbox',t=0,dur=E[12]+.3,level=.32),dict(play='slosh',t=T[2],dur=T[4]-T[2],level=.34),dict(play='growl',t=T[4],dur=T[6]-T[4]-.2,level=.26),dict(play='whoosh',t=E[2]+.7,dur=.8,level=.5),
 dict(play='sting',t=T[9]-.05,dur=1.6,level=.3),dict(play='thud',t=T[9]-.05,dur=.5,level=.7),dict(play='riser',t=E[12]+.35,dur=T[13]-E[12]-.35,level=.16),dict(play='scratch',t=rev-.12,dur=.3,level=.35),dict(play='lounge',t=rev+.2,dur=T[17]-rev-.3,level=.34),dict(play='tick',t=T[15]+.2,dur=.4,level=.25),
 dict(play='disco',t=dn,dur=T[18]-.35-dn,level=.62),dict(play='musicbox',t=T[19],dur=E[19]+.5-T[19],level=.17),dict(play='slosh',t=T[20]-.05,dur=lw+1.1-T[20],level=.4),dict(play='whoosh',t=E[20]+.7,dur=.8,level=.5),dict(play='whoosh',t=lw,dur=.5,level=.4),dict(play='scratch',t=T[18]-.4,dur=.22,level=.3),dict(play='thud',t=lw+1.32,dur=.4,level=.8),dict(play='ding',t=E[21]+.18,dur=.8,level=.5)]
for a,b in((wt(7,'rest'),T[9]-.1),): 
    t=a
    while t<b: snd.append(dict(play='step',t=round(t,3),dur=.15,level=.4)); t+=.449
json.dump(dict(size=[W,H],fps=30,duration=dur,grade=1,voice='vo/all.wav',actors=actors,shots=sorted(S,key=lambda s:s['t']),words=words,sounds=snd,fx=[]),open('scene.json','w'))
print('duration',dur,'shots',len(S)); print(' '.join(f"{s['t']+min(.75,.6*((S[i+1]['t'] if i+1<len(S) else dur)-s['t'])):.2f}" for i,s in enumerate(S)))
