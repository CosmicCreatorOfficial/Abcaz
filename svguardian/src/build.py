import re,shutil,os
vb,d=open('mark_path.txt').read().split('\n',1)
MARK=f'<svg class="mark" viewBox="{vb}" xmlns="http://www.w3.org/2000/svg"><path d="{d.strip()}"/></svg>'
LOCKUP=f'<div class="lockup">{MARK}<div class="wm"><div class="name"><b>SV</b>Guardian</div><div class="sub">&amp; Fintech Solutions</div></div></div>'
QR=open('qr.svg').read()
CONTACT=f'<div class="contact"><div class="qr">{QR}</div><div><div class="phone">732-838-9939</div><div class="email">svguardian007@gmail.com</div><div class="scan">Scan to save our contact</div></div></div>'
os.makedirs('../build',exist_ok=True)
for f in ['flyers.html','tickets.html','card.html','logo.html']:
    s=open(f).read().replace('{{CONTACT}}',CONTACT).replace('{{LOCKUP}}',LOCKUP).replace('{{MARK}}',MARK).replace('{{QR}}',QR)
    open('../build/'+f,'w').write(s)
for f in ['brand.css','founder.jpg']: shutil.copy(f,'../build/'+f)
print('built')
