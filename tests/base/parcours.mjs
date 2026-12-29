/* Le vrai site dans un vrai navigateur, sur une base de test : inscription, commande, puis chaque page de l'admin.
   « fonctions » essaie chaque action, « vues » photographie chaque page et cherche les débordements.
   Lancé par GitHub (.github/workflows/deploy.yml). Les captures d'écran sont gardées avec le résultat. */
import { mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';

const VIEWS = process.argv[2] === 'vues';
const SITE = 'http://127.0.0.1:5190';
const DB = 'http://127.0.0.1:8080/v1/projects/exclusiviter-2711d/databases/(default)/documents/';
const PASS = { chef: 'essai-chef-' + Date.now(), client: 'essai-client-' + Date.now(), vendeur: 'essai-vendeur-' + Date.now() };
mkdirSync('captures', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--outDir', 'essai', '--port', '5190', '--host', '127.0.0.1'], { stdio: 'ignore', detached: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (what, f, ms = 8000) => { const end = Date.now() + ms; let last; while (Date.now() < end) { try { last = await f(); if (last) return last; } catch (e) { last = e.message; } await sleep(150); } throw new Error(`${what} (dernier état : ${JSON.stringify(last)?.slice(0, 200)})`); };
const same = (what, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${what} : ${JSON.stringify(a)} au lieu de ${JSON.stringify(b)}`); };
const val = (v) => { const [t, x] = Object.entries(v)[0]; return t === 'integerValue' || t === 'doubleValue' ? Number(x) : t === 'mapValue' ? Object.fromEntries(Object.entries(x.fields || {}).map(([k, y]) => [k, val(y)])) : t === 'arrayValue' ? (x.values || []).map(val) : x; };
const read = async (path) => { const r = await fetch(DB + path, { headers: { Authorization: 'Bearer owner' } }); if (r.status === 404) return null; const d = await r.json(); return d.fields ? val({ mapValue: d }) : (d.documents || []).map((x) => ({ id: x.name.split('/').pop(), ...val({ mapValue: x }) })); };
const stock = async (id, size) => (await read('products/' + id)).stock[size];

const browser = await chromium.launch({ channel: 'chrome' });
const noise = [];
let quiet = false; // erreurs attendues (mauvais mot de passe…)
async function visitor(name, size = { width: 1366, height: 850 }) {
  const c = await browser.newContext({ viewport: size, locale: 'fr-FR', timezoneId: 'Europe/Paris', acceptDownloads: true });
  const p = await c.newPage();
  p.setDefaultTimeout(8000);
  // Journal : messages affichés et requêtes en échec, montrés quand une étape échoue
  p.log = [];
  await p.exposeFunction('__say', (t) => { if (t && p.log.at(-1) !== t) p.log.push(t); });
  await p.addInitScript(() => { new MutationObserver(() => { const t = document.querySelector('.toast, .adm-toast'); if (t?.innerText.trim()) window.__say(t.innerText.trim()); }).observe(document, { subtree: true, childList: true, characterData: true }); });
  p.on('requestfailed', (r) => p.log.push(`${r.method()} ${r.url().slice(0, 140)} : ${r.failure()?.errorText}`));
  p.on('response', (r) => { if (r.status() >= 400 || r.url().includes('/villes/')) p.log.push(`${r.status()} ${r.url().slice(0, 140)}`); });
  p.on('pageerror', (e) => noise.push(`${name} ${p.url()} : ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error' && !quiet) noise.push(`${name} ${p.url()} : ${m.text().slice(0, 300)}`); });
  return p;
}
let bad = 0, count = 0;
async function step(name, f, page) {
  count++;
  const t = Date.now();
  try { await f(); console.log(`✔ ${name} (${Date.now() - t} ms)`); }
  catch (e) { bad++; console.log(`✖ ${name}\n    ${e.message.split('\n').slice(0, 6).join('\n    ')}`); if (page?.log.length) console.log(`    journal : ${page.log.filter((x) => !x.includes('ERR_ABORTED')).slice(-5).join(' | ').slice(0, 500)}`); await page?.screenshot({ path: `captures/ECHEC-${bad}.png` }).catch(() => {}); quiet = false; await page?.goto(SITE + (page === chef ? '/admin' : '/')).catch(() => {}); } // la suite repart d'une page propre
}
const field = (p, label) => p.locator('label.adm-field', { hasText: label }).locator('input, textarea, select').first();
const pick = async (p, id, typed, option) => { await p.locator('#' + id).click(); if (typed) await p.locator('#' + id).fill(typed); await p.getByRole('option', { name: option }).first().click(); };
const text = (p, sel) => p.locator(sel).first().innerText();
const has = (p, t) => until(`texte absent : ${t}`, () => p.getByText(t).first().isVisible());
const open = async (p, path) => { await p.goto(SITE + path); await p.waitForLoadState('load'); };
async function slide(p) {
  const track = p.locator('.slide-commit__track');
  await track.scrollIntoViewIfNeeded(); await sleep(400);
  const t = await track.boundingBox();
  await p.mouse.move(t.x + 29, t.y + t.height / 2); await p.mouse.down();
  await p.mouse.move(t.x + t.width - 8, t.y + t.height / 2, { steps: 25 }); await p.mouse.up();
}
const add = async (p, id, size) => { await open(p, '/produit/' + id); await p.locator('.sizes').getByRole('button', { name: size, exact: true }).click(); await p.locator('.buy').getByRole('button', { name: 'Ajouter au panier' }).click(); await until('panier', () => p.locator('.drawer--right.is-open .line').first().isVisible()); };
const guest = async (v) => { await v.locator('#email').fill('lea.visiteuse@exemple.fr'); await v.locator('#prenom').fill('Léa'); await v.locator('#nom').fill('Martin'); await v.locator('#tel').fill('0612345678'); await v.locator('#adresse').fill('12 rue de la République'); await v.locator('#cp').fill('69003'); await until('Lyon', async () => (await v.locator('#ville').inputValue()) === 'Lyon'); };
const empty = async (p) => { await p.evaluate(() => { localStorage.setItem('exs_cart', '[]'); localStorage.removeItem('exs_promo'); }); await open(p, '/panier'); };
const toast = (p, t) => until(`message absent : ${t}`, async () => (await text(p, '.adm-toast')).includes(t));

await until('site de test', async () => (await fetch(SITE)).ok, 20000);
const chef = await visitor('admin'), v = await visitor('visiteur'), cl = await visitor('client');
const DRIFT = 'nike-air-max-90-drift', PLUS = 'nike-air-max-plus', AF1 = 'nike-air-force-1-07-flyease';
let num;

const main = async () => {
/* ---------- Premier administrateur ---------- */
await step('admin : le premier compte demande seulement nom, e-mail, mot de passe', async () => {
  quiet = true; await open(chef, '/admin');
  await has(chef, 'Créer le compte administrateur'); quiet = false;
  same('champs', await chef.locator('.adm-login input').evaluateAll((l) => l.map((x) => x.name)), ['name', 'email', 'password']);
  await chef.getByRole('button', { name: 'Créer mon compte' }).click(); await has(chef, 'Indiquez votre nom.');
  await chef.locator('[name=name]').fill('Chef Boutique'); await chef.locator('[name=email]').fill('chef@exemple.fr'); await chef.locator('[name=password]').fill(PASS.chef);
  await chef.screenshot({ path: 'captures/admin-creation.png' });
  await chef.getByRole('button', { name: 'Créer mon compte' }).click();
  await until('tableau de bord', async () => (await text(chef, '.adm-top h1')) === 'Tableau de bord');
  await until('catalogue de départ', async () => (await read('products')).length === 6 && (await read('settings/shop'))?.freeShip === 100);
  same('rôle', (await read('users'))[0].role, 'admin');
}, chef);
await step('admin : déconnexion, mauvais puis bon mot de passe, plus de création possible', async () => {
  await chef.getByRole('button', { name: 'Se déconnecter' }).click();
  await has(chef, 'Espace administrateur');
  same('champs', await chef.locator('.adm-login input').evaluateAll((l) => l.map((x) => x.name)), ['email', 'password']);
  quiet = true;
  await chef.locator('[name=email]').fill('chef@exemple.fr'); await chef.locator('[name=password]').fill('mauvais-mot'); await chef.getByRole('button', { name: 'Se connecter' }).click();
  await has(chef, 'Adresse e-mail ou mot de passe incorrect.');
  quiet = false;
  await chef.locator('[name=password]').fill(PASS.chef); await chef.getByRole('button', { name: 'Se connecter' }).click();
  await until('tableau de bord', async () => (await text(chef, '.adm-top h1')) === 'Tableau de bord');
  await chef.reload(); await until('toujours connecté', async () => (await text(chef, '.adm-top h1')) === 'Tableau de bord');
}, chef);

/* ---------- Boutique et commande sans compte ---------- */
await step('boutique : catalogue, bandeau, contact', async () => {
  await open(v, '/');
  await until('6 paires', async () => (await v.locator('.card:not(.skel)').count()) >= 6);
  const bar = await text(v, '.announce');
  for (const t of ['Livraison offerte dès 100 €', 'Exclusivityshoes@gmail.com', '+34 611 33 10 32']) if (!bar.includes(t)) throw new Error('bandeau sans ' + t);
  if (/démonstration/i.test(await v.locator('body').innerText())) throw new Error('mention de démonstration');
  same('téléphone', await v.locator('.footer__contact a').nth(1).getAttribute('href'), 'tel:+34611331032');
}, v);
await step('mise à jour du site : une page périmée se recharge seule', async () => {
  let asked = 0;
  await v.route(/\/assets\/index-[\w-]+\.js$/, (r) => (asked++ ? r.continue() : r.fulfill({ status: 404, body: '' })));
  quiet = true; await v.goto(new URL('/contact', v.url()).href, { waitUntil: 'commit' }); await until('page rétablie', () => v.getByRole('heading', { name: 'Nous contacter' }).isVisible()); quiet = false;
  same('demandes du code', asked, 2);
  await v.unroute(/\/assets\/index-[\w-]+\.js$/);
}, v);
await step('commande : tout est vérifié avant l\'envoi', async () => {
  await add(v, DRIFT, '42'); await open(v, '/commande');
  await v.locator('#email').focus(); await v.locator('#email').press('Enter');
  await until('erreurs', async () => (await v.locator('.field-error').count()) >= 8);
}, v);
await step('commande : pays, indicatif, ville, département, livraison en menus déroulants', async () => {
  await v.locator('#email').fill('lea.visiteuse@exemple.fr'); await v.locator('#prenom').fill('Léa'); await v.locator('#nom').fill('Martin');
  await pick(v, 'dial', '34', /Espagne/); same('indicatif', await v.locator('#dial').inputValue(), '+34'); await v.locator('#tel').fill('611 22 33 44');
  await pick(v, 'paysCode', 'espa', 'Espagne'); await has(v, 'Province'); await pick(v, 'region', 'madr', /Madrid/);
  await pick(v, 'paysCode', 'fran', 'France');
  await v.locator('#adresse').fill('12 rue de la République');
  await v.locator('#cp').fill('33360'); await until('plusieurs villes', async () => (await v.locator('#ville').getAttribute('role')) === 'combobox');
  same('ville à choisir', await v.locator('#ville').inputValue(), '');
  await v.locator('#ville').click(); if ((await v.getByRole('option').count()) < 2) throw new Error('une seule ville'); await v.getByRole('option').first().click(); same('département', await v.locator('#region').inputValue(), 'Gironde');
  await v.locator('#cp').fill('69003'); await until('Lyon', async () => (await v.locator('#ville').inputValue()) === 'Lyon'); same('département', await v.locator('#region').inputValue(), 'Rhône');
  await v.locator('#ship').click(); same('modes', await v.getByRole('option').count(), 3); await v.getByRole('option', { name: /express/ }).click();
  await until('total express', async () => (await text(v, 'aside .sum-row--total')).includes('159,89'));
  await v.locator('#promo').fill('bienvenue10'); await v.getByRole('button', { name: 'Appliquer' }).click(); await has(v, 'Code BIENVENUE10 appliqué');
  await until('total remisé', async () => (await text(v, 'aside .sum-row--total')).includes('144,89'));
  await v.locator('#note').fill('Sonnez fort, <b>merci</b>');
  await v.screenshot({ path: 'captures/commande-pc.png', fullPage: true });
  await v.reload(); await until('formulaire gardé', async () => (await v.locator('#adresse').inputValue()) === '12 rue de la République');
  await v.locator('#ship').click(); await v.getByRole('option', { name: /express/ }).click();
}, v);
await step('commande : enregistrée, stock retiré, admin prévenu en direct', async () => {
  await slide(v);
  await until('confirmation', () => v.url().endsWith('/confirmation')); await has(v, 'Merci Léa');
  num = (await v.locator('.confirm').innerText()).match(/EXS-[0-9A-F]{8}/)[0];
  same('stock', await stock(DRIFT, '42'), 4);
  const o = await read('orders/' + num);
  same('commande', [o.total, o.discount, o.shipping.method, o.customer.tel, o.address.region, o.address.pays, o.uid], [144.89, 15, 'express', '+34 611223344', 'Rhône', 'France', null]);
  await toast(chef, 'Nouvelle commande ' + num);
  same('pastille', await text(chef, '.adm-count'), '1');
  await v.screenshot({ path: 'captures/confirmation-pc.png', fullPage: true });
}, v);
await step('admin : statut, paiement, colis, note ; le client suit sa commande', async () => {
  await chef.getByRole('link', { name: /^Commandes/ }).click(); await chef.locator('.adm-table tbody tr', { hasText: num }).click();
  await has(chef, 'Sonnez fort, <b>merci</b>');
  await chef.getByRole('radio', { name: 'Expédiée' }).click(); await toast(chef, 'expédiée');
  await chef.locator('.adm-drawer .adm-toggle input').check(); await toast(chef, 'payée');
  await chef.getByLabel('Transporteur').fill('Colissimo'); await chef.getByLabel('Numéro de colis').fill('8L123'); await chef.getByLabel('Note interne').fill('Client fidèle');
  await chef.getByRole('button', { name: /Enregistrer l'expédition/ }).click(); await toast(chef, 'enregistrées');
  await sleep(500); await chef.screenshot({ path: 'captures/admin-commande.png' });
  const o = await read('orders/' + num); same('commande', [o.status, o.paid, o.tracking, o.memo], ['expediee', true, '8L123', 'Client fidèle']);
  await open(v, '/suivi'); await v.locator('#num').fill(num.toLowerCase()); await v.locator('#mail').fill('LEA.visiteuse@exemple.fr'); await v.getByRole('button', { name: 'Suivre' }).click();
  await has(v, '8L123'); same('étape', await text(v, '.steps .is-on'), 'Expédiée');
  await v.locator('#mail').fill('autre@exemple.fr'); quiet = true; await v.getByRole('button', { name: 'Suivre' }).click(); await has(v, 'Aucune commande ne correspond'); quiet = false;
}, chef);
await step('admin : annuler rend la paire, rétablir la reprend, supprimer efface tout', async () => {
  await chef.getByRole('radio', { name: 'Annulée' }).click(); await until('stock rendu', async () => (await stock(DRIFT, '42')) === 5);
  await until('statut à l\'écran', async () => (await chef.getByRole('radio', { name: 'Annulée' }).getAttribute('aria-checked')) === 'true');
  await chef.getByRole('radio', { name: 'Nouvelle' }).click(); await until('stock repris', async () => (await stock(DRIFT, '42')) === 4);
  await until('statut à l\'écran', async () => (await chef.getByRole('radio', { name: 'Nouvelle' }).getAttribute('aria-checked')) === 'true');
  await chef.getByRole('radio', { name: 'Annulée' }).click(); await until('stock rendu', async () => (await stock(DRIFT, '42')) === 5);
  await chef.locator('.adm-drawer__foot').getByRole('button', { name: 'Supprimer' }).click(); await chef.getByRole('alertdialog').getByRole('button', { name: 'Supprimer' }).click();
  await until('supprimée', async () => (await read('orders/' + num)) === null); same('suivi effacé', (await read('tracking')).length, 0);
}, chef);

/* ---------- Compte client ---------- */
await step('client : inscription avec nom, e-mail, mot de passe, sans confirmation', async () => {
  await open(cl, '/compte'); await cl.getByRole('button', { name: 'Je m\'inscris' }).click();
  same('champs', await cl.locator('.gate input').evaluateAll((l) => l.map((x) => x.id)), ['name', 'email', 'password']);
  await cl.locator('#name').fill('Karim Benali'); await cl.locator('#email').fill('karim@exemple.fr'); await cl.locator('#password').fill('court'); await cl.getByRole('button', { name: 'Créer mon compte' }).click(); await has(cl, 'Choisissez au moins 8 caractères.');
  await cl.locator('#password').fill(PASS.client); await cl.screenshot({ path: 'captures/inscription-pc.png' }); await cl.getByRole('button', { name: 'Créer mon compte' }).click();
  await has(cl, 'Bonjour Karim'); same('rôle', (await read('users')).find((u) => u.email === 'karim@exemple.fr').role, null);
}, cl);
await step('client : adresse gardée, commande déjà remplie, visible dans le compte', async () => {
  await cl.locator('#tel').fill('0612345678'); await cl.locator('#adresse').fill('3 avenue Foch'); await cl.locator('#cp').fill('75001'); await until('Paris', async () => (await cl.locator('#ville').inputValue()) === 'Paris');
  await cl.locator('form.panel').getByRole('button', { name: 'Enregistrer', exact: true }).click(); await has(cl, 'Adresse enregistrée.');
  await add(cl, PLUS, '43'); await add(cl, PLUS, '44'); await add(cl, AF1, '38'); await open(cl, '/commande');
  await until('rempli', async () => (await cl.locator('#adresse').inputValue()) === '3 avenue Foch'); same('e-mail', await cl.locator('#email').inputValue(), 'karim@exemple.fr'); same('nom', [await cl.locator('#prenom').inputValue(), await cl.locator('#nom').inputValue()], ['Karim', 'Benali']);
  await until('ville', async () => (await cl.locator('#ville').inputValue()) === 'Paris');
  await slide(cl); await until('confirmation', () => cl.url().endsWith('/confirmation'));
  same('stock', [await stock(PLUS, '43'), await stock(PLUS, '44'), await stock(AF1, '38')], [4, 4, 4]);
  await open(cl, '/compte'); await until('commande listée', async () => (await cl.locator('.myorder').count()) === 1); await cl.locator('.myorder summary').click(); await has(cl, 'Nike Air Force 1');
  await sleep(300); await cl.screenshot({ path: 'captures/compte-pc.png', fullPage: true });
}, cl);
await step('client : changer de mot de passe, se déconnecter, se reconnecter', async () => {
  await cl.locator('#acc-now').fill('faux-mot-de-passe'); await cl.locator('#acc-next').fill(PASS.client + 'x'); quiet = true; await cl.getByRole('button', { name: 'Changer le mot de passe' }).click(); await has(cl, 'Le mot de passe actuel est incorrect.'); quiet = false;
  await cl.locator('#acc-now').fill(PASS.client); await cl.getByRole('button', { name: 'Changer le mot de passe' }).click(); await has(cl, 'Mot de passe modifié.');
  await cl.getByRole('button', { name: 'Me déconnecter' }).click(); await has(cl, 'Se connecter');
  same('champs', await cl.locator('.gate input').evaluateAll((l) => l.map((x) => x.id)), ['email', 'password']);
  quiet = true; await cl.locator('#email').fill('karim@exemple.fr'); await cl.locator('#password').fill(PASS.client); await cl.getByRole('button', { name: 'Me connecter' }).click(); await has(cl, 'Adresse e-mail ou mot de passe incorrect.'); quiet = false;
  await cl.locator('#password').fill(PASS.client + 'x'); await cl.getByRole('button', { name: 'Me connecter' }).click(); await until('compte', async () => (await cl.locator('.myorder').count()) === 1);
  await open(cl, '/admin'); await has(cl, 'Accès réservé à l\'équipe');
}, cl);
await step('stock épuisé entre-temps : commande refusée sans rien enregistrer', async () => {
  await add(v, PLUS, '43'); await open(v, '/commande'); await guest(v);
  const p = await read('products/' + PLUS); const n = (await read('orders')).length;
  const f = { fields: { stock: { mapValue: { fields: Object.fromEntries(Object.entries({ ...p.stock, 43: 0 }).map(([k, x]) => [k, { integerValue: String(x) }])) } } } };
  await fetch(`${DB}products/${PLUS}?updateMask.fieldPaths=stock`, { method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify(f) });
  await slide(v); await until('refus', async () => /Il ne reste plus assez|ajusté au stock/.test(await text(v, '.toast')));
  same('commandes', (await read('orders')).length, n);
}, v);

/* ---------- Produits ---------- */
const side = (t) => chef.locator('.adm-nav').getByRole('link', { name: t }).click();
await step('produits : ajouter avec photos, visible en boutique', async () => {
  await side('Produits'); await chef.getByRole('button', { name: 'Ajouter une paire' }).click();
  await chef.getByRole('button', { name: 'Enregistrer' }).click(); await has(chef, 'Le nom est obligatoire.');
  await chef.locator('.adm-photos__add input').setInputFiles(['public/img/p-6000-profil.webp', 'public/img/p-6000-dessus.webp']); await until('2 photos', async () => (await chef.locator('.adm-photos li:not(.adm-photos__add)').count()) === 2);
  await chef.getByLabel('Nom affiché').fill('Paire d\'essai'); await field(chef, /^Prix \(€\)/).fill('89,90'); await chef.getByLabel(/Prix barré/).fill('119,90'); await chef.getByLabel('Quantité en 42').fill('3');
  await chef.getByRole('button', { name: 'Enregistrer' }).click(); await toast(chef, 'Paire ajoutée au catalogue.');
  const p = await read('products/paire-d-essai'); same('fiche', [p.price, p.compareAt, p.stock['42'], p.images.length, p.images[0].startsWith('fs:')], [89.9, 119.9, 3, 2, true]);
  same('photos', (await read('photos')).length, 4);
  await open(v, '/produit/paire-d-essai'); await until('photo affichée', () => v.locator('.pdp__stage img').evaluate((i) => i.src.startsWith('blob:') && i.naturalWidth > 500)); await has(v, '89,90');
  await v.screenshot({ path: 'captures/fiche-ajoutee-pc.png' });
}, chef);
await step('produits : modifier pendant un achat garde le stock du moment', async () => {
  await chef.getByRole('button', { name: 'Modifier Nike Air Max 90 Drift' }).click(); await field(chef, /^Prix \(€\)/).fill('139,99');
  await chef.getByLabel('Quantité en 40').fill('9');
  await add(v, DRIFT, '45'); await open(v, '/commande'); await v.locator('#email').fill('lea.visiteuse@exemple.fr'); await until('Lyon', async () => (await v.locator('#ville').inputValue()) === 'Lyon'); await slide(v); await until('confirmation', () => v.url().endsWith('/confirmation'));
  await chef.getByRole('button', { name: 'Enregistrer' }).click(); await toast(chef, 'Paire enregistrée.');
  const p = await read('products/' + DRIFT); same('prix et stocks', [p.price, p.stock['40'], p.stock['45']], [139.99, 9, 4]);
}, chef);
await step('produits : dupliquer, masquer, ranger, filtrer, supprimer', async () => {
  await chef.getByRole('button', { name: 'Dupliquer Paire d\'essai' }).click(); await chef.getByRole('button', { name: 'Enregistrer' }).click(); await toast(chef, 'ajoutée'); same('copie masquée', (await read('products/paire-d-essai-copie')).active, false);
  await until('8 lignes', async () => (await chef.locator('.adm-table tbody tr').count()) === 8);
  const first = await text(chef, '.adm-table tbody tr strong'); await chef.locator('.adm-order button').nth(1).click(); await until('ordre changé', async () => (await text(chef, '.adm-table tbody tr strong')) !== first);
  await chef.locator('.adm-table tbody tr', { hasText: 'Nike P-6000' }).locator('.adm-toggle input').uncheck(); await toast(chef, 'masquée'); same('masquée', (await read('products/nike-p-6000')).active, false);
  await chef.locator('select').nth(1).selectOption('masque'); same('masquées', await chef.locator('.adm-table tbody tr').count(), 2); await chef.locator('select').nth(1).selectOption('tous');
  await chef.locator('.adm-table tbody tr', { hasText: 'Nike P-6000' }).locator('.adm-toggle input').check(); await toast(chef, 'visible');
  for (const n of ['Paire d\'essai (copie)', 'Paire d\'essai']) { await chef.getByRole('button', { name: `Supprimer ${n}`, exact: true }).click(); await chef.getByRole('alertdialog').getByRole('button', { name: 'Supprimer' }).click(); await until('supprimée', async () => (await chef.getByRole('button', { name: `Supprimer ${n}`, exact: true }).count()) === 0); }
  same('photos : il reste les vignettes', (await read('photos')).length, 2); same('paires', (await read('products')).length, 6);
}, chef);

/* ---------- Codes, messages, abonnés, clients ---------- */
await step('codes promo : créer, désactiver, supprimer', async () => {
  await side('Codes promo'); await until('liste', () => chef.getByText('BIENVENUE10', { exact: true }).isVisible());
  await field(chef, /^Code/).fill('ete20'); await chef.getByLabel('Remise (%)').fill('20'); await chef.getByLabel(/Dernier jour/).fill('2099-12-31'); await chef.getByRole('button', { name: 'Créer le code' }).click(); await toast(chef, 'Code ETE20 créé.');
  await empty(v); await add(v, AF1, '39'); await open(v, '/panier'); await v.locator('#promo').fill('ETE20'); await v.getByRole('button', { name: 'Appliquer' }).click(); await has(v, 'Code ETE20 appliqué'); await v.getByRole('button', { name: 'Retirer', exact: true }).first().click();
  await chef.getByLabel('Activer le code ETE20').uncheck(); await toast(chef, 'désactivé'); await v.locator('#promo').fill('ETE20'); await v.getByRole('button', { name: 'Appliquer' }).click(); await has(v, 'n\'est pas valide');
  await chef.getByRole('button', { name: 'Supprimer le code ETE20' }).click(); await chef.getByRole('alertdialog').getByRole('button', { name: 'Supprimer' }).click(); await until('supprimé', async () => (await read('promos')).length === 1);
}, chef);
await step('contact et lettre d\'information : reçus dans l\'admin', async () => {
  await open(v, '/contact'); await v.getByRole('button', { name: 'Envoyer' }).click(); await has(v, 'Écrivez votre message.');
  await v.locator('#msg-name').fill('Léa Martin'); await v.locator('#msg-email').fill('lea.visiteuse@exemple.fr'); await v.locator('#msg-text').fill('Avez-vous la Drift en 47 ?'); await v.getByRole('button', { name: 'Envoyer' }).click(); await has(v, 'Message envoyé');
  await v.locator('#news-footer').fill('Lea.Visiteuse@exemple.fr'); await v.locator('.footer__news').getByRole('button', { name: 'S\'inscrire' }).click(); await has(v, 'votre inscription est enregistrée');
  quiet = true; await v.locator('#news-footer').fill('lea.visiteuse@exemple.fr'); await v.locator('.footer__news').getByRole('button', { name: 'S\'inscrire' }).click(); await sleep(800); await has(v, 'votre inscription est enregistrée'); quiet = false;
  await side(/Messages/); await chef.getByText('Avez-vous la Drift en 47').click(); await until('lu', async () => (await read('messages'))[0].read === true); await sleep(400); await chef.screenshot({ path: 'captures/admin-message.png' });
  await chef.locator('.adm-drawer__foot').getByRole('button', { name: 'Supprimer' }).click(); await chef.getByRole('alertdialog').getByRole('button', { name: 'Supprimer' }).click(); await until('supprimé', async () => (await read('messages')).length === 0);
  await side('Abonnés'); await until('un abonné', async () => (await chef.locator('.adm-table tbody tr').count()) === 1);
  const [d] = await Promise.all([chef.waitForEvent('download'), chef.getByRole('button', { name: /Exporter/ }).click()]); if (!/^abonnes-.*csv$/.test(d.suggestedFilename())) throw new Error(d.suggestedFilename());
}, chef);
await step('clients : inscrits et acheteurs sans compte réunis', async () => {
  await side('Clients'); await until('2 clients', async () => (await chef.locator('.adm-table tbody tr').count()) === 2); await chef.getByText('karim@exemple.fr').click(); await until('commande', () => chef.locator('.adm-drawer .adm-open').first().isVisible()); await sleep(400); await chef.screenshot({ path: 'captures/admin-client.png' });
  await chef.locator('.adm-drawer .adm-open').first().click(); await until('commande ouverte', async () => (await text(chef, '.adm-drawer h2')).startsWith('Commande EXS-')); await chef.keyboard.press('Escape');
}, chef);

/* ---------- Accueil et réglages ---------- */
await step('accueil : bandeau, carrousel, mosaïque', async () => {
  await side('Page d\'accueil'); await field(chef, /^Texte/).fill('Soldes jusqu\'à dimanche');
  await chef.locator('.adm-card', { hasText: 'Carrousel' }).getByRole('button', { name: 'Ajouter', exact: true }).click(); await chef.getByRole('button', { name: 'Valider' }).click(); await has(chef, 'Choisissez une paire.');
  await chef.locator('#adm-slide select').selectOption(PLUS); await chef.locator('#adm-slide input[type=file]').setInputFiles('public/img/hero-air-max-plus.webp'); await until('photo', async () => (await read('photos')).length === 4);
  await chef.getByLabel('Titre').fill('Diapo d\'essai'); await chef.getByLabel('Grand mot du fond').fill('ESSAI'); await sleep(500); await chef.screenshot({ path: 'captures/admin-diapo.png' }); await chef.getByRole('button', { name: 'Valider' }).click();
  for (let i = 0; i < 6; i++) await chef.getByRole('button', { name: 'Monter Diapo d\'essai' }).click();
  await chef.getByLabel('Afficher Air Max 90 Drift').uncheck();
  await chef.getByRole('button', { name: 'Retirer la paire 6' }).click();
  await chef.locator('.adm-savebar').getByRole('button', { name: 'Enregistrer' }).click(); await toast(chef, 'Page d\'accueil enregistrée.');
  await open(v, '/'); await until('bandeau', async () => (await text(v, '.announce')).includes('Soldes jusqu\'à dimanche')); await until('diapo', async () => (await text(v, '.hero__text.is-on')).includes('Diapo d\'essai')); same('diapos', await v.locator('.hero__bars .bar').count(), 6);
  await until('photo du carrousel', () => v.locator('.slide.is-active .slide__shoe img').evaluate((i) => i.src.startsWith('blob:') && i.naturalWidth > 400)); await sleep(900); await v.screenshot({ path: 'captures/accueil-modifie-pc.png' }); same('mosaïque', await v.locator('.closeup').count(), 5);
}, chef);
await step('accueil : retrouver les réglages d\'avant', async () => {
  await field(chef, /^Texte/).fill(''); await chef.getByRole('button', { name: 'Retirer Diapo d\'essai' }).click(); await chef.getByRole('alertdialog').getByRole('button', { name: 'Retirer' }).click(); await chef.getByLabel('Afficher Air Max 90 Drift').check();
  await chef.getByRole('button', { name: 'Ajouter une paire' }).click(); await chef.locator('.adm-savebar').getByRole('button', { name: 'Enregistrer' }).click(); await toast(chef, 'enregistrée');
}, chef);
await step('réglages : contrôles, livraison, pays, PayPal ; la boutique suit', async () => {
  await side('Réglages'); await chef.getByLabel('Délai de retour (jours)').fill('7'); await chef.locator('.adm-savebar').getByRole('button', { name: 'Enregistrer' }).click(); await has(chef, '14 jours au minimum');
  await chef.getByLabel('Délai de retour (jours)').fill('30'); await chef.getByLabel('Livraison offerte dès (€)').fill('200'); await chef.getByLabel('Prix (€)').first().fill('6,50'); await chef.getByLabel('Point relais : proposé aux clients').uncheck();
  await chef.getByLabel(/E-mail du compte PayPal/).fill('paypal-essai@exemple.fr'); await pick(chef, 'adm-country', 'fran', 'France'); await pick(chef, 'adm-country', 'espa', 'Espagne');
  await chef.locator('.adm-savebar').getByRole('button', { name: 'Enregistrer' }).click(); await toast(chef, 'Réglages enregistrés');
  await empty(v); await add(v, AF1, '39'); await open(v, '/commande'); await until('bouton payer', async () => (await text(v, '.slide-commit__text--plain')).includes('payer')); await until('livraison', async () => (await text(v, '.co-ship')).includes('6,50')); await v.locator('#ship').click(); same('modes', await v.getByRole('option').count(), 2); await v.keyboard.press('Escape');
  await v.locator('#paysCode').click(); same('pays', await v.getByRole('option').count(), 2); await v.keyboard.press('Escape');
  let paypal; await v.route('**://www.paypal.com/**', (r) => { paypal = new URL(r.request().url()); r.fulfill({ status: 200, contentType: 'text/html', body: 'PayPal' }); });
  await guest(v); await slide(v); await until('PayPal', () => paypal); await v.waitForURL('**://www.paypal.com/**');
  same('paiement', [paypal.searchParams.get('business'), paypal.searchParams.get('amount'), paypal.searchParams.get('currency_code')], ['paypal-essai@exemple.fr', '126.49', 'EUR']);
  await open(v, '/confirmation?paypal=annule'); await has(v, 'Il reste à payer'); await open(v, '/confirmation?paypal=ok'); await has(v, 'Merci Léa');
  await chef.getByLabel(/E-mail du compte PayPal/).fill(''); await chef.getByRole('button', { name: 'Retirer France' }).click(); await chef.getByRole('button', { name: 'Retirer Espagne' }).click(); await chef.getByLabel('Livraison offerte dès (€)').fill('100'); await chef.getByLabel('Prix (€)').first().fill('4,90'); await chef.getByLabel('Point relais : proposé aux clients').check();
  await chef.locator('.adm-savebar').getByRole('button', { name: 'Enregistrer' }).click(); await until('remis', async () => (await read('settings/shop')).freeShip === 100);
  const [d] = await Promise.all([chef.waitForEvent('download'), chef.getByRole('button', { name: 'Télécharger une copie' }).click()]); if (!d.suggestedFilename().endsWith('.json')) throw new Error('sauvegarde');
}, chef);

/* ---------- Équipe ---------- */
await step('équipe : créer un employé, ses pages, retirer son accès', async () => {
  await side('Équipe'); await chef.getByRole('button', { name: 'Ajouter une personne' }).click(); await chef.locator('#adm-user').getByLabel('Nom').fill('Sami Vendeur'); await chef.getByLabel('Adresse e-mail').fill('sami@exemple.fr'); await chef.getByLabel(/Mot de passe/).fill(PASS.vendeur); await chef.getByRole('button', { name: 'Créer le compte' }).click(); await toast(chef, 'Compte créé'); await until('2 personnes', async () => (await chef.locator('.adm-table tbody tr').count()) === 2);
  same('toujours connecté', await text(chef, '.adm-me__txt strong'), 'Chef Boutique');
  const s = await visitor('employé'); await open(s, '/admin/reglages'); await s.locator('[name=email]').fill('sami@exemple.fr'); await s.locator('[name=password]').fill(PASS.vendeur); await s.getByRole('button', { name: 'Se connecter' }).click();
  await until('admin', async () => (await text(s, '.adm-top h1')) === 'Tableau de bord'); same('pages', await s.locator('.adm-nav a').count(), 5); await s.locator('.adm-nav').getByRole('link', { name: 'Commandes' }).click(); await until('commandes', async () => (await s.locator('.adm-table tbody tr').count()) >= 3);
  await chef.getByRole('button', { name: /Retirer l'accès de sami/ }).click(); await chef.getByRole('alertdialog').getByRole('button', { name: 'Retirer l\'accès' }).click(); await until('retiré', async () => (await chef.locator('.adm-table tbody tr').count()) === 1);
  quiet = true; await s.reload(); await has(s, 'Accès réservé à l\'équipe'); await s.context().close(); quiet = false;
  await chef.getByRole('button', { name: 'Ajouter une personne' }).click(); await chef.locator('#adm-user').getByLabel('Nom').fill('Karim Benali'); await chef.getByLabel('Adresse e-mail').fill('karim@exemple.fr'); await chef.getByRole('button', { name: 'Créer le compte' }).click(); await toast(chef, 'avait déjà un compte client'); same('rôle', (await read('users')).find((u) => u.email === 'karim@exemple.fr').role, 'employe');
}, chef);

};

/* ---------- Toutes les pages, ordinateur et téléphone : captures et débordements ---------- */
const views = async () => {
await step('préparer : administrateur, client, commandes, message', async () => {
  quiet = true; await open(chef, '/admin'); await chef.locator('[name=name]').fill('Chef Boutique'); quiet = false; await chef.locator('[name=email]').fill('chef@exemple.fr'); await chef.locator('[name=password]').fill(PASS.chef); await chef.getByRole('button', { name: 'Créer mon compte' }).click();
  await until('catalogue de départ', async () => (await read('products')).length === 6 && (await read('settings/shop')) && (await read('settings/home')));
  await open(cl, '/compte'); await cl.getByRole('button', { name: 'Je m\'inscris' }).click(); await cl.locator('#name').fill('Karim Benali'); await cl.locator('#email').fill('karim.benali.adresse-assez-longue@exemple.fr'); await cl.locator('#password').fill(PASS.client); await cl.getByRole('button', { name: 'Créer mon compte' }).click(); await has(cl, 'Bonjour Karim');
  await cl.locator('#tel').fill('0612345678'); await cl.locator('#adresse').fill('3 avenue Foch'); await cl.locator('#cp').fill('75001'); await until('Paris', async () => (await cl.locator('#ville').inputValue()) === 'Paris'); await cl.locator('form.panel').getByRole('button', { name: 'Enregistrer', exact: true }).click(); await has(cl, 'Adresse enregistrée.');
  for (const list of [[[PLUS, '43'], [DRIFT, '42'], [AF1, '38']], [[DRIFT, '44']]]) { for (const [id, size] of list) await add(cl, id, size); await open(cl, '/commande'); await until('Paris', async () => (await cl.locator('#ville').inputValue()) === 'Paris'); await slide(cl); await until('confirmation', () => cl.url().endsWith('/confirmation')); }
  await open(cl, '/contact'); await cl.locator('#msg-name').fill('Karim Benali'); await cl.locator('#msg-email').fill('karim.benali.adresse-assez-longue@exemple.fr'); await cl.locator('#msg-text').fill('Bonjour, quand la Drift revient-elle en 47 ? '.repeat(4)); await cl.getByRole('button', { name: 'Envoyer' }).click(); await has(cl, 'Message envoyé');
  await cl.locator('#news-footer').fill('karim@exemple.fr'); await cl.locator('.footer__news').getByRole('button', { name: 'S\'inscrire' }).click(); await has(cl, 'votre inscription est enregistrée');
}, cl);
const PAGES = { chef: ['', 'commandes', 'produits', 'clients', 'messages', 'codes', 'abonnes', 'accueil', 'reglages', 'utilisateurs'].map((x) => '/admin' + (x && '/' + x)), cl: ['/', '/boutique', '/produit/' + DRIFT, '/panier', '/commande', '/compte', '/contact', '/suivi', '/livraison-retours', '/mentions-legales', '/confidentialite', '/cgv', '/favoris', '/rien'] };
await add(cl, DRIFT, '41');
for (const [w, h, label] of [[1366, 850, 'pc'], [390, 844, 'tel'], [360, 740, 'petit']]) {
  await Promise.all(Object.entries(PAGES).map(async ([who, list]) => {
    const p = who === 'chef' ? chef : cl;
    await p.setViewportSize({ width: w, height: h });
    await step(`${label} : ${who === 'chef' ? 'admin' : 'boutique'} sans débordement`, async () => {
      const wide = [];
      for (const path of list) {
        await open(p, path); await sleep(800);
        const over = await p.evaluate(() => ({ o: document.documentElement.scrollWidth - window.innerWidth, who: [...document.querySelectorAll('body *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.right > window.innerWidth + 1 && getComputedStyle(e).position !== 'fixed'; }).slice(0, 3).map((e) => e.className || e.tagName) }));
        if (over.o > 1) wide.push(`${path} +${over.o}px ${over.who}`);
        if (label !== 'petit') await p.screenshot({ path: `captures/${label}-${path.replace(/\W+/g, '-').replace(/^-/, '') || 'accueil'}.png`, fullPage: true });
      }
      if (wide.length) throw new Error(wide.join('\n'));
    }, p);
  }));
}
await step('téléphone : menu de l\'admin', async () => {
  await chef.setViewportSize({ width: 390, height: 844 }); await open(chef, '/admin'); await chef.getByRole('button', { name: 'Ouvrir le menu' }).click(); await sleep(500); await chef.screenshot({ path: 'captures/tel-admin-menu.png' });
  await chef.locator('.adm-nav').getByRole('link', { name: 'Réglages' }).click(); await until('page', async () => (await text(chef, '.adm-top h1')) === 'Réglages'); await sleep(400); if (await chef.locator('.adm-side').evaluate((e) => e.getBoundingClientRect().right > 1 && getComputedStyle(e).visibility === 'visible')) throw new Error('menu resté ouvert');
}, chef);
};

await (VIEWS ? views() : main());
await step('aucune erreur dans la console du navigateur', async () => { if (noise.length) throw new Error([...new Set(noise)].slice(0, 12).join('\n')); });

await browser.close();
try { process.kill(-server.pid); } catch { /* déjà arrêté */ }
console.log(`\n${count - bad} étapes réussies sur ${count}`);
process.exit(bad ? 1 : 0);
