/* Après « vite build » : une page HTML par adresse fixe et par paire (titre, description et photo corrects pour Google,
   WhatsApp, etc.), la page 404, et, si l'adresse du site est connue, sitemap.xml et robots.txt. */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { applyShop, SHOP } from '../src/config.js';
import { applyHome, fmt, HOME, SEED_PRODUCTS } from '../src/data.js';
import { readAll, readDoc } from '../src/lib/rest.js';

// Catalogue et réglages du moment, lus dans la base ; si elle est injoignable ou encore vide, ceux du code
const [shop, home, stored] = await Promise.all([readDoc('settings/shop'), readDoc('settings/home'), readAll('products')]).catch((e) => { console.warn(`Base injoignable, catalogue de départ utilisé : ${e.message}`); return []; });
applyShop(shop); applyHome(home);
const products = stored?.length ? stored.filter((p) => p.active !== false) : SEED_PRODUCTS;

const dist = new URL('../dist/', import.meta.url);
const site = (process.env.SITE_URL || '').replace(/\/$/, ''); // ex. : https://exclusivityshoes.fr
const html = readFileSync(new URL('index.html', dist), 'utf8');
const root = html.match(/href="([^"]*)favicon\.svg"/)[1]; // « / » ou le sous-dossier de GitHub Pages
// Les deux polices sont demandées en même temps que le code : la page n'est mise en forme qu'une fois
const fonts = readdirSync(new URL('assets/', dist)).filter((f) => /^(archivo-latin-wdth|instrument-sans-latin-wght)-normal.*\.woff2$/.test(f));
const base = html.replace('</title>', `</title>${fonts.map((f) => `<link rel="preload" href="${root}assets/${f}" as="font" type="font/woff2" crossorigin />`).join('')}`);
const bare = (h) => h.replace(/<!--cadre-->[\s\S]*<!--\/cadre-->/, ''); // l'admin n'a pas l'en-tête de la boutique
const PAGES = {
  boutique: ['Toutes les baskets', 'Toutes les baskets Exclusivityshoes : filtrez par pointure en stock, style et couleur.'],
  'livraison-retours': ['Livraison et retours', 'Délais, prix de livraison, retours et remboursements.'],
  contact: ['Nous contacter', 'Contactez la boutique Exclusivityshoes.'],
  cgv: ['Conditions générales de vente', 'Conditions générales de vente de la boutique Exclusivityshoes.'],
  'mentions-legales': ['Mentions légales', 'Mentions légales du site Exclusivityshoes.'],
  confidentialite: ['Confidentialité', 'Comment Exclusivityshoes utilise et protège vos données.'],
  suivi: ['Suivre ma commande', 'Suivez votre commande avec son numéro et votre adresse e-mail.'],
  compte: ['Mon compte'], favoris: ['Mes favoris'], panier: ['Panier'], commande: ['Commande'], confirmation: ['Commande enregistrée'], admin: ['Admin']
};
const PRIVATE = ['compte', 'favoris', 'panier', 'commande', 'confirmation', 'admin', 'suivi'];
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const page = (path, title, desc, hidden, photo) => {
  let h = base;
  const put = (re, value) => { h = h.replace(re, (_, before) => before + esc(value)); };
  if (title) { h = h.replace(/<title>.*?<\/title>/, () => `<title>${esc(title)} | ${esc(SHOP.name)}</title>`); put(/(property="og:title" content=")[^"]*/, title); }
  if (desc) { put(/(name="description" content=")[^"]*/, desc); put(/(property="og:description" content=")[^"]*/, desc); }
  let extra = hidden ? '<meta name="robots" content="noindex" />' : site ? `<link rel="canonical" href="${site}/${path}" /><meta property="og:url" content="${site}/${path}" />` : '';
  if (site) extra += photo ? `<meta property="og:image" content="${esc(photo)}" />`
    : `<meta property="og:image" content="${site}/img/partage.jpg" /><meta property="og:image:width" content="1200" /><meta property="og:image:height" content="630" />`;
  return h.replace('</head>', extra + '</head>');
};
const cut = HOME.slides.find((s) => s.active !== false)?.cut;
const first = cut && !cut.startsWith('fs:') && `${root}img/${cut}`;
writeFileSync(new URL('index.html', dist), page('', '', '')
  .replace('</title>', !first ? '</title>' : `</title><link rel="preload" as="image" imagesrcset="${first}-s.webp 620w, ${first}.webp 1107w" imagesizes="(max-width: 640px) 96vw, 58vw" fetchpriority="high" />`)
  .replace('<!--/cadre-->', '<main><section class="hero"></section></main><!--/cadre-->'));
for (const [p, [t, d]] of Object.entries(PAGES)) writeFileSync(new URL(`${p}.html`, dist), p === 'admin' ? bare(page(p, t, d, true)) : page(p, t, d, PRIVATE.includes(p)));
writeFileSync(new URL('404.html', dist), bare(page('', '', '', true))); // tout le reste (admin, paire ajoutée depuis) : le site affiche la bonne page

// Photo d'une paire pour les aperçus de liens : celles ajoutées dans l'admin sont écrites dans un vrai fichier
async function preview(p) {
  const img = p.images?.[0];
  if (!img || !site) return '';
  if (/^https?:/.test(img)) return img;
  if (!img.startsWith('fs:')) return `${site}/img/${img}.webp`;
  const d = await readDoc(`photos/${img.slice(3)}`).catch(() => null);
  const m = /^data:image\/(\w+);base64,(.+)$/.exec(d?.data || '');
  if (!m) return '';
  mkdirSync(new URL('img/paires/', dist), { recursive: true });
  writeFileSync(new URL(`img/paires/${p.id}.${m[1]}`, dist), Buffer.from(m[2], 'base64'));
  return `${site}/img/paires/${p.id}.${m[1]}`;
}
mkdirSync(new URL('produit/', dist), { recursive: true });
for (const p of products) {
  writeFileSync(new URL(`produit/${p.id}.html`, dist), page(`produit/${p.id}`, p.name, `${p.name} à ${fmt(p.price)}. ${p.desc || ''}`.trim(), false, await preview(p)));
}
if (site) {
  const urls = ['', ...Object.keys(PAGES).filter((p) => !PRIVATE.includes(p)), ...products.map((p) => `produit/${p.id}`)].map((p) => `  <url><loc>${site}/${p}</loc></url>`).join('\n');
  writeFileSync(new URL('sitemap.xml', dist), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
  writeFileSync(new URL('robots.txt', dist), `User-agent: *\nAllow: /\nSitemap: ${site}/sitemap.xml\n`);
}

// Rappel de ce qui manque avant d'ouvrir
const missing = [!SHOP.email && !SHOP.phone && 'contact (e-mail ou téléphone)', !SHOP.paypalEmail && 'compte PayPal', ...Object.entries({ company: 'raison sociale', status: 'forme juridique', address: 'adresse', siret: 'SIRET', director: 'responsable de la publication', mediator: 'médiateur' }).map(([k, v]) => !SHOP.legal[k] && v)].filter(Boolean);
if (missing.length) console.log(`\nÀ compléter dans l'admin (Réglages) avant l'ouverture : ${missing.join(', ')}.`);
