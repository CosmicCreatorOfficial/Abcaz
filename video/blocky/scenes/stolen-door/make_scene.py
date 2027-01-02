"""Turns vo/timeline.json and sounds.json into scene.json.   python3 make_scene.py 540x960 30 [quality]
Everything is written in film time taken from line, word and sound names; local() turns it into shot time at the end."""
import json, os, sys
os.chdir(os.path.dirname(os.path.abspath(__file__)))
W, H = map(int, (sys.argv[1] if len(sys.argv) > 1 else '540x960').split('x')); FPS = int(sys.argv[2]) if len(sys.argv) > 2 else 30; Q = float(sys.argv[3]) if len(sys.argv) > 3 else .75
T = json.load(open('vo/timeline.json')); S = json.load(open('sounds.json')); L = {l['id']: l for l in T['lines']}
s = lambda i: L[i]['t']
e = lambda i: L[i]['end']
def w(i, x): return next(v['t'] for v in L[i]['words'] if v['word'].lower().startswith(x))
def snd(play, a, b): return [x['t'] for x in S if x['play'] == play and a <= x['t'] < b]   # when sounds hit
def hit(play, near): return min((x['t'] for x in S if x['play'] == play), key=lambda t: abs(t - near))
B = -99  # already so when the shot opens
TIMER = T['timerStart']; KN = s('KNOCK')

