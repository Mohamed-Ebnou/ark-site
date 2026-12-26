// The three pages and how they relate, for search engines. The address comes from `site` in astro.config.mjs.
import type { APIRoute } from 'astro';
import { langs, pathFor } from '../i18n';

export const GET: APIRoute = ({ site }) => {
  const url = (path: string) => new URL(path, site).href;
  const alternates = [...langs.map((l) => [l, pathFor(l)]), ['x-default', pathFor('en')]]
    .map(([l, path]) => `<xhtml:link rel="alternate" hreflang="${l}" href="${url(path)}"/>`).join('');
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n` +
    langs.map((l) => `<url><loc>${url(pathFor(l))}</loc>${alternates}</url>\n`).join('') + '</urlset>\n',
    { headers: { 'Content-Type': 'application/xml' } },
  );
};
