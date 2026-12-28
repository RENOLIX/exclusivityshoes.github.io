/* Règles de la boutique, sans affichage : stock, prix, filtres, pointures. Testées dans tests/shop.test.js. */
import { FREE_SHIP, SHIPPING } from '../config.js';

export const MAX_QTY = 10;  // par ligne de panier
export const MAX_LINES = 8; // lignes par commande : la base vérifie chacune d'elles
export const cents = (n) => Math.round((n + Number.EPSILON) * 100) / 100; // évite les 89,80000000000001 €
export const norm = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
export const slug = (s) => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/* ---------- Stock : { '42': 3, '43': 0 } ---------- */
export const sizesOf = (p) => Object.keys(p?.stock || {}).sort((a, b) => parseFloat(a) - parseFloat(b));
export const stockOf = (p, size) => Math.max(0, Number(p?.stock?.[size]) || 0);
export const totalStock = (p) => sizesOf(p).reduce((n, s) => n + stockOf(p, s), 0);
export const soldOut = (p) => totalStock(p) === 0;
export const maxQty = (p, size) => Math.min(MAX_QTY, stockOf(p, size));

/* ---------- Prix ---------- */
export const onSale = (p) => Number(p?.compareAt) > Number(p?.price);
export const discountPct = (p) => Math.round((1 - p.price / p.compareAt) * 100);

/* ---------- Catalogue ---------- */
export const inCat = (p, cat) => !cat || cat === 'tous' || p.cat === cat || (p.cat === 'mixte' && (cat === 'homme' || cat === 'femme'));

const list = (v) => (v ? String(v).split(',').filter(Boolean) : []);
export const readFilters = (params = {}) => ({
  cat: ['homme', 'femme', 'enfant'].includes(params.cat) ? params.cat : 'tous',
  sizes: list(params.pointure), styles: list(params.style), colors: list(params.couleur),
  sale: params.promo === '1', q: params.q || '', sort: ['asc', 'desc', 'new'].includes(params.tri) ? params.tri : 'choix'
});
export function writeFilters(f) {
  const p = new URLSearchParams();
  if (f.cat !== 'tous') p.set('cat', f.cat);
  if (f.sizes.length) p.set('pointure', f.sizes.join(','));
  if (f.styles.length) p.set('style', f.styles.join(','));
  if (f.colors.length) p.set('couleur', f.colors.join(','));
  if (f.sale) p.set('promo', '1');
  if (f.q) p.set('q', f.q);
  if (f.sort !== 'choix') p.set('tri', f.sort);
  const s = p.toString().replace(/%2C/g, ',');
  return '/boutique' + (s ? '?' + s : '');
}
export const countFilters = (f) => f.sizes.length + f.styles.length + f.colors.length + (f.sale ? 1 : 0);

const CAT_WORDS = { homme: 'homme', femme: 'femme', enfant: 'enfant junior garcon fille', mixte: 'mixte homme femme' };
export function applyFilters(products, f) {
  const words = norm(f.q).split(/\s+/).filter(Boolean);
  const out = products.filter((p) => {
    if (!inCat(p, f.cat)) return false;
    if (f.styles.length && !f.styles.includes(slug(p.style))) return false;
    if (f.colors.length && !f.colors.includes(slug(p.family))) return false;
    if (f.sizes.length && !f.sizes.some((s) => stockOf(p, s) > 0)) return false; // seulement les paires en stock
    if (f.sale && !onSale(p)) return false;
    const text = norm(`${p.name} ${p.color} ${p.family} ${p.style} ${CAT_WORDS[p.cat] || ''}`);
    return words.every((w) => text.includes(w));
  });
  if (f.sort === 'asc') out.sort((a, b) => a.price - b.price);
  if (f.sort === 'desc') out.sort((a, b) => b.price - a.price);
  if (f.sort === 'new') out.sort((a, b) => Number(!!b.isNew) - Number(!!a.isNew));
  return out;
}

/* ---------- Panier ---------- */
export const lineKey = (l) => `${l.id}|${l.size}`;

export function addLine(cart, item, product) {
  const k = lineKey(item);
  const max = maxQty(product, item.size);
  const had = cart.find((l) => lineKey(l) === k)?.qty || 0;
  const qty = Math.min(max, had + item.qty);
  if (qty <= had) return { cart, added: 0 };
  if (!had && cart.length >= MAX_LINES) return { cart, added: 0, full: true };
  const next = had ? cart.map((l) => (lineKey(l) === k ? { ...l, qty } : l)) : [...cart, { id: item.id, size: item.size, qty }];
  return { cart: next, added: qty - had };
}
// Le catalogue a pu changer depuis la dernière visite : on retire ou on réduit ce qui n'est plus disponible.
export function reconcile(cart, byId) {
  let changed = false;
  const next = [];
  for (const l of cart) {
    const p = byId(l.id);
    const max = p && p.active !== false ? maxQty(p, l.size) : 0;
    if (max < l.qty) changed = true;
    if (max > 0) next.push(max < l.qty ? { ...l, qty: max } : l);
  }
  return { cart: changed ? next : cart, changed };
}

export function computeTotals(cart, percent, ship, byId) {
  const sub = cents(cart.reduce((n, l) => n + (byId(l.id)?.price || 0) * l.qty, 0));
  const discount = cents((sub * (percent || 0)) / 100);
  const after = cents(sub - discount);
  const priceOf = (k) => (!SHIPPING[k] || (SHIPPING[k].freeOver && after >= FREE_SHIP) ? 0 : SHIPPING[k].price);
  const shipping = cart.length ? priceOf(ship) : 0;
  return { sub, discount, after, shipping, total: cents(after + shipping), priceOf };
}
export const promoOn = (p) => !!p?.active && (!p.until || new Date(p.until).getTime() > Date.now());

/* ---------- Pointures ----------
   Pointure européenne (point de Paris) : (longueur du pied + 1,5 cm d'aisance) × 1,5 */
export const footLength = (eu) => Math.round(((eu / 1.5) - 1.5) * 10) / 10;
export function sizeForFoot(cm) {
  const v = Number(String(cm).replace(',', '.'));
  if (!(v >= 16.6 && v <= 30.6)) return null; // du 28 au 48
  return Math.ceil((v + 1.5) * 1.5 - 0.1);
}

/* ---------- Téléphone : « 06 12 34 56 78 » en France devient « +33 612345678 » ---------- */
export function fullPhone(dial, number) {
  const n = String(number || '').trim();
  if (/^(\+|00)/.test(n)) return '+' + n.replace(/^(\+|00)/, '').replace(/[^\d ]/g, '').trim();
  const digits = n.replace(/\D/g, '');
  return dial ? `+${dial} ${dial === '39' ? digits : digits.replace(/^0/, '')}` : digits; // en Italie, le 0 du début reste
}

/* Empreinte d'un texte : adresse d'un suivi de commande (numéro + e-mail), impossible à deviner sans les deux */
export async function digest(text) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
export const trackKey = (num, email) => digest(`${String(num).trim().toUpperCase()}|${String(email).trim().toLowerCase()}`);