# ------------------------------------------------------------ poses
OPEN = -.3
P = {
  'jStand': dict(torso=[2, 0, 0], shoulderL=[-20, 0, 10], elbowL=[-50, 0, 0], shoulderR=[-28, 0, -12], elbowR=[-70, 0, 0], wristR=[10, 0, 0], swing=.2),
  'jLean': dict(torso=[30, 0, 0], neck=[-24, 0, 0], reach={'L': [1.15, 1, 1.35]}, desk=True, shoulderR=[43, -39, -37], elbowR=[-65, 0, 0], wristR=[-39, -17, 0], curlL=1, swing=0),
  'jUp': dict(torso=[2, -10, 0], neck=[-6, 0, 0], reach={'L': [1.15, 1, 1.2]}, desk=True, shoulderR=[-95, 54, -53], elbowR=[-29, 0, 0], wristR=[9, -5, 0], curlL=1, swing=0),
  'jHit': dict(torso=[25, 8, 0], neck=[-20, 0, 0], reach={'L': [1.15, 1, 1.35]}, desk=True, shoulderR=[70, -41, -37], elbowR=[-91, 0, 0], wristR=[-26, -11, 0], curlL=1, swing=0),
  'jPoint': dict(torso=[20, 16, 0], neck=[-14, 0, 0], reach={'L': [1.15, 1, 1.35]}, desk=True, shoulderR=[-51, -38, -5], elbowR=[-62, 0, 0], wristR=[23, 26, 0], curlL=1, swing=0),
  'jPointSide': dict(torso=[14, -14, 0], neck=[-8, 0, 0], reach={'L': [1.15, 1, 1.35]}, desk=True, shoulderR=[-51, -44, -5], elbowR=[-60, 0, 0], wristR=[23, 26, 0], curlL=1, swing=0),
  'jPhone': dict(torso=[22, -14, 0], neck=[-16, 0, 0], shoulderL=[-98, 4, 6], elbowL=[-26, 0, 0], wristL=[0, 0, 0], shoulderR=[43, -39, -37], elbowR=[-65, 0, 0], wristR=[-39, -17, 0], swing=0, osc=[['elbowL', 0, 13, 4.2, 0], ['wristL', 2, 9, 4.2, 1]]),
  'jPhoneLow': dict(torso=[20, 0, 0], neck=[-10, 0, 9], shoulderL=[-58, 0, 14], elbowL=[-44, 0, 0], shoulderR=[43, -39, -37], elbowR=[-65, 0, 0], wristR=[-39, -17, 0], swing=0),
  'jThrowWind': dict(torso=[14, 0, 0], neck=[-10, 0, 0], shoulderL=[-40, 0, 6], shoulderR=[-40, 0, -6], elbowL=[-95, 0, 0], elbowR=[-95, 0, 0], curlL=.6, curlR=.6, swing=0),
  'jThrow': dict(torso=[-10, 0, 0], neck=[-6, 0, 0], shoulderL=[-168, 0, 30], shoulderR=[-168, 0, -30], elbowL=[-14, 0, 0], elbowR=[-14, 0, 0], curlL=OPEN, curlR=OPEN, swing=0),
  'jOver': dict(torso=[34, 0, 0], neck=[-12, 0, 0], reach={'L': [1.3, 1, 1.5]}, desk=True, shoulderR=[43, -39, -37], elbowR=[-65, 0, 0], wristR=[-39, -17, 0], swing=0),
  'jSquint': dict(torso=[32, 0, 0], neck=[-16, 0, 12], reach={'L': [1.3, 1, 1.5]}, desk=True, shoulderR=[43, -39, -37], elbowR=[-65, 0, 0], wristR=[-39, -17, 0], swing=0),
  'jHug': dict(torso=[8, 0, 0], neck=[4, 0, 0], reach={'L': [-.18, 1.35, 1.05], 'R': [.05, .8, 1.15]}, poleL=[1, -.7, .1], poleR=[-1, -.7, .1], curlL=.8, curlR=.9, wristR=[0, 0, 0], swing=0),
  'jTap': dict(torso=[9, 4, 0], neck=[-6, 0, 0], reach={'L': [-.1, 1.3, 1.05]}, poleL=[1, -.7, .1], shoulderR=[34, -24, -21], elbowR=[-80, 0, 0], wristR=[-4, 2, 0], curlL=.8, swing=0),
  'jTapUp': dict(torso=[8, 0, 0], neck=[-4, 0, 0], reach={'L': [-.1, 1.3, 1.05]}, poleL=[1, -.7, .1], shoulderR=[22, -24, -21], elbowR=[-98, 0, 0], wristR=[-24, 2, 0], curlL=.8, swing=0),
  'vault': dict(torso=[14, 0, 0], neck=[-20, 0, 0], shoulderL=[-130, 0, 46], shoulderR=[-130, 0, -46], elbowL=[-20, 0, 0], elbowR=[-20, 0, 0], curlL=OPEN, hipL=[-96, 0, 24], hipR=[-60, 0, -22], kneeL=[60, 0, 0], kneeR=[86, 0, 0], swing=0),
  'squash': dict(torso=[30, 0, 0], neck=[-26, 0, 0], shoulderL=[-20, 0, 56], shoulderR=[-20, 0, -56], elbowL=[-30, 0, 0], elbowR=[-30, 0, 0], hipL=[-62, 0, 14], hipR=[-62, 0, -14], kneeL=[96, 0, 0], kneeR=[96, 0, 0], ankleL=[-34, 0, 0], ankleR=[-34, 0, 0], swing=0),
  # Max
  'mFlinch': dict(torso=[-14, 0, 0], neck=[6, 0, 0], reach={'L': [1.1, 1.9, 1.0], 'R': [-1.1, 1.9, 1.0]}, poleL=[1, -.6, 0], poleR=[-1, -.6, 0], curlL=OPEN, curlR=OPEN, swing=0, set=dict(speed=1.7, bounce=.45)),
  'mPatUp': dict(torso=[10, -6, 0], neck=[-6, 0, -5], reach={'R': [-.55, 1.9, 1.3], 'L': [.95, 1, 1.5]}, desk=False, curlL=0, curlR=OPEN, swing=0),
  'mPat': dict(torso=[17, -6, 0], neck=[-12, 0, -5], reach={'R': [-.5, 1, 1.55], 'L': [.95, 1, 1.45]}, desk=True, curlL=0, curlR=0, swing=0),
  'mPat2Up': dict(torso=[12, 0, 0], neck=[-6, 0, 5], reach={'R': [-1.25, 1.85, 1.3], 'L': [.95, 1.15, 1.45]}, curlL=0, curlR=OPEN, swing=0),
  'mKnob': dict(torso=[17, 6, 0], neck=[-12, 0, 0], reach={'L': [.95, 1, 1.4]}, desk=True, shoulderR=[-57, -36, -25], elbowR=[-77, 0, 0], wristR=[-46, 20, 0], curlL=0, curlR=.5, swing=0),
  'mElbow': dict(torso=[20, 10, 15], neck=[-14, 0, -15], reach={'R': [-.95, 2.15, 1.35], 'L': [1.15, 1.0, 1.2]}, poleR=[-1, -1.2, .5], curlL=0, curlR=.6, swing=0),
  'mPointUp': dict(torso=[6, 24, 0], neck=[-6, 0, 0], shoulderR=[-98, -34, 0], elbowR=[-2, 0, 0], wristR=[0, 75, 0], curlR=1, indexR=1, curlL=1, shoulderL=[26, 0, 20], elbowL=[-64, 0, 0], hipL=[-10, 0, 7], hipR=[10, 0, -7], swing=0),
  'mSink': dict(torso=[26, 0, 0], neck=[-22, 0, 0], reach={'L': [.7, 1.75, 1.15], 'R': [-.7, 1.75, 1.15]}, curlL=.3, curlR=.3, hipL=[-80, 0, 10], hipR=[-80, 0, -10], kneeL=[120, 0, 0], kneeR=[120, 0, 0], ankleL=[-40, 0, 0], ankleR=[-40, 0, 0], swing=0),
  'mCarried': dict(torso=[-8, 0, 0], neck=[0, 0, 0], shoulderL=[-70, 0, 78], shoulderR=[-112, -14, -4], elbowL=[-24, 0, 0], elbowR=[-20, 0, 0], curlL=OPEN, curlR=OPEN, hipL=[84, 0, 10], hipR=[74, 0, -10], kneeL=[36, 0, 0], kneeR=[30, 0, 0], swing=0, calm=0, look=0,
        osc=[['shoulderL', 0, 42, 3.4, 0], ['shoulderR', 0, 34, 3.4, 3.14], ['elbowL', 0, 24, 3.4, 1], ['elbowR', 0, 24, 3.4, 4], ['kneeL', 0, 30, 2.9, 0], ['kneeR', 0, 30, 2.9, 3.1], ['neck', 2, 10, 3.1, 0]]),
  'mSpread': dict(torso=[32, 0, 0], neck=[-28, 0, 0], reach={'L': [1.75, 1, 1.15], 'R': [-1.75, 1, 1.15]}, desk=True, curlL=-.2, curlR=-.2, hipL=[-10, 0, 8], hipR=[-10, 0, -8], swing=0),
  'mHide': dict(torso=[24, 0, 0], neck=[-20, 0, 0], reach={'L': [1.1, 1, 1.4], 'R': [-.9, 1, 1.5]}, desk=True, curlL=0, curlR=0, hipL=[-8, 0, 6], hipR=[-8, 0, -6], swing=0),
  'mOnKnob': dict(torso=[19, 6, 0], neck=[-15, 0, 9], reach={'L': [.9, 1.06, 1.4]}, shoulderR=[-62, -7, -15], elbowR=[-87, 0, 0], wristR=[-62, -10, 0], curlL=0, curlR=.3, swing=0),
  'mLeap': dict(turn=[70, 0, 0], neck=[-64, 0, 0], shoulderL=[-172, 0, 34], shoulderR=[-172, 0, -34], elbowL=[-8, 0, 0], elbowR=[-8, 0, 0], curlL=OPEN, curlR=OPEN, hipL=[-14, 0, 20], hipR=[16, 0, -20], kneeL=[30, 0, 0], kneeR=[10, 0, 0], calm=0, swing=0),
  'mFlop': dict(turn=[88, 0, 0], neck=[-70, 0, 0], shoulderL=[-96, 0, 84], shoulderR=[-96, 0, -84], elbowL=[-10, 0, 0], elbowR=[-10, 0, 0], curlL=0, curlR=0, hipL=[2, 0, 44], hipR=[2, 0, -44], kneeL=[4, 0, 0], kneeR=[4, 0, 0], swing=0, calm=.3, look=.2),
  'mThumb': dict(torso=[-4, 0, 0], reach={'R': [-.6, 1.2, 1.5]}, curlR=1, swing=0),
  # Guard
  'gHands': dict(torso=[-8, 0, 0], neck=[4, 0, 0], reach={'L': [1.55, 2.5, .7], 'R': [-1.55, 2.5, .7]}, poleL=[1, -.5, 0], poleR=[-1, -.5, 0], curlL=OPEN, curlR=OPEN, swing=0, osc=[['wristL', 2, 10, 3.3, 0], ['wristR', 2, 10, 3.5, 1]]),
  'gPlank': dict(torso=[0, 0, 0], neck=[6, 0, 0], shoulderL=[0, 0, 3], shoulderR=[0, 0, -3], elbowL=[0, 0, 0], elbowR=[0, 0, 0], swing=0, calm=.2),
  'gProud': dict(torso=[-6, 0, 0], neck=[2, 0, 0], shoulderL=[4, 0, 12], shoulderR=[4, 0, -12], elbowL=[-20, 0, 0], elbowR=[-20, 0, 0], swing=0),
  'gCarry': dict(torso=[4, 0, 0], neck=[0, -14, 0], reach={'R': [-.62, 2.0, .62]}, poleR=[-1, -.5, .3], curlR=.7, swing=.5),
  'gWall': dict(torso=[6, 0, 0], neck=[0, -80, 0], shoulderL=[-14, 0, 40], elbowL=[-20, 0, 0], reach={'R': [-1.3, 2.75, 1.0]}, poleR=[-1, -.5, 0], curlR=-.1, curlL=-.2, swing=0, look=0),
  'gPatA': dict(torso=[6, 0, 0], neck=[0, -80, 0], shoulderL=[-14, 0, 40], elbowL=[-20, 0, 0], reach={'R': [-1.75, 2.35, .35]}, poleR=[-1, -.5, 0], curlR=-.1, curlL=-.2, swing=0, look=0),
  'gUpPoint': dict(torso=[-4, 0, 0], neck=[-10, 0, 0], shoulderR=[-172, 0, -6], elbowR=[-4, 0, 0], curlR=1, indexR=1, shoulderL=[2, 0, 10], elbowL=[-14, 0, 0], swing=0),
  'gGrab': dict(torso=[10, 0, 0], neck=[-6, 0, 0], reach={'L': [.62, 1.75, 1.7], 'R': [-.62, 1.75, 1.7]}, poleL=[1, -.6, 0], poleR=[-1, -.6, 0], curlL=1, curlR=1, swing=0),
  # Granny
  'nWave': dict(torso=[-3, 0, 6], neck=[0, 0, 8], reach={'R': [-1.35, 2.7, .5]}, poleR=[-1, -.5, 0], curlR=OPEN, shoulderL=[-20, 0, 8], elbowL=[-70, 0, 0], swing=0, osc=[['wristR', 2, 26, 3, 0], ['elbowR', 2, 10, 3, 1]]),
  'nSweet': dict(torso=[4, 0, 0], neck=[0, 0, 7], reach={'L': [.18, .75, 1.0], 'R': [-.18, .62, 1.02]}, poleL=[1, -.5, 0], poleR=[-1, -.5, 0], curlL=.4, curlR=.4, swing=0),
  'nDig': dict(torso=[30, 0, 0], neck=[-16, 0, 0], shoulderL=[-50, 0, 4], shoulderR=[-50, 0, -4], elbowL=[-6, 0, 0], elbowR=[-6, 0, 0], curlL=1, curlR=1, swing=0),
  'nLift': dict(torso=[-3, 0, 0], neck=[2, 0, 0], shoulderL=[-168, 0, 8], shoulderR=[-168, 0, -8], elbowL=[0, 0, 0], elbowR=[0, 0, 0], curlL=1, curlR=1, swing=0, osc=[['torso', 2, 5, 1.1, 0], ['hips', 0, 0, 1, 0]]),
  'nFrame': dict(torso=[2, 0, 0], neck=[0, 0, 5], reach={'L': [1.5, 1.0, 1.15], 'R': [-1.5, 1.0, 1.15]}, poleL=[1, -.5, 0], poleR=[-1, -.5, 0], curlL=.8, curlR=.8, swing=0),
  'nSash': dict(torso=[0, 0, 0], neck=[0, 0, 7], reach={'L': [1.5, 1.0, 1.15], 'R': [-1.1, 2.9, 1.15]}, poleL=[1, -.5, 0], poleR=[-1, -.5, 0], curlL=.8, curlR=.5, swing=0),
  'nHamUp': dict(torso=[-4, -12, 0], neck=[-8, 0, 0], shoulderR=[-160, 0, -16], elbowR=[-66, 0, 0], wristR=[-20, 0, 0], reach={'L': [.9, 2.3, 1.1]}, curlL=0, swing=0),
  'nHam': dict(torso=[8, 8, 0], neck=[-16, 0, 0], shoulderR=[-112, 0, -4], elbowR=[-14, 0, 0], wristR=[52, 0, 0], reach={'L': [.9, 2.3, 1.1]}, curlL=0, swing=0),
  'nAdmire': dict(torso=[-5, 0, 4], neck=[-6, 0, 10], reach={'L': [1.0, .2, .42], 'R': [-1.0, .2, .42]}, poleL=[1, 0, -.5], poleR=[-1, 0, -.5], curlL=.5, curlR=.5, swing=0),
  # Builder
  'bSpread': dict(torso=[-6, 0, 0], neck=[-4, 0, 0], shoulderL=[-30, 0, 80], shoulderR=[-46, 0, -84], elbowL=[-8, 0, 0], elbowR=[-8, 0, 0], curlL=OPEN, swing=0, set=dict(speed=1.3, bounce=.5)),
  'bDrop': dict(torso=[10, 0, 0], neck=[16, 0, 0], shoulderL=[4, 0, 3], shoulderR=[4, 0, -3], elbowL=[-4, 0, 0], elbowR=[-4, 0, 0], curlL=.1, swing=0, set=dict(speed=.8, bounce=.5)),
  'bProud': dict(torso=[-8, 0, 0], neck=[-4, 0, 0], reach={'L': [1.0, .2, .42], 'R': [-1.0, .2, .42]}, poleL=[1, 0, -.5], poleR=[-1, 0, -.5], curlL=.5, wristR=[0, 0, 0], swing=0),
  'bTrowelUp': dict(torso=[-4, 0, 0], neck=[-4, 0, 0], shoulderR=[-166, 0, -14], elbowR=[-16, 0, 0], wristR=[-62, 0, 0], shoulderL=[2, 0, 9], elbowL=[-14, 0, 0], swing=0, set=dict(speed=1.5, bounce=.5)),
  'bThumb': dict(torso=[4, 0, 14], neck=[0, 0, 4], reach={'L': [.75, 1.75, 1.55]}, poleL=[1, -.8, 0], curlL=1, shoulderR=[4, 0, -10], elbowR=[-24, 0, 0], swing=0),
  'bBrick': dict(torso=[22, 0, 0], neck=[6, 0, 0], shoulderL=[-58, 0, 6], elbowL=[-20, 0, 0], shoulderR=[-30, 0, -10], elbowR=[-60, 0, 0], curlL=.5, swing=0),
  'bPush': dict(torso=[6, -24, 0], neck=[0, 20, 0], reach={'L': [1.9, 1.15, .35]}, poleL=[.4, -1, -.4], curlL=-.2, shoulderR=[0, 0, -14], elbowR=[-70, 0, 0], swing=0),
  # anybody
  'flinch': dict(torso=[-15, 0, 0], neck=[10, 0, 0], shoulderL=[-34, 0, 30], shoulderR=[-34, 0, -30], elbowL=[-92, 0, 0], elbowR=[-92, 0, 0], curlL=OPEN, swing=0, set=dict(speed=2, bounce=.5)),
  'sticker': dict(torso=[0, 0, 0], neck=[0, 0, 8], shoulderL=[-8, 0, 118], shoulderR=[-8, 0, -118], elbowL=[-34, 0, 0], elbowR=[-34, 0, 0], curlL=OPEN, curlR=OPEN, hipL=[0, 0, 28], hipR=[0, 0, -28], ankleL=[30, 0, 0], ankleR=[30, 0, 0], swing=0, calm=0, look=0),
  'jSticker': dict(torso=[0, 0, 0], neck=[0, 0, -8], shoulderL=[-4, 0, 70], shoulderR=[-4, 0, -158], elbowL=[-14, 0, 0], elbowR=[-10, 0, 0], curlL=OPEN, curlR=OPEN, hipL=[0, 0, 9], hipR=[0, 0, -9], ankleL=[30, 0, 0], ankleR=[30, 0, 0], swing=0, calm=0, look=0),
  'jAsk': dict(torso=[12, 0, 0], neck=[-8, 0, 0], reach={'L': [1.75, 1.0, .9], 'R': [-1.75, 1.0, .9]}, poleL=[.1, -1, -.5], poleR=[-.1, -1, -.5], wristL=[0, -60, 20], wristR=[0, 60, -20], curlL=OPEN, curlR=OPEN, swing=0),
  'limp': dict(torso=[0, 0, 0], neck=[4, 0, 14], shoulderL=[-4, 0, 42], shoulderR=[-4, 0, -42], elbowL=[-12, 0, 0], elbowR=[-12, 0, 0], curlL=0, curlR=0, hipL=[-8, 0, 14], hipR=[-8, 0, -14], kneeL=[10, 0, 0], kneeR=[10, 0, 0], swing=0, calm=0, look=0),
  'shoveIn': dict(torso=[8, 20, 0], shoulderR=[-94, -14, 0], elbowR=[-3, 0, 0], curlR=1, indexR=1, shoulderL=[20, 0, 14], elbowL=[-50, 0, 0], swing=0, set=dict(speed=1.7, bounce=.5)),
  'jFile': dict(torso=[8, 10, 0], neck=[-4, 0, 0], shoulderR=[-96, 0, -14], elbowR=[-36, 0, 0], shoulderL=[-10, 0, 22], elbowL=[-46, 0, 0], curlL=.6, swing=0, osc=[['elbowR', 0, 16, 3.6, 0], ['wristR', 2, 14, 3.6, 1]]),
  'jShow': dict(torso=[-4, 0, 0], neck=[4, 0, 0], reach={'R': [-1.75, 1.5, 1.0]}, poleR=[-.6, -1, 0], shoulderL=[-20, 0, 18], elbowL=[-60, 0, 0], curlL=OPEN, swing=0),
  'jShowIn': dict(torso=[8, 0, 0], neck=[16, 0, 0], reach={'R': [-.25, 1.1, 1.4], 'L': [.7, 1.1, 1.35]}, poleL=[1, -.7, 0], poleR=[-1, -.7, 0], curlL=.2, swing=0),
  'jSit': dict(torso=[10, 0, 0], neck=[6, 0, 0], hipL=[-148, 0, 7], hipR=[-148, 0, -7], kneeL=[126, 0, 0], kneeR=[126, 0, 0], ankleL=[20, 0, 0], ankleR=[20, 0, 0], reach={'L': [.3, .8, 1.5], 'R': [-.3, .62, 1.55]}, poleL=[1, -.2, .2], poleR=[-1, -.2, .2], curlL=.5, curlR=.5, swing=0),
  'jSlide': dict(torso=[-4, 0, 0], neck=[-12, 0, 0], shoulderL=[-10, 0, 30], shoulderR=[-10, 0, -30], elbowL=[-20, 0, 0], elbowR=[-20, 0, 0], curlL=OPEN, curlR=OPEN, hipL=[-20, 0, 6], hipR=[-20, 0, -6], kneeL=[30, 0, 0], kneeR=[30, 0, 0], swing=0),
  'jJoy': dict(torso=[-6, 0, 0], neck=[-8, 0, 0], shoulderL=[-158, 0, 26], shoulderR=[-166, 0, -26], elbowL=[-20, 0, 0], elbowR=[-26, 0, 0], curlR=1, swing=0, set=dict(speed=1.5, bounce=.5)),
  'jLook': dict(torso=[14, 0, 0], neck=[16, 0, 0], reach={'L': [.1, 1.55, 1.35], 'R': [-.5, .9, 1.2]}, poleL=[1, -.7, .1], poleR=[-1, -.7, .1], curlR=.3, swing=0),
  'jShaken': dict(torso=[-10, 0, 0], neck=[-14, 0, 0], shoulderL=[-26, 0, 40], shoulderR=[-26, 0, -40], elbowL=[-46, 0, 0], elbowR=[-46, 0, 0], curlL=OPEN, curlR=OPEN, swing=0),
  'jShaken2': dict(torso=[12, 0, 0], neck=[20, 0, 0], shoulderL=[-44, 0, 20], shoulderR=[-44, 0, -20], elbowL=[-20, 0, 0], elbowR=[-20, 0, 0], curlL=OPEN, curlR=OPEN, swing=0),
}
P['nLift']['osc'] = [['torso', 2, 5, 1.1, 0], ['neck', 2, 5, 1.1, 2]]

