import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { copy, tabs } from '../../src/i18n.ts';

const shape = (v, path = '') =>
  Array.isArray(v) ? [`${path}[${v.length}]`, ...v.flatMap((x, i) => shape(x, `${path}[${i}]`))]
  : v && typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => shape(x, path ? `${path}.${k}` : k))
  : [path];
const strings = (v) => (typeof v === 'string' ? [v] : Array.isArray(v) ? v.flatMap(strings) : v && typeof v === 'object' ? Object.values(v).flatMap(strings) : []);
const BANNED = /jellyfin|home ?assistant|homeassistant/i;

test('French and Arabic have exactly the keys English has', () => {
  const en = shape(copy.en);
  assert.deepEqual(shape(copy.fr), en);
  assert.deepEqual(shape(copy.ar), en);
});

test('no empty strings, no names the owner asked to keep off the site', () => {
  for (const [lang, c] of Object.entries(copy)) {
    for (const s of strings(c)) {
      assert.ok(s.trim().length > 0, `${lang}: empty string`);
      assert.doesNotMatch(s, BANNED, `${lang}: "${s}"`);
    }
  }
});

test('headlines carry no final period (unslop)', () => {
  for (const [lang, c] of Object.entries(copy)) {
    const parts = { ...c, ...c.kinds, ...c.home, ...c.lab };
    for (const key of ['home', 'doors', 'goals', 'who', 'steps', 'rented', 'yours', 'connected', 'offline', 'control', 'setup', 'reuse', 'dawn', 'start', ...tabs, 'next']) {
      assert.doesNotMatch(parts[key].title, /\.$/, `${lang}.${key}.title`);
    }
  }
});

test('the chapters of the smart home are numbered 01 to 07, without a gap', () => {
  for (const [lang, c] of Object.entries(copy)) {
    const numbers = ['rented', 'yours', 'connected', 'offline', 'control', 'setup', 'reuse'].map((key) => c[key].kicker.split(' ')[0]);
    assert.deepEqual(numbers, ['01', '02', '03', '04', '05', '06', '07'], lang);
  }
});

test('the company is Ark Labs and the system in the house is Ark Home: neither is called Ark alone', () => {
  for (const [lang, c] of Object.entries(copy)) for (const s of strings(c)) assert.doesNotMatch(s, /\bArk\b(?! (Labs|Home)\b)/, `${lang}: "${s}"`);
});

test('nothing is left of the chapter Cinema and its covers', () => {
  for (const c of Object.values(copy)) assert.ok(!('cinema' in c));
  assert.ok(!existsSync('public/media') && !existsSync('src/scripts/gl/cinema.ts'));
});

test('the credits name everyone whose licence asks for it, in every language', () => {
  const makers = ['DGG', 'Cesium', 'Khronos', 'Reom', 'ComplexAce', 'Hope', 'Jakub W', 'ESO/S. Brunier', 'OpenStreetMap', 'Blender Foundation', 'ICT-FaceKit', 'Olaf Frohn', 'ESA/Gaia/DPAC', 'mocap.cs.cmu.edu', 'King Fahd|Roi Fahd|الملك فهد'];
  for (const [lang, c] of Object.entries(copy)) for (const maker of makers) assert.match(c.credits.items.join('\n'), new RegExp(maker), `${lang}: ${maker}`);
});

test('nothing is left of the small print', () => {
  for (const c of Object.values(copy)) assert.ok(!('footer' in c));
  assert.ok(!existsSync('src/pages/edition'));
});

test('every page ends with a question of its own', () => {
  for (const [lang, c] of Object.entries(copy)) {
    const all = Object.values(c.contact.ask);
    assert.ok(new Set(all).size === Object.keys(c.contact.hello).length && all.every((s) => /[?؟]$/.test(s)), lang);
    assert.deepEqual(Object.keys(c.contact.ask), Object.keys(c.contact.hello), lang);
  }
});

test('on WhatsApp every page starts with a sentence of its own', () => {
  for (const [lang, c] of Object.entries(copy)) {
    const all = Object.values(c.contact.hello);
    assert.ok(new Set(all).size === tabs.length + 1 && all.every((s) => s.includes('Ark Labs')), lang);
  }
});

test('the built site never mentions the banned names (when dist exists)', { skip: !existsSync('dist') }, () => {
  const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
  for (const f of walk('dist').filter((f) => /\.(html|js|css)$/.test(f))) {
    assert.doesNotMatch(readFileSync(f, 'utf8'), BANNED, f);
  }
});

test('the built site carries the 3D models compressed, and they unpack to the originals (when dist exists)', { skip: !existsSync('dist') }, () => {
  for (const f of readdirSync('public/models')) {
    assert.deepEqual(gunzipSync(readFileSync(join('dist/models', f))), readFileSync(join('public/models', f)), f);
  }
});
