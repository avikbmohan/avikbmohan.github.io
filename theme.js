/* Clicking the dot on the homepage moves the site to its next color theme (see styles.css).
   Two full rounds go through the four set themes; after that every click makes a random one.
   The choice holds while the visitor moves between pages in this tab; a new visit starts in white and red. */
(function () {
  var themes = ['', 'night', 'citrus', 'navy'];
  var keys = ['--bg', '--fg', '--muted', '--red', '--on-red', '--link', '--st0', '--st1', '--st2', '--code-bg'];
  var root = document.documentElement;
  var state = { clicks: 0, theme: '', vars: null };
  try { var saved = JSON.parse(sessionStorage.getItem('theme') || 'null'); if (saved) state = saved; } catch (e) {}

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

  function apply() {
    keys.forEach(function (k) { root.style.removeProperty(k); });
    if (state.vars) for (var k in state.vars) root.style.setProperty(k, state.vars[k]);
    if (state.theme) root.setAttribute('data-theme', state.theme); else root.removeAttribute('data-theme');
  }
  apply();

  document.addEventListener('click', function (e) {
    if (!e.target.closest || !e.target.closest('.art')) return;
    state.clicks++;
    if (state.clicks <= themes.length * 2) { state.theme = themes[state.clicks % themes.length]; state.vars = null; }
    else { state.theme = 'random'; state.vars = randomVars(); }
    apply();
    try { sessionStorage.setItem('theme', JSON.stringify(state)); } catch (e) {}
  });
})();
