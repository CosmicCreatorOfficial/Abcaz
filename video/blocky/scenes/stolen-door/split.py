import subprocess,re,json,numpy as np,soundfile as sf
P=dict(judge1=1.0,judge2=1.0,max=1.3,guard=1.5,granny=1.3,builder=1.0,pizza=0.5)
out={}
for n,st in P.items():
    # pitch up a little, keeping formants natural; clean rumble and soften harsh s sounds
    subprocess.run(['ffmpeg','-v','error','-y','-i',f'raw/{n}.mp3','-af',f'rubberband=pitch={2**(st/12):.5f}:formant=preserved:pitchq=quality,highpass=f=85,equalizer=f=3200:t=q:w=1:g=2,deesser=i=0.25','-ac','1','-ar','48000',f'cut/{n}.wav'],check=True)
    a,sr=sf.read(f'cut/{n}.wav'); w=int(sr*.01); e=np.sqrt(np.convolve(a*a,np.ones(w)/w,'same')); on=e>.012
    idx=np.where(on)[0]; runs=[]; s=idx[0];p=s
    for i in idx[1:]:
        if i-p>sr*1.2: runs.append((s,p)); s=i
        p=i
    runs.append((s,p)); out[n]=len(runs)
    for k,(s,p) in enumerate(runs):
        c=a[max(0,s-int(.02*sr)):p+int(.09*sr)].copy(); f=int(.01*sr); c[:f]*=np.linspace(0,1,f); c[-f*4:]*=np.linspace(1,0,f*4)
        sf.write(f'cut/{n}_{k:02d}.wav',c/abs(c).max()*.9,sr)
print(out)
