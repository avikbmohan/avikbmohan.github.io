/* Small surprises for curious visitors. No scroll-linked effects anywhere.
   - Clicking the dot moves the site to its next color theme (see styles.css). Two full rounds go
     through the four set themes; after that every click makes a random one. The choice holds while
     the visitor moves between pages in this tab; a new visit starts in white and red.
   - The owl beside "Dark mode:" on the homepage is a switch. On, the page goes dark (black and
     orange, unless it is already on a dark theme) and the dot only moves between dark themes:
     black, navy, then random dark ones. Off, the page goes back to the light theme it had.
   - The music note beside "Vibes:" plays a song picked at random (1000 Handz, CC BY, files in
     music/). Click again and it stops; click again for another random pick.
   - Pressing and holding the dot makes the staircase climb faster and faster (up to 120x), then spin;
     4.75 seconds at top speed and it explodes, then fades back in; it settles on release.
   - The Konami code (up up down down left right left right B A) turns the page into a 30-second aim
     drill with little staircase dots as targets. The code again, or Escape, leaves it.
   - Typing "hire" folds the page into a one-line card with the email address, then it snaps back.
   - Clicking "puppy" in the intro plays photos of Seven inside the dot (files in seven/).
   - Moving the mouse over the name in the header (or tapping it) knocks its letters loose; they drift back into line.
   - The treasure chest in the homepage footer lists all of these. Add a line to EGGS when a new one goes in.
   - A hello in the browser console for anyone who opens the developer tools. */
