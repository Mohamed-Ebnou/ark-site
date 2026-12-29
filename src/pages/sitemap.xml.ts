// The home page and the three project pages in their three languages, and how they relate, for search engines. The
// address comes from `site` in astro.config.mjs.
import type { APIRoute } from 'astro';
import { kindFor, kinds, langs, pathFor, type Lang } from '../i18n';

export const GET: APIRoute = ({ site }) => {
  const url = (path: string) => new URL(path, site).href;
  const alternates = (at: typeof pathFor) => [...langs.map((l) => [l, at(l)]), ['x-default', at('en')]]
    .map(([l, path]) => `<xhtml:link rel="alternate" hreflang="${l}" href="${url(path)}"/>`).join('');
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n` +
    [pathFor, ...kinds.map((kind) => (l: Lang) => kindFor(l, kind))].flatMap((at) => langs.map((l) => `<url><loc>${url(at(l))}</loc>${alternates(at)}</url>\n`)).join('') + '</urlset>\n',
    { headers: { 'Content-Type': 'application/xml' } },
  );
};
