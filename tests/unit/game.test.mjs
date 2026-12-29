import test from 'node:test';
import assert from 'node:assert/strict';
import { begin, tick, steer, LAND, MAN, BOX, HOME } from '../../src/scripts/game-core.ts';

/** Plays like a visitor: runs home, jumps at edges and walls, stops under every box that is still closed. */
function play(mirrored, clumsy = 0) {
  const g = begin();
  const keys = { left: false, right: false, jump: false };
  const heard = [];
  while (!g.won && g.t < 60 * 120) {
    const box = g.boxes.find((b) => !b.open), mid = g.x + MAN.w / 2;
    const off = box ? box.x + BOX / 2 - mid : Infinity;
    let go = 1, jump = false;
    if (g.ground && off < 60) { // near a closed box: get under it, then jump
      go = Math.abs(off) < 3 ? 0 : Math.sign(off);
      jump = Math.abs(off) < 4 && Math.abs(g.vx) < 0.4;
    } else if (g.ground) {
      const at = g.x + MAN.w + 5;
      const under = [...LAND, ...g.clouds.filter((c) => c.left)].some((l) => at >= l.x && at <= l.x + l.w && l.y + 1 >= g.y + MAN.h);
      const wall = LAND.some((l) => at + 4 >= l.x && g.x < l.x && l.y < g.y + MAN.h - 3);
      jump = !under || wall;
      if (!under && g.falls < clumsy) jump = false; // walks straight into the gap
    } else jump = g.vy < 0;
    const forward = mirrored ? 'left' : 'right';
    keys.left = keys.right = false;
    if (go) keys[go > 0 ? forward : mirrored ? 'right' : 'left'] = true;
    keys.jump = jump;
    tick(g, steer(keys, mirrored), keys.jump);
    heard.push(...g.heard.splice(0));
  }
  for (let i = 0; i < 200; i++) tick(g, 0, false);
  return { g, heard };
}

for (const mirrored of [false, true]) {
  test(`the small game can be finished, read from the ${mirrored ? 'right' : 'left'}`, () => {
    const { g, heard } = play(mirrored);
    assert.ok(g.won, `stopped at ${Math.round(g.x)} after ${g.t} ticks and ${g.falls} falls`);
    assert.equal(g.boxes.filter((b) => b.open).length, 3);
    assert.equal(g.lights, 1);
    assert.ok(g.x >= HOME && g.x < HOME + 40, 'he ends up at his door');
    assert.equal(heard.filter((s) => s === 'home').length, 1);
  });
}

test('a fall costs only the way back to the last box', () => {
  const { g, heard } = play(false, 3);
  assert.equal(g.falls, 3);
  assert.equal(heard.filter((s) => s === 'fall').length, 3);
  assert.ok(g.won);
});

test('the gate stays shut while a box is closed', () => {
  const g = begin();
  Object.assign(g, { x: 1960, y: 100 });
  for (let i = 0; i < 600; i++) tick(g, 1, false);
  assert.equal(g.gate, 0);
  assert.equal(g.won, false);
});

test('the way home takes a good half minute', () => {
  const { g } = play(false);
  assert.ok(g.t > 60 * 20 && g.t < 60 * 60, `${(g.t / 60).toFixed(0)} s without a mistake`);
});
