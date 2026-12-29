// Finds a way through the small game without a mistake and with as many stars as possible, the way a player would: with
// jumps of different lengths, each begun at a different moment. Used by the unit tests and by the browser tests.
import { begin, tick } from '../src/scripts/game-core.ts';

/** `move(game)` says where he runs at every moment. The answer: for every tick whether the finger (or the key) is down. */
export function wayHome(move, wide = 160) {
  let beam = [{ g: begin(), jumps: [] }], best;
  for (let round = 0; round < 900 && beam.length; round++) {
    const next = new Map();
    for (const { g, jumps } of beam) for (const hold of [0, 3, 9, 20]) {
      if (hold ? !g.ground : !round) continue; // it begins with a tap: until then he waits
      const now = structuredClone(g), log = [...jumps];
      const go = (jump) => { tick(now, move(now), jump); now.heard.length = 0; log.push(jump); };
      if (!hold) for (let i = 0; i < 4; i++) go(false);
      else { for (let i = 0; i < hold; i++) go(true); for (let i = 0; i < 45 && !now.ground; i++) go(false); }
      if (now.falls || now.hits || now.boxes.some((b) => !b.open && now.x > b.x + 20)) continue;
      if (now.won) { if (!best || now.found.length > best.g.found.length) best = { g: now, jumps: log }; continue; }
      const key = `${log.length >> 2} ${now.x >> 1} ${now.found.length} ${now.ground}`;
      if (!next.has(key)) next.set(key, { g: now, jumps: log });
    }
    const lost = ({ g }) => g.stars.filter((s) => !s.got && s.x < g.x - 16).length;
    beam = [...next.values()].map((s) => [s, lost(s)]).sort(([a, m], [b, n]) => m - n || b.g.x - a.g.x).slice(0, wide).map(([s]) => s);
    if (best && beam.every((s) => lost(s) >= best.g.stars.length - best.g.found.length)) break;
  }
  return best;
}
