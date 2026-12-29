import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { OUTLINE, WINDOW, UPPER, LOWER, WIDTH, HEIGHT, MARK, inside, asciiMark } from '../../src/mark.ts';
import { others } from '../../src/scripts/ledger-core.ts';
import { regionCoverage, normalise, nearest } from '../../src/scripts/gl/glyph-math.ts';

// The owner's own drawing: ArkIcon.icon/Assets/mark-flat.svg in the Ark Home app, 1024 × 1024.
const MASTER = 'M330 243 H720 L868 391 V604 H694 V781 H304 L156 633 V420 H330 Z M340 428 H684 V596 H340 Z';
/** The corners of a path that uses only M, H, V, L and Z, one list for each of its shapes. */
const corners = (d) => d.split(/z/i).filter((part) => part.trim()).map((part) => {
  let x = 0, y = 0;
  return [...part.matchAll(/([MHVL])\s*(-?[\d.]+)(?:[\s,]+(-?[\d.]+))?/g)].map(([, step, a, b]) => {
    if (step === 'H') x = +a;
    else if (step === 'V') y = +a;
    else [x, y] = [+a, +b];
    return [x, y];
  });
});

test('the logo is the owner\'s drawing, point for point', () => {
  const [edge, window] = corners(MASTER);
  const back = (pts) => pts.map(([x, y]) => [Math.round((x * 178 + 156) * 1e6) / 1e6, Math.round((y * 178 + 243) * 1e6) / 1e6]);
  assert.deepEqual(back(OUTLINE), edge);
  assert.deepEqual(back(WINDOW), window);
  assert.deepEqual(corners(readFileSync('public/favicon.svg', 'utf8').match(/ d="([^"]+)"/)[1]), [edge, window], 'the tab icon too');
  assert.equal(corners(MARK.replace(/L/g, ' L')).flat().length, edge.length + window.length);
});

test('in 3D the logo is two halves, each the other turned 180°, and together they are the same drawing', () => {
  UPPER.forEach(([x, y], i) => {
    assert.ok(Math.abs(LOWER[i][0] - (WIDTH - x)) < 1e-9 && Math.abs(LOWER[i][1] - (HEIGHT - y)) < 1e-9, `corner ${i}`);
  });
  const step = 0.0317; // no point of this grid lies on an edge
  for (let x = step / 2; x < WIDTH; x += step) for (let y = step / 2; y < HEIGHT; y += step) {
    assert.equal(inside(UPPER, x, y) || inside(LOWER, x, y), inside(OUTLINE, x, y) && !inside(WINDOW, x, y), `at ${x}, ${y}`);
  }
});

test('the logo of the plain page is written in the given word, row by row', () => {
  const art = asciiMark(40, 'ark');
  const lines = art.split('\n');
  assert.equal(lines.length, 15);
  assert.match(art, /^[ark\s]+$/);
  assert.ok(lines[7].includes('  '), 'the window shows as a gap in the middle rows');
});

test('the counter on the first screen counts every other company, and nothing else', () => {
  assert.equal(others([
    'https://ark.example/',
    'https://ark.example/_astro/a.js',
    'https://tracker.example/pixel.gif',
    'https://fonts.example/f.woff2',
    'data:image/png;base64,AAAA',
    'blob:https://ark.example/9abc',
    // Files the visitor's own browser extensions put into every page.
    'chrome-extension://abcdef/inject.js',
    'moz-extension://1234/style.css',
    'safari-web-extension://5678/font.woff2',
    'not an address',
  ], 'https://ark.example'), 2);
});

test('glyph shape vectors measure ink per region and pick the closest letter', () => {
  // 4×6 cell, left half inked.
  const alpha = Array.from({ length: 24 }, (_, i) => (i % 4 < 2 ? 255 : 0));
  assert.deepEqual(regionCoverage(alpha, 4, 6), [1, 0, 1, 0, 1, 0]);
  const vectors = normalise([[0, 0, 0, 0, 0, 0], [0.5, 0, 0.5, 0, 0.5, 0], [0.5, 0.5, 0.5, 0.5, 0.5, 0.5]]);
  assert.deepEqual(vectors[2], [1, 1, 1, 1, 1, 1]);
  assert.equal(nearest(vectors, [0, 0, 0, 0, 0, 0]), 0, 'darkness is a space');
  assert.equal(nearest(vectors, [1, 0, 1, 0.1, 1, 0]), 1, 'a left edge picks the left-heavy glyph');
  assert.equal(nearest(vectors, [0.9, 1, 1, 0.9, 1, 1]), 2, 'brightness picks the dense glyph');
});
