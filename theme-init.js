try {
  var m = localStorage.getItem('me_theme') || 'auto';
  var c = localStorage.getItem('me_accent') || 'teal';
  if (['purple', 'blue', 'emerald', 'crimson'].indexOf(m) >= 0) { c = m; m = 'dark'; }
  if (m === 'black') { c = 'mono'; m = 'dark'; }
  var th = m === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : m;
  document.documentElement.dataset.theme = th;
  document.documentElement.dataset.accent = c;
} catch (e) {}