P['bFlinch'] = {**P['flinch'], 'shoulderR': [14, 0, -34], 'elbowR': [-24, 0, 0], 'wristR': [20, 0, 0]}

# ------------------------------------------------------------ small helpers
def swing(t, up='jUp', down='jHit', back=None, wind=.36):   # gavel lands at t
    k = [[t - wind, up, dict(speed=1.5, bounce=.15)], [t - .105, down, dict(speed=3, bounce=.25)]]
    return k + ([[t + .22, back, dict(speed=.9)]] if back else [])
def wighop(t, h=.22, d=.26, turn=0): return dict(hop=[[t, h, d]], keys=[[B, {}], [t, dict(rot=[-6, turn, 0]), dict(speed=2.2)], [t + d, {}, dict(speed=2.4, bounce=.6)]])
def cam(at, look, fov=42, hand=.25, **k): return dict(at=at, look=look, fov=fov, hand=hand, **k)
shots = []
def shot(t, cam, cast, **k):
    if list(cast) == ['judge'] and cast['judge'].get('at') == BENCH:   # judge shots: stand back from the bench, and a little higher in the frame for the timer
        for q in [cam] + [x[1] for x in cam.get('keys', [])]:
            if 'at' in q: q['at'] = [q['at'][0], q['at'][1] + .1, q['at'][2] + 2.5]
            if 'look' in q: q['look'] = [q['look'][0], q['look'][1] + .15, q['look'][2]]
    shots.append(dict(t=t, set='courtroom', cam=cam, cast=cast, **k))
def who(at, turn=0, keys='stand', face='flat', look=None, **k):
    return dict(at=at, turn=turn, keys=[[B, keys]] if isinstance(keys, str) else keys, face=face, **({'lookAt': look} if look is not None else {}), **k)
BENCH = [0, 2.6, -10.5]
def judge(keys='jLean', face='angry', look='cam', **k): k.setdefault('hold', {'R': 'gavel'}); k.setdefault('desk', 6.4); return who(BENCH, 0, keys, face, look, **k)
def mx(keys='stand', face='happy', look='cam', at=(0, 0, 6.6), turn=180, **k): return who(list(at), turn, keys, face, look, desk=2.35, **k)
TROWEL = {'R': 'trowel'}
FULL = ['_bricksFull', '_brickLoose']

# ------------------------------------------------------------ the film
bang = hit('gavel', w('accuse', 'door') + .28)
cut1 = s('never') - .1; FURY = dict(open=.95, tilt=-1, brow=-.5, smile=-.5, mouth=1.4, wide=1.5, teeth=.75, low=.1, hold=1.3); SHOUT = dict(open=1.05, tilt=-.7, brow=-.1, smile=-.3, mouth=1, wide=1.35, teeth=.7, hold=.8)
shot(0, cam([.25, 6.9, -4.7], [.05, 8.35, -9.4], 52, .3, keys=[[B, {}], [s('accuse'), dict(at=[.1, 7.2, -5.5]), dict(over=1.5)], [w('accuse', 'door') - .1, dict(at=[.05, 7.5, -6.0]), dict(speed=1.6)]], shakeHit=[[bang, 1.1]]),
  dict(judge=judge([[B, 'jLean'], *swing(bang)], faces=[[w('accuse', 'door') - .08, FURY]], blinks=[.9], parts=dict(wig=dict(hop=[[bang + .02, .24, .2]], keys=[[B, {}], [bang + .01, dict(rot=[-5, 0, 5]), dict(speed=2.6)], [bang + .19, {}, dict(speed=2.6, bounce=.5)]])))))

slam = hit('thud', s('never') + .1)
shot(cut1, cam([.75, 5.2, -2.6], [.62, 3.95, 7], 42, keys=[[B, {}], [s('never') + .2, dict(at=[.7, 5.0, -1.7]), dict(over=1.3)]]),
  dict(max=mx([[B, 'handsUp'], [slam - .1, 'slamHit', dict(speed=2.6, bounce=.4)], [w('never', 'never') - .08, 'mHide', dict(speed=1.2)], [w('never', 'never') + .12, 'slamHit', dict(speed=2.4)]], 'angry', faces=[[w('never', 'door') - .03, SHOUT]]),
       builder=who([4.55, 0, 12.0], -18, [[B, 'bBrick'], [w('never', 'never'), 'bDrop', dict(speed=1.4)], [w('never', 'never') + .5, 'bBrick', dict(speed=.8)]], 'happy', [3.2, 1.6, 14], hold=TROWEL)),
  show=['_bricks2'], parts=dict(knob=dict(rattle=[[cut1 - .05, 22, .5, 'y', 13], [cut1 - .05, 7, .5, 'z', 17]]), pencils=dict(hop=[[slam, .22, .2]], rattle=[[slam, 7, .35]])),
  props=[dict(prop='brick', at=[3.3, 3.4, 14.2], keys=[[B, {}], [w('never', 'never') - .1, dict(pos=[0, -1.55, 0]), dict(over=.3, ease='in')]], hop=[[w('never', 'never') + .2, .1, .12]])])

pops = snd('pop', s('four'), e('four') + .2)[:4]; ROW = ['max', 'guard', 'granny', 'builder']
shot(s('four') - .02, cam([.9, 7.4, -4.4], [-.2, 8.2, -9.6], 44), dict(judge=judge([[B, 'jLean'], [s('four') - .06, 'jPoint', dict(speed=1.7, bounce=.4)]], 'angry')))
a, b = pops[0], pops[3]
def row(**k): return dict(
  max=mx([[B, 'slamHit'], [pops[0], 'mFlinch'], [pops[0] + .5, 'stand']], 'shock', 'judge' if False else [0, 9, -10]),
  guard=who([-4.6, 0, 5.4], 180, [[B, 'gProud'], [pops[1], 'flinch']], 'bored', [0, 9, -10], faces=[[pops[1], 'shock']]),
  granny=who([-8.4, 0, 5.2], 180, [[B, 'nSweet'], [pops[2], 'flinch']], 'happy', [0, 9, -10], y=1.5, faces=[[pops[2], 'shock']]),
  builder=who([-11.7, 0, 5.2], 180, [[B, 'stand'], [pops[3], 'bFlinch']], 'happy', [0, 9, -10], hold=TROWEL, faces=[[pops[3], 'shock']]), **k)
shot(a - .09, cam([1.1, 5.1, -2.6], [0, 3.9, 6], 42, .1, keys=[[B, {}], [a + .06, dict(at=[-3.4, 5.2, -3.2], look=[-4.7, 4.7, 5.4]), dict(speed=2.4)], [pops[1] + .08, dict(at=[-7.2, 5.1, -3.0], look=[-8.4, 4.1, 5.2]), dict(speed=2.4)], [pops[2] + .07, dict(at=[-9.7, 5.5, -3.0], look=[-11.4, 5.0, 5.2]), dict(speed=2.4)]]),
  row(), show=['_bricks2'], **{'in': dict(type='whip', dir='left', dur=.3)})

phone = {'L': 'phone', 'R': 'gavel'}
shot(s('hurry') - .06, cam([-.35, 7.0, -4.3], [.1, 8.2, -9.6], 45, keys=[[B, {}], [s('hurry'), dict(at=[-.1, 7.2, -4.9]), dict(over=1.9)]], punch=[[w('hurry', 'fifty'), .16]]),
  dict(judge=judge([[B, 'jLean'], [s('hurry') - .05, 'jPhone', dict(speed=1.4)]], 'angry', hold=phone, faces=[[w('hurry', 'my'), 'panic'], [w('hurry', 'fifty'), 'angry']], parts=dict(wig=dict(rattle=[[w('hurry', 'fifty'), 5, .6, 'z', 7]])))))
shot(s('nice') - .17, cam([.5, 7.7, -4.6], [.15, 8.35, -9.6], 41, keys=[[B, {}], [s('nice') - .1, dict(at=[.4, 7.8, -5.1]), dict(over=.9)]]),
  dict(judge=judge([[B, 'jPhone'], [s('nice') - .2, 'jPhoneLow', dict(speed=.9)]], 'angry', [[B, 'cam'], [s('nice') - .16, [.9, 2.4, 3]]], hold=phone, faces=[[s('nice') - .05, 'flat'], [w('nice', 'desk') - .05, 'happy']], blinks=[s('nice') - .06])))

p1, p2 = hit('thud', s('made') + .55), hit('rattle', s('made') + .75)
shot(s('made') - .1, cam([-.5, 5.0, -1.9], [.3, 3.95, 6.3], 40, keys=[[B, {}], [s('made'), dict(at=[.0, 4.8, -.9], look=[.35, 3.85, 6.2]), dict(over=1.3)]]),
  dict(max=mx([[B, 'armsCrossed'], [p1 - .34, 'mPatUp', dict(speed=1.5)], [p1 - .09, 'mPat', dict(speed=3)], [p1 + .03, 'mPat2Up', dict(speed=2.6)], [p2 - .09, 'mKnob', dict(speed=3)], [p2 + .17, 'mElbow', dict(speed=1.3, bounce=.4)]], 'glee',
       [[B, 'cam'], [p2 + .01, [1.35, 2.6, 5.2]], [p2 + .26, 'cam']], faces=[[p2, 'shock'], [p2 + .22, 'happy'], [p2 + .5, dict(smile=1, open=1, mouth=0, wide=1.35, tilt=.3)]]),
       builder=who([4.5, 0, 12.2], -18, 'bBrick', 'happy', [3.2, 3, 14], hold=TROWEL)),
  show=['_bricks5'], parts=dict(knob=dict(rattle=[[p2, 14, .3, 'y', 15]]), pencils=dict(hop=[[p1, .08, .14], [p2, .08, .14]])))

st = snd('step', s('asleep') - .05, e('asleep')); stop = st[2]
shot(s('asleep') - .06, cam([.1, 5.7, -6.3], [0, 5.15, -.5], 55, .2, keys=[[B, {}], [stop + .02, dict(at=[.1, 5.75, -6.9]), dict(speed=2.2, bounce=.5)], [stop + .4, dict(at=[.05, 5.7, -6.3]), dict(over=1)]], shakeHit=[[st[0], .25], [st[1], .35], [stop, .8]]),
  dict(guard=dict(path=[[s('asleep') - .25, [-5.2, 0, .6], 130], [stop, [0, 0, -.5], 180]], keys=[[B, 'gProud'], [stop - .12, 'gHands', dict(speed=1.7, bounce=.5)], [w('asleep', 'asleep') - .05, 'gHands']], lookAt='cam', face='shock', faces=[[w('asleep', 'i') - .05, 'worry']]),
       max=mx([[B, 'mElbow'], [stop - .1, 'mFlinch'], [stop + .5, 'stand']], 'shock', 'guard', at=(1.9, 0, 6.6), faces=[[stop + .3, 'suspicious']])), show=['_bricks5'])

