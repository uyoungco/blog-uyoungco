// @ts-check
import mdx from '@astrojs/mdx';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://uyoung.co',
  trailingSlash: 'always',
  integrations: [mdx(), react(), sitemap()],
});
