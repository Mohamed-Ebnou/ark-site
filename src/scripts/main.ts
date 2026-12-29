import { state, update, bus, anyLight, ROOMS, type Room } from './home';
import { startLedger } from './ledger';
import { refresh } from './tint';

const root = document.documentElement;
const fill = (tpl: string, v: Record<string, string | number>) => tpl.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ''));
const $ = <T extends Element = HTMLElement>(sel: string, scope: ParentNode = document) => scope.querySelector<T>(sel);
const $$ = <T extends Element = HTMLElement>(sel: string, scope: ParentNode = document) => [...scope.querySelectorAll<T>(sel)];

startLedger();

// Until 29 December 2026 the smart home was the home page. Old links to its chapters go to where they are now.
const old = location.hash.slice(1);
if ($('.doors') && old) {
  const base = location.pathname.replace(/[^/]*$/, '');
  if (old === 'cinema') location.replace(`${base}apps/#tasufra`);
  else if (old === 'play') location.replace(`${base}games/#play`);
  else if (/^(rented|yours|connected|offline|control|setup|reuse|dawn|start)$/.test(old)) location.replace(`${base}smart-home/#${old}`);
}

/* ---------- The 3D, or a plain page where the browser can't draw it ---------- */

// The full layout lives inside @media (scripting: enabled). Browsers too old to know that query keep the plain page,
// so they never start a 3D stage that nobody could see.
const canvas = $<HTMLCanvasElement>('#stage'); // only the smart home has one
const canDraw = matchMedia('(scripting: enabled)').matches && (() => {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
})();
const plain = () => { root.dataset.plain = ''; };
let stage: { stop(): void } | null = null;

async function startStage() {
  try {
    // The opening scene, fetched beside the engine instead of after it.
    import('./gl/night').catch(() => {});
    stage = await (await import('./gl/stage')).startStage();
  } catch (err) {
    console.warn('The 3D is not available, so this is the plain page', err);
    plain();
  }
}
if (canvas) {
  if (canDraw) startStage();
  else plain();
  // Phones take the graphics away from a tab left in the background. What was only on the graphics chip (the light the
  // metal reflects, the shadows) is gone when they come back, so the stage starts afresh.
  canvas.addEventListener('webglcontextrestored', () => { if (stage) { stage.stop(); stage = null; startStage(); } });
}

/* ---------- Day or night: settled before the page is drawn (scripts/theme.js), and changed here ---------- */

const themeButtons = $$<HTMLButtonElement>('[data-theme-toggle], [data-choose]'); // the header's, and the two in the menu
const showTheme = () => {
  for (const b of themeButtons) b.setAttribute('aria-pressed', String(root.dataset.theme === (b.dataset.choose ?? 'dark')));
};
for (const b of themeButtons) b.addEventListener('click', () => {
  const theme = b.dataset.choose ?? (root.dataset.theme === 'dark' ? 'light' : 'dark');
  root.dataset.theme = theme;
  // Kept on this device only, and only if it differs from what the device itself says: else the site follows it again.
  const device = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  try {
    if (theme === device) localStorage.removeItem('ark-theme');
    else localStorage.setItem('ark-theme', theme);
  } catch { /* storage is blocked: for this page only */ }
});
new MutationObserver(showTheme).observe(root, { attributeFilter: ['data-theme'] });
showTheme();

/* ---------- Header: steps aside while reading down, returns on the way up; its two lists; the way back up ---------- */

const bar = $('.bar')!, menus = $$<HTMLDetailsElement>('.menu', bar), toTop = $('[data-to-top]')!;
const phones = $<HTMLDetailsElement>('.phones', bar)!, sheet = $('.sheet', phones)!;
const shut = (except?: Element | null) => menus.forEach((m) => { if (m.open && m !== except) (m === phones ? closed() : (m.open = false)); });
let lastY = scrollY, rest = 0, back = false;
const moved = () => {
  const y = scrollY;
  if (Math.abs(y - lastY) >= 6) back = y < lastY;
  // On a phone the way to the top would lie on the words, so there it waits until somebody turns back or nears the end.
  const free = innerWidth >= 900 || back || y + 2 * innerHeight > document.body.scrollHeight;
  toTop.classList.toggle('on', y > 3 * innerHeight && free);
  // Once scrolling stops, the header comes back, so its buttons are always within reach.
  clearTimeout(rest);
  rest = window.setTimeout(() => bar.classList.remove('is-hidden'), 1200);
  if (Math.abs(y - lastY) < 6) return;
  shut();
  bar.classList.toggle('is-hidden', !back && y > 160);
  lastY = y;
};
addEventListener('scroll', moved, { passive: true });
moved();
new IntersectionObserver(([e]) => toTop.classList.toggle('lift', e.isIntersecting)).observe($('.giant')!);
document.addEventListener('pointerdown', (e) => shut((e.target as Element).closest('.menu')));
document.addEventListener('keydown', (e) => {
  const open = e.key === 'Escape' && menus.find((m) => m.open);
  if (!open) return;
  if (open === phones) fold();
  else open.open = false;
  $('summary', open)!.focus();
});
addEventListener('pagehide', () => shut()); // so that coming back finds the page as it was, not a list lying open

