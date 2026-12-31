// Flat effects drawn over the 3D picture. Each gets (ctx, width, height, progress 0-1, options).
import { rng, clamp } from './util.js';

export const OVERLAYS = {
  // Broken-video blocks. It changes every frame; seed picks the look, hold keeps each layout for n frames; area: "edges", "middle", "right" or "all".
  bars(c, w, h, k, o) {
    const r = rng((o.seed ?? 1) * 977 + Math.floor((o.frame ?? 0) / (o.hold ?? 1)) * 131), pal = o.colors ?? ['#0a780f', '#6d2f93', '#d3e2fb', '#ffffff', '#00173a', '#e5173f', 'grey'], n = o.count ?? 14;
    const row = () => o.area === 'edges' ? (r() < .72 ? r() * .24 : .9 + r() * .1) : o.area === 'middle' ? .25 + r() * .45 : o.area === 'right' ? .2 + r() * .6 : r();
    for (let i = 0; i < n; i++) {
      const big = r() < (o.big ?? .4), y = row() * h, x = o.area === 'right' ? (.45 + r() * .45) * w : (r() * 1.1 - .2) * w;
      const bw = (o.area === 'right' ? .01 + r() * .05 : big ? .25 + r() * .7 : .03 + r() * .2) * w, bh = (big ? .02 + r() * .035 : .004 + r() * .012) * h * (o.area === 'right' ? 4 : 1);
      const p = pal[Math.floor(r() * pal.length)];
      if (p === 'grey') { const g = c.createLinearGradient(x, 0, x + bw, 0); g.addColorStop(0, '#222'); g.addColorStop(1, '#f4f4f4'); c.fillStyle = g; } else c.fillStyle = p;
      c.fillRect(x, y, bw, bh);
      if (big) { c.fillStyle = '#10131a'; for (let d = 0; d < 7; d++) if (r() < .5) c.fillRect(x + r() * bw, y + bh + 3 + r() * 6, 6 + r() * 30, 2); }
    }
  },
  // Bands of thin white lines. They jump every frame unless steady.
  lines(c, w, h, k, o) {
    c.fillStyle = '#e6eef6bb'; const j = o.steady ? 0 : (rng((o.frame ?? 0) * 71 + 3)() - .5) * .3; for (const y of (o.at ?? [.5, .82]).map(y => y + j)) for (let i = 0; i < 8; i++) c.fillRect(0, y * h + i * h * .0105, w, Math.max(1, h * .0028));
  },
  flash(c, w, h, k, o) { c.globalAlpha = 1 - k; c.fillStyle = o.color ?? '#fff'; c.fillRect(0, 0, w, h); c.globalAlpha = 1; },
  // Old sepia test-film blast seen from the air. Replaces the whole picture.
  blast(c, w, h, k, o) {
    const r = rng(4), hz = .74 * h, g = c.createLinearGradient(0, 0, 0, h);
    [[0, '#86754f'], [.16, '#a8946a'], [.4, '#b5a176'], [.7, '#cdbb8d'], [.75, '#8f7d55'], [1, '#6e5d3d']].forEach(([s, v]) => g.addColorStop(s, v)); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.lineCap = 'round';
    for (let i = 0; i < 90; i++) { // fields, scrub and hills, flattened by distance
      const y = (.06 + r() * .94) * h, p = .12 + (y / h) ** 1.5, x = r() * w, rx = (60 + r() * 230) * p, ry = rx * (.1 + r() * .12); c.globalAlpha = .1 + r() * .16; c.fillStyle = r() < .6 ? '#5d4d2f' : '#ead9aa'; c.beginPath(); for (let j = 0; j <= 14; j++) { const a = j / 14 * Math.PI * 2, u = .75 + .5 * r(); c.lineTo(x + Math.cos(a) * rx * u, y + Math.sin(a) * ry * u); } c.fill();
    }
    for (let i = 0; i < 260; i++) { const y = r() ** .8 * h, p = .25 + y / h; c.strokeStyle = r() < .55 ? '#5b4b2d' : '#e9dcb4'; c.globalAlpha = .05 + r() * .13; c.lineWidth = (1 + r() * 7) * p; const x = r() * w * 1.2 - .1 * w, l = (40 + r() * 260) * p; c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + l * .3, y + (r() - .5) * 16, x + l * .7, y + (r() - .5) * 16, x + l, y + (r() - .5) * 12); c.stroke(); }
    c.globalAlpha = 1; const grow = clamp((k - .16) / .84), cx = .52 * w;
    if (grow <= 0) { c.fillStyle = '#3a2f1b'; c.fillRect(cx - 5, .6 * h, 12, 7); }
    else {
      const R = h * (.14 + .66 * (1 - (1 - grow) ** 2.4)), halo = c.createRadialGradient(cx, hz, R * .5, cx, hz, R * 1.9);
      halo.addColorStop(0, '#fffbe2'); halo.addColorStop(.4, '#ffe9ae88'); halo.addColorStop(1, '#ffe9a600'); c.fillStyle = halo; c.fillRect(0, 0, w, hz);
      c.save(); c.translate(cx, hz); c.scale(1, .045); const spill = c.createRadialGradient(0, 0, R * .5, 0, 0, R * 1.9); spill.addColorStop(0, '#fffdf0'); spill.addColorStop(.55, '#fffae4'); spill.addColorStop(1, '#ffedbb00'); c.fillStyle = spill; c.fillRect(-w, -R * 2, w * 2, R * 4); c.restore();
      c.save(); c.beginPath(); c.rect(0, 0, w, hz + 6); c.clip();
      // Billows: lumpy arcs of small puffs, a darker layer behind and brighter ones in front.
      const lump = a => .7 + .34 * Math.sin(a) ** 3 + .13 * Math.sin(a * 4.3 + .4) * Math.sin(a * 2.1) + .07 * Math.sin(a * 11 + 2) + .05 * Math.sin(a * 23 + 1) * Math.cos(a * 3);
      for (const [scale, size, col, edge] of [[1, .8, '#f3e2b0', '#ead8a4'], [.985, .85, '#fff3cc', '#fdeec2'], [.95, .95, '#fffbe6', '#fff8dc']]) {
        const q = rng(17);
        for (let i = 0; i < 210; i++) {
          const a = Math.PI * q(), d = R * scale * lump(a) * (.82 + .2 * q()), z = R * size * (.02 + .11 * q() ** 3);
          const x = cx + Math.cos(a) * d * 1.3, y = hz - Math.sin(a) * d, g2 = c.createRadialGradient(x - z * .3, y - z * .4, 0, x, y, z);
          g2.addColorStop(0, col); g2.addColorStop(.7, col); g2.addColorStop(1, edge); c.fillStyle = g2; c.beginPath(); c.arc(x, y, z, 0, 7); c.fill();
        }
        c.fillStyle = col; c.beginPath(); for (let j = 0; j <= 90; j++) { const a = j / 90 * Math.PI, d = R * scale * lump(a) * .94; c.lineTo(cx + Math.cos(a) * d * 1.3, hz - Math.sin(a) * d); } c.fill();
      }
      for (let i = 0; i < 16; i++) { // pieces thrown clear
        const a = [.62, .85, 2.35][i % 3] + (r() - .5) * .16, d = R * (.98 + r() * .1), z = R * (.02 + r() * .05); c.fillStyle = i % 2 ? '#fff6d8' : '#f0dba4'; c.globalAlpha = .55 + r() * .4; c.beginPath(); c.arc(cx + Math.cos(a) * d * 1.28, hz - Math.sin(a) * d, z, 0, 7); c.fill();
      }
      c.globalAlpha = 1;
      const core = c.createRadialGradient(cx, hz, 0, cx, hz, R); core.addColorStop(0, '#fffef6'); core.addColorStop(.6, '#fffdf0cc'); core.addColorStop(1, '#fffbe600'); c.fillStyle = core; c.fillRect(0, 0, w, hz);
      c.restore();
      for (let i = 0; i < 46; i++) { const x = cx + (r() - .5) * R * 2.9, y = hz - r() ** 2 * R * .12, z = 2 + r() * 7; c.fillStyle = r() < .5 ? '#6b5733' : '#a58a55'; c.globalAlpha = .75; c.beginPath(); c.moveTo(x - z, y + z * .5); c.lineTo(x - z * .3, y - z * .5); c.lineTo(x + z, y - z * .1); c.lineTo(x + z * .5, y + z * .6); c.fill(); }
      c.globalAlpha = 1;
    }
    const gr = rng(Math.round(k * 997) + 9); for (let i = 0; i < 1800; i++) { c.fillStyle = gr() < .5 ? '#0001' : '#fff2'; c.fillRect(gr() * w, gr() * h, 2, 2); }
    const v = c.createRadialGradient(w / 2, h / 2, h * .35, w / 2, h / 2, h * 1.15); v.addColorStop(0, '#2a1c0000'); v.addColorStop(1, '#2a1c0055'); c.fillStyle = v; c.fillRect(0, 0, w, h);
  },
};

