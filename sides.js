/* The sides of the homepage on wide screens: five backdrops that fill the empty margins and move
   with the song that is playing. One is picked at random on each visit; the "Backdrop:" button
   beside the dark mode owl moves to the next. Nothing here loads or runs on narrower screens.
   Each scene in `modes` builds its elements into `root` and returns a function that draws one
   frame from the time, the time step and the sound levels in A (each 0 to 1).
   sides-data.js (formulas, icons, map) is made by tools/sides_data.js. */
(function () {
  var MIN = 80;   // narrowest margin, in pixels, worth decorating (a window about 1,305 px wide)
  var scenes = [
    ['stairs', 'Staircase', '<path d="M12 2.2 20 6.8 12 11.4 4 6.8Z"/><path d="M3.4 8.1 11.2 12.6V21.6L3.4 17.1Z"/><path d="M20.6 8.1 12.8 12.6V21.6L20.6 17.1Z"/>'],
    ['hobbies', 'Hobbies', '<ellipse cx="5" cy="11.2" rx="2" ry="2.7"/><ellipse cx="9.3" cy="6.2" rx="2.1" ry="3"/><ellipse cx="14.7" cy="6.2" rx="2.1" ry="3"/><ellipse cx="19" cy="11.2" rx="2" ry="2.7"/><path d="M12 11.2c3 0 6 4 6 6.7 0 2-1.5 3-3.2 3-1.2 0-1.8-.5-2.8-.5s-1.6.5-2.8.5C7.5 20.9 6 19.9 6 17.9c0-2.7 3-6.7 6-6.7Z"/>'],
    ['math', 'Math', '<path d="M5 3H19V7.6H16.6V5.6H9.3L14 12 9.3 18.4H16.6V16.2H19V21H5V18.8L10.3 12 5 5.2Z"/>'],
    ['hills', 'Dot hills', [[3, 15], [6.6, 11.6], [10.2, 13.6], [13.8, 10], [17.4, 7.4], [21, 9.6], [3, 19.4], [6.6, 16.4], [10.2, 18], [13.8, 15], [17.4, 12.6], [21, 14.4], [10.2, 21.8], [13.8, 19.6], [17.4, 17.6], [21, 19]].map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="1.25"/>'; }).join('')],
    ['globe', 'Globe', '<g fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3.4 9H20.6M3.4 15H20.6"/></g>']
  ];
  var D = null, calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var version = ((document.currentScript && document.currentScript.src) || '').split('?')[1];
  var root = null, mode = '', cur = null, M = 0, W = 0, H = 0, DPR = 1;

  /* ---- Sound ---- */
  var NB = 24, an = null, fft = null, wave = null;
  var A = { on: 0, bands: new Float32Array(NB), bass: 0, kick: 0, kicks: [], wave: new Float32Array(128) };
  var peak = new Float32Array(NB).fill(60), slow = 0, lastKick = -9;
  // theme.js hands over each song here; volume is applied after this point, so quiet music still moves things
  window.sidesTap = function (ctx, src) {
    if (!an) { an = ctx.createAnalyser(); an.fftSize = 4096; an.smoothingTimeConstant = 0.5; fft = new Uint8Array(an.frequencyBinCount); wave = new Uint8Array(an.fftSize); }
    src.connect(an);
  };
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
    if (playing && bass > slow * 1.18 + 0.06 && t - lastKick > 0.24) { lastKick = t; A.kick = 1; A.beat = (A.beat || 0) + 1; A.kicks.push(t); if (A.kicks.length > 6) A.kicks.shift(); }
    slow += (bass - slow) * Math.min(1, dt * 5);
    A.kick *= Math.exp(-dt * 5);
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
  function out(x) { var d = x < W / 2 ? M - x : x - (W - M); return d / M; }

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

  /* ---- Staircase equalizer: the dot's cubes, stacked in columns ---- */
  modes.stairs = function () {
    var g = canvas('2d'), s = Math.max(22, Math.min(32, M / 22)), hw = s, qh = s * 0.5774, body = s * 1.733, rowH = s * 2.3107;
    var cols = Math.ceil((M - 30) / (2 * s)), rows = Math.ceil(H / rowH) + 1, hs = new Float32Array(cols * 2);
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
      for (var side = 0; side < 2; side++) {
        for (var i = 0; i < cols; i++) {
          var e = 1 - i / cols, idle = Math.max(0, Math.floor(rows * 0.62 * Math.pow(e, 1.35)) + (rnd(i + side * 40) > 0.6 ? 1 : 0));
          var lv = A.bands[Math.min(NB - 1, Math.floor(i / cols * (NB - 5)))];
          var want = idle * (1 - A.on) + A.on * (0.6 + rows * (0.22 + 0.68 * e) * lv * 0.95), q = side * cols + i;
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
  modes.hills = function () {
    var P = dots(60000), NX = 210, NZ = 150, seed = [];
    for (var i = 0; i < NX * NZ; i++) seed.push([rnd(i) - 0.5, rnd(i + 0.37) - 0.5, rnd(i + 0.71)]);
    var travel = 0;
    var f = function (t, dt, A) {
      travel += dt * (0.12 + 0.5 * A.on + 0.8 * A.kick); if (travel > 1e4) travel = 0;
      P.clear(); var hor = H * 0.36, foc = H * 0.95;
      for (var j = NZ - 1; j >= 0; j--) {
        var base = Math.floor(travel * 6), fz = travel * 6 - base;
        for (var i = 0; i < NX; i++) {
          var sd = seed[((j + base) % NZ) * NX + i], z = 1.1 + (j - fz + sd[1]) * 0.075; if (z < 0.9) continue;
          var gx = (i + 0.5 + sd[0] * 1.2) / NX * 2 - 1, wx = gx * z * W / H * 0.62, wz = z + travel * 0.45;
          var px = W / 2 + wx / z * foc, o = out(px); if (o < 0) continue;
          var a = Math.abs(wx), valley = smooth(0.2, 2.6, a);
          var h = (0.3 + 0.34 * Math.sin(wx * 1.25 + wz * 0.6) + 0.24 * Math.sin(wz * 1.35 - wx * 0.5) + 0.12 * Math.sin(wx * 3.1 + wz * 2.2)) * (0.35 + valley);
          var b = Math.min(NB - 1, Math.floor((1 - Math.min(1, o)) * 14 + (z - 1) * 0.8));
          var amp = A.bands[Math.max(0, b)] * A.on;
          h += amp * (0.12 + 0.24 * valley) * (0.6 + 0.4 * Math.sin(wx * 5 + wz * 4));
          var py = hor + (0.78 - h) / z * foc; if (py > H + 5 || py < 0) continue;
          var far = 1 - smooth(6, 12.2, z);
          P.add(px, py + (sd[2] - 0.5) * 3, Math.max(1.5, (4.6 + sd[2] * 2.6) / Math.pow(z, 0.72)) * (1 + 0.5 * amp), smooth(0, 0.38, o) * (0.28 + 0.62 * far) * (0.55 + 0.45 * sd[2]), Math.max(0, Math.min(2, 0.75 + h * 0.75 + amp * 0.3)));
        }
      }
      // a few loose dots above the hills
      for (i = 0; i < 150; i++) { var sx = rnd(i + 900) * W, sy = (rnd(i + 1900) * H * 0.55 + t * (3 + 6 * rnd(i)) * -1) % (H * 0.55); if (sy < 0) sy += H * 0.55; P.add(sx, sy, 2 + 2 * rnd(i + 5) + 3 * A.kick * rnd(i + 8), 0.45 * smooth(0, 0.4, out(sx)), 1); }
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
    sv.innerHTML = arcs.map(function () { return '<path/>'; }).join('') + Object.keys(city).map(function (n) { return '<g><circle r="5" class="fillst"/><circle r="10"/><text x="' + (n === 'Austin' ? -20 : n === 'LA' ? 4 : 16) + '" y="' + (n === 'Austin' ? 30 : n === 'LA' ? -18 : 5) + '" class="city">' + n + '</text></g>'; }).join('');
    var paths = sv.querySelectorAll('path'), marks = sv.querySelectorAll('g'), names = Object.keys(city);
    // Two halves of the world: the Americas on the left with the four cities, the other half on the right
    return Object.assign(function (t, dt, A) {
      // In small margins each side shows a slice of a bigger globe, turned so the cities are in the slice
      var slim = M < 240, R = slim ? Math.min(M * 1.7, H * 0.5) : Math.min(M * 0.8, H * 0.56), cx = slim ? M * 1.05 - R : M * 0.3, home = city.Austin;
      var sides = [[cx, H * 0.5, slim ? 128 : 97, 0.42], [W - cx, H * 0.54, slim ? -48 : -62, 0.3]];
      function view(q) {
        var yaw = (q[2] + 5 * Math.sin(t * 0.09)) * Math.PI / 180, ca = Math.cos(yaw), sa = Math.sin(yaw), ct = Math.cos(q[3]), st = Math.sin(q[3]);
        return function (v, up) { var x = v[0] * ca + v[2] * sa, z = -v[0] * sa + v[2] * ca; up = R * (up || 1); return [q[0] + x * up, q[1] - (v[1] * ct - z * st) * up, v[1] * st + z * ct]; };
      }
      var left = view(sides[0]), right = view(sides[1]);
      P.clear();
      var share = Math.min(1, 0.12 + R * R / 2.4e5);   // fewer dots on a small globe, so it stays light
      for (var i = 0; i < pts.length; i++) {
        if (rnd(i + 0.9) > share) continue;
        var p = pts[i], lift = 0, glow = 0;
        if (A.on > 0.02) {
          var c = p[0] * home[0] + p[1] * home[1] + p[2] * home[2], ang = Math.acos(Math.max(-1, Math.min(1, c)));
          for (var q = 0; q < A.kicks.length; q++) { var age = t - A.kicks[q]; if (age < 3) { var w = ang - age * 1.1; glow += Math.exp(-w * w / 0.006) * (1 - age / 3); } }
          var lv = A.bands[Math.floor(p[3] * (NB - 1))] * A.on; lift = lv * 0.06 * p[3] + glow * 0.03 * A.on;
        }
        for (var k = 0; k < 2; k++) {
          var s = (k ? right : left)(p, 1 + lift); if (s[2] < 0) continue;
          P.add(s[0], s[1], (1.7 + 1.7 * p[3]) * (0.7 + 0.3 * s[2]) * (1 + glow * 0.9 * A.on), smooth(-0.02, 0.12, out(s[0])) * (0.5 + 0.45 * p[3]), Math.min(2, 0.6 + p[3] * 0.8 + glow * 0.6));
        }
      }
      // loose dots around each rim, thrown outward by the bass
      for (i = 0; i < 1800; i++) { var th = i / 900 * Math.PI * 2, g = sides[i % 2], rr = R * (1 + Math.pow(rnd(i), 3) * (0.08 + 0.2 * A.bass * A.on)), x = g[0] + Math.cos(th) * rr; P.add(x, g[1] + Math.sin(th) * rr, 1.4 + 1.4 * rnd(i + 3), 0.55 * smooth(-0.02, 0.12, out(x)), 0.6); }
      P.draw();
      arcs.forEach(function (a, k) {
        var d = '';
        for (var j = 0; j <= 40; j++) { var u = j / 40, v = [0, 1, 2].map(function (m) { return a[0][m] * (1 - u) + a[1][m] * u; }), n = Math.hypot(v[0], v[1], v[2]), s = left([v[0] / n, v[1] / n, v[2] / n], 1 + (0.1 + 0.14 * A.bands[k * 4 + 1] * A.on) * Math.sin(Math.PI * u)); d += (j ? 'L' : 'M') + s[0].toFixed(1) + ' ' + s[1].toFixed(1); }
        paths[k].setAttribute('d', d);
      });
      names.forEach(function (n, k) {
        var s = left(city[n]); marks[k].setAttribute('transform', 'translate(' + s[0].toFixed(1) + ' ' + s[1].toFixed(1) + ')');
        var ring = marks[k].children[1]; ring.setAttribute('r', 9 + 13 * (n === 'Austin' ? A.kick : A.bands[k * 3] * 0.6) * A.on); ring.style.opacity = 0.5;
      });
    }, { kill: P.kill });
  };

  /* ---- Dancing hobbies ---- */
  modes.hobbies = function () {
    root.classList.add('flow'); findRules(); var full = document.querySelector('.foot').getBoundingClientRect().bottom + window.scrollY; root.style.height = full + 'px';
    var names = Object.keys(D.icons), items = [], n = Math.max(1, Math.round(M / 190)), cell = (M - (M < 240 ? 14 : 30)) / n, rh = 200, k = 0, floor = {};
    for (var r = 0; r * rh < full - 120; r++) for (var c = 0; c < n; c++) for (var s = 0; s < 2; s++) {
      if (n > 1 && (r + c + s) % 2) continue;
      var id = r * 31 + c * 7 + s * 3, size = Math.min(100 + 46 * rnd(id), cell - 8), x = (M < 240 ? 14 : 24) + c * cell + (cell - size) * (0.2 + 0.6 * rnd(id + 0.5)), y = clear(Math.max(40 + r * rh + 40 * rnd(id + 0.2), floor[s + '-' + c] || 0), size);
      if (y + size > full - 20) continue;
      floor[s + '-' + c] = y + size + 34;
      var e = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); e.setAttribute('viewBox', '0 0 24 24'); e.setAttribute('class', 'item');
      e.innerHTML = D.icons[names[k % names.length]]; k++;
      var tilt = (rnd(id + 0.8) - 0.5) * 26;
      e.style.cssText = 'left:' + (s ? W - x - size : x) + 'px;top:' + y + 'px;width:' + size + 'px;height:' + size + 'px;stroke-width:' + (2.6 * 24 / size).toFixed(3) + ';transform-origin:50% 80%;opacity:' + (0.5 + 0.4 * (1 - c / n)).toFixed(2) + ';transform:rotate(' + tilt + 'deg)';
      root.appendChild(e); items.push({ e: e, y: y, tilt: tilt, kind: k % 4, band: (k * 5) % 14, side: k % 2 ? 1 : -1, v: 0 });
    }
    return function (t, dt, A) {
      var top = window.scrollY - 200, bot = top + H + 400;
      items.forEach(function (o) {
        if (o.y < top || o.y > bot) return;
        o.v += (A.bands[o.band] * A.on - o.v) * Math.min(1, dt * 14); var b = A.kick * A.on, sway = (A.beat || 0) % 2 ? 1 : -1;
        o.sway = (o.sway || 0) + (sway * o.side * A.on - (o.sway || 0)) * Math.min(1, dt * 9);
        var tr = o.kind === 0 ? 'translateY(' + (-34 * o.v) + 'px) rotate(' + (o.tilt + 5 * o.sway) + 'deg)'
          : o.kind === 1 ? 'rotate(' + (o.tilt + 16 * o.sway) + 'deg)'
          : o.kind === 2 ? 'rotate(' + o.tilt + 'deg) scale(' + (1 + 0.16 * b) + ',' + (1 - 0.14 * b + 0.12 * o.v) + ')'
          : 'translate(' + (12 * o.sway) + 'px,' + (-26 * b) + 'px) rotate(' + (o.tilt - 8 * o.sway) + 'deg)';
        o.e.style.transform = tr;
      });
    };
  };

  /* ---- Live math ---- */
  modes.math = function () {
    root.classList.add('flow'); findRules(); var full = document.querySelector('.foot').getBoundingClientRect().bottom + window.scrollY; root.style.height = full + 'px';
    var anim = [];
    function line(f, n, w) { var d = ''; for (var i = 0; i <= n; i++) d += (i ? 'L' : 'M') + (i / n * w).toFixed(1) + ' ' + f(i / n).toFixed(1); return d; }
    var axes = '<path class="soft" d="M0 130H280M0 130V0"/>';
    var figs = {
      bell: [280, 140, '<path class="soft" d="M0 130H280"/><path class="p"/><path class="soft q" stroke-dasharray="4 6"/><text x="146" y="152">μ</text>', function (e, t, A) { var s = 0.17 - 0.095 * A.bass * A.on, a = 0.17 / s; e.p.setAttribute('d', line(function (u) { return 130 - Math.min(122, 62 * a * Math.exp(-(u - 0.5) * (u - 0.5) / (2 * s * s))); }, 90, 280)); e.q.setAttribute('d', 'M140 130V' + (130 - Math.min(122, 62 * a)).toFixed(1)); }],
      wave: [280, 120, '<path class="soft" d="M0 60H280"/><path class="p"/>', function (e, t, A) { e.p.setAttribute('d', line(function (u) { var i = u * 126 | 0; return 60 - (1 - A.on) * (30 * Math.sin(u * 12.57) + 12 * Math.sin(u * 37.7)) - A.on * 52 * Math.tanh(A.wave[i] * 4) * Math.sin(Math.PI * u); }, 126, 280)); }],
      call: [280, 140, axes + '<path class="soft" stroke-dasharray="4 6" d="M0 130H140L268 6"/><path class="p"/><text x="136" y="152">K</text>', function (e, t, A) { var s = 0.07 + 0.17 * (A.bands[8] * 0.6 + A.bass * 0.4) * A.on; e.p.setAttribute('d', line(function (u) { var x = (u * 0.957 - 0.5) / s; return 130 - Math.max(0, s * Math.log(1 + Math.exp(x * 1.7)) / 1.7 * 271); }, 80, 268)); }],
      chain: [260, 170, '<g class="soft"><path d="M66 118Q92 74 116 48M144 48Q170 74 194 118M176 140H84"/><path d="M110 50l7-3-1 8M188 112l7 7 1-9M91 134l-8 6 8 6"/></g><circle cx="130" cy="30" r="22"/><circle cx="52" cy="140" r="22"/><circle cx="208" cy="140" r="22"/><circle class="fillst tok" r="9"/>', function (e, t, A) { var P = [[130, 30], [208, 140], [52, 140]], q = P[(A.beat || 0) % 3]; e.tx = (e.tx == null ? q[0] : e.tx + (q[0] - e.tx) * 0.2); e.ty = (e.ty == null ? q[1] : e.ty + (q[1] - e.ty) * 0.2); e.tok.setAttribute('cx', e.tx); e.tok.setAttribute('cy', e.ty); e.tok.setAttribute('r', 9 + 6 * A.kick * A.on); }],
      heat: [176, 176, Array.from({ length: 36 }, function (_, i) { return '<rect class="fillst h" x="' + (i % 6) * 30 + '" y="' + (i / 6 | 0) * 30 + '" width="26" height="26"/>'; }).join(''), function (e, t, A) { e.hs.forEach(function (h, i) { var r = i / 6 | 0, c = i % 6, still = 0.1 + 0.6 * Math.exp(-Math.abs(r - c) * 0.9) * (0.6 + 0.4 * rnd(i)); h.style.opacity = still * (1 - A.on) + A.on * (0.06 + 0.86 * A.bands[(r * 4 + c * 3) % 20] * (0.45 + 0.55 * rnd(i + 0.4))); }); }],
      walk: [280, 130, axes.replace('M0 130V0', 'M0 130V4') + '<path class="p"/>', function (e, t, A) { if (!e.w) { e.w = []; var v = 0; for (var i = 0; i < 90; i++) { v += (rnd(i + 77) - 0.47) * 0.16; v *= 0.985; e.w.push(v); } } if (A.on > 0.1 && t - (e.last || 0) > 0.05) { e.last = t; var l = e.w[89]; e.w.shift(); e.w.push(l * 0.965 + (Math.random() - 0.5) * (0.1 + 0.7 * A.bands[12] + 0.3 * A.kick)); } e.p.setAttribute('d', line(function (u) { return 68 - 60 * Math.tanh(e.w[Math.round(u * 89)] * 1.1); }, 89, 280)); }]
    };
    // each pair of lists is one column's order; figures sit near the formula they belong to
    var L = [['bs', '*call', 'd1', 'eps', '*chain', 'pi', 'grad', '*wave', 'fourier', 'mix'], ['*bell', 'pdf', 'mgf', '*walk', 'gbm', 'attn', '*heat', 'normal', 'bs', '*call']];
    var R = [['attn', '*heat', 'grad', 'mix', '*chain', 'pi', 'normal', '*bell', 'pdf', 'd1'], ['fourier', '*wave', 'bs', '*call', 'eps', 'mgf', 'gbm', '*walk', 'attn', '*heat']];
    var slim = M < 240, pad = slim ? 14 : 26;   // small margins get the short formulas and the figures
    if (slim) { L = [['*bell', 'mgf', '*call', 'pi', '*chain', '*wave', 'attn', '*heat']]; R = [['*heat', 'attn', '*walk', 'pi', '*wave', 'mgf', '*bell', '*chain']]; }
    var n = M > 600 ? 2 : 1, cw = slim ? M : (M - 60) / n;
    [L, R].forEach(function (side, s) {
      for (var c = 0; c < n; c++) {
        var y = 60 + (c ? 95 : 0) + s * 40, list = side[c], i = 0;
        while (y < full - 230) {
          var k = list[i % list.length], w, h, e, id = i * 7 + c * 3 + s, fig = k[0] === '*' && figs[k.slice(1)];
          if (fig) { var z = Math.min(1, (cw - (slim ? 14 : 40)) / fig[0]) * (slim ? 1 : 0.92); w = fig[0] * z; h = fig[1] * z; e = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); e.setAttribute('viewBox', '0 0 ' + fig[0] + ' ' + fig[1]); e.setAttribute('class', 'item'); e.style.strokeWidth = 2.6; e.innerHTML = fig[2]; var o = { e: e, y: y, f: fig[3], p: e.querySelector('.p'), q: e.querySelector('.q'), tok: e.querySelector('.tok'), hs: Array.from(e.querySelectorAll('.h')) }; anim.push(o); }
          else { var m = D.math[k], u = Math.min(10.5, (cw - (slim ? 14 : 36)) / m.w); w = m.w * u; h = m.h * u; e = document.createElement('div'); e.className = 'tex'; e.innerHTML = m.svg; }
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
  var last = 0, frame = 0, pageH = 0;
  function measure() {
    W = document.documentElement.clientWidth; H = window.innerHeight;
    DPR = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(9e6 / (W * H)));
    var text = document.querySelector('.hero .wrap').getBoundingClientRect();
    M = text.left + 24 - 36;   // the text starts 24 px inside its box; keep 36 px clear of it
    return M >= MIN;
  }
  function pageHeight() { return Math.round(document.querySelector('.foot').getBoundingClientRect().bottom + window.scrollY); }
  function clearOut() { if (cur && cur.kill) cur.kill(); cur = null; root.innerHTML = ''; root.className = 'sides'; root.style.height = ''; }
  function build() {
    clearOut(); colorAt = -1; pageH = pageHeight();
    colors(1e9); colorAt = -1;
    try { cur = modes[mode](); } catch (e) { clearOut(); if (mode !== 'stairs') { mode = 'stairs'; label(); build(); } return; }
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

  /* ---- Which one: random on each visit, kept while moving between pages, then the button ---- */
  function get(store, k) { try { return window[store].getItem(k); } catch (e) { return null; } }
  function put(store, k, v) { try { window[store].setItem(k, v); } catch (e) {} }
  function choose() {
    var nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
    var kept = nav && nav.type === 'reload' ? null : get('sessionStorage', 'sides'), before = get('localStorage', 'sidesLast');
    var names = scenes.map(function (s) { return s[0]; });
    if (names.indexOf(kept) < 0) { names = names.filter(function (n) { return n !== before; }); kept = names[Math.floor(Math.random() * names.length)]; }
    remember(kept);
  }
  function remember(m) { mode = m; put('sessionStorage', 'sides', m); put('localStorage', 'sidesLast', m); }
  function index() { return scenes.findIndex(function (s) { return s[0] === mode; }); }
  var ui = null;
  function label() {
    if (!ui) {
      var line = document.querySelector('.dark-line'); if (!line) return;
      ui = document.createElement('span'); ui.className = 'sides-switch';
      ui.innerHTML = '<span id="sides-label">Backdrop:</span> <button class="sides-btn" type="button"></button>';
      line.insertBefore(ui, line.querySelector('.vibes-label'));
      ui.querySelector('button').addEventListener('click', next);
    }
    var s = scenes[index()], b = ui.querySelector('button');
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + s[2] + '</svg>';
    b.title = s[1] + ' (click for the next one)'; b.setAttribute('aria-label', 'Backdrop: ' + s[1] + '. Change it');
  }
  var swap = 0;
  function next() {
    remember(scenes[(index() + 1) % scenes.length][0]); label();
    root.classList.add('away'); clearTimeout(swap);
    swap = setTimeout(function () { build(); root.classList.add('away'); void root.offsetWidth; root.classList.remove('away'); }, calm ? 0 : 260);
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
    cancelAnimationFrame(frame); frame = 0; clearOut(); root.hidden = true; if (ui) ui.hidden = true;
  }
  function check() { if (measure()) start(); else stop(); }
  function begin() {
    if (!document.querySelector('.hero') || !document.querySelector('.foot')) return;
    if (window.vibeSource) window.sidesTap(window.vibeSource[0], window.vibeSource[1]);
    check();
    var wait; function later() { clearTimeout(wait); wait = setTimeout(check, 150); }
    window.addEventListener('resize', later);
    // Icons and formulas are placed around the sections, so lay them out again if the page gets taller or shorter
    if (window.ResizeObserver) new ResizeObserver(function () { if (cur && root.classList.contains('flow') && Math.abs(pageHeight() - pageH) > 2) later(); }).observe(document.querySelector('main'));
    // With less motion asked for, the picture is still, but it has to follow a change of colors
    if (calm && window.MutationObserver) new MutationObserver(later).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'style'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', begin); else begin();
})();
