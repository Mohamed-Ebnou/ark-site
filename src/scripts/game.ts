/**
 * The small game at the end of the games: a man in a blue boubou runs home through the desert as night falls. He jumps gaps
 * and water, rides a camel, walks against a sandstorm, collects stars and opens three "?" boxes, each of which gives one
 * word: You / deserve / sovereignty. At his villa the lights come on, and his stars fly up and form our logo.
 * The world itself is in game-core.ts; here it is drawn, heard and played. On the page it only waits, edge to edge, and
 * scrolling goes past it; Play takes the whole screen. With keys he goes where they lead. With a finger he runs by himself:
 * a tap is a jump, a swipe turns him round.
 */
import { begin, tick, steer, runs, dangers, wind, LAND, WATER, STORM, CAMEL, FLAGS, MAN, BOX, GATE, HOME, LENGTH, TALL, type Game, type Sound } from './game-core';
import { inside, OUTLINE, WINDOW, WIDTH, HEIGHT, type Point } from '../mark';
import { refresh, tint } from './tint';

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
const CARAVAN = ['..........hh.', '....hh...hhhh', '...hhhh..h...', '..hhhhhhhh...', '.hhhhhhhhh...', 'h.hhhhhhh....', '..h.h..h.h...', '..h.h..h.h...', '..h.h..h.h...'];

