// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import securityHeaders from './integrations/security-headers.mjs';

export default defineConfig({
  site: 'https://aitorfunes.dev',
  i18n: { locales: ['es', 'en'], defaultLocale: 'es', routing: { prefixDefaultLocale: false } },
  integrations: [
    mdx(),
    sitemap({
      filter: (page) => !page.includes('/404'),
      i18n: { defaultLocale: 'es', locales: { es: 'es-ES', en: 'en-GB' } },
    }),
    securityHeaders(),
  ],
  trailingSlash: 'never',
  build: { format: 'file' },
  vite: { build: { chunkSizeWarningLimit: 800 } },
});