fly = hit('whoosh', s('youre') + .1)
shot(s('youre') - .05, cam([-.3, 7.3, -3.6], [0, 8.9, -10], 48, keys=[[B, {}], [s('youre'), dict(at=[-.1, 7.3, -4.2]), dict(over=1.2)]], punch=[[w('youre', 'guard') - .04, .2]]),
  dict(judge=judge([[B, 'jThrowWind'], [fly - .05, 'jThrow', dict(speed=2.2, bounce=.3)], [w('youre', "you're"), 'jLean', dict(speed=1.3)], [w('youre', 'guard') - .1, 'jPointBare', dict(speed=2, bounce=.4)]], 'shock', hold={}, faces=[[w('youre', "you're"), 'angry'], [w('youre', 'guard') - .05, FURY]], parts=dict(wig=wighop(fly + .05, .3, .22)))),
  props=[dict(prop='papers', at=[0, 8.3, -8.9], turn=[0, 0, 0], throw=dict(t=fly + .02), keys=[[B, dict(pos=[0, -.9, .1])], [fly - .04, {}, dict(speed=2.6)]])])
P['jPointBare'] = dict(torso=[22, 18, 0], neck=[-14, 0, 0], reach={'L': [1.15, 1, 1.35]}, desk=True, shoulderR=[-92, -14, 0], elbowR=[-4, 0, 0], curlR=1, indexR=1, curlL=1, swing=0)

sn, fl, th = hit('snore', e('standing')), hit('fall', e('standing') + .2), hit('thud', e('standing') + .62)
shot(s('standing') - .06, cam([.7, 5.9, -7.0], [.15, 4.6, -.6], 50, .2, keys=[[B, {}], [s('standing'), dict(at=[.5, 5.9, -6.9]), dict(over=1.2)], [fl + .1, dict(look=[.3, 3.9, -.6]), dict(over=.45)]], shakeHit=[[th, 1.5]]),
  dict(guard=who([0, 0, -.8], 180, [[B, 'gProud'], [w('standing', 'standing') - .1, 'gPlank', dict(speed=1.2)]], 'flat', 'cam', faces=[[s('standing') + .05, 'smug'], [e('standing') - .12, 'sleep']],
         parts=dict(root=dict(keys=[[B, {}], [sn - .02, dict(rot=[-5, 0, 0]), dict(over=.3)], [fl - .03, dict(rot=[88, 0, 0]), dict(over=th - fl + .03, ease='in')]], hop=[[th, .16, .14]]))),
       max=mx([[B, 'armsCrossed'], [fl + .1, 'mFlinch'], [th + .12, 'leanIn']], 'suspicious', [[B, 'guard'], [fl + .15, [0, .5, -3]]], at=(1.7, 0, 6.6), faces=[[fl, 'shock']]),
       builder=who([-3.4, 0, 7.6], 160, [[B, 'stand'], [th, 'flinch'], [th + .3, 'leanIn']], 'happy', [[B, 'guard'], [fl + .15, [0, .5, -3]]], hold=TROWEL, faces=[[fl, 'shock']])), show=['_bricks5'], parts=dict(pencils=dict(hop=[[th, .35, .25]], rattle=[[th, 8, .4]])))

bang = hit('gavel', s('wow') + 1.2)
shot(s('wow') - .05, cam([.9, 4.3, -3.4], [.1, 7.9, -9.3], 50, keys=[[B, {}], [s('wow'), dict(at=[.6, 4.9, -4.1]), dict(over=1.1)]], shakeHit=[[bang, .7]]),
  dict(judge=judge([[B, 'jLean'], [s('wow') - .1, 'jOver', dict(speed=.9)], *swing(bang)], 'shock', [[B, [0, .5, -4]], [w('wow', 'innocent') - .1, 'cam']], faces=[[w('wow', 'okay') - .05, dict(open=.95, brow=.5, smile=-.5, uneven=.6)], [w('wow', 'innocent') - .05, 'happy']], parts=dict(wig=wighop(bang, .3, .2)))))

swingT = hit('whoosh', s('granny')); up = hit('pop', e('granny') + .05)
shot(s('granny') - .03, cam([1.3, 7.1, -3.9], [-.1, 8.3, -9.6], 46), dict(judge=judge([[B, 'jHit'], [s('granny') - .1, 'jPointSide', dict(speed=1.8, bounce=.4)]], 'shout', [[B, [-8, 3, 5]]])))
shot(w('granny', 'where') - .03, cam([-7.3, 4.4, -2.2], [-8.3, 4.2, 5.2], 40, .2, keys=[[B, {}], [w('granny', 'where') + .1, dict(at=[-7.6, 4.4, -1.2]), dict(over=1)]]),
  dict(granny=who([-8.4, 0, 6.55], 180, [[B, 'nSweet'], [up - .2, 'nDig', dict(speed=2)], [up - .02, 'nWave', dict(speed=1.7, bounce=.5)]], 'happy', 'cam', hands=1, faces=[[up + .02, 'glee'], [up + .5, 'happy']],
     parts=dict(root=dict(keys=[[B, {}], [w('granny', 'you') - .1, dict(rot=[0, 34, 0]), dict(speed=.8)], [w('granny', 'this'), dict(rot=[0, -30, 0]), dict(speed=.8)], [up - .2, dict(pos=[0, -.25, 0]), dict(speed=1.8)], [up - .05, dict(pos=[0, 1.5, 1.3]), dict(over=.3)]], arc=[[up - .05, up + .25, .7]]), glasses=dict(hop=[[up + .22, .2, .2]])))),
  **{'in': dict(type='whip', dir='left', dur=.34)}, show=FULL)

lift = hit('squeak', s('window') + 1); GR = [-8.4, 0, 5.2]
shot(s('window') - .07, cam([-7.7, 4.9, -.6], [-8.4, 4.1, 5.2], 42, .2, keys=[[B, {}], [w('window', 'stealing') - .05, dict(at=[-7.4, 4.1, -4.6], look=[-8.4, 5.2, 5.2], fov=55), dict(speed=.9)]], shakeHit=[[lift + .18, .3]]),
  dict(granny=who(GR, 180, [[B, 'nWave'], [s('window') + .15, 'nSweet'], [w('window', 'stealing') - .12, 'nDig', dict(speed=1.3)], [lift - .1, 'nLift', dict(speed=1.3, bounce=.45)]], 'shock', 'cam', y=1.5, faces=[[w('window', 'oh'), 'happy'], [w('window', 'stealing'), dict(tilt=-.5, brow=-.2, smile=-.4, open=.7)], [lift + .15, 'glee'], [w('window', 'dear'), 'happy']],
    parts=dict(hips=dict(swing=[[lift + .1, 6, 'z', .8, 1.4]]), glasses=dict(hop=[[lift + .1, .15, .2]])))),
  props=[dict(prop='window', **{'in': 'granny'}, joint='root', at=[0, 4.6, .55], scale=1.3, keys=[[B, dict(pos=[0, -7.2, 1.2])], [lift - .1, {}, dict(speed=1.25, bounce=.45)]], swing=[[lift + .1, 9, 'z', .8, 1.5]], rattle=[[lift + .1, 2, .5, 'x', 14]])], show=FULL)

sq = hit('squeak', s('today'))
shot(s('notdoor') - .1, cam([-.9, 7.9, -3.4], [0, 8.75, -9.6], 36, .2, keys=[[B, {}], [s('notdoor') - .1, dict(at=[-.5, 7.9, -3.9]), dict(over=1.1)]]),
  dict(judge=judge([[B, 'jLean'], [s('notdoor') - .1, 'jSquint', dict(speed=.8)]], 'suspicious', faces=[[w('notdoor', 'door') - .05, dict(open=.34, low=.4, tilt=-.3, brow=-.1, uneven=.9, smile=-.3, skew=-.5, wide=.8)]])),
  props=[dict(prop='window', at=[.12, 7.22, -7.0], turn=[0, 0, -3], scale=.84, swing=[[s('notdoor') - .4, 2.5, 'z', 1.1, 1.5]])])
shot(s('today') - .17, cam([-8.1, 5.2, -1.6], [-8.4, 4.55, 5.2], 39, .2, keys=[[B, {}], [s('today'), dict(at=[-8.1, 5.1, -.6]), dict(over=.7)]]),
  dict(granny=who(GR, 180, [[B, 'nFrame'], [sq - .08, 'nSash', dict(speed=.9)]], 'happy', 'cam', y=1.5, faces=[[w('today', 'today'), 'smug']], blinks=[e('today') - .05])),
  props=[dict(prop='window', at=[-8.4, 3.52, 3.95], turn=[0, 180, 0], scale=.9, parts=dict(sash=dict(keys=[[B, {}], [sq - .03, dict(pos=[0, 1.5, 0]), dict(over=.38)]])), rattle=[[sq + .33, 2, .3]])], show=FULL)

g1, g2 = snd('gavel', s('next'), e('next') + .1)
def double(g1, g2): return [[g1 - .3, 'jUp', dict(speed=1.8, bounce=.1)], [g1 - .105, 'jHit', dict(speed=3)], [g1 + .05, 'jUp2', dict(speed=3, bounce=.05)], [g2 - .105, 'jHit', dict(speed=3)]]
P['jUp2'] = {**P['jHit'], 'torso': [14, -4, 0], 'shoulderR': [10, -36, -34], 'elbowR': [-112, 0, 0], 'wristR': [-44, -6, 0]}
shot(s('next') - .05, cam([-.9, 7.3, -3.8], [-.2, 8.3, -9.6], 47, shakeHit=[[g1, .6], [g2, .7]]),
  dict(judge=judge([[B, 'jLean'], *double(g1, g2)], 'flat', [[B, 'cam'], [s('next') + .12, [9, 6, 3]]], faces=[[w('next', 'next') - .05, 'shout'], [w('next', 'next') + .2, 'bored']])))

shot(s('hole') - .05, cam([.5, 6.0, -6.9], [.5, 5.45, 2], 53, .2, keys=[[B, {}], [s('hole'), dict(at=[.35, 6.0, -6.4]), dict(over=1.2)]]),
  dict(builder=dict(path=[[s('hole') - .3, [-3.8, 0, .6], 120], [s('hole') + .3, [-.3, 0, .35], 180]], keys=[[B, 'stand'], [s('hole') + .18, 'talk', dict(speed=1.3)], [w('hole', 'great') - .08, 'bSpread']], lookAt='cam', face='happy', hold=TROWEL, faces=[[w('hole', 'great'), 'glee'], [w('hole', 'in') - .1, 'happy']]),
       max=mx([[B, 'armsCrossed']], 'guilty', 'builder', at=(1.9, 0, 6.9))), show=FULL, **{'in': dict(type='whip', dir='left', dur=.3)})

bang = hit('gavel', s('boring')); cr = hit('correct', s('boring') + .75)
shot(s('boring') - .04, cam([.5, 7.2, -4.6], [0, 8.4, -9.6], 48, shakeHit=[[bang, .9]]), dict(judge=judge([[bang - .36, 'jUp', dict(speed=1.5)], [bang - .105, 'jHit', dict(speed=3)]], 'shout', parts=dict(wig=wighop(bang, .2, .22)))))
shot(w('boring', 'innocent') - .04, cam([.2, 6.0, -6.3], [-.05, 5.5, 2], 46, .2), dict(builder=who([-.3, 0, .35], 180, [[B, 'bSpread'], [w('boring', 'innocent') + .02, 'bDrop', dict(speed=1.1, bounce=.6)]], 'glee', [[B, 'cam'], [w('boring', 'innocent') + .1, [0, 1, -5]]], hold=TROWEL, faces=[[w('boring', 'innocent'), 'worry']]),
       max=mx([[B, 'armsCrossed']], 'suspicious', 'builder', at=(1.9, 0, 6.9), faces=[[cr - .1, 'evil']])), show=FULL)

jump = s('where') - .1; ic = hit('pop', w('where', 'you'))
shot(s('where') - .07, cam([.5, 4.6, -1.6], [.1, 5.0, 7.6], 44, .2, keys=[[B, {}], [jump, dict(at=[.3, 4.3, -1.6], look=[0, 5.5, 7.8]), dict(speed=1)]], punch=[[w('where', 'you') - .05, .26]]),
  dict(max=mx([[B, 'squash'], [jump - .02, 'handsUp', dict(speed=1.5)], [w('where', 'judge') - .05, 'mPointWind', dict(speed=1.3)], [w('where', 'you') - .1, 'mPointUp', dict(speed=2.2, bounce=.5)]], 'shout', at=(0, 0, 7.7), faces=[[w('where', 'judge'), 'suspicious'], [w('where', 'you') - .05, 'angry']],
     parts=dict(root=dict(keys=[[B, {}], [jump - .03, dict(pos=[0, 1.75, .2]), dict(over=.32)]], arc=[[jump - .03, jump + .29, .9]])))), show=FULL, parts=dict(chair=dict(rattle=[[jump + .28, 3, .4, 'z', 9]])))