const SCORPION = ['..........ss.', '.........s..s', '.........s...', 'cc..sssss....', 'c.csssssss...', 'cc..sssss....', '..s.s.s.s....'];
/** How far down the ground is painted: on a phone held upright much of it can be seen. */
const DEEP = 290;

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
  const [strip, c] = sheet(LENGTH, DEEP), [lamps, l] = sheet(LENGTH, TALL);
  const box = (x: number, y: number, w: number, h: number, colour: string, on = c) => { on.fillStyle = colour; on.fillRect(Math.round(x), Math.round(y), w, h); };
  const lamp = (x: number, y: number, w: number, h: number, colour = '#ffd27d') => box(x, y, w, h, colour, l);

  for (const land of LAND) {
    const { x, y, w, kind } = land;
    if (kind === 'sand') {
      box(x, y, w, DEEP - y, '#e8c087');
      box(x, y, w, 1, '#fbe2b0');
      box(x, y + 1, w, 1, '#f3d198');
      for (let i = 0; i < w * 2; i++) { // grains, denser further down; ripples just under the edge
        const a = x + Math.floor(dice(i + x) * w), d = Math.floor(dice(i * 3.1 + x) ** 0.7 * (DEEP - y - 4));
        box(a, y + 4 + d, 1 + Math.floor(dice(i * 7.7) * 3), 1, dice(i * 5.3) > 0.5 ? '#d3a469' : '#dbb079');
      }
      for (let i = 4; i < w - 8; i += 9 + Math.floor(dice(i + x) * 16)) box(x + i, y + 6 + Math.floor(dice(i) * 5), 6 + Math.floor(dice(i * 2) * 8), 1, '#c99759');
      box(x, y + 2, 2, DEEP, '#f3d198'); box(x + w - 2, y + 2, 2, DEEP, '#c08d52');
    } else {
      // Dry stone, as in the old towns: flat stones in courses.
      const roof = kind === 'roof', foot = roof ? DEEP : 129; // a wall stands on the sand, a house goes down to the street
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
  const wet = (x: number) => WATER.some(([a, b]) => x >= a && x <= b);
  deep.addColorStop(0, 'rgb(52 18 44 / 0)');
  deep.addColorStop(1, 'rgb(52 18 44 / 0.8)');
  const firm = LAND.filter((d) => d.kind !== 'wall');
  firm.slice(1).forEach((d, i) => { const from = firm[i].x + firm[i].w; if (wet(from + 1)) return; c.fillStyle = deep; c.fillRect(from, 112, d.x - from, DEEP - 112); });

  // Where he sets out: the family tent.
  for (let i = 0; i < 30; i++) box(26 + i - 26, 128 - Math.round(i * 0.86) - 1, 2, Math.round(i * 0.86) + 1, i % 7 < 2 ? '#7d4a32' : '#f1e4cc');
  for (let i = 0; i < 40; i++) box(30 + i, 128 - Math.round(26 - i * 0.62) - 1, 2, Math.round(26 - i * 0.62) + 1, i % 9 < 2 ? '#7d4a32' : '#e6d5b8');
  box(22, 112, 13, 16, '#3a2417'); box(24, 110, 9, 2, '#3a2417'); box(29, 98, 1, 5, '#6d4526');
  // Dry grass and stones along the way.
  for (let i = 0; i < 130; i++) {
    const x = Math.floor(dice(i * 11.3) * (GATE - 80)) + 70, on = LAND.find((d) => d.kind === 'sand' && x > d.x + 6 && x < d.x + d.w - 8);
    if (!on || LAND.some((d) => d.kind === 'wall' && x > d.x - 8 && x < d.x + d.w + 4)) continue;
    if (dice(i) > 0.4) for (let k = 0; k < 4; k++) box(x + k * 2 - 1, 128 - 3 - Math.floor(dice(i + k) * 4), 1, 6, k % 2 ? '#8e8a4a' : '#b0a55c');
    else { box(x, 126, 5, 2, '#a97c52'); box(x + 1, 125, 3, 1, '#d1a477'); }
  }

  // The oasis is green along the water: reeds, and grass that thins out.
  for (const [a, b] of WATER) for (let i = 0; i < 26; i++) {
    const left = i % 2 === 0, away = Math.floor(dice(i * 3.3 + a) ** 2 * 34), x = left ? a - 3 - away : b + 1 + away, high = 3 + Math.floor((1 - away / 34) * 11 * dice(i + a));
    if (LAND.some((d) => d.kind === 'wall' && x > d.x - 3 && x < d.x + d.w + 2)) continue;
    box(x, 128 - high, 1, high + 2, ['#5d8a45', '#77a552', '#47723a'][i % 3]);
    if (high > 9) box(x, 126 - high, 1, 4, '#8a5a34');
  }

  // Home: white blocks, tall glass, wooden slats, the bedroom raised over the way in.
  const wall = '#f4f2ee', shade = '#cfd2d6', dark = '#20262e', glass = '#33485e';
  box(GATE - 6, 92, 7, 36, '#8a8378'); box(GATE - 7, 90, 9, 2, '#3a3f45'); lamp(GATE - 6, 93, 7, 1, '#ffe2a8');
  box(3704, 114, 40, 14, wall); box(3704, 113, 40, 1, '#ffffff'); // the garden wall, a hedge on it
  for (let x = 3705; x < 3743; x += 3) box(x, 108 + Math.floor(dice(x) * 2), 3, 6, dice(x * 3) > 0.5 ? '#3f6b3a' : '#4c7d45');
  box(3744, 80, 150, 48, shade); box(3738, 76, 162, 5, wall); box(3738, 76, 162, 1, '#ffffff'); // the long wing under its thin roof
  box(3748, 84, 34, 42, glass); box(3786, 84, 34, 42, glass);
  box(3824, 84, 20, 44, '#9b663d'); for (let x = 3826; x < 3844; x += 3) box(x, 84, 1, 44, '#74482a'); box(3840, 104, 1, 8, '#e6e6e6'); // the door
  box(3848, 84, 42, 42, glass);
  for (const x of [3765, 3803, 3869]) box(x, 84, 1, 42, dark);
  box(3852, 32, 128, 48, wall); box(3852, 32, 128, 1, '#ffffff'); box(3852, 77, 128, 3, shade); // the bedroom
  box(3860, 39, 74, 36, glass); box(3884, 39, 1, 36, dark); box(3909, 39, 1, 36, dark);
  for (let x = 3936; x < 3974; x += 3) box(x, 39, 2, 36, '#a9713f');
  box(3900, 80, 80, 48, '#8f959c'); box(3974, 80, 6, 48, wall); for (let x = 3904; x < 3972; x += 4) box(x, 82, 2, 46, '#7d5232'); // the carport
  box(3914, 116, 44, 8, '#dfe3e8'); box(3922, 109, 26, 7, dark); box(3912, 119, 48, 5, '#c5cbd2'); for (const x of [3919, 3946]) box(x, 121, 8, 7, '#15181c');
  for (let i = 0; i < 4; i++) box(3750 + i * 15, 72 - (i % 2), 13, 3, '#17305a'); // the sun's own power station
  box(3734, 40, 1, 37, '#888f98'); box(3732, 40, 5, 9, '#dfe3e8');
  // Everything that lights up when he is home.
  const lit = sheet(LENGTH, TALL), on = (x: number, y: number, w: number, h: number, colour: string) => box(x, y, w, h, colour, lit[1]);
  for (const [x, w] of [[3748, 17], [3766, 16], [3786, 17], [3804, 16], [3848, 21], [3870, 20]]) { on(x, 84, w, 42, '#ffcf87'); on(x, 84, w, 9, '#ffe7b8'); }
  on(3750, 112, 24, 3, '#8a5a34'); on(3752, 104, 1, 8, '#8a5a34'); on(3790, 112, 26, 6, '#5a6472'); on(3854, 100, 14, 9, '#7fb6ff'); // table, sofa, screen
  for (const [x, w] of [[3860, 24], [3885, 24], [3910, 24]]) { on(x, 39, w, 36, '#ffc77c'); on(x, 39, w, 6, '#ffe7b8'); }
  on(3864, 64, 34, 8, '#e9eef4'); on(3864, 60, 8, 4, '#2f8fe8');
  for (let x = 3938; x < 3974; x += 3) on(x, 39, 1, 36, '#ffc77c');
  on(3738, 81, 162, 1, '#fff0cc'); on(3904, 81, 68, 1, '#fff0cc'); on(3824, 83, 20, 1, '#fff0cc'); on(3958, 118, 2, 2, '#fff6df');
  for (const x of [3710, 3726, 3990, 4012]) { on(x, 111, 2, 2, '#fff0cc'); }
  lit[1].globalAlpha = 0.35; on(3732, 127, 250, 2, '#ffd998'); on(3740, 129, 230, 3, '#ffd998');
  return { strip, lamps, lit: lit[0] };
}

/** The camel, seen from the side, its back flat under a saddle cloth. Two steps. */
function camels() {
  return [0, 1].map((step) => {
    const [c, x] = sheet(66, 58), fill = (colour: string, test: (i: number, j: number) => boolean) => { x.fillStyle = colour; for (let j = 0; j < 58; j++) for (let i = 0; i < 66; i++) if (test(i, j)) x.fillRect(i, j, 1, 1); };
    const oval = (cx: number, cy: number, rx: number, ry: number) => (i: number, j: number) => ((i - cx) / rx) ** 2 + ((j - cy) / ry) ** 2 <= 1;
    for (const [at, far] of [[10, 1], [35, 1], [6, 0], [39, 0]]) {
      const swing = (step ? 1 : -1) * (far ? 2 : -2);
      fill(far ? '#a8794a' : '#c79a63', (i, j) => j > 28 && j < 58 && Math.abs(i - at - (j > 42 ? swing : swing / 2)) < (j > 42 ? 1.6 : 2.6));
    }
    fill('#d2a56c', oval(23, 26, 22, 8.5));
    fill('#e0b880', (i, j) => oval(23, 24, 20, 5)(i, j) && j < 24);
    fill('#d2a56c', (i, j) => i > 40 && i < 58 && Math.abs(j - (28 - ((i - 40) / 17) ** 1.7 * 17)) < 3.4); // the neck
    fill('#dcb179', oval(58, 9, 6.5, 3.4)); fill('#c79a63', oval(63, 10.5, 2, 1.8));
    x.fillStyle = '#2a1a10'; x.fillRect(59, 8, 1, 1); x.fillRect(53, 5, 2, 2); x.fillRect(0, 24, 1, 10);
    // The cloth, blue and white, with a red edge.
    x.fillStyle = '#1c66b4'; x.fillRect(5, 16, 36, 9);
    for (let i = 6; i < 40; i += 4) { x.fillStyle = '#f5f1e6'; x.fillRect(i, 19, 2, 2); }
    x.fillStyle = '#f0cd9f'; x.fillRect(3, 14, 40, 2); x.fillStyle = '#c8452f'; x.fillRect(5, 24, 36, 1);
    for (let i = 6; i < 41; i += 3) x.fillRect(i, 25, 1, 2);
    return c;
  });
}

/** Our logo, in as many dots as asked for. */
const logo = (w: number, colour: string) => {
  const h = Math.round((w * HEIGHT) / WIDTH), [c, x] = sheet(w, h);
  x.fillStyle = colour;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const at = [((i + 0.5) / w) * WIDTH, ((j + 0.5) / h) * HEIGHT] as const;
    if (inside(OUTLINE, ...at) && !inside(WINDOW, ...at)) x.fillRect(i, j, 1, 1);
  }
  return c;
};
/** As many points as there are stars, evenly along the edges of the logo, in shares of its size. */
function places(n: number): Point[] {
  const edges = [OUTLINE, WINDOW].flatMap((all) => all.map((a, i) => { const b = all[(i + 1) % all.length]; return { a, b, long: Math.hypot(b[0] - a[0], b[1] - a[1]) }; }));
  const total = edges.reduce((sum, e) => sum + e.long, 0);
  return Array.from({ length: n }, (_, i) => {
    let at = (i / n) * total, k = 0;
    while (at > edges[k].long) at -= edges[k++].long;
    const { a, b, long } = edges[k], s = at / long;
    return [(a[0] + (b[0] - a[0]) * s) / WIDTH, (a[1] + (b[1] - a[1]) * s) / HEIGHT];
  });
}

