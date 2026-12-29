/**
 * A small game at the end of the page: a man in a blue boubou runs home through the desert as night falls. He jumps gaps,
 * collects stars and opens three "?" boxes, each of which gives one word: You / deserve / sovereignty. Clouds let him
 * down. At his villa the gate opens and the lights come on. The world itself is in game-core.ts; here it is drawn, heard
 * and played. It runs only while it is on screen.
 */
import { begin, tick, steer, LAND, MAN, BOX, GATE, HOME, LENGTH, TALL, type Game, type Sound } from './game-core';

type Ctx = CanvasRenderingContext2D;
type RGB = readonly [number, number, number];
const css = (c: RGB, a = 1) => `rgb(${c.map(Math.round).join(' ')} / ${a})`;
const blend = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp = (x: number) => Math.min(1, Math.max(0, x));
/** The same "random" number for the same place, on every visit. */
const dice = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// The light over the way: late sun at the start, last light over the town, night at home.
const HOURS = {
  top: [[58, 116, 190], [36, 40, 104], [5, 11, 32]],
  middle: [[238, 176, 128], [150, 78, 134], [14, 30, 70]],
  low: [[255, 226, 170], [248, 146, 100], [40, 78, 126]],
  far: [[222, 164, 128], [112, 66, 114], [18, 34, 70]],
  town: [[188, 126, 100], [78, 48, 94], [11, 21, 48]],
  near: [[232, 184, 128], [138, 84, 98], [24, 38, 68]],
  veil: [[255, 170, 90], [74, 40, 104], [6, 24, 92]],
} satisfies Record<string, RGB[]>;
const hour = (k: keyof typeof HOURS, p: number) => (p < 0.5 ? blend(HOURS[k][0], HOURS[k][1], p * 2) : blend(HOURS[k][1], HOURS[k][2], p * 2 - 1));

// The man, one letter per dot, facing right. T turban, t its shade, S skin, E eye, B boubou, b its folds, g embroidery,
// P trousers, F sandals.
const HEAD = [
  '....TTTTT.....',
  '...TTTTTTT....',
  '...TTtttTTT...',
  '...tSSSSSS....',
  '...tSSSESE....',
  '...TSSSSSS....',
  '....TttttT....',
];
const BODY = {
  still: [
    '...BBTTTBB....',
    '..BBBBggBBB...',
    '.BBBBBggBBBB..',
    '.BbBBBggBBbB..',
    '.BbBBBBBBBbB..',
    '.BbBBBBBBBbB..',
    '.SbBBBBBBBbS..',
    '..bBBBBBBBb...',
    '..BBBBBBBBB...',
  ],
  run: [
    '...BBTTTBB....',
    '..BBBBggBBBB..',
    '.BBBBBggBBBBBS',
    'BBbBBBggBBB...',
    'BBbBBBBBBBB...',
    'BSbBBBBBBBb...',
    'BB.BBBBBBBb...',
    'bB.bBBBBBBb...',
    'b...BBBBBBB...',
  ],
  air: [
    'S..BBTTTBB..S.',
    'BBBBBBggBBBBB.',
    '.BBBBBggBBBB..',
    '..BBBBggBBB...',
    '..bBBBBBBBb...',
    '.BbBBBBBBBbB..',
    'BBbBBBBBBBbBB.',
    'BbBBBBBBBBBbB.',
    'b.BBBBBBBBB.b.',
  ],
};
const LEGS = {
  still: ['...PPP.PPP....', '...PP...PP....', '...FFF..FFF...'],
  run: [
    ['...PPP.PPPP...', '..PP.....PP...', '.FF.......FF..'],
    ['....PPPPP.....', '....PP.PPF....', '....FFF.F.....'],
    ['...PPPPPP.....', '..FPP..PP.....', '..F....FFF....'],
    ['....PPPPP.....', '....PPPP......', '....FFFF......'],
  ],
  air: ['..PPPP.PPP....', '.FPP....PPF...', '.F........F...'],
};
const DRESS: Record<string, string> = { T: '#f5f1e6', t: '#cfc6b4', S: '#7a4a2c', E: '#120d0a', B: '#2f8fe8', b: '#1c66b4', g: '#f3cf7a', P: '#e9e2d2', F: '#4a2f1c' };
const STAR = ['...g...', '..gGg..', 'ggGGGgg', '.gGGGg.', '..gGg..', '.gg.gg.', '.g...g.'];
const ASK = ['.####.', '##..##', '....##', '...##.', '..##..', '......', '..##..'];
const CAMEL = ['..........hh.', '....hh...hhhh', '...hhhh..h...', '..hhhhhhhh...', '.hhhhhhhhh...', 'h.hhhhhhh....', '..h.h..h.h...', '..h.h..h.h...', '..h.h..h.h...'];

