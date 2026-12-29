// The three project pages: what each project must bring along (src/i18n.ts, src/site.ts, src/assets/work, public/film).
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { copy, fill, kinds, langs, megabytes, pageFor, pathFor, tabs } from '../../src/i18n.ts';
import { android, founders, links, partners, quiet, withOvercode } from '../../src/site.ts';

const items = copy.en.work.items, of = (kind) => items.filter((it) => it.kind === kind);
const page = (lang, kind) => readFileSync(`dist${pageFor(lang, kind)}index.html`, 'utf8').replaceAll('&#39;', "'");
const card = (html, id) => html.split('data-piece="').find((part) => part.startsWith(`${id}"`));
const work = 'src/assets/work', seen = (dir) => readdirSync(dir).filter((f) => !f.startsWith('.')).sort();

/** Width and height of a webp, from its header. */
function size(name) {
  const b = readFileSync(join(work, name)), kind = b.toString('latin1', 12, 16);
  if (kind === 'VP8X') return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
  if (kind === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  assert.equal(kind, 'VP8L', name);
  return [(b.readUInt32LE(21) & 0x3fff) + 1, ((b.readUInt32LE(21) >> 14) & 0x3fff) + 1];
}
const shape = (name) => { const [w, h] = size(name); return h / w; };

/** An app has three pictures, or one as long as there are no more. Tasufra is a bag with three apps in it. */
const alone = ['drive', 'elwessit', 'livrar'], bag = ['music', 'films', 'books'], leather = ['tasufra-back.webp', 'tasufra-front.webp'];
const screens = of('apps').flatMap((it) => (it.id === 'tasufra' ? bag : [it.id])).flatMap((id) => (alone.includes(id) ? [1] : [1, 2, 3]).map((n) => `${id}-${n}.webp`));
const stills = of('games').flatMap((it) => [1, 2, 3, 4].map((n) => `${it.id}-${n}.webp`));
/** Every page of every website: one picture for all languages, and one for each language in which it looks different. */
const tall = of('websites').flatMap((it) => (it.parts ?? ['']).flatMap((_, i) => {
  const all = `page-${it.id}-${i + 1}`;
  const own = langs.map((lang) => `${all}-${lang}`);
  return existsSync(join(work, `${all}.webp`)) ? [all, ...own.filter((name) => existsSync(join(work, `${name}.webp`)))] : own;
}));

test('the same projects, of the same kind and in the same order, in every language', () => {
  const list = (lang) => copy[lang].work.items.map((it) => [it.id, it.kind]);
  assert.deepEqual(list('fr'), list('en'));
  assert.deepEqual(list('ar'), list('en'));
  for (const kind of kinds) assert.ok(of(kind).length, kind);
  assert.ok(items.every((it) => kinds.includes(it.kind)));
});

test('every project has its pictures, and there is no picture without a project', () => {
  assert.deepEqual(seen(work), [...screens, ...leather, ...stills, ...tall.flatMap((name) => [`${name}.webp`, `${name}-phone.webp`])].sort());
});

test('all pictures of the apps have the shape of the same phone, so that they stand equally tall', () => {
  for (const name of screens) assert.ok(Math.abs(shape(name) - 1305 / 600) < 0.01, `${name}: ${size(name).join(' × ')}`);
});

test('the two halves of the bag fit on each other, and are no heavier than they need to be', () => {
  assert.deepEqual(size(leather[0]), size(leather[1]));
  for (const name of leather) assert.ok(statSync(join(work, name)).size < 2e5, name);
  for (const lang of langs) assert.equal(new Set(copy[lang].work.items.find((it) => it.id === 'tasufra').parts).size, bag.length, lang);
});

test('the pages of the websites are tall enough to scroll, on a computer and on a phone', () => {
  for (const name of tall) {
    assert.ok(size(`${name}.webp`)[0] === 1920 && shape(`${name}.webp`) > 1.4, name);
    assert.ok(size(`${name}-phone.webp`)[0] === 780 && shape(`${name}-phone.webp`) > 4, `${name}-phone`);
  }
});

test('every game has its film, and four strips with a name, a still and a short clip each', () => {
  const games = of('games').map((it) => it.id);
  for (const lang of langs) for (const it of copy[lang].work.items.filter((it) => it.kind === 'games')) assert.equal(new Set(it.parts).size, 4, `${lang}: ${it.id}`);
  for (const name of stills) assert.ok(Math.abs(shape(name) - 9 / 16) < 0.01, name);
  assert.deepEqual(seen('public/film'), games.flatMap((id) => [`${id}.mp4`, ...[1, 2, 3, 4].map((n) => `${id}-${n}.mp4`)]).concat('hands.mp4', 'villa.mp4').sort());
  for (const id of games) assert.ok(statSync(`public/film/${id}.mp4`).size < 8e6, `${id}.mp4`);
  const clips = seen('public/film').filter((f) => /-\d\.mp4$|^(hands|villa)/.test(f)).map((f) => statSync(join('public/film', f)).size);
  assert.ok(Math.max(...clips) < 7e5 && clips.reduce((a, b) => a + b) < 6e6, 'the clips play by themselves: they must stay small');
});

test('a page of websites asks only for pictures in its own language (when dist exists)', { skip: !existsSync('dist/websites') }, () => {
  for (const lang of langs) {
    const found = [...page(lang, 'websites').matchAll(/\/_astro\/page-([\w-]+?)-(\d)(?:-(en|fr|ar))?(-phone)?\.[\w-]+\.webp/g)];
    assert.equal(found.length, 2 * of('websites').flatMap((it) => it.parts ?? ['']).length, lang);
    for (const [, id, , of] of found) assert.ok(of === lang || (!of && !existsSync(join(work, `page-${id}-1-${lang}.webp`))), `${lang}: ${id} in ${of}`);
  }
});

test('the first name of the untitled game is nowhere on the site', () => {
  const old = new RegExp(['sar', 'ag'].join(''), 'i'); // written apart, so that this file doesn't bring it back
  const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
  for (const f of ['src', 'public', 'dist'].filter((d) => existsSync(d)).flatMap(walk)) {
    assert.doesNotMatch(f, old);
    if (/\.(html|js|css|ts|astro|json|txt|xml|svg)$/.test(f)) assert.doesNotMatch(readFileSync(f, 'utf8'), old, f);
  }
});

test('addresses belong to a project that exists, and every website has one', () => {
  for (const id of [...Object.keys(links), ...Object.keys(android), ...partners, ...quiet, ...withOvercode]) assert.ok(items.some((it) => it.id === id), id);
  for (const it of of('apps').filter((it) => links[it.id])) assert.match(links[it.id], /^https:\/\/apps\.apple\.com\/us\/app\/[\w%-]+\/id\d+$/, it.id);
  for (const [id, address] of Object.entries(android)) assert.ok(links[id] && /^https:\/\/play\.google\.com\/store\/apps\/details\?id=com\.[\w.]+$/.test(address), id);
  for (const it of items.filter((it) => it.kind === 'websites')) assert.match(links[it.id], /^https:\/\//, it.id);
});

test('an app shows its links in the App Store and on Google Play or nothing, a game that it is coming, a website that it can be visited (when dist exists)', { skip: !existsSync('dist/apps') }, () => {
  for (const lang of langs) {
    const { soon, partner, visit } = copy[lang].work;
    const apps = page(lang, 'apps');
    assert.ok(!apps.includes(soon), `${lang}: no app says that it is coming`);
    for (const { id } of of('apps')) {
      const shown = [...card(apps, id).matchAll(/<a href="([^"]+)"[^>]*>(App Store|Google Play)<\/a>/g)].map(([, href, name]) => `${name} ${href}`);
      assert.deepEqual(shown, [links[id] && `App Store ${links[id]}`, android[id] && `Google Play ${android[id]}`].filter(Boolean), `${lang}: ${id}`);
      if (!links[id]) assert.ok(!card(apps, id).includes('piece-label'), `${lang}: ${id}`);
    }
    assert.ok(card(page(lang, 'websites'), 'sqs').includes(visit), `${lang}: SQS`);
    for (const { id } of of('websites')) assert.equal(card(page(lang, 'websites'), id).includes(`piece-label">${partner}`), partners.includes(id), `${lang}: ${id}`);
    const games = page(lang, 'games');
    assert.ok(card(games, 'ichir').includes(soon) && !card(games, 'untitled').includes('piece-label'), `${lang}: the games`);
  }
});

test('what was made with Overcode says so, and nothing else does (when dist exists)', { skip: !existsSync('dist/apps') }, () => {
  for (const lang of langs) for (const { id } of of('apps')) {
    assert.equal(card(page(lang, 'apps'), id).includes(copy[lang].work.with), withOvercode.includes(id), `${lang}: ${id}`);
  }
});

test('every project has colours of its own: three for the day, three for the night (when dist exists)', { skip: !existsSync('dist/apps') }, () => {
  const all = kinds.flatMap((kind) => of(kind).map(({ id }) => card(page('en', kind), id).match(/data-colours="((?:#[0-9a-f]{6},?){6})"/)?.[1]));
  assert.ok(all.every(Boolean) && new Set(all).size === items.length);
});

test('the home page says who we are, and with whom (when dist exists)', { skip: !existsSync('dist/smart-home') }, () => {
  for (const lang of langs) {
    const html = readFileSync(`dist${pathFor(lang)}index.html`, 'utf8'), { who } = copy[lang].home;
    let at = 0;
    for (const words of [who.text, who.founders, ...founders, who.partners, 'Overcode']) assert.ok((at = html.indexOf(words, at)) > 0, `${lang}: ${words}, in this order`);
    for (const tab of tabs) assert.ok(html.includes(`<a href="${pageFor(lang, tab)}"`), `${lang}: ${tab}`);
  }
});

test('every page has a picture for link previews, the size the networks ask for', () => {
  const pages = ['home', ...tabs];
  assert.deepEqual(seen('public/share'), pages.map((page) => `${page}.jpg`).sort());
  for (const page of pages) {
    const b = readFileSync(`public/share/${page}.jpg`);
    let i = 2; // from marker to marker, until the one that tells the size
    while (![0xc0, 0xc2].includes(b[i + 1])) i += 2 + b.readUInt16BE(i + 2);
    assert.deepEqual([b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)], [1200, 630], page);
    assert.ok(b.length < 3e5, `${page}: WhatsApp leaves out heavy pictures`);
    if (existsSync('dist')) for (const lang of langs) assert.match(readFileSync(`dist${pageFor(lang, page)}index.html`, 'utf8'), new RegExp(`og:image" content="https://arkmauritania.com/share/${page}.jpg"`));
  }
});

test('the old address of the projects forwards to a page that exists', () => {
  const rules = readFileSync('public/_redirects', 'utf8').split('\n').filter((line) => line && !line.startsWith('#')).map((line) => line.split(/\s+/));
  for (const lang of langs) for (const old of [`${pathFor(lang)}projects`, `${pathFor(lang)}projects/`]) {
    assert.deepEqual(rules.filter(([from]) => from === old), [[old, pageFor(lang, 'games'), '301']]);
  }
  assert.ok(!['', 'fr/', 'ar/'].some((lang) => existsSync(`src/pages/${lang}projects`)), 'a page there would win over the rule');
});

test('the size of a film is written the way each language writes it', () => {
  assert.equal(megabytes(6_640_000, 'en'), '6.6 MB');
  assert.match(megabytes(6_640_000, 'fr'), /^6,6\sMo$/);
  assert.match(megabytes(6_640_000, 'ar'), /6\.6/, 'Western digits in Arabic too');
  assert.equal(fill('{s} seconds · {size}', { s: 30, size: '6.6 MB' }), '30 seconds · 6.6 MB');
});
