// Loaded synchronously in <head> so the theme is set before first paint.
(function () {
  var KEY = 'theme';
  var root = document.documentElement;
  var stored = null;
  try { stored = localStorage.getItem(KEY); } catch (e) { /* storage blocked: follow system */ }
  root.classList.toggle('dark', stored ? stored === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches);

  document.addEventListener('DOMContentLoaded', function () {
    var btn = document.querySelector('.theme-toggle');
    if (!btn) return;
    btn.setAttribute('aria-pressed', String(root.classList.contains('dark')));

    function apply() {
      var next = !root.classList.contains('dark');
      root.classList.toggle('dark', next);
      btn.setAttribute('aria-pressed', String(next));
      try { localStorage.setItem(KEY, next ? 'dark' : 'light'); } catch (e) { /* not persisted */ }
    }

    btn.addEventListener('click', function () {
      var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      // The new theme is revealed by a circle growing from the button. Browsers
      // without View Transitions just switch, which is the old behaviour.
      if (calm || !document.startViewTransition) return apply();

      var r = btn.getBoundingClientRect();
      var x = r.left + r.width / 2;
      var y = r.top + r.height / 2;
      // Far corner distance, so the circle always covers the viewport.
      var end = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      root.style.setProperty('--reveal-x', x + 'px');
      root.style.setProperty('--reveal-y', y + 'px');
      root.style.setProperty('--reveal-r', end + 'px');

      document.startViewTransition(apply).ready.then(function () {
        root.animate(
          { clipPath: ['circle(0px at ' + x + 'px ' + y + 'px)',
                       'circle(' + end + 'px at ' + x + 'px ' + y + 'px)'] },
          { duration: 520, easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
            pseudoElement: '::view-transition-new(root)' }
        );
      });
    });
  });
})();
