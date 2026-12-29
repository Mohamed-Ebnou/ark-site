// The project pages: the fans on a touch screen, and the films of the games.

const $ = <T extends Element = HTMLElement>(sel: string, scope: ParentNode) => scope.querySelector<T>(sel);
const $$ = <T extends Element = HTMLElement>(sel: string, scope: ParentNode) => [...scope.querySelectorAll<T>(sel)];

export function start(page: HTMLElement) {
  const cards = $$('.piece', page);
  // A finger can't point: there a card opens its fan while it is in the middle of the screen.
  if (matchMedia('(hover: none)').matches) {
    const middle = new IntersectionObserver((entries) => entries.forEach((e) => e.target.classList.toggle('open', e.isIntersecting)), { rootMargin: '-45% 0px' });
    cards.forEach((card) => middle.observe(card));
  }
  const box = $<HTMLDialogElement>('[data-film-box]', document);
  if (!box) return;
  const loops = cards.map((card) => loop(card, box)).filter((run) => run !== undefined);
  films($$<HTMLAnchorElement>('[data-film]', page), box, () => loops.forEach((run) => run()));
}

/** Safari plays a film only from a server that sends it in pieces, which Cloudflare doesn't do for these files.
    So it is fetched whole and played from memory. */
async function fetchFilm(url: string, signal?: AbortSignal, progress?: (share: number) => void) {
  const res = await fetch(url, { signal });
  if (!res.ok || !res.body) throw new Error(`${url}: ${res.status}`);
  const total = Number(res.headers.get('content-length')), parts: BlobPart[] = [];
  let got = 0;
  for (const reader = res.body.getReader(); ;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    got += value.length;
    if (total) progress?.(Math.min(1, got / total));
  }
  return URL.createObjectURL(new Blob(parts, { type: 'video/mp4' }));
}

/* ---------- On the card: a silent piece of the film, over and over, while it can be seen ---------- */

function loop(card: HTMLElement, box: HTMLDialogElement) {
  const video = $<HTMLVideoElement>('[data-loop]', card), pause = $<HTMLButtonElement>('[data-pause]', card);
  if (!video || !pause) return;
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
  // Asked for little data or little motion: then it starts only when its button is pressed.
  let stopped = saveData || matchMedia('(prefers-reduced-motion: reduce)').matches;
  let seen = false, asked = false;
  const label = () => {
    pause.dataset.stopped = String(stopped);
    pause.setAttribute('aria-label', stopped ? pause.dataset.on! : pause.dataset.off!);
  };
  const run = async (): Promise<void> => {
    if (!seen || stopped || box.open || document.hidden) return video.pause();
    if (!asked) {
      asked = true;
      try { video.src = await fetchFilm(video.dataset.loop!); }
      catch { asked = false; return; } // the still picture stays; the next time it comes into view it tries again
      return run();
    }
    if (video.src) video.play().catch(() => {}); // refused (an iPhone saving power): the still picture stays
  };
  label();
  pause.hidden = !stopped;
  video.muted = true;
  video.addEventListener('playing', () => { video.classList.add('on'); pause.hidden = false; });
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); }, { rootMargin: '200px 0px' }).observe(card);
  document.addEventListener('visibilitychange', run);
  pause.addEventListener('click', () => { stopped = !stopped; label(); run(); });
  return run;
}

/* ---------- The whole film, with sound, in a room of its own ---------- */

function films(links: HTMLAnchorElement[], box: HTMLDialogElement, loops: () => void) {
  const video = $<HTMLVideoElement>('video', box)!, status = $('[data-film-status]', box)!;
  const ready = new Map<string, string>(); // the films already here, by their address
  let stop = new AbortController();

  const show = async (link: HTMLAnchorElement) => {
    const { signal } = (stop = new AbortController());
    box.setAttribute('aria-label', link.textContent!.trim());
    box.showModal();
    loops();
    const here = ready.get(link.href);
    if (here) video.src = here;
    else {
      video.removeAttribute('src');
      video.load(); // without this the film before it would stay in the player until this one is here
    }
    // Asked to play right inside the press: Safari then lets this same player start with sound once the film is here.
    video.play().catch(() => {});
    if (here) return;
    const say = (share: number) => { status.textContent = box.dataset.loading!.replace('{n}', String(Math.round(share * 100))); };
    say(0);
    try {
      const film = await fetchFilm(link.href, signal, say);
      ready.set(link.href, film);
      status.textContent = '';
      video.src = film;
      video.play().catch(() => {}); // refused: its own play button is right there
    } catch {
      if (!signal.aborted) status.textContent = box.dataset.fail!;
    }
  };
  for (const link of links) link.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // asked for a tab of its own: there the plain file plays
    e.preventDefault();
    show(link);
  });
  $('[data-film-close]', box)!.addEventListener('click', () => box.close());
  box.addEventListener('click', (e) => { if (e.target === box) box.close(); }); // a press beside the film
  box.addEventListener('close', () => {
    stop.abort(); // closed before it was here: the rest is not downloaded
    status.textContent = '';
    video.pause();
    loops();
  });
}