const sheet = (w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')!] as const;
};
const dots = (rows: readonly string[], colours: Record<string, string>) => {
  const [c, x] = sheet(rows[0].length, rows.length);
  rows.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') { x.fillStyle = colours[ch] ?? '#000'; x.fillRect(i, j, 1, 1); } }));
  return c;
};

/* ---------- The country: painted once, as one long strip ---------- */

function country() {
  const [strip, c] = sheet(LENGTH, TALL), [lamps, l] = sheet(LENGTH, TALL);
  const box = (x: number, y: number, w: number, h: number, colour: string, on = c) => { on.fillStyle = colour; on.fillRect(Math.round(x), Math.round(y), w, h); };
  const lamp = (x: number, y: number, w: number, h: number, colour = '#ffd27d') => box(x, y, w, h, colour, l);

  for (const land of LAND) {
    const { x, y, w, kind } = land;
    if (kind === 'sand') {
      box(x, y, w, TALL - y, '#e8c087');
      box(x, y, w, 1, '#fbe2b0');
      box(x, y + 1, w, 1, '#f3d198');
      for (let i = 0; i < w * 0.9; i++) { // grains, denser further down; ripples just under the edge
        const a = x + Math.floor(dice(i + x) * w), d = Math.floor(dice(i * 3.1 + x) ** 0.7 * (TALL - y - 4));
        box(a, y + 4 + d, 1 + Math.floor(dice(i * 7.7) * 3), 1, dice(i * 5.3) > 0.5 ? '#d3a469' : '#dbb079');
      }
      for (let i = 4; i < w - 8; i += 9 + Math.floor(dice(i + x) * 16)) box(x + i, y + 6 + Math.floor(dice(i) * 5), 6 + Math.floor(dice(i * 2) * 8), 1, '#c99759');
      box(x, y + 2, 2, TALL, '#f3d198'); box(x + w - 2, y + 2, 2, TALL, '#c08d52');
    } else {
      // Dry stone, as in the old towns: flat stones in courses.
      const roof = kind === 'roof', foot = roof ? TALL : 129; // a wall stands on the sand, a house goes down to the street
      box(x, y, w, foot - y, roof ? '#a9754c' : '#b07c50');
      for (let r = 0, yy = y + (roof ? 5 : 2); yy < foot - 2; r++, yy += 4) {
        for (let xx = x - Math.floor(dice(r * 9 + x) * 9); xx < x + w;) {
          const len = 6 + Math.floor(dice(xx * 1.7 + r) * 8), a = Math.max(xx, x), b = Math.min(xx + len - 1, x + w);
          if (b > a) box(a, yy, b - a, 3, ['#bd8a5c', '#b27d50', '#c5946a', '#a56f45'][Math.floor(dice(xx + r * 31) * 4)]);
          xx += len;
        }
      }
      box(x - (roof ? 2 : 0), y, w + (roof ? 4 : 0), roof ? 4 : 2, '#d9ad7d');
      box(x - (roof ? 2 : 0), y, w + (roof ? 4 : 0), 1, '#f0cd9f');
      if (!roof) continue;
      for (let xx = x + 6; xx < x + w - 4; xx += 12) box(xx, y + 7, 5, 1, '#6d4526'); // the ends of the roof beams
      for (let k = 0, xx = x + 12; xx < x + w - 14; k++, xx += 26) {
        box(xx, y + 16, 8, 11, '#4d2f1b'); box(xx + 1, y + 15, 6, 1, '#4d2f1b'); box(xx + 3, y + 16, 1, 11, '#7a5030');
        if (dice(xx) > 0.35) { lamp(xx + 1, y + 16, 2, 10); lamp(xx + 4, y + 16, 3, 10); lamp(xx, y + 27, 8, 1, '#c98a44'); }
      }
    }
  }

  // What he must not fall into: the ground drops away into shadow.
  const deep = c.createLinearGradient(0, 112, 0, TALL);
  deep.addColorStop(0, 'rgb(52 18 44 / 0)');
  deep.addColorStop(1, 'rgb(52 18 44 / 0.8)');
  const firm = LAND.filter((d) => d.kind !== 'wall');
  firm.slice(1).forEach((d, i) => { const from = firm[i].x + firm[i].w; c.fillStyle = deep; c.fillRect(from, 112, d.x - from, TALL - 112); });

  // Where he sets out: the family tent.
  for (let i = 0; i < 30; i++) box(26 + i - 26, 128 - Math.round(i * 0.86) - 1, 2, Math.round(i * 0.86) + 1, i % 7 < 2 ? '#7d4a32' : '#f1e4cc');
  for (let i = 0; i < 40; i++) box(30 + i, 128 - Math.round(26 - i * 0.62) - 1, 2, Math.round(26 - i * 0.62) + 1, i % 9 < 2 ? '#7d4a32' : '#e6d5b8');
  box(22, 112, 13, 16, '#3a2417'); box(24, 110, 9, 2, '#3a2417'); box(29, 98, 1, 5, '#6d4526');
  // Dry grass and stones along the way.
  for (let i = 0; i < 70; i++) {
    const x = Math.floor(dice(i * 11.3) * (GATE - 80)) + 70, on = LAND.find((d) => d.kind === 'sand' && x > d.x + 6 && x < d.x + d.w - 8);
    if (!on || LAND.some((d) => d.kind === 'wall' && x > d.x - 8 && x < d.x + d.w + 4)) continue;
    if (dice(i) > 0.4) for (let k = 0; k < 4; k++) box(x + k * 2 - 1, 128 - 3 - Math.floor(dice(i + k) * 4), 1, 6, k % 2 ? '#8e8a4a' : '#b0a55c');
    else { box(x, 126, 5, 2, '#a97c52'); box(x + 1, 125, 3, 1, '#d1a477'); }
  }

  // Home: white blocks, tall glass, wooden slats, the bedroom raised over the way in.
  const wall = '#f4f2ee', shade = '#cfd2d6', dark = '#20262e', glass = '#33485e';
  box(GATE - 6, 92, 7, 36, '#8a8378'); box(GATE - 7, 90, 9, 2, '#3a3f45'); lamp(GATE - 6, 93, 7, 1, '#ffe2a8');
  box(2064, 114, 40, 14, wall); box(2064, 113, 40, 1, '#ffffff'); // the garden wall, a hedge on it
  for (let x = 2065; x < 2103; x += 3) box(x, 108 + Math.floor(dice(x) * 2), 3, 6, dice(x * 3) > 0.5 ? '#3f6b3a' : '#4c7d45');
  box(2104, 80, 150, 48, shade); box(2098, 76, 162, 5, wall); box(2098, 76, 162, 1, '#ffffff'); // the long wing under its thin roof
  box(2108, 84, 34, 42, glass); box(2146, 84, 34, 42, glass);
  box(2184, 84, 20, 44, '#9b663d'); for (let x = 2186; x < 2204; x += 3) box(x, 84, 1, 44, '#74482a'); box(2200, 104, 1, 8, '#e6e6e6'); // the door
  box(2208, 84, 42, 42, glass);
  for (const x of [2125, 2163, 2229]) box(x, 84, 1, 42, dark);
  box(2212, 32, 128, 48, wall); box(2212, 32, 128, 1, '#ffffff'); box(2212, 77, 128, 3, shade); // the bedroom
  box(2220, 39, 74, 36, glass); box(2244, 39, 1, 36, dark); box(2269, 39, 1, 36, dark);
  for (let x = 2296; x < 2334; x += 3) box(x, 39, 2, 36, '#a9713f');
  box(2260, 80, 80, 48, '#8f959c'); box(2334, 80, 6, 48, wall); for (let x = 2264; x < 2332; x += 4) box(x, 82, 2, 46, '#7d5232'); // the carport
  box(2274, 116, 44, 8, '#dfe3e8'); box(2282, 109, 26, 7, dark); box(2272, 119, 48, 5, '#c5cbd2'); for (const x of [2279, 2306]) box(x, 121, 8, 7, '#15181c');
  for (let i = 0; i < 4; i++) box(2110 + i * 15, 72 - (i % 2), 13, 3, '#17305a'); // the sun's own power station
  box(2094, 40, 1, 37, '#888f98'); box(2092, 40, 5, 9, '#dfe3e8');
  // Everything that lights up when he is home.
  const lit = sheet(LENGTH, TALL), on = (x: number, y: number, w: number, h: number, colour: string) => box(x, y, w, h, colour, lit[1]);
  for (const [x, w] of [[2108, 17], [2126, 16], [2146, 17], [2164, 16], [2208, 21], [2230, 20]]) { on(x, 84, w, 42, '#ffcf87'); on(x, 84, w, 9, '#ffe7b8'); }
  on(2110, 112, 24, 3, '#8a5a34'); on(2112, 104, 1, 8, '#8a5a34'); on(2150, 112, 26, 6, '#5a6472'); on(2214, 100, 14, 9, '#7fb6ff'); // table, sofa, screen
  for (const [x, w] of [[2220, 24], [2245, 24], [2270, 24]]) { on(x, 39, w, 36, '#ffc77c'); on(x, 39, w, 6, '#ffe7b8'); }
  on(2224, 64, 34, 8, '#e9eef4'); on(2224, 60, 8, 4, '#2f8fe8');
  for (let x = 2298; x < 2334; x += 3) on(x, 39, 1, 36, '#ffc77c');
  on(2098, 81, 162, 1, '#fff0cc'); on(2264, 81, 68, 1, '#fff0cc'); on(2184, 83, 20, 1, '#fff0cc'); on(2318, 118, 2, 2, '#fff6df');
  for (const x of [2070, 2086, 2350, 2372]) { on(x, 111, 2, 2, '#fff0cc'); }
  lit[1].globalAlpha = 0.35; on(2092, 127, 250, 2, '#ffd998'); on(2100, 129, 230, 3, '#ffd998');
  return { strip, lamps, lit: lit[0] };
}