// The menu of a phone fills the screen. The page behind it holds still meanwhile, and can't be reached.
const cover = (on: boolean) => {
  root.classList.toggle('in-menu', on);
  $$('body > :not(.bar)').forEach((el) => { el.inert = on; });
};
let flowing = false;
const unfold = () => {
  phones.open = true;
  bar.classList.add('open');
  cover(true);
  if (flowing) return;
  flowing = true;
  import('./flow').then((m) => m.start($<HTMLCanvasElement>('canvas', sheet)!, [sheet]));
};
const closed = () => {
  phones.open = false;
  phones.classList.remove('shutting');
  bar.classList.remove('open');
  cover(false);
  refresh();
};
/** Shuts it the way it opened: its colours go back into the button. */
async function fold() {
  cover(false);
  bar.classList.remove('open');
  phones.classList.add('shutting');
  await Promise.allSettled(sheet.getAnimations().filter((a) => a instanceof CSSAnimation).map((a) => a.finished));
  if (phones.matches('.shutting')) closed();
}
$('summary', phones)!.addEventListener('click', (e) => {
  e.preventDefault();
  if (phones.open) fold();
  else unfold();
});
matchMedia('(max-width: 1000px)').addEventListener('change', () => shut()); // the phone was turned, and now has room for the tabs
// A name that is touched, pointed at or reached with the keyboard gives the colours of its page.
const ownColours = sheet.dataset.colours!;
for (const type of ['pointerover', 'focusin']) sheet.addEventListener(type, (e) => {
  sheet.dataset.colours = (e.target as Element).closest<HTMLElement>('a[data-colours]')?.dataset.colours ?? ownColours;
});
sheet.addEventListener('click', (e) => {
  if (!(e.target as Element).closest('[aria-current]')) return;
  e.preventDefault(); // this very page: it only has to come back
  fold();
  scrollTo(0, 0);
});

/* ---------- 01: the receipt prints as it scrolls in, and drops away as it leaves ---------- */

const receipt = $('[data-receipt]');
if (receipt && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  let queued = false;
  const print = () => {
    queued = false;
    const r = receipt.getBoundingClientRect();
    const mid = (innerHeight / 2 - r.top) / r.height; // 0 as the step's top passes mid-screen, 1 at its bottom
    receipt.style.setProperty('--p', String(Math.min(1, Math.max(0, (mid + 0.35) / 0.55))));
    receipt.style.setProperty('--out', String(Math.min(1, Math.max(0, (mid - 0.78) / 0.3))));
  };
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(print); } }, { passive: true });
  print();
}

/* ---------- Focus pull: text comes into focus once it is on screen ---------- */

const focus = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); focus.unobserve(e.target); }
  // The first call reports everything at once. Only then may the rest wait out of focus (`rv`): what is already on
  // screen never flickers, and if this script fails before here, all the text simply stays visible.
  root.classList.add('rv');
}, { rootMargin: '0px 0px -3% 0px' });
$$('.w, .reveal').forEach((el) => focus.observe(el));

/* ---------- Hero: the changing line rests while it is out of sight ---------- */

const turns = $('.turns'), front = $('[data-front]');
if (turns && !front) new IntersectionObserver(([e]) => turns.classList.toggle('rest', !e.isIntersecting)).observe(turns);

/* ---------- Chapter rail ---------- */

const railLinks = $$<HTMLAnchorElement>('[data-rail]');
if (railLinks.length) {
  const rail = new IntersectionObserver(
    (entries) => entries.forEach((e) => {
      if (e.isIntersecting) railLinks.forEach((a) => a.classList.toggle('on', a.dataset.rail === e.target.id));
    }),
    { rootMargin: '-50% 0px -50% 0px' },
  );
  railLinks.forEach((a) => { const s = document.getElementById(a.dataset.rail!); if (s) rail.observe(s); });
  // Past the last chapter (dawn, start, footer) the rail steps aside: no link is current there.
  ['dawn', 'start'].forEach((id) => { const s = document.getElementById(id); if (s) rail.observe(s); });
}

/* ---------- 04 Offline: cut the cloud ---------- */

