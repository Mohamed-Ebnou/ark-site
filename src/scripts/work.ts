// 07 Our work: the film and the wheel. Loaded only when the chapter comes near.
// The wheel's turning and dragging come from the owner's K-world website (src/lib/motion there).

const root = document.documentElement;
const sign = root.dir === 'rtl' ? -1 : 1;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const $ = <T extends Element = HTMLElement>(sel: string, scope: ParentNode) => scope.querySelector<T>(sel)!;
const $$ = <T extends Element = HTMLElement>(sel: string, scope: ParentNode) => [...scope.querySelectorAll<T>(sel)];

export function start(section: HTMLElement) {
  film($('[data-film]', section));
  wheel($('[data-wheel]', section));
}

/* ---------- The film: a silent loop on the page, the whole of it with sound when asked ---------- */

/** Safari plays a film only from a server that sends it in pieces, which Cloudflare doesn't do for these files.
    So it is fetched whole and played from memory. */
async function fetchFilm(url: string, progress?: (share: number) => void) {
  const res = await fetch(url);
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

function film(el: HTMLElement) {
  const loop = $<HTMLVideoElement>('[data-loop]', el), full = $<HTMLVideoElement>('[data-full]', el);
  const box = $<HTMLDialogElement>('[data-film-box]', el), status = $('[data-film-status]', box);
  const pause = $<HTMLButtonElement>('[data-pause]', el);
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
  $$('[data-film-ask]', el).forEach((e) => (e.hidden = false)); // without this script there is no film to offer

  // The loop plays only while it can be seen. In text mode and with reduced motion CSS takes it off the page, so it
  // never comes into view, and never downloads.
  let seen = false, stopped = false, asked = false;
  const run = async () => {
    if (!seen || stopped || box.open || document.hidden) return loop.pause();
    if (!asked) {
      asked = true;
      try { loop.src = await fetchFilm(matchMedia('(max-width: 640px)').matches ? '/film/tall.mp4' : '/film/wide.mp4'); }
      catch { asked = false; return; } // the still picture stays; the next time it comes into view it tries again
      return run();
    }
    if (loop.src) loop.play().catch(() => {}); // refused (an iPhone saving power): the still picture stays
  };
  loop.muted = true;
  loop.addEventListener('playing', () => { loop.classList.add('on'); pause.hidden = false; });
  if (!saveData) new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); }, { rootMargin: '200px 0px' }).observe(loop);
  document.addEventListener('visibilitychange', run);
  pause.addEventListener('click', () => {
    stopped = !stopped;
    pause.dataset.stopped = String(stopped);
    pause.setAttribute('aria-label', stopped ? pause.dataset.on! : pause.dataset.off!);
    run();
  });

  let loading = false;
  $('[data-watch]', el).addEventListener('click', async () => {
    box.showModal();
    run();
    // Asked to play right inside the press: Safari then lets this same film play with sound once it has arrived.
    full.play().catch(() => {});
    if (loading || full.src) return;
    loading = true;
    const say = (share: number) => { status.textContent = box.dataset.loading!.replace('{n}', String(Math.round(share * 100))); };
    say(0);
    try {
      full.src = await fetchFilm('/film/full.mp4', say);
      status.textContent = '';
      if (box.open) full.play().catch(() => {}); // refused: its own play button is right there
    } catch {
      status.textContent = box.dataset.fail!;
    }
    loading = false;
  });
  $('[data-film-close]', box).addEventListener('click', () => box.close());
  box.addEventListener('click', (e) => { if (e.target === box) box.close(); }); // a press beside the film
  box.addEventListener('close', () => { full.pause(); run(); });
}

/* ---------- The wheel ---------- */