(function () {
  var root = document.documentElement;
  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function ready(fn) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn); else fn(); }
  function typing(e) { var t = e.target; return t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)); }

  /* ---- Color themes ---- */
  var themes = ['', 'night', 'citrus', 'navy'];
  var keys = ['--bg', '--fg', '--muted', '--red', '--on-red', '--link', '--st0', '--st1', '--st2', '--code-bg'];
  var darkThemes = ['night', 'navy'];
  var state = { clicks: 0, theme: '', vars: null };
  // The theme follows the visitor from page to page, but reloading a page starts fresh.
  try {
    var nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
    if (nav && nav.type === 'reload') sessionStorage.removeItem('theme');
    var saved = JSON.parse(sessionStorage.getItem('theme') || 'null'); if (saved) state = saved;
  } catch (e) {}

  function hsl(h, s, l) { return 'hsl(' + Math.round(h) + ' ' + Math.round(s) + '% ' + Math.round(l) + '%)'; }

  // A random but readable theme: a dark, pale or bold background, and an accent from across the wheel.
  function randomVars(kind) {
    var h = Math.random() * 360, a = (h + 120 + Math.random() * 120) % 360;
    if (kind == null) kind = Math.floor(Math.random() * 3);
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
    v.kind = kind;
    return v;
  }
  function setRandom(kind) {
    var v = randomVars(kind);
    state.theme = 'random'; state.kind = v.kind; delete v.kind; state.vars = v;
  }
  function isDark() { return darkThemes.indexOf(state.theme) > -1 || (state.theme === 'random' && state.kind === 0); }

  function applyTheme() {
    keys.forEach(function (k) { root.style.removeProperty(k); });
    if (state.vars) for (var k in state.vars) root.style.setProperty(k, state.vars[k]);
    if (state.theme) root.setAttribute('data-theme', state.theme); else root.removeAttribute('data-theme');
    root.style.colorScheme = state.theme === 'random' ? (state.kind === 0 ? 'dark' : 'light') : '';
    if (state.dark) root.setAttribute('data-dark', ''); else root.removeAttribute('data-dark');
    var owls = document.querySelectorAll('.owl');
    for (var i = 0; i < owls.length; i++) owls[i].setAttribute('aria-checked', String(!!state.dark));
  }
  applyTheme();
  ready(applyTheme); // the owl is not on the page yet when this script first runs
  function saveTheme() { try { sessionStorage.setItem('theme', JSON.stringify(state)); } catch (e) {} }

  function nextTheme() {
    if (state.dark) {
      // Dark mode: black and navy take one round, then every click is a random dark theme.
      state.darkClicks = (state.darkClicks || 0) + 1;
      if (state.darkClicks <= darkThemes.length) { state.theme = darkThemes[state.darkClicks % darkThemes.length]; state.vars = null; }
      else setRandom(0);
    } else {
      state.clicks++;
      if (state.clicks <= themes.length) { state.theme = themes[state.clicks % themes.length]; state.vars = null; }
      else setRandom();
    }
    applyTheme();
    saveTheme();
  }

  /* ---- Dark mode (the owl) ---- */
  function setDark(on) {
    if (on) {
      // A page already on a dark theme keeps it. A light one is remembered and swapped for black and orange.
      if (!isDark()) {
        state.light = { theme: state.theme, vars: state.vars, kind: state.kind };
        state.theme = 'night'; state.vars = null;
      }
      state.darkClicks = Math.max(0, darkThemes.indexOf(state.theme));
      state.dark = true;
    } else {
      var was = state.light || { theme: '', vars: null };
      state.theme = was.theme; state.vars = was.vars; state.kind = was.kind;
      state.light = null; state.dark = false;
    }
    applyTheme();
    saveTheme();
  }
  document.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('.owl')) setDark(!state.dark);
  });

  /* ---- The words on that line press the button after them ---- */
  document.addEventListener('click', function (e) {
    var word = e.target.closest && e.target.closest('#dark-label, .vibes-label, .sides-switch > span');
    if (word && word.nextElementSibling) word.nextElementSibling.click();
  });

  /* ---- Vibes (the music note) ---- */
  // Songs by 1000 Handz from the Free Music Archive, CC BY 4.0; credited in the page footer.
  // All 59 songs on the album (Avik, 2026-12-21).
  var vibeSongs = [
    ['fresh-flowers.mp3', 'Fresh Flowers'],
    ['resistance.mp3', 'Resistance'],
    ['birds-of-feathers.mp3', 'Birds Of Feathers'],
    ['decades.mp3', 'Decades'],
    ['cascada.mp3', 'Cascada'],
    ['daytime.mp3', 'Daytime'],
    ['flow-electric.mp3', 'Flow Electric'],
    ['dreamz.mp3', 'Dreamz'],
    ['horizon.mp3', 'Horizon'],
    ['basement-jaxx.mp3', 'Basement Jaxx'],
    ['acres.mp3', 'Acres'],
    ['dance-love.mp3', 'Dance Love'],
    ['grounded.mp3', 'Grounded'],
    ['big-cat.mp3', 'Big Cat'],
    ['in-search-of-sunrise.mp3', 'In Search Of Sunrise'],
    ['situations.mp3', 'Situations'],
    ['background.mp3', 'Background'],
    ['melodica-ft-ketsa.mp3', 'Melodica ft. Ketsa'],
    ['afterglow.mp3', 'Afterglow'],
    ['mother-soil.mp3', 'Mother Soil'],
    ["lets-bounce.mp3", "Let's Bounce"],
    ['moonlight-beach.mp3', 'Moonlight Beach'],
    ['fly-raven.mp3', 'Fly Raven'],
    ['dance-dance.mp3', 'Dance Dance'],
    ['aurora.mp3', 'Aurora'],
    ['humble.mp3', 'Humble'],
    ['princess-of-wales.mp3', 'Princess Of Wales'],
    ['invincible.mp3', 'Invincible'],
    ['sonic-electronic.mp3', 'Sonic Electronic'],
    ['sonic-rush-ft-googies.mp3', 'Sonic Rush ft. Googies'],
    ['magnetz.mp3', 'Magnetz'],
    ['good-day.mp3', 'Good Day'],
    ['akai.mp3', 'Akai'],
    ['risk-it.mp3', 'Risk It'],
    ['vogue.mp3', 'Vogue'],
    ['pearlz.mp3', 'Pearlz'],
    ['divine.mp3', 'Divine'],
    ['raving.mp3', 'Raving'],
    ['big-love.mp3', 'Big Love'],
    ['clone.mp3', 'Clone'],
    ['house-u.mp3', 'House U'],
    ['synthetic.mp3', 'Synthetic'],
    ['digital-love.mp3', 'Digital Love'],
    ['gratitude.mp3', 'Gratitude'],
    ['altitude.mp3', 'Altitude'],
    ['in-search-of-sunset.mp3', 'In Search Of Sunset'],
    ['gave-you.mp3', 'Gave You'],
    ['take-you-higher.mp3', 'Take You Higher'],
    ['grace.mp3', 'Grace'],
    ['antarctic.mp3', 'Antarctic'],
    ['fashion-week.mp3', 'Fashion Week'],
    ['faxing-berlin.mp3', 'Faxing Berlin'],
    ['strobe.mp3', 'Strobe'],
    ['elektronik-story.mp3', 'Elektronik Story'],
    ['blue-tints.mp3', 'Blue Tints'],
    ['coconut.mp3', 'Coconut'],
    ['wild-animal.mp3', 'Wild Animal'],
    ['no-more.mp3', 'No More'],
    ['roots.mp3', 'Roots']
  ];
  var vibe = null, lastVibe = -1;
  // Volume, remembered on this device. Safari on iPhone and iPad ignores audio.volume, so the
  // songs go through a Web Audio gain node where the browser has one.
  var vibeLevel = 0.7, vibeCtx = null, vibeGain = null;
  try { var savedLevel = parseFloat(localStorage.getItem('vibesVolume')); if (savedLevel >= 0 && savedLevel <= 1) vibeLevel = savedLevel; } catch (e) {}
  function vibeOut(a) {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (AC && !vibeCtx) {
      try { vibeCtx = new AC(); vibeGain = vibeCtx.createGain(); vibeGain.connect(vibeCtx.destination); } catch (e) { vibeCtx = null; vibeGain = null; }
    }
    if (vibeGain) {
      try {
        var src = vibeCtx.createMediaElementSource(a); src.connect(vibeGain);
        // sides.js listens to the song to move the backdrop
        window.vibeSource = [vibeCtx, src]; if (window.sidesTap) window.sidesTap(vibeCtx, src);
        if (vibeCtx.state === 'suspended') vibeCtx.resume();
        vibeGain.gain.value = vibeLevel;
        return;
      } catch (e) {}
    }
    a.volume = vibeLevel;
  }
  function setVibeLevel(v) {
    vibeLevel = Math.max(0, Math.min(1, v));
    if (vibeGain) vibeGain.gain.setTargetAtTime(vibeLevel, vibeCtx.currentTime, 0.02);
    if (vibe && !vibeGain) vibe.volume = vibeLevel;
    try { localStorage.setItem('vibesVolume', String(vibeLevel)); } catch (e) {}
  }
  // Draws every music control on the page from the current state: the line on the homepage, and the
  // small corner player (the only one on the other pages; on the homepage it shows once the line has
  // scrolled away). Each has the note, then play/pause, skip and volume while a song is loaded.
  var vibePaused = false;
  var vibePending = null;   // a song carried over from the last page that the browser would not start yet
  var PP_PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4.5h4.2v15H6Zm7.8 0H18v15h-4.2Z"/></svg>';
  var PP_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.2 20 12 7 19.8Z"/></svg>';
  function vibeUi() {
    var loaded = !!vibe, playing = loaded && !vibePaused, title = loaded ? vibeSongs[lastVibe][1] : '';
    Array.prototype.forEach.call(document.querySelectorAll('.vibes'), function (b) {
      var group = b.parentNode;
      b.setAttribute('aria-pressed', String(playing));
      b.title = playing ? 'Stop the music' : loaded ? 'Play' : 'Play a song';
      // The corner player has room for the song name only; the credit is in the footer.
      var now = group.querySelector('.vibes-now');
      if (now) now.textContent = title ? (group.classList.contains('vibes-dock') ? title : title + ' by 1000 Handz') : '';
      // Play/pause, then skip, then a small volume slider, beside the note while a song is loaded.
      var pp = group.querySelector('.vibes-pp'), skip = group.querySelector('.vibes-skip'), vol = group.querySelector('.vibes-vol');
      if (loaded && !pp) {
        pp = document.createElement('button');
        pp.className = 'vibes-pp'; pp.type = 'button';
        b.parentNode.insertBefore(pp, b.nextSibling);
      }
      if (loaded && !skip) {
        skip = document.createElement('button');
        skip.className = 'vibes-skip'; skip.type = 'button'; skip.title = 'Next song'; skip.setAttribute('aria-label', 'Next song');
        skip.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5.5 11.5 12 3 18.5Zm9.5 0L21 12l-8.5 6.5Z"/></svg>';
        pp.parentNode.insertBefore(skip, pp.nextSibling);
      }
      if (loaded && !vol) {
        vol = document.createElement('input');
        vol.className = 'vibes-vol'; vol.type = 'range'; vol.min = '0'; vol.max = '100'; vol.step = '1';
        vol.title = 'Volume'; vol.setAttribute('aria-label', 'Music volume');
        vol.addEventListener('input', function () { setVibeLevel(vol.value / 100); vibeUi(); });
        skip.parentNode.insertBefore(vol, skip.nextSibling);
      }
      if (pp) {
        pp.hidden = !loaded;
        if (pp.dataset.state !== String(playing)) { pp.dataset.state = String(playing); pp.innerHTML = playing ? PP_PAUSE : PP_PLAY; }
        pp.title = playing ? 'Pause' : 'Play'; pp.setAttribute('aria-label', playing ? 'Pause the music' : 'Play the music');
      }
      if (skip) skip.hidden = !loaded;
      if (vol) { vol.hidden = !loaded; if (document.activeElement !== vol) vol.value = String(Math.round(vibeLevel * 100)); }
    });
    showDock();
  }
  function stopVibe() {
    if (vibe) { vibe.pause(); vibe.removeAttribute('src'); vibe = null; }
    vibePending = null; vibePaused = false;
    try { sessionStorage.removeItem('vibesNow'); } catch (e) {}
    vibeUi();
  }
  function pauseVibe() {
    if (!vibe || vibePaused) return;
    vibePaused = true; vibe.pause();
    saveVibe({ i: lastVibe, t: vibe.currentTime, p: true });
    vibeUi();
  }
  function resumeVibe() {
    if (!vibe || !vibePaused) return;
    var a = vibe;
    vibePaused = false;
    if (vibeCtx && vibeCtx.state === 'suspended') vibeCtx.resume();
    var started = a.play();
    if (started && started.catch) started.catch(function () { if (vibe === a) { vibePaused = true; vibeUi(); } });
    vibeUi();
  }
  // Plays a random song, or song `pick` from `startAt` seconds when carrying on from another page.
  // With `paused`, the song is loaded at that spot but waits for Play.
  function playVibe(pick, startAt, paused) {
    if (!vibeSongs.length) return;
    var i = pick;
    if (!(i >= 0 && i < vibeSongs.length)) {
      i = Math.floor(Math.random() * vibeSongs.length);
      if (vibeSongs.length > 1 && i === lastVibe) i = (i + 1 + Math.floor(Math.random() * (vibeSongs.length - 1))) % vibeSongs.length;
    }
    lastVibe = i; vibePending = null; vibePaused = !!paused;
    if (vibe) { vibe.pause(); vibe.removeAttribute('src'); }
    var a = vibe = new Audio('music/' + vibeSongs[i][0]);
    a.preload = 'auto';
    vibeOut(a);
    if (startAt > 0) a.addEventListener('loadedmetadata', function () { try { a.currentTime = Math.min(startAt, a.duration - 1 || startAt); } catch (e) {} }, { once: true });
    a.addEventListener('ended', function () { if (vibe === a) playVibe(); }); // keep the vibes going
    // Keep a note of the song and position, so the next page (or this one, back from the cache) can carry on.
    var noted = 0;
    a.addEventListener('timeupdate', function () {
      if (vibe !== a || vibePaused || Date.now() - noted < 1000) return;
      noted = Date.now(); saveVibe({ i: i, t: a.currentTime });
    });
    a.addEventListener('error', function () { if (vibe === a) stopVibe(); });
    if (paused) { saveVibe({ i: i, t: startAt || 0, p: true }); vibeUi(); return; }
    var started = a.play();
    var blocked = function () {
      // Autoplay refused (or the audio engine is still asleep): hold the song and start it on the
      // visitor's first tap, click or key press. The note shows as stopped until then.
      if (vibe !== a) return;
      a.pause(); a.removeAttribute('src'); vibe = null; vibePaused = false;
      vibePending = { i: i, t: startAt || 0 };
      vibeUi();
    };
    if (started && started.catch) started.catch(function () { if (startAt != null) blocked(); else if (vibe === a) stopVibe(); });
    if (startAt != null && vibeCtx) setTimeout(function () { if (vibeCtx.state !== 'running') blocked(); }, 400);
    vibeUi();
  }
  document.addEventListener('click', function (e) {
    if (!e.target.closest) return;
    if (e.target.closest('.vibes-pp')) {
      if (vibePending) { var q = vibePending; playVibe(q.i, q.t); }
      else if (vibePaused) resumeVibe(); else pauseVibe();
      return;
    }
    if (e.target.closest('.vibes-skip')) { if (vibe) playVibe(); return; }
    if (!e.target.closest('.vibes')) return;
    if (vibePending) { var p = vibePending; playVibe(p.i, p.t); return; }
    if (vibe && vibePaused) resumeVibe();
    else if (vibe) stopVibe(); else playVibe();
  });

  function saveVibe(cur) { try { sessionStorage.setItem('vibesNow', JSON.stringify({ i: cur.i, t: cur.t, p: !!cur.p, at: Date.now() })); } catch (e) {} }
  // Moving to another page of the site: remember the song, where it was and whether it was paused,
  // and carry on there. The song on this page is paused so a page kept in the back/forward cache stays quiet.
  window.addEventListener('pagehide', function () {
    var cur = vibe ? { i: lastVibe, t: vibe.currentTime, p: vibePaused } : vibePending;
    if (cur) saveVibe(cur);
    if (vibe) vibe.pause();
  });
  // Back or Forward can bring a page out of the browser's cache with its old (now silent) song:
  // carry on with whatever was playing on the page just left instead.
  window.addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    if (vibe) { vibe.pause(); vibe.removeAttribute('src'); vibe = null; }
    vibePending = null; vibePaused = false; vibeUi();
    setTimeout(carryOn, 0);   // after the page being left has noted where its song was
  });

  // The corner player. Pages without the music line always show it once a song is carried over;
  // on the homepage it appears only while the line with the note is scrolled out of view.
  var lineInView = true;
  function makeDock() {
    var dock = document.querySelector('.vibes-dock');
    if (dock) return dock;
    dock = document.createElement('div');
    dock.className = 'vibes-dock';
    dock.innerHTML = '<button class="vibes" type="button" aria-pressed="false" aria-label="Music" title="Play a song"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4.6 20 2.5v13.1a3.3 2.7 0 1 1-2-2.5V7.3L11 8.6v9.2a3.3 2.7 0 1 1-2-2.5Z"/></svg></button><span class="vibes-now" aria-live="polite"></span>';
    document.body.appendChild(dock);
    return dock;
  }
  function showDock() {
    var dock = document.querySelector('.vibes-dock.floating');
    if (dock) dock.hidden = lineInView || !(vibe || vibePending);
  }
  ready(function () {
    var note = document.querySelector('.dark-line .vibes');
    if (!note || !window.IntersectionObserver) return;
    makeDock().classList.add('floating');
    new IntersectionObserver(function (list) {
      lineInView = list[list.length - 1].isIntersecting;
      showDock();
    }).observe(note);
    vibeUi();
  });

  ready(carryOn);
  function carryOn() {
    var saved = null;
    try { saved = JSON.parse(sessionStorage.getItem('vibesNow') || 'null'); } catch (e) {}
    if (!saved || !(saved.i >= 0 && saved.i < vibeSongs.length) || Date.now() - saved.at > 30 * 60 * 1000) return;
    if (vibe) return;
    // The resume and write-up pages have no music line, so they get the corner player.
    if (!document.querySelector('.vibes')) makeDock();
    if (saved.p) { playVibe(saved.i, saved.t, true); return; }
    playVibe(saved.i, saved.t + 0.3);
    var wake = function (e) {
      if (e.target.closest && e.target.closest('.vibes, .vibes-pp')) return;   // their own clicks handle that
      document.removeEventListener('pointerdown', wake, true); document.removeEventListener('keydown', wake, true);
      if (vibeCtx && vibeCtx.state === 'suspended') vibeCtx.resume();
      if (vibePending) { var p = vibePending; setTimeout(function () { if (vibePending === p) playVibe(p.i, p.t); }, 0); }
    };
    document.addEventListener('pointerdown', wake, true); document.addEventListener('keydown', wake, true);
  }
  // The aim drill has its own music, so the song stops when the game opens.
  if (window.MutationObserver) new MutationObserver(function () { if (vibe && root.classList.contains('aiming')) stopVibe(); }).observe(root, { attributes: true, attributeFilter: ['class'] });

  /* ---- Press and hold: the stairs speed up ---- */
  // The climb speeds up to 120x (reached about five seconds in). Once it is there, the whole
  // pattern starts to spin, faster and faster, with a little motion blur; 4.75 seconds at top speed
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

  // 4.75 seconds at top speed (reached about five seconds into the hold; the spin takes three more to peak) and the dot bursts into
  // pieces, then fades back in, calm again.
  var BOOM_AFTER_TOP = 4750;
  function explode() {
    var art = document.querySelector('.art'), svg = art && art.querySelector('svg:not(.room)');
    if (!svg) return;
    held = false; wasHold = true; rate = 1; angle = 0; spin = 0; topAt = 0;
    var r = art.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    var layer = burst(cx, cy, r.width, 110, 1);
    svg.animate([
      { opacity: 0, transform: 'scale(.6)', offset: 0 },
      { opacity: 0, transform: 'scale(.6)', offset: 0.45 },
      { opacity: 1, transform: 'scale(1)', offset: 1 }
    ], { duration: 2600, easing: 'cubic-bezier(.2,.7,.2,1)' });
    var g = svg.querySelector(':scope > g'); if (g) g.removeAttribute('transform');
    svg.style.filter = '';
    climbs().forEach(function (an) { an.playbackRate = 1; });
  }

  // Pieces flying out from a point, with a shockwave ring. Used by the explosion and the aim game.
  function burst(cx, cy, w, n, scale) {
    var layer = document.createElement('div');
    layer.className = 'boom';
    document.body.appendChild(layer);
    var cs = getComputedStyle(document.documentElement);
    var colors = ['--st0', '--st1', '--st2'].map(function (k) { return cs.getPropertyValue(k).trim(); });
    for (var i = 0; i < n; i++) {
      var bit = document.createElement('i');
      var size = 6 * scale + Math.random() * w / 9;
      var a = Math.random() * Math.PI * 2, d = w * (0.6 + Math.random() * 1.4);
      var x0 = (Math.random() - 0.5) * w * 0.8, y0 = (Math.random() - 0.5) * w * 0.8;
      bit.style.cssText = 'left:' + (cx + x0 - size / 2) + 'px;top:' + (cy + y0 - size / 2) + 'px;width:' + size + 'px;height:' + size + 'px;background:' + colors[i % 3];
      layer.appendChild(bit);
      bit.animate([
        { transform: 'translate(0,0) rotate(0deg) scale(1)', opacity: 1 },
        { opacity: 1, offset: 0.55 },
        { transform: 'translate(' + Math.cos(a) * d + 'px,' + (Math.sin(a) * d + 60 * scale) + 'px) rotate(' + (Math.random() * 720 - 360) + 'deg) scale(.4)', opacity: 0 }
      ], { duration: (900 + Math.random() * 700) * (scale < 1 ? 0.6 : 1), easing: 'cubic-bezier(.1,.7,.3,1)', fill: 'forwards' });
    }
    var flash = document.createElement('b');
    flash.style.cssText = 'left:' + (cx - w / 2) + 'px;top:' + (cy - w / 2) + 'px;width:' + w + 'px;height:' + w + 'px;border-color:' + colors[1] + (scale < 1 ? ';border-width:3px' : '');
    layer.appendChild(flash);
    flash.animate([{ transform: 'scale(.9)', opacity: 1 }, { transform: 'scale(2.4)', opacity: 0 }], { duration: 650, easing: 'ease-out', fill: 'forwards' });
    setTimeout(function () { layer.remove(); }, 1800);
    return layer;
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

  /* ---- Konami code: an aim drill that takes over the page ---- */
  // Three targets at a time for 30 seconds; hit one and another appears somewhere else. Four levels:
  // small or large targets, still or moving, each with its own best score.
  // Targets are tiny copies of the staircase dot (plain accent circles on pages without it).
  var aim = null;
  function aimEl(tag, cls, text) { var el = document.createElement(tag); if (cls) el.className = cls; if (text != null) el.textContent = text; return el; }
  // Four levels. Sizes and speeds are in field units (the field is 1600 by 900), never in screen
  // pixels, so a level plays the same at any window size or browser zoom.
  var AIM_W = 1600, AIM_H = 900;
  // A level is a target size plus still or moving. Sizes are diameters in field units.
  var aimSizes = [
    { id: 'tiny', name: 'Tiny', size: 40, speed: 230 },
    { id: 'small', name: 'Small', size: 88, speed: 300 },
    { id: 'medium', name: 'Medium', size: 176, speed: 360 },
    { id: 'large', name: 'Large', size: 352, speed: 420 }
  ];
  function aimGet(k, d, n) { try { var v = localStorage.getItem(k); v = v === null ? d : +v; return v >= 0 && v < n ? v : d; } catch (e) { return d; } }
  // Scores from before Tiny/Medium existed: the old Small is now Tiny and the old Large is now Small.
  try {
    var oldIds = { 'small-moving': 'tiny-moving', 'large-moving': 'small-moving', small: 'tiny', large: 'small' };
    if (!localStorage.getItem('aimBestV2')) {
      Object.keys(oldIds).forEach(function (o) { var v = localStorage.getItem('aimBest:' + o); if (v !== null) { localStorage.removeItem('aimBest:' + o); localStorage.setItem('aimBest:' + oldIds[o] + ':new', v); } });
      Object.keys(oldIds).forEach(function (o) { var k = 'aimBest:' + oldIds[o]; var v = localStorage.getItem(k + ':new'); if (v !== null) { localStorage.setItem(k, v); localStorage.removeItem(k + ':new'); } });
      var ol = localStorage.getItem('aimLevel');
      if (ol !== null) { localStorage.setItem('aimSize', +ol % 2); localStorage.setItem('aimMoving', +ol >= 2 ? 1 : 0); localStorage.removeItem('aimLevel'); }
      localStorage.setItem('aimBestV2', '1');
    }
  } catch (e) {}
  function aimLevel() {
    var si = aim && aim.sizeIx != null ? aim.sizeIx : aimGet('aimSize', 1, aimSizes.length);
    var mv = aim && aim.moving != null ? aim.moving : aimGet('aimMoving', 0, 2);
    var z = aimSizes[si];
    return { id: z.id + (mv ? '-moving' : ''), name: z.name + (mv ? ' moving' : ''), size: z.size, speed: mv ? z.speed : 0, sizeIx: si, moving: mv };
  }
  function aimBest() { try { return +localStorage.getItem('aimBest:' + aimLevel().id) || 0; } catch (e) { return 0; } }
  function aimBestText() { var b = aimBest(), n = aimLevel().name; return b ? 'Best on ' + n + ': ' + b + ' hits' : 'No best on ' + n + ' yet'; }

  // The field keeps its 16:9 shape (9:16 in an upright window) and is scaled to fit under the
  // score bar. aim.s is screen pixels per field unit.
  function aimLayout() {
    if (!aim) return;
    var hud = aim.box.querySelector('.aim-hud').offsetHeight, pad = 14;
    aim.box.style.setProperty('--aim-hud', hud + 'px'); // the start and end panels sit below the bar, so its buttons stay clickable
    var w = aim.box.clientWidth - pad * 2, h = aim.box.clientHeight - hud - pad * 2;
    var tall = h > w;
    aim.fw = tall ? AIM_H : AIM_W; aim.fh = tall ? AIM_W : AIM_H;
    aim.s = Math.max(0.05, Math.min(w / aim.fw, h / aim.fh));
    var fw = aim.fw * aim.s, fh = aim.fh * aim.s;
    aim.field.style.cssText = 'left:' + (pad + (w - fw) / 2) + 'px;top:' + (hud + pad + (h - fh) / 2) + 'px;width:' + fw + 'px;height:' + fh + 'px';
    aim.targets.forEach(function (t) {
      t.x = Math.min(t.x, aim.fw - t.size); t.y = Math.min(t.y, aim.fh - t.size);
      aimPlace(t, true);
    });
  }
  function aimPlace(t, resize) {
    var st = t.el.style, s = aim.s;
    st.left = t.x * s + 'px'; st.top = t.y * s + 'px';
    if (resize) { st.width = st.height = t.size * s + 'px'; }
  }
  window.addEventListener('resize', aimLayout);

  // Crosshairs: 32-unit SVGs drawn at 40px with the aim point in the middle. The first five, in the
  // style of shooter games, keep their own color; the rest take the game's accent color.
  var XO = '#000';
  function xLine(x1, y1, x2, y2, c, w) { return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + c + '" stroke-width="' + w + '"/>'; }
  function xPlus(gap, len, which) {
    which = which || 'tblr';
    return function (c, w) {
      var m = 16, out = '';
      if (which.indexOf('t') > -1) out += xLine(m, m - gap, m, m - gap - len, c, w);
      if (which.indexOf('b') > -1) out += xLine(m, m + gap, m, m + gap + len, c, w);
      if (which.indexOf('l') > -1) out += xLine(m - gap, m, m - gap - len, m, c, w);
      if (which.indexOf('r') > -1) out += xLine(m + gap, m, m + gap + len, m, c, w);
      return out;
    };
  }
  function xDot(r) { return function (c) { return '<circle cx="16" cy="16" r="' + (r + (c === XO ? 1 : 0)) + '" fill="' + c + '"/>'; }; }
  function xRing(r) { return function (c, w) { return '<circle cx="16" cy="16" r="' + r + '" fill="none" stroke="' + c + '" stroke-width="' + w + '"/>'; }; }
  function xPath(d) { return function (c, w) { return '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + w + '" stroke-linecap="square"/>'; }; }
  function xBoth() { var fns = [].slice.call(arguments); return function (c, w) { return fns.map(function (f) { return f(c, w); }).join(''); }; }
  function xStair(accent, light, dark) {
    var s3 = Math.sqrt(3), u = 4 / s3, h = 3.4, rowH = u / 2 + h, ax = u * s3 / 2, ay = u / 2, out = '';
    function pts(list, x, y) { return list.map(function (p) { return (x + p[0]).toFixed(2) + ',' + (y + p[1]).toFixed(2); }).join(' '); }
    for (var r = -1; r < 10; r++) for (var c = -1; c < 10; c++) {
      var x = c * 4 + (r & 1 ? 2 : 0), y = r * rowH;
      out += '<polygon points="' + pts([[0, 0], [ax, ay], [0, u], [-ax, ay]], x, y) + '" fill="' + light + '"/>';
      out += '<polygon points="' + pts([[-ax, ay], [0, u], [0, u + h], [-ax, ay + h]], x, y) + '" fill="' + accent + '"/>';
      out += '<polygon points="' + pts([[ax, ay], [0, u], [0, u + h], [ax, ay + h]], x, y) + '" fill="' + dark + '"/>';
    }
    return '<defs><clipPath id="xc"><circle cx="16" cy="16" r="9"/></clipPath></defs><circle cx="16" cy="16" r="10.2" fill="#000"/><g clip-path="url(#xc)">' + out + '</g><circle cx="16" cy="16" r="1.2" fill="#fff" stroke="#000" stroke-width=".8"/>';
  }
  var crosshairs = [
    { name: 'Classic', col: '#3dff6e', fn: xPlus(3, 6) },
    { name: 'Classic with dot', col: '#3dff6e', fn: xBoth(xPlus(3, 6), xDot(1)) },
    { name: 'Tight', col: '#20e3ff', fn: xPlus(2, 4) },
    { name: 'T-shape', col: '#ffe14d', fn: xPlus(3, 6, 'blr') },
    { name: 'Dot', col: '#3dff6e', fn: xDot(2) },
    { name: 'Ring and dot', fn: xBoth(xRing(8), xDot(1.2)) },
    { name: 'Chevron', fn: xPath('M10 21 L16 15 L22 21') },
    { name: 'Brackets', fn: xBoth(xPath('M8 12 V8 H12'), xPath('M20 8 H24 V12'), xPath('M24 20 V24 H20'), xPath('M12 24 H8 V20'), xDot(1)) },
    { name: 'Staircase dot', stair: true },
    { name: 'Scope', fn: xBoth(xRing(10), xPlus(4, 11), xDot(0.9)) }
  ];
  function crosshairUrl(i, colors) {
    var x = crosshairs[i] || crosshairs[0], body;
    if (x.stair) body = xStair(colors.accent, colors.light, colors.dark);
    else { var col = x.col || colors.accent; body = x.fn(XO, 4.2) + x.fn(col, 2.2); }
    return 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 32 32">' + body + '</svg>');
  }
  function aimChoice() { try { var n = +localStorage.getItem('aimCrosshair'); return n >= 0 && n < crosshairs.length ? n : 0; } catch (e) { return 0; } }

  // The game is always on black. Its accent is the theme's, or the theme's lightest shade when that
  // accent is too dark to see on black.
  function aimColors() {
    var cs = getComputedStyle(root);
    var get = function (k) { return cs.getPropertyValue(k).trim(); };
    var probe = document.createElement('i'); probe.style.color = get('--red'); document.body.appendChild(probe);
    var m = getComputedStyle(probe).color.match(/[\d.]+/g) || [0, 0, 0]; probe.remove();
    var lin = function (v) { v /= 255; return v <= 0.04 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    var lum = 0.2126 * lin(m[0]) + 0.7152 * lin(m[1]) + 0.0722 * lin(m[2]); // under 0.1 is too dark on black
    var accent = lum < 0.1 ? get('--st0') : get('--red');
    return { accent: accent, on: lum >= 0.1 && lum < 0.3 ? '#ffffff' : '#0a0a0a', light: get('--st0'), dark: get('--st2') };
  }
  function aimCursor() {
    if (!aim) return;
    aim.box.style.cursor = 'url("' + crosshairUrl(aimChoice(), aim.colors) + '") 20 20, crosshair';
  }

  function openAim() {
    if (aim) return;
    var box = aimEl('div', 'aim');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'Aim drill');
    var hud = aimEl('div', 'aim-hud');
    var stats = {};
    ['Time', 'Hits', 'Accuracy'].forEach(function (name) {
      var cell = aimEl('div', '', name);
      stats[name] = aimEl('b', '', name === 'Time' ? '30.0' : name === 'Hits' ? '0' : '–');
      cell.insertBefore(stats[name], cell.firstChild);
      hud.appendChild(cell);
    });
    // Top right: a plain reminder that Esc leaves. Touch screens have no Esc key, so there it is a
    // tappable line instead.
    var touchOnly = window.matchMedia && matchMedia('(hover: none) and (pointer: coarse)').matches;
    var quit;
    if (touchOnly) {
      quit = aimEl('button', 'aim-quit', 'Tap here to go back');
      quit.type = 'button';
      quit.addEventListener('click', closeAim);
    } else {
      quit = aimEl('p', 'aim-quit', 'Press Esc at any time to go back');
    }
    var sound = aimEl('button', 'aim-sound');
    sound.type = 'button';
    sound.addEventListener('click', function () { setSound(!soundOn()); });
    hud.appendChild(sound);
    hud.appendChild(quit);
    box.appendChild(hud);
    var field = aimEl('div', 'aim-field');
    box.appendChild(field);
    box.appendChild(aimEl('div', 'aim-edge'));
    document.body.appendChild(box);
    root.classList.add('aiming');
    aim = { box: box, field: field, stats: stats, targets: [], running: false, colors: aimColors() };
    aimLayout();
    box.style.setProperty('--aim-accent', aim.colors.accent);
    box.style.setProperty('--aim-on', aim.colors.on);
    aimCursor();
    showSound();
    music.start();
    box.addEventListener('pointerdown', aimShot);
    aimPanel('Aim drill', 'Pick a level, then hit as many dots as you can in 30 seconds. Three are up at a time.', 'Start');
  }

  function aimPanel(title, text, action, extra) {
    var old = aim.box.querySelector('.aim-panel'); if (old) old.remove();
    var panel = aimEl('div', 'aim-panel');
    panel.appendChild(aimEl('h2', '', title));
    if (extra) panel.appendChild(extra);
    panel.appendChild(aimEl('p', '', text));
    var row = aimEl('div', 'actions');
    var go = aimEl('button', 'button primary', action); go.type = 'button';
    go.addEventListener('click', aimStart);
    var back = aimEl('button', 'button', 'Back to the site'); back.type = 'button';
    back.addEventListener('click', closeAim);
    row.appendChild(go); row.appendChild(back);
    panel.appendChild(row);
    var best = aimEl('p', 'aim-best', aimBestText());
    panel.appendChild(aimLevelPicker(best));
    panel.appendChild(best);
    panel.appendChild(aimPicker());
    aim.box.appendChild(panel);
    go.focus();
  }

  function aimLevelPicker(best) {
    var wrap = aimEl('div', 'aim-pick');
    function group(label, names, current, set) {
      var row = aimEl('div', 'aim-pick-row');
      row.setAttribute('role', 'radiogroup');
      row.setAttribute('aria-label', label);
      names.forEach(function (n, i) {
        var b = aimEl('button', 'aim-lv', n);
        b.type = 'button';
        b.setAttribute('role', 'radio');
        b.setAttribute('aria-checked', String(i === current));
        b.addEventListener('click', function () {
          set(i);
          row.querySelectorAll('.aim-lv').forEach(function (o, j) { o.setAttribute('aria-checked', String(j === i)); });
          best.textContent = aimBestText();
        });
        row.appendChild(b);
      });
      return row;
    }
    var lv = aimLevel();
    // Kept on aim too, in case storage is blocked.
    var sizes = group('Target size', aimSizes.map(function (z) { return z.name; }), lv.sizeIx, function (i) { aim.sizeIx = i; try { localStorage.setItem('aimSize', i); } catch (e) {} });
    var moves = group('Targets', ['Still', 'Moving'], lv.moving, function (i) { aim.moving = i; try { localStorage.setItem('aimMoving', i); } catch (e) {} });
    wrap.appendChild(aimEl('p', 'aim-pick-label', 'Level')); wrap.appendChild(sizes); wrap.appendChild(moves);
    return wrap;
  }

  function aimPicker() {
    var wrap = aimEl('div', 'aim-pick');
    var label = aimEl('p', 'aim-pick-label', 'Crosshair');
    var row = aimEl('div', 'aim-pick-row');
    row.setAttribute('role', 'radiogroup');
    row.setAttribute('aria-label', 'Crosshair');
    var name = aimEl('p', 'aim-pick-name', crosshairs[aimChoice()].name);
    crosshairs.forEach(function (x, i) {
      var b = aimEl('button', 'aim-x');
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-label', x.name);
      b.setAttribute('aria-checked', String(i === aimChoice()));
      b.title = x.name;
      var img = aimEl('img'); img.alt = ''; img.src = crosshairUrl(i, aim.colors);
      b.appendChild(img);
      b.addEventListener('click', function () {
        try { localStorage.setItem('aimCrosshair', i); } catch (e) {}
        row.querySelectorAll('.aim-x').forEach(function (o, j) { o.setAttribute('aria-checked', String(j === i)); });
        name.textContent = x.name;
        aimCursor();
      });
      row.appendChild(b);
    });
    wrap.appendChild(label); wrap.appendChild(row); wrap.appendChild(name);
    return wrap;
  }

  /* ---- Sound: an original chiptune loop and hit/miss blips, made with Web Audio (no files) ---- */
  var ac = null, master = null;
  function audio() {
    if (ac) return ac;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ac = new AC();
    master = ac.createGain(); master.gain.value = soundOn() ? 0.5 : 0; master.connect(ac.destination);
    return ac;
  }
  function soundOn() { try { return localStorage.getItem('aimSound') !== 'off'; } catch (e) { return true; } }
  function setSound(on) {
    try { localStorage.setItem('aimSound', on ? 'on' : 'off'); } catch (e) {}
    if (master) master.gain.setTargetAtTime(on ? 0.5 : 0, ac.currentTime, 0.02);
    showSound();
  }
  function showSound() {
    var b = aim && aim.box.querySelector('.aim-sound');
    if (!b) return;
    var on = soundOn();
    b.textContent = on ? 'Sound on' : 'Sound off';
    b.setAttribute('aria-pressed', String(on));
    b.title = 'Sound (M)';
  }
  function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function tone(type, f1, f2, t, dur, vol, dest) {
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f1, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(dest || master);
    o.start(t); o.stop(t + dur + 0.02);
  }
  var noiseBuf = null;
  function noise(t, dur, vol, freq, dest) {
    if (!noiseBuf) {
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.3, ac.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    var src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = noiseBuf; f.type = 'highpass'; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(dest || master);
    src.start(t); src.stop(t + dur + 0.02);
  }
  function sfx(kind) {
    if (!audio()) return;
    var t = ac.currentTime + 0.005;
    if (kind === 'hit') { tone('square', 988, null, t, 0.05, 0.12); tone('square', 1480, null, t + 0.045, 0.07, 0.1); }
    else if (kind === 'miss') { tone('sawtooth', 180, 70, t, 0.16, 0.12); noise(t, 0.06, 0.08, 1500); }
    else if (kind === 'end') [76, 79, 83, 88].forEach(function (m, i) { tone('square', hz(m), null, t + i * 0.11, i === 3 ? 0.5 : 0.1, 0.11); });
  }

  // The chest: the lid's thud and creak, then a soft shimmer. Written for this site. Quieter over a song.
  function chestSound() {
    if (!audio()) return;
    // A sleeping audio system drops the start of the first sound: wait until its clock moves, then leave a short lead.
    var from = ac.currentTime, tries = 0;
    if (chestAwake && ac.state === 'running') return chestNotes(0.02);
    chestAwake = false; if (ac.state !== 'running') ac.resume();
    (function wait() {
      if (ac.state === 'running' && ac.currentTime > from) { if (!chestAwake) { chestAwake = true; chestNotes(0.3); } }
      else if (++tries < 100) setTimeout(wait, 20);
    })();
  }
  var chestAwake = false;
  function chestNotes(lead) {
    var t = ac.currentTime + lead, soft = vibe && !vibePaused ? 0.5 : 1;
    tone('triangle', 170, 55, t, 0.14, 0.5 * soft); noise(t, 0.05, 0.12 * soft, 900);
    tone('sawtooth', 70, 125, t + 0.1, 0.22, 0.05 * soft);
    [72, 79, 76, 83, 79, 86, 84, 91].forEach(function (m, i) {
      tone('triangle', hz(m), null, t + 0.3 + i * 0.075, 0.5, 0.24 * soft);
      tone('sine', hz(m + 12), null, t + 0.3 + i * 0.075, 0.35, 0.07 * soft);
    });
  }

  // Five original loops, one picked at random each time the game opens. Each is four bars of
  // sixteenth-note steps. Lead tokens: a note number starts a note, '-' holds it, 0 rests.
  // roots: the bass note of each bar. bass: 'gallop' (eighths with a pickup) or 'drive' (every
  // sixteenth). arp: chord shapes for a fast arpeggio voice. drums: 'basic' or 'fast'.
  var _ = '-';
  var songs = [
    { name: 'First stage', bpm: 150, roots: [40, 36, 38, 35], bass: 'gallop', drums: 'basic', lead: [
      76, 0, 74, 0, 71, 0, 69, 0, 71, 0, 74, 0, 76, _, _, _,
      72, 0, 71, 0, 67, 0, 64, 0, 67, 0, 71, 0, 72, _, 74, _,
      74, 0, 72, 0, 69, 0, 66, 0, 69, 0, 72, 0, 74, _, 76, _,
      75, _, _, 0, 71, 0, 75, 0, 78, _, _, 0, 83, _, 81, _] },
    { name: 'Overdrive', bpm: 172, roots: [45, 41, 43, 40], bass: 'drive', drums: 'fast', lead: [
      81, 0, 81, 0, 79, 0, 76, _, 74, 0, 76, 0, 72, _, _, 0,
      77, 0, 77, 0, 76, 0, 72, _, 69, 0, 72, 0, 74, _, _, 0,
      79, 0, 79, 0, 77, 0, 74, _, 71, 0, 74, 0, 79, _, 77, _,
      76, _, _, 0, 76, 0, 80, 0, 83, _, 80, _, 76, _, _, _] },
    { name: 'Jungle run', bpm: 160, roots: [38, 34, 36, 33], bass: 'gallop', drums: 'fast',
      arp: [[0, 3, 7, 12], [0, 4, 7, 12], [0, 4, 7, 12], [0, 4, 7, 12]], lead: [
      74, _, _, _, _, _, 77, _, 76, _, 74, _, 72, _, 69, _,
      70, _, _, _, _, _, 74, _, 77, _, _, _, 74, _, _, _,
      72, _, _, _, _, _, 76, _, 79, _, _, _, 76, _, 72, _,
      73, _, _, _, 76, _, _, _, 81, _, _, _, _, _, 0, 0] },
    { name: 'Boss rush', bpm: 184, roots: [40, 40, 41, 40], bass: 'drive', drums: 'fast', lead: [
      76, 0, 77, 0, 76, 0, 74, 0, 72, 0, 71, 0, 72, 0, 74, 0,
      76, 0, 77, 0, 79, 0, 77, 0, 76, _, _, 0, 71, _, _, 0,
      77, 0, 79, 0, 81, 0, 79, 0, 77, 0, 76, 0, 77, 0, 79, 0,
      81, _, 79, _, 77, _, 76, _, 75, _, 76, _, 88, _, _, _] },
    { name: 'Final stage', bpm: 164, roots: [43, 39, 41, 38], bass: 'gallop', drums: 'fast',
      arp: [[0, 3, 7, 12], [0, 4, 7, 12], [0, 4, 7, 12], [0, 4, 7, 12]], lead: [
      67, _, 70, _, 74, _, _, _, 72, _, 70, _, 72, _, 74, _,
      75, _, _, _, 74, _, 72, _, 70, _, _, _, 67, _, _, _,
      69, _, 72, _, 77, _, _, _, 75, _, 74, _, 72, _, 70, _,
      74, _, _, _, 78, _, _, _, 81, _, 79, _, 78, _, 74, _] }
  ];

  var music = (function () {
    var song = null, step = 0, timer = null, next = 0, i = 0, last = -1, bus = null;
    function noteLen(at) { var n = 1; while (song.lead[(at + n) % 64] === '-') n++; return n; }
    function schedule() {
      while (next < ac.currentTime + 0.12) {
        var s = i % 64, beat = s % 16, bar = Math.floor(s / 16), root = song.roots[bar];
        var L = song.lead[s];
        if (typeof L === 'number' && L) tone('square', hz(L), null, next, noteLen(s) * step * 0.95, 0.05, bus);
        if (song.bass === 'drive') tone('triangle', hz(root + (beat % 2 ? 12 : 0)), null, next, step * 0.85, 0.15, bus);
        else if (beat % 2 === 0 || beat % 4 === 3) tone('triangle', hz(root + (beat % 4 === 2 ? 12 : 0)), null, next, step * 0.9, 0.16, bus);
        if (song.arp) tone('square', hz(root + 24 + song.arp[bar][beat % 4]), null, next, step * 0.6, 0.022, bus);
        var kick = song.drums === 'fast' ? beat % 4 === 0 || beat === 14 : beat === 0 || beat === 8 || beat === 10;
        if (kick) tone('sine', 150, 40, next, 0.12, 0.35, bus);
        if (beat === 4 || beat === 12) noise(next, 0.12, 0.12, 1800, bus);
        if (song.drums === 'fast' || beat % 2 === 0) noise(next, 0.022, song.drums === 'fast' && beat % 2 ? 0.025 : 0.04, 7000, bus);
        next += step; i++;
      }
    }
    return {
      // A new random song, never the same one twice in a row.
      start: function () {
        if (!audio()) return;
        if (ac.state === 'suspended') ac.resume();
        this.stop();
        var k; do { k = Math.floor(Math.random() * songs.length); } while (k === last && songs.length > 1);
        last = k; song = songs[k]; step = 60 / song.bpm / 4;
        bus = ac.createGain(); bus.gain.value = 1; bus.connect(master);
        i = 0; next = ac.currentTime + 0.05;
        schedule();
        timer = setInterval(schedule, 25);
      },
      stop: function () {
        if (timer) { clearInterval(timer); timer = null; }
        if (bus) { var b = bus; b.gain.setTargetAtTime(0, ac.currentTime, 0.03); setTimeout(function () { b.disconnect(); }, 400); bus = null; }
      },
      // Quieter under the end-of-round jingle, then back up.
      duck: function () { if (bus) { bus.gain.setTargetAtTime(0.3, ac.currentTime, 0.05); bus.gain.setTargetAtTime(1, ac.currentTime + 0.9, 0.2); } },
      name: function () { return song ? song.name : ''; }
    };
  })();

  function aimStart(e) {
    if (e) e.stopPropagation();
    if (ac && ac.state !== 'running') ac.resume(); // iPads may only allow sound from a tap like this one
    var panel = aim.box.querySelector('.aim-panel'); if (panel) panel.remove();
    aim.hits = 0; aim.shots = 0; aim.times = []; aim.running = true;
    aim.lv = aimLevel();
    aimLayout();
    aim.end = performance.now() + 30000;
    aim.last = performance.now();
    for (var i = 0; i < 3; i++) aimSpawn();
    aimHud();
    requestAnimationFrame(aimTick);
  }

  function aimSpawn() {
    var size = aim.lv.size, gap = Math.max(size * 1.6, 120);
    var x, y, tries = 0, clear;
    do {
      x = Math.random() * (aim.fw - size);
      y = Math.random() * (aim.fh - size);
      clear = aim.targets.every(function (t) { return Math.hypot(t.x - x, t.y - y) > gap; });
    } while (!clear && ++tries < 30);
    var el = aimEl('div', 'aim-t');
    var dot = document.querySelector('.art > svg:not(.room)');
    if (dot) { var copy = dot.cloneNode(true); copy.removeAttribute('style'); var g = copy.querySelector(':scope > g'); if (g) g.removeAttribute('transform'); el.appendChild(copy); }
    else el.classList.add('plain');
    var a = Math.random() * Math.PI * 2;
    var t = { el: el, x: x, y: y, size: size, vx: Math.cos(a) * aim.lv.speed, vy: Math.sin(a) * aim.lv.speed, born: performance.now() };
    aimPlace(t, true);
    aim.field.appendChild(el);
    if (el.animate && !calm) el.animate([{ transform: 'scale(.2)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 140, easing: 'ease-out' });
    aim.targets.push(t);
  }

  // Moving levels: targets drift in a straight line and bounce off the field's edges.
  function aimMove(dt) {
    aim.targets.forEach(function (t) {
      t.x += t.vx * dt; t.y += t.vy * dt;
      var mx = aim.fw - t.size, my = aim.fh - t.size;
      if (t.x < 0) { t.x = -t.x; t.vx = -t.vx; } else if (t.x > mx) { t.x = 2 * mx - t.x; t.vx = -t.vx; }
      if (t.y < 0) { t.y = -t.y; t.vy = -t.vy; } else if (t.y > my) { t.y = 2 * my - t.y; t.vy = -t.vy; }
      aimPlace(t);
    });
  }

  function aimShot(e) {
    if (!aim.running || e.target.closest('.aim-hud')) return;
    e.preventDefault();
    aim.shots++;
    var box = aim.field.getBoundingClientRect(), s = aim.s;
    var px = (e.clientX - box.left) / s, py = (e.clientY - box.top) / s;
    var hit = null;
    aim.targets.forEach(function (t) {
      var r = t.size / 2;
      if (Math.hypot(px - (t.x + r), py - (t.y + r)) <= r * 1.08) hit = t;
    });
    if (hit) {
      aim.hits++;
      aim.times.push(performance.now() - hit.born);
      aim.targets.splice(aim.targets.indexOf(hit), 1);
      hit.el.remove();
      if (!calm) burst(box.left + (hit.x + hit.size / 2) * s, box.top + (hit.y + hit.size / 2) * s, hit.size * s, 14, 0.6);
      aimSpawn();
      sfx('hit');
    } else {
      sfx('miss');
      // A miss flashes a thin red line around the edge of the screen.
      var edge = aim.box.querySelector('.aim-edge');
      if (edge && edge.animate) edge.animate([{ opacity: 1 }, { opacity: 0 }], { duration: calm ? 1 : 380, easing: 'ease-out' });
    }
    aimHud();
  }

  function aimHud() {
    var left = Math.max(0, aim.end - performance.now()) / 1000;
    aim.stats.Time.textContent = left.toFixed(1);
    aim.stats.Hits.textContent = aim.hits;
    aim.stats.Accuracy.textContent = aim.shots ? Math.round(aim.hits / aim.shots * 100) + '%' : '–';
  }

  function aimTick() {
    if (!aim || !aim.running) return;
    aimHud();
    var now = performance.now();
    if (aim.lv.speed) aimMove(Math.min(now - aim.last, 100) / 1000);
    aim.last = now;
    if (now >= aim.end) return aimOver();
    requestAnimationFrame(aimTick);
  }

  function aimOver() {
    aim.running = false;
    music.duck();
    sfx('end');
    aim.targets.forEach(function (t) { t.el.remove(); });
    aim.targets = [];
    var acc = aim.shots ? Math.round(aim.hits / aim.shots * 100) : 0;
    // Time between hits: the 30-second round divided by hits. (Averaging how long each target was up
    // counts about three times too much, since three targets are up at once.)
    var avg = aim.hits ? Math.round(30000 / aim.hits) : 0;
    var best = aimBest(), isBest = aim.hits > best;
    if (isBest) try { localStorage.setItem('aimBest:' + aim.lv.id, aim.hits); } catch (e) {}
    var res = aimEl('dl', 'aim-results');
    [[aim.hits, 'hits'], [acc + '%', 'accuracy'], [avg ? avg + ' ms' : '–', 'per target']].forEach(function (p) {
      var d = aimEl('div'); d.appendChild(aimEl('dt', '', String(p[0]))); d.appendChild(aimEl('dd', '', p[1])); res.appendChild(d);
    });
    aimPanel(isBest && best ? 'New best!' : 'Time!', aim.hits >= 60 ? 'That is serious aim.' : 'Again? You only get better.', 'Play again', res);
  }

  function closeAim() {
    if (!aim) return;
    aim.running = false;
    music.stop();
    aim.box.remove();
    aim = null;
    root.classList.remove('aiming');
  }

  // Touch screens have no keyboard for the code, so tracing one full circle on the homepage dot, just
  // inside its edge (finger or mouse, either direction, starting on the dot), opens the game too. A
  // finger that strays a little outside the edge still counts. No hint anywhere.
  var circ = null;
  function circAngle(e) {
    var art = document.querySelector('.art'); if (!art) return null;
    var r = art.getBoundingClientRect(), R = r.width / 2;
    var dx = e.clientX - (r.left + R), dy = e.clientY - (r.top + R), d = Math.hypot(dx, dy);
    return d > R * 0.15 && d < R * 1.8 ? Math.atan2(dy, dx) : null;
  }
  document.addEventListener('pointerdown', function (e) {
    circ = null;
    if (aim || !e.target.closest || !e.target.closest('.art') || e.button > 0) return;
    circ = { id: e.pointerId, a: circAngle(e), turned: 0, t: performance.now() };
  });
  document.addEventListener('pointermove', function (e) {
    if (!circ || e.pointerId !== circ.id) return;
    var a = circAngle(e);
    if (a === null) return; // too close to the middle or too far out: skip, don't reset
    if (circ.a !== null) {
      var d = a - circ.a;
      if (d > Math.PI) d -= 2 * Math.PI; else if (d < -Math.PI) d += 2 * Math.PI;
      circ.turned += d;
    }
    circ.a = a;
    if (performance.now() - circ.t > 4000) { circ = null; return; }
    if (Math.abs(circ.turned) >= Math.PI * 1.9) {
      circ = null;
      release(); wasHold = true; // the drag is not a click on the dot
      closeHire(); openAim();
    }
  });
  // Quick taps in the game must not make an iPad zoom in, which it can do even with touch-action set.
  document.addEventListener('touchend', function (e) {
    if (aim && e.cancelable && e.target.closest && e.target.closest('.aim') && !e.target.closest('button')) e.preventDefault();
  }, { passive: false });
  // Tapping the code on the pixel art beside About (konami.js) opens it as well.
  document.addEventListener('aim:open', function () { closeHire(); openAim(); });
  function circEnd(e) { if (circ && e.pointerId === circ.id) circ = null; }
  // A touch that starts on the dot never scrolls or zooms the page, even when the finger leaves the
  // dot (touch-action: none on .art does this too, but older iPad Safari doesn't always honor it).
  var dotTouch = false;
  document.addEventListener('touchstart', function (e) { dotTouch = !!(e.target.closest && e.target.closest('.art')); }, { passive: true });
  document.addEventListener('touchmove', function (e) { if (dotTouch && e.cancelable) e.preventDefault(); }, { passive: false });
  document.addEventListener('touchend', function (e) { if (!e.touches.length) dotTouch = false; }, { passive: true });
  document.addEventListener('gesturestart', function (e) { if (dotTouch) e.preventDefault(); });
  document.addEventListener('pointerup', circEnd);
  document.addEventListener('pointercancel', circEnd);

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
    if (k === 'Escape') { closeHire(); closeAim(); return; }
    kPos = (k === konami[kPos]) ? kPos + 1 : (k === konami[0] ? 1 : 0);
    if (kPos === konami.length) { kPos = 0; if (aim) closeAim(); else { closeHire(); openAim(); } }
    if (aim) { if (k === 'm') setSound(!soundOn()); return; }
    if (k && k.length === 1) {
      typed = (typed + k).slice(-4);
      if (typed === 'hire') { typed = ''; showHire(); }
    }
  });

  /* ---- "other things": emoji for the things Avik does fall into the dot and fill it up ---- */
  var THINGS = [
    '\uD83D\uDC36', '\uD83D\uDC15', '\uD83D\uDC3E',               // dogs
    '\uD83E\uDD3A', '\uD83D\uDEF9', '\uD83E\uDD3F',               // fencing, skateboarding, scuba
    '\uD83E\uDE84', '\uD83C\uDFA9',                               // magic
    '\uD83C\uDFAE', '\uD83D\uDD79\uFE0F', '\uD83D\uDC7E',         // gaming
    '\uD83C\uDCCF', '\u2660\uFE0F',                               // playing cards (no heart, Avik 2026-12-22)
    '\uD83C\uDF78', '\uD83C\uDF79',                               // drinks (whiskey glass drawn here: the emoji looks odd on Windows)
    '\uD83C\uDF73', '\uD83D\uDD2A', '\uD83C\uDF5E', '\uD83E\uDD56',   // cooking, baking bread
    '\uD83D\uDD8B\uFE0F', '\uD83C\uDFA8',                         // art
    '\uD83D\uDDB1\uFE0F', '\uD83D\uDCBE',                         // computers
    '\uD83D\uDDBC\uFE0F',                                         // digital art
    '\uD83C\uDFAF',                                              // competitive shooting
    '\u2328\uFE0F', '\uD83D\uDD27',                               // custom keyboards
    '\uD83E\uDDF5', '\uD83E\uDEA1',                               // sewing
    '\uD83C\uDFCD\uFE0F', '\uD83D\uDD10',                         // motorcycles, lockpicking
    '\uD83E\uDDE9', '\uD83C\uDFB2', '\uD83E\uDDEA',               // puzzles, dice, experiments
    '\uD83E\uDD16', '\u2728',                                     // AI
    '\uD83E\uDEB7', '\uD83E\uDDD8', '\uD83C\uDF75'               // zen
  ];
  // Each letter of "other things" the mouse passes over drops one emoji into the dot. A few make a
  // small heap; keep going and the dot fills up, and after that new ones bounce off the top and
  // fall away. Some time after the last drop the
  // lot fades out (sooner when full). A tap or the keyboard fills the dot in one go.
  var pile = null, HOLD = 5000, HOLD_FULL = 2200;
  function getPile() {
    if (pile) return pile;
    var art = document.querySelector('.art');
    if (!art) return null;
    var layer = document.createElement('span');
    layer.className = 'emo'; layer.setAttribute('aria-hidden', 'true');
    art.appendChild(layer);
    var W = art.getBoundingClientRect().width;
    pile = { art: art, layer: layer, W: W, R: W / 2 * (146 / 150), c: W / 2, placed: [], area: 0, full: false, n: 0,
             order: THINGS.slice().sort(function () { return Math.random() - 0.5; }) };
    return pile;
  }
  // Where a piece comes to rest: drop it straight down at a few random spots and keep the lowest
  // landing, so the heap grows from the bottom of the circle. Null once nothing fits any more.
  function pileSpot(p) {
    var base = Math.max(22, p.W / 10.5), R = p.R, c = p.c;
    for (var t = 0; t < 6; t++) {
      var size = base * (t < 3 ? 0.85 + Math.random() * 0.45 : 0.8), r = size * 0.5, best = null;
      for (var k = 0; k < 14; k++) {
        var x = c + (Math.random() * 2 - 1) * (R - r);
        var y = c + Math.sqrt(Math.max(0, (R - r) * (R - r) - (x - c) * (x - c)));
        for (var j = 0; j < p.placed.length; j++) {
          var q = p.placed[j], dx = Math.abs(x - q.x), reach = (r + q.r) * 0.9;   // a little overlap packs tighter
          if (dx < reach) y = Math.min(y, q.y - Math.sqrt(reach * reach - dx * dx));
        }
        if (!best || y > best.y) best = { x: x, y: y, r: r, size: size };
      }
      var dxc = best.x - c, dyc = best.y - c;
      if (!(best.y < c && Math.sqrt(dxc * dxc + dyc * dyc) > R - r + 1)) return best;   // still inside the circle
    }
    // Nothing drops in cleanly any more: set pieces into the open gaps along the top of the heap,
    // lowest first, right up to the rim, so the dot ends up properly full.
    var sizes = [base * 0.9, base * 0.75, base * 0.62];
    for (var s = 0; s < sizes.length; s++) {
      var rr = sizes[s] * 0.5, low = null;
      for (var n = 0; n < 260; n++) {
        var a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * (R - rr * 0.8);
        var gx = c + Math.cos(a) * d, gy = c + Math.sin(a) * d, free = true;
        for (var m = 0; m < p.placed.length && free; m++) {
          var o = p.placed[m], lim = (rr + o.r) * 0.8;
          // Not free if it overlaps a piece, or if a piece sits above it in its path down:
          // a new one must never fall through emoji that are already there.
          if ((gx - o.x) * (gx - o.x) + (gy - o.y) * (gy - o.y) < lim * lim || (o.y < gy && Math.abs(gx - o.x) < lim)) free = false;
        }
        if (free && (!low || gy > low.y)) low = { x: gx, y: gy, r: rr, size: sizes[s] };
      }
      if (low) return low;
    }
    return null;
  }
  function pileBit(p, size) {
    var bit = document.createElement('i'), thing = p.order[p.n++ % p.order.length];   // every thing gets a turn
    bit.textContent = thing;
    bit.style.width = bit.style.height = size + 'px'; bit.style.fontSize = size * 0.86 + 'px';
    p.layer.appendChild(bit);
    return bit;
  }
  function dropThing() {
    var p = getPile();
    if (!p) return 0;
    var spot = p.full ? null : pileSpot(p);
    var fromTop = p.art.getBoundingClientRect().top + window.scrollY, tilt = Math.random() * 50 - 25, bit, dur;
    if (spot) {
      p.placed.push(spot); p.area += spot.r * spot.r;
      bit = pileBit(p, spot.size);
      bit.style.left = spot.x - spot.r + 'px'; bit.style.top = spot.y - spot.r + 'px';
      bit.style.transform = 'rotate(' + tilt + 'deg)';
      if (!calm && bit.animate) {
        var drop = spot.y + fromTop + spot.size + 40;
        dur = 520 + Math.sqrt(drop) * 14;
        bit.animate([
          { transform: 'translateY(' + -drop + 'px) rotate(' + (tilt + Math.random() * 240 - 120) + 'deg)', easing: 'cubic-bezier(.45,0,.9,.55)' },
          { transform: 'translateY(0) rotate(' + tilt + 'deg)', offset: 0.78, easing: 'ease-out' },
          { transform: 'translateY(' + -Math.min(10, spot.size * 0.3) + 'px) rotate(' + tilt + 'deg)', offset: 0.89, easing: 'ease-in' },
          { transform: 'translateY(0) rotate(' + tilt + 'deg)' }
        ], { duration: dur, fill: 'backwards' });
      }
    } else {
      // Full: this one lands on top of the heap, bounces and tumbles off one side.
      p.full = true;
      if (calm) { dur = 0; }
      else {
        var size = Math.max(22, p.W / 10.5), r = size / 2, x = p.c + (Math.random() * 2 - 1) * p.R * 0.6;
        var y = p.c - Math.sqrt(p.R * p.R - (x - p.c) * (x - p.c)) - r * 0.4;
        var side = x >= p.c ? 1 : -1, fall = y + fromTop + size + 40;
        bit = pileBit(p, size);
        bit.style.left = x - r + 'px'; bit.style.top = y - r + 'px';
        // One continuous flight under gravity, sampled into keyframes: fall, hit, bounce up and
        // sideways, and keep falling. Nothing eases to a stop, so it never hangs in the air.
        var g = 2600, t1 = Math.sqrt(2 * fall / g), vy = -Math.min(620, g * t1 * 0.32), vx = side * (130 + Math.random() * 230);
        var end = p.W * 1.5, t2 = (-vy + Math.sqrt(vy * vy + 2 * g * end)) / g, total = t1 + t2, spin = side * (200 + Math.random() * 260);
        var frames = [], steps = Math.ceil(total / 0.03);
        for (var f = 0; f <= steps; f++) {
          var t = total * f / steps, px = 0, py, rot = 0;
          if (t < t1) py = -fall + g * t * t / 2;
          else { var u = t - t1; px = vx * u; py = vy * u + g * u * u / 2; rot = spin * u; }
          frames.push({ transform: 'translate(' + px.toFixed(1) + 'px,' + py.toFixed(1) + 'px) rotate(' + rot.toFixed(1) + 'deg)', opacity: py > end * 0.55 ? Math.max(0, 1 - (py - end * 0.55) / (end * 0.45)).toFixed(2) : 1 });
        }
        dur = total * 1000;
        var a = bit.animate(frames, { duration: dur, easing: 'linear', fill: 'both' });
        (function (el) { a.onfinish = function () { el.remove(); }; })(bit);
      }
    }
    // Fade the lot away some time after the last drop.
    clearTimeout(p.timer);
    p.timer = setTimeout(function () {
      if (pile === p) pile = null;
      p.layer.classList.add('leaving');
      setTimeout(function () { p.layer.remove(); }, 800);
    }, (dur || 0) + (p.full ? HOLD_FULL : HOLD));
    return p.full;
  }
  var fillTimer = 0;
  function fillPile() {
    var art = document.querySelector('.art');
    if (!art) return;
    var box = art.getBoundingClientRect();
    if (box.top < 0 || box.bottom > window.innerHeight) art.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' });
    clearInterval(fillTimer);
    var left = 300;
    fillTimer = setInterval(function () { if (dropThing() || !--left) clearInterval(fillTimer); }, calm ? 0 : 45);
  }
  ready(function () {
    var b = document.querySelector('.thing');
    if (!b || b.querySelector('.tc')) return;
    var text = b.textContent, lastTc = null;
    b.setAttribute('aria-label', text);
    b.textContent = '';
    text.split('').forEach(function (ch) {
      var s = document.createElement('span');
      s.className = 'tc'; s.setAttribute('aria-hidden', 'true'); s.textContent = ch;
      b.appendChild(s);
    });
    b.addEventListener('pointerover', function (e) {
      if (e.pointerType === 'touch') return;
      var tc = e.target.closest && e.target.closest('.tc');
      if (!tc || tc === lastTc) return;
      lastTc = tc;
      if (show) missed++; else dropThing();
    });
    b.addEventListener('pointerleave', function () { lastTc = null; });
    // No hovering on a touch screen or from the keyboard: there one tap or Enter fills the dot.
    // Safari on iPad reports a tap's click as pointerType "mouse", so go by the press that started
    // it, and treat any screen that can't hover as touch.
    var pressType = '', canHover = window.matchMedia ? window.matchMedia('(hover: hover) and (pointer: fine)') : null;
    b.addEventListener('pointerdown', function (e) { pressType = e.pointerType || ''; });
    b.addEventListener('touchstart', function () { pressType = 'touch'; }, { passive: true });
    b.addEventListener('click', function (e) {
      var mouse = e.detail > 0 && (pressType || e.pointerType) === 'mouse' && (!canHover || canHover.matches);
      pressType = '';
      if (mouse) return;
      if (show) missed = Infinity; else fillPile();
    });
  });

  /* ---- "puppy": photos of Seven, played inside the dot ---- */
  // One entry per photo, in order: { src: 'seven/01.webp', alt: 'What the photo shows' }, plus an
  // optional focus: '40% 30%' to say which part stays in view when the photo is cropped to the circle.
  // An entry without src shows a paw print in its place. Photo files must have their metadata stripped.
  var SEVEN = [
    { src: 'seven/01.webp', alt: 'Seven as a small puppy, looking down from a blue sheet' },
    { src: 'seven/02.webp', alt: 'Seven as a puppy, looking up with an open mouth' },
    { src: 'seven/03.webp', alt: 'Seven sitting with one ear straight up, surrounded by torn cardboard' },
    { src: 'seven/04.webp', alt: 'Seven upside down with a wide open mouth' },
    { src: 'seven/05.webp', alt: 'Seven close up with a big smile' },
    { src: 'seven/06.webp', alt: 'Seven lying belly up, smiling' }
  ];
  var PAW = '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 46c13 0 25 15 25 27 0 9-7 12-13 11-5-1-8-2-12-2s-7 1-12 2c-6 1-13-2-13-11 0-12 12-27 25-27Z"/><ellipse cx="38" cy="27" rx="8" ry="12" transform="rotate(-8 38 27)"/><ellipse cx="62" cy="27" rx="8" ry="12" transform="rotate(8 62 27)"/><ellipse cx="19" cy="45" rx="7" ry="11" transform="rotate(-28 19 45)"/><ellipse cx="81" cy="45" rx="7" ry="11" transform="rotate(28 81 45)"/></svg>';
  // Plays through once, then the staircase comes back. While it plays, a click on the dot means "next
  // photo" and the dot's own tricks (colors, hold, circling) wait. "puppy" again or Escape stops it.
  // Emoji stay out of the photos: the ones "other things" would have dropped are counted in missed and
  // fall in once the staircase is back, so nobody loses the surprise by finding "puppy" first.
  var show = null, SHOW_HOLD = 3000, missed = 0, missedTimer = 0;
  function dropMissed() {
    clearInterval(missedTimer);
    if (show || !missed) return;
    if (missed === Infinity) { missed = 0; fillPile(); return; }
    missedTimer = setInterval(function () { if (show || !missed) { clearInterval(missedTimer); return; } missed--; dropThing(); }, 90);
  }
  // Emoji already in the dot fade away when the photos start.
  function clearPile() {
    clearInterval(fillTimer);
    var p = pile;
    if (!p) return;
    pile = null; clearTimeout(p.timer);
    p.layer.classList.add('leaving');
    setTimeout(function () { p.layer.remove(); }, 800);
  }
  function playSeven(word) {
    var art = document.querySelector('.art');
    if (!art) return;
    var box = art.getBoundingClientRect();
    if (box.top < 0 || box.bottom > window.innerHeight) art.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' });
    clearPile();
    var layer = document.createElement('span');
    layer.className = 'seven';
    art.appendChild(layer);
    show = { art: art, word: word, layer: layer, at: -1, timer: 0, slides: [], label: art.getAttribute('aria-label'), title: art.title };
    word.setAttribute('aria-pressed', 'true');
    art.title = 'Next photo';
    nextSeven();
  }
  function stopSeven() {
    var s = show;
    if (!s) return;
    show = null;
    clearTimeout(s.timer);
    s.word.setAttribute('aria-pressed', 'false');
    s.art.setAttribute('aria-label', s.label); s.art.title = s.title;
    s.layer.classList.add('leaving');
    setTimeout(function () { s.layer.remove(); dropMissed(); }, calm ? 0 : 600);
  }
  // Photos are made when first needed, so nothing downloads until someone clicks "puppy".
  function sevenSlide(s, i) {
    if (s.slides[i] || i >= SEVEN.length) return s.slides[i];
    var p = SEVEN[i], el;
    if (p.src) { el = document.createElement('img'); el.src = p.src; el.alt = ''; el.draggable = false; if (p.focus) el.style.objectPosition = p.focus; }
    else { el = document.createElement('span'); el.innerHTML = PAW; el.className = 'paw' + (i % 2 ? ' alt' : ''); el.firstChild.style.transform = 'rotate(' + (i * 47 % 60 - 30) + 'deg)'; }
    s.layer.appendChild(el);
    return (s.slides[i] = el);
  }
  function nextSeven() {
    var s = show, i = ++s.at;
    clearTimeout(s.timer);
    if (i >= SEVEN.length) { stopSeven(); return; }
    var el = sevenSlide(s, i);
    function reveal() {
      if (show !== s || s.at !== i) return;   // stopped or moved on while this one was loading
      void el.offsetWidth;                    // so a photo made just now still fades in
      el.classList.add('on');
      s.art.setAttribute('aria-label', SEVEN[i].alt + '. Next photo');
      sevenSlide(s, i + 1);                   // have the next one ready
      s.timer = setTimeout(nextSeven, SHOW_HOLD);
    }
    if (el.tagName !== 'IMG' || (el.complete && el.naturalWidth)) reveal();
    else {
      el.addEventListener('load', reveal);
      el.addEventListener('error', function () { if (show === s && s.at === i) nextSeven(); });
      if (el.complete) nextSeven();           // it already failed while waiting its turn
    }
  }
  ready(function () {
    var word = document.querySelector('.puppy'), art = document.querySelector('.art');
    if (!word || !art) return;
    word.addEventListener('click', function () { if (show) stopSeven(); else playSeven(word); });
    art.addEventListener('pointerdown', function (e) { if (show) e.stopPropagation(); });
    art.addEventListener('click', function (e) { if (show) { e.stopPropagation(); nextSeven(); } });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') stopSeven(); });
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
    var chars = [].slice.call(link.children), lastX = null;
    function knock(s) {
      if (calm || !s.animate || s.loose) return;   // a letter in the air finishes its flight first
      // Up or down, but never past the top of the page.
      var dx = (Math.random() - 0.5) * 50, dy = Math.random() < 0.5 ? -10 - Math.random() * 12 : 14 + Math.random() * 20, r = (Math.random() - 0.5) * 120;
      s.loose = true;
      s.animate([
        { transform: 'none' },
        { transform: 'translate(' + dx + 'px,' + dy + 'px) rotate(' + r + 'deg)', offset: 0.1, easing: 'cubic-bezier(.2,.8,.3,1)' },
        { transform: 'none' }
      ], { duration: 2400 }).onfinish = function () { s.loose = false; };
    }
    // Letters are found by their resting place, not by what is under the pointer, so one flying off (or
    // back) under a still mouse never sets itself off again.
    function knockBetween(x1, x2) {
      var lo = Math.min(x1, x2), hi = Math.max(x1, x2);
      chars.forEach(function (s) { if (s.offsetLeft <= hi && s.offsetLeft + s.offsetWidth > lo) knock(s); });
    }
    function restX(e) { return e.clientX - link.getBoundingClientRect().left + link.offsetLeft; }
    link.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      var r = link.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) { lastX = null; return; }
      var x = restX(e);
      if (lastX === null || x !== lastX) knockBetween(lastX === null ? x : lastX, x);   // a fast sweep skips no letters
      lastX = x;
    });
    link.addEventListener('pointerleave', function () { lastX = null; });
    link.addEventListener('click', function (e) {
      // On the homepage the name is for knocking letters, not for jumping to the top.
      if ((link.getAttribute('href') || '').charAt(0) === '#') e.preventDefault();
      if (e.detail === 0) chars.forEach(knock);    // Enter key: the whole name
    });
    // A tap knocks the whole name loose. It is handled when the finger lifts, not as a click: Safari on iPad
    // reports a tap's click as pointerType "mouse", and two quick taps would zoom the page. On the other
    // pages the name is a link home, so taps there are left alone.
    var touch = null;
    link.addEventListener('touchstart', function (e) {
      var t = e.changedTouches[0];
      touch = e.touches.length === 1 && (link.getAttribute('href') || '').charAt(0) === '#' ? { x: t.clientX, y: t.clientY } : null;
    }, { passive: true });
    link.addEventListener('touchend', function (e) {
      var t = e.changedTouches[0], from = touch; touch = null;
      if (!from || !e.cancelable || Math.hypot(t.clientX - from.x, t.clientY - from.y) > 14) return;
      e.preventDefault();
      chars.forEach(knock);
    }, { passive: false });
  });

  /* ---- The treasure chest in the footer: a list of the Easter eggs ---- */
  // [classes, name, how]. mouse/touch: only where that is how people get around; art-only: needs the
  // pixel art, so not on phones; no-art: only without it; sides-only: only where sides.js shows a backdrop; moves: off when the visitor asks for less motion. (Rules in styles.css.)
  // The motorcycle game's god mode is left out on purpose: it is a testing secret.
  var CODE_KEYS = '<span class="code">\u2191 \u2191 \u2193 \u2193 \u2190 \u2192 \u2190 \u2192 B A</span>';
  var EGGS = [
    ['', 'Colors', '<span class="mouse">Click</span><span class="touch">Tap</span> the big dot. After one round of set colors, it makes up new ones.'],
    ['', 'Boom', 'Press and hold the dot for about ten seconds. Don\u2019t let go.'],
    ['mouse art-only', 'Secret code', CODE_KEYS + '<br>Two ways in: type it, or click it on the pixel art beside About. The arcade joystick works too: hold it and pull. If the motorcycles are showing, you get Neon Lanes, a motorcycle game. If not, you get the aim trainer.'],
    ['mouse no-art', 'Secret code', 'Type ' + CODE_KEYS + ' for the aim trainer.'],
    ['touch art-only', 'Secret code', CODE_KEYS + '<br>Tap it on the pixel art beside About. The arcade joystick works too: hold it and pull. If the motorcycles are showing, you get Neon Lanes, a motorcycle game. If not, you get the aim trainer.'],
    ['', 'Aim trainer', '<span class="art-only">There\u2019s a shortcut, too. </span>Start on the big dot and <span class="mouse">drag</span><span class="touch">trace</span> one full circle just inside its edge.'],
    ['', 'Seven', '<span class="mouse">Click</span><span class="touch">Tap</span> \u201cpuppy\u201d in the intro for photos of my dog.'],
    ['mouse', 'Other things', 'Run your mouse back and forth over \u201cother things\u201d in the intro until the dot fills up.'],
    ['touch', 'Other things', 'Tap \u201cother things\u201d in the intro.'],
    ['moves', 'My name', '<span class="mouse">Run your mouse over</span><span class="touch">Tap</span> my name at the top of the page.'],
    ['sides-only', 'Backdrops', 'Press the little picture next to \u201cBackdrop\u201d at the top. There are five: dot hills, a globe, a staircase, my hobbies and some math.'],
    ['', 'Vibes', 'Press the music note next to \u201cVibes\u201d for a random song.<span class="sides-only moves"> The backdrop moves to the music, and each one does it differently.</span>'],
    ['', 'Radio call', 'On the Contact page, press Call three times. Then press Tune and call Agent 007 three times. The pictures do something when you press them, too. The man in the shadows has more to say if you keep calling, or if you call very late.'],
    ['', 'Radar', 'On the Contact page, press any empty spot to send out a radar wave. It lights up what you can press and shows what\u2019s hidden. Then stay out of the guard\u2019s sight. What you find can cut his vision, put him to sleep, send him the wrong way, hide you if you hold still, or bring in Seven. The cassette tapes tune the radio to somebody else\u2019s call.'],
    ['mouse', 'Hire', 'Type \u201chire\u201d.'],
    ['mouse', 'Console', 'There\u2019s a note in your browser\u2019s developer console.']
  ];
  ready(function () {
    var chest = document.querySelector('.chest'), box = null;
    if (!chest) return;
    if (!window.HTMLDialogElement) { chest.remove(); return; }
    function shut() { if (box && box.open) box.close(); }
    chest.setAttribute('aria-expanded', 'false');
    chest.addEventListener('click', function () {
      if (!box) {
        box = document.createElement('dialog');
        box.className = 'eggs'; box.setAttribute('aria-labelledby', 'eggs-title');
        box.innerHTML = '<div class="eggs-in"><div class="eggs-top"><h2 id="eggs-title">Easter eggs</h2><button class="eggs-x" type="button" aria-label="Close"><svg viewBox="0 0 18 18" aria-hidden="true"><path d="M2 2 16 16M16 2 2 16"/></svg></button></div><dl>' +
          EGGS.map(function (e) { return '<div class="' + e[0] + '"><dt>' + e[1] + '</dt><dd>' + e[2] + '</dd></div>'; }).join('') + '</dl></div>';
        document.body.appendChild(box);
        // The box's own padding is inside .eggs-in, so a click on the dialog itself is on the dark area around it.
        box.addEventListener('click', function (e) { if (e.target === box || e.target.closest('.eggs-x')) shut(); });
        box.addEventListener('close', function () { chest.setAttribute('aria-expanded', 'false'); });
        // Anyone who types a code while reading the list gets the real thing, not something hidden behind it.
        if (window.MutationObserver) new MutationObserver(function () { if (/\b(aiming|hiring)\b/.test(root.className)) shut(); }).observe(root, { attributes: true, attributeFilter: ['class'] });
      }
      chest.setAttribute('aria-expanded', 'true');
      var sides = document.querySelector('.sides-switch');
      box.classList.toggle('no-sides', !sides || sides.hidden);
      box.showModal();
      chestSound();
      box.scrollTop = 0;
    });
  });

  /* ---- Console hello ---- */
  try {
    console.log('%cHi, I\u2019m Avik.%c\nThanks for looking under the hood. I build AI systems and the data platforms around them.\nResume: https://avikbmohan.github.io/resume.html\nTry the Konami code on the homepage, or type \u201chire\u201d.',
      'font: 900 20px/1.4 "Archivo Black", sans-serif;', 'font: 13px/1.6 sans-serif;');
  } catch (e) {}
})();
