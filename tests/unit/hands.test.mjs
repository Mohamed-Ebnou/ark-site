// The hands that play cards: a page of their own in public/hands, packed from another repository (`npm run hands`), and the
// tab that leads to it (src/components/Experimental.astro).
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { copy, langs, pageFor } from '../../src/i18n.ts';

const hands = JSON.parse(readFileSync('src/hands.json', 'utf8')), home = 'public/hands', at = (lang) => (lang === 'en' ? '' : `${lang}/`);
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
const page = (lang) => readFileSync(`${home}/${at(lang)}index.html`, 'utf8');
const folder = `${home}/files/${readdirSync(`${home}/files`)[0]}`, script = readFileSync(`${folder}/hands.js`, 'utf8');

test('the hands have a page in every language, and all pages share one set of files', () => {
  assert.equal(readdirSync(`${home}/files`).length, 1, 'an older version is still there');
  for (const lang of langs) {
    const html = page(lang), files = folder.replace('public', '');
    assert.ok(html.includes(`<html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}" data-visitor data-files="${files}/">`), lang);
    assert.ok(html.includes(`<script type="module" src="${files}/hands.js">`), lang);
    assert.ok(html.includes(`id="home" href="${pageFor(lang, 'experimental')}"`), `${lang}: the way back`);
    assert.ok(html.includes('<meta name="robots" content="noindex">'), `${lang}: search engines find the tab, not this`);
  }
  const names = walk(folder).map((f) => f.slice(folder.length + 1));
  for (const name of ['hand.bin', 'hand.json', 'light.bin', 'light.json', 'moves.json', 'sleeve.bin', 'sleeve.json', 'wood.jpg', 'colour-2k.jpg', 'colour-4k.jpg', 'relief-2k.jpg', 'relief-4k.jpg', 'cards/back.jpg', 'three-licence.txt']) assert.ok(names.includes(name), name);
});

test('only the finished page is here: nothing of the workshop, no photo, no address of another company', () => {
  assert.ok(walk(home).every((f) => /\.(html|js|json|bin|jpg)$|three-licence\.txt$/.test(f)));
  for (const f of walk(home).filter((f) => /\.(html|js|json)$/.test(f))) {
    const text = readFileSync(f, 'utf8');
    assert.doesNotMatch(text, /\/Users\/|localhost|claude|Copy this moment<|card-hands/i, f);
    if (f.endsWith('.html')) assert.doesNotMatch(text, /(src|href)="(https?:)?\/\//, f);
  }
  assert.match(script.slice(0, 200), /three\.js .*MIT/, 'the licence of three.js asks to be named in every copy');
});

test('the tab says which version it is and how much a visitor downloads, as it really is', () => {
  const heavy = (skip) => walk(folder).filter((f) => !f.includes(skip) && !f.endsWith('.txt')).reduce((sum, f) => sum + (/\.(jpg)$/.test(f) ? statSync(f).size : gzipSync(readFileSync(f)).length), 0);
  assert.ok(Math.abs(heavy('-2k.') / hands.computer - 1) < 0.03, `computer: ${heavy('-2k.')}, said ${hands.computer}`);
  assert.ok(Math.abs(heavy('-4k.') / hands.phone - 1) < 0.03, `phone: ${heavy('-4k.')}, said ${hands.phone}`);
  assert.ok(hands.computer < 12e6 && hands.phone < 9e6);
  for (const lang of langs) assert.ok(copy[lang].lab.next.body.includes(String(hands.version + 1)), `${lang}: what comes next is the version after this one`);
});

test('in the built site the hands are compressed, unpack to the originals, and stay out of the offline copy (when dist exists)', { skip: !existsSync('dist/hands') }, () => {
  for (const f of walk(folder)) {
    const built = readFileSync(f.replace('public', 'dist'));
    assert.deepEqual(f.endsWith('.bin') ? gunzipSync(built) : built, readFileSync(f), f);
  }
  const list = JSON.parse(readFileSync('dist/sw.js', 'utf8').match(/__PRECACHE__ = (\[.*?\]);/)[1]);
  assert.ok(list.includes('/experimental/') && !list.some((f) => /^\/(hands|film)\//.test(f)));
  for (const lang of langs) {
    const html = readFileSync(`dist${pageFor(lang, 'experimental')}index.html`, 'utf8');
    assert.equal(html.split(`href="/hands/${at(lang)}"`).length - 1, 2, `${lang}: the picture and the button lead to the hands`);
    assert.ok(html.includes(copy[lang].lab.hands.version.replace('{n}', hands.version)), lang);
  }
});
