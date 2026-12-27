// While an update spreads over the host's machines, a page can ask for a file that isn't there yet. The "not found"
// carries the same "keep for a year" as the file itself (public/_headers), so the browser would never ask again.
// This asks again, past the browser's copy. If the page's own code was missing, the page then opens once more.
(() => {
  const waits = [1, 4, 15, 40]; // seconds
  let started = false, reopen = false;
  const repair = async (event) => {
    const { tagName, src } = event.target;
    if (event.type === 'error' && !src?.includes('/_astro/')) return; // some other error
    if (tagName === 'SCRIPT') reopen = true;
    if (started) return;
    started = true;
    for (const s of waits) {
      await new Promise((r) => setTimeout(r, s * 1000));
      // Browsers that don't tell the status leave it undefined: then every built file is asked for again.
      const files = performance.getEntriesByType('resource')
        .filter((r) => r.name.startsWith(location.origin + '/_astro/') && !(r.responseStatus < 400)).map((r) => r.name);
      const back = await Promise.all([...new Set(files)].map((f) => fetch(f, { cache: 'reload' }).then((r) => r.ok, () => false)));
      if (!back.length || back.includes(false)) continue;
      if (!reopen || history.state?.repaired) return;
      history.replaceState({ ...history.state, repaired: true }, ''); // once only, and forgotten when the tab moves on
      return location.reload();
    }
  };
  addEventListener('error', repair, true);
  addEventListener('vite:preloadError', repair);
})();
