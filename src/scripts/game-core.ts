// The small game's world: the level, and how the man and things move in it. Nothing here draws or needs a browser,
// so tests/unit/game.test.mjs can play it through. x grows on the way home; where one reads from right to left the page
// shows the same world in a mirror.
// On the way: the desert, the roofs of an old town, clouds, an oasis with water to jump over, a camel that carries him
// across the widest water, a sandstorm that pushes him back, and home.

export const TALL = 160;
export const MAN = { w: 10, h: 19 };
export const BOX = 16;
/** Where the villa's gate stands, and where the way ends. */
export const GATE = 3662, HOME = 3815, LENGTH = 4060;

export type Land = { x: number; y: number; w: number; kind: 'sand' | 'roof' | 'wall' };
/** A cloud carries nobody for long: `left` counts down from the moment somebody stands on it. */
export type Cloud = { x: number; y: number; w: number; left: number; drop: number };
export type Box = { x: number; y: number; open: boolean; bump: number; rise: number };
export type Star = { x: number; y: number; got: boolean };
export type Sound = 'jump' | 'star' | 'box' | 'cloud' | 'fall' | 'splash' | 'ouch' | 'flag' | 'camel' | 'gate' | 'home';

/** Everything solid reaches from its top down to the bottom of the picture. */
export const LAND: readonly Land[] = [
  { x: -60, w: 532, y: 128, kind: 'sand' }, { x: 176, w: 22, y: 112, kind: 'wall' },
  { x: 514, w: 176, y: 128, kind: 'sand' }, { x: 604, w: 24, y: 114, kind: 'wall' }, { x: 628, w: 62, y: 102, kind: 'wall' },
  { x: 740, w: 104, y: 112, kind: 'roof' }, { x: 880, w: 92, y: 95, kind: 'roof' }, { x: 1010, w: 122, y: 82, kind: 'roof' },
  { x: 1164, w: 88, y: 100, kind: 'roof' }, { x: 1288, w: 96, y: 116, kind: 'roof' },
  // The oasis.
  { x: 1652, w: 150, y: 128, kind: 'sand' }, { x: 1846, w: 150, y: 128, kind: 'sand' }, { x: 1930, w: 20, y: 114, kind: 'wall' },
  { x: 2042, w: 56, y: 128, kind: 'sand' }, { x: 2140, w: 270, y: 128, kind: 'sand' }, { x: 2236, w: 20, y: 112, kind: 'wall' },
  // The storm, and the last stretch.
  { x: 2750, w: 170, y: 128, kind: 'sand' }, { x: 2944, w: 152, y: 128, kind: 'sand' }, { x: 3030, w: 20, y: 114, kind: 'wall' },
  { x: 3120, w: 422, y: 128, kind: 'sand' }, { x: 3374, w: 20, y: 112, kind: 'wall' },
  { x: 3586, w: 560, y: 128, kind: 'sand' },
];
/** Water instead of a drop, from here to there. */
export const WATER = [[1802, 1846], [1996, 2042], [2098, 2140], [2410, 2750]] as const;
/** The wind blows against him here. */
export const STORM = [2772, 3290] as const;
/** The camel waits at the near bank. Whoever stands on its back is carried to the other one. */
export const CAMEL = { from: 2422, to: 2702, y: 104, w: 46 };
/** Besides the boxes, places a fall leads back to. */
export const FLAGS = [1672, 2374, 2762] as const;
/** Scorpions walk to and fro between two points. */
const SCORPIONS = [[350, 420], [1864, 1916], [2162, 2220], [2274, 2330]];
/** Bushes roll with the wind, from the second point to the first, one every so many ticks. */
const BUSHES = [{ a: 2768, b: 2918, speed: 1.15, every: 190 }, { a: 3124, b: 3366, speed: 1.4, every: 230 }];
const CLOUDS = [[1414, 108], [1490, 97], [1568, 106]];
const BOXES = [[300, 74], [1062, 28], [3466, 74]];
const STARS = [
  [96, 108], [187, 88], [470, 92], [491, 84], [512, 92], [650, 80], [714, 78], [862, 66], [926, 74], [990, 58],
  [1148, 62], [1268, 78], [1470, 72], [1548, 74], [1628, 84],
  [1756, 108], [1824, 86], [1940, 88], [2019, 84], [2070, 106], [2119, 84], [2246, 86], [2510, 64], [2580, 58], [2650, 64],
  [2932, 92], [3040, 90], [3108, 92], [3250, 106], [3384, 86], [3542, 92], [3564, 84], [3586, 92],
];

