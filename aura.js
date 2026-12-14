/* Presence — Prism Watercolour Aura (WebGL), 4-Dimension Shape Canvas, & Web Audio Guide */
(() => {
  'use strict';

  const DIMENSIONS = {
    earth: { key: 'body',      name: 'Body & Weight',          short: 'Body',       el: 'Earth', hex: '#E6AE33', rgb: [230, 174, 51], idx: 2 },
    air:   { key: 'breath',    name: 'Breath & Composure',     short: 'Breath',     el: 'Air',   hex: '#63B884', rgb: [128, 204, 153], idx: 3 },
    fire:  { key: 'voice',     name: 'Voice & Resonance',      short: 'Voice',      el: 'Fire',  hex: '#F2614D', rgb: [242, 97, 77],  idx: 0 },
    water: { key: 'attention', name: 'Attention & Connection', short: 'Connection', el: 'Water', hex: '#3866DB', rgb: [56, 102, 219], idx: 1 }
  };

  /* ---------- WebGL Watercolour Aura ---------- */
  const cv = document.createElement('canvas');
  cv.id = 'auraCanvas';
  cv.setAttribute('aria-hidden', 'true');

  const T = { w: [0.25, 0.25, 0.25, 0.25], dark: 0, ring: 1, sat: 0.45, spread: 1, dim: 1, rate: 6 };
  const L = { w: T.w.slice(), dark: 0, ring: 1, sat: 0.45, spread: 1, dim: 1 };
  let gl = null, U = {}, slot = null, t = 40, clock = 40, last = 0, ok = false;
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  try {
    gl = cv.getContext('webgl', {
      antialias: false,
      premultipliedAlpha: false,
      alpha: true,
      preserveDrawingBuffer: true
    });
  } catch (e) {
    gl = null;
  }

  const fragSrc = `precision highp float;
uniform vec2 uRes;
uniform float uT, uDark, uRing, uSat, uSpread, uDim;
uniform vec4 uW;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),u.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),u.x),u.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int k=0;k<5;k++){v+=a*n(p);p=p*2.03+vec2(17.1,9.7);a*=.5;}return v;}
void main(){
  float F=uW.x, Wa=uW.y, E=uW.z, A=uW.w;
  vec2 p=(gl_FragCoord.xy-.5*uRes)/min(uRes.x,uRes.y)*2.3;
  float t=uT;
  float br=1.+(.035+.12*A)*sin(t*6.28318/10.);
  vec2 q=p/(br*uSpread);
  vec2 adv=vec2(.06*Wa*t,-.28*F*t+.05*E*t);
  vec2 w1=vec2(fbm(q*1.1+adv+vec2(0.,t*.03)),fbm(q*1.1+adv+vec2(5.2,1.3)-t*.03));
  float fq=1.5+1.35*F-.38*A;
  vec2 w2=vec2(fbm(q*fq+3.*w1+adv+vec2(1.7,9.2)),fbm(q*fq+3.*w1+adv+vec2(8.3,2.8)));
  float warp=.30+.28*F+.22*A-.14*E;
  vec2 wq=q+warp*(w2-.5);
  wq.y-=F*.28*(w2.y-.35)*smoothstep(-.4,.9,q.y);
  wq.y+=E*.06;
  float d=length(wq)+.14*(fbm(q*1.3+vec2(t*.02,3.1))-.5);
  d+=Wa*.022*sin(d*20.-t*1.4);
  float r=.62+.12*A, wd=.30+.18*A;
  float ringM=smoothstep(r-wd,r-wd*.3,d)*(1.-smoothstep(r+wd*.15,r+wd*(1.+.6*A),d));
  float fieldM=1.-smoothstep(.45,1.08+.2*A,d);
  float m=mix(fieldM,ringM,uRing);
  float wisp=fbm(vec2(wq.x*1.6,wq.y*4.)+vec2(t*.06,0.));
  m*=mix(1.,.45+.9*wisp,A);
  float a=atan(wq.y,wq.x)+t*.06+4.6*(w2.x-.5)+2.2*(fbm(q*.8+w1+vec2(t*.015,7.7))-.5);
  vec4 c=vec4(.5+.5*cos(a),.5+.5*cos(a-1.5708),.5+.5*cos(a-3.1416),.5+.5*cos(a-4.7124));
  c=(.15+.85*pow(c,vec4(3.)))*pow(uW,vec4(1.45));
  c/=(c.x+c.y+c.z+c.w+1e-3);
  float gr=fbm(q*16.+w1*4.);
  float den=clamp(m,0.,1.)*(.72+(.45+.5*E)*gr);
  den*=1.+F*.32*(n(q*5.+vec2(0.,-t*1.6))-.5);
  float edge=smoothstep(.04,.3,m)*(1.-smoothstep(.3,.7,m));
  den=clamp((den+edge*(.3+.2*Wa))*(1.-.40*A+.12*E),0.,1.);
  vec3 pig=vec3(.95,.38,.30)*c.x+vec3(.22,.40,.86)*c.y+vec3(.90,.68,.20)*c.z+vec3(.50,.80,.60)*c.w;
  vec3 pigN=vec3(1.,.50,.40)*c.x+vec3(.38,.55,1.)*c.y+vec3(1.,.80,.35)*c.z+vec3(.60,.95,.72)*c.w;
  pig=mix(vec3(.48,.46,.43),pig,uSat);
  pigN=mix(vec3(.70,.70,.72),pigN,uSat);
  vec3 col=mix(pig,pigN,uDark);
  float al=den*mix(.92,.84,uDark)*mix(.52,1.,uSat)*uDim;
  al+=(h(gl_FragCoord.xy+fract(t))-.5)*.03*step(.02,al);
  gl_FragColor=vec4(col,clamp(al,0.,1.));
}`;

  if (gl) {
    try {
      const compile = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        return s;
      };
      const prog = gl.createProgram();
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fragSrc));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('WebGL link failed');
      gl.useProgram(prog);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, 'a');
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      for (const k of ['uRes', 'uT', 'uDark', 'uRing', 'uSat', 'uSpread', 'uDim', 'uW']) {
        U[k] = gl.getUniformLocation(prog, k);
      }
      gl.clearColor(0, 0, 0, 0);
      ok = true;
    } catch (e) {
      ok = false;
    }
  }

  function fallbackCSS() {
    const cols = ['#F2614D', '#3866DB', '#E6AE33', '#80CC99'];
    const order = [0, 1, 2, 3].sort((a, b) => T.w[b] - T.w[a]);
    const a1 = Math.round((0.35 + 0.45 * T.sat) * 255).toString(16).padStart(2, '0');
    const a2 = Math.round((0.25 + 0.35 * T.sat) * 255).toString(16).padStart(2, '0');
    return `radial-gradient(circle at 42% 40%, ${cols[order[0]]}${a1} 0%, transparent 62%), radial-gradient(circle at 62% 60%, ${cols[order[1]]}${a2} 0%, transparent 64%)`;
  }

  function resize() {
    if (!ok || !slot) return;
    const r = slot.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.6);
    const w = Math.max(1, Math.round(r.width * dpr));
    const h = Math.max(1, Math.round(r.height * dpr));
    if (cv.width !== w || cv.height !== h) {
      cv.width = w;
      cv.height = h;
      gl.viewport(0, 0, w, h);
    }
  }

  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;

  function frame(now) {
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    const k = 1 - Math.pow(0.12, dt);
    const k2 = 1 - Math.pow(0.35, dt);
    for (let i = 0; i < 4; i++) L.w[i] += (T.w[i] - L.w[i]) * k;
    L.dark += (T.dark - L.dark) * k2;
    L.ring += (T.ring - L.ring) * k;
    L.sat += (T.sat - L.sat) * k * 0.7;
    L.spread += (T.spread - L.spread) * k * 0.6;
    L.dim += (T.dim - L.dim) * k2;
    if (!document.hidden) {
      clock += dt * (T.rate / 6);
      if (!reduceMotion) t = clock;
    }
    if (ok && slot && slot.isConnected && !document.hidden) {
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(U.uRes, cv.width, cv.height);
      gl.uniform1f(U.uT, t);
      gl.uniform1f(U.uDark, L.dark);
      gl.uniform1f(U.uRing, L.ring);
      gl.uniform1f(U.uSat, L.sat);
      gl.uniform1f(U.uSpread, L.spread);
      gl.uniform1f(U.uDim, L.dim);
      gl.uniform4f(U.uW, L.w[0], L.w[1], L.w[2], L.w[3]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  const Aura = {
    set(opts) {
      Object.assign(T, opts);
      if (!ok && slot) slot.style.background = fallbackCSS();
    },
    weightsFromScores(scores) {
      const f = Math.max(0.15, scores?.voice ?? 0.5);
      const wa = Math.max(0.15, scores?.attention ?? 0.5);
      const e = Math.max(0.15, scores?.body ?? 0.5);
      const a = Math.max(0.15, scores?.breath ?? 0.5);
      const sum = f + wa + e + a;
      return [f / sum, wa / sum, e / sum, a / sum];
    },
    focusElement(elKey) {
      const map = { fire: 0, water: 1, earth: 2, air: 3, voice: 0, attention: 1, body: 2, breath: 3 };
      const idx = map[elKey] ?? 2;
      const w = [0.09, 0.09, 0.09, 0.09];
      w[idx] = 0.73;
      return w;
    },
    mount(el) {
      if (slot && ro) ro.unobserve(slot);
      slot = el;
      if (!el) return;
      if (ok) {
        el.prepend(cv);
        if (ro) ro.observe(el);
        resize();
      } else {
        el.style.background = fallbackCSS();
      }
    },
    breathPhase(cycleSec = 10) {
      const pos = (clock % cycleSec) / cycleSec;
      return pos < 0.42 ? 'in' : 'out';
    }
  };

  /* ---------- 4-Dimension Watercolour Compass Shape Canvas ---------- */
  function drawSmoothClosed(ctx, pts, strokeColor, width, dashed) {
    ctx.save();
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = width;
    ctx.globalAlpha = dashed ? 0.85 : 0.52;
    if (dashed) ctx.setLineDash([5, 4]);
    ctx.beginPath();
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n];
      const p1 = pts[i];
      const p2 = pts[(i + 1) % n];
      const p3 = pts[(i + 2) % n];
      if (i === 0) ctx.moveTo(p1.x, p1.y);
      const cp1x = p1.x + (p2.x - p0.x) / 5.2;
      const cp1y = p1.y + (p2.y - p0.y) / 5.2;
      const cp2x = p2.x - (p3.x - p1.x) / 5.2;
      const cp2y = p2.y - (p3.y - p1.y) / 5.2;
      ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2.x, p2.y);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  function drawCompass(canvas, scores, targetScores = null) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = canvas.clientWidth || 300;
    const cssH = Math.round(cssW * 0.84);
    canvas.width = cssW * dpr;
    canvas.height = cssH * dpr;
    canvas.style.height = cssH + 'px';
    ctx.scale(dpr, dpr);

    const cs = getComputedStyle(document.documentElement);
    const ink = cs.getPropertyValue('--ink').trim() || '#1E1D1B';
    const muted = cs.getPropertyValue('--muted').trim() || '#55514A';
    const line = cs.getPropertyValue('--line').trim() || '#D6CFC2';

    ctx.clearRect(0, 0, cssW, cssH);
    const cx = cssW / 2;
    const cy = cssH / 2;
    const maxR = Math.min(cssW, cssH) * 0.31;

    // Guide rings & axes
    ctx.save();
    ctx.strokeStyle = line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, maxR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, maxR * 0.52, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - maxR * 1.08, cy);
    ctx.lineTo(cx + maxR * 1.08, cy);
    ctx.moveTo(cx, cy - maxR * 1.08);
    ctx.lineTo(cx, cy + maxR * 1.08);
    ctx.stroke();
    ctx.restore();

    const dirs = [
      { key: 'breath',    dx: 0,  dy: -1, col: DIMENSIONS.air.rgb,   label: 'Breath & composure' },
      { key: 'voice',     dx: 1,  dy: 0,  col: DIMENSIONS.fire.rgb,  label: 'Voice' },
      { key: 'body',      dx: 0,  dy: 1,  col: DIMENSIONS.earth.rgb, label: 'Body & weight' },
      { key: 'attention', dx: -1, dy: 0,  col: DIMENSIONS.water.rgb, label: 'Connection' }
    ];

    // Watercolour pigment blooms
    for (const d of dirs) {
      const v = Math.max(0.2, Math.min(0.98, scores?.[d.key] ?? 0.5));
      const dist = maxR * (0.28 + 0.56 * v);
      const bx = cx + d.dx * dist * 0.55;
      const by = cy + d.dy * dist * 0.55;
      const rad = maxR * (0.34 + 0.54 * v);
      const grad = ctx.createRadialGradient(bx, by, rad * 0.08, bx, by, rad);
      const alpha = (0.26 + 0.36 * v).toFixed(2);
      grad.addColorStop(0, `rgba(${d.col[0]}, ${d.col[1]}, ${d.col[2]}, ${alpha})`);
      grad.addColorStop(0.55, `rgba(${d.col[0]}, ${d.col[1]}, ${d.col[2]}, ${(alpha * 0.54).toFixed(2)})`);
      grad.addColorStop(1, `rgba(${d.col[0]}, ${d.col[1]}, ${d.col[2]}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(bx, by, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    const pts = dirs.map(d => {
      const v = Math.max(0.2, Math.min(0.98, scores?.[d.key] ?? 0.5));
      return { x: cx + d.dx * maxR * v, y: cy + d.dy * maxR * v };
    });
    drawSmoothClosed(ctx, pts, ink, 1.7, false);

    if (targetScores) {
      const tPts = dirs.map(d => {
        const v = Math.max(0.2, Math.min(0.98, targetScores?.[d.key] ?? 0.5));
        return { x: cx + d.dx * maxR * v, y: cy + d.dy * maxR * v };
      });
      drawSmoothClosed(ctx, tPts, ink, 1.8, true);
    }

    for (let i = 0; i < dirs.length; i++) {
      const d = dirs[i];
      const p = pts[i];
      ctx.save();
      ctx.fillStyle = `rgb(${d.col[0]}, ${d.col[1]}, ${d.col[2]})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.fillStyle = muted;
      ctx.font = "500 12.5px 'Hanken Grotesk', system-ui, sans-serif";
      if (d.dy === -1) {
        ctx.textAlign = 'center';
        ctx.fillText(d.label, cx, cy - maxR - 14);
      } else if (d.dy === 1) {
        ctx.textAlign = 'center';
        ctx.fillText(d.label, cx, cy + maxR + 22);
      } else if (d.dx === 1) {
        ctx.textAlign = 'left';
        ctx.fillText(d.label, cx + maxR + 10, cy + 4);
      } else {
        ctx.textAlign = 'right';
        ctx.fillText(d.label, cx - maxR - 10, cy + 4);
      }
      ctx.restore();
    }
  }

  /* ---------- Web Audio Soundscape, Breath Pacer & Spoken Voice ---------- */
  let actx = null;
  let wakeLock = null;
  let sysVoice = null;

  function pickVoice() {
    try {
      if (!('speechSynthesis' in window)) return;
      const vs = speechSynthesis.getVoices();
      sysVoice =
        vs.find(v => /en-(AU|GB)/i.test(v.lang) && /female|Karen|Serena|Kate|Moira|Sonia|Martha|Hazel/i.test(v.name)) ||
        vs.find(v => /en-(AU|GB)/i.test(v.lang)) ||
        vs.find(v => /^en/i.test(v.lang)) ||
        null;
    } catch (e) {}
  }
  try {
    pickVoice();
    if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = pickVoice;
  } catch (e) {}

  function unlockAudio() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!actx && AC) actx = new AC();
      if (actx && actx.state === 'suspended') actx.resume();
    } catch (e) {}
    try {
      if ('speechSynthesis' in window) {
        const u = new SpeechSynthesisUtterance(' ');
        u.volume = 0;
        speechSynthesis.speak(u);
      }
    } catch (e) {}
  }

  function tone(f1, f2, dur, gain = 0.045) {
    if (!actx) return;
    try {
      const t0 = actx.currentTime;
      const o = actx.createOscillator();
      const g = actx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f1, t0);
      o.frequency.linearRampToValueAtTime(f2, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain, t0 + Math.min(0.35, dur * 0.3));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g);
      g.connect(actx.destination);
      o.start(t0);
      o.stop(t0 + dur + 0.05);
    } catch (e) {}
  }

  function chime() {
    unlockAudio();
    tone(528, 528, 2.0, 0.065);
    setTimeout(() => tone(792, 792, 2.2, 0.032), 170);
  }

  function breathTone(phase, polarity = 'release') {
    if (polarity === 'heat') {
      // Up-regulating brisk rib activation
      if (phase === 'in') tone(246, 370, 2.3, 0.04);
      else tone(370, 277, 2.3, 0.035);
    } else {
      // Down-regulating 4-in / 6-out calm pace
      if (phase === 'in') tone(220, 330, 4.0, 0.035);
      else tone(330, 196, 5.6, 0.03);
    }
  }

  function say(text, enabled = true, opts = {}) {
    if (!enabled || !text || !('speechSynthesis' in window)) return Promise.resolve();
    return new Promise(resolve => {
      try {
        speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.rate = opts.rate || 0.89;
        u.pitch = opts.pitch || 1.0;
        if (sysVoice) u.voice = sysVoice;
        const safety = setTimeout(resolve, 16000);
        u.onend = () => { clearTimeout(safety); resolve(); };
        u.onerror = () => { clearTimeout(safety); resolve(); };
        speechSynthesis.speak(u);
      } catch (e) {
        resolve();
      }
    });
  }

  function hush() {
    try {
      if ('speechSynthesis' in window) speechSynthesis.cancel();
    } catch (e) {}
  }

  async function keepAwake(on) {
    try {
      if (on && navigator.wakeLock && !wakeLock) {
        wakeLock = await navigator.wakeLock.request('screen');
        wakeLock.addEventListener('release', () => { wakeLock = null; });
      } else if (!on && wakeLock) {
        await wakeLock.release();
        wakeLock = null;
      }
    } catch (e) {}
  }

  function buzz(ms) {
    try {
      if (navigator.vibrate) navigator.vibrate(ms);
    } catch (e) {}
  }

  window.PresenceVisuals = { DIMENSIONS, Aura, drawCompass };
  window.PresenceSound = { unlockAudio, tone, chime, breathTone, say, hush, keepAwake, buzz };
})();
