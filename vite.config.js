import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Navigateurs intégrés (Facebook, Instagram, TikTok) : moteurs parfois anciens, et ils chargent mal les fichiers
// marqués « crossorigin ». Le site étant servi depuis son propre domaine, cet attribut est inutile : on le retire.
const noCrossorigin = {
  name: 'no-crossorigin',
  transformIndexHtml: { order: 'post', handler: (html) => html.replace(/\s+crossorigin(="[^"]*")?(?=[\s>])/g, '') }
};
const OLD_BROWSERS = ['chrome87', 'safari14', 'firefox78', 'edge88'];

export default defineConfig({
  // Sous-dossier éventuel de GitHub Pages, fourni par .github/workflows/deploy.yml ; « / » avec un nom de domaine
  base: (process.env.BASE_PATH || '').replace(/\/$/, '') + '/',
  plugins: [react(), noCrossorigin],
  // Le module Firebase contient des entiers BigInt, compris par tous ces navigateurs : inutile de le signaler
  build: { target: ['es2019', ...OLD_BROWSERS], cssTarget: OLD_BROWSERS, rolldownOptions: { checks: { toleratedTransform: false } } },
  server: { port: Number(process.env.PORT) || 5173, host: '127.0.0.1' }
});
