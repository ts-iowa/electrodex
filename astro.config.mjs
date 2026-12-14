// @ts-check
import { defineConfig } from 'astro/config';
import preact from '@astrojs/preact';

// GitHub Pages serves the site from https://ts-iowa.github.io/electrodex/
export default defineConfig({
  site: 'https://ts-iowa.github.io',
  base: '/electrodex/',
  trailingSlash: 'always',
  output: 'static',
  integrations: [preact()],
  vite: {
    worker: { format: 'es' },
  },
});
