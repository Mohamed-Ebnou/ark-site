// The home page. Its logo is a window onto the real things: picture, headline and colours change together, from this one
// place, so that they can't drift apart. Then the words of "What we want", which light up one after the other, and the phone
// of "How we work", on which a message becomes a drawing and the drawing an app.
import { calm, fetchClip } from './projects';

const $ = <T extends Element = HTMLElement>(sel: string, scope: ParentNode = document) => scope.querySelector<T>(sel);
const $$ = <T extends Element = HTMLElement>(sel: string, scope: ParentNode = document) => [...scope.querySelectorAll<T>(sel)];
const clamp = (n: number) => Math.min(1, Math.max(0, n));

const EACH = 4200; // how long one picture stays, in ms

/** Something in the window: `ready` fetches it, `start` puts it at its beginning, `move` follows its time (ms). */
type Show = { ready(): Promise<unknown>; start(): void; move(time: number): void; rest(): void };

function filmShow(el: HTMLElement): Show {
  const clip = $<HTMLVideoElement>('video', el)!;
  let asked: Promise<void> | undefined;
  clip.muted = true;
  clip.addEventListener('playing', () => clip.classList.add('on'));
  return {
    // If it can't be fetched, its still picture stays.
    ready: () => (asked ??= fetchClip(clip.dataset.clip!).then((src) => { clip.src = src; }).catch(() => { asked = undefined; })),
    start() { if (clip.src) clip.currentTime = 0; },
    move() { if (clip.paused && clip.src) clip.play().catch(() => {}); },
    rest: () => clip.pause(),
  };
}

/** Tall pictures that travel: one page of a website, or columns of screens, every other one on its way down. By hand and not
    with a CSS animation, which Safari paints only where the picture was in view at the start. */
function tallShow(el: HTMLElement): Show {
  const columns = $$('.columns > div', el), all = columns.length ? columns : [$('img', el)!];
  const pictures = $$<HTMLImageElement>('img', el);
  let ways: number[] = [];
  const place = (time: number) => all.forEach((part, i) => {
    const done = clamp((time + 200) / (EACH + 1100)), share = i % 2 ? 1 - done : done;
    part.style.transform = `translateY(${(-ways[i] * share).toFixed(2)}px)`;
  });
  return {
    ready: () => Promise.all(pictures.map((picture) => { picture.loading = 'eager'; return picture.decode().catch(() => {}); })),
    start() {
      ways = all.map((part) => Math.max(0, Math.min(part.offsetHeight - el.offsetHeight, el.offsetHeight * (columns.length ? 0.7 : 0.9))));
      place(0);
    },
    move: place,
    rest() {},
  };
}

export function start(front: HTMLElement) {
  const window_ = $<HTMLAnchorElement>('.front-window', front)!, button = $<HTMLButtonElement>('[data-pause]', front)!;
  const views = $$('.show', window_), lines = $$('.turns > span', front);
  const shows = views.map((view) => ($('video', view) ? filmShow(view) : tallShow(view)));
  const ready = views.map(() => false);
  let at = 0, time = 0, last = 0, frame = 0, stopped = calm, seen = false, held = false;

  /** Fetches this one and then the next: whoever scrolls on doesn't pay for the rest. */
  const fetchNext = async () => {
    for (const i of [at, (at + 1) % views.length]) {
      if (ready[i]) continue;
      views[i].classList.add('ready');
      await shows[i].ready();
      ready[i] = true;
      if (i === at) shows[i].start();
    }
  };
  const show = (i: number) => {
    const before = at;
    at = i;
    time = 0;
    shows[i].start();
    shows[i].move(0);
    views.forEach((view, n) => { view.classList.toggle('now', n === i); view.classList.toggle('gone', n === before); });
    lines.forEach((line, n) => { line.classList.toggle('now', n === i); line.classList.toggle('gone', n === before); });
    window_.href = views[i].dataset.href!;
    front.dataset.colours = views[i].dataset.colours!;
    setTimeout(() => { if (at !== before) shows[before].rest(); }, 900); // it is still seen while the next one comes
    fetchNext();
  };
  const tick = (now: number) => {
    // While it is pointed at, the picture goes on but doesn't change: only its time stands still.
    if (last && ready[at]) time += held && time > EACH * 0.8 ? 0 : Math.min(100, now - last);
    last = now;
    if (ready[at]) shows[at].move(time);
    const next = (at + 1) % views.length;
    if (time >= EACH && ready[next] && !held) show(next);
    frame = requestAnimationFrame(tick);
  };
  const run = () => {
    button.dataset.stopped = String(stopped);
    button.setAttribute('aria-label', stopped ? button.dataset.on! : button.dataset.off!);
    cancelAnimationFrame(frame);
    last = 0;
    if (seen && !stopped && !document.hidden) {
      fetchNext();
      frame = requestAnimationFrame(tick);
    } else shows[at].rest();
  };
  window_.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') held = true; });
  window_.addEventListener('pointerleave', () => { held = false; });
  button.hidden = false;
  button.addEventListener('click', () => { stopped = !stopped; run(); });
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); }, { threshold: 0.1 }).observe(window_);
  document.addEventListener('visibilitychange', run);

  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) scrolled();
}

/** What follows the scrolling: never back again for the words, both ways for the phone. */
function scrolled() {
  const text = $('[data-lit]'), words = text ? $$('span', text) : [];
  const steps = $('[data-steps]'), track = steps && $('.steps', steps)!, items = track ? $$('li', track) : [];
  let lit = 0, queued = false;
  text?.classList.add('waiting');
  const follow = () => {
    queued = false;
    if (text && lit < words.length) {
      const r = text.getBoundingClientRect();
      // From when its first line is well in view until its last line has come up to the middle.
      const done = clamp((innerHeight * 0.82 - r.top) / (r.height + innerHeight * 0.27));
      for (const count = Math.round(done * words.length); lit < count; lit++) words[lit].classList.add('lit');
    }
    if (steps && track) {
      const r = steps.getBoundingClientRect(), done = clamp((innerHeight * 0.35 - r.top) / (r.height - innerHeight * 0.65));
      const step = done < 0.24 ? 0 : done < 0.68 ? 1 : 2;
      items.forEach((item, i) => item.classList.toggle('now', i === step));
      track.style.setProperty('--said', String(done > 0.03 ? 1 : 0));
      track.style.setProperty('--paper', clamp((done - 0.2) / 0.06).toFixed(3));
      track.style.setProperty('--drawn', clamp((done - 0.25) / 0.36).toFixed(4));
      track.style.setProperty('--built', clamp((done - 0.66) / 0.22).toFixed(4));
    }
  };
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(follow); } }, { passive: true });
  addEventListener('resize', follow);
  follow();
}