function wheel(el: HTMLElement) {
  const stage = $('[data-stage]', el), ring = $('[data-ring]', el), list = $('[data-list]', el);
  const entries = $$('li', list), groups = $$('[data-group]', el);
  const count = entries.length, ITEM = 8000, TURN = count * ITEM;
  const HOME = TURN * 200; // far from zero, so it can be turned backwards freely
  // The browser's own animation engine does the turning, so it stays smooth on modest phones.
  const turn = ring.animate([{ transform: 'rotateY(0deg)' }, { transform: `rotateY(${-360 * sign}deg)` }], { duration: TURN, iterations: Infinity });
  turn.pause();
  turn.currentTime = HOME;

  /* What is in front, and the words that go with it. */
  let front = 0;
  const place = () => Math.round((Number(turn.currentTime) - HOME) / ITEM); // counts on past a full turn, both ways
  const wrap = (i: number) => ((i % count) + count) % count;
  const show = () => {
    const now = wrap(place());
    if (now === front) return;
    front = now;
    entries.forEach((e, i) => e.classList.toggle('on', i === now));
    groups.forEach((g) => g.setAttribute('aria-pressed', String(g.dataset.group === entries[now].dataset.in)));
  };
  const set = (t: number) => { turn.currentTime = t; show(); };

  let raf = 0, goal: number | null = null; // where a glide under way will end
  const glide = (to: number, ms: number) => {
    cancelAnimationFrame(raf);
    if (calm.matches) { goal = null; return set(to); }
    const from = Number(turn.currentTime), t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - t0) / ms));
      set(from + (to - from) * (1 - (1 - p) ** 4));
      if (p < 1) raf = requestAnimationFrame(tick);
      else goal = null;
    };
    raf = requestAnimationFrame(tick);
  };
  const goTo = (i: number) => { goal = i; glide(HOME + i * ITEM, 900); };

  /* It turns by itself until the visitor takes hold of it: from then on it is theirs. */
  let seen = false, hover = false, focus = false, held = false, theirs = false, timer = 0;
  const update = () => {
    const want = seen && !hover && !focus && !held && !theirs && !document.hidden && !calm.matches;
    if (want === !!timer) return;
    if (want) { turn.play(); timer = window.setInterval(show, 200); }
    else { turn.pause(); clearInterval(timer); timer = 0; show(); }
  };
  const take = () => {
    if (!theirs) list.setAttribute('aria-live', 'polite'); // now a change is worth reading aloud
    theirs = true;
    update();
  };
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; update(); }, { threshold: 0.25 }).observe(stage);
  document.addEventListener('visibilitychange', update);
  calm.addEventListener('change', update);
  // Only a mouse that really moves counts: a card gliding under a resting mouse must not stop the wheel.
  el.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) { hover = true; update(); } });
  el.addEventListener('pointerleave', () => { hover = false; update(); });
  el.addEventListener('focusin', (e) => { focus = (e.target as Element).matches(':focus-visible'); update(); });
  el.addEventListener('focusout', () => { focus = false; update(); });

  /* Buttons, arrow keys, a press on a card. */
  const step = (by: number) => { take(); goTo((goal ?? place()) + by); };
  /** The short way round to card i. */
  const bring = (i: number) => { const d = wrap(i - (goal ?? place())); step(d > count / 2 ? d - count : d); };
  $$('[data-turn]', el).forEach((b) => b.addEventListener('click', () => step(Number(b.dataset.turn))));
  groups.forEach((g) => g.addEventListener('click', () => bring(entries.findIndex((e) => e.dataset.in === g.dataset.group))));
  stage.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    step((e.key === 'ArrowRight' ? 1 : -1) * sign);
  });
  stage.addEventListener('click', (e) => {
    const card = (e.target as Element).closest<HTMLElement>('[data-card]');
    if (!card) return;
    const i = Number(card.dataset.card);
    if (i === front) entries[i].querySelector('a')?.click();
    else bring(i);
  });

  /* Dragging, sideways only: `touch-action: pan-y` leaves up and down to the page. */
  const DEG = 0.3; // degrees per pixel
  const time = (px: number) => ((px * sign * DEG) / 360) * TURN;
  let id = -1, x0 = 0, y0 = 0, x = 0, at = 0, speed = 0, from = 0, on = false;
  stage.addEventListener('pointerdown', (e) => {
    if (e.button || !e.isPrimary) return;
    id = e.pointerId; x0 = x = e.clientX; y0 = e.clientY; at = e.timeStamp; speed = 0; on = false;
    held = true;
    update();
  });
  stage.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return;
    if (!on) {
      if (Math.abs(e.clientX - x0) < 6) { if (Math.abs(e.clientY - y0) > 12) id = -1; return; }
      on = true;
      x0 = e.clientX;
      stage.setPointerCapture(id);
      take();
      cancelAnimationFrame(raf);
      goal = null;
      from = Number(turn.currentTime);
    }
    const dt = e.timeStamp - at;
    if (dt > 0) speed = speed * 0.5 + ((e.clientX - x) / dt) * 0.5;
    x = e.clientX; at = e.timeStamp;
    set(from - time(x - x0));
  });
  const drop = (e: PointerEvent) => {
    held = false;
    update();
    if (e.pointerId !== id) return;
    id = -1;
    if (!on) return;
    on = false;
    const rest = Number(turn.currentTime) - (e.timeStamp - at > 90 ? 0 : time(speed * 260));
    goTo(Math.round((rest - HOME) / ITEM));
    // The click that follows a drag must not count as a press on a card.
    const block = (c: Event) => c.stopImmediatePropagation();
    stage.addEventListener('click', block, { capture: true, once: true });
    setTimeout(() => stage.removeEventListener('click', block, true), 60);
  };
  addEventListener('pointerup', drop);
  addEventListener('pointercancel', drop);
}
