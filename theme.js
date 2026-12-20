/* Small surprises for curious visitors. No scroll-linked effects anywhere.
   - Clicking the dot moves the site to its next color theme (see styles.css). Two full rounds go
     through the four set themes; after that every click makes a random one. The choice holds while
     the visitor moves between pages in this tab; a new visit starts in white and red.
   - Pressing and holding the dot makes the staircase climb faster and faster (up to 120x), then spin;
     six seconds at top speed and it explodes, then fades back in; it settles on release.
   - The Konami code (up up down down left right left right B A) turns the dot into a small room that
     furnishes itself, a nod to RoomStride. The code again, or Escape, brings the stairs back.
   - Typing "hire" folds the page into a one-line card with the email address, then it snaps back.
   - Clicking the letters of the name in the header knocks them loose; they drift back into line.
   - A hello in the browser console for anyone who opens the developer tools. */
(function () {
  var root = document.documentElement;
  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function ready(fn) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn); else fn(); }
  function typing(e) { var t = e.target; return t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)); }

  /* ---- Color themes ---- */
  var themes = ['', 'night', 'citrus', 'navy'];
  var keys = ['--bg', '--fg', '--muted', '--red', '--on-red', '--link', '--st0', '--st1', '--st2', '--code-bg'];
  var state = { clicks: 0, theme: '', vars: null };
  // The theme follows the visitor from page to page, but reloading a page starts fresh.
  try {
    var nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
    if (nav && nav.type === 'reload') sessionStorage.removeItem('theme');
    var saved = JSON.parse(sessionStorage.getItem('theme') || 'null'); if (saved) state = saved;
  } catch (e) {}

  function hsl(h, s, l) { return 'hsl(' + Math.round(h) + ' ' + Math.round(s) + '% ' + Math.round(l) + '%)'; }

  // A random but readable theme: a dark, pale or bold background, and an accent from across the wheel.
  function randomVars() {
    var h = Math.random() * 360, a = (h + 120 + Math.random() * 120) % 360, kind = Math.floor(Math.random() * 3);
    var v = {};
    if (kind === 0) {        // dark background, light text, bright accent
      v['--bg'] = hsl(h, 45 + Math.random() * 40, 7 + Math.random() * 6);
      v['--fg'] = hsl(h, 30, 95); v['--muted'] = hsl(h, 15, 68);
      v['--red'] = hsl(a, 90, 62); v['--on-red'] = '#0a0a0a'; v['--code-bg'] = hsl(h, 40, 17);
    } else if (kind === 1) { // pale background, black text, deep accent
      v['--bg'] = hsl(h, 60 + Math.random() * 30, 92 + Math.random() * 4);
      v['--fg'] = '#0a0a0a'; v['--muted'] = hsl(h, 20, 32);
      v['--red'] = hsl(a, 85, 42); v['--on-red'] = '#ffffff'; v['--code-bg'] = hsl(h, 50, 86);
    } else {                 // bold background, black text, neon accent, black links
      v['--bg'] = hsl(h, 90, 55 + Math.random() * 8);
      v['--fg'] = '#0a0a0a'; v['--muted'] = hsl(h, 60, 15); v['--link'] = '#0a0a0a';
      v['--red'] = hsl(a, 100, 60); v['--on-red'] = '#0a0a0a'; v['--code-bg'] = hsl(h, 90, 70);
    }
    var l = kind === 1 ? 42 : 60;
    v['--st0'] = hsl(a, 95, Math.min(l + 28, 90)); v['--st1'] = v['--red']; v['--st2'] = hsl(a, 90, l - 22);
    return v;
  }

  function applyTheme() {
    keys.forEach(function (k) { root.style.removeProperty(k); });
    if (state.vars) for (var k in state.vars) root.style.setProperty(k, state.vars[k]);
    if (state.theme) root.setAttribute('data-theme', state.theme); else root.removeAttribute('data-theme');
  }
  applyTheme();

  function nextTheme() {
    state.clicks++;
    if (state.clicks <= themes.length * 2) { state.theme = themes[state.clicks % themes.length]; state.vars = null; }
    else { state.theme = 'random'; state.vars = randomVars(); }
    applyTheme();
    try { sessionStorage.setItem('theme', JSON.stringify(state)); } catch (e) {}
  }

  /* ---- Press and hold: the stairs speed up ---- */
  // The climb speeds up to 120x (reached about five seconds in). Once it is there, the whole
  // pattern starts to spin, faster and faster, with a little motion blur; six seconds at top speed
  // and it explodes. (Past about 45x the stairs strobe like wagon wheels on film; Avik chose 120x anyway.)
  var held = false, holdStart = 0, rate = 1, target = 1, ticking = false, wasHold = false;
  var angle = 0, spin = 0, last = 0, topAt = 0, TOP = 120;
  // Visitors who ask for less motion (for example Windows with "Animation effects" off) see still
  // stairs, but holding the dot is their own choice, so it still sets them climbing while held.
  var ownClimb = null;
  function climbs() {
    var el = document.querySelector('.st-move');
    if (!el || !el.getAnimations) return [];
    var list = el.getAnimations();
    if (!list.length && held) {
      ownClimb = el.animate([{ transform: 'none' }, { transform: 'translate(15px, 34.66px)' }], { duration: 5000, iterations: Infinity });
      list = [ownClimb];
    }
    return list;
  }
  // If anything goes wrong mid-frame, reset so the next press starts cleanly instead of jamming.
  function tick(now) {
    try { step(now); } catch (e) {
      ticking = false; held = false; last = 0; rate = 1; angle = 0;
      var g = document.querySelector('.art > svg:not(.room) > g'); if (g) g.removeAttribute('transform');
    }
  }
  function step(now) {
    var dt = last ? Math.min((now - last) / 1000, 0.05) : 0.016; last = now;
    // The frame's timestamp can be a little earlier than the press, so the held time is never below zero.
    target = held ? Math.min(1 + Math.pow(Math.max(0, now - holdStart) / 200, 1.5), TOP) : 1; // about 12x after one second, 120x by five
    rate += (target - rate) * (held ? 0.25 : 0.06);
    if (!isFinite(rate)) rate = 1;
    if (!held && Math.abs(rate - 1) < 0.02) rate = 1;
    if (held && !topAt && rate > TOP - 1) topAt = now;
    if (!held) topAt = 0;
    if (held && topAt && now - topAt > BOOM_AFTER_TOP) explode();
    climbs().forEach(function (a) { a.playbackRate = rate; });
    // Spin: starts at top speed and builds to 3 turns a second. On release it slows, then finishes its turn upright.
    var spinTarget = held && topAt ? Math.min((now - topAt) / 3000, 1) * 1080 : 0;
    spin += (spinTarget - spin) * (held ? 0.2 : 0.04);
    if (spin < 1) spin = 0;
    if (!held && angle % 360 !== 0) spin = Math.max(spin, 240);
    var before = angle;
    angle += spin * dt;
    if (!held && rate === 1 && Math.floor(angle / 360) > Math.floor(before / 360)) angle = 0;
    if (!held && rate === 1 && angle % 360 === 0) angle = 0;
    var g = document.querySelector('.art > svg:not(.room) > g');
    if (g) g.setAttribute('transform', angle ? 'rotate(' + (angle % 360).toFixed(1) + ' 150 150)' : '');
    var svg = document.querySelector('.art > svg:not(.room)');
    if (svg) svg.style.filter = spin > 300 ? 'blur(' + Math.min((spin - 300) / 600, 1.2).toFixed(2) + 'px)' : '';
    if (held || rate !== 1 || angle !== 0) requestAnimationFrame(tick);
    else { ticking = false; last = 0; if (ownClimb) { ownClimb.cancel(); ownClimb = null; } }
  }

  // Six seconds at top speed (reached about five seconds into the hold) and the dot bursts into
  // pieces, then fades back in, calm again.
  var BOOM_AFTER_TOP = 6000;
  function explode() {
    var art = document.querySelector('.art'), svg = art && art.querySelector('svg:not(.room)');
    if (!svg) return;
    held = false; wasHold = true; rate = 1; angle = 0; spin = 0; topAt = 0;
    var r = art.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    var layer = document.createElement('div');
    layer.className = 'boom';
    document.body.appendChild(layer);
    var cs = getComputedStyle(document.documentElement);
    var colors = ['--st0', '--st1', '--st2'].map(function (k) { return cs.getPropertyValue(k).trim(); });
    for (var i = 0; i < 110; i++) {
      var bit = document.createElement('i');
      var size = 6 + Math.random() * r.width / 9;
      var a = Math.random() * Math.PI * 2, d = r.width * (0.6 + Math.random() * 1.4);
      var x0 = (Math.random() - 0.5) * r.width * 0.8, y0 = (Math.random() - 0.5) * r.width * 0.8;
      bit.style.cssText = 'left:' + (cx + x0 - size / 2) + 'px;top:' + (cy + y0 - size / 2) + 'px;width:' + size + 'px;height:' + size + 'px;background:' + colors[i % 3];
      layer.appendChild(bit);
      bit.animate([
        { transform: 'translate(0,0) rotate(0deg) scale(1)', opacity: 1 },
        { opacity: 1, offset: 0.55 },
        { transform: 'translate(' + Math.cos(a) * d + 'px,' + (Math.sin(a) * d + 60) + 'px) rotate(' + (Math.random() * 720 - 360) + 'deg) scale(.4)', opacity: 0 }
      ], { duration: 900 + Math.random() * 700, easing: 'cubic-bezier(.1,.7,.3,1)', fill: 'forwards' });
    }
    var flash = document.createElement('b');
    flash.style.cssText = 'left:' + (cx - r.width / 2) + 'px;top:' + (cy - r.width / 2) + 'px;width:' + r.width + 'px;height:' + r.width + 'px;border-color:' + colors[1];
    layer.appendChild(flash);
    flash.animate([{ transform: 'scale(.9)', opacity: 1 }, { transform: 'scale(2.4)', opacity: 0 }], { duration: 650, easing: 'ease-out', fill: 'forwards' });
    svg.animate([
      { opacity: 0, transform: 'scale(.6)', offset: 0 },
      { opacity: 0, transform: 'scale(.6)', offset: 0.45 },
      { opacity: 1, transform: 'scale(1)', offset: 1 }
    ], { duration: 2600, easing: 'cubic-bezier(.2,.7,.2,1)' });
    var g = svg.querySelector(':scope > g'); if (g) g.removeAttribute('transform');
    svg.style.filter = '';
    climbs().forEach(function (an) { an.playbackRate = 1; });
    setTimeout(function () { layer.remove(); }, 1800);
  }
  document.addEventListener('pointerdown', function (e) {
    if (!e.target.closest || !e.target.closest('.art') || e.button > 0) return;
    held = true; holdStart = performance.now(); wasHold = false;
    if (!ticking) { ticking = true; requestAnimationFrame(tick); }
  });
  function release() {
    if (!held) return;
    held = false; wasHold = performance.now() - holdStart > 350; // a long hold is not a click
  }
  document.addEventListener('pointerup', release);
  document.addEventListener('pointercancel', release);
  document.addEventListener('contextmenu', function (e) { if (e.target.closest && e.target.closest('.art')) e.preventDefault(); });

  document.addEventListener('click', function (e) {
    if (!e.target.closest || !e.target.closest('.art')) return;
    if (wasHold) { wasHold = false; return; }
    nextTheme();
  });

  /* ---- Konami code: a room that furnishes itself ---- */
  var S = Math.sqrt(3) / 2;
  function iso(x, y, z) { return [150 + (x - y) * 13 * S, 118 + (x + y) * 6.5 - z * 13]; }
  function poly(cls, pts) {
    return '<polygon class="' + cls + '" points="' + pts.map(function (p) { var q = iso(p[0], p[1], p[2]); return q[0].toFixed(1) + ',' + q[1].toFixed(1); }).join(' ') + '"/>';
  }
  function box(x, y, z, w, d, h) { // top, left (facing +y) and right (facing +x) faces
    var X = x + w, Y = y + d, Z = z + h;
    return poly('rm-top', [[x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z]]) +
      poly('rm-l', [[x, Y, z], [X, Y, z], [X, Y, Z], [x, Y, Z]]) +
      poly('rm-r', [[X, y, z], [X, Y, z], [X, Y, Z], [X, y, Z]]);
  }
  function roomSvg() {
    var shell = poly('rm-floor', [[0, 0, 0], [10, 0, 0], [10, 10, 0], [0, 10, 0]]) +
      poly('rm-wl', [[0, 0, 0], [0, 10, 0], [0, 10, 7], [0, 0, 7]]) +
      poly('rm-wr', [[0, 0, 0], [10, 0, 0], [10, 0, 7], [0, 0, 7]]) +
      poly('rm-win', [[3.5, 0, 3], [7, 0, 3], [7, 0, 5.6], [3.5, 0, 5.6]]) +
      poly('rm-rug', [[3, 3.5, 0.02], [8, 3.5, 0.02], [8, 8, 0.02], [3, 8, 0.02]]);
    // Furniture, drawn back to front so nearer pieces cover farther ones.
    var pieces = [
      box(0, 0.6, 0, 4.2, 3.2, 1.3) + box(0, 0.6, 1.3, 0.7, 3.2, 1.6),          // bed and headboard
      box(0.3, 4.4, 0, 1.4, 1.4, 1.6),                                           // bedside table
      box(0.6, 4.7, 1.6, 0.6, 0.6, 1.1),                                         // lamp
      box(6.6, 0.2, 0, 3.2, 1.2, 1.7) + box(6.6, 0.2, 1.7, 3.2, 0.4, 1.3),       // sofa
      box(4.6, 5.2, 0, 2.6, 1.8, 1.2),                                           // table
      box(8.4, 7.6, 0, 1.3, 1.3, 2.6) + box(8.65, 7.85, 2.6, 0.8, 0.8, 1.2)      // plant
    ];
    var out = '<svg class="room" viewBox="0 0 300 300" aria-hidden="true"><defs><clipPath id="roomdot"><circle cx="150" cy="150" r="146"/></clipPath></defs>' +
      '<g clip-path="url(#roomdot)"><rect class="rm-bg" width="300" height="300"/>' + shell;
    pieces.forEach(function (p, i) { out += '<g class="rm-piece" style="--d:' + (0.5 + i * 0.35) + 's">' + p + '</g>'; });
    return out + '</g></svg>';
  }
  function toggleRoom(force) {
    var art = document.querySelector('.art');
    if (!art) return;
    var room = art.querySelector('.room');
    var on = force === undefined ? !room : force;
    if (on && !room) { art.insertAdjacentHTML('beforeend', roomSvg()); art.classList.add('has-room'); }
    if (!on && room) { room.remove(); art.classList.remove('has-room'); }
  }
  var konami = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
  var kPos = 0, typed = '';

  /* ---- Typing "hire": a one-line card ---- */
  var hireTimer = null;
  function showHire() {
    var old = document.querySelector('.hire-card');
    if (old) { closeHire(); return; }
    var name = (document.querySelector('.site-name') || {}).textContent || 'Avik Mohan';
    var label = document.querySelector('.hero .label');
    var role = label ? label.textContent.replace(/\s*·\s*/, ', ') : 'AI & Data Analytics Engineering';
    var mail = document.querySelector('a[href^="mailto:"]');
    var card = document.createElement('div');
    card.className = 'hire-card';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-label', 'Contact card');
    var line = document.createElement('p');
    var strong = document.createElement('strong');
    strong.textContent = name.replace(/\s+/g, ' ').trim();
    line.appendChild(strong);
    line.appendChild(document.createTextNode(' · ' + role + ' · '));
    if (mail) {
      var a = document.createElement('a');
      a.href = mail.getAttribute('href'); a.textContent = mail.getAttribute('href').replace('mailto:', '');
      line.appendChild(a);
    }
    var hint = document.createElement('span');
    hint.className = 'hire-hint';
    hint.textContent = 'Let\u2019s talk.';
    card.appendChild(line); card.appendChild(hint);
    document.body.appendChild(card);
    root.classList.add('hiring');
    hireTimer = setTimeout(closeHire, 7000);
  }
  function closeHire() {
    clearTimeout(hireTimer);
    root.classList.remove('hiring');
    var c = document.querySelector('.hire-card');
    if (c) { c.classList.add('leaving'); setTimeout(function () { c.remove(); }, calm ? 0 : 350); }
  }
  document.addEventListener('click', function (e) {
    if (document.querySelector('.hire-card') && !(e.target.closest && e.target.closest('.hire-card a'))) closeHire();
  }, true);

  document.addEventListener('keydown', function (e) {
    if (typing(e) || e.metaKey || e.ctrlKey || e.altKey) return;
    var k = e.key && e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (k === 'Escape') { closeHire(); toggleRoom(false); return; }
    kPos = (k === konami[kPos]) ? kPos + 1 : (k === konami[0] ? 1 : 0);
    if (kPos === konami.length) { kPos = 0; toggleRoom(); }
    if (k && k.length === 1) {
      typed = (typed + k).slice(-4);
      if (typed === 'hire') { typed = ''; showHire(); }
    }
  });

  /* ---- The name in the header: letters knocked loose ---- */
  ready(function () {
    var link = document.querySelector('.site-name');
    if (!link || link.querySelector('.ch')) return;
    var text = link.textContent;
    link.setAttribute('aria-label', text);
    link.textContent = '';
    text.split('').forEach(function (c) {
      var s = document.createElement('span');
      s.className = 'ch'; s.setAttribute('aria-hidden', 'true');
      s.textContent = c === ' ' ? '\u00a0' : c;
      link.appendChild(s);
    });
    link.addEventListener('click', function (e) {
      // On the homepage the name is for knocking letters, not for jumping to the top.
      if ((link.getAttribute('href') || '').charAt(0) === '#') e.preventDefault();
      var s = e.target.closest && e.target.closest('.ch');
      if (!s || calm || !s.animate) return;
      var dx = (Math.random() - 0.5) * 50, dy = -14 - Math.random() * 26, r = (Math.random() - 0.5) * 120;
      s.animate([
        { transform: 'none' },
        { transform: 'translate(' + dx + 'px,' + dy + 'px) rotate(' + r + 'deg)', offset: 0.1, easing: 'cubic-bezier(.2,.8,.3,1)' },
        { transform: 'none' }
      ], { duration: 2400 });
    });
  });

  /* ---- Console hello ---- */
  try {
    console.log('%cHi, I\u2019m Avik.%c\nThanks for looking under the hood. I build AI systems and the data platforms around them.\nResume: https://avikbmohan.github.io/resume.html\nTry the Konami code on the homepage, or type \u201chire\u201d.',
      'font: 900 20px/1.4 "Archivo Black", sans-serif;', 'font: 13px/1.6 sans-serif;');
  } catch (e) {}
})();
