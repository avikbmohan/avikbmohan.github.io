/* A hidden motorcycle game: five lanes, seen from above, traffic to dodge. The Konami code opens it
   while the motorcycle riders are the picture showing beside About; at any other time the code opens
   the aim drill (theme.js), which this file leaves alone. Everything here is original: the pixel art
   is drawn in code at a low resolution and the music is made with Web Audio, so there are no files.
   Nothing is built until the game opens.
   Keys: left/right or A/D to change lanes, Enter or Space to start, M for sound, Esc to leave.
   God mode, for testing: type god, or tap the big title five times (also on the paused and wrecked screens).
   Nothing can hit you, up/down or the buttons change the speed, N skips to the next stretch, and no best score is saved.
   Touch or mouse: tap the left or right half, or hold and the rider goes to the lane under the finger. */
(function () {
  var root = document.documentElement;
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var LANES = 5, LANE = 36, ROAD = LANES * LANE, STRIP = 960;
  var G = null; // the open game

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function canvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

  /* ---- The code ---- */
  var CODE = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
  var at = 0, sawRiders = false;
  // True while the riders are the picture showing and at least half of them is on screen.
  function ridersShowing() {
    var ride = document.querySelector('.about-art .opt.on .ride');
    if (!ride) return false;
    var r = ride.getBoundingClientRect();
    return r.height > 0 && Math.min(r.bottom, innerHeight) - Math.max(r.top, 0) > r.height / 2;
  }
  window.addEventListener('keydown', function (e) {
    if (G) { gameKey(e); return; }
    var t = e.target;
    if (e.metaKey || e.ctrlKey || e.altKey || (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)))) return;
    var k = e.key && e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (k === CODE[at]) at++;
    else if (k === CODE[0]) at = at === 2 ? 2 : 1;
    else at = 0;
    // The pictures take turns, so it counts if the riders were up at any point while typing.
    if (at <= 1) sawRiders = false;
    if (at) sawRiders = sawRiders || ridersShowing();
    if (at < CODE.length) return;
    at = 0;
    if (!sawRiders || root.classList.contains('aiming')) return;
    e.preventDefault(); e.stopImmediatePropagation();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Unidentified' })); // theme.js forgets its half of the code
    open();
  }, true);
  document.addEventListener('moto:open', function () { if (!G) open(); });

  /* ---- Sprites. Rows are the left half; the right half is mirrored around the last column. ---- */
  var BIKE = [
    '.......kk', '.......kk', '......pkk', '......ppk', '.....pppp', '....pwppp', '....ppppP', '...pppccc', 'm..ppcccC', 'mm.pccccC',
    '..gpKcccC', '.ggKKKccC', '.gsKKKvvv', '.ssKKvvvv', '.sSKhhhhq', '.sSshhhhq', '..Sshhhhq', '..SsHhhhq', '..SSsHHHq', '...SSsssk',
    '...SSSssP', '.sS.SSssP', '.sSsSSssP', '.ssSsSssP', '..sSsSssP', '..ssSsssP', '...sSSssP', '..bbSSssP', '..bbsSSss', '..bb.sSSs',
    '..b..pPss', '.....pppP', '.....PppP', '......Ppp', '......krr', '......krr', '......kkk', '......kkk', '.......kk'];
  var BIKE_C = { k: '#0d0718', K: '#2b1c45', p: '#ff2e93', P: '#ffd23f', w: '#ffffff', c: '#7df9ff', C: '#c9fdff', m: '#c01a72', g: '#f7f2ff', s: '#6a4bd0',
    S: '#a78bff', v: '#12e2f0', h: '#ffffff', H: '#b9a8e6', q: '#ff2e93', b: '#33206e', r: '#ff2440' };
  function sprite(rows, colors) {
    var n = rows[0].length, w = n * 2 - 1, c = canvas(w, rows.length), g = c.getContext('2d');
    rows.forEach(function (row, y) {
      for (var x = 0; x < n; x++) {
        var col = colors[row[x]]; if (!col) continue;
        g.fillStyle = col; g.fillRect(x, y, 1, 1); g.fillRect(w - 1 - x, y, 1, 1);
      }
    });
    return c;
  }
  function shadow(src) {
    var c = canvas(src.width, src.height), g = c.getContext('2d'); g.drawImage(src, 0, 0);
    g.globalCompositeOperation = 'source-in'; g.fillStyle = '#080228'; g.fillRect(0, 0, c.width, c.height); return c;
  }
  // The same sprite turned by a few degrees, sampled pixel by pixel so it stays crisp.
  function turned(src, deg) {
    var s = Math.ceil(Math.hypot(src.width, src.height)) | 1, out = canvas(s, s), g = out.getContext('2d');
    var a = src.getContext('2d').getImageData(0, 0, src.width, src.height), b = g.createImageData(s, s);
    var r = deg * Math.PI / 180, co = Math.cos(r), si = Math.sin(r), m = s / 2;
    for (var y = 0; y < s; y++) for (var x = 0; x < s; x++) {
      var dx = x + 0.5 - m, dy = y + 0.5 - m;
      var u = Math.floor(dx * co + dy * si + src.width / 2), v = Math.floor(-dx * si + dy * co + src.height / 2);
      if (u < 0 || v < 0 || u >= src.width || v >= src.height) continue;
      var i = (v * src.width + u) * 4, o = (y * s + x) * 4;
      for (var k = 0; k < 4; k++) b.data[o + k] = a.data[i + k];
    }
    g.putImageData(b, 0, 0);
    return out;
  }

  // Traffic, nose up (it drives the same way as the rider, only slower). b body, d shade, l light.
  var PAINT = [
    { b: '#19c9dd', d: '#0c7f9c', l: '#9df6ff' }, { b: '#8f5bff', d: '#5427b8', l: '#cdb4ff' }, { b: '#ff8a3c', d: '#b84a18', l: '#ffd0a0' },
    { b: '#e9e2ff', d: '#9b8cc9', l: '#ffffff' }, { b: '#25d99a', d: '#0f8464', l: '#a9ffde' }, { b: '#3f6bff', d: '#1f2fb0', l: '#a9beff' }];
  var GLASS = '#160b2e', SHINE = '#4b3a8c';
  function carSprite(kind, c) {
    var big = kind === 'truck', w = big ? 28 : kind === 'van' ? 24 : 23, h = big ? 104 : kind === 'van' ? 54 : 47;
    var cv = canvas(w, h), g = cv.getContext('2d');
    function r(col, x, y, ww, hh) { g.fillStyle = col; g.fillRect(x, y, ww, hh); }
    function body(x, y, ww, hh, col, cut) { for (var i = 0; i < hh; i++) { var e = Math.max(0, cut - Math.min(i, hh - 1 - i)); r(col, x + e, y + i, ww - e * 2, 1); } }
    function glass(y, hh, top, bot) { for (var i = 0; i < hh; i++) { var e = Math.round(top + (bot - top) * i / Math.max(1, hh - 1)); r(GLASS, e, y + i, w - e * 2, 1); } }
    if (big) {
      // Cab, a gap, then the trailer with a striped sunset on its roof
      body(3, 0, 22, 25, c.d, 2); body(4, 1, 20, 23, c.b, 2); glass(5, 5, 6, 5); r(SHINE, 8, 6, 4, 2); r(c.l, 7, 13, 14, 1); r(c.d, 8, 16, 12, 6);
      r('#0d0718', 1, 6, 2, 4); r('#0d0718', 25, 6, 2, 4); r('#0d0718', 9, 25, 10, 3);
      body(0, 28, 28, 76, '#3a2466', 1); body(1, 29, 26, 73, '#ece4ff', 1); r('#c5b5ee', 1, 29, 2, 73); r('#c5b5ee', 25, 29, 2, 73);
      for (var i = 0; i < 19; i++) if (i < 9 || i % 3) { var half = Math.round(Math.sqrt(90 - (i - 9) * (i - 9))); r(i < 7 ? '#ffd23f' : i < 13 ? '#ff8a3c' : '#ff4f9a', 14 - half, 55 + i, half * 2, 1); }
      r('#19c9dd', 4, 82, 20, 2); r('#8f5bff', 4, 86, 20, 2);
      r('#ff2440', 2, 102, 6, 2); r('#ff2440', 20, 102, 6, 2);
      return cv;
    }
    r('#0d0718', 0, 8, 2, 9); r('#0d0718', w - 2, 8, 2, 9); r('#0d0718', 0, h - 17, 2, 9); r('#0d0718', w - 2, h - 17, 2, 9);
    body(1, 0, w - 2, h, c.d, 3); body(2, 1, w - 4, h - 2, c.b, 3);
    r('#fff7c9', 3, 1, 4, 2); r('#fff7c9', w - 7, 1, 4, 2);
    if (kind === 'van') {
      glass(8, 6, 4, 3); r(SHINE, 6, 9, 5, 2); r(c.l, 4, 16, w - 8, 1);
      for (i = 0; i < 5; i++) r(c.d, 5, 21 + i * 6, w - 10, 1);
      r(GLASS, 2, 17, 1, 9); r(GLASS, w - 3, 17, 1, 9); glass(h - 5, 2, 5, 5);
    } else if (kind === 'wedge') {
      // Eighties wedge: long hood, louvres over the engine, a wing
      r(c.d, 6, 5, 1, 9); r(c.d, w - 7, 5, 1, 9); r(c.l, 8, 4, w - 16, 1);
      glass(15, 7, 6, 4); r(SHINE, 8, 17, 4, 2); r(c.b, 5, 22, w - 10, 6); r(c.l, 6, 22, w - 12, 1); r(GLASS, 3, 20, 1, 8); r(GLASS, w - 4, 20, 1, 8);
      for (i = 0; i < 4; i++) r(GLASS, 6, 29 + i * 3, w - 12, 2);
      r(c.d, 2, h - 6, w - 4, 1); r(c.l, 1, h - 5, w - 2, 2);
    } else if (kind === 'open') {
      // Top down, two people in it
      r(c.d, 6, 5, 1, 7); r(c.d, w - 7, 5, 1, 7); glass(14, 3, 5, 4);
      r('#2b1c45', 4, 17, w - 8, 15); r('#f4d9ff', 5, 25, 6, 6); r('#f4d9ff', w - 11, 25, 6, 6);
      r('#3b1b10', 6, 20, 4, 5); r('#ffd23f', w - 10, 20, 4, 5); r('#e9a27e', 7, 20, 2, 1); r('#e9a27e', w - 9, 20, 2, 1);
      r(c.l, 4, 33, w - 8, 1); r(c.d, 5, 37, w - 10, 1);
    } else {
      r(c.d, 6, 4, 1, 8); r(c.d, w - 7, 4, 1, 8); glass(13, 6, 5, 4); r(SHINE, 7, 14, 4, 2);
      r(c.l, 5, 20, w - 10, 1); r(GLASS, 3, 20, 1, 5); r(GLASS, w - 4, 20, 1, 5); r(GLASS, 3, 27, 1, 5); r(GLASS, w - 4, 27, 1, 5); glass(33, 4, 4, 6);
      r(c.d, 5, 40, w - 10, 1);
    }
    r('#ff2440', 3, h - 3, 5, 2); r('#ff2440', w - 8, h - 3, 5, 2);
    return cv;
  }

  /* ---- Wildlife. Smooth outlines filled pixel by pixel, so they come out as crisp as the rest. ---- */
  function art(w, h, shapes, line) {
    var c = canvas(w, h), g = c.getContext('2d'), t = canvas(w, h), q = t.getContext('2d', { willReadFrequently: true });
    function fill(col, path, ox, oy) {
      q.clearRect(0, 0, w, h); q.fillStyle = '#000'; q.save(); q.translate(ox, oy); q.fill(path); q.restore();
      var d = q.getImageData(0, 0, w, h).data; g.fillStyle = col;
      for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 127) g.fillRect(x, y, 1, 1);
    }
    shapes.forEach(function (s) { s.path = typeof s[1] === 'string' ? new Path2D(s[1]) : s[1]; });
    if (line) shapes.forEach(function (s) { if (!s[2]) [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (o) { fill(line, s.path, o[0], o[1]); }); });
    shapes.forEach(function (s) { fill(s[0], s.path, 0, 0); });
    return c;
  }
  function oval(x, y, rx, ry, turn) { var p = new Path2D(); p.ellipse(x, y, rx, ry, turn || 0, 0, 7); return p; }
  function flipped(src) { var c = canvas(src.width, src.height), g = c.getContext('2d'); g.translate(src.width, 0); g.scale(-1, 1); g.drawImage(src, 0, 0); return c; }
  // From the side, nose to the right, bent as in mid-leap. A third entry marks detail that gets no outline.
  function dolphinSprite() {
    return art(62, 40, [
      ['#5f80dc', 'M11 26 L3 20 C5 25 5 27 6 29 L4 37 C10 35 13 31 13 27 Z'],
      ['#5f80dc', 'M26 11 C26 7 24 4 20 2 C29 2 34 6 37 11 Z'],
      ['#7f9ff0', 'M8 28 C16 15 26 9 37 10 C45 10 50 14 52 19 L58 23 C59 25 58 26 56 26 L50 26 C43 30 31 29 23 26 C17 25 13 27 10 30 Z'],
      ['#f4f7ff', 'M57 26 L50 26 C43 30 31 29 23 26 C31 26 40 24 47 23 L57 25 Z', 1],
      ['#b9ccff', 'M17 20 C24 13 31 11 38 12 C44 12 48 15 50 18 C45 14 40 13 36 14 C29 13 23 16 17 20 Z', 1],
      ['#5f80dc', 'M41 25 C39 31 35 35 30 36 C31 32 32 28 35 25 Z'],
      ['#0d0718', 'M47 19 h2 v2 h-2 Z', 1]], '#16245c');
  }
  // From above, nose up. a is how far the stroke has got, -1 to 1.
  function turtleSprite(a) {
    var list = [], m = 24;
    [-1, 1].forEach(function (k) {
      list.push(['#a9d977', oval(m + k * 14, 16 + a * 4, 10, 3.6, k * (0.35 + a * 0.55))]);
      list.push(['#a9d977', oval(m + k * 9, 38 - a * 1.5, 5, 2.6, k * (0.8 - a * 0.3))]);
    });
    list.push(['#a9d977', oval(m, 7, 4, 5.5)], ['#1d7f63', oval(m, 25, 11.5, 14.5)], ['#2fae7d', oval(m, 24, 9.5, 12.5), 1]);
    [[0, 15], [0, 24], [0, 33], [-6, 19], [6, 19], [-6, 28], [6, 28]].forEach(function (o) { list.push(['#8fe6a4', oval(m + o[0], o[1], 2.4, 3), 1]); });
    list.push(['#0d0718', 'M21 5 h1 v2 h-1 Z M26 5 h1 v2 h-1 Z', 1]);
    return art(48, 46, list, '#0c3b46');
  }
  function raySprite(a) {
    var tip = 25 - Math.abs(a) * 5, y = 20 + a * 4, m = 28; // the wings shorten as they rise and fall
    function wing(k, r, dy) { return new Path2D('M' + m + ' ' + (6 + dy) + ' C' + (m + k * 8) + ' ' + (7 + dy) + ' ' + (m + k * r * 0.7) + ' ' + (y - 5) + ' ' + (m + k * r) + ' ' + (y + 4) + ' C' + (m + k * r * 0.6) + ' ' + (y + 3) + ' ' + (m + k * 9) + ' ' + (29 - dy) + ' ' + m + ' ' + (34 - dy) + ' Z'); }
    return art(56, 54, [
      ['#4a3aa8', 'M27 32 L29 32 L28.6 52 L27.4 52 Z'],
      ['#cfc4ff', 'M22 9 L20 2 L23 3 L25 9 Z M34 9 L36 2 L33 3 L31 9 Z'],
      ['#6a55d8', wing(-1, tip, 0)], ['#6a55d8', wing(1, tip, 0)],
      ['#8c79f2', wing(-1, tip * 0.62, 4), 1], ['#8c79f2', wing(1, tip * 0.62, 4), 1],
      ['#ece6ff', oval(m - 6, 15, 3, 1.6, -0.6), 1], ['#ece6ff', oval(m + 6, 15, 3, 1.6, 0.6), 1],
      ['#4a3aa8', 'M27 12 h2 v16 h-2 Z', 1]], '#1a1050');
  }
  function jellySprite(a) {
    var m = 17, w = 11 - a * 1.8, h = 10 + a * 1.6, list = [];
    [-7, -2.5, 2.5, 7].forEach(function (o, i) {
      var x = m + o * w / 11, k = i % 2 ? 2.5 : -2.5, end = 40 - a * 3 - (i % 3 ? 0 : 6);
      list.push([i % 2 ? '#ff8fd8' : '#7df9ff', 'M' + (x - 0.8) + ' 14 C' + (x + k) + ' 21 ' + (x - k) + ' 27 ' + x + ' ' + end + ' L' + (x + 1.4) + ' ' + end + ' C' + (x - k + 1.6) + ' 27 ' + (x + k + 1.6) + ' 21 ' + (x + 1) + ' 14 Z', 1]);
    });
    list.push(['#ff5fc4', 'M' + (m - w) + ' 16 C' + (m - w) + ' ' + (16 - h * 1.35) + ' ' + (m + w) + ' ' + (16 - h * 1.35) + ' ' + (m + w) + ' 16 C' + (m + w * 0.6) + ' 19 ' + (m + w * 0.3) + ' 15 ' + m + ' 18 C' + (m - w * 0.3) + ' 15 ' + (m - w * 0.6) + ' 19 ' + (m - w) + ' 16 Z']);
    list.push(['#ffb8ea', oval(m, 12, w * 0.55, 3.4), 1], ['#ffffff', oval(m - w * 0.4, 9.5, 2, 1.2, -0.5), 1]);
    return art(34, 42, list, '#7a1f8f');
  }
  // The tail sweeps from side to side as it swims
  function gatorSprite(a) {
    var m = 20, list = [], tail = 'M15 36 C16 46 ' + (18 + a * 4) + ' 54 ' + (20 + a * 9) + ' 66 C' + (23 + a * 5) + ' 54 25 46 25 36 Z';
    [-1, 1].forEach(function (k) { list.push(['#5d8f3a', oval(m + k * 8, 24 + a * k * 2, 5, 2.2, k * -0.5)], ['#5d8f3a', oval(m + k * 8, 37 - a * k * 2, 5, 2.4, k * 0.5)]); });
    list.push(['#6fa845', tail], ['#6fa845', oval(m, 30, 7.4, 13)], ['#6fa845', 'M15.5 19 C15 13 16.5 9 17 3 C18 1 22 1 23 3 C23.5 9 25 13 24.5 19 Z']);
    list.push(['#8fcc5a', oval(m, 29, 4, 11), 1]);
    for (var i = 0; i < 6; i++) list.push(['#3c6a2c', 'M17 ' + (21 + i * 3.6) + ' h2 v2 h-2 Z M21 ' + (21 + i * 3.6) + ' h2 v2 h-2 Z', 1]);
    for (i = 0; i < 4; i++) list.push(['#3c6a2c', oval(m + a * (i + 1) * 1.3, 45 + i * 4.4, 1.3, 1.3), 1]);
    list.push(['#ffe45e', 'M15.6 13 h3 v2 h-3 Z M21.4 13 h3 v2 h-3 Z', 1], ['#0d0718', 'M17 13 h1 v2 h-1 Z M22 13 h1 v2 h-1 Z M18 3 h1 v1 h-1 Z M21 3 h1 v1 h-1 Z', 1]);
    return art(42, 68, list, '#16301c');
  }
  function manateeSprite(a) {
    var m = 20, list = [['#8b9bb0', oval(m, 53 + a, 10, 6.5 + a)], ['#8b9bb0', 'M15 36 L25 36 L23 52 L17 52 Z']];
    [-1, 1].forEach(function (k) { list.push(['#8b9bb0', oval(m + k * 12, 21 + a * 1.5, 6.5, 3, k * (0.7 + a * 0.25))]); });
    list.push(['#9fb0c4', oval(m, 27, 11, 17)], ['#9fb0c4', oval(m, 9, 6.6, 7)], ['#c3d0de', oval(m - 1, 25, 6, 12), 1], ['#dbe4ec', oval(m, 5, 4, 2.6), 1]);
    list.push(['#0d0718', 'M15 9 h1 v2 h-1 Z M24 9 h1 v2 h-1 Z M18 4 h1 v1 h-1 Z M21 4 h1 v1 h-1 Z', 1], ['#7f8fa6', 'M14 32 h8 v1 h-8 Z M16 37 h7 v1 h-7 Z M13 54 h14 v1 h-14 Z', 1]);
    return art(40, 64, list, '#22384a');
  }
  // Neck out in front, legs trailing behind
  function flamingoSprite(a) {
    var m = 24, list = [['#ff9a8a', 'M22.6 34 L23.6 34 L23.6 49 L22.6 49 Z M24.6 34 L25.6 34 L25.6 49 L24.6 49 Z']], up = a * 5;
    [-1, 1].forEach(function (k) {
      function x(v) { return m + k * v; }
      list.push(['#ff6fa8', new Path2D('M' + x(1) + ' 22 C' + x(7) + ' 18 ' + x(13) + ' ' + (17 + up) + ' ' + x(22) + ' ' + (24 + up) + ' C' + x(15) + ' ' + (27 + up) + ' ' + x(8) + ' 31 ' + x(1) + ' 32 Z')]);
      list.push(['#2a1230', new Path2D('M' + x(22) + ' ' + (24 + up) + ' C' + x(16) + ' ' + (23 + up) + ' ' + x(12) + ' ' + (25 + up * 0.8) + ' ' + x(7) + ' 28 L' + x(7) + ' 31 C' + x(12) + ' ' + (30 + up * 0.7) + ' ' + x(17) + ' ' + (27 + up) + ' ' + x(22) + ' ' + (24 + up) + ' Z'), 1]);
    });
    list.push(['#ff8fbb', oval(m, 27, 3.4, 8)], ['#ff8fbb', 'M23 21 L23 6 L25.4 6 L25.4 21 Z'], ['#ff8fbb', oval(m + 0.2, 6, 2.2, 2.8)], ['#fff0d8', 'M23.2 4 L24.2 1 L25.2 4 Z'], ['#ffc0d8', oval(m, 26, 1.4, 5), 1]);
    return art(48, 52, list, '#8f2560');
  }
  function pelicanSprite(a) {
    var m = 24, list = [], up = a * 4;
    [-1, 1].forEach(function (k) {
      function x(v) { return m + k * v; }
      list.push(['#ffffff', new Path2D('M' + x(1) + ' 15 C' + x(7) + ' 11 ' + x(12) + ' ' + (11 + up) + ' ' + x(22) + ' ' + (18 + up) + ' C' + x(15) + ' ' + (18 + up) + ' ' + x(8) + ' 22 ' + x(1) + ' 24 Z')]);
      list.push(['#3a2f63', new Path2D('M' + x(13) + ' ' + (13 + up) + ' L' + x(22) + ' ' + (18 + up) + ' C' + x(17) + ' ' + (17.5 + up) + ' ' + x(13) + ' ' + (18.5 + up) + ' ' + x(10) + ' ' + (20 + up * 0.6) + ' Z'), 1]);
    });
    list.push(['#ffffff', oval(m, 20, 3.2, 8)], ['#ffffff', oval(m, 11, 2.4, 3.6)], ['#ffb13d', 'M22.6 9 L24 1 L25.4 9 Z'], ['#d9d2f2', oval(m, 26, 2, 3), 1]);
    return art(48, 34, list, '#4b3a8c');
  }

  /* ---- Four stretches of road, one after another ---- */
  var STAGES = [
    { name: 'Ocean drive', wild: ['dolphin', 'pelican'], road: '#2a1547', road2: '#311a52', dash: '#ff9ad5', left: '#ff2e93', right: '#19e3f2', walk: '#6a3a8f', walk2: '#7d489f', sand: '#e8779f', sand2: '#f493ae',
      sea: '#2b49c9', sea2: '#3f7be6', foam: '#ffd9ec', lot: '#4a1f73', grid: '#8a36b0', roof: ['#d63a8c', '#6b35c9', '#1fa7c4'], lit: '#ffd23f', leaf: '#13b59a', leaf2: '#0b7a78', tile: '#f7b0dc',
      deco: [['#ffb3cf', '#e0769f', '#fff4e6', '#19c9c4'], ['#8fe6d2', '#4fb3a8', '#fff4e6', '#ff5fa2'], ['#ffe39a', '#e0a860', '#fff4e6', '#ff6f8f']] },
    { name: 'Midnight', wild: ['ray', 'jelly'], road: '#0e0b26', road2: '#130f30', dash: '#6af7ff', left: '#8f5bff', right: '#ff2e93', walk: '#1f1a4f', walk2: '#2a2364', sand: '#3a2a78', sand2: '#463388',
      sea: '#0a1140', sea2: '#142a78', foam: '#19e3f2', lot: '#120c36', grid: '#5a1f8a', roof: ['#2a1c66', '#1b2f7a', '#4a1766'], lit: '#19e3f2', leaf: '#1f6f8f', leaf2: '#12405f', tile: '#5a3bb0',
      deco: [['#5b2f8f', '#3a1c68', '#ff6fc4', '#19e3f2'], ['#27508f', '#183466', '#6af7ff', '#ff2e93'], ['#7a2f7f', '#4f1c5a', '#ffd23f', '#19e3f2']] },
    { name: 'Sunrise', wild: ['flamingo', 'turtle'], road: '#4a1c4f', road2: '#54225a', dash: '#ffe08a', left: '#19e3f2', right: '#ff8a3c', walk: '#b04a7c', walk2: '#c45a86', sand: '#ffb27a', sand2: '#ffc592',
      sea: '#1b9fb5', sea2: '#3fc9cf', foam: '#fff3d6', lot: '#8a2f6b', grid: '#ff6fa3', roof: ['#ff6f61', '#f2a03d', '#9a3fb0'], lit: '#fff3b0', leaf: '#1fae7c', leaf2: '#0f7566', tile: '#ffe0d0',
      deco: [['#ffd0b8', '#e08d80', '#fffaf0', '#12a5a8'], ['#a5ead9', '#5cb8ae', '#fffaf0', '#ff5f7a'], ['#fff0b8', '#e6b56c', '#fffaf0', '#d6408c']] },
    { name: 'Everglades', swamp: true, wild: ['gator', 'manatee'], road: '#14232b', road2: '#1a2c34', dash: '#d8ff5a', left: '#a6ff3d', right: '#ff5fb8', walk: '#2b4a35', walk2: '#33573d', sand: '#3f7a3a', sand2: '#58994a',
      sea: '#0e4d4a', sea2: '#1a746a', foam: '#b8f09a', lot: '#24502f', grid: '#2f6338', roof: ['#c2543f', '#7a6ab0', '#c99a3a'], lit: '#ffe45e', leaf: '#3fae4a', leaf2: '#1b5e38', tile: '#8a6a4a' }];

  function palm(g, x, y, s, p) {
    g.fillStyle = 'rgba(10,4,30,.35)'; leaf(4, 5);
    g.fillStyle = p.leaf2; leaf(0, 1); g.fillStyle = p.leaf; leaf(0, 0, true);
    g.fillStyle = p.lit; g.fillRect(x - 1, y - 1, 2, 2);
    function leaf(ox, oy, thin) {
      for (var a = 0; a < 8; a++) {
        var t = a * Math.PI / 4 + s;
        for (var d = 0; d < 13; d++) {
          var w = thin ? (d % 3 ? 1 : 2) : d < 3 ? 2 : d < 10 ? 4 : 2, b = d * d * 0.012;
          g.fillRect(Math.round(x + ox + Math.cos(t + b * 0.35) * d - w / 2), Math.round(y + oy + Math.sin(t + b * 0.35) * d - w / 2), w, w);
        }
      }
    }
  }
  // A Miami Beach hotel: roof from above, then its front leaning into view, with the ledges over the
  // windows, a stepped tower in the middle and a neon sign. c is wall, shade, trim, neon.
  function hotel(g, x, y, p, c, kind) {
    function r(col, a, b, w, h) { g.fillStyle = col; g.fillRect(x + a, y + b, w, h); }
    function round(col, a, b, w, h, cut) { for (var i = 0; i < h; i++) { var e = Math.max(0, cut - i); r(col, a + e, b + i, w - e * 2, 1); } }
    var i, f;
    r('rgba(10,4,30,.4)', 6, 17, 86, 70);
    // Wings: roof, parapet, then three floors
    round(c[2], 0, 10, 86, 70, 3); round(c[1], 2, 12, 82, 24, 2); r(c[0], 5, 15, 76, 18);
    r(c[1], 11, 19, 10, 8); r(c[2], 12, 20, 8, 5); r(c[1], 65, 19, 10, 8); r(c[2], 66, 20, 8, 5);
    r(c[0], 0, 38, 86, 42);
    for (f = 0; f < 3; f++) {
      r(c[2], 0, 38 + f * 13, 86, 2); r(c[1], 0, 40 + f * 13, 86, 1);
      for (i = 0; i < 6; i++) {
        var wx = (i < 3 ? 0 : 60) + (i % 3) * 9, lit = (i * 5 + f * 3 + kind) % 4 === 0;
        r(lit ? p.lit : '#1c1240', wx + 1, 43 + f * 13, 7, 6); if (!lit) r('#5a6fc0', wx + 2, 44 + f * 13, 2, 2);
      }
    }
    r(c[1], 0, 78, 86, 2);
    // Tower, in three steps
    r(c[1], 29, 6, 30, 74); r(c[0], 28, 8, 30, 72); r(c[2], 28, 8, 30, 2);
    r(c[0], 32, 4, 22, 6); r(c[2], 32, 4, 22, 2); r(c[0], 37, 0, 12, 6); r(c[2], 37, 0, 12, 2);
    r(c[1], 31, 13, 1, 52); r(c[1], 54, 13, 1, 52);
    if (kind === 1) {
      // Portholes
      for (i = 0; i < 3; i++) { r(c[2], 38, 14 + i * 16, 10, 12); r(c[2], 37, 16 + i * 16, 12, 8); r('#1c1240', 39, 16 + i * 16, 8, 8); r('#1c1240', 40, 15 + i * 16, 6, 10); r('#5a6fc0', 40, 17 + i * 16, 3, 2); }
      r(c[3], 34, 13, 1, 50); r(c[3], 51, 13, 1, 50);
    } else if (kind === 2) {
      // Sunburst over tall neon tubes
      for (i = 0; i < 5; i++) r(i % 2 ? c[2] : c[3], 34 + i * 4, 14 + Math.abs(i - 2) * 4, 2, 48 - Math.abs(i - 2) * 4);
    } else {
      // HOTEL, reading down
      r('#1c1240', 37, 12, 12, 52); r(c[3], 37, 12, 12, 1); r(c[3], 37, 63, 12, 1); r(c[3], 37, 12, 1, 52); r(c[3], 48, 12, 1, 52);
      ['101101111101101', '111101101101111', '111010010010010', '111100110100111', '100100100100111'].forEach(function (l, k) {
        for (var q = 0; q < 15; q++) if (l[q] === '1') r(c[2], 40 + (q % 3) * 2, 15 + k * 10 + Math.floor(q / 3) * 1.6, 2, 2);
      });
    }
    // Canopy and doors
    r('#1c1240', 36, 70, 14, 10); r(p.lit, 38, 72, 4, 8); r(p.lit, 44, 72, 4, 8); r(c[3], 30, 67, 26, 3); r(c[2], 30, 66, 26, 1);
  }
  // What stands on each lot, one string per column outward from the road. Ten rows that join up at the ends.
  // Dealt by website/tools/moto/deal.js so lookalikes sit as far apart as they can: 1 helipad and 2 hotels
  // in every column. 0-2 striped roof, 3-5 helipad, 6-8 skylights (three colors each), 9 pool,
  // A-I hotels (three colors, three styles each).
  var LOTS = ['084G0B2979', 'C9297561G6', '97E690F932', '5091A8927B', '6G8924H691',
    '491F7909F8', '0B6905C729', '7923G6196G', '56E9198E91', 'C907C29408'];
  // The Everglades have no beach and no city: a grassy bank with lily pads on one side, and on the other
  // cypress stands, ponds, airboats and cabins on stilts, dealt from the same table as the buildings.
  function lily(g, x, y, r, p, bloom) {
    g.fillStyle = p.leaf2; g.beginPath(); g.arc(x + 1, y + 1, r, 0, 7); g.fill();
    g.fillStyle = p.leaf; g.beginPath(); g.moveTo(x, y); g.arc(x, y, r, 0.5, 6.1); g.fill();
    if (bloom) { g.fillStyle = '#ff8fd0'; g.fillRect(x - 2, y - 1, 5, 3); g.fillRect(x - 1, y - 2, 3, 5); g.fillStyle = p.lit; g.fillRect(x, y, 1, 1); }
  }
  function tuft(g, x, y, p) { for (var i = -3; i <= 3; i++) { g.fillStyle = i % 2 ? p.foam : p.leaf; g.fillRect(x + i * 2, y - 7 + Math.abs(i) * 2, 1, 8 - Math.abs(i)); } g.fillStyle = p.leaf2; g.fillRect(x - 6, y + 1, 13, 2); }
  function cypress(g, x, y, r, p) {
    function ball(col, a, b, q) { g.fillStyle = col; g.beginPath(); g.arc(a, b, q, 0, 7); g.fill(); }
    ball('rgba(6,14,20,.4)', x + 5, y + 6, r);
    for (var i = 0; i < 7; i++) ball(p.leaf2, x + Math.cos(i * 0.9) * r * 0.55, y + Math.sin(i * 0.9) * r * 0.55, r * 0.55);
    for (i = 0; i < 6; i++) ball('#2a8544', x - 1 + Math.cos(i * 1.05 + 1) * r * 0.45, y - 1 + Math.sin(i * 1.05 + 1) * r * 0.45, r * 0.38);
    for (i = 0; i < 5; i++) ball(p.leaf, x - 2 + Math.cos(i * 1.26) * r * 0.32, y - 3 + Math.sin(i * 1.26) * r * 0.32, r * 0.2);
  }
  function pond(g, x, y, p) {
    [[p.sand2, 0], [p.foam, 3], [p.sea, 5]].forEach(function (o) {
      g.fillStyle = o[0]; g.beginPath(); g.ellipse(x + 40, y + 44, 40 - o[1], 28 - o[1], 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(x + 54, y + 28, 28 - o[1], 22 - o[1], 0, 0, 7); g.fill();
    });
    g.fillStyle = p.sea2; [[20, 44, 12], [46, 58, 14], [54, 20, 10], [34, 34, 8]].forEach(function (o) { g.fillRect(x + o[0], y + o[1], o[2], 1); });
  }
  function swampLot(g, x, y, p, lot, n) {
    function r(col, a, b, w, h) { g.fillStyle = col; g.fillRect(x + a, y + b, w, h); }
    var i, hue = p.roof[lot % 3], kind = 'ABCDEFGHI'.indexOf(lot);
    if (kind >= 0 && kind % 3 === 0) {
      // Roadside stop: tin roof, wooden porch, a neon gator
      r('rgba(6,14,20,.4)', 6, 14, 84, 68); r('#6b4a30', 0, 50, 86, 28); for (i = 0; i < 7; i++) r('#523722', 0, 53 + i * 4, 86, 1);
      r('#1c1a2c', 6, 44, 74, 22); r(p.lit, 12, 50, 12, 9); r(p.lit, 62, 50, 12, 9); r('#523722', 37, 48, 12, 18);
      r(p.roof[Math.floor(kind / 3)], 2, 8, 82, 38); for (i = 0; i < 10; i++) r('rgba(0,0,0,.2)', 8 + i * 8, 8, 1, 38); r('rgba(255,255,255,.35)', 2, 8, 82, 2);
      r('#12142a', 12, 14, 62, 24); r(p.left, 12, 14, 62, 1); r(p.left, 12, 37, 62, 1); r(p.left, 12, 14, 1, 24); r(p.left, 73, 14, 1, 24);
      ['.......................xx...........', '......x..x..x..x.....xxxxx..........', '....xxxxxxxxxxxxxx.xxxxx.xxxxxxxxxx.', '..xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx', 'xxxx.xxxxxxxxxxxxxxxxxxx.x.x.x.x.x..', 'xx....xxxxxxxxxxxxxxxxxxxxxxxxxxxx..', '.......xxx......xxx.................', '......xxx......xxx..................'].forEach(function (row, b) {
        for (var a = 0; a < row.length; a++) if (row[a] === 'x') r(p.left, 25 + a, 22 + b, 1, 1);
      });
    } else if (lot === '9') { pond(g, x, y, p); lily(g, x + 26, y + 50, 5, p, true); lily(g, x + 38, y + 56, 4, p); lily(g, x + 62, y + 26, 5, p); tuft(g, x + 10, y + 70, p); tuft(g, x + 74, y + 60, p); }
    else if (lot >= 3 && lot <= 5) {
      // An airboat at its dock, seen from above, with the big fan at the back
      pond(g, x, y, p); r('#6b4a30', 0, 38, 30, 12); for (i = 0; i < 6; i++) r('#523722', 2 + i * 5, 38, 1, 12);
      r('rgba(6,14,20,.4)', 38, 20, 22, 46); r('#dfe8ee', 36, 20, 20, 44); r('#dfe8ee', 38, 17, 16, 3); r(hue, 38, 22, 16, 36); r('#1c1a2c', 40, 30, 12, 5); r('#1c1a2c', 40, 39, 12, 5); r('#8b97a5', 42, 48, 8, 8);
      r(p.lit, 34, 58, 24, 1); r('#1c1a2c', 34, 59, 24, 3); r(p.lit, 34, 62, 24, 1); tuft(g, x + 76, y + 70, p);
    } else if (lot >= 6 && lot <= 8) {
      // Cabin on stilts, ridge down the middle
      r('rgba(6,14,20,.45)', 12, 20, 66, 58); r('#6b4a30', 6, 12, 66, 60); for (i = 0; i < 12; i++) r('#523722', 6, 15 + i * 5, 66, 1);
      r(hue, 12, 18, 54, 44); r('rgba(0,0,0,.28)', 12, 40, 54, 22); r(hue, 12, 40, 54, 1); for (i = 0; i < 9; i++) r('rgba(0,0,0,.18)', 15 + i * 6, 18, 1, 44); r('rgba(255,255,255,.4)', 12, 18, 54, 1); r('#1c1a2c', 50, 24, 7, 7); r('#8b97a5', 51, 25, 5, 5);
      r(p.lit, 8, 66, 3, 3); r(p.lit, 67, 66, 3, 3); cypress(g, x + 78, y + 14, 10, p); tuft(g, x + 4, y + 82, p);
    } else {
      // Cypress stand; no two grow the same
      [[20, 22, 17], [58, 18, 14], [40, 52, 19], [72, 56, 14], [12, 62, 12]].forEach(function (o, q) { if ((n + q) % 4) cypress(g, x + o[0] + (n * 5 + q * 3) % 7 - 3, y + o[1] + (n * 3 + q * 5) % 7 - 3, o[2], p); else tuft(g, x + o[0], y + o[1], p); });
    }
  }
  // One side of the road, drawn once per stage and then scrolled round and round. x = 0 is the road's edge.
  function strip(w, p, beach) {
    var c = canvas(Math.max(1, w), STRIP), g = c.getContext('2d'), x, y, i;
    function r(col, x, y, ww, hh) { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), ww, hh); }
    r(p.walk, 0, 0, w, STRIP);
    for (y = 0; y < STRIP; y += 24) r(p.walk2, 0, y, 26, 23);
    r(p.dash, 0, 0, 1, STRIP);
    if (beach) {
      r(p.sand, 27, 0, w, STRIP);
      for (i = 0; i < w * 5; i++) r(p.sand2, rnd(28, w), rnd(0, STRIP), 2, 1);
      // The shore bends back to where it started, so the strip joins up with itself
      for (y = 0; y < STRIP; y++) {
        x = 96 + Math.round(Math.sin(y / STRIP * Math.PI * 4) * 11 + Math.sin(y / STRIP * Math.PI * 14) * 4);
        r(p.sand2, x - 5, y, 5, 1); r(p.foam, x, y, 3, 1); r(p.sea2, x + 3, y, 22, 1); r(p.foam, x + 14, y, y % 13 < 9 ? 1 : 0, 1); r(p.sea, x + 25, y, w, 1);
      }
      for (i = 0; i < w * 1.4; i++) { x = rnd(140, w); r(p.sea2, x, rnd(0, STRIP), 3 + Math.floor(rnd(0, 9)), 1); }
      if (p.swamp) {
        for (y = 14; y < STRIP - 10; y += 26) { tuft(g, Math.round(rnd(40, 80)), y, p); if (y % 3) tuft(g, Math.round(96 + Math.sin(y / STRIP * Math.PI * 4) * 11 + rnd(-6, 2)), y + 10, p); }
        for (y = 40; y < STRIP - 40; y += 160) { cypress(g, 58, y, 14, p); lily(g, 118, y + 50, 4, p, true); lily(g, 126, y + 60, 5, p); lily(g, 116, y + 66, 3, p); }
        for (i = 0; i < w / 26; i++) { x = Math.round(rnd(150, Math.max(151, w))); y = Math.round(rnd(12, STRIP - 12)); lily(g, x, y, 5, p, i % 2); lily(g, x + 9, y + 5, 4, p); }
      } else for (y = 60; y < STRIP - 30; y += 120) {
        // Parasols and towels
        x = rnd(56, 74); r(p.roof[1], x - 14, y + 7, 7, 13); r(p.foam, x - 14, y + 10, 7, 2);
        for (i = 0; i < 8; i++) { g.fillStyle = i % 2 ? p.foam : p.roof[0]; g.beginPath(); g.moveTo(x, y); g.arc(x, y, 9, i * Math.PI / 4, (i + 1) * Math.PI / 4); g.fill(); }
      }
    } else {
      r(p.lot, 27, 0, w, STRIP);
      if (p.swamp) for (i = 0; i < w * 6; i++) r(i % 3 ? p.grid : p.sand2, rnd(28, w), rnd(0, STRIP - 3), 1, i % 3 ? 3 : 2);
      else { for (x = 27; x < w; x += 12) r(p.grid, x, 0, 1, STRIP); for (y = 0; y < STRIP; y += 12) r(p.grid, 27, y, w, 1); }
      var turn = STAGES.indexOf(p) * 3, lot;
      for (y = 6; y < STRIP - 60; y += 96) for (x = 46; x < w; x += 104) {
        var bw = 86, bh = 80, col, k;
        // Each stretch starts at a different row, so they don't repeat each other
        lot = LOTS[Math.round((x - 46) / 104) % LOTS.length].charAt((Math.round((y - 6) / 96) + turn) % 10);
        if (p.swamp) { swampLot(g, x, y, p, lot, Math.round(x / 104) * 3 + Math.round(y / 96)); continue; }
        i = 'ABCDEFGHI'.indexOf(lot);
        if (i >= 0) { hotel(g, x, y, p, p.deco[Math.floor(i / 3)], i % 3); continue; }
        k = Math.floor(lot / 3); col = p.roof[lot % 3];
        if (k === 3) {
          // Checkered court with a pool
          for (i = 0; i < 80; i++) r((i + Math.floor(i / 10)) % 2 ? p.tile : p.lot, x + (i % 10) * 8, y + Math.floor(i / 10) * 9, 8, 9);
          r(p.foam, x + 18, y + 16, 44, 40); r(p.sea2, x + 20, y + 18, 40, 36); r(p.foam, x + 26, y + 26, 12, 1); r(p.foam, x + 38, y + 40, 14, 1); r(p.foam, x + 24, y + 46, 8, 1);
          palm(g, x + 9, y + 62, 0.3, p); palm(g, x + 72, y + 8, 0.1, p);
          continue;
        }
        r('rgba(10,4,30,.4)', x + 6, y + 7, bw, bh); r(p.lit, x, y, bw, bh); r(col, x + 1, y + 1, bw - 2, bh - 2); r('rgba(0,0,0,.22)', x + 5, y + 5, bw - 10, bh - 10);
        if (k === 0) { for (i = 0; i < 6; i++) r(i % 2 ? p.left : p.right, x + 12 + i * 11, y + 14, 6, 34); r(p.lit, x + 12, y + 56, 60, 2); }
        else if (k === 1) { g.strokeStyle = p.lit; g.lineWidth = 2; g.beginPath(); g.arc(x + 43, y + 40, 22, 0, 7); g.stroke(); r(p.lit, x + 35, y + 30, 3, 20); r(p.lit, x + 48, y + 30, 3, 20); r(p.lit, x + 38, y + 39, 10, 3); }
        else { for (i = 0; i < 4; i++) { r(p.walk2, x + 14 + (i % 2) * 34, y + 14 + (i >> 1) * 30, 22, 18); r(p.lot, x + 17 + (i % 2) * 34, y + 17 + (i >> 1) * 30, 16, 12); r(p.right, x + 17 + (i % 2) * 34, y + 22 + (i >> 1) * 30, 16, 1); } }
      }
    }
    // Street palms and lamps along the pavement
    for (y = 40; y < STRIP - 20; y += 80) {
      palm(g, 15, y, y, p);
      if (w > 4) { r('#0d0718', 3, y + 40, 9, 2); r(p.lit, 1, y + 39, 4, 4); }
    }
    return c;
  }
  // Chunky lettering: the site's display font, slanted, drawn small without smoothing.
  var words = {};
  function word(text, size, colors) {
    var key = text + size + colors.join(); if (words[key]) return words[key];
    var m = canvas(1, 1).getContext('2d'), font = size + 'px "Archivo Black", "Arial Black", sans-serif'; m.font = font;
    var w = Math.ceil(m.measureText(text).width + size * 0.3) + 4, h = Math.ceil(size * 1.15), n = colors.length - 1;
    var a = canvas(w, h), g = a.getContext('2d', { willReadFrequently: true }); g.font = font; g.textBaseline = 'alphabetic';
    g.setTransform(1, 0, -0.2, 1, size * 0.2 + 1, 0); g.fillText(text, 0, size * 0.92);
    var d = g.getImageData(0, 0, w, h), out = canvas(w + n, h + n), o = out.getContext('2d');
    for (var i = n; i >= 0; i--) {
      o.fillStyle = colors[i];
      for (var y = 0; y < h; y++) for (var x = 0, s = -1; x <= w; x++) {
        var on = x < w && d.data[(y * w + x) * 4 + 3] > 120;
        if (on && s < 0) s = x; else if (!on && s >= 0) { o.fillRect(s + i, y + i, x - s, 1); s = -1; }
      }
    }
    if (Object.keys(words).length > 60) words = {};
    return (words[key] = out);
  }

  /* ---- Sound: an original synth loop and effects. Shares the aim drill's sound on/off choice. ---- */
  var ac = null, out = null, echo = null, noiseBuf = null, pump = null;
  function soundOn() { return store('aimSound') !== 'off'; }
  function audio() {
    if (ac) return ac;
    var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    ac = new AC(); out = ac.createGain(); out.gain.value = soundOn() ? 0.5 : 0;
    var squeeze = ac.createDynamicsCompressor(); out.connect(squeeze); squeeze.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    for (var d = noiseBuf.getChannelData(0), i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return ac;
  }
  function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function tone(type, f, f2, t, dur, vol, dest, cut) {
    var o = ac.createOscillator(), g = ac.createGain(), last = g; o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    if (cut) { last = ac.createBiquadFilter(); last.type = 'lowpass'; last.Q.value = 5; last.frequency.setValueAtTime(cut, t); last.frequency.exponentialRampToValueAtTime(cut / 4, t + dur); g.connect(last); }
    o.connect(g); last.connect(dest || out); o.start(t); o.stop(t + dur + 0.03);
  }
  function hiss(t, dur, vol, type, f, f2, dest) {
    var s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; q.type = type; q.frequency.setValueAtTime(f, t);
    if (f2) q.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(q); q.connect(g); g.connect(dest || out); s.start(t); s.stop(t + dur + 0.03);
  }
  function sfx(kind) {
    if (!ac) return;
    var t = ac.currentTime + 0.003;
    if (kind === 'lane') hiss(t, 0.09, 0.09, 'bandpass', 900, 2600);
    else if (kind === 'close') { hiss(t, 0.28, 0.3, 'bandpass', 3200, 500); tone('square', hz(81), hz(88), t, 0.12, 0.07); }
    else if (kind === 'stage') [69, 72, 76, 81].forEach(function (m, i) { tone('square', hz(m), null, t + i * 0.07, 0.16, 0.07); });
    else if (kind === 'crash') { hiss(t, 0.9, 0.7, 'lowpass', 5000, 120); tone('sawtooth', 190, 28, t, 0.7, 0.4); tone('square', 90, 30, t, 0.4, 0.25); }
  }
  // Eight bars at 116 bpm, A minor: rolling saw bass, four on the floor, wide pads, a lead with echo.
  var BASS = [45, 45, 41, 41, 48, 48, 43, 40];
  var PADS = [[57, 60, 64], [57, 60, 64], [57, 60, 65], [57, 60, 65], [55, 60, 64], [55, 60, 64], [55, 59, 62], [56, 59, 64]];
  var _ = 0, LEAD = [
    76, _, _, 76, _, _, 74, _, 72, _, _, 74, _, _, 69, _, _, _, _, _, 69, _, 72, _, 74, _, _, 76, _, _, _, _,
    77, _, _, 77, _, _, 76, _, 72, _, _, 69, _, _, 72, _, _, _, _, _, 72, _, 74, _, 76, _, _, 77, _, _, _, _,
    79, _, _, 79, _, _, 76, _, 74, _, _, 72, _, _, 76, _, _, _, _, _, 72, _, 74, _, 76, _, _, 79, _, _, _, _,
    81, _, _, 79, _, _, 74, _, 71, _, _, 74, _, _, 79, _, 80, _, _, 76, _, _, 71, _, 76, _, 80, _, 83, _, _, _];
  var music = {
    timer: null, bus: null, beatAt: 0,
    start: function () {
      if (!audio()) return;
      if (ac.state === 'suspended') ac.resume();
      this.stop();
      var bus = this.bus = ac.createGain(), step = 60 / 116 / 4, next = ac.currentTime + 0.06, i = 0, me = this; bus.connect(out);
      pump = ac.createGain(); pump.connect(bus); // dips on every kick
      echo = ac.createDelay(1); echo.delayTime.value = step * 3; var back = ac.createGain(); back.gain.value = 0.38; echo.connect(back); back.connect(echo); echo.connect(bus);
      (function run() {
        while (next < ac.currentTime + 0.15) {
          var s = i % 128, bar = s >> 4, b = s % 16, round = Math.floor(i / 128) % 4;
          if (b % 4 === 0) {
            tone('sine', 160, 42, next, 0.17, 0.55, bus); me.beatAt = next;
            pump.gain.setValueAtTime(0.35, next); pump.gain.linearRampToValueAtTime(1, next + step * 3);
          }
          if (b === 4 || b === 12) { hiss(next, 0.17, 0.26, 'bandpass', 1900, 1200, bus); tone('triangle', 210, 120, next, 0.1, 0.18, bus); }
          hiss(next, b % 4 === 2 ? 0.07 : 0.025, b % 4 === 2 ? 0.07 : 0.03, 'highpass', 8000, 0, bus);
          tone('sawtooth', hz(BASS[bar] - 12 + (b % 4 === 3 ? 12 : 0)), null, next, step * 0.95, 0.2, pump, 900 + 500 * Math.sin(i / 40));
          if (b === 0) PADS[bar].forEach(function (m) { tone('sawtooth', hz(m) * 1.004, null, next, step * 17, 0.035, pump, 2400); tone('sawtooth', hz(m) * 0.996, null, next, step * 17, 0.035, pump, 2400); });
          if (round && LEAD[s]) { tone('square', hz(LEAD[s] - (round === 1 ? 12 : 0)), null, next, step * 3, 0.05, bus, 4200); tone('square', hz(LEAD[s] - (round === 1 ? 12 : 0)), null, next, step * 2, 0.022, echo, 3000); }
          if (round !== 1) tone('triangle', hz(PADS[bar][b % 3] + 12), null, next, step, 0.045, echo);
          next += step; i++;
        }
        me.timer = setTimeout(run, 30);
      })();
    },
    stop: function () {
      clearTimeout(this.timer);
      if (this.bus) { var b = this.bus; b.gain.setTargetAtTime(0, ac.currentTime, 0.05); setTimeout(function () { b.disconnect(); }, 500); this.bus = null; }
    },
    muffle: function (low) { if (this.bus) this.bus.gain.setTargetAtTime(low ? 0.3 : 1, ac.currentTime, 0.12); }
  };
  function setSound(on) {
    store('aimSound', on ? 'on' : 'off');
    if (out) out.gain.setTargetAtTime(on ? 0.5 : 0, ac.currentTime, 0.02);
    showSound();
  }
  function showSound() { if (G) { G.sound.textContent = soundOn() ? 'Sound on' : 'Sound off'; G.sound.setAttribute('aria-pressed', String(soundOn())); } }

  /* ---- The page around the game ---- */
  var CSS = '.moto{position:fixed;inset:0;z-index:1000;overflow:hidden;background:#0e0b26;color:#fff;font:500 16px/1.4 Archivo,Arial,sans-serif;touch-action:none;user-select:none;-webkit-user-select:none}' +
    '.moto canvas{position:absolute;left:50%;top:50%;image-rendering:pixelated;transform-origin:50% 60%}' +
    '.moto-lines{position:absolute;inset:0;pointer-events:none;background:repeating-linear-gradient(0deg,rgba(8,2,28,.2) 0 1px,transparent 1px 3px),radial-gradient(ellipse at 50% 55%,transparent 60%,rgba(10,2,34,.3))}' +
    '.moto-bar{position:absolute;right:0;bottom:0;left:0;display:flex;justify-content:space-between;align-items:center;gap:12px;padding:10px 16px calc(10px + env(safe-area-inset-bottom,0px));pointer-events:none;font-size:14px;text-shadow:0 1px 3px #0e0b26,0 0 6px #0e0b26}' +
    '.moto-bar p{margin:0}.moto button{font:inherit;color:inherit;cursor:pointer;pointer-events:auto}' +
    '.moto-small{min-height:44px;padding:0 14px;border:0;border-radius:3px;background:rgba(14,11,38,.72)}' +
    '.moto-god{position:absolute;top:92px;left:0;right:0;display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:8px;padding:0 12px;font-size:14px;pointer-events:none}.moto-god span{min-width:74px;text-align:center;font-weight:700;color:#ffd23f;text-shadow:0 1px 3px #0e0b26,0 0 6px #0e0b26}' +
    '.moto-panel{position:absolute;left:0;right:0;top:62%;display:grid;justify-items:center;gap:12px;padding:0 20px;text-align:center;text-shadow:0 1px 3px #0e0b26,0 0 10px #0e0b26,0 0 10px #0e0b26}' +
    '.moto-panel p{margin:0;max-width:30em}.moto-panel .nums{font-size:20px;font-weight:700}' +
    '.moto .moto-go{min-height:52px;padding:0 30px;border:0;background:#ff2e93;color:#14062e;font:400 20px/1 "Archivo Black",Arial,sans-serif;transform:skewX(-10deg);box-shadow:5px 5px 0 #19e3f2;text-shadow:none}' +
    '.moto button:focus-visible{outline:3px solid #fff;outline-offset:3px}@media(hover:hover){.moto-go:hover{background:#ffd23f!important}}' +
    '@media(max-height:480px){.moto-panel{top:54%;gap:8px}.moto-panel .how{display:none}}';

  function open() {
    if (!document.getElementById('moto-css')) { var st = el('style'); st.id = 'moto-css'; st.textContent = CSS; document.head.appendChild(st); }
    var touch = matchMedia('(hover: none) and (pointer: coarse)').matches;
    var box = el('div', 'moto'); box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Motorcycle game');
    var cv = canvas(10, 10), bar = el('div', 'moto-bar'), sound = el('button', 'moto-small'), quit;
    cv.setAttribute('aria-hidden', 'true');
    sound.type = 'button'; sound.title = 'Sound (M)'; sound.addEventListener('click', function () { setSound(!soundOn()); sound.blur(); });
    if (touch) { quit = el('button', 'moto-small', 'Tap here to go back'); quit.type = 'button'; quit.addEventListener('click', close); }
    else quit = el('p', '', 'Press Esc at any time to go back');
    bar.appendChild(sound); bar.appendChild(quit);
    box.appendChild(cv); box.appendChild(el('div', 'moto-lines')); box.appendChild(bar);
    G = { box: box, cv: cv, g: cv.getContext('2d', { alpha: false }), sound: sound, touch: touch, was: document.activeElement, mode: 'title', dist: 0, best: +store('motoBest') || 0, last: 0, clock: 0, stageFrom: -1 };
    var base = sprite(BIKE, BIKE_C);
    G.bike = [-18, -11, -5, 0, 5, 11, 18].map(function (d) { return turned(base, d); });
    G.cars = {};
    ['sedan', 'wedge', 'open', 'van', 'truck'].forEach(function (k) { G.cars[k] = PAINT.map(function (p) { return carSprite(k, p); }); });
    var fish = dolphinSprite(), back = flipped(fish), beats = [-1, -0.5, 0, 0.5, 1];
    G.fish = []; for (var d = -60; d <= 60; d += 10) G.fish.push([turned(fish, d), turned(back, -d)]);
    G.wild = { turtle: beats.map(turtleSprite), ray: beats.map(raySprite), pelican: beats.map(pelicanSprite), jelly: beats.map(jellySprite), flamingo: beats.map(flamingoSprite), gator: beats.map(gatorSprite), manatee: beats.map(manateeSprite) };
    G.shade = {}; Object.keys(G.wild).forEach(function (k) { G.shade[k] = G.wild[k].map(shadow); });
    G.animals = []; G.spray = []; G.next = 3; G.turns = [];
    reset();
    document.body.appendChild(box);
    root.classList.add('aiming'); // the same switch as the aim drill: page stops scrolling, song and pictures pause
    layout(); showSound(); music.start(); music.muffle(true); panel();
    // Quick taps must not make an iPad zoom in, which it can do even with touch-action set
    box.addEventListener('touchend', function (e) { if (e.cancelable && (!e.target.closest('button') || e.target.closest('.moto-god'))) e.preventDefault(); }, { passive: false });
    box.addEventListener('pointerdown', down); box.addEventListener('pointermove', moved);
    box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
    window.addEventListener('resize', layout); document.addEventListener('visibilitychange', away); window.addEventListener('blur', away);
    // Lettering is cached, so draw it again once the display font is in
    if (document.fonts && document.fonts.load) document.fonts.load('20px "Archivo Black"').then(function () { words = {}; });
    G.raf = requestAnimationFrame(frame);
  }
  function close() {
    if (!G) return;
    cancelAnimationFrame(G.raf); music.stop(); G.box.remove();
    window.removeEventListener('resize', layout); document.removeEventListener('visibilitychange', away); window.removeEventListener('blur', away);
    var was = G.was; G = null; root.classList.remove('aiming');
    if (was && was.focus) was.focus({ preventScroll: true });
  }
  function layout() {
    if (!G) return;
    // One art pixel is a whole number of screen pixels: about 380 of them down the window, and never
    // so big that the five lanes don't fit across it.
    var dpr = window.devicePixelRatio || 1, w = innerWidth * dpr, h = innerHeight * dpr;
    var s = Math.max(1, Math.min(Math.round(h / 380), Math.floor(w / (ROAD + 12))));
    // A little larger than the window, so the sway never shows an edge
    var over = calm ? 0 : 1; G.W = Math.ceil(w / s * (1 + over * 0.03) + over * h / s * 0.03) + 2; G.H = Math.ceil(h / s * (1 + over * 0.03) + over * w / s * 0.03) + 2;
    if ((G.W - ROAD) % 2) G.W++;
    G.vh = h / s; G.top = Math.floor((G.H - G.vh) / 2); G.vw = w / s; G.px = s / dpr;
    G.cv.width = G.W; G.cv.height = G.H; G.cv.style.width = G.W * s / dpr + 'px'; G.cv.style.height = G.H * s / dpr + 'px';
    G.cv.style.margin = -G.H * s / dpr / 2 + 'px 0 0 ' + -G.W * s / dpr / 2 + 'px';
    G.rx = (G.W - ROAD) / 2;
    // The rider always sees the same length of road ahead, however tall the window is
    G.py = G.top + Math.min(Math.round(G.vh - 74), 318);
    var side = Math.max(1, G.rx - 3);
    if (side !== G.side) { G.side = side; G.strips = STAGES.map(function (p) { return [strip(side, p, true), strip(side, p, false)]; }); }
  }
  function panel() {
    var old = G.box.querySelector('.moto-panel'); if (old) old.remove();
    if (G.mode === 'run') return;
    var p = el('div', 'moto-panel'), go = el('button', 'moto-go', G.mode === 'title' ? 'Ride' : G.mode === 'pause' ? 'Keep riding' : 'Ride again'); go.type = 'button';
    if (G.mode === 'over') p.appendChild(el('p', 'nums', (G.isBest ? 'New best: ' : '') + G.score.toLocaleString('en-US') + ' points' + (G.isBest ? '' : ' · Best ' + G.best.toLocaleString('en-US'))));
    if (G.mode === 'over') p.appendChild(el('p', '', G.closeCalls + (G.closeCalls === 1 ? ' close call' : ' close calls') + ', top speed ' + mph(G.v) + ' mph'));
    if (G.mode === 'title') p.appendChild(el('p', 'how', (G.touch ? 'Tap the left or right side to change lanes, or hold and slide your finger.' : 'Left and right arrows to change lanes, or hold the mouse button and slide.') + ' Dodge at the last second for bonus points.'));
    p.appendChild(go); if (!G.touch) p.appendChild(el('p', '', 'or press Enter'));
    go.addEventListener('click', start); G.box.insertBefore(p, G.box.lastChild); if (!G.touch) go.focus({ preventScroll: true });
  }
  function away(e) { if (G && G.mode === 'run' && (e.type === 'blur' || document.hidden)) { G.mode = 'pause'; music.muffle(true); panel(); } }

  /* ---- God mode ---- */
  var PACE = [0.5, 1, 2, 3, 5];
  function god() {
    G.god = !G.god; G.pace = 1; G.taps = [];
    if (G.god) G.cheated = true;
    else G.traffic.forEach(function (c) { c.ghost = true; }); // whatever is on the road now can't hit you
    var row = G.box.querySelector('.moto-god'); if (row) row.remove();
    if (!G.god) return;
    row = el('div', 'moto-god'); row.setAttribute('role', 'group'); row.setAttribute('aria-label', 'God mode');
    [['Slower', function () { pace(-1); }], ['', null], ['Faster', function () { pace(1); }], ['Next level', skip], ['God mode off', god]].forEach(function (b) {
      if (!b[1]) { G.paceText = el('span'); row.appendChild(G.paceText); return; }
      var e = el('button', 'moto-small', b[0]); e.type = 'button';
      // Acts on the press, so fast taps all count and never zoom an iPad; a click without a press is a keyboard or a screen reader
      e.addEventListener('pointerdown', function (ev) { ev.preventDefault(); b[1](); });
      e.addEventListener('click', function (ev) { if (!ev.detail) b[1](); });
      row.appendChild(e);
    });
    G.box.appendChild(row); pace(0);
  }
  function pace(d) { G.pace = PACE[Math.max(0, Math.min(PACE.length - 1, PACE.indexOf(G.pace) + d))]; G.paceText.textContent = G.pace + 'x speed'; }
  function skip() { if (G.mode === 'run' && G.edge === null) G.t = (Math.floor(G.t / 26) + 1) * 26 + 0.01; }
  // Five taps on the big title within three seconds
  function secretTap(e) {
    if (G.mode === 'run' || e.target.closest('button') || e.clientY > innerHeight * 0.55 || Math.abs(e.clientX - innerWidth / 2) > 260) return;
    var now = Date.now(); G.taps = (G.taps || []).filter(function (t) { return now - t < 3000; }); G.taps.push(now);
    if (G.taps.length >= 5) god();
  }

  /* ---- Playing ---- */
  function reset() {
    G.t = 0; G.v = 230; G.lane = 2; G.x = laneX(2); G.traffic = []; G.gap = 120; G.open = [0, 1, 2, 3, 4]; G.points = 0; G.score = 0; G.combo = 0; G.comboT = 0; G.closeCalls = 0;
    G.bits = []; G.trail = []; G.pops = []; G.shake = 0; G.flash = 0; G.crashed = 0; G.stage = 0; G.edge = null; G.banner = null; G.isBest = false; G.dist = 0; G.cheated = !!G.god;
  }
  function laneX(i) { return i * LANE + LANE / 2; }
  function mph(v) { return Math.round(v * 0.36); }
  function start() {
    touchAt = null;
    if (G.mode === 'pause') G.mode = 'run';
    else { reset(); G.mode = 'run'; G.banner = { text: STAGES[0].name, t: 0 }; }
    if (ac && ac.state === 'suspended') ac.resume();
    if (!music.bus) music.start();
    music.muffle(false); panel(); G.last = 0;
  }
  function steer(d) {
    if (!G || G.mode !== 'run') return;
    var n = Math.max(0, Math.min(LANES - 1, G.lane + d)); if (n === G.lane) return;
    G.lane = n; sfx('lane');
  }
  function gameKey(e) {
    var k = e.key && e.key.length === 1 ? e.key.toLowerCase() : e.key;
    e.stopImmediatePropagation(); // the page's own shortcuts stay quiet while the game is up
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (!e.repeat && k.length === 1) {
      G.typed = ((G.typed || '') + k).slice(-3);
      if (G.typed === 'god') { G.typed = ''; e.preventDefault(); god(); return; }
    }
    if (G.god && (k === 'ArrowUp' || k === 'ArrowDown')) { e.preventDefault(); pace(k === 'ArrowUp' ? 1 : -1); return; }
    if (G.god && k === 'n') { if (!e.repeat) skip(); return; }
    if (k === 'Escape') { e.preventDefault(); close(); }
    else if (k === 'Tab') return;
    else if (k === 'm') { if (!e.repeat) setSound(!soundOn()); }
    else if (k === 'ArrowLeft' || k === 'a') { e.preventDefault(); if (!e.repeat) steer(-1); }
    else if (k === 'ArrowRight' || k === 'd') { e.preventDefault(); if (!e.repeat) steer(1); }
    else if (k === 'Enter' || k === ' ') {
      if (e.target === G.sound) return; // that button does its own thing
      e.preventDefault(); if (!e.repeat && G.mode !== 'run' && !(G.mode === 'over' && G.crashed < 0.45)) start();
    } else if (/^Arrow|^Page|^Home$|^End$/.test(k)) e.preventDefault();
  }
  // A tap changes lanes the moment it lands. If the finger (or the mouse button) then stays down on the
  // road or starts to slide, the rider goes to whichever lane is under it until it lifts.
  var touchAt = null, HOLD = 0.22;
  function down(e) {
    secretTap(e);
    if (e.target.closest('button') || G.mode !== 'run') return;
    touchAt = e.button ? null : { from: e.clientX, x: e.clientX, id: e.pointerId, t: 0, on: false };
    try { G.box.setPointerCapture(e.pointerId); } catch (err) { /* it still works inside the window */ }
    steer(e.clientX < innerWidth / 2 ? -1 : 1);
  }
  function moved(e) {
    if (!touchAt || e.pointerId !== touchAt.id) return;
    if (!e.buttons) { touchAt = null; return; }
    touchAt.x = e.clientX;
    // Thumbs resting beside the road roll a little on every tap, so out there it takes a longer slide
    if (Math.abs(touchAt.x - touchAt.from) > (offRoad(touchAt.from) ? 36 : 14)) touchAt.on = true;
    follow();
  }
  function up(e) { if (touchAt && e.pointerId === touchAt.id) touchAt = null; }
  function roadX(x) { return (x - innerWidth / 2) / G.px + ROAD / 2; }
  function offRoad(x) { x = roadX(x); return x < 0 || x > ROAD; }
  function follow() {
    if (!touchAt || !touchAt.on || G.mode !== 'run') return;
    var x = roadX(touchAt.x), n = Math.max(0, Math.min(LANES - 1, Math.floor(x / LANE)));
    // A few pixels over the line before it counts, so a finger resting on a line doesn't flicker
    if (n !== G.lane && (Math.abs(n - G.lane) > 1 || Math.abs(x - laneX(G.lane)) > LANE / 2 + 4)) steer(n - G.lane);
  }

  // A row of traffic. From every gap in the last row there is a gap in this one at most two lanes
  // over, and rows are far enough apart to get there, so no lane ever turns out to be a dead end.
  function addRow() {
    var hard = Math.min(1, G.t / 80), most = Math.min(4, 1 + Math.floor(rnd(0.4, 2 + hard * 2))), cars, open, len = 0;
    for (var tries = 0; ; tries++) {
      cars = []; open = [0, 1, 2, 3, 4];
      var n = tries > 40 ? 1 : tries > 20 ? Math.min(most, 2) : most;
      if (Math.random() < 0.8) cars.push({ lane: open.splice(G.lane, 1)[0] }); // no sitting still
      while (cars.length < n) cars.push({ lane: open.splice(Math.floor(Math.random() * open.length), 1)[0] });
      cars.forEach(function (c) {
        c.kind = Math.random() < 0.1 ? 'truck' : pick(['sedan', 'sedan', 'wedge', 'wedge', 'open', 'van']);
        // Later on, some signal and move over into a gap, as long as another gap is left
        var d = Math.random() < 0.5 ? -1 : 1, spot = open.indexOf(c.lane + d);
        if (G.t > 18 && c.kind !== 'truck' && spot >= 0 && open.length > 1 && Math.random() < 0.16 + hard * 0.14) { c.dir = d; open.splice(spot, 1); }
      });
      if (G.open.every(function (o) { return open.some(function (p) { return Math.abs(o - p) <= 2; }); })) break;
    }
    G.open = open;
    cars.forEach(function (c) {
      var img = pick(G.cars[c.kind]);
      G.traffic.push({ x: laneX(c.lane), y: -img.height - 4 + G.top, w: img.width, h: img.height, img: img, dir: c.dir, to: c.dir ? laneX(c.lane + c.dir) : null });
      len = Math.max(len, img.height);
    });
    G.gap = len + 42 + G.v * (0.46 - 0.17 * hard) + rnd(0, 36);
  }
  function crash(car) {
    G.mode = 'over'; G.crashed = 0; G.shake = calm ? 0 : 9; G.flash = 1; sfx('crash'); music.muffle(true);
    for (var i = 0; i < 90; i++) {
      var a = rnd(0, 6.28), s = rnd(20, 260);
      G.bits.push({ x: G.x, y: G.py, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, s: pick([1, 2, 2, 3, 4]), c: pick(['#ff2e93', '#ffd23f', '#19e3f2', '#ffffff', '#ff8a3c', '#8f5bff']), l: rnd(0.4, 1.5) });
    }
    if (G.score > G.best && !G.cheated) { G.isBest = G.score > 0; G.best = G.score; store('motoBest', G.best); }
    panel();
  }
  // Wildlife, only for show: when there is plenty of open water, something comes by every few seconds, one
  // kind at a time, and each stretch of road has its own two kinds. It keeps up with the rider, so it stays in view far longer than the scenery does.
  var LEAP = 1.55, BIRDS = { pelican: true, flamingo: true };
  function wildlife(dt, speed) {
    var x0 = (G.W - G.vw) / 2 + 2, x1 = G.rx - 128, room = x1 - x0, low = G.top + G.vh; // deep water, left of the shore
    G.spray = G.spray.filter(function (s) { s.x += s.vx * dt; s.y += s.vy * dt + speed * 0.2 * dt; if (!s.ring) s.vy += 130 * dt; return (s.l -= dt) > 0; });
    if (room < 46) { G.animals = []; return; }
    speed = Math.min(speed, 480); // god mode doesn't rush them
    if (G.wildAt !== G.stage) { G.wildAt = G.stage; G.turns = []; G.next = Math.min(G.next, 3); } // a new stretch soon shows its own
    if (!G.animals.length && (G.next -= dt) <= 0) {
      G.next = rnd(5, 8.5);
      if (!G.turns.length) G.turns = STAGES[G.stage].wild.slice();
      var kind = G.turns.shift(), x = room < 76 ? x0 + room / 2 : rnd(x0 + 34, x1 - 34), i;
      if (kind === 'dolphin') {
        var dir = Math.random() < 0.5 ? -1 : 1, span = Math.max(24, Math.min(58, room - 34));
        G.animals.push({ kind: kind, x: dir > 0 ? x0 + 17 + rnd(0, Math.max(0, room - 34 - span)) : x1 - 17 - rnd(0, Math.max(0, room - 34 - span)), y: G.top + rnd(0.36, 0.5) * G.vh, dir: dir, span: span, left: 3, t: 0, up: false });
      } else if (kind === 'jelly') {
        [[-10, 0], [13, 22], [-8, 48]].forEach(function (o, i) { G.animals.push({ kind: kind, x: x + o[0], y: G.top - 26 - o[1], t: i * 0.9 }); });
      } else if (BIRDS[kind]) {
        // Three in a V where there is room, otherwise in single file. They overtake.
        for (i = 0; i < 3; i++) G.animals.push({ kind: kind, x: room < 130 ? x : Math.max(x0 + 60, Math.min(x1 - 50, x)) + [0, -36, 36][i], y: low + 20 + (room < 130 ? i * 52 : i ? 30 : 0), t: i * 0.3 });
      } else G.animals.push({ kind: kind, x: x, y: G.top - 36, t: 0 });
    }
    G.animals = G.animals.filter(function (a) {
      a.t += dt;
      if (BIRDS[a.kind]) { a.y -= 62 * dt; return a.y > G.top - 30; }
      if (a.kind !== 'dolphin') { a.y += (24 + speed * 0.09) * dt; a.sway = Math.sin(a.t * 0.8) * 5; return a.y < low + 36; }
      a.y += speed * 0.05 * dt;
      if (a.t >= 0 && !a.up) { a.up = true; splash(a.x, a.y, 16); }
      if (a.t < LEAP) return true;
      a.x += a.dir * a.span; splash(a.x, a.y, 30); a.t = -1.5; a.up = false;
      // On to the next leap, turning round under water when the shore or the window's edge is near
      if (a.x + a.dir * (a.span + 22) > x1 || a.x + a.dir * (a.span + 22) < x0) a.dir = -a.dir; else a.x += a.dir * 8;
      return --a.left > 0;
    });
  }
  function splash(x, y, n) {
    G.spray.push({ ring: true, x: x, y: y, vx: 0, vy: 0, l: 0.9 });
    for (var i = 0; i < n; i++) G.spray.push({ x: x + rnd(-7, 7), y: y, vx: rnd(-42, 42), vy: rnd(-92, -24), l: rnd(0.45, 1), s: pick([1, 2, 2, 3]) });
  }
  function drawWildlife() {
    var g = G.g;
    G.spray.forEach(function (s) {
      g.fillStyle = '#ffffff';
      if (!s.ring) { g.fillRect(Math.round(s.x), Math.round(s.y), s.s, s.s); return; }
      var w = Math.round(12 + (0.9 - s.l) * 36), x = Math.round(s.x - w / 2), y = Math.round(s.y); g.globalAlpha = Math.min(1, s.l * 1.5);
      g.fillRect(x + 2, y - 3, w - 4, 1); g.fillRect(x + 2, y + 4, w - 4, 1); g.fillRect(x, y - 2, 2, 2); g.fillRect(x + w - 2, y - 2, 2, 2); g.fillRect(x - 1, y, 2, 2); g.fillRect(x + w - 1, y, 2, 2); g.fillRect(x, y + 2, 2, 2); g.fillRect(x + w - 2, y + 2, 2, 2);
      g.globalAlpha = 1;
    });
    G.animals.forEach(function (a) {
      if (a.kind !== 'dolphin') {
        var bird = BIRDS[a.kind], set = G.wild[a.kind];
        // Pelicans flap a few times, then glide; flamingos never stop
        var beat = bird ? (a.kind === 'flamingo' || a.t % 3.2 < 1.5 ? Math.sin(a.t * (a.kind === 'flamingo' ? 9 : 12.566)) : 0) : Math.sin(a.t * (a.kind === 'ray' ? 2.6 : a.kind === 'manatee' ? 2 : 3)), f = Math.round(beat * 2) + 2;
        var im = set[f], px = Math.round(a.x + (a.sway || 0) - im.width / 2), py = Math.round(a.y - im.height / 2);
        if (a.kind === 'jelly') { g.fillStyle = '#ff5fc4'; for (var r = 24; r > 8; r -= 5) { g.globalAlpha = 0.07 + 0.03 * beat; g.beginPath(); g.arc(px + 17, py + 14, r, 0, 7); g.fill(); } }
        else { g.globalAlpha = bird ? 0.28 : 0.35; g.drawImage(G.shade[a.kind][f], px + (bird ? 12 : 4), py + (bird ? 20 : 6)); }
        g.globalAlpha = 1; g.drawImage(im, px, py);
        return;
      }
      if (a.t < 0) return;
      var u = a.t / LEAP, x = a.x + a.dir * a.span * u, high = 4 * u * (1 - u), img = G.fish[Math.round((u * 2 - 1) * 6) + 6][a.dir > 0 ? 0 : 1];
      g.fillStyle = 'rgba(8,2,40,.35)'; g.fillRect(Math.round(x) - 17, Math.round(a.y), 34, 4); g.fillRect(Math.round(x) - 12, Math.round(a.y) - 1, 24, 6);
      // Only what is above the water shows, so it slides out of the sea and back in
      g.save(); g.beginPath(); g.rect(0, 0, G.W, Math.round(a.y) + 3); g.clip();
      g.drawImage(img, Math.round(x - img.width / 2), Math.round(a.y + 24 - high * 62 - img.height / 2)); g.restore();
    });
  }
  function step(dt) {
    G.clock += dt;
    var run = G.mode === 'run', i;
    G.shake = Math.max(0, G.shake - dt * 16); G.flash = Math.max(0, G.flash - dt * 3.5);
    if (G.mode === 'pause') return;
    var speed = G.mode === 'over' ? G.v * Math.max(0, 1 - G.crashed * 1.6) : G.v; // the world glides to a stop after a crash
    if (G.mode === 'over') G.crashed += dt;
    G.dist += (speed * 1.55) * dt;
    wildlife(dt, speed);
    G.bits = G.bits.filter(function (b) { b.x += b.vx * dt; b.y += b.vy * dt + speed * 0.4 * dt; b.vx *= 1 - 2 * dt; b.vy *= 1 - 2 * dt; return (b.l -= dt) > 0; });
    G.pops = G.pops.filter(function (p) { p.y += speed * 0.06 * dt; return (p.t += dt) < 0.8; });
    if (G.banner && (G.banner.t += dt) > 2.2) G.banner = null;
    if (G.edge !== null && (G.edge += speed * 1.55 * dt) > G.H) { G.stage = (G.stage + 1) % STAGES.length; G.edge = null; }
    if (G.mode === 'over') { G.traffic.forEach(function (c) { c.y -= Math.min(G.crashed, 1) * 120 * dt - speed * dt; }); return; }

    // Steering: a quick glide between lanes, a touch over a tenth of a second for each
    var want = laneX(G.lane), dx = want - G.x, most = LANE / 0.105 * dt;
    if (run) { G.x += Math.abs(dx) < most ? dx : Math.sign(dx) * most; G.lean = Math.abs(dx) < 1 ? 0 : Math.sign(dx) * Math.min(3, Math.ceil(Math.abs(dx) / 7)); }
    G.trail.unshift({ x: G.x }); if (G.trail.length > 26) G.trail.pop();
    if (!run) return;

    if (touchAt && !touchAt.on && (touchAt.t += dt) > HOLD && !offRoad(touchAt.x)) { touchAt.on = true; follow(); }
    var pace = G.god ? G.pace : 1; // faster in god mode, and the levels come sooner to match
    G.t += dt * pace; G.v = (230 + 250 * (1 - Math.exp(-G.t / 42))) * pace;
    G.points += G.v * dt / 10; G.comboT -= dt; if (G.comboT <= 0) G.combo = 0;
    if ((G.gap -= G.v * dt) <= 0) addRow();
    if (Math.floor(G.t / 26) !== G.stageFrom && G.edge === null) {
      if (G.t > 26) { G.edge = 0; G.banner = { text: STAGES[(G.stage + 1) % STAGES.length].name, t: 0 }; sfx('stage'); }
      G.stageFrom = Math.floor(G.t / 26);
    }
    for (i = G.traffic.length - 1; i >= 0; i--) {
      var c = G.traffic[i], rel = c.y - G.top; c.y += G.v * dt;
      if (c.to !== null && rel > 40) { var m = c.to - c.x, q = G.v * 0.24 * dt; c.x += Math.abs(m) < q ? m : Math.sign(m) * q; }
      var side = Math.abs(c.x - G.x), touchX = c.w / 2 + 4;
      var hits = c.y + 3 < G.py + 16 && c.y + c.h - 3 > G.py - 17;
      if (G.god || c.ghost) c.done = true; // straight through, and no points for it
      else if (side < touchX) { c.near = G.t; if (hits) { crash(c); return; } }
      // A close call: you were in its way moments before it reached you
      if (hits && !c.done) {
        c.done = true;
        if (c.near && G.t - c.near < 0.24) {
          G.combo = Math.min(G.combo + 1, 9); G.comboT = 3; G.closeCalls++; G.points += 50 * G.combo; if (!calm) G.shake = 1.6;
          G.pops.push({ x: (c.x + G.x) / 2, y: G.py - 34, t: 0, text: '+' + 50 * G.combo }); sfx('close');
        }
      }
      if (c.y > G.H + 10) G.traffic.splice(i, 1);
    }
    G.score = Math.floor(G.points);
  }

  /* ---- Drawing ---- */
  function ground(ix, y0, y1) {
    var g = G.g, p = STAGES[ix], d = Math.floor(G.dist), off = d % STRIP, s = G.strips[ix], y, i;
    if (y1 <= y0) return;
    g.save(); g.beginPath(); g.rect(0, y0, G.W, y1 - y0); g.clip();
    g.fillStyle = p.road; g.fillRect(G.rx - 3, y0, ROAD + 6, y1 - y0);
    g.fillStyle = p.road2; for (i = 0; i < LANES; i += 2) g.fillRect(G.rx + i * LANE, y0, LANE, y1 - y0);
    for (y = off - STRIP; y < G.H; y += STRIP) {
      g.drawImage(s[1], G.rx + ROAD + 3, y);
      g.save(); g.translate(G.rx - 3, y); g.scale(-1, 1); g.drawImage(s[0], 0, 0); g.restore();
    }
    g.fillStyle = p.dash; for (i = 1; i < LANES; i++) for (y = d % 44 - 44; y < G.H; y += 44) g.fillRect(G.rx + i * LANE - 1, y, 2, 20);
    // The two edges glow, brighter on the beat
    var since = ac && music.bus && soundOn() ? Math.max(0, ac.currentTime - music.beatAt) : G.clock % 0.517, glow = calm ? 0.3 : 0.2 + 0.4 * Math.max(0, 1 - since * 3);
    [[p.left, G.rx - 3], [p.right, G.rx + ROAD]].forEach(function (e, k) {
      g.fillStyle = e[0]; g.fillRect(e[1], y0, 3, y1 - y0);
      for (var j = 1; j <= 4; j++) { g.globalAlpha = glow * (1 - j / 5) * 0.8; g.fillRect(e[1] - j * 3, y0, 3 + j * 6, y1 - y0); } g.globalAlpha = 1;
      g.fillStyle = '#fff'; g.fillRect(e[1] + 1, y0, 1, y1 - y0);
    });
    g.restore();
  }
  function beam(x, y, len, near, far, col, a) {
    var g = G.g; g.fillStyle = col;
    for (var i = 0; i < len; i += 2) { g.globalAlpha = a * (1 - i / len); var w = Math.round(near + (far - near) * i / len); g.fillRect(Math.round(x - w / 2), Math.round(y - i - 2), w, 2); }
    g.globalAlpha = 1;
  }
  // A dark slanted plate, so the score reads over any scenery
  function plate(x, y, w, h) { var g = G.g; g.fillStyle = 'rgba(14,8,44,.72)'; for (var i = 0; i < h; i++) g.fillRect(Math.round(x + (h - i) * 0.2), y + i, w, 1); }
  function centered(img, y, x) { G.g.drawImage(img, Math.round((x == null ? G.W / 2 : x) - img.width / 2), Math.round(y)); }
  function draw() {
    var g = G.g, i;
    if (G.edge === null) ground(G.stage, 0, G.H);
    else { ground((G.stage + 1) % STAGES.length, 0, Math.floor(G.edge)); ground(G.stage, Math.floor(G.edge), G.H); g.fillStyle = '#fff'; g.fillRect(G.rx, Math.floor(G.edge), ROAD, 3); }
    drawWildlife();
    g.save(); g.translate(G.rx, 0);
    if (G.mode !== 'title') G.traffic.forEach(function (c) {
      var x = Math.round(c.x - c.w / 2), y = Math.round(c.y);
      beam(c.x - 6, c.y + 2, 34, 5, 13, '#fff7c9', 0.2); beam(c.x + 6, c.y + 2, 34, 5, 13, '#fff7c9', 0.2);
      g.fillStyle = 'rgba(8,2,24,.45)'; g.fillRect(x + 3, y + 4, c.w, c.h);
      g.fillStyle = 'rgba(255,36,64,.22)'; g.fillRect(x + 2, y + c.h, c.w - 4, 5); g.fillRect(x + 4, y + c.h + 5, c.w - 8, 5);
      g.drawImage(c.img, x, y);
      if (c.to !== null && Math.floor(G.clock * 7) % 2) { g.fillStyle = '#ffd23f'; var bx = c.dir < 0 ? x - 2 : x + c.w - 3; g.fillRect(bx, y + 3, 5, 5); g.fillRect(bx, y + c.h - 7, 5, 5); }
    });
    if (G.mode === 'run' || G.mode === 'pause') {
      // Tail light smeared down the road, the way it looks in a long exposure
      G.trail.forEach(function (t, k) { var y = G.py + 18 + k * 5, w = Math.max(1, 5 - k / 6); g.globalAlpha = 0.75 * (1 - k / 27); g.fillStyle = k % 2 ? '#ff2e93' : '#ff5fb0'; g.fillRect(Math.round(t.x - w / 2), y, Math.ceil(w), 5); }); g.globalAlpha = 1;
      beam(G.x, G.py - 18, 110, 6, 44, '#d9fbff', 0.3);
      var img = G.bike[3 + (G.lean || 0)]; g.globalAlpha = 0.4; g.fillStyle = '#080218'; g.fillRect(Math.round(G.x) - 4, G.py - 14, 13, 34); g.globalAlpha = 1;
      g.drawImage(img, Math.round(G.x - img.width / 2), Math.round(G.py - img.height / 2));
    }
    G.bits.forEach(function (b) { g.fillStyle = b.c; g.fillRect(Math.round(b.x), Math.round(b.y), b.s, b.s); });
    G.pops.forEach(function (p) { centered(word(p.text, 15, ['#ffffff', '#ff2e93', '#3a0f5e']), p.y - p.t * 26, p.x); });
    g.restore();
    if (G.flash) { g.globalAlpha = G.flash * (calm ? 0.2 : 0.7); g.fillStyle = '#ff2e93'; g.fillRect(0, 0, G.W, G.H); g.globalAlpha = 1; }

    var top = G.top + 6, left = Math.max(5, (G.W - G.vw) / 2 + 8), small = G.vw < 330;
    if (G.mode === 'title' || G.mode === 'over' || G.mode === 'pause') {
      g.fillStyle = 'rgba(16,6,48,.5)'; g.fillRect(0, 0, G.W, G.H);
      var mid = G.top + G.vh * (G.vh < 300 ? 0.27 : 0.33), R = Math.min(78, G.vh * 0.22);
      if (G.mode === 'title') {
        // The striped sun
        for (i = -R; i < R; i++) {
          var f = (i + R) / (2 * R); if (f > 0.45 && Math.floor((i + G.clock * (calm ? 0 : 5)) % 10 + 10) % 10 < (f - 0.4) * 9) continue;
          var hw = Math.sqrt(R * R - i * i); g.fillStyle = f < 0.25 ? '#ffe45e' : f < 0.45 ? '#ffb13d' : f < 0.65 ? '#ff7a59' : f < 0.82 ? '#ff4f8b' : '#e52fa8';
          g.fillRect(Math.round(G.W / 2 - hw), Math.round(mid + i), Math.round(hw * 2), 1);
        }
      }
      var big = Math.min(46, Math.floor(G.vw / 5.4)), col = G.mode === 'over' ? ['#ffffff', '#ff2440', '#ff2440', '#3a0f5e', '#3a0f5e'] : ['#ffffff', '#ff2e93', '#ff2e93', '#19e3f2', '#19e3f2', '#1c0a45'];
      var two = G.mode === 'title' ? ['Neon', 'Lanes'] : [G.mode === 'over' ? 'Wrecked' : 'Paused'];
      two.forEach(function (t, k) { centered(word(t, big, col), mid + (k - two.length / 2) * big * 0.98, G.W / 2 + (two.length > 1 ? (k ? 9 : -9) : 0)); });
    }
    if (G.mode === 'run' || G.mode === 'pause') {
      var pts = word(String(G.score), small ? 20 : 26, ['#ffffff', '#ff2e93', '#1c0a45']);
      plate(left - 6, top - 2, pts.width + 8, pts.height + 1); g.drawImage(pts, Math.round(left), top);
      var sp = word(mph(G.v) + ' mph', small ? 14 : 18, ['#ffffff', '#19a9c9', '#1c0a45']); plate(G.W - left - sp.width - 6, top + 1, sp.width + 8, sp.height + 1); g.drawImage(sp, Math.round(G.W - left - sp.width), top + 3);
      if (G.combo > 1) g.drawImage(word('x' + G.combo + ' close calls', small ? 11 : 13, ['#ffd23f', '#1c0a45']), Math.round(left), top + (small ? 25 : 32));
    }
    if (G.banner && G.mode === 'run') {
      var b = G.banner.t, slide = calm ? 0 : (b < 0.2 ? (0.2 - b) * 1600 : b > 1.9 ? (1.9 - b) * 1600 : 0);
      centered(word(G.banner.text, Math.min(30, Math.floor(G.vw / 8)), ['#ffffff', '#ff2e93', '#ff2e93', '#19e3f2', '#1c0a45']), G.top + G.vh * 0.2, G.W / 2 - slide);
    }
  }
  function frame(now) {
    if (!G) return;
    var dt = G.last ? Math.min((now - G.last) / 1000, 0.05) : 0; G.last = now;
    for (var n = Math.ceil(dt / 0.017) || 1, i = 0; i < n; i++) step(dt / n);
    draw();
    // The whole picture rolls slowly from side to side, a little more as it gets faster
    if (!calm) {
      var a = Math.sin(G.clock * 0.9) * (G.mode === 'run' ? 0.5 + (G.v - 230) / 420 : 0.5), k = G.shake * 1.4;
      G.cv.style.transform = 'rotate(' + a.toFixed(3) + 'deg) translate(' + (k ? rnd(-k, k) : 0).toFixed(1) + 'px,' + (k ? rnd(-k, k) : 0).toFixed(1) + 'px)';
    }
    G.raf = requestAnimationFrame(frame);
  }
})();
