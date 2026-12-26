import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// src/scripts/lang.js in a pretend browser. Returns where the visitor ends up, and a way to press a language link.
function visit(address, languages, { chosen = null, blocked = false } = {}) {
  const url = new URL(address, 'https://ark.example'), on = {}, saved = { 'ark-lang': chosen };
  let at = address;
  const context = {
    location: { pathname: url.pathname, search: url.search, hash: url.hash, replace: (to) => { at = to; } },
    navigator: { languages },
    addEventListener: (type, fn) => { on[type] = fn; },
    get localStorage() {
      if (blocked) throw new Error('storage is blocked');
      return { getItem: (k) => saved[k] ?? null, setItem: (k, v) => { saved[k] = v; } };
    },
  };
  vm.runInNewContext(readFileSync('src/scripts/lang.js', 'utf8'), context);
  return { at, saved, listens: 'click' in on, press: (hreflang) => on.click({ target: { closest: () => (hreflang ? { hreflang } : null) } }) };
}

test('the main address opens in the main language of the phone or computer', () => {
  assert.equal(visit('/', ['fr-FR', 'en-US']).at, '/fr/');
  assert.equal(visit('/', ['ar-MR', 'fr']).at, '/ar/');
  assert.equal(visit('/', ['en-GB', 'fr']).at, '/');
  assert.equal(visit('/', ['es-ES', 'ar', 'en']).at, '/ar/', 'the first one the site speaks');
  assert.equal(visit('/', ['es-ES']).at, '/', 'English when it speaks none of them');
  assert.equal(visit('/?from=card#contact', ['fr']).at, '/fr/?from=card#contact', 'the rest of the address is kept');
});

test('a language chosen on the site wins over the device, and shared links stay as shared', () => {
  assert.equal(visit('/', ['fr-FR'], { chosen: 'en' }).at, '/');
  assert.equal(visit('/', ['en-US'], { chosen: 'ar' }).at, '/ar/');
  assert.equal(visit('/fr/', ['ar'], { chosen: 'ar' }).at, '/fr/');
  const page = visit('/fr/', ['fr-FR']);
  page.press(null);
  assert.equal(page.saved['ark-lang'], null, 'other links are no choice of language');
  page.press('en');
  assert.equal(page.saved['ark-lang'], 'en');
});

test('with storage blocked nobody is moved, so the language links always work', () => {
  assert.equal(visit('/', ['fr-FR'], { blocked: true }).at, '/');
  assert.equal(visit('/fr/', ['fr-FR'], { blocked: true }).listens, false);
});
