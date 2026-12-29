import test from 'node:test';
import assert from 'node:assert/strict';
import { begin, tick, steer, runs, wind, dangers, LAND, WATER, STORM, CAMEL, FLAGS, MAN, HOME, GATE } from '../../src/scripts/game-core.ts';
import { wayHome } from '../way-home.mjs';

/** With keys: always homeward, and standing still on the camel. */
const held = (g) => (g.ride && g.camel.x !== g.camel.goal ? 0 : 1);
const taps = wayHome((g) => runs(g, 1)), keys = wayHome(held);

/** Plays a way that was found once more, now through the keys of a page that reads from either side. */
function play(jumps, mirrored) {
  const g = begin(), heard = [];
  for (const jump of [...jumps, ...Array(260).fill(false)]) {
    const on = held(g) === 1;
    tick(g, steer({ left: on && mirrored, right: on && !mirrored }, mirrored), jump);
    heard.push(...g.heard.splice(0));
  }
  return { g, heard };
}
const put = (x, more = {}) => Object.assign(begin(), { x, y: 128 - MAN.h, ...more });
const run = (g, ticks, move = 0, jump = false) => { for (let i = 0; i < ticks; i++) tick(g, move, jump); return g; };

test('on a phone, taps alone bring him home, with every star, never turning back', () => {
  assert.ok(taps, 'there is a way');
  assert.equal(taps.g.found.length, taps.g.stars.length);
  assert.ok(taps.g.boxes.every((b) => b.open) && taps.g.flags.every(Boolean));
});

for (const mirrored of [false, true]) {
  test(`with keys he gets home too, with every star, read from the ${mirrored ? 'right' : 'left'}`, () => {
    const { g, heard } = play(keys.jumps, mirrored);
    assert.ok(g.won, `stopped at ${Math.round(g.x)}`);
    assert.equal(g.found.length, g.stars.length);
    assert.equal(g.lights, 1);
    assert.ok(g.x >= HOME && g.x < HOME + 40, 'he ends up at his door');
    assert.equal(heard.filter((s) => s === 'home').length, 1);
  });
}

test('the way home takes between half a minute and a minute without a mistake, and the clock stops at the door', () => {
  assert.ok(taps.g.clock > 60 * 30 && taps.g.clock < 60 * 60, `${(taps.g.clock / 60).toFixed(0)} s`);
  const { clock } = taps.g;
  assert.equal(run(structuredClone(taps.g), 100).clock, clock);
  assert.equal(run(begin(), 100).clock, 0, 'and starts only when he does');
});

test('running by himself he waits for nothing but a closed box, a fall and the camel', () => {
  assert.equal(runs(put(100), 1), 1);
  assert.equal(runs(put(100), -1), -1);
  assert.ok(runs(put(302), 1) < 0.6 && runs(put(302), -1) > -0.6, 'slower under a box');
  const open = put(302);
  open.boxes[0].open = true;
  assert.equal(runs(open, 1), 1);
  assert.equal(runs(put(100, { wait: 5 }), 1), 0);
});

test('a missed box can still be opened: he turns back for it', () => {
  const g = put(380, { immune: 1e4 });
  for (let i = 0; i < 400 && !g.boxes[0].open; i++) tick(g, runs(g, -1), g.ground && Math.abs(g.x + MAN.w / 2 - 308) < 9);
  assert.ok(g.boxes[0].open);
});

test('a fall leads back to the last box or flag, and water counts as a fall', () => {
  for (const [i, x] of FLAGS.entries()) {
    const g = run(put(x - 5), 2);
    assert.deepEqual([g.flags[i], g.safe.x], [true, x - 5]);
    for (const [a, b] of WATER) {
      Object.assign(g, { x: (a + b) / 2 - 5, y: 118, vx: 0, vy: 0, ride: false, camel: { x: CAMEL.from, goal: CAMEL.from, step: 0 } });
      const { falls } = g;
      for (let k = 0; k < 90 && g.falls === falls; k++) tick(g, 0, false);
      assert.deepEqual([g.falls, g.x], [falls + 1, x - 5], `water at ${a}`);
      assert.ok(LAND.some((l) => l.y === 128 && l.x < g.x && l.x + l.w > g.x + MAN.w), 'he stands on firm ground again');
    }
  }
});

test('the camel carries him over water that nobody can jump', () => {
  const [a, b] = WATER.at(-1);
  assert.ok(b - a > 300);
  const g = put(CAMEL.from + 16, { y: CAMEL.y - MAN.h - 4 });
  run(g, 10);
  assert.ok(g.ride);
  run(g, 260);
  assert.ok(g.falls === 0 && g.camel.x === CAMEL.to && g.x > CAMEL.to, `at ${Math.round(g.x)}`);
  run(g, 40, 1);
  assert.ok(!g.ride && g.ground && g.x > b - MAN.w, 'and he steps off on the other bank');
  // Fallen into the water, he finds it waiting where he needs it.
  Object.assign(g, { safe: { x: FLAGS[1], y: 128 - MAN.h }, y: 400 });
  run(g, 1);
  assert.equal(g.camel.x, CAMEL.from);
});

test('the storm pushes him back, but he gets on against it', () => {
  const calm = run(put(1660), 60, 1).x - 1660;
  const g = put(3150, { clock: 1000, away: true, immune: 1e4 }), storm = run(g, 60, 1).x - 3150;
  assert.ok(storm > 20 && storm < calm * 0.8, `${storm.toFixed(0)} against ${calm.toFixed(0)} dots a second`);
  assert.equal(wind({ x: STORM[0] - 1, clock: 0 }), 0);
});

test('a scorpion or a bush throws him back and costs three stars, which can be found again', () => {
  for (const kind of ['scorpion', 'bush']) {
    const clock = Array.from({ length: 600 }, (_, i) => i + 1).find((t) => dangers(t).some((d) => d.kind === kind)), { x } = dangers(clock).find((d) => d.kind === kind);
    const g = put(x - 12, { clock: clock - 1, away: true });
    for (const i of [0, 1, 2, 3, 4]) { g.stars[i].got = true; g.found.push(i); }
    for (let i = 0; i < 30 && !g.hits; i++) tick(g, 1, false);
    assert.equal(g.hits, 1, kind);
    assert.deepEqual([g.found, g.stars.slice(0, 5).map((s) => s.got)], [[0, 1], [true, true, false, false, false]]);
    assert.ok(g.vx < 0 && g.falls === 0 && g.immune > 0);
  }
});

test('nothing lies in wait where he comes back to, and none walks through a wall', () => {
  for (let t = 0; t < 4000; t += 7) for (const d of dangers(t)) {
    if (d.kind === 'scorpion') for (const x of FLAGS) assert.ok(Math.abs(d.x - x) > 25, `${Math.round(d.x)} beside the flag at ${x}`);
    assert.ok(!LAND.some((l) => l.kind === 'wall' && d.x + 5 > l.x && d.x - 5 < l.x + l.w), `${d.kind} in the wall at ${Math.round(d.x)}`);
    assert.ok(LAND.some((l) => l.kind === 'sand' && d.x >= l.x && d.x <= l.x + l.w), `${d.kind} without ground at ${Math.round(d.x)}`);
  }
});

test('the gate stays shut while a box is closed', () => {
  const g = run(put(GATE - 60), 600, 1);
  assert.equal(g.gate, 0);
  assert.equal(g.won, false);
});
