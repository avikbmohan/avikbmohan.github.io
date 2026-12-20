/* Clicking the dot on the homepage moves the site to its next color theme (see styles.css).
   The choice holds while the visitor moves between pages in this tab; a new visit starts in white and red. */
(function () {
  var themes = ['', 'night', 'citrus', 'navy'];
  var root = document.documentElement;
  function apply(t) { if (t) root.setAttribute('data-theme', t); else root.removeAttribute('data-theme'); }
  try { var saved = sessionStorage.getItem('theme'); if (themes.indexOf(saved) > 0) apply(saved); } catch (e) {}
  document.addEventListener('click', function (e) {
    if (!e.target.closest || !e.target.closest('.art')) return;
    var next = themes[(themes.indexOf(root.getAttribute('data-theme') || '') + 1) % themes.length];
    apply(next);
    try { if (next) sessionStorage.setItem('theme', next); else sessionStorage.removeItem('theme'); } catch (e) {}
  });
})();