P['mPointWind'] = dict(torso=[0, -16, 0], neck=[0, 10, 0], shoulderR=[-60, 0, -40], elbowR=[-110, 0, 0], curlR=1, indexR=1, shoulderL=[2, 0, 16], elbowL=[-30, 0, 0], swing=0)

snap = hit('whoosh', s('always'))
shot(s('always') - .09, cam([-6.7, 5.0, -5.4], [-6.95, 4.75, 5.2], 46, .2, punch=[[snap + .03, .12]]),
  dict(granny=who(GR, 180, [[B, 'nSweet'], [snap, 'flinch', dict(speed=1.4)], [w('always', 'said') - .05, 'nPoint', dict(speed=1.4)]], 'happy', [[B, [6, 4.5, 6]], [snap - .02, 'cam']], y=1.5, faces=[[snap, 'shock'], [s('always') + .15, 'angry']], parts=dict(glasses=dict(hop=[[snap + .1, .42, .3]], rattle=[[snap + .1, 9, .4, 'z', 8]]))),
       guard=who([-5.0, 0, 6.2], 180, [[B, 'gProud'], [snap + .05, 'flinch', dict(speed=1.3)], [snap + .5, 'gProud']], 'bored', [[B, [6, 4.5, 6]], [snap + .03, 'cam']], faces=[[snap + .05, 'shock']])), show=FULL)
P['nPoint'] = dict(torso=[8, 16, 0], neck=[-4, 0, 0], shoulderR=[-100, -6, 0], elbowR=[-8, 0, 0], curlR=1, indexR=1, shoulderL=[-10, 0, 14], elbowL=[-90, 0, 0], curlL=1, swing=0)

tap = hit('gavel', e('myself')); sink = e('ordering') - .35; rise = s('myself') - .05; gulp = hit('gulp', s('ordering'))
shot(s('ordering') - .06, cam([-.1, 7.9, -3.7], [0, 8.75, -9.8], 42, .15, keys=[[B, {}], [s('ordering'), dict(at=[0, 7.9, -4.3]), dict(over=1.4)], [sink + .1, dict(look=[0, 8.3, -9.8]), dict(over=.6)], [rise, dict(at=[0, 8.0, -4.7], look=[0, 8.7, -9.8]), dict(over=1.3)]]),
  dict(judge=judge([[B, 'jLean'], [s('ordering') - .03, 'jHug', dict(speed=1.6, bounce=.4)], [tap - .5, 'jTapUp', dict(speed=1)], [tap - .09, 'jTap', dict(speed=2.4, bounce=.1)]], 'panic', [[B, 'cam'], [w('myself', 'i') - .15, [-9, 8.5, -5]], [w('myself', 'myself') - .05, [9, 8.5, -5]], [w('myself', 'innocent') - .05, 'cam']], hold=dict(L=dict(prop='phone', turn=[90, 180, 0]), R=dict(prop='gavel', show=[tap - .42, 1e4])),
     faces=[[sink, 'worry'], [rise + .1, 'suspicious'], [w('myself', 'innocent') - .05, 'guilty'], [w('myself', 'innocent') + .2, dict(smile=.9, open=1, tilt=.6, wide=1.2, low=.1)]], sweat=[[gulp + .1, 1], [w('ordering', 'ordering'), -1], [rise + .35, 1]], parts=dict(root=dict(keys=[[B, {}], [s('ordering') - .03, dict(pos=[0, -.25, -.1]), dict(speed=1.5)], [sink, dict(pos=[0, -2.35, 0]), dict(over=.5)], [rise, dict(pos=[0, -.1, 0]), dict(over=1.0)]])))), **{'in': dict(type='whip', dir='right', dur=.26)})

c1, c2, c3 = snd('pop', s('left'), e('left'))[:3]
def turnSlow(t, to='cam'): return [[B, [0, 9, -10]], [t - .1, to]]
shot(s('left') - .08, cam([2.7, 5.1, 6.9], [-4.1, 4.75, .2], 44, .15, keys=[[B, {}], [c1 - .1, dict(at=[2.0, 5.0, 6.2]), dict(over=1.3)]]),
  dict(granny=who([-3.5, 0, 1.0], 60, 'nSweet', 'happy', turnSlow(c1), y=1.0, faces=[[c1, 'suspicious']], parts=dict(glasses=dict(hop=[[c1 + .05, .1, .16]]))),
       guard=who([-4.0, 0, -1.9], 46, 'gProud', 'bored', turnSlow(c2), faces=[[c2, 'angry']]), builder=who([-6.1, 0, .9], 62, 'stand', 'happy', turnSlow(c3), hold=TROWEL, faces=[[c3, 'flat']])), show=FULL, hide=['deskDoor'] if False else [])
you = s('YOU'); mset = hit('sting', you)
def pointer(at, turn, off, t, y=None, **k): return dict(at=at, turn=turn, keys=[[B, 'stand'], [t, 'shoveIn']], lookAt='max', face='angry', parts=dict(root=dict(keys=[[B, dict(pos=off)], [t - .03, {}, dict(speed=1.7, bounce=.3)]])), **k)
shot(w('left', "is") - .04 + .12, cam([.2, 4.5, -3.0], [0, 3.85, 6.6], 30, .15, keys=[[B, {}], [s('dont'), dict(look=[0, 3.3, 6.6]), dict(over=.5)], [you - .03, dict(look=[0, 3.75, 6.6], fov=40), dict(speed=1.6)]], shakeHit=[[you, .6]]),
  dict(max=mx([[B, 'slamHit'], [w('left', "is") + .2, 'mLookBack', dict(speed=1.2)], [s('dont') - .22, 'slamHit'], [s('dont') - .02, 'mSink', dict(speed=.55, bounce=.1)]], 'suspicious', [[B, 'cam'], [w('left', 'is') + .18, [-3, 4.5, 14]], [s('dont') - .2, 'cam']], faces=[[s('dont') - .12, 'guilty'], [you - .02, 'panic']],
       parts=dict(root=dict(keys=[[B, {}], [s('dont') + .02, dict(pos=[0, -.92, .1]), dict(over=.5)]]))),
       guard=pointer([3.35, 0, 6.5], -92, [3, 0, 0], you), judge={**pointer([3.1, 0, 8.9], -112, [3.5, 0, 0], you + .04), 'face': SHOUT},
       granny=pointer([-2.55, 1.5, 6.1], 88, [-3, 0, 0], you + .02), builder=pointer([-3.0, 0, 8.0], 105, [-3, 0, 0], you + .05)), hide=['chair'], show=FULL)
P['mLookBack'] = {**P['slamHit'] , 'torso': [6, -34, 0]} if 'slamHit' in P else dict(torso=[4, -38, 0], neck=[0, -30, 0], shoulderL=[-30, 0, 14], shoulderR=[-10, 0, -12], elbowL=[-50, 0, 0], elbowR=[-40, 0, 0], swing=0)

bang = hit('gavel', s('guilty') + .3); leap = hit('whoosh', s('guilty') + .9); land = leap + .44
shot(s('guilty') - .05, cam([-.5, 7.0, -4.2], [0, 8.5, -9.6], 48, shakeHit=[[bang, 1.2]], punch=[[bang, .14]]), dict(judge=judge([[B, 'jLean'], *swing(bang)], FURY, parts=dict(wig=wighop(bang, .24, .24)))))
shot(w('guilty', 'over') - .03, cam([2.6, 3.5, 2.6], [0, 7.0, -9], 56, .2, keys=[[B, {}], [leap, dict(look=[0, 5.2, -6.0]), dict(over=.5)]], shakeHit=[[land, 1.2]]),
  dict(judge=who([0, 0, -5.3], 0, [[B, 'jLean'], [leap - .16, 'squash', dict(speed=2)], [leap, 'vault', dict(speed=1.8)], [land - .06, 'squash', dict(speed=2.4)], [land + .14, 'run', dict(speed=1.2)]], 'shout', 'cam', desk=6.4, faces=[[leap, 'glee']],
      parts=dict(root=dict(keys=[[B, dict(pos=[0, 2.6, -5.2])], [leap, dict(pos=[0, 0, 0]), dict(over=.44, ease='linear')]], arc=[[leap, land, 3.4]]), wig=dict(keys=[[B, {}], [leap + .2, dict(pos=[0, .2, 0], rot=[-8, 0, 0]), dict(speed=1)], [land, {}, dict(speed=2, bounce=.6)]])))))
sc = w('guilty', 'out'); CARRY = dict(hand='torso')
CAR = dict(at=[-1.0, 2.45, -.35], rot=[0, 0, 0])
YELL = {**SHOUT, 'tilt': .6, 'open': 1.25, 'pupil': .6, 'mouth': 1.4, 'hold': 1.2, 'wide': 1.4}
def carried(t=None): return {'in': 'guard', 'hand': 'torso', 'at': [-1.55, 3.8, 1.4], 'rot': [-26, -6, 169], 'keys': [[B, 'mCarried']], 'face': YELL}
shot(sc - .02, cam([-.8, 4.2, -6.7], [-.55, 3.9, 1], 60, .2, keys=[[B, {}], [sc, dict(at=[-.8, 4.3, -6.7]), dict(speed=1.2)]]), dict(guard=who([-1.3, 0, .2], 186, [[sc - .2, 'gScoop', dict(speed=1.5)], [sc + .05, 'gCarry', dict(speed=1.6, bounce=.5)]], 'flat', 'cam'), max={**carried(), 'parts': dict(root=dict(keys=[[B, dict(pos=[.6, -2.2, .5])], [sc - .02, {}, dict(speed=1.5, bounce=.45)]]))}), show=FULL)
P['gScoop'] = {**P['gCarry'], 'torso': [34, 0, 0], 'neck': [-20, -14, 0]}

ws, sp = s('wait'), hit('splat', s('SPLAT'))
bare = sp - .43
def run(x0, x1, lead, by=0): return [[ws - .3, [x0, 0, lead - 7.2]], [bare + .1, [x1, 0, lead + 3.4]]]
shot(ws - .05, cam([-5.1, 2.5, 6.9], [-4.9, 3.4, -3], 64, .5, keys=[[B, {}], [ws - .05, dict(at=[-5.2, 2.6, 12.9], look=[-4.75, 3.4, 3]), dict(over=1.35)]], shakeHit=[[t, .25] for t in snd('step', ws, bare)[2::3]]),
  dict(guard=dict(path=run(-4.3, -4.0, 0), keys=[[B, 'gCarry']], lookAt='cam', face='bored', faces=[[ws + .5, 'flat']]), max={**carried(), 'faces': [[w('wait', 'not'), {**YELL, 'tilt': .9}]]},
       judge=dict(path=run(-5.2, -5.9, -2.8), keys=[[B, 'run']], lookAt='cam', face='glee', hold={}), granny=dict(path=run(-2.9, -2.2, .8), keys=[[B, 'run']], lookAt='cam', face='happy', faces=[[ws + .6, 'glee']], parts=dict(glasses=dict(hop=[[ws + .3 * i, .12, .15] for i in range(5)]))),
       builder=dict(path=run(-3.5, -2.6, -3.9), keys=[[B, 'run']], lookAt='cam', face='happy', hold=TROWEL)), hide=['chair'], show=FULL)