/* ---------- What it sounds like ---------- */

function speaker() {
  let ac: AudioContext | undefined, muted = false;
  const note = (kind: OscillatorType, from: number, to: number, at: number, long: number, loud: number) => {
    const start = ac!.currentTime + at, osc = ac!.createOscillator(), vol = ac!.createGain();
    osc.type = kind;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(to, start + long);
    vol.gain.setValueAtTime(0.0001, start);
    vol.gain.exponentialRampToValueAtTime(loud, start + 0.012);
    vol.gain.exponentialRampToValueAtTime(0.0001, start + long);
    osc.connect(vol).connect(ac!.destination);
    osc.start(start);
    osc.stop(start + long + 0.02);
  };
  const tune = (kind: OscillatorType, notes: number[], gap: number, long: number, loud: number) => notes.forEach((f, i) => note(kind, f, f, i * gap, long, loud));
  const SOUNDS: Record<Sound, () => void> = {
    jump: () => note('triangle', 240, 520, 0, 0.16, 0.16),
    star: () => tune('triangle', [988, 1319], 0.06, 0.16, 0.12),
    box: () => tune('square', [523, 659, 784, 1047], 0.07, 0.2, 0.05),
    cloud: () => note('sine', 420, 190, 0.1, 0.5, 0.12),
    fall: () => note('triangle', 440, 90, 0, 0.5, 0.18),
    gate: () => note('sawtooth', 70, 110, 0, 0.7, 0.05),
    home: () => { tune('triangle', [392, 523, 659, 784, 1047], 0.13, 0.7, 0.13); tune('sine', [196, 262, 330], 0.13, 1.6, 0.12); },
  };
  return {
    /** Browsers let a page make sound only from within a press: every press on the game calls this. */
    wake() { ac ??= new AudioContext(); if (ac.state === 'suspended') ac.resume(); },
    play(s: Sound) { if (ac && !muted) SOUNDS[s](); },
    toggle: () => (muted = !muted),
    rest() { ac?.suspend(); },
  };
}