export interface Game {
  x: number; y: number; vx: number; vy: number;
  face: 1 | -1;
  ground: boolean;
  /** Ticks left in which a jump still counts: just after an edge (late), just before landing (early). */
  late: number; early: number;
  held: boolean;
  /** Ticks in which a jump goes on rising although the finger is up again: even the shortest tap reaches a box. */
  lift: number;
  t: number;
  /** Ticks since he set out, until he is home. */
  clock: number; away: boolean;
  boxes: Box[]; stars: Star[]; clouds: Cloud[];
  /** The stars he has, in the order he found them. */
  found: number[];
  camel: { x: number; goal: number; step: number };
  /** He stands on the camel, or has just jumped up from it. */
  ride: boolean;
  flags: boolean[];
  /** Ticks left in which he can't steer, in which nothing hurts him, and (when he runs by himself) in which he waits. */
  hurt: number; immune: number; wait: number;
  /** Where a fall puts him back: the start, then the last box or flag. */
  safe: { x: number; y: number };
  falls: number; hits: number;
  /** 0..1: the gate, and then the lights of the villa. */
  gate: number; lights: number;
  won: boolean;
  /** What was just heard; whoever draws the game takes them out. */
  heard: Sound[];
}

const SAND = 128 - MAN.h;
const fresh = () => CLOUDS.map(([x, y]) => ({ x, y, w: 40, left: -1, drop: 0 }));
const waiting = () => ({ x: CAMEL.from, goal: CAMEL.from, step: 0 });

export function begin(): Game {
  return {
    x: 24, y: SAND, vx: 0, vy: 0, face: 1, ground: true, late: 0, early: 0, held: false, lift: 0, t: 0, clock: 0, away: false,
    boxes: BOXES.map(([x, y]) => ({ x, y, open: false, bump: 0, rise: 0 })),
    stars: STARS.map(([x, y]) => ({ x, y, got: false })), found: [],
    clouds: fresh(), camel: waiting(), ride: false, flags: FLAGS.map(() => false), hurt: 0, immune: 0, wait: 0,
    safe: { x: 24, y: SAND }, falls: 0, hits: 0, gate: 0, lights: 0, won: false, heard: [],
  };
}

/** Which way the pressed keys lead: 1 is homeward, wherever home is drawn. */
export const steer = (keys: { left: boolean; right: boolean }, mirrored: boolean) =>
  ((Number(keys.right) - Number(keys.left)) * (mirrored ? -1 : 1)) as -1 | 0 | 1;

/** On a phone he runs by himself, one way or the other. He is slower under a box that is still closed, so that one tap is
    enough to hit it, and stands still while the camel walks. */
export function runs(g: Game, way: 1 | -1): number {
  if (g.wait > 0 || (g.ride && g.camel.x !== g.camel.goal)) return 0;
  const under = g.ground && g.boxes.some((b) => !b.open && (way > 0 ? g.x + MAN.w > b.x - 24 && g.x < b.x + BOX - 2 : g.x < b.x + BOX + 24 && g.x + MAN.w > b.x + 2));
  return under ? way * 0.45 : way;
}

/** Where the scorpions and the bushes are so many ticks after he set out: the middle of each, on the ground. */
export function dangers(t: number) {
  const scorpions = SCORPIONS.map(([a, b], i) => {
    const way = b - a, at = (t * 0.34 + i * 37) % (2 * way);
    return { kind: 'scorpion' as const, x: a + (at < way ? at : 2 * way - at), y: 124, face: at < way ? 1 : -1 };
  });
  const bushes = BUSHES.flatMap(({ a, b, speed, every }, i) => {
    const x = b - ((t + i * 80) % every) * speed;
    return x < a ? [] : [{ kind: 'bush' as const, x, y: 122 - Math.abs(Math.sin(x * 0.075)) * 6, face: -1 }];
  });
  return [...scorpions, ...bushes];
}

