import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const site = 'https://ark.example';
const path = (r) => new URL(r.url ?? r, site).pathname;

// public/sw.js in a pretend browser: the saved copy is a Map, and files matching `broken` fail to download.
function worker(files, { saved = {}, broken = /$^/ } = {}) {
  const store = new Map(Object.entries(saved)), on = {};
  const get = async (f) => { if (broken.test(path(f))) throw new TypeError('no network'); return `new ${path(f)}`; };
  const cache = {
    add: async (f) => { store.set(f, await get(f)); },
    addAll: async (all) => { const got = await Promise.all(all.map(get)); all.forEach((f, i) => store.set(f, got[i])); },
    keys: async () => [...store.keys()].map((f) => ({ url: site + f })),
    match: async (r) => store.get(path(r)),
    delete: async (r) => store.delete(path(r)),
  };
  const self = {
    __PRECACHE__: files,
    registration: { active: Object.keys(saved).length ? {} : null },
    clients: { matchAll: async () => [], claim: async () => {} },
    addEventListener: (type, fn) => { on[type] = fn; },
  };
  vm.runInNewContext(readFileSync('public/sw.js', 'utf8'), {
    self, URL, fetch: get, location: { origin: site }, caches: { open: async () => cache, delete: async () => store.clear() },
  });
  const run = (type, event) => new Promise((ok, no) => {
    const settle = (p) => p.then(ok, no);
    on[type]({ ...event, waitUntil: settle, respondWith: settle });
  });
  return { store, run, open: (p, mode = 'navigate') => run('fetch', { request: { url: site + p, method: 'GET', mode } }) };
}

test('a first save is all or nothing', async () => {
  const good = worker(['/', '/a.js']);
  await good.run('install');
  assert.deepEqual([...good.store.keys()].sort(), ['/', '/a.js']);
  const bad = worker(['/', '/a.js', '/b.js'], { broken: /b\.js/ });
  await assert.rejects(bad.run('install'));
  assert.equal(bad.store.size, 0);
});

test('an update that fails half-way leaves the old copy whole', async () => {
  const w = worker(['/', '/a2.js', '/b2.js'], { saved: { '/': 'old page', '/a1.js': 'old script' }, broken: /b2/ });
  await assert.rejects(w.run('install'));
  assert.equal(w.store.get('/'), 'old page');
  assert.equal(w.store.get('/a1.js'), 'old script');
});

test('a finished update brings the new pages and drops files nobody needs', async () => {
  const w = worker(['/', '/a2.js'], { saved: { '/': 'old page', '/a1.js': 'old script' } });
  await w.run('install');
  await w.run('activate');
  assert.deepEqual(Object.fromEntries(w.store), { '/': 'new /', '/a2.js': 'new /a2.js' });
});

test('without the internet: saved files answer, an unknown address opens the home page', async () => {
  const w = worker([], { saved: { '/': 'home', '/fr/': 'accueil' }, broken: /./ });
  assert.equal(await w.open('/fr/?from=mail'), 'accueil');
  assert.equal(await w.open('/nowhere'), 'home');
  await assert.rejects(w.open('/photo.webp', 'no-cors'));
});
