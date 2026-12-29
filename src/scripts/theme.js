// Day or night, settled before anything is drawn (components/ThemeScript.astro), so that nobody sees the other one flash
// by: what the visitor chose with the moon button, or else what their phone or computer is set to. It follows the device
// while the page is open, and is looked up again when somebody comes back to a page they had left.
(() => {
  const dark = matchMedia('(prefers-color-scheme: dark)');
  const settle = () => {
    let own;
    try { own = localStorage.getItem('ark-theme'); } catch { /* Storage is blocked: the device decides. */ }
    document.documentElement.dataset.theme = own === 'dark' || own === 'light' ? own : dark.matches ? 'dark' : 'light';
  };
  settle();
  dark.addEventListener('change', settle);
  addEventListener('pageshow', (e) => { if (e.persisted) settle(); });
  // On an iPhone the colours behind the page have to be laid out differently (site.css, .under).
  if (CSS.supports('-webkit-touch-callout', 'none')) document.documentElement.classList.add('under');
})();