/** How hard the wind pushes him back here, in dots a tick. */
export const wind = (g: Pick<Game, 'x' | 'clock'>) => (g.x > STORM[0] && g.x < STORM[1] ? 0.56 + 0.16 * Math.sin(g.clock * 0.045) : 0);

const RUN = 1.7, UP = -4.7, PULL = 0.27;

/** One sixtieth of a second. `move` is -1 to 1. */
export function tick(g: Game, move: number, jump: boolean) {
  g.t++;
  if (move || jump) g.away = true;
  if (g.away && !g.won) g.clock++;
  const all = g.boxes.every((b) => b.open);
  if (g.won) { move = g.x < HOME + 14 ? 1 : 0; jump = false; } // he walks the last steps by himself
  if (g.hurt > 0) { g.hurt--; move = 0; jump = false; }
  if (g.immune > 0) g.immune--;
  if (g.lift > 0) g.lift--;
  if (g.wait > 0) g.wait--;

  // The camel sets out once he is on its back, and comes back for him when he stands on the other bank.
  const c = g.camel, from = c.x;
  if (!g.ride && g.x < CAMEL.from - 6) c.goal = CAMEL.from;
  c.x = c.x < c.goal ? Math.min(c.goal, c.x + 1.25) : Math.max(c.goal, c.x - 1.25);
  c.step = c.x - from;
  if (g.ride) g.x += c.step;

  // Run, with a little weight; jump, higher the longer it is held.
  const push = g.ride || g.won ? 0 : wind(g) * (move ? 1 : 0.5);
  if (!g.hurt) g.vx += (move * (g.won ? 0.9 : RUN) - push - g.vx) * (g.ground ? 0.2 : 0.12);
  if (Math.abs(g.vx) < 0.02) g.vx = 0;
  if (move) g.face = move > 0 ? 1 : -1;
  g.late = g.ground ? 6 : Math.max(0, g.late - 1);
  g.early = jump && !g.held ? 7 : Math.max(0, g.early - 1);
  g.held = jump;
  if (g.early && g.late && !g.hurt) { g.vy = UP; g.lift = 5; g.early = g.late = 0; g.ground = false; g.heard.push('jump'); }
  g.vy = Math.min(5, g.vy + PULL * (g.vy < 0 && !jump && !g.lift && !g.hurt ? 2.4 : 1));

  // One axis at a time against everything solid.
  const solid = [...LAND.map((l) => ({ ...l, h: 1e3 })), ...g.boxes.map((b) => ({ x: b.x, y: b.y, w: BOX, h: BOX }))];
  if (g.gate < 0.6) solid.push({ x: GATE, y: 60, w: 6, h: 1e3 });
  g.x = Math.max(0, g.x + g.vx);
  for (const s of solid) {
    if (g.x + MAN.w <= s.x || g.x >= s.x + s.w || g.y + MAN.h <= s.y + 0.01 || g.y >= s.y + s.h) continue;
    if (g.y + MAN.h - s.y <= 3) { g.y = s.y - MAN.h; continue; } // a lip this low is only a step
    g.x = g.vx + (g.ride ? c.step : 0) > 0 ? s.x - MAN.w : s.x + s.w;
    g.vx = 0;
  }
  const feet = g.y + MAN.h;
  g.y += g.vy;
  g.ground = false;
  for (const s of solid) {
    if (g.x + MAN.w <= s.x || g.x >= s.x + s.w || g.y + MAN.h <= s.y || g.y >= s.y + s.h) continue;
    if (g.vy >= 0 && feet <= s.y + 0.01) { g.y = s.y - MAN.h; g.vy = 0; g.ground = true; g.ride = false; }
    else if (g.vy < 0) {
      g.y = s.y + s.h;
      g.vy = 0.6;
      const box = g.boxes.find((b) => b.x === s.x && b.y === s.y);
      if (box) strike(g, box);
    }
  }
  // Clouds can be jumped onto from below, and let go soon after.
  for (const cloud of g.clouds) {
    const top = cloud.y + cloud.drop;
    if (g.vy >= 0 && g.x + MAN.w > cloud.x && g.x < cloud.x + cloud.w && feet <= top + 1.5 && g.y + MAN.h >= top && cloud.left !== 0) {
      g.y = top - MAN.h; g.vy = 0; g.ground = true;
      if (cloud.left < 0) { cloud.left = 38; g.heard.push('cloud'); }
    }
    if (cloud.left > 0) cloud.left--;
    if (cloud.left === 0) cloud.drop += 0.4 + cloud.drop * 0.06;
  }
  // The camel's back.
  if (g.vy >= 0 && g.x + MAN.w > c.x && g.x < c.x + CAMEL.w && feet <= CAMEL.y + 1.5 && g.y + MAN.h >= CAMEL.y) {
    g.y = CAMEL.y - MAN.h; g.vy = 0; g.ground = true;
    if (!g.ride) { g.ride = true; c.goal = c.x - CAMEL.from < CAMEL.to - c.x ? CAMEL.to : CAMEL.from; g.heard.push('camel'); }
  }

  const middle = g.x + MAN.w / 2;
  g.stars.forEach((s, i) => { if (!s.got && Math.abs(s.x - middle) < 10 && Math.abs(s.y - g.y - MAN.h / 2) < 14) { s.got = true; g.found.push(i); g.heard.push('star'); } });
  for (const b of g.boxes) { b.bump *= 0.75; if (b.open) b.rise = Math.min(1, b.rise + 0.05); }
  FLAGS.forEach((x, i) => {
    if (g.flags[i] || Math.abs(x - middle) > 8) return; // passing it is enough, also in a jump
    g.flags[i] = true;
    g.safe = { x: x - 5, y: SAND };
    g.heard.push('flag');
  });
  if (!g.immune && !g.won) {
    const d = dangers(g.clock).find((d) => Math.abs(d.x - middle) < 8 && d.y + 4 > g.y + 4 && d.y - 4 < g.y + MAN.h - 1);
    if (d) ouch(g, middle < d.x ? -1 : 1);
  }

  const wet = WATER.some(([a, b]) => middle > a && middle < b) && g.y + MAN.h > 142;
  if (wet || g.y > TALL + 30) {
    Object.assign(g, { x: g.safe.x, y: g.safe.y, vx: 0, vy: 0, face: 1, clouds: fresh(), camel: waiting(), ride: false, hurt: 0, immune: 40, wait: 34 });
    g.falls++;
    g.heard.push(wet ? 'splash' : 'fall');
  }
  // Home: the gate knows him once all three boxes are open, and the lights come on as he walks in.
  if (all && g.x > GATE - 70 && g.gate < 1) { if (!g.gate) g.heard.push('gate'); g.gate = Math.min(1, g.gate + 0.03); }
  if (!g.won && g.gate === 1 && g.x > GATE + 24) { g.won = true; g.heard.push('home'); }
  if (g.won) g.lights = Math.min(1, g.lights + 0.02);
}

function strike(g: Game, b: Box) {
  b.bump = 5;
  if (b.open) return;
  b.open = true;
  g.safe = { x: b.x + 3, y: LAND.filter((l) => l.x <= b.x && l.x + l.w >= b.x + BOX).reduce((y, l) => Math.min(y, l.y), TALL) - MAN.h };
  g.heard.push('box');
}

/** Thrown back a little. The last three stars go back to where they were. */
function ouch(g: Game, way: 1 | -1) {
  Object.assign(g, { vx: way * 1.6, vy: -2.6, ground: false, late: 0, hurt: 22, immune: 110 });
  g.hits++;
  for (const i of g.found.splice(-3)) g.stars[i].got = false;
  g.heard.push('ouch');
}
