import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig, type Plugin } from 'vite';

// La porta è fissa: deve coincidere con il Callback URL registrato su CCP.
const PORT = 8377;

/** Limita l'app ai soli servizi che usa davvero. */
const POLICY = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' https://images.evetech.net",
  "connect-src 'self' https://esi.evetech.net https://login.eveonline.com https://zkillboard.com https://r2z2.zkillboard.com https://api.eve-scout.com https://market.fuzzwork.co.uk https://developers.eveonline.com https://registry.npmjs.org",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

const contentPolicy: Plugin = {
  name: 'content-policy',
  apply: 'build',
  transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: POLICY }, injectTo: 'head-prepend' }],
};

export default defineConfig({
  plugins: [svelte(), contentPolicy],
  base: './',
  server: { port: PORT, strictPort: true },
  preview: { port: PORT, strictPort: true },
  worker: { format: 'es' },
  build: { target: 'es2023', chunkSizeWarningLimit: 900 },
});
