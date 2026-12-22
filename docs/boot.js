// 在畫面出現之前，先套用使用者選的深淺色和字級，避免閃一下
(function () {
  var s = {};
  try { s = (JSON.parse(localStorage.getItem('plib:data')) || {}).set || {}; } catch (e) {}
  var dark = s.theme === 'dark' || ((!s.theme || s.theme === 'auto') && matchMedia('(prefers-color-scheme: dark)').matches);
  var r = document.documentElement;
  r.dataset.theme = dark ? 'dark' : 'light';
  r.style.setProperty('--fs', s.fs || 1);
  document.querySelector('meta[name=theme-color]').content = dark ? '#0E1A16' : '#E6EFE8';
})();
