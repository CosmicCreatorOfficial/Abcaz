#!/usr/bin/env python3
"""Derive the 9:16 (1080x1920) cut from the 16:9 master film.

Same timeline, same render(t), same audio; only layout, camera paths and a few
type sizes change. Every replacement must match exactly once, so if the master
changes shape this fails loudly instead of producing a half-converted page.

  python3 make_vertical.py   ->  freezeline-launch-9x16.html
"""
import re

SRC, DST = 'freezeline-launch.html', 'freezeline-launch-9x16.html'
s = open(SRC, encoding='utf-8').read()

R = [
    # ---- frame ----
    ('launch film (16:9)', 'launch film (9:16)'),
    ('#stage { position: relative; width: 1920px; height: 1080px;', '#stage { position: relative; width: 1080px; height: 1920px;'),
    ('.layer { position: absolute; left: 0; top: 0; width: 1920px; height: 1080px; }',
     '.layer { position: absolute; left: 0; top: 0; width: 1080px; height: 1920px; }'),
    ('#frost { background: url(assets/tex/frost.png) center/cover no-repeat; opacity: 0; }',
     '#frost { background: url(assets/tex/frost.png) center/cover no-repeat; opacity: 0; width: 1920px; height: 1080px; left: -420px; top: 420px; transform: rotate(90deg); }'),
    # ---- S1/S2 ----
    ('#tcard { left: 1040px; top: 300px; width: 720px;', '#tcard { left: 80px; top: 880px; width: 860px;'),
    ('id="k1" style="left:120px;top:286px"', 'id="k1" style="left:80px;top:470px"'),
    ('id="h1a" style="left:120px;top:350px"', 'id="h1a" style="left:80px;top:530px"'),
    ('id="h1b" style="left:120px;top:470px"', 'id="h1b" style="left:80px;top:650px"'),
    ('id="strike" style="left:112px;top:528px;width:760px"', 'id="strike" style="left:72px;top:708px;width:770px"'),
    ('id="h2a" style="left:120px;top:350px"', 'id="h2a" style="left:80px;top:530px"'),
    ('id="h2b" style="left:120px;top:470px"', 'id="h2b" style="left:80px;top:650px"'),
    # Reels/Shorts: frame 1 is the thumbnail and the hook, so no fade from black and the
    # temperature card is already on screen (it still settles with the 1.06 establish push)
    ("const ck = P(t, .6, 1.8, EA);", "const ck = 1;"),
    ("enter($('k1'), t, .4, { d: 1.0, dy: 16, blur: 6, out: 4.6 });", "enter($('k1'), t, -1, { d: 1.0, dy: 16, blur: 6, out: 4.6 });"),
    ("$('stage').style.filter = t < .35 ?", "$('stage').style.filter = t < 0 ?"),
    # ---- S3 stat ----
    ('#statN { left: 0; width: 1920px; top: 250px; text-align: center; font-weight: 800; font-size: 280px;',
     '#statN { left: 0; width: 1080px; top: 560px; text-align: center; font-weight: 800; font-size: 236px;'),
    ('#statT { left: 360px; width: 1200px; top: 590px;', '#statT { left: 90px; width: 900px; top: 850px;'),
    ('#statS { left: 0; width: 1920px; top: 760px;', '#statS { left: 40px; width: 1000px; top: 1110px; line-height: 1.45;'),
    # ---- S4/S5 giant type + mark ----
    ('white-space: nowrap; top: 330px; left: 0; }', 'white-space: nowrap; top: 760px; left: 0; }'),
    ('id="giant2" style="font-size:440px;top:300px"', 'id="giant2" style="font-size:440px;top:720px"'),
    ('#markWrap { left: 810px; top: 210px;', '#markWrap { left: 390px; top: 500px;'),
    ('#wordmark { left: 0; width: 1920px; top: 640px;', '#wordmark { left: 0; width: 1080px; top: 940px;'),
    ('#tagline { left: 0; width: 1920px; top: 800px; text-align: center; font-weight: 480; font-size: 46px;',
     '#tagline { left: 0; width: 1080px; top: 1100px; text-align: center; font-weight: 480; font-size: 40px;'),
    # ---- S6 trip ----
    ('#trip { left: 1060px; top: 250px; width: 720px;', '#trip { left: 80px; top: 820px; width: 860px;'),
    ('id="q1" style="left:120px;top:370px"', 'id="q1" style="left:80px;top:450px"'),
    ('id="q2" style="left:120px;top:490px"', 'id="q2" style="left:80px;top:570px"'),
    ('const sx0 = 1780, sy0 = 1040;', 'const sx0 = 1000, sy0 = 1820;'),
    # ---- plates: centred on the tall frame ----
    ('.plateShade { position: absolute;', '#plate1, #plate2, #plate3 { left: -420px; top: 420px; }\n.plateShade { position: absolute;'),
    # ---- S7/S8 map + verdict ----
    ('#hud { left: 120px; top: 96px;', '#hud { left: 80px; top: 230px;'),
    ('#legend { left: 120px; top: 404px;', '#legend { left: 80px; top: 538px;'),
    ('#scrub { left: 960px; top: 940px;', '#scrub { left: 110px; top: 1360px;'),
    ('#cap { left: 120px; top: 1000px;', '#cap { left: 80px; top: 1470px;'),
    ('#scrimL { background: linear-gradient(90deg, rgba(5,7,10,.92) 0, rgba(5,7,10,.75) 28%, rgba(5,7,10,0) 52%); }',
     '#scrimL { background: linear-gradient(180deg, rgba(5,7,10,.92) 0, rgba(5,7,10,.6) 24%, rgba(5,7,10,0) 36%, rgba(5,7,10,0) 52%, rgba(5,7,10,.8) 64%, rgba(5,7,10,.94) 100%); }'),
    ('id="em1" style="left:120px;top:560px"', 'id="em1" style="left:80px;top:1040px"'),
    ('id="em2" style="left:120px;top:664px"', 'id="em2" style="left:80px;top:1144px"'),
    ('id="em3" style="left:124px;top:792px;', 'id="em3" style="left:84px;top:1266px;'),
    ('id="kw1" style="left:120px;top:250px"', 'id="kw1" style="left:80px;top:250px"'),
    ('id="kw2" style="left:120px;top:370px"', 'id="kw2" style="left:80px;top:370px"'),
    ('#verdict { left: 1040px; top: 190px; width: 760px;', '#verdict { left: 80px; top: 560px; width: 860px;'),
    ('.depchip { left: 120px; width: 600px;', '.depchip { left: 80px; width: 860px;'),
    ('id="dc1" style="top:560px"', 'id="dc1" style="top:1180px"'),
    ('id="dc2" style="top:668px"', 'id="dc2" style="top:1288px"'),
    ('id="dc3" style="top:776px"', 'id="dc3" style="top:1396px"'),
    ('const rx = lerp(62, 36, ek), rz = lerp(-26, -12, ek) + drift * 4, ty = lerp(420, -24, ek) + vk * 30, tz = lerp(-700, -120, ek) - vk * 260, txx = lerp(80, 120, ek) + vk * -420;',
     'const rx = lerp(62, 40, ek), rz = lerp(-30, -14, ek) + drift * 4, ty = lerp(520, -120, ek) + vk * 260, tz = lerp(-700, -150, ek) - vk * 220, txx = lerp(60, 150, ek);'),
    ('const sc = 1 + drift * .08;', 'const sc = 1.32 + drift * .08;'),
    ("enter($('cap'), t, 23.6, { d: .9, dy: 10, blur: 4, out: 35.6 });", "enter($('cap'), t, 23.6, { d: .9, dy: 10, blur: 4, out: 30.0 });"),
    # ---- S9 phone ----
    ('id="ph1" style="left:120px;top:360px"', 'id="ph1" style="left:80px;top:230px"'),
    ('id="ph2" style="left:120px;top:442px"', 'id="ph2" style="left:80px;top:312px"'),
    ('id="ph3" style="left:120px;top:524px"', 'id="ph3" style="left:80px;top:394px"'),
    ('id="ph4" style="left:124px;top:650px;font-size:30px;width:760px;', 'id="ph4" style="left:84px;top:500px;font-size:30px;width:900px;'),
    ('#phoneWrap { left: 1030px; top: 70px;', '#phoneWrap { transform: scale(.92); transform-origin: 50% 0; left: 305px; top: 630px;'),
    # ---- S10 plow ----
    ('#seg { left: 120px; top: 230px;', '#seg { left: 80px; top: 240px;'),
    ('id="br1" style="left:120px;top:390px"', 'id="br1" style="left:80px;top:380px;font-size:80px"'),
    ('id="br2" style="left:120px;top:496px"', 'id="br2" style="left:80px;top:470px;font-size:80px"'),
    ('#treat { left: 1080px; top: 180px; width: 720px;', '#treat { left: 80px; top: 640px; width: 860px;'),
    ('id="scrimL2" style="background:linear-gradient(90deg, rgba(5,7,10,.94) 0, rgba(5,7,10,.7) 34%, rgba(5,7,10,0) 55%)"',
     'id="scrimL2" style="background:linear-gradient(180deg, rgba(5,7,10,.94) 0, rgba(5,7,10,.7) 24%, rgba(5,7,10,0) 40%)"'),
    ('pl.style.transform = `translate3d(${lerp(300, 220, ek)}px,${lerp(260, 60, ek)}px,${lerp(-600, -200, ek)}px) rotateX(${lerp(55, 32, ek)}deg) rotateZ(${lerp(14, 8, ek) + P(t, 42.2, 46, ESIN) * 2}deg)`;',
     'pl.style.transform = `translate3d(0px,${lerp(760, 420, ek)}px,${lerp(-600, -200, ek)}px) rotateX(${lerp(55, 38, ek)}deg) rotateZ(${lerp(14, 6, ek) + P(t, 42.2, 46, ESIN) * 2}deg) scale(1.2)`;'),
    # ---- S11 honest ----
    ('id="tr_a" style="left:120px;top:300px"', 'id="tr_a" style="left:80px;top:600px"'),
    ('id="tr_b" style="left:120px;top:420px"', 'id="tr_b" style="left:80px;top:720px"'),
    ('class="abs h-m nowrap muted" id="tr_c" style="left:120px;top:570px"', 'class="abs h-m muted" id="tr_c" style="left:80px;top:880px;width:900px"'),
    ('id="tr_d" style="left:124px;top:700px;font-size:28px;font-weight:520"', 'id="tr_d" style="left:84px;top:1090px;width:880px;line-height:1.45;font-size:30px;font-weight:520"'),
    ('>A forecast, not a road sensor.</div>', '>A forecast,<br>not a road sensor.</div>'),
    # ---- S12 peak ----
    ('id="pk1" style="left:0;width:1920px;text-align:center;top:190px;font-weight:760;font-size:96px;',
     'id="pk1" style="left:0;width:1080px;text-align:center;top:330px;font-weight:760;font-size:74px;'),
    ('class="abs nowrap" id="pk2" style="left:0;width:1920px;text-align:center;top:330px;font-weight:820;font-size:210px;letter-spacing:-.05em"',
     'class="abs" id="pk2" style="left:0;width:1080px;text-align:center;top:450px;font-weight:820;font-size:196px;line-height:.98;letter-spacing:-.05em"'),
    ('pl.style.transform = `translate3d(${0}px,${lerp(520, 300, ek)}px,${lerp(-400, 0, ek) + push * 220}px) rotateX(${lerp(72, 64, ek)}deg) rotateZ(${lerp(-30, -18, ek)}deg) scale(1.25)`;',
     'pl.style.transform = `translate3d(0px,${lerp(900, 640, ek)}px,${lerp(-400, 0, ek) + push * 220}px) rotateX(${lerp(70, 60, ek)}deg) rotateZ(${lerp(-16, -6, ek)}deg) scale(1.55)`;'),
    # ---- S13 end ----
    ('#tile { left: 850px; top: 220px;', '#tile { left: 430px; top: 560px;'),
    ('#endName { left: 0; width: 1920px; top: 478px;', '#endName { left: 0; width: 1080px; top: 820px;'),
    ('#endTag { left: 0; width: 1920px; top: 624px;', '#endTag { left: 0; width: 1080px; top: 966px;'),
    ('#endUrl { left: 0; width: 1920px; top: 708px;', '#endUrl { left: 0; width: 1080px; top: 1050px;'),
    ('#endFine { left: 0; width: 1920px; top: 962px;', '#endFine { left: 90px; width: 900px; top: 1380px;'),
    # ---- background + sheen + giant type paths ----
    ('translate(${980 + 70 * Math.sin(t * .11)}px,${-380 + 40 * Math.cos(t * .09)}px)', 'translate(${120 + 70 * Math.sin(t * .11)}px,${-240 + 40 * Math.cos(t * .09)}px)'),
    ('translate(${-420 + 60 * Math.cos(t * .1)}px,${420 + 30 * Math.sin(t * .13)}px)', 'translate(${-520 + 60 * Math.cos(t * .1)}px,${1200 + 30 * Math.sin(t * .13)}px)'),
    ('translate(${360 + 40 * Math.sin(t * .2)}px,${520}px)', 'translate(${-60 + 40 * Math.sin(t * .2)}px,${1260}px)'),
    ('sx = lerp(-3000, 1920, k); sy = 640; sa = .9;', 'sx = lerp(-3000, 1080, k); sy = 900; sa = .9;'),
    ('sx = lerp(-2400, 1600, k); sy = 560; sa = 1;', 'sx = lerp(-2400, -300, k); sy = 990; sa = 1;'),
    ('sx = lerp(-3000, 1920, k); sy = 480; sa = 1;', 'sx = lerp(-3000, 1080, k); sy = 620; sa = 1;'),
    ('const x = lerp(140, 1920 - G1W - 60, k);', 'const x = lerp(80, 1080 - G1W - 60, k);'),
    ('const shx = (t > 12.35) ? lerp(-2400, 1600, P(t, 12.35, 13.9, LIN)) + 1500 : -1e4;',
     'const shx = (t > 12.35) ? lerp(-2400, -300, P(t, 12.35, 13.9, LIN)) + 1500 : -1e4;'),
    ('g2.style.transform = `translateX(${lerp(-60, -900, k)}px)`;', 'g2.style.transform = `translateX(${lerp(-40, -1250, k)}px)`;'),
]

for a, b in R:
    n = s.count(a)
    if n != 1:
        raise SystemExit(f'expected exactly one match, found {n}: {a[:90]}')
    s = s.replace(a, b)

# keep "8 AM" together on the narrower cards (two places: verdict and treatment card)
assert s.count('<b>8 AM</b>') == 2
s = s.replace('<b>8 AM</b>', '<b>8&nbsp;AM</b>')

# sanity: nothing should still assume a 1920-wide frame except the plates/frost/sheen
left = [m.start() for m in re.finditer(r'width: ?1920px', s)]
open(DST, 'w', encoding='utf-8').write(s)
print(f'wrote {DST} ({len(R)} replacements; {len(left)} remaining 1920px widths: plates, frost, svg)')