/* ---------- What it sounds like: everything is made here, there is no sound file ---------- */

function speaker() {
  let ac: AudioContext | undefined, all: GainNode | undefined, storm: GainNode | undefined, muted = false, beat = 0, next = 0;
  const note = (kind: OscillatorType, from: number, to: number, at: number, long: number, loud: number) => {
    const start = ac!.currentTime + at, osc = ac!.createOscillator(), vol = ac!.createGain();
    osc.type = kind;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(to, start + long);
    vol.gain.setValueAtTime(0.0001, start);
    vol.gain.exponentialRampToValueAtTime(loud, start + 0.012);
    vol.gain.exponentialRampToValueAtTime(0.0001, start + long);
    osc.connect(vol).connect(all!);
    osc.start(start);
    osc.stop(start + long + 0.02);
  };
  const tune = (kind: OscillatorType, notes: number[], gap: number, long: number, loud: number) => notes.forEach((f, i) => note(kind, f, f, i * gap, long, loud));
  const SOUNDS: Record<Sound, () => void> = {
    jump: () => note('triangle', 240, 520, 0, 0.16, 0.13),
    star: () => tune('triangle', [988, 1319], 0.06, 0.16, 0.11),
    box: () => tune('square', [523, 659, 784, 1047], 0.07, 0.2, 0.05),
    cloud: () => note('sine', 420, 190, 0.1, 0.5, 0.12),
    fall: () => note('triangle', 440, 90, 0, 0.5, 0.16),
    splash: () => { note('sine', 620, 120, 0, 0.3, 0.16); note('triangle', 900, 300, 0.05, 0.22, 0.06); },
    ouch: () => note('triangle', 300, 130, 0, 0.24, 0.16),
    flag: () => tune('triangle', [659, 880], 0.09, 0.3, 0.09),
    camel: () => note('sawtooth', 110, 82, 0, 0.5, 0.05),
    gate: () => note('sawtooth', 70, 110, 0, 0.7, 0.05),
    home: () => { tune('triangle', [392, 523, 659, 784, 1047], 0.13, 0.7, 0.13); tune('sine', [196, 262, 330], 0.13, 1.6, 0.12); },
  };
  // A quiet tune of plucked strings over two low ones, five notes to the octave. It goes round every 32 beats.
  const SCALE = [220, 261.6, 293.7, 329.6, 392, 440, 523.3], LINE = '0.2.34.2.0.23.4.5.43.2.3.0.2.34..'.slice(0, 32);
  return {
    /** Browsers let a page make sound only from within a press: every press on the game calls this. */
    wake() {
      if (!ac) {
        ac = new AudioContext();
        all = ac.createGain();
        all.connect(ac.destination);
        const noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), data = noise.getChannelData(0), source = ac.createBufferSource(), band = ac.createBiquadFilter();
        for (let i = 0; i < data.length; i++) data[i] = dice(i) * 2 - 1;
        band.type = 'bandpass'; band.frequency.value = 520; band.Q.value = 0.7;
        storm = ac.createGain();
        storm.gain.value = 0;
        Object.assign(source, { buffer: noise, loop: true });
        source.connect(band).connect(storm).connect(all);
        source.start();
      }
      all!.gain.value = muted ? 0 : 1;
      if (ac.state === 'suspended') ac.resume();
    },
    play(s: Sound) { if (ac && !muted) SOUNDS[s](); },
    star(n: number) { if (ac && !muted) note('triangle', SCALE[n % 5] * 4, SCALE[n % 5] * 4, 0, 0.3, 0.05); },
    /** Called with every picture: writes the next notes of the tune, and lets the storm be heard. */
    go(blow: number, tuneOn: boolean) {
      if (!ac || ac.state !== 'running') return;
      storm!.gain.setTargetAtTime(blow * 0.16, ac.currentTime, 0.3);
      if (muted || !tuneOn) { next = 0; return; }
      next = Math.max(next, ac.currentTime);
      for (; next < ac.currentTime + 0.12; next += 0.21, beat++) {
        const step = beat % 32, at = next - ac.currentTime, tone = SCALE[Number(LINE[step])];
        if (step % 8 === 0) note('sine', step % 16 ? 98 : 110, step % 16 ? 98 : 110, at, 1.3, 0.06);
        if (tone) note('triangle', tone * 1.004, tone, at, 0.42, 0.034);
      }
    },
    toggle() { muted = !muted; if (all) all.gain.value = muted ? 0 : 1; return muted; },
    rest() { ac?.suspend(); },
  };
}


/* ---------- The game ---------- */

