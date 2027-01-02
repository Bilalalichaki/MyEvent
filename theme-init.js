try {
  var m = localStorage.getItem('me_theme') || 'auto';
  var c = localStorage.getItem('me_accent') || 'mono';
  if (['mono', 'teal', 'blue', 'purple', 'emerald', 'crimson', 'amber'].indexOf(c) < 0) c = 'mono';
  if (['purple', 'blue', 'emerald', 'crimson'].indexOf(m) >= 0) { m = 'dark'; }
  if (m === 'black') { m = 'jet'; }
  var th = m === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : m;
  document.documentElement.dataset.theme = th;
  document.documentElement.dataset.accent = c;
} catch (e) {}
