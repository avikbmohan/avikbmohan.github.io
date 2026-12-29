/* A hidden motorcycle game: five lanes, seen from above, traffic to dodge. The Konami code opens it
   while the motorcycle riders are the picture showing beside About; at any other time the code opens
   the aim drill (theme.js), which this file leaves alone. Everything here is original: the pixel art
   is drawn in code at a low resolution and the music is made with Web Audio, so there are no files.
   Nothing is built until the game opens.
   Keys: left/right or A/D to change lanes, Enter or Space to start, M for sound, Esc to leave.
   Touch: tap the left or right half, or swipe. */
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

  /* ---- Three stretches of road, one after another ---- */
  var STAGES = [
    { name: 'Ocean drive', road: '#2a1547', road2: '#311a52', dash: '#ff9ad5', left: '#ff2e93', right: '#19e3f2', walk: '#6a3a8f', walk2: '#7d489f', sand: '#e8779f', sand2: '#f493ae',
      sea: '#2b49c9', sea2: '#3f7be6', foam: '#ffd9ec', lot: '#4a1f73', grid: '#8a36b0', roof: ['#d63a8c', '#6b35c9', '#1fa7c4'], lit: '#ffd23f', leaf: '#13b59a', leaf2: '#0b7a78', tile: '#f7b0dc' },
    { name: 'Midnight', road: '#0e0b26', road2: '#130f30', dash: '#6af7ff', left: '#8f5bff', right: '#ff2e93', walk: '#1f1a4f', walk2: '#2a2364', sand: '#3a2a78', sand2: '#463388',
      sea: '#0a1140', sea2: '#142a78', foam: '#19e3f2', lot: '#120c36', grid: '#5a1f8a', roof: ['#2a1c66', '#1b2f7a', '#4a1766'], lit: '#19e3f2', leaf: '#1f6f8f', leaf2: '#12405f', tile: '#5a3bb0' },
    { name: 'Sunrise', road: '#4a1c4f', road2: '#54225a', dash: '#ffe08a', left: '#19e3f2', right: '#ff8a3c', walk: '#b04a7c', walk2: '#c45a86', sand: '#ffb27a', sand2: '#ffc592',
      sea: '#1b9fb5', sea2: '#3fc9cf', foam: '#fff3d6', lot: '#8a2f6b', grid: '#ff6fa3', roof: ['#ff6f61', '#f2a03d', '#9a3fb0'], lit: '#fff3b0', leaf: '#1fae7c', leaf2: '#0f7566', tile: '#ffe0d0' }];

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
      for (y = 60; y < STRIP - 30; y += 120) {
        // Parasols and towels
        x = rnd(56, 74); r(p.roof[1], x - 14, y + 7, 7, 13); r(p.foam, x - 14, y + 10, 7, 2);
        for (i = 0; i < 8; i++) { g.fillStyle = i % 2 ? p.foam : p.roof[0]; g.beginPath(); g.moveTo(x, y); g.arc(x, y, 9, i * Math.PI / 4, (i + 1) * Math.PI / 4); g.fill(); }
      }
    } else {
      r(p.lot, 27, 0, w, STRIP);
      for (x = 27; x < w; x += 12) r(p.grid, x, 0, 1, STRIP);
      for (y = 0; y < STRIP; y += 12) r(p.grid, 27, y, w, 1);
      var n = 0;
      for (y = 6; y < STRIP - 60; y += 96) for (x = 46; x < w; x += 104, n++) {
        var bw = 86, bh = 80, k = n % 5, col = p.roof[n % 3];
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
    reset();
    document.body.appendChild(box);
    root.classList.add('aiming'); // the same switch as the aim drill: page stops scrolling, song and pictures pause
    layout(); showSound(); music.start(); music.muffle(true); panel();
    // Quick taps must not make an iPad zoom in, which it can do even with touch-action set
    box.addEventListener('touchend', function (e) { if (e.cancelable && !e.target.closest('button')) e.preventDefault(); }, { passive: false });
    box.addEventListener('pointerdown', down); box.addEventListener('pointermove', moved);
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
    G.vh = h / s; G.top = Math.floor((G.H - G.vh) / 2); G.vw = w / s;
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
    if (G.mode === 'title') p.appendChild(el('p', 'how', (G.touch ? 'Tap the left or right side to change lanes.' : 'Left and right arrows to change lanes.') + ' Dodge at the last second for bonus points.'));
    p.appendChild(go); if (!G.touch) p.appendChild(el('p', '', 'or press Enter'));
    go.addEventListener('click', start); G.box.insertBefore(p, G.box.lastChild); if (!G.touch) go.focus({ preventScroll: true });
  }
  function away(e) { if (G && G.mode === 'run' && (e.type === 'blur' || document.hidden)) { G.mode = 'pause'; music.muffle(true); panel(); } }

  /* ---- Playing ---- */
  function reset() {
    G.t = 0; G.v = 230; G.lane = 2; G.x = laneX(2); G.traffic = []; G.gap = 120; G.open = [0, 1, 2, 3, 4]; G.points = 0; G.score = 0; G.combo = 0; G.comboT = 0; G.closeCalls = 0;
    G.bits = []; G.trail = []; G.pops = []; G.shake = 0; G.flash = 0; G.crashed = 0; G.stage = 0; G.edge = null; G.banner = null; G.isBest = false; G.dist = 0;
  }
  function laneX(i) { return i * LANE + LANE / 2; }
  function mph(v) { return Math.round(v * 0.36); }
  function start() {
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
  var touchAt = null;
  function down(e) {
    if (e.target.closest('button') || G.mode !== 'run') return;
    touchAt = { x: e.clientX, id: e.pointerId }; steer(e.clientX < innerWidth / 2 ? -1 : 1);
  }
  // A longer slide keeps changing lanes in the direction of the finger
  function moved(e) {
    if (!touchAt || e.pointerId !== touchAt.id || !e.buttons) return;
    var d = e.clientX - touchAt.x; if (Math.abs(d) > 46) { touchAt.x = e.clientX; steer(d < 0 ? -1 : 1); }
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
    if (G.score > G.best) { G.isBest = G.score > 0; G.best = G.score; store('motoBest', G.best); }
    panel();
  }
  function step(dt) {
    G.clock += dt;
    var run = G.mode === 'run', i;
    G.shake = Math.max(0, G.shake - dt * 16); G.flash = Math.max(0, G.flash - dt * 3.5);
    if (G.mode === 'pause') return;
    var speed = G.mode === 'over' ? G.v * Math.max(0, 1 - G.crashed * 1.6) : G.v; // the world glides to a stop after a crash
    if (G.mode === 'over') G.crashed += dt;
    G.dist += (speed * 1.55) * dt;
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

    G.t += dt; G.v = 230 + 250 * (1 - Math.exp(-G.t / 42));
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
      if (side < touchX) { c.near = G.t; if (hits) { crash(c); return; } }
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