slide = hit('squeak', sp + .33)
Z = 12.72
def stick(x, y, lag, drop, start, roll=0, size=.8, pose='star1', z=0, **k):   # flies past the lens, goes flat on the bricks, then slides
    t, a = sp + lag, lambda y, f, w=1, q=roll: dict(pos=[0, y, z], rot=[0, 0, q], scale=[size * w, size * (2 - w), size * f])
    return dict(at=[x, 0, Z], turn=0, keys=[[B, 'flying'], [t - .05, pose, dict(speed=2.6, bounce=.4)], [slide + .1 + lag, 'flatLimp', dict(speed=.4, bounce=.1)]], face='shock', parts=dict(root=dict(keys=[[B, {**a(y, 1, 1, roll + 40), 'pos': [start[0], start[1], -11]}], [t - .22, a(y, 1), dict(over=.22, ease='linear')], [t - .01, a(y, .12, 1.12), dict(over=.06, ease='out')], [t + .05, a(y, .12), dict(speed=2.4, bounce=.5)], [slide + lag, a(y - drop, .16, 1, roll * 1.25), dict(over=.72, ease='in')]])), **k)
P['flying'] = dict(torso=[10, 0, 0], neck=[-20, 0, 0], shoulderL=[-150, 0, 40], shoulderR=[-150, 0, -40], elbowL=[-10, 0, 0], elbowR=[-10, 0, 0], curlL=OPEN, curlR=OPEN, hipL=[10, 0, 14], hipR=[26, 0, -14], kneeL=[40, 0, 0], kneeR=[16, 0, 0], swing=0, calm=0, look=0)
P['star1'] = dict(torso=[0, 0, 0], neck=[0, 0, 10], shoulderL=[0, 0, 128], shoulderR=[0, 0, -138], elbowL=[-20, 0, 0], elbowR=[-12, 0, 0], curlL=OPEN, curlR=OPEN, hipL=[0, 0, 24], hipR=[0, 0, -24], ankleL=[30, 0, 0], ankleR=[30, 0, 0], swing=0, calm=0, look=0)
P['star2'] = {**P['star1'], 'neck': [0, 0, -12], 'shoulderL': [0, 0, 44], 'shoulderR': [0, 0, -58], 'hipL': [0, 0, 12], 'hipR': [0, 0, -12]}
P['flatLimp'] = {**P['star1'], 'neck': [0, 0, 16], 'shoulderL': [0, 0, 62], 'shoulderR': [0, 0, -50], 'elbowL': [-4, 0, 0], 'elbowR': [-4, 0, 0], 'hipL': [0, 0, 12], 'hipR': [0, 0, -16]}
shot(bare, cam([3.2, 6.9, -6.0], [3.2, 6.1, 12.9], 49, .1, shakeHit=[[sp, 1.6]], keys=[[B, {}], [sp + .1, dict(at=[3.2, 6.7, -5.2]), dict(over=.8)]]),
  dict(guard=stick(3.2, 1.5, 0, 1.3, [0, -7], roll=-3), judge=stick(6.25, 1.5, .03, 1.3, [5, -3], roll=3, size=.78, pose='star2'), builder=stick(.35, 1.7, .05, 1.5, [-5, -2], roll=6, hold=TROWEL), granny=stick(4.3, 6.15, .08, 1.0, [4, 6], roll=-9), max=stick(1.75, 10.2, .065, 1.5, [-4, 9], roll=171)),
  parts=dict(exitSign=dict(keys=[[B, dict(pos=[0, 2.0, -.9])]], swing=[[sp + .02, 14, 'x', .8, 1.1], [sp + .02, 7, 'z', .63, 1.0]])), show=FULL + ['_brickWide'], hide=['chair'])

pt = snd('thud', s('um'), e('um'))[:2]
shot(s('um') - .03, cam([-1.5, 5.0, 8.0], [2.9, 4.75, 13.5], 44, .2, keys=[[B, {}], [s('um'), dict(at=[-1.2, 5.0, 8.3]), dict(over=.9)]]),
  dict(guard=who([3.5, 0, 12.75], 0, [[B, 'gPatA'], [pt[0] - .09, 'gWall', dict(speed=2.6)], [pt[0] + .04, 'gPatA', dict(speed=2.4)], [pt[1] - .09, 'gWall', dict(speed=2.6)], [pt[1] + .1, 'gPatA', dict(speed=1.6)], [pt[1] + .32, 'gWall', dict(speed=1)]], dict(open=.6, smile=-.2, wob=.6, wide=.6, skew=.6, mouth=.05), None, parts=dict(root=dict(keys=[[B, {}]])), faces=[[w('um', 'door') - .1, 'worry']])), show=FULL,
  parts=dict(exitSign=dict(swing=[[sp, 6, 'x', .8, 1.4]])))

shot(s('stolen') - .04, cam([2.3, 6.1, 1.4], [2.45, 5.65, 12], 42, .25, keys=[[B, {}], [s('stolen'), dict(at=[2.4, 6.0, 2.2]), dict(over=1.4)]]),
  dict(judge=who([.95, 0, 11.3], 152, [[B, 'jFileUp'], [s('stolen') + .02, 'jFile', dict(speed=1.5)], [e('stolen') - .2, 'jFileUp']], 'angry', [[B, [4, 5.5, 7]], [w('stolen', 'keep'), 'cam'], [w('stolen', 'up') + .2, [4, 5.5, 7]]], hold={'R': 'caseFile'}, faces=[[s('stolen'), 'shout'], [w('stolen', 'keep') - .05, 'angry']], parts=dict(wig=SIDE) if False else dict(wig=dict(keys=[[B, dict(pos=[.25, -.05, 0], rot=[0, 24, -24])]]))),
       guard=who([4.1, 0, 12.0], -150, [[B, 'gProud'], [s('stolen') + .1, 'flinch', dict(speed=1)], [w('stolen', 'keep') + .2, 'gProud']], 'worry', [[B, [0, 6.5, 8]]], faces=[[w('stolen', 'keep'), 'flat']], blinks=[s('stolen') + .2, s('stolen') + .5])), show=FULL)
P['jFileUp'] = {k: v for k, v in P['jFile'].items() if k != 'osc'}
P['jFileLow'] = dict(torso=[4, 0, 0], neck=[-4, 0, 0], shoulderR=[-30, 0, -14], elbowR=[-50, 0, 0], shoulderL=[2, 0, 12], elbowL=[-20, 0, 0], curlL=.3, swing=0)
WIGSIDE = dict(keys=[[B, dict(pos=[.25, -.05, 0], rot=[0, 24, -24])]])

shot(s('our') - .06, cam([2.7, 5.4, 1.6], [3.1, 5.1, 12], 40, .15, keys=[[B, {}], [w('our', 'our') + .12, dict(at=[2.8, 4.6, 2.2], look=[3.2, 8.0, 13.5], fov=46), dict(over=.72)]]),
  dict(guard=who([4.0, 0, 11.4], 190, [[B, 'gProud'], [w('our', 'our') - .22, 'gUpPoint', dict(speed=.55, bounce=.15, mirror=True)]], 'flat', [[B, 'cam'], [w('our', 'our') + .1, [3.4, 11, 12]]], faces=[[w('our', 'our'), 'fine']]),
       judge=who([-.5, 0, 12.0], 160, 'stand', 'angry', [[B, [3, 5.5, 7]], [w('our', 'our') + .3, [3.2, 9.5, 13]]], hold={}, faces=[[w('our', 'our') + .4, 'shock']], parts=dict(wig=WIGSIDE))),
  parts=dict(exitSign=dict(swing=[[hit('creak', e('our')), 5, 'z', 1.3, 2]])), show=FULL)

op = s('same') + .02
shot(s('same') - .06, cam([1.9, 6.3, 1.2], [1.9, 5.9, 12.5], 42, .2, keys=[[B, {}], [w('same', "it's"), dict(at=[2.3, 6.3, 1.7], look=[2.45, 6.0, 12.5]), dict(over=.9)]], punch=[[w('same', 'door') - .05, .12]]),
  dict(judge=who([.75, 0, 12.0], 180, [[B, 'jShowIn'], [w('same', "it's") - .2, 'jShow', dict(speed=1)]], 'worry', [[B, [1.2, 5, 9]], [w('same', "it's") - .1, [3.6, 6, 12]], [w('same', 'door') + .05, 'cam']], hold={}, faces=[[op + .2, 'shock'], [w('same', 'door'), 'panic'], [e('same') - .12, dict(open=1.25, brow=1, tilt=.6, mouth=1, wide=.85, pupil=.55, teeth=0)]], parts=dict(wig=dict(keys=[*WIGSIDE['keys'], [w('same', 'door'), dict(pos=[.25, .25, 0], rot=[0, 24, -24]), dict(speed=1.8, bounce=.6)]])))),
  props=[dict(prop='caseFile', **{'in': 'judge'}, joint='root', at=[-2.2, 4.75, 1.1], scale=.9, keys=[[B, dict(pos=[1.95, -1.3, .45], rot=[28, 180, 0])], [w('same', "it's") - .2, {}, dict(speed=1, bounce=.3)]], parts=dict(cover=dict(keys=[[B, {}], [op, dict(rot=[0, -150, 0]), dict(over=.3)]])))],
  parts=dict(exitSign=dict(swing=[[hit('creak', e('our')), 4, 'z', 1.3, 2.5]])), show=FULL)

ti = hit('ting', e('bricks')); spin = s('bricks')
SHR = w('bricks', 'there') - .06
shot(s('bricks') - .08, cam([1.7, 7.0, -1.6], [1.1, 5.2, 11], 46, .2, keys=[[B, {}], [spin, dict(at=[1.7, 7.0, -.9]), dict(over=1.2)]]),
  dict(judge=who([.35, 0, 8.6], 0, [[B, 'jSlide'], [spin + .05, 'block', dict(speed=1.3)], [w('bricks', 'bricks') - .05, 'jAsk', dict(speed=1.5, bounce=.5)]], 'angry', [[B, [2, 6, 14]], [spin + .2, 'cam']], desk=6, hold={}, faces=[[w('bricks', 'bricks') - .05, 'shout']], parts=dict(root=dict(keys=[[B, {}], [spin - .05, dict(rot=[0, 180, 0]), dict(speed=1, bounce=.25)]]), wig=dict(keys=[[B, {}], [spin + .05, dict(rot=[0, -60, 0]), dict(speed=1.4)], [spin + .3, {}, dict(speed=1, bounce=.7)]]))),
       guard=who([4.5, 0, 11.0], 196, [[B, 'gProud'], [SHR, 'shrug', dict(speed=1)]], 'bored', 'judge', faces=[[SHR, 'worry']]), granny=who([2.7, 0, 9.6], 184, [[B, 'nSweet'], [SHR + .08, 'shrug', dict(speed=1.1)]], 'happy', 'judge', y=.9, faces=[[SHR, 'worry']]),
       max=who([2.2, 0, 11.3], 182, [[B, 'cover'], [SHR + .15, 'shrug', dict(speed=1)]], 'guilty', [[B, 'judge'], [SHR + .2, [9, 6, 6]]], y=2.0),
       builder=who([2.6, 0, 12.8], 180, [[B, 'stand'], [ti - .14, 'bTrowelUp', dict(mirror=True)]], 'happy', 'cam', hold={'L': 'trowel'}, faces=[[ti, 'glee']], y=1.6)), show=FULL)

ta = hit('tada', e('fixed')); out = w('fixed', 'i'); ou = w('fixed', 'fixed') - .1
shot(s('fixed') - .1, cam([1.7, 5.5, 2.4], [1.45, 5.2, 13], 40, .2, keys=[[B, {}], [s('fixed'), dict(at=[2.1, 5.4, 3.8], look=[2.3, 5.0, 13]), dict(over=1.4)]]),
  dict(builder=who([1.05, 0, 12.5], 172, [[B, 'bTrowelUp', dict(mirror=True)], [w('fixed', 'told') - .1, 'bProud', dict(speed=1.2, bounce=.5)], [ta - .28, 'bPush', dict(speed=2, mirror=True)], [ta + .12, 'bProud', dict(speed=1)]], 'glee', [[B, 'cam'], [ou + .22, [3.2, 4.1, 13.5]], [ta + .02, 'cam']], hold={'L': 'trowel'}, faces=[[w('fixed', 'told'), 'happy'], [ou + .25, 'shock'], [ta, 'glee']])),
  parts=dict(_brickLoose=dict(keys=[[B, {}], [ou, dict(pos=[0, -.08, -1.15], rot=[-9, 0, 3]), dict(over=.3)], [ta - .12, {}, dict(speed=2, bounce=.2)]], rattle=[[ou, 2, .32, 'z', 16]])), show=FULL)

