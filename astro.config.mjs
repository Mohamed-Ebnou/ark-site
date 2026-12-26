import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://arkmauritania.com',
  build: { inlineStylesheets: 'always' },
  vite: {
    build: {
      // Scripts stay as files so the Content-Security-Policy can be script-src 'self'.
      assetsInlineLimit: 0,
      // Without a list of browsers the CSS minifier keeps only one spelling of backdrop-filter, and the frosted glass
      // is gone in Safari before version 18.
      cssTarget: ['chrome111', 'edge111', 'firefox114', 'safari16.4', 'ios16.4'],
    },
  },
});