// Final pass: shake with real motion blur, colour split and softness.
export const POST = {
  vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `varying vec2 v;uniform sampler2D pic,over;uniform vec4 A,B;uniform float margin,grade;uniform vec3 split;uniform float asp,soft;
  vec2 warp(vec2 p,vec4 m){p=p-.5;p.x*=asp;float s=sin(m.z),c=cos(m.z);p=mat2(c,-s,s,c)*p/m.w;p.x/=asp;return p+.5+m.xy;}
  vec3 one(vec2 p){vec4 o=texture2D(over,p)*step(abs(p.x-.5),.5)*step(abs(p.y-.5),.5);vec3 c=clamp(texture2D(pic,.5+(p-.5)/margin).rgb,0.,1.);c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));return mix(c,o.rgb,o.a);}
  vec3 pick(vec2 p){if(split.x==0.)return one(p);return vec3(one(p-vec2(split.x,0.)).r,one(p).g,one(p+vec2(split.x,0.)).b);}
  void main(){vec3 s=vec3(0.);
    bool still=A==B&&soft==0.;int n=still?1:20;
    for(int i=0;i<20;i++){if(i>=n)break;float k=(float(i)+.5)/20.,a=float(i)*2.4;s+=pick(warp(v+soft*sqrt(k)*vec2(cos(a)/asp,sin(a)),mix(A,B,still?1.:k)));}
    vec3 c=s/float(n);if(split.y>0.){float g=dot(c,vec3(.33));c=mix(c,mix(vec3(g),c,1.6)*.92,split.y);}
    if(grade>0.){vec3 b=vec3(0.);for(int i=0;i<12;i++){float a=float(i)*2.4,d=.006+.0022*float(i);b+=clamp(texture2D(pic,v+d*vec2(cos(a)/asp,sin(a))).rgb-.8,0.,1.);}
    float g=dot(c,vec3(.3,.59,.11));vec2 q=v-.5;vec3 e=clamp(mix(vec3(g),c,1.16)+min(b,vec3(4.))*.07,0.,1.);e=mix(e,e*e*(3.-2.*e),.35)*(1.-dot(q,q)*.75);c=mix(c,e,grade);vec4 o=texture2D(over,v);c=mix(c,o.rgb,o.a);}
    gl_FragColor=vec4(c,1.);}`,
};
