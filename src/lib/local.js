/* Mode démonstration : les données vivent dans le navigateur (localStorage).
   Mêmes fonctions que supabase.js. Chaque visiteur a sa propre copie : rien n'est partagé ni transmis. */
import { SEED_PRODUCTS, SEED_PROMOS } from '../data.js';
import { mergeSeeds, norm, slug, stockOf } from './shop.js';

export const name = 'local';
export const authMode = 'demo';

const KEYS = { products: 'exs_db_products', base: 'exs_db_base', promos: 'exs_db_promos', orders: 'exs_db_orders', news: 'exs_db_news', session: 'exs_admin_session' };
const wait = () => new Promise((r) => setTimeout(r, 120)); // simule un aller-retour réseau

function read(key, seed) {
  try {
    const v = localStorage.getItem(key);
    if (v) return JSON.parse(v);
  } catch { /* stockage indisponible */ }
  return structuredClone(seed);
}
function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); }
  catch { throw new Error('Stockage du navigateur plein ou indisponible.'); }
}
const VERSION = [...JSON.stringify(SEED_PRODUCTS)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7);
function products() {
  const list = read(KEYS.products, null);
  if (!Array.isArray(list)) return structuredClone(SEED_PRODUCTS);
  const base = read(KEYS.base, null);
  if (base?.v === VERSION) return list;
  const known = base?.ids || list.map((p) => p.id).filter((id) => /^(parvis|cadence|rempart)-/.test(id)); // premières paires d'exemple
  return mergeSeeds(list, structuredClone(SEED_PRODUCTS), known);
}
function writeProducts(list) {
  write(KEYS.products, list);
  write(KEYS.base, { v: VERSION, ids: SEED_PRODUCTS.map((p) => p.id) });
}

/* ---------- Produits ---------- */
export async function listProducts() {
  await wait();
  return products();
}
export async function saveProduct(input) {
  await wait();
  const list = products();
  const p = { ...input };
  if (!p.id) {
    const base = slug(p.name) || 'basket';
    let id = base, n = 2;
    while (list.some((x) => x.id === id)) id = `${base}-${n++}`;
    p.id = id;
  }
  const i = list.findIndex((x) => x.id === p.id);
  if (i >= 0) list[i] = p; else list.unshift(p);
  writeProducts(list);
  return p;
}
export async function deleteProduct(id) {
  await wait();
  writeProducts(products().filter((p) => p.id !== id));
}

/* ---------- Codes promo ---------- */
export async function listPromos() {
  await wait();
  return read(KEYS.promos, SEED_PROMOS);
}
export async function savePromo(promo) {
  await wait();
  const list = read(KEYS.promos, SEED_PROMOS);
  const i = list.findIndex((x) => x.code === promo.code);
  if (i >= 0) list[i] = promo; else list.push(promo);
  write(KEYS.promos, list);
  return promo;
}
export async function deletePromo(code) {
  await wait();
  write(KEYS.promos, read(KEYS.promos, SEED_PROMOS).filter((p) => p.code !== code));
}
export async function checkPromo(code) {
  await wait();
  const p = read(KEYS.promos, SEED_PROMOS).find((x) => x.code === String(code).toUpperCase() && x.active);
  return p ? p.percent : null;
}

/* ---------- Commandes ---------- */
function moveStock(lines, sign) { // -1 : la commande prend les paires, +1 : elle les rend
  const list = products();
  for (const l of lines) {
    const p = list.find((x) => x.id === l.id);
    if (p) p.stock = { ...p.stock, [l.size]: Math.max(0, stockOf(p, l.size) + sign * l.qty) };
  }
  writeProducts(list);
}
export async function listOrders() {
  await wait();
  return read(KEYS.orders, []).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
export async function createOrder(order) {
  await wait();
  const all = products();
  for (const l of order.lines) {
    const p = all.find((x) => x.id === l.id && x.active !== false);
    if (!p) throw new Error('Une paire du panier n\'est plus disponible.');
    if (stockOf(p, l.size) < l.qty) throw new Error(`Stock insuffisant pour ${p.name} en ${l.size}.`);
  }
  const list = read(KEYS.orders, []);
  const saved = { ...order, id: crypto.randomUUID(), num: 'EXS-' + crypto.randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase(), createdAt: new Date().toISOString(), status: 'nouvelle' };
  list.push(saved);
  write(KEYS.orders, list);
  moveStock(saved.lines, -1);
  return saved;
}
export async function updateOrderStatus(id, status) {
  await wait();
  const list = read(KEYS.orders, []);
  const o = list.find((x) => x.id === id);
  if (!o) throw new Error('Commande introuvable.');
  if (o.status !== 'annulee' && status === 'annulee') moveStock(o.lines, 1);
  if (o.status === 'annulee' && status !== 'annulee') moveStock(o.lines, -1);
  o.status = status; o.updatedAt = new Date().toISOString();
  write(KEYS.orders, list);
  return o;
}
export async function trackOrder(num, email) {
  await wait();
  const o = read(KEYS.orders, []).find((x) => x.num === num.trim().toUpperCase() && norm(x.customer.email) === norm(email));
  return o ? { num: o.num, status: o.status, createdAt: o.createdAt, updatedAt: o.updatedAt || null, total: o.total, items: o.lines.reduce((n, l) => n + l.qty, 0), delivery: o.shipping.label } : null;
}

/* ---------- Lettre d'information ---------- */
export async function subscribe(email) {
  await wait();
  const list = read(KEYS.news, []);
  if (!list.some((x) => norm(x.email) === norm(email))) list.push({ email: email.trim(), createdAt: new Date().toISOString() });
  write(KEYS.news, list);
}
export async function listSubscribers() {
  await wait();
  return read(KEYS.news, []).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/* ---------- Connexion admin : pas de vrai compte en démonstration ---------- */
export async function getSession() {
  try { return JSON.parse(sessionStorage.getItem(KEYS.session)); } catch { return null; }
}
export async function signIn() {
  await wait();
  const session = { user: { id: 'demo', email: 'demo@local' }, role: 'admin', name: 'Démo', demo: true };
  try { sessionStorage.setItem(KEYS.session, JSON.stringify(session)); } catch { /* ignore */ }
  return session;
}
export async function signOut() {
  try { sessionStorage.removeItem(KEYS.session); } catch { /* ignore */ }
}
export async function adminExists() { return true; }
export async function createFirstAdmin() { throw new Error('Disponible avec Supabase.'); }
export async function listUsers() {
  await wait();
  return [{ id: 'demo', email: 'demo@local', name: 'Démo', role: 'admin', createdAt: new Date().toISOString(), lastSignInAt: null }];
}
const onlyWithSupabase = async () => { throw new Error('La gestion des utilisateurs fonctionne avec Supabase.'); };
export const createUser = onlyWithSupabase;
export const updateUser = onlyWithSupabase;
export const deleteUser = onlyWithSupabase;
