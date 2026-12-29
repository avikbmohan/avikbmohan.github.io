/* The sides of the homepage on wide screens: five backdrops that fill the empty margins and move
   with the song that is playing. Every visit starts on the dot hills; the "Backdrop:" button beside
   the dark mode owl moves to the next, and the switch after it turns them on and off (remembered for later visits). A tablet held sideways has no margins, so there the backdrop fills the
   empty right side of the page instead (INSET) and fades out around the text. Nothing here loads or runs
   on other narrow screens.
   Each scene in `modes` builds its elements into `root` and returns a function that draws one
   frame from the time, the time step and the sound levels in A (each 0 to 1).
   sides-data.js (formulas, icons, map) is made by tools/sides_data.js. */
(function () {
  var MIN = 80;   // narrowest margin, in pixels, worth decorating (a window about 1,305 px wide)
  var scenes = [
    ['hills', 'Dot hills', [[3, 15], [6.6, 11.6], [10.2, 13.6], [13.8, 10], [17.4, 7.4], [21, 9.6], [3, 19.4], [6.6, 16.4], [10.2, 18], [13.8, 15], [17.4, 12.6], [21, 14.4], [10.2, 21.8], [13.8, 19.6], [17.4, 17.6], [21, 19]].map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="1.25"/>'; }).join('')],
    ['globe', 'Globe', '<g fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3.4 9H20.6M3.4 15H20.6"/></g>'],
    ['stairs', 'Staircase', '<path d="M12 2.2 20 6.8 12 11.4 4 6.8Z"/><path d="M3.4 8.1 11.2 12.6V21.6L3.4 17.1Z"/><path d="M20.6 8.1 12.8 12.6V21.6L20.6 17.1Z"/>'],
    ['hobbies', 'Hobbies', '<ellipse cx="5" cy="11.2" rx="2" ry="2.7"/><ellipse cx="9.3" cy="6.2" rx="2.1" ry="3"/><ellipse cx="14.7" cy="6.2" rx="2.1" ry="3"/><ellipse cx="19" cy="11.2" rx="2" ry="2.7"/><path d="M12 11.2c3 0 6 4 6 6.7 0 2-1.5 3-3.2 3-1.2 0-1.8-.5-2.8-.5s-1.6.5-2.8.5C7.5 20.9 6 19.9 6 17.9c0-2.7 3-6.7 6-6.7Z"/>'],
    ['math', 'Math', '<path d="M5 3H19V7.6H16.6V5.6H9.3L14 12 9.3 18.4H16.6V16.2H19V21H5V18.8L10.3 12 5 5.2Z"/>']
  ];
  var D = null, calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var version = ((document.currentScript && document.currentScript.src) || '').split('?')[1];
  var root = null, mode = '', cur = null, M = 0, W = 0, H = 0, DPR = 1;
  var INSET = false, X0 = 0, blocks = [];   // tablets held sideways: where the empty side starts, and what is in the way

  /* ---- Sound ---- */
  var NB = 24, an = null, fft = null, wave = null;
  var A = { on: 0, bands: new Float32Array(NB), bass: 0, kick: 0, kicks: [], ones: [], one: 0, step: 0, at: -9, pace: 2, loud: 0, wave: new Float32Array(128) };
  var peak = new Float32Array(NB).fill(60), slow = 0, lastKick = -9;
  // theme.js hands over each song here; volume is applied after this point, so quiet music still moves things
  window.sidesTap = function (ctx, src) {
    if (!an) { an = ctx.createAnalyser(); an.fftSize = 4096; an.smoothingTimeConstant = 0.5; fft = new Uint8Array(an.frequencyBinCount); wave = new Uint8Array(an.fftSize); }
    src.connect(an); song = src.mediaElement || null; heard = -1;
  };
  // The count. sides-data.js holds the tempo and the first "1" of every song (worked out ahead of time
  // from the low end), so moves land on the beat however loud or quiet the song is at that point.
  var song = null, heard = -1, half = null, pace = 2;   // pace: beats a second
  function count(dt) {
    var name = song && (/([^\/]+)\.mp3/.exec(song.src) || [])[1], g = name && D.beats[name];
    if (!g) return null;
    var now = song.currentTime - (an.context.outputLatency || 0);
    heard = heard < 0 || Math.abs(now - heard - dt) > 0.12 ? now : heard + dt + (now - heard - dt) * 0.08;   // the player's clock ticks unevenly
    if (g[0]) { pace = g[0] / 60; return (heard - g[1]) * pace; }
    var i = 1; while (i < g.length - 2 && heard > g[i + 1]) i++;   // songs whose tempo drifts: the time of every 16th beat
    pace = 16 / (g[i + 1] - g[i]);
    return ((i - 1) + (heard - g[i]) / (g[i + 1] - g[i])) * 16;
  }
  function musicOn() { var b = document.querySelector('.vibes'); return !!(an && b && b.getAttribute('aria-pressed') === 'true'); }
  function listen(t, dt) {
    var playing = musicOn();
    A.on += ((playing ? 1 : 0) - A.on) * Math.min(1, dt * 3);
    if (!playing && A.on < 0.003) A.on = 0;
    if (an && playing) { an.getByteFrequencyData(fft); an.getByteTimeDomainData(wave); }
    var hz = an ? an.context.sampleRate / an.fftSize : 1, bass = 0;
    for (var i = 0; i < NB; i++) {
      var v = 0;
      if (playing) {
        var lo = Math.floor(40 * Math.pow(300, i / NB) / hz), hi = Math.max(lo + 1, Math.floor(40 * Math.pow(300, (i + 1) / NB) / hz));
        for (var k = lo; k < hi; k++) v = Math.max(v, fft[k]);
        peak[i] = Math.max(v, 60, peak[i] - dt * 6);
        v = Math.pow(v / peak[i], 2.6);
      }
      A.bands[i] += (v - A.bands[i]) * Math.min(1, dt * (v > A.bands[i] ? 22 : 6));
      if (i < 5) bass += v / 5;
    }
    A.bass += (bass - A.bass) * Math.min(1, dt * 14);
    var loud = 0; for (i = 0; i < NB; i++) loud += A.bands[i] / NB;
    A.loud += (Math.min(1, loud * 2.2) - A.loud) * Math.min(1, dt * 1.5);
    var beats = playing ? count(dt) : null, hit, first;
    if (beats != null) {
      var due = beats / 2 + 0.03 * pace / 2;   // a dance move starts a hair early, so it reads as on the beat
      A.pace = pace; A.step = Math.floor(due); A.at = t - (due - A.step) * 2 / pace;   // even on every 1, odd on every 3
      var h = Math.floor(beats / 2); hit = half != null && h !== half && loud > 0.04; first = h % 2 === 0; half = h;
    } else {                                   // a song without a count: listen for the kick
      hit = playing && bass > slow * 1.18 + 0.06 && t - lastKick > 0.24; if (hit) { A.step++; A.at = t; } first = A.step % 2 === 0;
    }
    if (hit) { lastKick = t; A.kick = 1; A.beat = (A.beat || 0) + 1; A.kicks.push(t); if (A.kicks.length > 6) A.kicks.shift(); if (first) { A.ones.push(t); if (A.ones.length > 3) A.ones.shift(); } }
    slow += (bass - slow) * Math.min(1, dt * 5);
    A.kick *= Math.exp(-dt * 5);
    var since = A.ones.length ? t - A.ones[A.ones.length - 1] : 9;   // jumps to 1 on every 1, gone before the 3
    A.one = (1 - Math.exp(-since * 40)) * Math.exp(-since * 4) * 1.35 * A.on;
    for (i = 0; i < 128; i++) A.wave[i] += ((an && playing ? wave[i * 12] / 128 - 1 : 0) - A.wave[i]) * Math.min(1, dt * 18);
  }

  /* ---- Colors, read from the current theme ---- */
  var C = {}, probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), colorAt = -1;
  function rgb(s) { probe.clearRect(0, 0, 1, 1); probe.fillStyle = s; probe.fillRect(0, 0, 1, 1); var d = probe.getImageData(0, 0, 1, 1).data; return [d[0] / 255, d[1] / 255, d[2] / 255]; }
  function colors(t) {
    if (t - colorAt < 0.12 && C.bg) return;
    colorAt = t; C.moved = false; var s = getComputedStyle(document.documentElement);
    ['bg', 'fg', 'st0', 'st1', 'st2'].forEach(function (k) { var c = rgb(s.getPropertyValue('--' + k).trim()); if (!C[k]) C[k] = c; else C[k] = C[k].map(function (v, i) { if (Math.abs(c[i] - v) < 0.004) return c[i]; C.moved = true; return v + (c[i] - v) * 0.4; }); });
    C.dark = C.bg[0] + C.bg[1] + C.bg[2] < 1.2;
  }
  function mix(a, b, k) { return 'rgb(' + [0, 1, 2].map(function (i) { return Math.round(255 * (a[i] + (b[i] - a[i]) * k)); }) + ')'; }
  function smooth(a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }
  function rnd(n) { var x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); }
  // 0 beside the text, 1 at the screen edge
  function out(x) { if (INSET) return (x - X0) / M; var d = x < W / 2 ? M - x : x - (W - M); return d / M; }

  function canvas(kind) {
    var c = document.createElement('canvas'); c.width = W * DPR; c.height = H * DPR; root.appendChild(c); return c.getContext(kind, kind === 'webgl' ? { antialias: false } : undefined);
  }

  /* ---- Round dots, thousands of them (WebGL). Each: x, y, diameter, opacity, tone (0 light, 1 accent, 2 deep) ---- */
  function dots(max) {
    var gl = canvas('webgl'); if (!gl) throw new Error('no WebGL');
    var buf = new Float32Array(max * 5), n = 0;
    function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
    var p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec3 a;attribute vec2 b;uniform vec3 r;uniform vec3 c0,c1,c2;varying vec4 v;varying float s;void main(){gl_Position=vec4(a.x/r.x*2.-1.,1.-a.y/r.y*2.,0.,1.);s=a.z*r.z;gl_PointSize=s+2.;vec3 c=b.y<1.?mix(c0,c1,b.y):mix(c1,c2,b.y-1.);v=vec4(c,b.x);}'));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, 'precision mediump float;varying vec4 v;varying float s;void main(){float d=length(gl_PointCoord-.5)*(s+2.);float k=clamp(s*.5-d+.5,0.,1.)*v.a;gl_FragColor=vec4(v.rgb*k,k);}'));
    gl.linkProgram(p); gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.DYNAMIC_DRAW);
    var la = gl.getAttribLocation(p, 'a'), lb = gl.getAttribLocation(p, 'b');
    gl.enableVertexAttribArray(la); gl.enableVertexAttribArray(lb);
    gl.vertexAttribPointer(la, 3, gl.FLOAT, false, 20, 0); gl.vertexAttribPointer(lb, 2, gl.FLOAT, false, 20, 12);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    function u(k) { return gl.getUniformLocation(p, k); }
    var ur = u('r'), u0 = u('c0'), u1 = u('c1'), u2 = u('c2');
    return {
      clear: function () { n = 0; },
      add: function (x, y, d, a, tone) { if (n >= max || a <= 0.01 || d <= 0.1) return; var i = n++ * 5; buf[i] = x; buf[i + 1] = y; buf[i + 2] = d; buf[i + 3] = a; buf[i + 4] = tone; },
      draw: function () {
        gl.viewport(0, 0, W * DPR, H * DPR); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform3f(ur, W, H, DPR); gl.uniform3fv(u0, C.st0); gl.uniform3fv(u1, C.st1); gl.uniform3fv(u2, C.st2);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf.subarray(0, n * 5)); gl.drawArrays(gl.POINTS, 0, n);
      },
      kill: function () { var e = gl.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); }
    };
  }

  var modes = {};
  // Move an item down if it would sit on one of the black section rules
  var rules = [];
  function findRules() { rules = Array.from(document.querySelectorAll('.block, .foot')).map(function (e) { return e.getBoundingClientRect().top + window.scrollY; }); }
  function clear(y, h) { rules.forEach(function (r) { if (y < r + 22 && y + h > r - 18) y = r + 26; }); return y; }

  // Everything the icons and figures have to keep clear of on a sideways tablet, in page coordinates
  function findBlocks() {
    blocks = []; if (!INSET) return;
    function add(e, pad, below) { var b = e.getBoundingClientRect(), y = window.scrollY; if (b.width) blocks.push([b.left - pad, b.top + y - pad, b.right + pad, b.bottom + y + (below || pad)]); }
    document.querySelectorAll('.site-name, .site-nav, .hero-text, .hero .art, .block .wrap > .label, .block h2, .prose, .about-art, .feature > *, .contact-list, .foot').forEach(function (e) { add(e, 16, e.className === 'contact-list' && 60); });
    rules.forEach(function (y) { blocks.push([0, y - 14, W, y + 18]); });
  }
  function blocked(l, t, r, b) { return blocks.some(function (q) { return l < q[2] && r > q[0] && t < q[3] && b > q[1]; }); }

  /* ---- Staircase equalizer: the dot's cubes, stacked in columns ---- */
  modes.stairs = function () {
    var g = canvas('2d'), s = Math.max(22, Math.min(32, M / 22)), hw = s, qh = s * 0.5774, body = s * 1.733, rowH = s * 2.3107;
    var cols = Math.ceil((M - 30) / (2 * s)), rows = Math.ceil(H / rowH) + 1, hs = new Float32Array(cols * 2), up = [], SLOPE = 0.77;
    function cube(x, y, a, c) {
      g.globalAlpha = a;
      function poly(col, p) { g.fillStyle = g.strokeStyle = col; g.lineWidth = 0.6; g.beginPath(); g.moveTo(p[0], p[1]); for (var i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fill(); g.stroke(); }
      poly(c[0], [x, y, x + hw, y + qh, x, y + 2 * qh, x - hw, y + qh]);
      poly(c[1], [x - hw, y + qh, x, y + 2 * qh, x, y + 2 * qh + body, x - hw, y + qh + body]);
      poly(c[2], [x + hw, y + qh, x, y + 2 * qh, x, y + 2 * qh + body, x + hw, y + qh + body]);
    }
    return function (t, dt, A) {
      g.setTransform(DPR, 0, 0, DPR, 0, 0); g.clearRect(0, 0, W, H);
      var k = (C.dark ? 0.38 : 0.36) + 0.26 * A.on, c = [mix(C.bg, C.st0, k + 0.1), mix(C.bg, C.st1, k), mix(C.bg, C.st2, k)];
      for (var i = 0; i < cols; i++) up[i] = 0.6 + rows * (0.9 - 0.68 * i / cols) * A.bands[Math.min(NB - 1, Math.floor(i / cols * (NB - 5)))] * 0.95;
      // A tall column lifts the ones around it: steep beside the peak and flatter farther out, between a hill and a spike
      for (i = 1; i < cols; i++) up[i] = Math.max(up[i], up[i - 1] * SLOPE);
      for (i = cols - 2; i >= 0; i--) up[i] = Math.max(up[i], up[i + 1] * SLOPE);
      for (var side = INSET ? 1 : 0; side < 2; side++) {
        for (i = 0; i < cols; i++) {
          var e = 1 - i / cols, idle = Math.max(0, Math.floor(rows * 0.62 * Math.pow(e, 1.35)) + (rnd(i + side * 40) > 0.6 ? 1 : 0));
          var want = idle * (1 - A.on) + A.on * up[i], q = side * cols + i;
          hs[q] += (want - hs[q]) * Math.min(1, dt * (dt > 1 ? 1 : 16));
        }
        // back rows first, so nearer cubes overlap the ones behind
        for (var r = rows; r >= 0; r--) for (i = 0; i < cols; i++) {
          var f = Math.min(1, hs[side * cols + i] - r); if (f <= 0.02) continue;
          var x = s + i * 2 * s - (r % 2 ? s : 0); if (side) x = W - x;
          cube(x, H - (r + 1) * rowH + (1 - f) * rowH * 0.8, f, c);
        }
      }
      g.globalAlpha = 1;
    };
  };

  /* ---- Dot hills ---- */
  // The music moves the whole landscape as one surface: the lows make long swells, the middle shorter
  // waves and the highs a fine ripple, all added together, and each kick sends a soft crest rolling
  // away from the viewer. No patch of ground belongs to a frequency, so nothing pops up on its own.
  modes.hills = function () {
    var P = dots(60000), NX = 210, NZ = 150, STEP = 0.075, NEAR = 0.82, seed = [];
    for (var i = 0; i < NX * NZ * 2; i++) seed.push([rnd(i) - 0.5, rnd(i + 0.37) - 0.5, rnd(i + 0.71)]);
    var travel = 0, first = [0, 0, 0], level = [0, 0, 0];   // sound levels, smoothed twice so they glide
    function avg(A, from, to) { var v = 0; for (var i = from; i < to; i++) v += A.bands[i]; return v / (to - from); }
    var f = function (t, dt, A) {
      var now = [avg(A, 0, 6), avg(A, 6, 15), avg(A, 15, NB)], ease = 1 - Math.exp(-dt * 7);
      for (var q = 0; q < 3; q++) { first[q] += (now[q] * A.on - first[q]) * ease; level[q] += (first[q] - level[q]) * ease; }
      travel += Math.min(dt, 0.05) * (0.12 + 0.35 * A.on + 0.35 * level[0]); if (travel > 1e4) travel = 0;
      P.clear(); var hor = H * 0.36, foc = H * 0.95, base = Math.floor(travel * 0.45 / STEP), fz = travel * 0.45 / STEP - base;
      // layer 0 is the landscape; layer 1 adds rows close to the viewer, where they spread apart
      for (var layer = 0; layer < 2; layer++) for (var j = layer ? 24 : NZ - 1; j >= -4; j--) {
        var row = (((j + base) % NZ + NZ) % NZ + layer * NZ) * NX;
        for (var i = 0; i < NX; i++) {
          var sd = seed[row + i], z = 1.1 + (j - fz + sd[1] + layer * 0.5) * STEP; if (z < NEAR) continue;
          var gx = (i + 0.5 + sd[0] * 1.2) / NX * 2 - 1, wx = gx * z * W / H * 0.62, wz = z + travel * 0.45;
          var px = W / 2 + wx / z * foc, o = out(px); if (o < 0) continue;
          var valley = smooth(0.2, 2.6, Math.abs(wx)), tall = 0.35 + 0.65 * valley;
          var h = (0.3 + 0.34 * Math.sin(wx * 1.25 + wz * 0.6) + 0.24 * Math.sin(wz * 1.35 - wx * 0.5) + 0.12 * Math.sin(wx * 3.1 + wz * 2.2)) * (0.35 + valley);
          var lift = 0;
          if (A.on) {
            lift = 0.30 * level[0] * Math.sin(wx * 0.9 + wz * 1.1 - t * 1.7) + 0.15 * level[1] * Math.sin(wx * 2 - wz * 1.6 + t * 2.3) + 0.045 * level[2] * Math.sin(wx * 4.6 + wz * 3.1 - t * 3.6);
            for (q = 0; q < A.kicks.length; q++) { var age = t - A.kicks[q]; if (age < 3) { var w = z + 0.12 * Math.sin(wx * 1.3) + 0.6 - age * 3.4; lift += 0.13 * A.on * Math.exp(-w * w * 2.2) * (1 - age / 3); } }
            lift *= tall;
          }
          // The ground levels out toward the viewer, so it always runs down past the bottom of the window
          var k = smooth(0.8, 2.7, z); h = (h + lift) * k + (0.1 + 0.08 * Math.sin(wx * 1.6 + wz) + lift * 0.35) * (1 - k);
          var py = hor + (0.78 - h) / z * foc; if (py > H + 5 || py < 0) continue;
          var far = 1 - smooth(6, 12.2, z), crest = Math.max(0, lift);
          P.add(px, py + (sd[2] - 0.5) * 3, Math.max(1.5, (4.6 + sd[2] * 2.6) / Math.pow(z, 0.72)) * (1 + 0.9 * crest), smooth(0, 0.38, o) * (0.28 + 0.62 * far) * (0.55 + 0.45 * sd[2]) * (layer ? 1 - smooth(1.7, 2.9, z) : 1), Math.max(0, Math.min(2, 0.75 + h * 0.75 + crest * 0.8)));
        }
      }
      // a few loose dots above the hills
      for (i = 0; i < 150; i++) { var sx = rnd(i + 900) * W, sy = (rnd(i + 1900) * H * 0.55 + t * (3 + 6 * rnd(i)) * -1) % (H * 0.55); if (sy < 0) sy += H * 0.55; P.add(sx, sy, 2 + 2 * rnd(i + 5) + 2 * level[0] * rnd(i + 8), 0.45 * smooth(0, 0.4, out(sx)), 1); }
      P.draw();
    };
    f.kill = P.kill; return f;
  };

  /* ---- Globe with Avik's cities ---- */
  modes.globe = function () {
    var P = dots(50000), pts = [], bin = atob(D.land), ga = Math.PI * (3 - Math.sqrt(5));
    function vec(lon, lat) { lon *= Math.PI / 180; lat *= Math.PI / 180; return [Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)]; }
    for (var i = 0; i < D.landN; i++) if (bin.charCodeAt(i >> 3) >> (i & 7) & 1) { var y = 1 - 2 * (i + 0.5) / D.landN, r = Math.sqrt(1 - y * y), l = i * ga; pts.push([r * Math.sin(l) + (rnd(i) - 0.5) * 0.008, y + (rnd(i + 0.3) - 0.5) * 0.008, r * Math.cos(l), rnd(i + 0.6)]); }
    var city = { Austin: vec(-97.7, 30.3), NYC: vec(-74, 40.7), LA: vec(-118.2, 34), Miami: vec(-80.2, 25.8) };
    var arcs = ['NYC', 'LA', 'Miami'].map(function (n) { return [city.Austin, city[n]]; });
    var sv = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); sv.setAttribute('class', 'item'); sv.style.cssText = 'left:0;top:0;width:100%;height:100%;stroke-width:2.2'; root.appendChild(sv);
    sv.innerHTML = arcs.map(function () { return '<path/>'; }).join('') + Object.keys(city).map(function (n) { return '<g><circle r="5" class="fillst"/><circle r="10"/><text x="' + (n === 'Austin' ? (INSET ? -50 : -20) : n === 'LA' ? 4 : INSET && n === 'Miami' ? -44 : 16) + '" y="' + (n === 'Austin' ? (INSET ? 14 : 30) : n === 'LA' ? -18 : INSET && n === 'Miami' ? 28 : 5) + '" class="city">' + n + '</text></g>'; }).join('');
    var paths = sv.querySelectorAll('path'), marks = sv.querySelectorAll('g'), names = Object.keys(city);
    // The whole globe pulses once a measure, on the 1: a ring spreads out from Austin, and the dots, arcs and cities swell with it.
    // Two halves of the world: the Americas on the left with the four cities, the other half on the right
    return Object.assign(function (t, dt, A) {
      // In small margins each side shows a slice of a bigger globe, turned so the cities are in the slice
      var slim = M < 240, R = slim ? Math.min(M * 1.7, H * 0.5) : Math.min(M * 0.8, H * 0.56), cx = slim ? M * 1.05 - R : M * 0.3, home = city.Austin;
      var sides = [[cx, H * 0.5, slim ? 128 : 97, 0.42], [W - cx, H * 0.54, slim ? -48 : -62, 0.3]];
      // On a sideways tablet: one globe behind the dot, a good deal bigger, turned so the cities show beside it
      if (INSET) { R = Math.min(H * 0.5, M * 0.48); sides = [[X0 + M * 0.7, H * 0.5, 45, 0.42]]; }
      function view(q) {
        var yaw = (q[2] + 5 * Math.sin(t * 0.09)) * Math.PI / 180, ca = Math.cos(yaw), sa = Math.sin(yaw), ct = Math.cos(q[3]), st = Math.sin(q[3]);
        return function (v, up) { var x = v[0] * ca + v[2] * sa, z = -v[0] * sa + v[2] * ca; up = R * (up || 1); return [q[0] + x * up, q[1] - (v[1] * ct - z * st) * up, v[1] * st + z * ct]; };
      }
      var left = view(sides[0]), right = INSET ? null : view(sides[1]);
      P.clear();
      var share = Math.min(1, 0.12 + R * R / 2.4e5);   // fewer dots on a small globe, so it stays light
      for (var i = 0; i < pts.length; i++) {
        if (rnd(i + 0.9) > share) continue;
        var p = pts[i], lift = 0, glow = 0;
        if (A.on > 0.02) {
          var c = p[0] * home[0] + p[1] * home[1] + p[2] * home[2], ang = Math.acos(Math.max(-1, Math.min(1, c)));
          for (var q = 0; q < A.ones.length; q++) { var age = t - A.ones[q]; if (age < 3) { var w = ang - age * 1.1; glow += Math.exp(-w * w / 0.006) * (1 - age / 3); } }
          lift = A.one * 0.045 * p[3] + glow * 0.03 * A.on;
        }
        for (var k = 0; k < sides.length; k++) {
          var s = (k ? right : left)(p, 1 + lift); if (s[2] < 0) continue;
          P.add(s[0], s[1], (1.7 + 1.7 * p[3]) * (0.7 + 0.3 * s[2]) * (1 + glow * 0.9 * A.on), smooth(-0.02, 0.12, out(s[0])) * (0.5 + 0.45 * p[3]), Math.min(2, 0.6 + p[3] * 0.8 + glow * 0.6));
        }
      }
      // loose dots around each rim, thrown outward on the 1
      for (i = 0; i < 1800; i++) { var th = i / 900 * Math.PI * 2, g = sides[i % sides.length], rr = R * (1 + Math.pow(rnd(i), 3) * (0.08 + 0.2 * A.one)), x = g[0] + Math.cos(th) * rr; P.add(x, g[1] + Math.sin(th) * rr, 1.4 + 1.4 * rnd(i + 3), 0.55 * smooth(-0.02, 0.12, out(x)), 0.6); }
      P.draw();
      arcs.forEach(function (a, k) {
        var d = '';
        for (var j = 0; j <= 40; j++) { var u = j / 40, v = [0, 1, 2].map(function (m) { return a[0][m] * (1 - u) + a[1][m] * u; }), n = Math.hypot(v[0], v[1], v[2]), s = left([v[0] / n, v[1] / n, v[2] / n], 1 + (0.1 + 0.12 * A.one) * Math.sin(Math.PI * u)); d += (j ? 'L' : 'M') + s[0].toFixed(1) + ' ' + s[1].toFixed(1); }
        paths[k].setAttribute('d', d);
      });
      names.forEach(function (n, k) {
        var s = left(city[n]); marks[k].setAttribute('transform', 'translate(' + s[0].toFixed(1) + ' ' + s[1].toFixed(1) + ')');
        var ring = marks[k].children[1]; ring.setAttribute('r', 9 + (n === 'Austin' ? 13 : 8) * A.one); ring.style.opacity = 0.5;
      });
    }, { kill: P.kill });
  };

  /* ---- Dancing hobbies ---- */
  modes.hobbies = function () {
    root.classList.add('flow'); findRules(); findBlocks(); var full = document.querySelector('.foot').getBoundingClientRect().bottom + window.scrollY; root.style.height = full + 'px';
    var room = M - Math.max(4, Math.min(38, 4 + (M - 80) * 0.18));   // the icons stop here, short of the text
    var names = Object.keys(D.icons), items = [], seed = 0;
    function any(a, b) { return a + (b - a) * rnd(++seed); }   // the same scatter every time for the same window
    var SWING = [5, 16, 4, 8], WIDE = [1.1, 1, 1.18, 1];
    // How far an icon reaches past its own left and right edge at the far end of its dance
    function reach(size, tilt, kind) {
      var lo = 0, hi = 0, move = kind === 3 ? 15 * size / 120 : 0;
      [-1.25, 1.25].forEach(function (d) { [-0.42, 0.42].forEach(function (x) { [-0.72, 0.12].forEach(function (y) {
        var a = (tilt + d * SWING[kind]) * Math.PI / 180, X = 0.5 + x * WIDE[kind] * Math.cos(a) - y * Math.sin(a);
        lo = Math.min(lo, X * size - move); hi = Math.max(hi, (X - 1) * size + move);
      }); }); });
      return [-lo, hi];
    }
    /* A random scatter, not a pattern: icons of mixed sizes land anywhere that keeps a small gap to the others at the
       far end of the dance, then the widest empty spots are filled until none is large. u is the distance from the
       screen edge to an icon's middle, v from the top of the page. */
    var GAP = 24, HOLE = M < 240 ? 56 : 84, small = M < 240 ? 38 : 62, big = Math.min(150, room - 6);
    if (INSET) { GAP = 16; HOLE = 48; small = 42; big = 104; }
    (INSET ? [1] : [0, 1]).forEach(function (s) {
      var list = [];
      function apart(o, u, v, r, hop) {   // the space left between two icons when they come closest
        var y = v - o.v; y = y > 0 ? Math.max(0, y - hop) : Math.min(0, y + o.hop); return Math.hypot(u - o.u, y) - r - o.size / 2;
      }
      function put(size, u, v, loose) {
        var kind = Math.floor(any(0, 4)), tilt = any(-16, 16), far = reach(size, tilt, kind), hop = [38, 6, 8, 28][kind];
        while (size > 30 && size + far[0] + far[1] > room - 6) { size -= 2; far = reach(size, tilt, kind); }
        u = Math.max(5 + far[s] + size / 2, Math.min(room - far[1 - s] - size / 2, u));
        var up = size / 2 + hop + 12, down = size / 2 + 14;
        if (v < up || v + down > full - 16 || rules.some(function (y) { return v - up < y && v + down > y; })) return false;
        if (INSET && blocked(W - u - size / 2 - far[0], v - up, W - u + size / 2 + far[1], v + down)) return false;
        if (list.some(function (o) { return apart(o, u, v, size / 2, hop) < GAP + (loose + o.loose) / 2; })) return false;
        list.push({ u: u, v: v, size: size, tilt: tilt, kind: kind, hop: hop, loose: loose }); return true;
      }
      for (var i = 0; i < 500; i++) put(any(small, big), any(0, room), any(0, full), any(0, 90));
      var spots = []; for (i = 0; i < 1200; i++) { var at = [any(0, room), any(0, full)]; if (!INSET || !blocked(W - at[0] - 26, at[1] - 40, W - at[0] + 26, at[1] + 34)) spots.push(at); }
      for (var turn = 0; turn < 160; turn++) {
        var best = null, wide = HOLE;
        spots.forEach(function (p) { if (p.shut) return; var d = 1e9; list.forEach(function (o) { d = Math.min(d, Math.hypot(p[0] - o.u, p[1] - o.v) - o.size / 2); }); if (d > wide) { wide = d; best = p; } });
        if (!best) break;
        for (var k = 0, ok = false; k < 140 && !ok; k++) ok = put(any(small, k < 25 ? big : small + 14), best[0] + any(-1, 1) * k, best[1] + any(-1, 1) * k, 0);
        if (!ok) best.shut = true;
      }
      // Each icon is the picture whose nearest twin is farthest away
      list.sort(function (a, b) { return a.v - b.v; }).forEach(function (o, i) {
        var pick = 0, score = -1;
        names.forEach(function (_, n) { var d = 5000 + 400 * rnd(n * 3.7 + i + s * 50); list.forEach(function (q) { if (q.name === n) d = Math.min(d, Math.hypot(q.u - o.u, q.v - o.v)); }); if (d > score) { score = d; pick = n; } });
        o.name = pick;
        var e = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); e.setAttribute('viewBox', '0 0 24 24'); e.setAttribute('class', 'item');
        e.innerHTML = D.icons[names[pick]];
        e.style.cssText = 'left:' + ((s ? W - o.u : o.u) - o.size / 2).toFixed(1) + 'px;top:' + (o.v - o.size / 2).toFixed(1) + 'px;width:' + o.size.toFixed(1) + 'px;height:' + o.size.toFixed(1) + 'px;stroke-width:' + (2.6 * 24 / o.size).toFixed(3) + ';transform-origin:50% 80%;opacity:' + (0.9 - 0.4 * o.u / room).toFixed(2) + ';transform:rotate(' + o.tilt + 'deg)';
        root.appendChild(e); o.e = e; o.y = o.v - o.size / 2; o.side = rnd(i + 0.3) < 0.5 ? -1 : 1; items.push(o);
      });
    });
    // Everyone dances to the same count: a quick snap on the 1 and the 3, bigger on the 1, then settle and hold.
    return function (t, dt, A) {
      var top = window.scrollY - 200, bot = top + H + 400, go = A.on * (0.7 + 0.3 * A.loud);
      var s = Math.max(0, t - A.at), one = A.step % 2 ? 0.7 : 1, dir = A.step % 2 ? -1 : 1;
      var sway = dir * (1 - 2 * Math.exp(-15 * s) * Math.cos(20 * s));        // flips sides, runs a little past, springs back
      var pop = (1 - Math.exp(-60 * s)) * Math.exp(-6 * s) * 1.4 * one;       // up at once, then falls away
      var x = Math.min(1, s / 0.3), hop = 4 * Math.pow(x, 0.6) * (1 - Math.pow(x, 0.6)) * one;   // a jump, back down in 0.3 s
      var l = s - 0.28, land = l > 0 ? Math.min(1, l / 0.03) * Math.exp(-8 * l) * Math.cos(10 * l) * one : 0;   // squash as it lands
      items.forEach(function (o) {
        if (o.y < top || o.y > bot) return;
        var w = sway * o.side * go, p = pop * go, d = land * go;
        o.e.style.transform = o.kind === 0 ? 'translateY(' + (-36 * hop * go) + 'px) rotate(' + (o.tilt + 5 * w) + 'deg) scale(' + (1 + 0.12 * d) + ',' + (1 - 0.15 * d) + ')'
          : o.kind === 1 ? 'rotate(' + (o.tilt + 16 * w) + 'deg)'
          : o.kind === 2 ? 'rotate(' + (o.tilt + 4 * w) + 'deg) scale(' + (1 + 0.18 * p) + ',' + (1 - 0.16 * p) + ')'
          : 'translate(' + (12 * w * Math.min(1, o.size / 120)) + 'px,' + (-26 * p) + 'px) rotate(' + (o.tilt - 8 * w) + 'deg)';
      });
    };
  };

  /* ---- Live math ---- */
  modes.math = function () {
    root.classList.add('flow'); findRules(); findBlocks(); var full = document.querySelector('.foot').getBoundingClientRect().bottom + window.scrollY; root.style.height = full + 'px';
    var anim = [], nth = 0, maps = 0;
    function line(f, n, w) { var d = ''; for (var i = 0; i <= n; i++) d += (i ? 'L' : 'M') + (i / n * w).toFixed(1) + ' ' + f(i / n).toFixed(1); return d; }
    var axes = '<path class="soft" d="M0 130H280M0 130V0"/>';
    /* Gradient descent on contour maps. Every copy on the page has a surface of its own. Its point takes a step downhill
       on every 1 and 3, and once it has settled it starts again on the same surface from somewhere else.
       x runs from -0.78 to 0.78 and y from -0.5 to 0.5. */
    function well(x, y, a, b, w) { return Math.exp(-((x - a) * (x - a) + (y - b) * (y - b)) / w); }
    var LOSS = [
      function (x, y) { var u = x / 0.7, v = y / 0.45, c = v - 1.1 * u * u + 0.5; return 0.7 * c * c + 0.22 * (u - 0.45) * (u - 0.45) + 0.5 * u * u * u * u; },   // a banana
      function (x, y) { var a = x + 0.22 * Math.sin(5 * y + 0.6), b = y + 0.13 * Math.sin(5.2 * x); return 0.55 * a * a + 1.5 * b * b - 0.18 * well(x, y, -0.36, 0.2, 0.04) + 0.05 * well(x, y, 0.36, 0.1, 0.012); },   // a deep basin with a long bent arm
      function (x, y) { x *= 0.8; var r = 5 * Math.hypot(x, y), c = Math.cos(r), s = Math.sin(r), a = x * c + y * s, b = y * c - x * s; return 0.35 * (a - 0.17) * (a - 0.17) + 0.8 * b * b; },   // a spiral, lowest partway out on one arm
      function (x, y) { var q = 0.8 * x * x + y * y - 0.1; return 6 * q * q + 0.16 * x + 0.05 * y; },   // a moat around a hill
      function (x, y) { var a = x * 0.94 + y * 0.34, b = y * 0.94 - x * 0.34; b -= 0.15 * Math.sin(5.5 * a); return 0.12 * (a - 0.3) * (a - 0.3) + 1.1 * a * a * a * a + 2.2 * b * b; },   // a winding river
      function (x, y) { var b = y + 0.02 - 0.13 * Math.sin(4.5 * x + 0.5); return 0.4 * (x - 0.22) * (x - 0.22) + b * b * (0.8 + 7 / (1 + Math.exp(9 * (x + 0.12)))); },   // a canyon that opens into a wide bay
      function (x, y) { return 0.5 * x * x + 0.9 * y * y + 16 * x * x * y * y; },   // a four-pointed star
      function (x, y) { var r = Math.hypot(x, y); return r * r * (1 + 0.6 * Math.cos(3 * Math.atan2(y, x) + 7 * r)); },   // a pinwheel
      function (x, y) { x -= 0.06; return x * x + y * y + 0.85 * (x * x * x - 3 * x * y * y); }   // a rounded triangle
    ];
    function surface(n) {
      var f = LOSS[n % LOSS.length], flip = Math.floor(n / LOSS.length) % 2 ? -1 : 1, S = { n: n };
      function L(x, y) { return f(x * flip, y); }
      function X(x) { return (x / 1.556 + 0.5) * 280; } function Y(y) { return (y + 0.5) * 180; }
      var nx = 84, ny = 54, x0 = -0.84, y0 = -0.54, h = 0.02, F = [], low = 1e9, top = 1e9, d = '', i, j;
      for (j = 0; j <= ny; j++) for (i = 0; i <= nx; i++) { var z = L(x0 + i * h, y0 + j * h); F.push(z); low = Math.min(low, z); if (!i || !j || i === nx || j === ny) top = Math.min(top, z); }
      [0.02, 0.08, 0.18, 0.32, 0.5, 0.72, 0.97].forEach(function (part) {   // marching squares, drawn as short pieces
        var z = low + (top - low) * part;
        for (var j = 0; j < ny; j++) for (var i = 0; i < nx; i++) {
          var k = j * (nx + 1) + i, c = [[i, j, F[k]], [i + 1, j, F[k + 1]], [i + 1, j + 1, F[k + nx + 2]], [i, j + 1, F[k + nx + 1]]], n = 0;
          c.forEach(function (p, m) { var q = c[(m + 1) % 4]; if ((p[2] < z) === (q[2] < z)) return; var g = (z - p[2]) / (q[2] - p[2]);
            d += (n++ % 2 ? 'L' : 'M') + X(x0 + (p[0] + (q[0] - p[0]) * g) * h).toFixed(1) + ' ' + Y(y0 + (p[1] + (q[1] - p[1]) * g) * h).toFixed(1); });
        }
      });
      // Points all the way round the outermost line, seen from the lowest point
      var lowest = F.indexOf(low), bx = x0 + lowest % (nx + 1) * h, by = y0 + Math.floor(lowest / (nx + 1)) * h, rim = [], round = 0;
      for (i = 0; i < 180; i++) {
        var x = bx, y = by, was = rim[i - 1], ca = Math.cos(i * Math.PI / 90), sa = Math.sin(i * Math.PI / 90);
        while (L(x, y) < top && Math.abs(x) < 0.76 && Math.abs(y) < 0.49) { x += 0.01 * ca; y += 0.01 * sa; }
        if (was) round += Math.min(0.06, Math.hypot(x - was[0], y - was[1]));
        rim.push([x, y, round]);
      }
      // Straight down the slope from a point on the rim. Runs start on opposite sides, then at the quarters, then the
      // eighths, and so on, so one start is never close to the last few.
      function fall(turn) {
        var part = n * 0.37 + 0.1, half = 0.5, e = 1e-4, P, at = 0.02, len = [0];
        for (var bits = turn; bits; bits >>= 1) { if (bits & 1) part += half; half /= 2; }
        var from = rim.find(function (q) { return q[2] >= part % 1 * round; }), x = from[0], y = from[1];
        P = [[x, y]];
        for (var i = 0; i < 3000 && at > 1e-4; i++) {
          var gx = (L(x + e, y) - L(x - e, y)) / (2 * e), gy = (L(x, y + e) - L(x, y - e)) / (2 * e), g = Math.hypot(gx, gy) || 1, u = x - at * gx / g, v = y - at * gy / g;
          if (L(u, v) < L(x, y)) { x = u; y = v; P.push([x, y]); at = Math.min(0.02, at * 1.2); } else at /= 2;
        }
        P.forEach(function (p, i) { if (i) len[i] = len[i - 1] + Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]); });
        return [P, len, len[len.length - 1]];
      }
      S.route = function (turn) {   // the steps of one run: long at first, shorter as it nears the bottom
        var w = fall(turn), n = Math.max(5, Math.min(9, Math.round(4 + w[2] * 5))), Q = [], i = 0;
        for (var k = 0; k <= n; k++) { var s = w[2] * (1 - Math.pow(0.8, k)) / (1 - Math.pow(0.8, n)); while (i < w[1].length - 1 && w[1][i] < s) i++; Q.push([X(w[0][i][0]), Y(w[0][i][1])]); }
        return Q;
      };
      var ends = [], marks = '';
      for (i = 0; i < 9; i++) { var R = S.route(i), z = R[R.length - 1]; if (ends.every(function (q) { return Math.hypot(q[0] - z[0], q[1] - z[1]) > 12; })) { ends.push(z); marks += 'M' + (z[0] - 5).toFixed(1) + ' ' + z[1].toFixed(1) + 'h10m-5-5v10'; } }
      S.art = '<path class="soft" d="' + d + '"/><path class="soft" d="' + marks + '"/><path class="p"/><g class="fillst q"></g><circle class="fillst tok" r="7"/>';
      return S;
    }
    function descent(o, t, A) {
      if (!o.P) { o.run = 0; o.P = o.surf.route(0); o.n = o.P.length - 1; o.seen = A.beat || 0; o.wait = 0; o.x = o.P[o.n][0]; o.y0 = o.P[o.n][1]; o.fade = 1; }
      if ((A.beat || 0) !== o.seen) {
        o.seen = A.beat || 0;
        if (o.n < o.P.length - 1) o.n++;
        else if (++o.wait > 1) { o.wait = 0; o.run++; o.P = o.surf.route(o.run); o.n = 0; o.x = o.P[0][0]; o.y0 = o.P[0][1]; o.fade = 0; }
      }
      var to = o.P[o.n]; o.fade += (1 - o.fade) * 0.15; o.x += (to[0] - o.x) * 0.3; o.y0 += (to[1] - o.y0) * 0.3;
      var trail = o.P.slice(0, Math.max(1, o.n)), at = o.x.toFixed(1) + ' ' + o.y0.toFixed(1);
      o.p.setAttribute('d', 'M' + trail.map(function (q) { return q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join('L') + 'L' + at); o.p.style.opacity = o.fade;
      if (o.shown !== o.run + ':' + o.n) { o.shown = o.run + ':' + o.n; o.q.innerHTML = trail.map(function (q) { return '<circle cx="' + q[0].toFixed(1) + '" cy="' + q[1].toFixed(1) + '" r="3.4"/>'; }).join(''); }
      o.tok.setAttribute('cx', o.x); o.tok.setAttribute('cy', o.y0); o.tok.setAttribute('r', 7 + 5 * A.kick * A.on);
    }
    /* Parallel workers. On every 1 the measure's work is split over four lanes and laid out as empty bars, cut on
       eighth notes, so each bar is full on a beat or half beat. The early lanes wait for the slowest, which fills
       the whole measure, and all of them join on the next 1. */
    var LANE = [29, 61, 93, 125], SLOT = 22, THICK = 9;
    function lanes(o, t, A) {
      var live = A.on > 0.1, half = Math.max(0, Math.min(1, (t - A.at) * A.pace / 2)), bar = live ? Math.floor(A.step / 2) : (o.bar || 0);
      var ph = live ? ((A.step & 1) + half) / 2 : o.ph == null ? 0.62 : o.ph; o.ph = ph;
      if (o.bar !== bar || !o.T) {
        o.bar = bar; o.T = []; var d = '', slow = Math.floor(rnd(bar * 3 + o.id) * 4);
        LANE.forEach(function (y, i) {
          var left = i === slow ? 8 : 4 + Math.floor(rnd(bar * 7 + i * 1.7 + o.id) * 3.99), at = 0, T = [];
          while (left) { var n = Math.min(left, 1 + Math.floor(rnd(bar * 11 + i * 3 + at + o.id) * 3.99)); if (left - n === 1 && n > 1) n--; T.push([54 + at * SLOT, n * SLOT - 7]); at += n; left -= n; }
          o.T.push(T); d += T.map(function (a) { return box(a[0], y, a[1], THICK); }).join('') + 'M' + (54 + at * SLOT - 7) + ' ' + y + 'H230C246 ' + y + ' 242 77 258 77';
        });
        o.q.setAttribute('d', d);
      }
      // The fill covers a bar and its outline exactly: both are 1.3 wider than the box on every side
      var edge = 54 + 8 * SLOT * ph;
      o.T.forEach(function (T, i) {
        var d = '';
        T.forEach(function (a) { var k = Math.min(1, (edge - a[0]) / a[1]); if (k > 0) d += box(a[0] - 1.3, LANE[i], (a[1] + 2.6) * k, THICK + 2.6); });
        o.hs[i].setAttribute('d', d);
      });
      var pop = live && !(A.step & 1) ? Math.exp(-5 * Math.max(0, t - A.at)) : 0;
      o.tok.setAttribute('r', 9 + 6 * pop * A.on);
    }
    function box(x, y, w, h) { return 'M' + x.toFixed(1) + ' ' + (y - h / 2).toFixed(1) + 'h' + w.toFixed(1) + 'v' + h.toFixed(1) + 'h' + (-w).toFixed(1) + 'z'; }
    var figs = {
      bell: [280, 140, '<path class="soft" d="M0 130H280"/><path class="p"/><path class="soft q" stroke-dasharray="4 6"/><text x="146" y="152">μ</text>', function (e, t, A) { var s = 0.17 - 0.095 * A.bass * A.on, a = 0.17 / s; e.p.setAttribute('d', line(function (u) { return 130 - Math.min(122, 62 * a * Math.exp(-(u - 0.5) * (u - 0.5) / (2 * s * s))); }, 90, 280)); e.q.setAttribute('d', 'M140 130V' + (130 - Math.min(122, 62 * a)).toFixed(1)); }],
      wave: [280, 120, '<path class="soft" d="M0 60H280"/><path class="p"/>', function (e, t, A) { e.p.setAttribute('d', line(function (u) { var i = u * 126 | 0; return 60 - (1 - A.on) * (30 * Math.sin(u * 12.57) + 12 * Math.sin(u * 37.7)) - A.on * 52 * Math.tanh(A.wave[i] * 4) * Math.sin(Math.PI * u); }, 126, 280)); }],
      descent: [280, 180, '', descent],
      lanes: [280, 154, '<path class="soft" d="' + LANE.map(function (y) { return 'M22 77C38 77 34 ' + y + ' 51 ' + y; }).join('') + '"/><path class="soft q"/>' + '<path class="fillst h"/>'.repeat(4) + '<circle cx="13" cy="77" r="9"/><circle class="fillst tok" cx="267" cy="77" r="9"/>', lanes],
      chain: [260, 170, '<g class="soft"><path d="M66 118Q92 74 116 48M144 48Q170 74 194 118M176 140H84"/><path d="M110 50l7-3-1 8M188 112l7 7 1-9M91 134l-8 6 8 6"/></g><circle cx="130" cy="30" r="22"/><circle cx="52" cy="140" r="22"/><circle cx="208" cy="140" r="22"/><circle class="fillst tok" r="9"/>', function (e, t, A) { var P = [[130, 30], [208, 140], [52, 140]], q = P[(A.beat || 0) % 3]; e.tx = (e.tx == null ? q[0] : e.tx + (q[0] - e.tx) * 0.2); e.ty = (e.ty == null ? q[1] : e.ty + (q[1] - e.ty) * 0.2); e.tok.setAttribute('cx', e.tx); e.tok.setAttribute('cy', e.ty); e.tok.setAttribute('r', 9 + 6 * A.kick * A.on); }],
      heat: [176, 176, Array.from({ length: 36 }, function (_, i) { return '<rect class="fillst h" x="' + (i % 6) * 30 + '" y="' + (i / 6 | 0) * 30 + '" width="26" height="26"/>'; }).join(''), function (e, t, A) { e.hs.forEach(function (h, i) { var r = i / 6 | 0, c = i % 6, still = 0.1 + 0.6 * Math.exp(-Math.abs(r - c) * 0.9) * (0.6 + 0.4 * rnd(i)); h.style.opacity = still * (1 - A.on) + A.on * (0.06 + 0.86 * A.bands[(r * 4 + c * 3) % 20] * (0.45 + 0.55 * rnd(i + 0.4))); }); }],
      walk: [280, 130, axes.replace('M0 130V0', 'M0 130V4') + '<path class="p"/>', function (e, t, A) { if (!e.w) { e.w = []; var v = 0; for (var i = 0; i < 90; i++) { v += (rnd(i + 77) - 0.47) * 0.16; v *= 0.985; e.w.push(v); } } if (A.on > 0.1 && t - (e.last || 0) > 0.05) { e.last = t; var l = e.w[89]; e.w.shift(); e.w.push(l * 0.965 + (Math.random() - 0.5) * (0.1 + 0.7 * A.bands[12] + 0.3 * A.kick)); } e.p.setAttribute('d', line(function (u) { return 68 - 60 * Math.tanh(e.w[Math.round(u * 89)] * 1.1); }, 89, 280)); }]
    };
    function figure(k, y) {
      var fig = figs[k.slice(1)], e = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); e.setAttribute('viewBox', '0 0 ' + fig[0] + ' ' + fig[1]); e.setAttribute('class', 'item'); e.style.strokeWidth = 2.6;
      var surf = k === '*descent' ? surface(maps++) : null; e.innerHTML = surf ? surf.art : fig[2];
      anim.push({ e: e, y: y, surf: surf, id: nth++, f: fig[3], p: e.querySelector('.p'), q: e.querySelector('.q'), tok: e.querySelector('.tok'), hs: Array.from(e.querySelectorAll('.h')) }); return e;
    }
    function formula(k) { var e = document.createElement('div'); e.className = 'tex'; e.innerHTML = D.math[k].svg; return e; }
    // On a sideways tablet: walk down the page and set each figure or formula in the first gap it fits
    function fill() {
      var list = ['*descent', 'mgf', '*lanes', 'pi', '*chain', '*wave', 'attn', '*heat', 'bs', '*bell', 'grad', '*walk', 'gbm'], y = 20, i = 0, miss = 0, used = {};   // used: how far down each one was last seen, so repeats are far apart
      while (y < full - 60 && miss < list.length) {
        var k = list[i++ % list.length], fig = k[0] === '*' && figs[k.slice(1)], m = D.math[k], z = fig ? 0.86 : Math.min(8.5, 290 / m.w), w = (fig ? fig[0] : m.w) * z, h = (fig ? fig[1] : m.h) * z, spot = null;
        for (var v = Math.max(y, k in used ? used[k] + 1000 : 0); v < Math.min(full - h, y + 260) && !spot; v += 10) {
          var free = []; for (var x = X0; x + w < W - 20; x += 10) if (!blocked(x, v, x + w, v + h)) free.push(x);
          if (free.length) spot = [free[Math.floor(rnd(i * 1.7) * free.length)], v];
        }
        if (!spot) { if (++miss === list.length) { miss = 0; y += 200; } continue; }
        miss = 0; y = Math.max(y, spot[1] - 60); used[k] = spot[1];
        var e = fig ? figure(k, spot[1]) : formula(k);
        e.style.left = spot[0] + 'px'; e.style.top = spot[1] + 'px'; e.style.width = w + 'px'; e.style.height = h + 'px'; root.appendChild(e);
        blocks.push([spot[0] - 34, spot[1] - 34, spot[0] + w + 34, spot[1] + h + 34]);
      }
    }
    // each pair of lists is one column's order; figures sit near the formula they belong to
    var L = [['grad', '*descent', 'bs', '*chain', 'pi', 'amdahl', '*lanes', 'eps', '*wave', 'fourier', 'mix', 'd1'], ['*bell', 'pdf', 'mgf', '*walk', 'gbm', '*heat', 'attn', '*lanes', 'normal', 'grad', '*descent']];
    var R = [['attn', '*heat', 'amdahl', '*lanes', 'gbm', '*walk', '*chain', 'pi', 'normal', '*bell', 'pdf', 'mix'], ['fourier', '*wave', 'grad', '*descent', 'bs', 'mgf', 'eps', '*chain', 'pi', 'd1', 'attn', '*heat']];
    var slim = M < 240, pad = slim ? 14 : 26;   // small margins get the short formulas and the figures
    if (slim) { L = [['*descent', 'mgf', '*lanes', 'pi', '*chain', '*wave', 'attn', '*heat']]; R = [['*heat', 'attn', '*walk', '*lanes', 'pi', '*wave', '*bell', '*descent', 'mgf', '*chain']]; }
    var n = M > 600 ? 2 : 1, cw = slim ? M : (M - 60) / n;
    if (INSET) fill();
    else [L, R].forEach(function (side, s) {
      for (var c = 0; c < n; c++) {
        var y = 60 + (c ? 95 : 0) + s * 40, list = side[c], i = 0;
        while (y < full - 230) {
          var k = list[i % list.length], w, h, e, id = i * 7 + c * 3 + s, fig = k[0] === '*' && figs[k.slice(1)];
          if (fig) { var z = Math.min(1, (cw - (slim ? 14 : 40)) / fig[0]) * (slim ? 1 : 0.92); w = fig[0] * z; h = fig[1] * z; e = figure(k, y); }
          else { var m = D.math[k], u = Math.min(10.5, (cw - (slim ? 14 : 36)) / m.w); w = m.w * u; h = m.h * u; e = formula(k); }
          y = clear(y, h + 10); var x = pad + c * cw + Math.max(0, cw - pad - 4 - w) * rnd(id + 0.4);
          e.style.left = (s ? W - x - w : x) + 'px'; e.style.top = y + 'px'; e.style.width = w + 'px'; e.style.height = h + 'px';
          root.appendChild(e); y += h + 74 + 34 * rnd(id); i++;
        }
      }
    });
    return function (t, dt, A) { var top = window.scrollY - 200, bot = top + H + 400; anim.forEach(function (o) { if (!o.done || (o.y > top && o.y < bot)) { o.f(o, t, A); o.done = 1; } }); };
  };

  var still = { stairs: 1, hobbies: 1, math: 1 };   // these stand still without music, so skip the work

  /* ---- Running it ---- */
  var last = 0, frame = 0, pageH = 0, tallest = {};
  function measure() {
    W = document.documentElement.clientWidth; H = window.innerHeight;
    DPR = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(9e6 / (W * H)));
    var text = document.querySelector('.hero .wrap').getBoundingClientRect();
    M = text.left + 24 - 36;   // the text starts 24 px inside its box; keep 36 px clear of it
    INSET = M < MIN && navigator.maxTouchPoints > 1 && W >= 1000 && W > H;
    if (INSET) {
      // Safari's bars slide away on scrolling: take the tallest the window gets, so nothing is redrawn then
      var tall = document.createElement('div'); tall.style.cssText = 'position:fixed;top:0;width:0;height:100vh;height:100lvh'; document.body.appendChild(tall);
      H = tallest[W] = Math.max(tallest[W] || 0, H, Math.round(tall.getBoundingClientRect().height)); tall.remove();
      X0 = 0; document.querySelectorAll('.hero-text .label, .hero-text .lede, .hero-text .actions').forEach(function (e) { X0 = Math.max(X0, Math.round(e.getBoundingClientRect().right)); });
      M = W - X0;
    }
    return INSET || M >= MIN;
  }
  function pageHeight() { return Math.round(document.querySelector('.foot').getBoundingClientRect().bottom + window.scrollY); }
  function clearOut() { if (cur && cur.kill) cur.kill(); cur = null; root.innerHTML = ''; root.className = 'sides'; root.style.height = ''; }
  function build() {
    clearOut(); document.documentElement.classList.toggle('sides-inset', INSET && mode !== 'off');   // styles.css fades the backdrop out around the text
    if (mode === 'off') return;
    colorAt = -1; pageH = pageHeight();
    colors(1e9); colorAt = -1;
    try { if (INSET) root.style.height = H + 'px'; cur = modes[mode](); } catch (e) { clearOut(); if (mode !== 'stairs') { mode = 'stairs'; label(); build(); } return; }
    cur(last, 9, A);
  }
  function loop(ms) {
    frame = requestAnimationFrame(loop);
    var t = ms / 1000, dt = Math.max(0.001, Math.min(0.05, t - last)); last = t;
    if (!cur || document.documentElement.classList.contains('aiming')) return;
    colors(t);
    if (still[mode] && !A.on && !C.moved && !musicOn()) return;
    listen(t, dt); cur(t, dt, A);
  }

  /* ---- Which one: the dot hills on each visit, then whatever the visitor picks, kept while moving
     between pages. Off is remembered for later visits too. ---- */
  function get(store, k) { try { return window[store].getItem(k); } catch (e) { return null; } }
  function put(store, k, v) { try { window[store].setItem(k, v); } catch (e) {} }
  var back = scenes[0][0];   // what the button brings back after "off"
  function choose() {
    var nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
    var kept = nav && nav.type === 'reload' ? null : get('sessionStorage', 'sides');
    if (get('localStorage', 'sidesOff') === '1') kept = 'off';
    mode = kept === 'off' || modes[kept] ? kept : scenes[0][0];
    if (mode !== 'off') back = mode;
  }
  function pick(m) {
    if (m === 'off') back = mode;
    mode = m; put('sessionStorage', 'sides', m); put('localStorage', 'sidesOff', m === 'off' ? '1' : '0');
    label(); root.classList.add('away'); clearTimeout(swap);
    swap = setTimeout(function () { build(); root.classList.add('away'); void root.offsetWidth; root.classList.remove('away'); }, calm ? 0 : 260);
  }
  function index() { return scenes.findIndex(function (s) { return s[0] === mode; }); }
  var ui = null, swap = 0;
  function label() {
    if (!ui) {
      var line = document.querySelector('.dark-line'); if (!line) return;
      ui = document.createElement('span'); ui.className = 'sides-switch';
      ui.innerHTML = '<span>Backdrop:</span> <button class="sides-btn" type="button"></button>' +
        '<button class="sides-toggle" type="button" role="switch" aria-label="Backdrop"><i></i></button>';
      line.insertBefore(ui, line.querySelector('.vibes-label'));
      ui.querySelector('.sides-btn').addEventListener('click', function () { pick(mode === 'off' ? back : scenes[(index() + 1) % scenes.length][0]); });
      ui.querySelector('.sides-toggle').addEventListener('click', function () { pick(mode === 'off' ? back : 'off'); });
    }
    var off = mode === 'off', m = off ? back : mode, s = scenes.find(function (q) { return q[0] === m; });
    var b = ui.querySelector('.sides-btn'), sw = ui.querySelector('.sides-toggle');
    ui.classList.toggle('off', off);
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + s[2] + '</svg>';
    b.title = off ? 'Turn the backdrop on' : s[1] + ' (click for the next one)';
    b.setAttribute('aria-label', off ? 'Turn the backdrop on' : 'Backdrop: ' + s[1] + '. Change it');
    sw.setAttribute('aria-checked', String(!off)); sw.title = off ? 'Turn the backdrop on' : 'Turn the backdrop off';
  }

  /* ---- Only on wide windows ---- */
  function start() {
    if (!D) {
      if (start.asked) return; start.asked = true;
      var s = document.createElement('script'); s.src = 'sides-data.js' + (version ? '?' + version : '');
      s.onload = function () { D = window.SIDES_DATA; check(); }; document.head.appendChild(s);
      return;
    }
    if (!root) { root = document.createElement('div'); root.className = 'sides'; root.setAttribute('aria-hidden', 'true'); document.body.appendChild(root); choose(); }
    label(); ui.hidden = false; root.hidden = false; build();
    if (!frame && !calm) frame = requestAnimationFrame(loop);
  }
  function stop() {
    if (!root) return;
    cancelAnimationFrame(frame); frame = 0; clearOut(); document.documentElement.classList.remove('sides-inset'); root.hidden = true; if (ui) ui.hidden = true;
  }
  var drawn = '';
  function check() {
    if (!measure()) { drawn = ''; stop(); return; }
    var now = INSET ? [W, H, X0, pageHeight()].join() : '';
    if (now && now === drawn && root && !root.hidden) return;   // only Safari's bars moved
    if (D) drawn = now;
    start();
  }
  function begin() {
    if (!document.querySelector('.hero') || !document.querySelector('.foot')) return;
    if (window.vibeSource) window.sidesTap(window.vibeSource[0], window.vibeSource[1]);
    check();
    var wait; function later() { clearTimeout(wait); wait = setTimeout(check, 150); }
    window.addEventListener('resize', later);
    if (INSET && document.fonts) document.fonts.ready.then(later);   // the text's width sets where the empty side starts
    // Icons and formulas are placed around the sections, so lay them out again if the page gets taller or shorter
    if (window.ResizeObserver) new ResizeObserver(function () { if (cur && root.classList.contains('flow') && Math.abs(pageHeight() - pageH) > 2) later(); }).observe(document.querySelector('main'));
    // With less motion asked for, the picture is still, but it has to follow a change of colors
    if (calm && window.MutationObserver) new MutationObserver(later).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'style'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', begin); else begin();
})();
