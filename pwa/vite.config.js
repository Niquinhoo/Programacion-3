import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { cloudflare } from '@cloudflare/vite-plugin';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [react(), VitePWA({ registerType: 'prompt', workbox: { clientsClaim: true }, manifest: false, includeAssets: ['manifest.json', 'icons/*.png', 'fonts/*.ttf'] }), cloudflare()],
});