/* ---------- The game ---------- */

export function start(section: HTMLElement) {
  const $ = <T extends HTMLElement>(s: string) => section.querySelector<T>(s)!;
  const canvas = $<HTMLCanvasElement>('.play-canvas'), ctx = canvas.getContext('2d')!;
  const stage = canvas.parentElement!, done = $('.play-done'), again = $<HTMLButtonElement>('.play-again'), sound = $<HTMLButtonElement>('.play-sound');
  const signs = [...section.querySelectorAll<HTMLElement>('.play-word')], count = $('.play-count');
  const mirrored = document.documentElement.dir === 'rtl', { words = '[]', stars: tally = '' } = section.dataset;
  const audio = speaker();
  section.hidden = false;

  let g: Game = begin(), cam = 0, W = 320, land: ReturnType<typeof country> | undefined;
  let bits: { x: number; y: number; vx: number; vy: number; left: number; colour: string }[] = [];
  const [front, world] = sheet(1, 1); // the country and the things on it, before the evening is laid over them
  const man = Object.fromEntries((['still', 'run0', 'run1', 'run2', 'run3', 'air'] as const).map((k) => {
    const run = k.startsWith('run'), legs = run ? LEGS.run[Number(k[3])] : LEGS[k as 'still' | 'air'];
    return [k, dots([...HEAD, ...BODY[run ? 'run' : (k as 'still' | 'air')], ...legs], DRESS)];
  }));
  const star = dots(STAR, { g: '#ffcf4d', G: '#fff2b8' });

  // Whole dots only: the picture is as many of the screen's own dots per game dot as fit, never a fraction.
  const size = () => {
    const wide = stage.clientWidth, dpr = devicePixelRatio || 1;
    const each = Math.max(1, Math.round((wide * (wide < 620 ? 0.72 : 0.44) * dpr) / TALL)); // a phone shows less of the way, but bigger
    W = Math.ceil((wide * dpr) / each);
    canvas.width = front.width = W;
    canvas.height = front.height = TALL;
    canvas.style.width = `${(W * each) / dpr}px`;
    canvas.style.height = `${(TALL * each) / dpr}px`;
    draw();
  };

  const burst = (x: number, y: number, n: number, colours: string[], speed = 1.4) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + dice(i + g.t);
      bits.push({ x, y, vx: Math.cos(a) * speed * (0.4 + dice(i * 3 + g.t)), vy: Math.sin(a) * speed * (0.4 + dice(i * 5 + g.t)) - 0.6, left: 26 + dice(i) * 20, colour: colours[i % colours.length] });
    }
  };
  const fresh = () => {
    g = begin();
    cam = 0;
    bits = [];
    done.textContent = '';
    again.hidden = true;
    count.textContent = `0/${g.stars.length}`;
  };
  fresh();

  /* ----- keys, fingers ----- */

  let visible = false;
  const keys = { left: false, right: false, jump: false };
  const set = (k: string, on: boolean) => {
    if (k === 'ArrowLeft' || k === 'left') keys.left = on;
    else if (k === 'ArrowRight' || k === 'right') keys.right = on;
    else if (k === ' ' || k === 'ArrowUp' || k === 'jump') keys.jump = on;
    else return false;
    if (on) audio.wake();
    return true;
  };
  // Keys only while the game has focus, so the page still scrolls with space everywhere else.
  canvas.addEventListener('keydown', (e) => { if (set(e.key, true)) e.preventDefault(); });
  canvas.addEventListener('keyup', (e) => set(e.key, false));
  canvas.addEventListener('blur', () => { keys.left = keys.right = keys.jump = false; });
  canvas.addEventListener('pointerdown', () => { canvas.focus({ preventScroll: true }); set('jump', true); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => canvas.addEventListener(ev, () => set('jump', false)));
  section.querySelectorAll<HTMLButtonElement>('[data-key]').forEach((b) => {
    const k = b.dataset.key!;
    const on = (e: Event) => { e.preventDefault(); set(k, true); };
    const off = () => set(k, false);
    b.addEventListener('pointerdown', on);
    ['pointerup', 'pointerleave', 'pointercancel', 'keyup', 'blur'].forEach((ev) => b.addEventListener(ev, off));
    b.addEventListener('contextmenu', (e) => e.preventDefault()); // a long press is a long run, not a menu
    // The keyboard holds a button down like a finger does; a screen reader only clicks, which counts as a short press.
    b.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') on(e); });
    b.addEventListener('click', (e) => { if (!e.detail) { on(e); setTimeout(off, 180); } });
  });
  // The arrows also wake the game from the page itself while it is on screen: sideways they scroll nothing here.
  addEventListener('keydown', (e) => {
    if (!visible || document.activeElement !== document.body || !/^Arrow(Left|Right)$/.test(e.key)) return;
    canvas.focus({ preventScroll: true });
    set(e.key, true);
  });
  again.addEventListener('click', () => { fresh(); canvas.focus(); });
  sound.addEventListener('click', () => { audio.wake(); sound.setAttribute('aria-pressed', String(!audio.toggle())); });

  /* ----- one step, then one picture ----- */

  const step = () => {
    const was = g.ground;
    tick(g, steer(keys, mirrored), keys.jump);
    if (!was && g.ground) burst(g.x + 5, g.y + MAN.h, 5, ['#f3d198', '#d3a469'], 0.6);
    for (const s of g.heard.splice(0)) {
      audio.play(s);
      const x = g.x + MAN.w / 2;
      if (s === 'star') { burst(x, g.y + 6, 8, ['#ffe08a', '#ffcf4d', '#fff6d8']); count.textContent = `${g.stars.filter((q) => q.got).length}/${g.stars.length}`; }
      if (s === 'box') burst(x, g.y - 8, 16, ['#64d2ff', '#2997ff', '#ffffff'], 1.9);
      if (s === 'fall') cam = Math.max(0, g.x - W * 0.36);
      if (s === 'home') {
        const got = g.stars.filter((q) => q.got).length;
        done.textContent = `${(JSON.parse(words) as string[]).join(' ')}.`;
        done.append(Object.assign(document.createElement('small'), { textContent: tally.replace('{n}', String(got)).replace('{total}', String(g.stars.length)) }));
        again.hidden = false;
      }
    }
    if (g.won && g.t % 26 === 0 && g.lights < 1) burst(HOME + dice(g.t) * 150 - 40, 40 + dice(g.t * 2) * 20, 18, ['#ffe08a', '#64d2ff', '#ffffff'], 1.8);
    for (const b of bits) { b.x += b.vx; b.y += b.vy; b.vy += 0.05; b.left--; }
    bits = bits.filter((b) => b.left > 0);
    const end = LENGTH - W - 10, want = Math.min(end, Math.max(0, g.x - W * (g.won ? 0.3 : 0.36) + g.face * 6));
    cam += (want - cam) * 0.09;
  };

  const hills = (colour: string, speed: number, base: number, waves: [number, number, number][]) => {
    ctx.fillStyle = colour;
    for (let x = 0; x < W; x++) {
      const at = x + cam * speed, y = Math.round(base - waves.reduce((sum, [high, long, shift]) => sum + high * Math.sin(at / long + shift), 0));
      ctx.fillRect(x, y, 1, TALL - y);
    }
  };

  const draw = () => {
    const p = clamp((cam + W * 0.4) / (GATE - 60)), dark = clamp((p - 0.45) / 0.4);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const sky = ctx.createLinearGradient(0, 0, 0, 128);
    sky.addColorStop(0, css(hour('top', p)));
    sky.addColorStop(0.62, css(hour('middle', p)));
    sky.addColorStop(1, css(hour('low', p)));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, TALL);
    if (mirrored) ctx.setTransform(-1, 0, 0, 1, W, 0);
    // Stars come out; the sun goes down behind the dunes, the moon comes up over home.
    if (dark > 0) for (let i = 0; i < 90; i++) {
      ctx.fillStyle = css([235, 242, 255], dark * (0.35 + 0.65 * Math.abs(Math.sin(g.t * 0.02 + i * 2.4))) * (0.4 + 0.6 * dice(i * 9)));
      ctx.fillRect(Math.floor(dice(i * 1.9) * W * 1.1 - cam * 0.01), Math.floor(dice(i * 4.7) ** 1.4 * 96), i % 11 === 0 ? 2 : 1, 1);
    }
    const disc = (x: number, y: number, r: number, colour: string) => { ctx.fillStyle = colour; for (let j = -r; j <= r; j++) { const w = Math.round(Math.sqrt(r * r - j * j)); ctx.fillRect(Math.round(x) - w, Math.round(y) + j, w * 2, 1); } };
    const down = clamp(p / 0.5);
    if (down < 1) { const x = W * 0.72 - cam * 0.02, y = 50 + down * 74; disc(x, y, 17, css([255, 214, 140], 0.25)); disc(x, y, 12, css(blend([255, 246, 214], [255, 150, 90], down))); }
    const up = clamp((p - 0.55) / 0.45);
    if (up > 0) {
      const x = Math.round(W * 0.78), y = Math.round(96 - up * 66), half = (r: number, j: number) => (Math.abs(j) < r ? Math.round(Math.sqrt(r * r - j * j)) : 0);
      disc(x, y, 14, css([190, 215, 255], 0.08 * up));
      ctx.fillStyle = css([246, 243, 226], up);
      for (let j = -9; j <= 9; j++) { const w = half(9, j), bite = half(9, j + 2); ctx.fillRect(x - w, y + j, bite ? Math.max(0, Math.min(w * 2, 5 - bite + w)) : w * 2, 1); } // a crescent: one round less another
    }

    hills(css(hour('far', p)), 0.12, 96, [[9, 63, 0.4], [5, 27, 2]]);
    // A caravan far away, and the old town with its square tower.
    ctx.fillStyle = css(blend(hour('far', p), hour('town', p), 0.7));
    for (let k = 0; k < 4; k++) CAMEL.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === 'h') ctx.fillRect(Math.round(250 + k * 19 - cam * 0.17 + g.t * 0.02) + i, 84 + j + (k % 2), 1, 1); }));
    ctx.fillStyle = css(hour('town', p));
    const town = Math.round(330 - cam * 0.3);
    for (let i = 0; i < 26; i++) { const h = 9 + Math.floor(dice(i * 3.3) * 15), w = 11 + Math.floor(dice(i * 5.1) * 10); ctx.fillRect(town + i * 13, 112 - h, w, 40); if (i % 3 === 0) ctx.fillRect(town + i * 13, 110 - h, 2, 3); }
    ctx.fillRect(town + 142, 58, 18, 70); ctx.fillRect(town + 144, 50, 14, 10);
    for (let k = 0; k < 4; k++) ctx.fillRect(town + 144 + k * 4, 47, 2, 4);
    if (dark > 0) { ctx.fillStyle = css([255, 206, 122], dark * 0.8); for (let i = 0; i < 26; i++) if (dice(i * 7.1) > 0.4) ctx.fillRect(town + 4 + i * 13, 105 - Math.floor(dice(i * 2.2) * 4), 1, 2); }
    hills(css(hour('near', p)), 0.45, 120, [[7, 48, 1.2], [3, 17, 0]]);

    // The way itself.
    const x0 = Math.round(cam);
    land ??= country();
    world.clearRect(0, 0, W, TALL);
    world.drawImage(land.strip, -x0, 0);
    for (const c of g.clouds) {
      if (c.drop > 90) continue;
      const x = c.x - x0 + (c.left > 0 && c.left < 26 ? (g.t % 4 < 2 ? 1 : -1) : 0), y = Math.round(c.y + c.drop);
      for (const [a, b, w, h, colour] of [[3, 4, 34, 6, '#c9dbee'], [0, 1, 40, 6, '#eef6ff'], [7, -4, 12, 6, '#eef6ff'], [17, -6, 14, 8, '#ffffff'], [2, 0, 36, 2, '#ffffff']] as const) { world.fillStyle = colour; world.fillRect(x + a, y + b, w, h); }
    }
    for (const b of g.boxes) {
      const x = b.x - x0, y = Math.round(b.y - b.bump);
      for (const [a, c, w, h, colour] of [[0, 0, 16, 16, b.open ? '#33475c' : '#004f9e'], [1, 1, 14, 14, b.open ? '#5b7189' : '#0a84ff'], [1, 1, 14, 2, b.open ? '#7b90a6' : '#6cc1ff']] as const) { world.fillStyle = colour; world.fillRect(x + a, y + c, w, h); }
    }
    if (g.gate < 1) { world.fillStyle = '#7d5232'; const h = Math.round(34 * (1 - g.gate)); world.fillRect(GATE - x0 + 1, 128 - h, 5, h); world.fillStyle = '#20262e'; world.fillRect(GATE - x0 + 1, 128 - h, 5, 2); }
    // The evening lies over it: warm at first, blue at the end. Lamps, boxes and stars shine through.
    world.globalCompositeOperation = 'source-atop';
    world.fillStyle = css(hour('veil', p), 0.16 + 0.52 * dark);
    world.fillRect(0, 0, W, TALL);
    world.globalCompositeOperation = 'source-over';
    ctx.drawImage(front, 0, 0);
    if (dark > 0) { ctx.globalAlpha = dark; ctx.drawImage(land.lamps, -x0, 0); }
    if (g.lights > 0) { ctx.globalAlpha = g.lights; ctx.drawImage(land.lit, -x0, 0); }
    ctx.globalAlpha = 1;
    for (const b of g.boxes) if (!b.open) {
      const y = Math.round(b.y - b.bump);
      ctx.fillStyle = css([41, 151, 255], 0.16 + 0.08 * Math.sin(g.t * 0.08)); ctx.fillRect(b.x - x0 - 2, y - 2, 20, 20);
      ctx.fillStyle = '#0a84ff'; ctx.fillRect(b.x - x0 + 1, y + 3, 14, 12);
      ctx.fillStyle = '#ffffff';
      ASK.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '#') ctx.fillRect(b.x - x0 + 5 + i, y + 5 + j, 1, 1); }));
    }
    g.stars.forEach((s, i) => { if (!s.got) ctx.drawImage(star, s.x - x0 - 3, Math.round(s.y - 3 + Math.sin(g.t * 0.07 + i) * 1.6)); });
    for (const b of bits) { ctx.fillStyle = b.colour; ctx.globalAlpha = clamp(b.left / 14); ctx.fillRect(Math.round(b.x) - x0, Math.round(b.y), 1, 1); }
    ctx.globalAlpha = 1;

    // The man himself, his boubou in the wind.
    const pace = Math.abs(g.vx) > 0.25, look = !g.ground ? 'air' : pace ? `run${Math.floor(g.t / 5) % 4}` : 'still';
    ctx.save();
    ctx.translate(Math.round(g.x) - x0 + MAN.w / 2, Math.round(g.y));
    if (g.face < 0) ctx.scale(-1, 1);
    ctx.drawImage(man[look], -7, look === 'run1' || look === 'run3' ? -1 : 0);
    ctx.restore();

    // The words stand in the page's own type, over the boxes they came from.
    const each = canvas.clientWidth / W;
    g.boxes.forEach((b, i) => {
      const x = (b.x + BOX / 2 - cam) * each, sign = signs[i];
      sign.style.opacity = String(b.rise);
      sign.style.transform = `translate(${mirrored ? canvas.clientWidth - x : x}px, ${(b.y - 7 - b.rise * 6) * each}px) translate(-50%, -100%)`;
    });
  };

  let raf = 0, last = 0, acc = 0;
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    acc = Math.min(acc + (now - (last || now)), 100);
    last = now;
    while (acc >= 1000 / 60) { step(); acc -= 1000 / 60; }
    draw();
  };
  size(); // before the observer looks, so that its first look changes nothing (browsers note that as an error)
  new ResizeObserver(size).observe(stage);
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !raf) { last = 0; raf = requestAnimationFrame(loop); }
    if (!visible && raf) { cancelAnimationFrame(raf); raf = 0; keys.left = keys.right = keys.jump = false; audio.rest(); }
  }).observe(canvas);
}
