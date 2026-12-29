// What moves on the project pages: the strips of the games, the windows of the websites, the phones of the apps on a touch
// screen. And the films of the games, with sound. On the home page: the pictures behind its doors. On the page of the
// experiments: the hands.

import { tint } from './tint';

const $ = <T extends Element = HTMLElement>(sel: string, scope: ParentNode) => scope.querySelector<T>(sel);
const $$ = <T extends Element = HTMLElement>(sel: string, scope: ParentNode) => [...scope.querySelectorAll<T>(sel)];

const box = $<HTMLDialogElement>('[data-film-box]', document);
const hovers = matchMedia('(hover: hover)').matches;
// Asked for little data or little motion: then nothing starts by itself, only when its button is pressed.
export const calm = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true
  || matchMedia('(prefers-reduced-motion: reduce)').matches;

export function start(page: HTMLElement) {
  // A finger can't point: there an app opens while it is in the middle of the screen.
  const middle = new IntersectionObserver((entries) => entries.forEach((e) => e.target.classList.toggle('open', e.isIntersecting)), { rootMargin: '-45% 0px' });
  for (const card of $$('.piece, .door', page)) {
    if ($('.strips', card)) strips(card);
    else if ($('.window', card)) pages(card);
    else if (card.matches('.door') || $('.view', card)) door(card);
    else if (!hovers) middle.observe(card);
  }
  // On an Android phone a press on the phones of an app opens Google Play, where the app is there.
  if (/Android/.test(navigator.userAgent)) $$<HTMLAnchorElement>('a[data-play]', page).forEach((a) => { a.href = a.dataset.play!; });
  if (box) films($$<HTMLAnchorElement>('[data-film]', page), box);
}

/* ---------- What moves by itself: only while it can be seen, never behind an open film, not once its button stopped it ---------- */

const moving: (() => void)[] = [];

function moves(card: HTMLElement, go: (on: boolean) => void) {
  const button = ($<HTMLButtonElement>('[data-pause]', card) ?? $<HTMLButtonElement>('[data-pause]', card.closest('section, main')!))!; // the doors share one
  let stopped = calm, seen = false;
  const run = () => {
    button.dataset.stopped = String(stopped);
    button.setAttribute('aria-label', stopped ? button.dataset.on! : button.dataset.off!);
    go(seen && !stopped && !box?.open && !document.hidden);
  };
  button.hidden = false;
  button.addEventListener('click', () => { stopped = !stopped; run(); });
  new IntersectionObserver(([e]) => { seen = e.intersectionRatio > 0.29; run(); }, { threshold: 0.3 }).observe(card);
  document.addEventListener('visibilitychange', run);
  moving.push(run);
}

/* ---------- A game: four strips. The open one plays its scene, then the next one opens ---------- */

function strips(card: HTMLElement) {
  const all = $$<HTMLButtonElement>('.strip', card), band = $('.strips', card)!, film = $<HTMLAnchorElement>('[data-film]', card)!;
  const clips = all.map((strip) => $<HTMLVideoElement>('video', strip)!);
  const asked = new Map<HTMLVideoElement, Promise<void>>();
  let at = 0, on = false, soon = 0, alone = -1e4; // `alone`: when a strip last opened by itself
  const next = () => (at + 1) % all.length;
  /** Each clip is fetched once. If that fails its still picture stays, and the next time it is asked for again. */
  const load = (clip: HTMLVideoElement) => {
    if (!asked.has(clip)) asked.set(clip, fetchFilm(clip.dataset.clip!).then((src) => { clip.src = src; }, () => { asked.delete(clip); }));
    return asked.get(clip)!;
  };
  const play = async () => {
    const clip = clips[at];
    if (!on) return clip.pause();
    await load(clip);
    if (!on || clip !== clips[at]) return;
    clip.play().then(() => load(clips[next()]), () => {}); // refused (an iPhone saving power): the still picture stays
  };
  const open = (i: number) => {
    if (i === at) return;
    clips[at].pause();
    clips[at].classList.remove('on');
    at = i;
    all.forEach((strip, n) => { strip.classList.toggle('open', n === at); strip.setAttribute('aria-pressed', String(n === at)); });
    clips[at].currentTime = 0;
    play();
  };
  all.forEach((strip, i) => {
    const clip = clips[i];
    clip.muted = true;
    clip.addEventListener('playing', () => clip.classList.add('on'));
    // While the pointer or the keyboard stays on the strips, the scene they chose plays again.
    clip.addEventListener('ended', () => {
      if ((hovers && band.matches(':hover')) || $(':focus-visible', band)) return void play();
      open(next());
      alone = performance.now();
    });
    // A moment's wait: a mouse on its way across the page opens nothing.
    strip.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') soon = window.setTimeout(open, 90, i); });
    strip.addEventListener('pointerleave', () => clearTimeout(soon));
    strip.addEventListener('focus', () => { if (strip.matches(':focus-visible')) open(i); });
    strip.addEventListener('click', () => {
      clearTimeout(soon);
      if (i !== at) open(i);
      else if (performance.now() - alone > 700) film.click(); // sooner than that, the finger was on its way to a closed strip
    });
  });
  moves(card, (now) => { on = now; play(); });
}