qk = hit('whoosh', s('quick')); ri = hit('squeak', s('this')); WIN = [-4.6, 5.2, 14]
shot(s('quick') - .04, cam([1.0, 4.6, 2.6], [-.1, 4.5, 11], 40, .2, keys=[[B, {}], [s('quick') + .1, dict(at=[.6, 4.5, 3.2]), dict(over=.8)]]),
  dict(max=who([-.2, 0, 11.0], 200, [[B, 'mPointWind'], [w('quick', 'the') - .1, 'mWinPoint', dict(speed=1.8, bounce=.5)]], 'shock', [[B, 'cam'], [w('quick', 'the'), WIN], [w('quick', 'window') + .2, 'cam']], faces=[[s('quick') + .05, 'happy'], [w('quick', 'window'), 'glee']], y=0),
       judge=who([2.9, 0, 12.7], 200, [[B, 'jSlide'], [w('quick', 'window') - .2, 'jShaken']], 'worry', [[B, 'max'], [w('quick', 'window') - .1, WIN]], hold={}, faces=[[w('quick', 'window') - .1, 'happy']])), show=FULL, **{'in': dict(type='whip', dir='left', dur=.3)})
P['mWinPoint'] = dict(torso=[0, -18, -6], neck=[0, 0, 0], shoulderR=[-96, 0, -60], elbowR=[-2, 0, 0], curlR=1, indexR=1, shoulderL=[-10, 0, 14], elbowL=[-60, 0, 0], curlL=1, swing=0)
shot(s('this') - .1, cam([-3.9, 4.1, 5.0], [-4.3, 4.2, 11], 38, .15), dict(granny=who([-4.3, 0, 10.2], 180, 'nFrame', 'happy', 'cam', y=1.0, faces=[[w('this', 'window') - .02, dict(smile=.8, brow=.8, open=1.1, uneven=.3)]], parts=dict(root=dict(keys=[[B, dict(pos=[0, -3.4, 0])], [ri - .12, {}, dict(speed=1.15, bounce=.35)]])))),
  props=[dict(prop='window', **{'in': 'granny'}, joint='root', at=[0, 2.15, 1.3], turn=[0, 0, 2], scale=1.2, parts=dict(sash=dict(keys=[[B, dict(pos=[0, 1.45, 0])]])))], show=FULL)
ta2 = hit('tada', e('too'))
shot(s('too') - .08, cam([-4.4, 5.4, 3.0], [-4.75, 5.15, 14], 42, .15, keys=[[B, {}], [s('too') + .1, dict(at=[-4.5, 5.4, 3.7]), dict(over=1)]]),
  dict(builder=who([-6.35, 0, 12.0], 170, [[B, 'stand'], [w('too', 'too') - .25, 'bThumb', dict(speed=1.4, bounce=.5)]], 'happy', [[B, WIN], [w('too', 'fixed') + .1, 'cam']], hold=TROWEL, faces=[[w('too', 'too') - .1, 'glee']], parts=dict(root=dict(keys=[[B, dict(pos=[-3.2, 0, 0], rot=[0, 0, 0])], [s('too') + .02, dict(pos=[0, 0, 0]), dict(speed=1.1, bounce=.4)]])))), show=FULL, **{'in': dict(type='whip', dir='right', dur=.34)})

sl = hit('squeak', s('live') + .1)
shot(s('live') - .09, cam([1.9, 5.3, 1.4], [2.5, 5.2, 13], 42, .15, keys=[[B, {}], [sl, dict(at=[1.9, 3.9, 3.2], look=[2.45, 3.0, 13]), dict(over=1.0)]]),
  dict(judge=who([3.2, 0, 12.75], 182, [[B, 'jSlide'], [sl, 'jSit', dict(speed=.5, bounce=.05)]], 'flat', [[B, 'cam'], [sl + .1, [3, 7, 4]], [w('live', 'here'), 'cam']], hold={}, faces=[[s('live') - .05, 'worry'], [w('live', 'now') - .1, 'fine']], parts=dict(wig=dict(keys=[[B, dict(rot=[0, 0, 0])], [sl + .3, dict(rot=[12, 0, 9], pos=[.05, -.03, .05]), dict(over=.5)]]))),
       max=dict(path=[[s('live') - .1, [-1.0, 0, 12.4], 160], [e('live') + .5, [.55, 0, 8.4]]], keys=[[B, 'sneak']], face='guilty', lookAt=[[B, 'judge'], [w('live', 'live'), 'cam']], faces=[[w('live', 'live'), 'smug']])), show=FULL)

hm = snd('gavel', s('lovely'), e('lovely')); back = hm[2] + .1
ham = [[B, 'nHamUp']]
for t in hm: ham += [[t - .1, 'nHam', dict(speed=2.8, bounce=.2)], [t + .05, 'nHamUp', dict(speed=2.2, bounce=.1)]]
shot(s('lovely') - .08, cam([-2.0, 4.9, 4.9], [-4.1, 4.5, 13], 44, .2, keys=[[B, {}], [back, dict(at=[-2.6, 5.0, 4.0], look=[-4.4, 4.6, 13]), dict(over=.9)]], shakeHit=[[t, .25] for t in hm]),
  dict(granny=dict(path=[[B, [-4.0, 1.2, 12.2], 14], [back, [-4.0, 1.2, 12.2], 14], [back + .36, [-3.6, 1.2, 10.9], 172, dict(face=14)]], keys=ham[:-1] + [[back, 'nAdmire', dict(speed=1)]], face='happy', lookAt=[[B, [-4.4, 4.5, 13.5]], [s('lovely') + .0, [-4.4, 4.5, 13.5]], [back + .42, 'cam']], faces=[[back, 'glee']], hold={'R': dict(prop='gavel', scale=.9)})),
  props=[], parts=dict(_hungWindow=dict(keys=[[B, dict(rot=[0, 0, 5])], [hm[0], dict(rot=[0, 0, -3]), dict(speed=2, bounce=.6)], [hm[1], dict(rot=[0, 0, 2]), dict(speed=2, bounce=.6)], [hm[2], dict(rot=[0, 0, 0]), dict(speed=2, bounce=.6)]], swing=[[back + .2, 2.5, 'z', .7, .6]])), show=FULL + ['_hungWindow'], **{'in': dict(type='whip', dir='left', dur=.3)})

bz = hit('buzz', s('pizzaguy')); joy = w('pizzaguy', 'door')
shot(s('pizzaguy') - .17, cam([2.7, 3.6, 4.6], [3.1, 3.3, 13], 42, .2, keys=[[B, {}], [s('pizzaguy') + .1, dict(at=[2.7, 5.9, 2.2], look=[3.0, 6.0, 13], fov=46), dict(speed=1.1, bounce=.2)]], punch=[[joy - .05, .14]]),
  dict(judge=who([3.2, 0, 12.3], 182, [[B, 'jSitPhone'], [s('pizzaguy') + .1, 'squash', dict(speed=1.8)], [w('pizzaguy', 'the') - .1, 'jJoyPhone', dict(speed=1.5, bounce=.5)], [w('pizzaguy', 'says') - .1, 'jPhone', dict(speed=1.1)], [joy - .15, 'jJoyPhone', dict(speed=1.8, bounce=.5)]], 'flat', [[B, 'cam'], [bz, [3.1, 3.4, 10.5]], [s('pizzaguy'), 'cam'], [joy - .1, 'cam']],
      hold={'L': dict(prop='phone', rattle=[[bz, 9, .6, 'z', 16]])}, faces=[[bz + .1, 'shock'], [w('pizzaguy', 'the'), 'glee'], [w('pizzaguy', 'says'), dict(open=1.2, smile=1, brow=.8, mouth=.3, wide=1.2)], [joy - .05, 'glee']], parts=dict(root=dict(hop=[[w('pizzaguy', 'the') - .05, 1.0, .36], [joy, .6, .28]]), wig=dict(hop=[[w('pizzaguy', 'the') + .1, .5, .3], [joy + .08, .4, .26]])))), show=FULL + ['_hungWindow'])
P['jSitPhone'] = {**P['jSit'], 'reach': {'L': [.35, 1.35, 1.5], 'R': [-.25, .5, 2.0]}}
P['jJoyPhone'] = P['jJoy']

shk = [s('have') + .22 + i * .155 for i in range(int((KN - .1 - s('have') - .22) / .155) + 1)]
def shaken(a, b, t0=B): return [[t0, a]] + [[t, b if i % 2 == 0 else a, dict(speed=2.1, bounce=.3)] for i, t in enumerate(shk)]
JP, GP = [2.35, 0, 10.9], [-.05, 0, 10.5]
P['gGrab2'] = {**P['gGrab'], 'torso': [-4, 0, 0], 'reach': {'L': [.62, 1.7, 1.25], 'R': [-.62, 1.7, 1.25]}}
wigspin = dict(keys=[[B, {}], [s('have') + .2, dict(rot=[0, 712, -8], pos=[0, .14, 0]), dict(over=KN - s('have') + .1, ease='linear')]])
shot(s('have') - .04, cam([1.1, 6.2, -.6], [1.15, 5.5, 10.8], 42, .4, keys=[[B, {}], [s('have'), dict(at=[1.1, 6.1, .2]), dict(over=1)]]),
  dict(guard=dict(path=[[s('have') - .2, [-1.6, 0, 10.2], 95], [s('have') + .2, GP, 104]], keys=[[B, 'gGrab'], *shaken('gGrab', 'gGrab2')[1:]], lookAt=[[B, [3, 6.3, 7]]], face='panic', faces=[[w('have', 'have') - .05, SHOUT]]),
       judge=who(JP, -118, [[B, 'jJoyPhone'], *shaken('jShaken', 'jShaken2', s('have') + .16)], 'glee', [[B, [-1, 6.5, 5.5]]], hold={}, faces=[[s('have') + .15, 'shock'], [w('have', 'have'), 'panic']], parts=dict(wig=wigspin))), show=FULL + ['_hungWindow'])

cz = s('why'); cr = hit('creak', s('why') + .1); CL = 1.05
slow = lambda a, lag=0: [[B, a], [cr + lag, [1.0, 2.9, 4.6], dict(over=CL)]]
k2 = [[0, 0], [hit('knock', KN), 0], [hit('knock', KN) + .2, 0]]
shot(KN - .035, cam([-.8, 6.9, -4.3], [-.5, 4.3, 8], 45, 0, keys=[[B, {}], [cr, dict(at=[-.3, 6.7, -3.5], look=[-.1, 4.4, 8]), dict(over=1.25)], [s('knob') - .22, dict(look=[1.2, 2.9, 5.2], fov=34), dict(over=.3)]]),
  dict(max=who([-.1, 0, 6.6], 180, [[B, 'mHide'], [cr + .15, 'mSpread', dict(speed=.55, bounce=.1)]], dict(open=1.25, brow=.8, mouth=.12, wide=.5, pupil=.6), 'cam', desk=2.35, faces=[[KN + .12, dict(open=1.25, brow=.8, mouth=.12, wide=.5, pupil=.6, lx=.9, ly=.5)], [KN + .36, dict(open=1.25, brow=.8, mouth=.12, wide=.5, pupil=.6, lx=-.9, ly=.5)], [KN + .66, dict(open=1.25, brow=.8, mouth=.12, wide=.5, pupil=.6, lx=0, ly=0)], [cr + .3, 'panic'], [cr + .8, dict(open=1.2, smile=1, tilt=.9, wide=1.4, brow=.5, teeth=1, mouth=.25)]]),
       judge=who([1.45, 0, 11.4], -118, 'jShaken', 'panic', slow([-2, 6, 8]), hold={}, parts=dict(root=dict(keys=[[B, {}], [cr, dict(rot=[0, -26, 0]), dict(over=CL)]]), wig=dict(keys=[[B, dict(rot=[0, -8, -8], pos=[0, .14, 0])]])), faces=[[cr + .5, 'suspicious']]),
       guard=who([-.85, 0, 11.0], 104, 'gGrab', 'shout', slow([3, 6.5, 9]), parts=dict(root=dict(keys=[[B, {}], [cr, dict(rot=[0, 34, 0]), dict(over=CL)]])), faces=[[cr + .5, 'flat']]),
       granny=who([-2.75, 0, 10.4], 130, 'nSweet', 'happy', slow([2, 6, 11]), y=1.2, faces=[[cr + .5, 'suspicious']]), builder=who([-2.5, 0, 12.9], 150, 'stand', 'shock', slow([1, 6, 9]), hold=TROWEL, faces=[[cr + .5, 'flat']])),
  still={'from': KN - .035, 'to': cz - .05, 'eyes': ['max']}, parts=dict(pencils=dict(hop=[[k2[1][0], .6, .19], [k2[2][0], .6, .22]], rattle=[[k2[1][0], 9, .5, 'z', 7]])), show=FULL)

