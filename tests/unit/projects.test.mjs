// The three project pages: what each project must bring along (src/i18n.ts, src/site.ts, src/assets/work, public/film).
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { copy, fill, kindFor, kinds, langs, megabytes, pathFor } from '../../src/i18n.ts';
import { links, quiet } from '../../src/site.ts';

const items = copy.en.work.items;
const page = (lang, kind) => readFileSync(`dist${kindFor(lang, kind)}index.html`, 'utf8').replaceAll('&#39;', "'");
const card = (html, id) => html.split('data-piece="').find((part) => part.startsWith(`${id}"`));

test('the same projects, of the same kind and in the same order, in every language', () => {
  const list = (lang) => copy[lang].work.items.map((it) => [it.id, it.kind]);
  assert.deepEqual(list('fr'), list('en'));
  assert.deepEqual(list('ar'), list('en'));
  for (const kind of kinds) assert.ok(items.some((it) => it.kind === kind), kind);
  assert.ok(items.every((it) => kinds.includes(it.kind)));
});

test('every project has its three pictures, and there is no picture without a project', () => {
  const wanted = items.flatMap((it) => [1, 2, 3].map((n) => `${it.id}-${n}.webp`)).sort();
  assert.deepEqual(readdirSync('src/assets/work').filter((f) => !f.startsWith('.')).sort(), wanted);
});

test('every game has its film and the short piece its card plays, small enough to send', () => {
  const games = items.filter((it) => it.kind === 'games').map((it) => it.id);
  assert.deepEqual(readdirSync('public/film').filter((f) => !f.startsWith('.')).sort(), games.flatMap((id) => [`${id}-loop.mp4`, `${id}.mp4`]).sort());
  for (const id of games) {
    assert.ok(statSync(`public/film/${id}.mp4`).size < 8e6, `${id}.mp4`);
    assert.ok(statSync(`public/film/${id}-loop.mp4`).size < 1.6e6, `${id}-loop.mp4`);
  }
});

test('addresses belong to a project that exists, and every website has one', () => {
  for (const id of [...Object.keys(links), ...quiet]) assert.ok(items.some((it) => it.id === id), id);
  for (const it of items.filter((it) => it.kind === 'websites')) assert.match(links[it.id], /^https:\/\//, it.id);
});

test('Ark Home has no label, and the others say what they are (when dist exists)', { skip: !existsSync('dist/apps') }, () => {
  for (const lang of langs) {
    const { soon, store, visit } = copy[lang].work;
    const apps = page(lang, 'apps');
    assert.ok(card(apps, 'ark-home') && !card(apps, 'ark-home').includes('piece-label'), `${lang}: Ark Home`);
    assert.ok(card(apps, 'films').includes(soon) && card(apps, 'diwan').includes(store), `${lang}: films, Diwan`);
    assert.ok(card(page(lang, 'websites'), 'sqs').includes(visit), `${lang}: SQS`);
    assert.ok(card(page(lang, 'games'), 'sarag').includes(soon), `${lang}: Sarag`);
  }
});

test('the old address of the projects forwards to a page that exists', () => {
  const rules = readFileSync('public/_redirects', 'utf8').split('\n').filter((line) => line && !line.startsWith('#')).map((line) => line.split(/\s+/));
  for (const lang of langs) for (const old of [`${pathFor(lang)}projects`, `${pathFor(lang)}projects/`]) {
    assert.deepEqual(rules.filter(([from]) => from === old), [[old, kindFor(lang, 'games'), '301']]);
  }
  assert.ok(!['', 'fr/', 'ar/'].some((lang) => existsSync(`src/pages/${lang}projects`)), 'a page there would win over the rule');
});

test('the size of a film is written the way each language writes it', () => {
  assert.equal(megabytes(6_640_000, 'en'), '6.6 MB');
  assert.match(megabytes(6_640_000, 'fr'), /^6,6\sMo$/);
  assert.match(megabytes(6_640_000, 'ar'), /6\.6/, 'Western digits in Arabic too');
  assert.equal(fill('{s} seconds · {size}', { s: 30, size: '6.6 MB' }), '30 seconds · 6.6 MB');
});
