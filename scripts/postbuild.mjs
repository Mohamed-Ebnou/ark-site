// After `astro build`: pack the 3D files, allow the few inline scripts in the security policy, and refuse
// to ship if a name the owner asked to keep off the site appears anywhere.
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';

const dist = new URL('../dist/', import.meta.url).pathname;

async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    out.push(...(entry.isDirectory() ? await walk(p) : [p]));
  }
  return out;
}

const files = (await walk(dist)).sort();
// Cloudflare compresses text and code on its own, but not 3D models. src/scripts/gl/util.ts unpacks these, and the page of
// the hands (public/hands) its own.
for (const f of files.filter((f) => /\.(glb|bin)$/.test(f))) await writeFile(f, gzipSync(await readFile(f), { level: 9 }));

// Scripts are files, which the Content-Security-Policy in _headers allows by their address ('self'). The few lines
// written into the page itself (ThemeScript, LangScript, RepairScript) are allowed by their fingerprint.
const inline = new Set();
for (const f of files.filter((f) => f.endsWith('.html'))) {
  for (const [, code] of (await readFile(f, 'utf8')).matchAll(/<script>([^]*?)<\/script>/g)) {
    inline.add(`'sha256-${createHash('sha256').update(code).digest('base64')}'`);
  }
}
const headersPath = join(dist, '_headers');
const headers = await readFile(headersPath, 'utf8');
await writeFile(headersPath, headers.replace("script-src 'self'", ["script-src 'self'", ...inline].join(' ')));

// The owner asked that these never appear on the site.
const banned = /jellyfin|home ?assistant|homeassistant/i;
const offenders = [];
for (const f of files) {
  if (!/\.(html|js|css|json|txt|xml|svg)$/.test(f)) continue;
  if (banned.test(await readFile(f, 'utf8'))) offenders.push(relative(dist, f));
}
if (offenders.length) {
  console.error('postbuild: banned names found in', offenders);
  process.exit(1);
}

// Easy to forget, and invisible on the page itself.
const home = await readFile(join(dist, 'index.html'), 'utf8');
if (home.includes('//ark.example')) console.warn('postbuild: NOT READY TO PUBLISH: the address is still https://ark.example (set `site` in astro.config.mjs)');
if (!/href="(mailto:|https:\/\/wa\.me\/)/.test(home)) console.warn('postbuild: no way to contact Ark Labs on the page yet (set email and whatsapp in src/site.ts)');