/* ---------- A door of the home page, or the hands: a short silent film that goes round. Or the phones that rise out of the bag ---------- */

function door(card: HTMLElement) {
  const clip = $<HTMLVideoElement>('video', card);
  if (!clip) return moves(card, (on) => card.classList.toggle('open', on));
  let on = false, asked = false;
  clip.muted = true;
  clip.addEventListener('playing', () => clip.classList.add('on'));
  moves(card, async (now) => {
    on = now;
    if (!on) return clip.pause();
    if (!asked) {
      asked = true;
      try { clip.src = await fetchClip(clip.dataset.clip!); } catch { asked = false; return; } // its still picture stays
    }
    if (on && clip.src) clip.play().catch(() => {}); // refused (an iPhone saving power): the still picture stays
  });
}

/* ---------- A website: its pages scroll by in a window (site.css), one after the other ---------- */

function pages(card: HTMLElement) {
  const all = $$('.page', card), pictures = all.map((page) => $<HTMLImageElement>('img', page)!), keys = $$<HTMLButtonElement>('[data-key]', card);
  let at = 0, want = 0, turn = 0, on = false, ready = false;
  let frame = 0, last = 0, time = 0, done = 0; // how long this page takes (ms), and how much of that is over (0 to 1)

  /** Puts the page where it is by now: a moment at its top, gently down, a moment at its foot. Moved by hand on every frame:
      a CSS animation runs on its own, and Safari then paints only the part of a tall picture that was in view at the start. */
  const place = () => {
    const share = Math.min(1, Math.max(0, ((done > 1 ? 2 - done : done) - 0.09) / 0.82));
    pictures[at].style.transform = `translateY(calc(${(0.5 - Math.cos(Math.PI * share) / 2).toFixed(5)} * (100cqh - 100%)))`;
    keys[at]?.style.setProperty('--done', done.toFixed(4));
  };
  const tick = (now: number) => {
    if (last) done += Math.min(100, now - last) / time; // after a hitch it goes on from where it was
    last = now;
    const next = all.length > 1 && done >= 1;
    done = next ? 1 : done % 2; // a site with one page goes back up, and down again
    place();
    if (next) show((at + 1) % all.length);
    else frame = requestAnimationFrame(tick);
  };
  const run = () => {
    cancelAnimationFrame(frame);
    if (!on || !ready) return;
    last = 0;
    time = 2200 + 3400 * (pictures[at].offsetHeight / all[at].offsetHeight - 1); // two seconds to look, and a little over three for each screenful
    frame = requestAnimationFrame(tick);
  };
  /** The picture of a page, fetched and unpacked before it is needed: otherwise an empty page would slide in. */
  const fetched = async (i: number) => {
    pictures[i].loading = 'eager';
    try { await pictures[i].decode(); return true; } catch { return false; }
  };
  const show = async (i: number) => {
    const mine = ++turn;
    want = i;
    keys.forEach((key, n) => key.setAttribute('aria-pressed', String(n === i)));
    ready = false;
    run();
    const here = await fetched(i);
    if (mine !== turn) return; // another page was asked for meanwhile
    if (i !== at) {
      all.forEach((page) => page.classList.remove('gone'));
      void card.offsetWidth; // now the page that comes waits at the side
      all[at].classList.replace('now', 'gone');
      all[i].classList.add('now');
      keys[at].style.removeProperty('--done');
      at = i;
      done = 0;
      place();
    }
    ready = here;
    run();
    if (on && all.length > 1) fetched((at + 1) % all.length);
  };
  keys.forEach((key, i) => key.addEventListener('click', () => show(i)));
  moves(card, (now) => {
    on = now;
    if (on && !ready) show(want);
    else run();
  });
}

/* ---------- The whole film, with sound, in a room of its own ---------- */

/** Safari plays a film only from a server that sends it in pieces, which Cloudflare doesn't do for these files.
    So it is fetched whole and played from memory. */
export async function fetchFilm(url: string, signal?: AbortSignal, progress?: (share: number) => void) {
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

/** A short silent film, fetched once however many places of a page show it: the logo and the doors share theirs. */
const clips = new Map<string, Promise<string>>();
export function fetchClip(url: string) {
  if (!clips.has(url)) clips.set(url, fetchFilm(url).catch((err) => { clips.delete(url); throw err; }));
  return clips.get(url)!;
}

function films(links: HTMLAnchorElement[], box: HTMLDialogElement) {
  const video = $<HTMLVideoElement>('video', box)!, status = $('[data-film-status]', box)!;
  const ready = new Map<string, string>(); // the films already here, by their address
  const others = () => moving.forEach((run) => run());
  let stop = new AbortController();

  const show = async (link: HTMLAnchorElement) => {
    const { signal } = (stop = new AbortController());
    box.setAttribute('aria-label', link.textContent!.trim());
    box.showModal();
    tint('#000');
    others();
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
    others();
  });
}
