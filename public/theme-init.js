// Sets the appearance switches on <html> before first paint (docs/foundations.md 3.8).
// One localStorage key per setting. Wrapped in try, because private mode can block storage.
(function () {
  var d = document.documentElement;
  var get = function (k, def) {
    try {
      return localStorage.getItem(k) ?? def;
    } catch (e) {
      return def;
    }
  };
  var t = get('theme', null);
  var dark = t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  d.dataset.theme = dark ? 'dark' : 'light';
  d.dataset.palette = get('palette', 'nightshade');
  var corners = get('corners', 'sharp');
  if (corners !== 'sharp') d.dataset.corners = corners;
  d.dataset.surface = get('surfaceStyle', 'soft');
  d.dataset.density = get('density', 'compact');
})();
