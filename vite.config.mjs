import { readFile } from 'node:fs/promises';
import { cloudflare } from '@cloudflare/vite-plugin';
import { defineConfig } from 'vite';

export default defineConfig({
  envDir: false,
  envPrefix: [],
  publicDir: '.race/assets',
  plugins: [cloudflare(), {
    name: 'public-social-metadata',
    async transformIndexHtml(html) {
      const config = JSON.parse(await readFile('.race/assets/data/public.json', 'utf8'));
      if (!config.site) return html;
      const site = config.site;
      const image = new URL('share-card.png', site).href;
      return html.replace('<!-- public-social -->', [
        '<link rel="canonical" href="' + site + '">',
        '<meta property="og:url" content="' + site + '">',
        '<meta property="og:image" content="' + image + '">',
        '<meta name="twitter:image" content="' + image + '">',
      ].join('\n  '));
    },
  }],
  build: { sourcemap: false },
});
