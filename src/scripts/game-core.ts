// The small game's world: the level, and how the man and things move in it. Nothing here draws or needs a browser,
// so tests/unit/game.test.mjs can play it through. x grows on the way home; where one reads from right to left the page
// shows the same world in a mirror.

export const TALL = 160;
export const MAN = { w: 10, h: 19 };
export const BOX = 16;
/** Where the villa's gate stands, and where the way ends. */
export const GATE = 2022, HOME = 2175, LENGTH = 2420;

export type Land = { x: number; y: number; w: number; kind: 'sand' | 'roof' | 'wall' };
/** A cloud carries nobody for long: `left` counts down from the moment somebody stands on it. */
export type Cloud = { x: number; y: number; w: number; left: number; drop: number };
export type Box = { x: number; y: number; open: boolean; bump: number; rise: number };
export type Star = { x: number; y: number; got: boolean };
export type Sound = 'jump' | 'star' | 'box' | 'cloud' | 'fall' | 'gate' | 'home';

/** Everything solid reaches from its top down to the bottom of the picture. */
export const LAND: readonly Land[] = [
  { x: -60, w: 532, y: 128, kind: 'sand' }, { x: 176, w: 22, y: 112, kind: 'wall' },
  { x: 514, w: 176, y: 128, kind: 'sand' }, { x: 604, w: 24, y: 114, kind: 'wall' }, { x: 628, w: 62, y: 102, kind: 'wall' },
  { x: 740, w: 104, y: 112, kind: 'roof' }, { x: 880, w: 92, y: 95, kind: 'roof' }, { x: 1010, w: 122, y: 82, kind: 'roof' },
  { x: 1164, w: 88, y: 100, kind: 'roof' }, { x: 1288, w: 96, y: 116, kind: 'roof' },
  { x: 1652, w: 250, y: 128, kind: 'sand' }, { x: 1734, w: 20, y: 112, kind: 'wall' },
  { x: 1946, w: 560, y: 128, kind: 'sand' },
];
const CLOUDS = [[1414, 108], [1490, 97], [1568, 106]];
const BOXES = [[300, 74], [1062, 28], [1826, 74]];
const STARS = [
  [96, 108], [187, 88], [470, 92], [491, 84], [512, 92], [650, 80], [714, 78], [862, 66], [926, 74], [990, 58],
  [1148, 62], [1268, 78], [1470, 72], [1548, 74], [1628, 84], [1744, 86], [1902, 92], [1924, 84], [1946, 92],
];

export interface Game {
  x: number; y: number; vx: number; vy: number;
  face: 1 | -1;
  ground: boolean;
  /** Ticks left in which a jump still counts: just after an edge (late), just before landing (early). */
  late: number; early: number;
  held: boolean;
  t: number;
  boxes: Box[]; stars: Star[]; clouds: Cloud[];
  /** Where a fall puts him back: the start, then the last box he opened. */
  safe: { x: number; y: number };
  falls: number;
  /** 0..1: the gate, and then the lights of the villa. */
  gate: number; lights: number;
  won: boolean;
  /** What was just heard; whoever draws the game takes them out. */
  heard: Sound[];
}

const fresh = () => CLOUDS.map(([x, y]) => ({ x, y, w: 40, left: -1, drop: 0 }));

export function begin(): Game {
  return {
    x: 24, y: 128 - MAN.h, vx: 0, vy: 0, face: 1, ground: true, late: 0, early: 0, held: false, t: 0,
    boxes: BOXES.map(([x, y]) => ({ x, y, open: false, bump: 0, rise: 0 })),
    stars: STARS.map(([x, y]) => ({ x, y, got: false })),
    clouds: fresh(), safe: { x: 24, y: 128 - MAN.h }, falls: 0, gate: 0, lights: 0, won: false, heard: [],
  };
}

