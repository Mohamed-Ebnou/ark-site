// Pure classification of the browser's resource timing entries. No imports.

export interface Entry { name: string; initiatorType: string; transferSize?: number; encodedBodySize?: number }
export interface Row { path: string; kind: string; bytes: number; own: boolean }

const KIND: Record<string, string> = {
  navigation: 'page', script: 'script', link: 'style', css: 'style', img: 'image',
  fetch: 'data', xmlhttprequest: 'data', other: 'other',
};

export function kindOf(e: Entry): string {
  const ext = e.name.split('?')[0].split('.').pop()?.toLowerCase() ?? '';
  if (['woff', 'woff2', 'ttf', 'otf'].includes(ext)) return 'font';
  if (['js', 'mjs'].includes(ext)) return 'script';
  if (ext === 'css') return 'style';
  if (['png', 'jpg', 'jpeg', 'webp', 'svg', 'avif', 'gif'].includes(ext)) return 'image';
  if (ext === 'mp4') return 'film';
  return KIND[e.initiatorType] ?? 'other';
}

/** Splits entries into rows; `own` is false for anything not from this site's origin. */
export function classify(entries: Entry[], origin: string) {
  const rows: Row[] = [];
  for (const e of entries) {
    let url: URL;
    try { url = new URL(e.name); } catch { continue; }
    // Only what travels over the web counts. Not data: and blob:, and not the files a visitor's own browser extensions
    // slip into every page (chrome-extension:, moz-extension:, safari-web-extension:).
    if (!/^https?:$/.test(url.protocol)) continue;
    const own = url.origin === origin;
    rows.push({
      path: own ? url.pathname + url.search : url.href,
      kind: kindOf(e),
      bytes: Math.max(e.transferSize ?? 0, e.encodedBodySize ?? 0),
      own,
    });
  }
  const thirdParty = rows.filter((r) => !r.own).length;
  const bytes = rows.reduce((s, r) => s + (r.own ? r.bytes : 0), 0);
  const byKind: Record<string, number> = {};
  for (const r of rows) if (r.own) byKind[r.kind] = (byKind[r.kind] ?? 0) + r.bytes;
  return { rows, thirdParty, bytes, byKind };
}

/** "12 kB", "1.2 MB"; « 1,2 Mo » in French. Always in Western digits, like every number on the site. */
export function formatBytes(n: number, lang = 'en'): string {
  const [value, unit] = n < 1e6 ? [n / 1e3, 'kilobyte'] : [n / 1e6, 'megabyte'];
  return new Intl.NumberFormat(`${lang}-u-nu-latn`, { style: 'unit', unit, maximumFractionDigits: value < 10 ? 1 : 0 }).format(value);
}
