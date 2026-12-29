import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// public/sw.js in a pretend browser that still has the copy of the site that could be saved until 29 December 2026.
test('a saved copy of the old site goes, and what is open loads once more', async () => {
  const on = {}, copies = new Set(['ark-offline']), done = [];
  const self = {
    addEventListener: (type, fn) => { on[type] = fn; },
    skipWaiting: () => done.push('takes over at once'),
    registration: { unregister: async () => done.push('signs off') },
    clients: { matchAll: async () => [{ url: '/games/', navigate: (to) => done.push(`opens ${to}`) }] },
  };
  vm.runInNewContext(readFileSync('public/sw.js', 'utf8'), { self, Promise, caches: { keys: async () => [...copies], delete: async (name) => copies.delete(name) } });
  on.install();
  await new Promise((ok, no) => { on.activate({ waitUntil: (p) => p.then(ok, no) }); });
  assert.equal(copies.size, 0);
  assert.deepEqual(done, ['takes over at once', 'signs off', 'opens /games/']);
  assert.ok(!('fetch' in on), 'and it answers nothing itself');
});