/** Which way the pressed keys lead: 1 is homeward, wherever home is drawn. */
export const steer = (keys: { left: boolean; right: boolean }, mirrored: boolean) =>
  ((Number(keys.right) - Number(keys.left)) * (mirrored ? -1 : 1)) as -1 | 0 | 1;

const RUN = 1.7, UP = -4.7, PULL = 0.27;

/** One sixtieth of a second. */
export function tick(g: Game, move: -1 | 0 | 1, jump: boolean) {
  g.t++;
  const all = g.boxes.every((b) => b.open);
  if (g.won) { move = g.x < HOME + 14 ? 1 : 0; jump = false; } // he walks the last steps by himself

  // Run, with a little weight; jump, higher the longer it is held.
  g.vx += (move * (g.won ? 0.9 : RUN) - g.vx) * (g.ground ? 0.2 : 0.12);
  if (Math.abs(g.vx) < 0.02) g.vx = 0;
  if (move) g.face = move;
  g.late = g.ground ? 6 : Math.max(0, g.late - 1);
  g.early = jump && !g.held ? 7 : Math.max(0, g.early - 1);
  g.held = jump;
  if (g.early && g.late) { g.vy = UP; g.early = g.late = 0; g.ground = false; g.heard.push('jump'); }
  g.vy = Math.min(5, g.vy + PULL * (g.vy < 0 && !jump ? 2.4 : 1));

  // One axis at a time against everything solid.
  const solid = [...LAND.map((l) => ({ ...l, h: 1e3 })), ...g.boxes.map((b) => ({ x: b.x, y: b.y, w: BOX, h: BOX }))];
  if (g.gate < 0.6) solid.push({ x: GATE, y: 60, w: 6, h: 1e3 });
  g.x = Math.max(0, g.x + g.vx);
  for (const s of solid) {
    if (g.x + MAN.w <= s.x || g.x >= s.x + s.w || g.y + MAN.h <= s.y + 0.01 || g.y >= s.y + s.h) continue;
    if (g.y + MAN.h - s.y <= 3) { g.y = s.y - MAN.h; continue; } // a lip this low is only a step
    g.x = g.vx > 0 ? s.x - MAN.w : s.x + s.w;
    g.vx = 0;
  }
  const feet = g.y + MAN.h;
  g.y += g.vy;
  g.ground = false;
  for (const s of solid) {
    if (g.x + MAN.w <= s.x || g.x >= s.x + s.w || g.y + MAN.h <= s.y || g.y >= s.y + s.h) continue;
    if (g.vy >= 0 && feet <= s.y + 0.01) { g.y = s.y - MAN.h; g.vy = 0; g.ground = true; }
    else if (g.vy < 0) {
      g.y = s.y + s.h;
      g.vy = 0.6;
      const box = g.boxes.find((b) => b.x === s.x && b.y === s.y);
      if (box) strike(g, box);
    }
  }
  // Clouds can be jumped onto from below, and let go soon after.
  for (const c of g.clouds) {
    const top = c.y + c.drop;
    if (g.vy >= 0 && g.x + MAN.w > c.x && g.x < c.x + c.w && feet <= top + 1.5 && g.y + MAN.h >= top && c.left !== 0) {
      g.y = top - MAN.h; g.vy = 0; g.ground = true;
      if (c.left < 0) { c.left = 38; g.heard.push('cloud'); }
    }
    if (c.left > 0) c.left--;
    if (c.left === 0) c.drop += 0.4 + c.drop * 0.06;
  }

  for (const s of g.stars) if (!s.got && Math.abs(s.x - g.x - MAN.w / 2) < 10 && Math.abs(s.y - g.y - MAN.h / 2) < 14) { s.got = true; g.heard.push('star'); }
  for (const b of g.boxes) { b.bump *= 0.75; if (b.open) b.rise = Math.min(1, b.rise + 0.05); }

  if (g.y > TALL + 30) {
    Object.assign(g, { x: g.safe.x, y: g.safe.y, vx: 0, vy: 0, clouds: fresh() });
    g.falls++;
    g.heard.push('fall');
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
