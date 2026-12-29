import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { groundOf, rgb } from '../../src/scripts/ground.ts';

// src/scripts/theme.js in a pretend browser, on a phone set to dark or to light. `theme` is what the page shows.
function visit({ dark = false, chosen = null, blocked = false, iphone = false } = {}) {
  const classes = [], root = { dataset: {}, classList: { add: (name) => classes.push(name) } }, on = {}, device = { matches: dark, addEventListener: (type, fn) => { on[type] = fn; } }, saved = { 'ark-theme': chosen };
  vm.runInNewContext(readFileSync('src/scripts/theme.js', 'utf8'), {
    document: { documentElement: root },
    matchMedia: () => device,
    CSS: { supports: (name) => iphone && name === '-webkit-touch-callout' },
    addEventListener: (type, fn) => { on[type] = fn; },
    get localStorage() {
      if (blocked) throw new Error('storage is blocked');
      return { getItem: (key) => saved[key] ?? null };
    },
  });
  return { saved, classes, get theme() { return root.dataset.theme; }, sets: (to) => { device.matches = to; on.change(); }, returns: (persisted) => on.pageshow({ persisted }) };
}

test('the site is as dark as the device', () => {
  assert.equal(visit({ dark: true }).theme, 'dark');
  assert.equal(visit({ dark: false }).theme, 'light');
  assert.equal(visit({ dark: true, blocked: true }).theme, 'dark', 'also with storage blocked');
});

test('what the visitor chose wins, and an old word for the day is no choice', () => {
  assert.equal(visit({ dark: true, chosen: 'light' }).theme, 'light');
  assert.equal(visit({ dark: false, chosen: 'dark' }).theme, 'dark');
  assert.equal(visit({ dark: true, chosen: 'story' }).theme, 'dark'); // kept by the moon button until 29 December 2026
});

test('it follows the device while the page is open, unless the visitor chose', () => {
  const free = visit({ dark: false });
  free.sets(true);
  assert.equal(free.theme, 'dark');
  const own = visit({ dark: false, chosen: 'light' });
  own.sets(true);
  assert.equal(own.theme, 'light');
});

test('coming back to a page shows what was chosen on another one meanwhile', () => {
  const page = visit({ dark: false });
  page.saved['ark-theme'] = 'dark';
  page.returns(false);
  assert.equal(page.theme, 'light', 'a page that is loaded has just looked');
  page.returns(true);
  assert.equal(page.theme, 'dark');
});

test('only an iPhone gets its colours laid on the page', () => {
  assert.deepEqual(visit({ iphone: true, dark: true }).classes, ['under']);
  assert.deepEqual(visit().classes, []);
});

test('the one plain colour of a page is a clean one, by day and by night', () => {
  const rainbow = ['#ffcf73', '#fff1cf', '#8fb0ff'].flatMap(rgb); // gold, cream and blue: together they would be grey
  assert.equal(groundOf(rainbow), 'rgb(255, 221, 152)');
  const spread = (colour) => { const all = colour.match(/\d+/g).map(Number); return Math.max(...all) - Math.min(...all); };
  assert.ok(spread(groundOf(rainbow)) > 100);
});
