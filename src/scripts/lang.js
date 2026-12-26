// The main address (/) opens in the visitor's own language: the one they last chose here, or else the first language
// of their phone or computer that the site speaks. /fr/ and /ar/ stay put, so a shared link opens as it was shared.
// It runs before anything is drawn (components/LangScript.astro), so nobody sees the English page flash by.
try {
  const store = localStorage, paths = { en: '/', fr: '/fr/', ar: '/ar/' };
  if (location.pathname === '/') {
    const lang = [store.getItem('ark-lang'), ...navigator.languages].map((l) => String(l).slice(0, 2)).find((l) => paths[l]);
    if (lang && lang !== 'en') location.replace(paths[lang] + location.search + location.hash);
  }
  const remember = (e) => {
    const link = e.target.closest('a[hreflang]');
    if (link) store.setItem('ark-lang', link.hreflang);
  };
  addEventListener('click', remember);
  addEventListener('auxclick', remember); // opened in a new tab
} catch { /* Storage is blocked. Without it a choice can't be kept, so nobody is moved: / stays in English. */ }
