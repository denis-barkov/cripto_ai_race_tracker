import { cloudflare } from '@cloudflare/vite-plugin';
import { defineConfig } from 'vite';

export default defineConfig({
  envDir: false,
  envPrefix: [],
  publicDir: '.race/assets',
  plugins: [cloudflare()],
  build: { sourcemap: false },
});