type Bit = { x: number; y: number; vx: number; vy: number; pull: number; left: number; long: number; colour: string };
const minutes = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

export function start(section: HTMLElement) {
  const root = document.documentElement;
  const $ = <T extends HTMLElement>(s: string) => section.querySelector<T>(s)!;
  const canvas = $<HTMLCanvasElement>('.play-canvas'), ctx = canvas.getContext('2d')!, sound = $<HTMLButtonElement>('.play-sound');
  const signs = [...section.querySelectorAll<HTMLElement>('.play-word')], count = $('.play-count');
  const go = $<HTMLButtonElement>('.play-start'), done = $('.play-done'), result = $('.play-result'), records = [...section.querySelectorAll('.play-best')];
  const mirrored = root.dir === 'rtl', { words = '[]', stars: tally = '', best: recordWord = '' } = section.dataset;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const audio = speaker(), camel = camels(), home = places(begin().stars.length);
  /** An iPhone leaves a strip of plain colour above and below the game (site.css, .edge). */
  const edges = root.classList.contains('under') ? ['edge', 'edge low'].map((name) => { const el = document.createElement('i'); el.className = name; section.append(el); return el; }) : [];

  let g: Game = begin(), land: ReturnType<typeof country> | undefined;
  /** W × H dots are seen. The world's own 160 begin at `sky`: a phone held upright sees more sky, and more sand below. */
  let W = 320, H = 200, sky = 28, each = 4;
  let cam = 0, ahead = 0, shake = 0, landed = 0, slow = 0;
  /** Steps since he came home, and how far the picture has been lifted to the sky (0 to 1). */
  let over = -1, lift = 0, gold = false, marks: HTMLCanvasElement[] = [], flying: { i: number; x: number; y: number }[] = [];
  let bits: Bit[] = [];
  const [front, world] = sheet(1, 1); // the country and the things on it, before the evening is laid over them
  const man = Object.fromEntries((['still', 'run0', 'run1', 'run2', 'run3', 'air'] as const).map((k) => {
    const run = k.startsWith('run'), legs = run ? LEGS.run[Number(k[3])] : LEGS[k as 'still' | 'air'];
    return [k, dots([...HEAD, ...BODY[run ? 'run' : (k as 'still' | 'air')], ...legs], DRESS)];
  }));
  const star = dots(STAR, { g: '#ffcf4d', G: '#fff2b8' }), sting = dots(SCORPION, { c: '#5a2414', s: '#7a3018' });

  // Whole dots only: the picture is as many of the screen's own dots per game dot as fit, never a fraction.
  const size = () => {
    const wide = section.clientWidth, high = section.clientHeight, dpr = devicePixelRatio || 1;
    if (!wide || !high) return;
    each = Math.max(1, Math.round(Math.min(high / 196, wide / 196) * dpr));
    W = Math.ceil((wide * dpr) / each);
    H = Math.max(TALL, Math.ceil((high * dpr) / each));
    sky = Math.round((H - TALL) * 0.72);
    canvas.width = front.width = W;
    canvas.height = front.height = H;
    canvas.style.width = `${(W * each) / dpr}px`;
    canvas.style.height = `${(H * each) / dpr}px`;
    marks = [];
    draw();
  };
  /** The logo in the sky at the end: its size and its place, in dots. */
  const mark = () => {
    const w = Math.round(Math.min(W * 0.6, H * (section.clientHeight < 520 ? 0.4 : 0.5))), h = Math.round((w * HEIGHT) / WIDTH);
    return { w, h, x: Math.round((W - w) / 2), y: Math.round(H * (W > H ? 0.09 : 0.15)) };
  };

  const burst = (x: number, y: number, n: number, colours: string[], speed = 1.4, long = 26) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + dice(i + g.t), left = long + dice(i) * 20;
      bits.push({ x, y, vx: Math.cos(a) * speed * (0.4 + dice(i * 3 + g.t)), vy: Math.sin(a) * speed * (0.4 + dice(i * 5 + g.t)) - 0.6, pull: 0.05, left, long: left, colour: colours[i % colours.length] });
    }
  };
  const dust = (n: number, back = 0) => {
    for (let i = 0; i < n; i++) bits.push({ x: g.x + 3 + dice(g.t + i) * 5, y: g.y + MAN.h - 1, vx: -back * (0.2 + dice(g.t * 3 + i) * 0.5) - wind(g), vy: -0.15 - dice(g.t * 7 + i) * 0.4, pull: 0.012, left: 20, long: 20, colour: i % 2 ? '#f3d198' : '#dbb079' });
  };
  const tell = () => { count.textContent = `${g.found.length}/${g.stars.length}`; };

  /** The best result, kept on this device only: most stars, then the shortest time. */
  let best: { s: number; t: number } | undefined;
  try { best = JSON.parse(localStorage.getItem('ark-game') ?? 'null') ?? undefined; } catch { /* then without */ }
  const showBest = () => records.forEach((record) => { record.textContent = best ? `${recordWord} ${minutes(best.t)} · ${best.s}/${g.stars.length}` : ''; });

  /* ----- keys, one finger ----- */

  let visible = false, playing = false;
  /** With a finger he runs by himself, `way` he was last sent, once he has been tapped for the first time. */
  let auto = matchMedia('(hover: none)').matches, away = false, way: 1 | -1 = 1;
  const keys = { left: false, right: false, jump: false };
  let tapped = false; // a tap so short that it was over before the next step
  const seen = { jump: false, turn: false, run: false };
  const still = () => { keys.left = keys.right = keys.jump = false; };
  const set = (k: string, on: boolean) => {
    if (k === 'ArrowLeft') keys.left = on;
    else if (k === 'ArrowRight') keys.right = on;
    else if (k === ' ' || k === 'ArrowUp') { if (on && !keys.jump) tapped = true; keys.jump = on; }
    else return false;
    if (on) { auto = false; audio.wake(); if (keys.jump) seen.jump = true; else seen.run = true; }
    return true;
  };
  canvas.addEventListener('keydown', (e) => { if (playing && set(e.key, true)) e.preventDefault(); });
  canvas.addEventListener('keyup', (e) => set(e.key, false));
  canvas.addEventListener('blur', still);
  let finger = -1, x0 = 0, y0 = 0;
  canvas.addEventListener('pointerdown', (e) => {
    if (!playing) return;
    e.preventDefault();
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(e.pointerId);
    auto = e.pointerType !== 'mouse';
    [finger, x0, y0] = [e.pointerId, e.clientX, e.clientY];
    away = seen.jump = keys.jump = tapped = true;
    audio.wake();
  });
  canvas.addEventListener('pointermove', (e) => {
    const dx = e.clientX - x0;
    if (!playing || !auto || e.pointerId !== finger || Math.abs(dx) < 30 || Math.abs(dx) < 1.4 * Math.abs(e.clientY - y0)) return;
    keys.jump = false; // it was a swipe, not a tap
    finger = -1;
    way = (dx > 0) !== mirrored ? 1 : -1;
    if (way < 0) seen.turn = true;
  });
  ['pointerup', 'pointercancel'].forEach((ev) => canvas.addEventListener(ev, () => { keys.jump = false; }));
  canvas.addEventListener('contextmenu', (e) => { if (playing) e.preventDefault(); }); // a long press is a high jump, not a menu

  /* ----- the whole screen, and back to the page ----- */

  const fresh = () => {
    g = begin();
    still();
    [cam, ahead, shake, slow, over, lift, away, way, bits, flying] = [0, 0, 0, 0, -1, 0, false, 1, [], []];
    section.classList.remove('over');
    done.textContent = result.textContent = '';
    showBest();
    tell();
  };
  const others = () => [...document.querySelectorAll<HTMLElement>('.skip, .bar, .end, .to-top, main > :not(#play)')];
  const open = () => {
    fresh();
    playing = true;
    root.classList.add('playing');
    others().forEach((el) => { el.inert = true; });
    audio.wake();
    canvas.focus({ preventScroll: true });
    // An iPhone has no full screen for websites: there the game lies over the whole page, which it does anyway.
    section.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {});
  };
  const close = () => {
    if (!playing) return;
    playing = false;
    root.classList.remove('playing');
    others().forEach((el) => { el.inert = false; });
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    audio.rest();
    fresh();
    refresh();
    section.scrollIntoView({ block: 'end', behavior: 'instant' });
    go.focus({ preventScroll: true });
  };
  go.addEventListener('click', open);
  $('.play-close').addEventListener('click', close);
  $('.play-again').addEventListener('click', () => { fresh(); audio.wake(); canvas.focus({ preventScroll: true }); });
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) close(); });
  section.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  sound.addEventListener('click', () => { audio.wake(); sound.setAttribute('aria-pressed', String(!audio.toggle())); canvas.focus({ preventScroll: true }); });

  /* ----- one step, then one picture ----- */

  const cheer = ['#ffe08a', '#9fd8ff', '#ffb3c7', '#b9f0c8', '#ffffff'];
  const step = () => {
    if (!playing) { g.t++; return; } // on the page he only waits, his boubou in the wind
    const was = g.ground, fell = g.vy, had = g.found.length;
    tick(g, auto ? (away ? runs(g, way) : 0) : steer(keys, mirrored), keys.jump || tapped);
    tapped = false;
    if (auto && g.x <= 0) way = 1;
    if (!was && g.ground && !g.ride) { dust(fell > 4 ? 10 : 5); if (fell > 4.6 && !calm) shake = 9; landed = 6; }
    else if (g.ground && Math.abs(g.vx) > 1 && g.t % 7 === 0) dust(2, g.face);
    if (landed) landed--;
    if (shake) shake--;
    if (g.found.length !== had) tell();
    for (const s of g.heard.splice(0)) {
      audio.play(s);
      const x = g.x + MAN.w / 2;
      if (s === 'star') burst(x, g.y + 6, 8, ['#ffe08a', '#ffcf4d', '#fff6d8']);
      if (s === 'box') burst(x, g.y - 8, 16, ['#64d2ff', '#2997ff', '#ffffff'], 1.9);
      if (s === 'flag') burst(x, 106, 10, ['#64d2ff', '#ffffff'], 1);
      if (s === 'ouch') burst(x, g.y + 6, 9, ['#ffcf4d', '#fff2b8', '#ffcf4d'], 1.7);
      if (s === 'fall' || s === 'splash') { way = 1; cam = Math.max(0, g.x - W * 0.3); }
      if (s === 'home') finish();
    }
    if (over >= 0) after();
    for (const b of bits) { b.x += b.vx; b.y += b.vy; b.vy += b.pull; b.left--; }
    bits = bits.filter((b) => b.left > 0);
    // The camera looks a little ahead, and takes its time.
    const end = LENGTH - W - 10;
    ahead += (g.face * W * 0.07 - ahead) * 0.035;
    cam += (Math.min(end, Math.max(0, g.x + MAN.w / 2 - W * (g.won ? 0.36 : W < 240 ? 0.33 : 0.38) + ahead)) - cam) * 0.1;
  };

  function finish() {
    over = 0;
    const got = g.found.length, seconds = g.clock / 60, all = g.stars.length;
    gold = got === all;
    done.textContent = `${(JSON.parse(words) as string[]).join(' ')}`;
    result.textContent = `${tally.replace('{n}', String(got)).replace('{total}', String(all))} · ${minutes(seconds)}`;
    if (!best || got > best.s || (got === best.s && seconds < best.t)) best = { s: got, t: seconds };
    try { localStorage.setItem('ark-game', JSON.stringify(best)); } catch { /* then only until the page is left */ }
    showBest();
  }
  /** Home: the picture rises to the sky, the stars fly up and find their places, and fireworks go up beside them. */
  function after() {
    over++;
    lift = clamp((over - 50) / 130);
    lift = lift * lift * (3 - 2 * lift);
    if (over === 110) section.classList.add('over');
    const n = over - 120, all = g.found.length;
    if (n >= 0 && n % 4 === 0 && n / 4 < all) { flying.push({ i: n / 4, x: g.x + MAN.w / 2 - cam, y: 0 }); audio.star(n / 4); }
    if (over > 70 && over < 900 && over % (calm ? 90 : 34) === 0) {
      const side = dice(over) > 0.5 ? 0.1 + dice(over * 3) * 0.16 : 0.74 + dice(over * 3) * 0.16, x = cam + W * side, y = H * (0.1 + dice(over * 5) * 0.34) - shift();
      for (let i = 0; i < 34; i++) {
        const a = (i / 34) * Math.PI * 2, v = 0.55 + dice(i * 3 + over) * 0.45, left = 62 + dice(i + over) * 30;
        bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.12, pull: 0.009, left, long: left, colour: cheer[(over + (i % 2)) % cheer.length] });
      }
    }
  }
  /** Where the world's first row is on the picture. At the end it sinks until only the top of the villa is seen. */
  const shift = () => Math.round(sky + (Math.max(sky, H * (W > H ? 0.84 : 0.79) - 32) - sky) * lift);

  const hills = (S: number, colour: string, speed: number, base: number, waves: [number, number, number][]) => {
    ctx.fillStyle = colour;
    for (let x = 0; x < W; x++) {
      const at = x + cam * speed, y = S + Math.round(base - waves.reduce((sum, [high, long, move]) => sum + high * Math.sin(at / long + move), 0));
      ctx.fillRect(x, y, 1, H - y);
    }
  };

  const draw = () => {
    const S = shift() + (shake ? Math.round(Math.sin(shake * 2.4) * shake * 0.22) : 0);
    const p = clamp((cam + W * 0.4) / (GATE - 60)), dark = clamp((p - 0.45) / 0.4), blow = clamp(Math.min(g.x - STORM[0] + 70, STORM[1] + 70 - g.x) / 90);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const over_ = ctx.createLinearGradient(0, 0, 0, S + 128);
    over_.addColorStop(0, css(hour('top', p)));
    over_.addColorStop(0.62, css(hour('middle', p)));
    over_.addColorStop(1, css(hour('low', p)));
    ctx.fillStyle = over_;
    ctx.fillRect(0, 0, W, H);
    if (mirrored) ctx.setTransform(-1, 0, 0, 1, W, 0);
    // Stars come out; the sun goes down behind the dunes, the moon comes up beside home, never in front of it.
    if (dark > 0) for (let i = 0; i < 130; i++) {
      ctx.fillStyle = css([235, 242, 255], dark * (0.35 + 0.65 * Math.abs(Math.sin(g.t * 0.02 + i * 2.4))) * (0.4 + 0.6 * dice(i * 9)));
      ctx.fillRect(Math.floor(dice(i * 1.9) * W * 1.1 - cam * 0.01), Math.floor(dice(i * 4.7) ** 1.4 * (S + 92)), i % 11 === 0 ? 2 : 1, 1);
    }
    const disc = (x: number, y: number, r: number, colour: string) => { ctx.fillStyle = colour; for (let j = -r; j <= r; j++) { const w = Math.round(Math.sqrt(r * r - j * j)); ctx.fillRect(Math.round(x) - w, Math.round(y) + j, w * 2, 1); } };
    const down = clamp(p / 0.5);
    if (down < 1) { const x = W * 0.72 - cam * 0.02, y = S + 50 + down * 74; disc(x, y, 17, css([255, 214, 140], 0.25)); disc(x, y, 12, css(blend([255, 246, 214], [255, 150, 90], down))); }
    const up = clamp((p - 0.55) / 0.35);
    if (up > 0) {
      const x = Math.round(W * 0.17), y = Math.round(S + 92 - up * (68 + sky * 0.45)), half = (r: number, j: number) => (Math.abs(j) < r ? Math.round(Math.sqrt(r * r - j * j)) : 0);
      disc(x, y, 14, css([190, 215, 255], 0.08 * up));
      ctx.fillStyle = css([246, 243, 226], up);
      for (let j = -9; j <= 9; j++) { const w = half(9, j), bite = half(9, j + 2); ctx.fillRect(x - w, y + j, bite ? Math.max(0, Math.min(w * 2, 5 - bite + w)) : w * 2, 1); } // a crescent: one round less another
    }

    hills(S, css(hour('far', p)), 0.12, 96, [[9, 63, 0.4], [5, 27, 2]]);
    // A caravan far away, and the old town with its square tower.
    ctx.fillStyle = css(blend(hour('far', p), hour('town', p), 0.7));
    for (let k = 0; k < 4; k++) CARAVAN.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === 'h') ctx.fillRect(Math.round(250 + k * 19 - cam * 0.17 + g.t * 0.02) + i, S + 84 + j + (k % 2), 1, 1); }));
    ctx.fillStyle = css(hour('town', p));
    const town = Math.round(330 - cam * 0.3);
    for (let i = 0; i < 26; i++) { const h = 9 + Math.floor(dice(i * 3.3) * 15), w = 11 + Math.floor(dice(i * 5.1) * 10); ctx.fillRect(town + i * 13, S + 112 - h, w, 40); if (i % 3 === 0) ctx.fillRect(town + i * 13, S + 110 - h, 2, 3); }
    ctx.fillRect(town + 142, S + 58, 18, 70); ctx.fillRect(town + 144, S + 50, 14, 10);
    for (let k = 0; k < 4; k++) ctx.fillRect(town + 144 + k * 4, S + 47, 2, 4);
    if (dark > 0) { ctx.fillStyle = css([255, 206, 122], dark * 0.8); for (let i = 0; i < 26; i++) if (dice(i * 7.1) > 0.4) ctx.fillRect(town + 4 + i * 13, S + 105 - Math.floor(dice(i * 2.2) * 4), 1, 2); }
    hills(S, css(hour('near', p)), 0.45, 120, [[7, 48, 1.2], [3, 17, 0]]);

    // The way itself. Water first: the banks stand before it.
    const left = Math.round(cam);
    land ??= country();
    world.setTransform(1, 0, 0, 1, 0, 0);
    world.clearRect(0, 0, W, H);
    world.setTransform(1, 0, 0, 1, 0, S);
    for (const [a, b] of WATER) {
      if (b < left || a > left + W) continue;
      const deep = world.createLinearGradient(0, 134, 0, 200);
      deep.addColorStop(0, '#3f93a8'); deep.addColorStop(1, '#123a5c');
      world.fillStyle = deep; world.fillRect(a - left, 134, b - a, H);
      for (let i = 0; i < (b - a) / 7; i++) { const x = a + ((dice(i * 3.7) * (b - a) + g.t * 0.05) % (b - a - 8)); world.fillStyle = i % 3 ? '#7cc3cf' : '#d6f1ef'; world.fillRect(Math.round(x) - left, 134 + Math.floor(dice(i * 9.1) ** 2 * 26), 3 + (i % 5), 1); }
    }
    if (g.camel.x + 70 > left && g.camel.x < left + W) {
      const x = Math.round(g.camel.x) - left, walks = g.camel.step !== 0;
      world.save();
      world.translate(x, CAMEL.y - 14);
      if (g.camel.goal === CAMEL.from && g.camel.x > CAMEL.from) { world.translate(CAMEL.w, 0); world.scale(-1, 1); }
      world.drawImage(camel[walks ? Math.floor(g.t / 11) % 2 : 0], 0, 0);
      world.restore();
      world.fillStyle = '#2f7f97'; world.globalAlpha = 0.72; world.fillRect(x - 2, 135, 54, 16); world.globalAlpha = 1; // its legs are in the water
      world.fillStyle = '#d6f1ef'; for (const at of [4, 9, 36, 41]) world.fillRect(x + at + (g.t % 24 < 12 ? 0 : 1), 135, 4, 1);
    }
    world.drawImage(land.strip, -left, 0);
    if (S + DEEP < H) { world.fillStyle = '#e0b57c'; world.fillRect(0, DEEP, W, H); }
    FLAGS.forEach((at, i) => {
      const x = at - left, on = g.flags[i];
      if (x < -20 || x > W + 20) return;
      world.fillStyle = '#6d4526'; world.fillRect(x, 100, 1, 28);
      world.fillStyle = on ? '#2997ff' : '#e9e2d2';
      for (let k = 0; k < 11; k++) world.fillRect(x + 1 + k, 101 + Math.round(Math.sin(g.t * 0.12 - k * 0.6) * (k / 7)), 1, 7 - (k > 8 ? k - 8 : 0));
    });
    for (const c of g.clouds) {
      if (c.drop > 90) continue;
      const x = c.x - left + (c.left > 0 && c.left < 26 ? (g.t % 4 < 2 ? 1 : -1) : 0), y = Math.round(c.y + c.drop);
      for (const [a, b, w, h, colour] of [[3, 4, 34, 6, '#c9dbee'], [0, 1, 40, 6, '#eef6ff'], [7, -4, 12, 6, '#eef6ff'], [17, -6, 14, 8, '#ffffff'], [2, 0, 36, 2, '#ffffff']] as const) { world.fillStyle = colour; world.fillRect(x + a, y + b, w, h); }
    }
    for (const b of g.boxes) {
      const x = b.x - left, y = Math.round(b.y - b.bump);
      for (const [a, c, w, h, colour] of [[0, 0, 16, 16, b.open ? '#33475c' : '#004f9e'], [1, 1, 14, 14, b.open ? '#5b7189' : '#0a84ff'], [1, 1, 14, 2, b.open ? '#7b90a6' : '#6cc1ff']] as const) { world.fillStyle = colour; world.fillRect(x + a, y + c, w, h); }
    }
    for (const d of dangers(g.clock)) {
      const x = Math.round(d.x) - left, y = Math.round(d.y);
      if (x < -12 || x > W + 12) continue;
      if (d.kind === 'scorpion') {
        world.save(); world.translate(x, y + 4); if (d.face > 0) world.scale(-1, 1);
        world.drawImage(sting, -7, -7); world.restore();
        continue;
      }
      for (let i = 0; i < 46; i++) { // a round tangle of dry twigs that turns as it rolls
        const a = dice(i * 2.3) * 6.283 + d.x * -0.16, r = Math.sqrt(dice(i * 5.9)) * 6.4;
        world.fillStyle = ['#8a6a35', '#6d4f26', '#b08c4c'][i % 3];
        world.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y - 1 + Math.sin(a) * r), 1 + (i % 2), 1);
      }
    }
    if (g.gate < 1) { world.fillStyle = '#7d5232'; const h = Math.round(34 * (1 - g.gate)); world.fillRect(GATE - left + 1, 128 - h, 5, h); world.fillStyle = '#20262e'; world.fillRect(GATE - left + 1, 128 - h, 5, 2); }
    // The evening lies over it: warm at first, blue at the end. Lamps, boxes and stars shine through.
    world.setTransform(1, 0, 0, 1, 0, 0);
    world.globalCompositeOperation = 'source-atop';
    world.fillStyle = css(hour('veil', p), 0.16 + 0.52 * dark);
    world.fillRect(0, 0, W, H);
    world.globalCompositeOperation = 'source-over';
    ctx.drawImage(front, 0, 0);
    if (dark > 0) { ctx.globalAlpha = dark; ctx.drawImage(land.lamps, -left, S); }
    if (g.lights > 0) { ctx.globalAlpha = g.lights; ctx.drawImage(land.lit, -left, S); }
    ctx.globalAlpha = 1;
    for (const b of g.boxes) if (!b.open) {
      const y = S + Math.round(b.y - b.bump);
      ctx.fillStyle = css([41, 151, 255], 0.16 + 0.08 * Math.sin(g.t * 0.08)); ctx.fillRect(b.x - left - 2, y - 2, 20, 20);
      ctx.fillStyle = '#0a84ff'; ctx.fillRect(b.x - left + 1, y + 3, 14, 12);
      ctx.fillStyle = '#ffffff';
      ASK.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '#') ctx.fillRect(b.x - left + 5 + i, y + 5 + j, 1, 1); }));
    }
    if (!g.won) g.stars.forEach((s, i) => { if (!s.got) ctx.drawImage(star, s.x - left - 3, S + Math.round(s.y - 3 + Math.sin(g.t * 0.07 + i) * 1.6)); });

    // The man himself, his boubou and the end of his turban in the wind.
    const pace = Math.abs(g.vx) > 0.25, look = !g.ground ? 'air' : pace ? `run${Math.floor(g.t / 5) % 4}` : 'still';
    if (!(g.immune > 40 && g.immune % 8 < 3)) {
      const gale = 1 + 2.2 * Math.max(0, blow), mx = Math.round(g.x) - left + MAN.w / 2, my = S + Math.round(g.y) + (landed > 3 ? 1 : 0);
      ctx.save();
      ctx.translate(mx, my);
      // The wind blows from home, so cloth flies back; without it, against the way he runs.
      const back = blow > 0 ? -1 : -g.face, reach = Math.min(9, 2 + Math.abs(g.vx) * 2.6 + Math.max(0, blow) * 4);
      for (let k = 0; k < reach; k++) {
        const wave = Math.round(Math.sin(g.t * 0.16 * gale - k * 0.7) * (0.4 + k * 0.17));
        ctx.fillStyle = '#e6dfcf'; ctx.fillRect(back * (4 + k) - (back < 0 ? 1 : 0), 5 + wave, 1, 2);
        if (k < reach - 2) { ctx.fillStyle = k % 3 ? '#2f8fe8' : '#1c66b4'; ctx.fillRect(back * (5 + k) - (back < 0 ? 1 : 0), 11 + Math.round(wave * 1.2), 1, Math.max(2, 5 - Math.floor(k / 2))); }
      }
      if (g.face < 0) ctx.scale(-1, 1);
      ctx.drawImage(man[look], -7, look === 'run1' || look === 'run3' ? -1 : 0);
      ctx.restore();
    }
    for (const b of bits) { ctx.fillStyle = b.colour; ctx.globalAlpha = clamp(b.left / (b.long * 0.55)) * 0.95; ctx.fillRect(Math.round(b.x) - left, S + Math.round(b.y), 1, 1); }
    ctx.globalAlpha = 1;

    if (blow > 0) { // sand in the air, in thin fast lines
      ctx.fillStyle = css([226, 178, 118], 0.3 * blow);
      ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 90; i++) {
        const far = dice(i * 2.7), x = W - ((g.t * (3 + far * 4) + dice(i) * W * 1.4 + cam) % (W + 40)), y = dice(i * 7.3) * (S + 140) + Math.sin(g.t * 0.05 + i) * 3;
        ctx.fillStyle = css([255, 226, 176], blow * (0.16 + far * 0.4));
        ctx.fillRect(Math.round(x), Math.round(y), 6 + Math.round(far * 18), 1);
      }
    }
    // Beyond the picture the sky goes on above and the sand below, each in one colour that turns to evening along with them.
    if (playing) {
      const beyond = [hour('top', p), blend([226, 183, 126], hour('veil', p), 0.16 + 0.52 * dark)].map((c) => css(blend(c, [226, 178, 118], 0.3 * blow)));
      edges.forEach((el, i) => { if (el.dataset.is !== beyond[i]) el.style.backgroundColor = el.dataset.is = beyond[i]; });
      tint(beyond[0]);
    }

    // The end: every star he found flies to its place in our logo, which is never mirrored.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (over > 110) {
      const { w, h, x, y } = mark(), filled = clamp((over - 120 - g.found.length * 4 - 40) / 70);
      if (!marks.length) marks = [logo(w, '#f5f8ff'), logo(w, '#ffcf4d')];
      if (filled > 0) { ctx.globalAlpha = filled; ctx.drawImage(marks[gold ? 1 : 0], x, y); ctx.globalAlpha = 1; }
      flying.forEach((f) => {
        const share = clamp((over - 120 - f.i * 4) / 46), s = 1 - (1 - share) ** 3, to = home[Math.round((f.i * home.length) / g.found.length)];
        const sx = mirrored ? W - f.x : f.x, sy = S + 116, tx = x + to[0] * w, ty = y + to[1] * h;
        ctx.globalAlpha = 1 - filled; // the logo itself stays clean
        ctx.drawImage(star, Math.round(sx + (tx - sx) * s + Math.sin(share * Math.PI) * (f.i % 2 ? 22 : -22)) - 3, Math.round(sy + (ty - sy) * s) - 3);
      });
      ctx.globalAlpha = 1;
      section.style.setProperty('--under', `${(((y + h) / H) * 100).toFixed(2)}%`);
    }

    // The words stand in the page's own type, over the boxes they came from.
    const css_ = each / (devicePixelRatio || 1), wide = section.clientWidth;
    g.boxes.forEach((b, i) => {
      const x = (b.x + BOX / 2 - cam) * css_, sign = signs[i];
      sign.style.opacity = String(b.rise * (1 - lift));
      sign.style.transform = `translate(${mirrored ? wide - x : x}px, ${(S + b.y - 7 - b.rise * 6) * css_}px) translate(-50%, -100%)`;
    });
    // One hint at a time, until it has been done once.
    const missed = g.boxes.some((b) => !b.open && g.x > b.x + 50 && g.x < b.x + 700), kind = !playing || over >= 0 ? '' : !auto ? (seen.run && seen.jump ? '' : 'keys') : !seen.jump ? 'tap' : missed && !seen.turn && way > 0 ? 'swipe' : '';
    if (section.dataset.tip !== kind) section.dataset.tip = kind;
  };

  let raf = 0, last = 0, acc = 0;
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    // The moment he comes home passes slowly.
    slow = over >= 0 && over < 34 && !calm ? 0.3 : 1;
    acc = Math.min(acc + (now - (last || now)) * slow, 100);
    last = now;
    while (acc >= 1000 / 60) { step(); acc -= 1000 / 60; }
    audio.go(playing ? clamp(wind(g) * 1.6) : 0, playing && over < 0);
    draw();
  };
  fresh();
  size(); // before the observer looks, so that its first look changes nothing (browsers note that as an error)
  new ResizeObserver(size).observe(section);
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !raf) { last = 0; raf = requestAnimationFrame(loop); }
    if (!visible && raf) { cancelAnimationFrame(raf); raf = 0; still(); audio.rest(); }
  }).observe(canvas);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { still(); audio.rest(); } else if (playing) audio.wake(); });
}