zo = s('knob') - .05; f1, f2 = snd('pop', s('knob'), e('knob'))[:2]; KNOB = [1.35, 2.75, 5.2]
shot(zo, cam([.9, 4.6, .6], [1.3, 2.9, 5.2], 46, 0, keys=[[B, {}], [zo - .03, dict(at=[1.15, 3.9, 2.9], look=[1.35, 2.72, 5.2], fov=26), dict(speed=2.3, bounce=.25)]]), dict(max=mx('mHide', 'panic', at=(-.9, 0, 6.6))), **{'in': dict(type='zoom', dur=.3, by=1.1)}, show=FULL)
shot(f1, cam([1.2, 4.6, .4], [1.2, 3.1, 5.4], 36, 0), {}, replay=cut1 + .05, rate=.5)
shot(f2, cam([1.3, 4.3, 1.0], [1.2, 3.0, 5.4], 36, 0), {}, replay=p2 + .02, rate=.5)
shot(f2 + .17, cam([1.25, 3.8, 3.2], [1.35, 2.74, 5.2], 31, 0, keys=[[B, {}], [f2 + .17, dict(fov=27), dict(over=.45)]]), dict(max=mx('mHide', 'panic', at=(-.9, 0, 6.6))), show=FULL)

kt, ck, pk, kn2 = hit('rattle', e('drawer')), hit('creak', e('drawer')), hit('pop', e('drawer') + .3), hit('knock', s('hello') - .28)
GRIN = dict(smile=1, open=1.1, tilt=.7, wide=1.45, brow=.4, teeth=1, mouth=.2)
shot(s('drawer') - .1, cam([1.0, 4.9, -.2], [.55, 3.75, 6.2], 38, .1, keys=[[B, {}], [s('drawer'), dict(at=[1.0, 4.6, .7], look=[.75, 3.45, 6.0]), dict(over=.6)]]),
  dict(max=mx([[B, 'mOnKnob'], [kt - .02, 'mOffKnob', dict(speed=1.5, bounce=.4)]], GRIN, [[B, 'cam'], [kt + .0, KNOB]], faces=[[kt, dict(smile=.5, open=1.25, tilt=.9, wide=1.3, brow=.8, teeth=1, mouth=.25, pupil=.55)]], at=(.35, 0, 6.65), sweat=[[s('drawer') - .05, -1]], blinks=[s('drawer') + .25])),
  parts=dict(knob=dict(rattle=[[kt, 7, .3, 'y', 15]])), show=FULL)
shot(ck, cam([1.75, 5.25, 2.35], [1.02, 3.0, 5.7], 40, 0, keys=[[B, {}], [ck, dict(at=[1.7, 5.05, 2.6]), dict(over=.8)]], shakeHit=[[kn2, .3], [kn2 + .2, .3]]),
  dict(max=mx('mOffKnob', dict(smile=.3, open=1.25, tilt=.9, wide=1.2, brow=.9, teeth=1, mouth=.2, pupil=.55), [[B, KNOB], [pk + .12, 'cam'], [kn2 + .02, KNOB]], at=(.35, 0, 6.65), faces=[[kn2, 'panic']], sweat=[[ck - .6, -1]])),
  parts=dict(knob=dict(keys=[[B, {}], [ck + .04, dict(rot=[0, -90, 0]), dict(over=.5)]], rattle=[[kn2, 6, .35, 'z', 14]]), deskDoor=dict(hop=[[kn2, .05, .1], [kn2 + .2, .05, .1]])), show=FULL)
P['mOffKnob'] = dict(torso=[6, -4, 0], neck=[2, 0, 6], reach={'R': [-1.55, 2.5, .8], 'L': [.9, 1.3, 1.3]}, poleR=[-1, -.6, 0], curlL=.2, curlR=OPEN, swing=0)

op = hit('creak', s('hello') + .6); fb = hit('splat', s('nobody') - .2)
crack = dict(keys=[[B, {}], [w('hello', "i've") - .06, dict(rot=[-19, 0, 0]), dict(speed=.9, bounce=.3)]], rattle=[[op + .1, .8, .5, 'x', 8]])
lo = fb - .36
shot(s('hello') - .05, cam([2.5, 2.35, 13.2], [1.0, 2.5, 4.8], 42, .1, keys=[[B, {}], [s('hello'), dict(at=[2.3, 2.3, 12.0]), dict(over=1.1)]]),
  dict(max=mx([[B, 'mHide'], [op, 'mFlinch', dict(speed=1.2)]], 'panic', [[B, [3, 1.6, 6.5]]], at=(-1.5, 0, 7.0), turn=100, faces=[[op, 'shock']])),
  hide=['chair'], parts=dict(deskDoor=crack), props=[dict(prop='pizzaBox', at=[1.3, 2.25, 7.3], turn=[3, 157, 0], scale=[1.15, 1.75, 1.15], show=[op - .1, 1e4], keys=[[B, dict(pos=[0, -.1, -2.6])], [op - .05, {}, dict(speed=1.1, bounce=.4)]])], show=FULL)
shot(lo, cam([.9, 4.5, -3.6], [.8, 3.9, 4.2], 43, .1, keys=[[B, {}], [fb + .25, dict(at=[.8, 3.9, -1.9], look=[.8, 3.1, 4.0]), dict(over=1.3)]], shakeHit=[[fb, 1.9]]),
  dict(max=mx([[B, 'mCrouch'], [lo + .0, 'mLeap', dict(speed=2)], [fb - .07, 'mFlop', dict(speed=2.6, bounce=.3)]], 'shout', at=(.75, 0, 6.3), blinks=[e('nobody') + .25], faces=[[fb, 'panic'], [fb + .2, dict(open=.8, tilt=-.3, smile=-.2, brow=-.2, wide=.9)]],
     parts=dict(root=dict(keys=[[B, dict(pos=[0, 0, 1.3])], [lo - .05, dict(pos=[0, 2.36, -.2]), dict(over=fb - lo + .05, ease='linear')]], arc=[[lo - .05, fb, 1.9]], hop=[[fb, .14, .14]]))),
       ),
  parts=dict(deskDoor=dict(keys=[[B, dict(rot=[-19, 0, 0])], [fb - .03, {}, dict(speed=3, bounce=.35)]]), pencils=dict(hop=[[fb, .9, .34]], rattle=[[fb, 14, .5, 'z', 5]])), show=FULL)
P['mCrouch'] = {**P['squash'], 'shoulderL': [-120, 0, 30], 'shoulderR': [-120, 0, -30]}

for z in shots:   # by the wall the chair would block the lens
    if z['cam']['look'][2] > 10.4: z['hide'] = ['chair']

# ------------------------------------------------------------ film time -> shot time
def local(z):
    t0 = z['t']; f = lambda t: round(t - t0, 4) if t > -50 and t < 9e3 else t
    first = lambda L, n=1: [[*(f(x) for x in q[:n]), *q[n:]] for q in L]
    def part(p):
        for k in ('keys', 'hop', 'rattle', 'swing'):
            if k in p: p[k] = first(p[k])
        if 'arc' in p: p['arc'] = first(p['arc'], 2)
        if 'show' in p: p['show'] = [f(x) for x in p['show']]
        if 'throw' in p: p['throw'] = {**p['throw'], 't': f(p['throw']['t'])}
        if 'parts' in p: p['parts'] = {k: part(dict(v)) for k, v in p['parts'].items()}
        return p
    c = z['cam'] = dict(z['cam'])
    for k in ('keys', 'punch', 'shakeHit'):
        if k in c: c[k] = first(c[k])
    cast = {}
    for i, a in z['cast'].items():
        a = dict(a)
        for k in ('keys', 'path', 'faces'):
            if k in a: a[k] = first(a[k])
        if a.get('lookAt') and isinstance(a['lookAt'][0], list): a['lookAt'] = first(a['lookAt'])
        for k in ('blinks',):
            if k in a: a[k] = [f(x) for x in a[k]]
        if 'sweat' in a: a['sweat'] = [[f(x), d] for x, d in a['sweat']]
        if 'parts' in a: a['parts'] = {k: part(dict(v)) for k, v in a['parts'].items()}
        if 'hold' in a: a['hold'] = {k: v if isinstance(v, str) else part(dict(v)) for k, v in a['hold'].items()}
        cast[i] = a
    z['cast'] = cast
    if 'parts' in z: z['parts'] = {k: part(dict(v)) for k, v in z['parts'].items()}
    if 'props' in z: z['props'] = [part(dict(v)) for v in z['props']]
    if 'still' in z: z['still'] = {**z['still'], 'from': f(z['still']['from']), 'to': f(z['still']['to'])}
    z['t'] = round(t0, 4); return z

# ------------------------------------------------------------ drawn on top
COL = dict(judge='#ffd84a', max='#ff9a3d', guard='#6fc0ff', granny='#dd9bff', builder='#c6f24e', pizza='#ff6a55', all='#ffffff')
def capY(i, v):   # captions move when a face is where they normally sit
    if i in ('dont', 'YOU', 'why', 'this', 'nobody'): return .86
    if i == 'wait': return .62
    if i == 'left': return .82
    if i == 'ordering' and v['t'] > sink - .15: return .55 if False else .9
    if i == 'our' and v['word'] == 'door.': return .82
    if i == 'myself' and v['t'] < w('myself', 'myself'): return .9
    return .72
words = [dict(word=v['word'], t=v['t'], end=v['end'] if v['word'] != 'drawer.' else ck - .26, y=capY(l['id'], v), color=COL[l['who']]) for l in T['lines'] for v in l.get('words', [])]
NEXT = snd('correct', 0, 1e3)   # dings: guard, granny, builder, judge
BG = dict(max='#ffb36b', guard='#8fd0ff', granny='#d9b2ff', builder='#d6f07c', judge='#ffe08a')
icons = [dict(who=x, pop=pops[i], color=BG[x]) for i, x in enumerate(ROW)] + [dict(who='judge', pop=ic, color=BG['judge'])]
for x, t in zip(['guard', 'granny', 'builder', 'judge'], NEXT): next(q for q in icons if q['who'] == x)['cross'] = t
icons[0]['hot'] = c1
fx = [dict(type='timer', t=TIMER, dur=round(cr + .5 - TIMER, 3), **{'from': round(KN - TIMER, 3)}, at=[.175, .07]),
      dict(type='icons', t=pops[0], dur=round(s('guilty') + .1 - pops[0], 3), at=[.67, .07], size=.105, list=icons),
      dict(type='ring', t=f1 + .02, dur=f2 - f1 - .02, at=KNOB, r=.62, over=.08), dict(type='ring', t=f2, dur=.17, at=KNOB, r=.62, over=.08)]
scene = dict(size=[W, H], fps=FPS, duration=round(T['total'], 3), smooth=True, quality=Q, grade=.55, voice='vo/voices.wav', quietFx=True, mouth={k: v for k, v in T['mouth'].items() if k != 'pizza'},
  actors={k: dict(look=k) for k in ('judge', 'max', 'guard', 'granny', 'builder')}, poses=P, shots=[local(z) for z in sorted(shots, key=lambda z: z['t'])], fx=fx, sounds=S, words=words)
json.dump(scene, open('scene.json', 'w')); print(len(shots), 'shots'); 
if '-t' in sys.argv: print(' '.join(f"{z['t']:.2f}" for z in shots))
