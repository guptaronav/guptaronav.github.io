// Loaded synchronously in <head> so the theme is set before first paint.
(function () {
  var KEY = 'theme';
  var root = document.documentElement;
  var stored = null;
  try { stored = localStorage.getItem(KEY); } catch (e) { /* storage blocked: follow system */ }
  var dark = stored ? stored === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
  root.classList.toggle('dark', dark);

  document.addEventListener('DOMContentLoaded', function () {
    var btn = document.querySelector('.theme-toggle');
    if (!btn) return;
    btn.setAttribute('aria-pressed', String(root.classList.contains('dark')));
    btn.addEventListener('click', function () {
      var next = !root.classList.contains('dark');
      root.classList.toggle('dark', next);
      btn.setAttribute('aria-pressed', String(next));
      try { localStorage.setItem(KEY, next ? 'dark' : 'light'); } catch (e) { /* not persisted */ }
    });
  });
})();
