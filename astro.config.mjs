// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://hartov.ru',
  trailingSlash: 'never',
  integrations: [
    sitemap({
      customPages: ['https://hartov.ru/trackadvent/'],
    }),
  ],
  build: {
    inlineStylesheets: 'auto',
  },
});