const demo = $('[data-demo]');
if (demo) {
  const lights = $<HTMLButtonElement>('[data-lights]', demo)!;
  const cut = $<HTMLButtonElement>('[data-cut]', demo)!;
  const status = $('[data-status]', demo)!;
  const say = (text: string, tone = '') => { status.textContent = text; status.dataset.tone = tone; };
  const setAll = (on: boolean) => update((s) => ROOMS.forEach((r) => (s.lights[r] = on)));
  let trip = 0;

  lights.addEventListener('click', (e) => {
    const target = !anyLight();
    if (state.cloud) {
      // shortcut: a fixed 0.7–1.3 s round trip stands in for a distant server; labelled "simulated" on screen.
      const ms = Math.round(700 + Math.random() * 600);
      lights.disabled = true;
      say(demo.dataset.waiting + '…');
      bus.dispatchEvent(new CustomEvent('cloud-trip', { detail: ms }));
      trip = window.setTimeout(() => {
        setAll(target);
        lights.disabled = false;
        say(fill(demo.dataset.cloud!, { ms }));
      }, ms);
    } else {
      setAll(target);
      // Measured: from the tap to the next painted frame, on this device.
      requestAnimationFrame(() => say(fill(demo.dataset.local!, { ms: Math.max(1, Math.round(performance.now() - e.timeStamp)) }), 'local'));
    }
  });
  cut.addEventListener('click', () => {
    // A request still on its way is lost with the cloud: nothing answers it any more.
    clearTimeout(trip);
    lights.disabled = false;
    update((s) => (s.cloud = !s.cloud));
    cut.setAttribute('aria-pressed', String(!state.cloud));
    cut.textContent = state.cloud ? demo.dataset.cut! : demo.dataset.reconnect!;
    say(state.cloud ? '' : demo.dataset.after!);
  });
  bus.addEventListener('change', () => {
    const on = anyLight();
    lights.setAttribute('aria-pressed', String(on));
    $('.state', lights)!.textContent = on ? demo.dataset.on! : demo.dataset.off!;
  });
}

/* ---------- 05 Control: three buttons for the whole house, and a dot on everything in it that answers ---------- */

const scenes = $('[data-control]'), spots = $('[data-spots]');
if (scenes && spots) {
  const lit = (...rooms: Room[]) => Object.fromEntries(ROOMS.map((r) => [r, rooms.includes(r)])) as Record<Room, boolean>;
  const PRESETS: Record<string, Partial<typeof state>> = {
    arrive: { lights: lit('living', 'kitchen', 'courtyard'), ac: true, gate: true },
    night: { lights: lit('bedroom'), ac: true, gate: false },
    away: { lights: lit(), ac: false, gate: false },
  };
  const presets = $$<HTMLButtonElement>('[data-scene-preset]', scenes), dots = $$<HTMLButtonElement>('.spot', spots);
  const isOn = (dot: HTMLElement) => (dot.dataset.room ? state.lights[dot.dataset.room as Room] : state.gate);
  const same = (name: string) => {
    const { lights, gate } = PRESETS[name];
    return gate === state.gate && ROOMS.every((r) => lights![r] === state.lights[r]);
  };
  const paint = () => {
    for (const dot of dots) {
      const on = isOn(dot), was = dot.getAttribute('aria-pressed') === 'true';
      if (on === was) continue;
      dot.setAttribute('aria-pressed', String(on));
      $('[data-state]', dot)!.textContent = on ? dot.dataset.on! : dot.dataset.off!;
    }
    for (const b of presets) b.setAttribute('aria-pressed', String(same(b.dataset.scenePreset!)));
  };
  // What was just changed says so for a moment: on a touch screen there is no pointing at it to read its name.
  const said = new WeakMap<Element, number>();
  const say = (dot: Element) => {
    dot.classList.add('said');
    clearTimeout(said.get(dot));
    said.set(dot, window.setTimeout(() => dot.classList.remove('said'), 1800));
  };
  let touched = false;
  const turn = (what: string) => {
    touched = true;
    update((s) => {
      if (what === 'gate') s.gate = !s.gate;
      else s.lights[what as Room] = !s.lights[what as Room];
    });
    const dot = dots.find((d) => (d.dataset.room ?? 'gate') === what);
    if (dot) say(dot);
  };
  dots.forEach((d) => d.addEventListener('click', () => turn(d.dataset.room ?? 'gate')));
  bus.addEventListener('tap', (e) => turn((e as CustomEvent<string>).detail)); // on the house itself (gl/night.ts)
  const set = (name: string) => update((s) => Object.assign(s, structuredClone(PRESETS[name])));
  presets.forEach((b) => b.addEventListener('click', () => { touched = true; set(b.dataset.scenePreset!); }));
  bus.addEventListener('change', paint);
  paint();

  // The first time Control comes into view somebody comes home, unless the visitor was quicker.
  new IntersectionObserver((entries, io) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    io.disconnect();
    setTimeout(() => touched || set('arrive'), 900);
  }, { threshold: 1 }).observe(scenes);
}

// The small game at the end of the games: loaded only when it comes near.
const play = $('#play');
if (play) {
  play.hidden = false;
  new IntersectionObserver((entries, io) => {
    if (!entries[0].isIntersecting) return;
    io.disconnect();
    import('./game').then((m) => m.start(play));
  }, { rootMargin: '600px 0px' }).observe(play);
  // It fills the screen: the way back up keeps out of its picture.
  new IntersectionObserver(([e]) => toTop.classList.toggle('away', e.isIntersecting)).observe(play);
}

// The project pages, the experiments and the doors of the home page: what moves there, and the films of the games.
const projects = $('.projects, .doors');
if (projects) import('./projects').then((m) => m.start(projects));

// The home page: the logo that is a window, the words that light up, the phone of How we work.
if (front) import('./front').then((m) => m.start(front));

// Colours that flow behind the page, or behind the end of the smart home only.
const flow = $<HTMLCanvasElement>('[data-flow]');
if (flow) import('./flow').then((m) => m.start(flow, $$(':is(main, .end)[data-colours], main [data-colours]')));
