import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { applyShop, FREE_SHIP, SHIPPING, SHOP, shopDoc } from '../src/config.js';
import { ALL_SIZES, SEED_PRODUCTS } from '../src/data.js';
import * as S from '../src/lib/shop.js';

const p = { id: 'a', name: 'Parvis Craie', color: 'Craie', family: 'Blanc', style: 'Basse', cat: 'mixte', price: 44.95, stock: { 42: 3, 40: 0, 41: 12 } };
const q = { id: 'b', name: 'Cadence Été', color: 'Été', family: 'Orange', style: 'Running', cat: 'homme', price: 60, compareAt: 80, stock: { 42: 1 }, isNew: true };
const byId = (id) => ({ a: p, b: q })[id];
const F = S.readFilters({});

test('stock : tri des pointures, épuisé, quantité maximale', () => {
  assert.deepEqual(S.sizesOf(p), ['40', '41', '42']);
  assert.equal(S.totalStock(p), 15);
  assert.equal(S.maxQty(p, '41'), 10);
  assert.equal(S.maxQty(p, '40'), 0);
  assert.equal(S.maxQty(p, '99'), 0);
  assert.equal(S.soldOut({ stock: { 40: 0 } }), true);
});
test('panier : on ne dépasse jamais le stock', () => {
  let r = S.addLine([], { id: 'a', size: '42', qty: 2 }, p);
  assert.equal(r.added, 2);
  r = S.addLine(r.cart, { id: 'a', size: '42', qty: 5 }, p);
  assert.equal(r.added, 1); assert.equal(r.cart[0].qty, 3);
  assert.equal(S.addLine(r.cart, { id: 'a', size: '42', qty: 1 }, p).added, 0);
  assert.equal(S.addLine([], { id: 'a', size: '40', qty: 1 }, p).cart.length, 0);
});
test('panier : mise à jour quand le catalogue change', () => {
  const same = [{ id: 'a', size: '42', qty: 1 }];
  assert.equal(S.reconcile(same, byId).cart, same);
  const r = S.reconcile([{ id: 'a', size: '42', qty: 9 }, { id: 'zzz', size: '42', qty: 1 }, { id: 'a', size: '40', qty: 1 }], byId);
  assert.deepEqual(r, { changed: true, cart: [{ id: 'a', size: '42', qty: 3 }] });
});
test('totaux : arrondis, remise, livraison offerte', () => {
  const t = S.computeTotals([{ id: 'a', size: '42', qty: 2 }], 0, 'standard', byId);
  assert.equal(t.sub, 89.9); assert.equal(t.shipping, 4.9); assert.equal(t.total, 94.8);
  const u = S.computeTotals([{ id: 'b', size: '42', qty: 2 }], 10, 'standard', byId);
  assert.equal(u.discount, 12); assert.equal(u.after, 108); assert.equal(u.shipping, 0);
  assert.equal(S.computeTotals([{ id: 'b', size: '42', qty: 2 }], 20, 'standard', byId).shipping, 4.9); // 96 € après remise
  assert.equal(S.computeTotals([{ id: 'b', size: '42', qty: 2 }], 0, 'express', byId).shipping, 9.9);
  assert.equal(S.computeTotals([], 10, 'standard', byId).total, 0);
});
test('catégorie enfant : séparée des adultes, avec des pointures connues', () => {
  const kid = { ...q, id: 'k', cat: 'enfant', stock: { 30: 2 } };
  const ids = (f) => S.applyFilters([p, q, kid], { ...S.readFilters(), ...f }).map((x) => x.id);
  assert.deepEqual(ids({ cat: S.readFilters({ cat: 'enfant' }).cat }), ['k']);
  assert.ok(!ids({ cat: 'homme' }).includes('k')); assert.ok(!ids({ cat: 'femme' }).includes('k'));
  assert.deepEqual(ids({ q: 'enfant' }), ['k']);
  for (const x of SEED_PRODUCTS) for (const s of Object.keys(x.stock)) assert.ok(ALL_SIZES.includes(s), `${x.id} ${s}`);
});

test('panier : 8 lignes au maximum, celles déjà là peuvent grossir', () => {
  const full = Array.from({ length: S.MAX_LINES }, (_, i) => ({ id: 'x' + i, size: '42', qty: 1 }));
  const r = S.addLine(full, { id: 'a', size: '42', qty: 1 }, p);
  assert.equal(r.full, true); assert.equal(r.cart, full);
  full[0] = { id: 'a', size: '42', qty: 1 };
  assert.equal(S.addLine(full, { id: 'a', size: '42', qty: 1 }, p).cart[0].qty, 2);
});
test('codes promo : actif, désactivé, expiré', () => {
  assert.equal(S.promoOn({ active: true }), true);
  assert.equal(S.promoOn({ active: true, until: null }), true);
  assert.equal(S.promoOn({ active: false }), false);
  assert.equal(S.promoOn({ active: true, until: '2020-01-01T00:00:00Z' }), false);
  assert.equal(S.promoOn({ active: true, until: new Date(Date.now() + 1e6).toISOString() }), true);
  assert.equal(S.promoOn(null), false);
});
test('téléphone : numéro complet avec indicatif', () => {
  assert.equal(S.fullPhone('33', '06 12 34 56 78'), '+33 612345678');
  assert.equal(S.fullPhone('34', '611 33 10 32'), '+34 611331032');
  assert.equal(S.fullPhone('39', '02 1234567'), '+39 021234567');
  assert.equal(S.fullPhone('33', '0034 611 331 032'), '+34 611 331 032');
  assert.equal(S.fullPhone('33', '+213 550 12 34 56'), '+213 550 12 34 56');
});
test('suivi : même empreinte quelle que soit la casse', async () => {
  const k = await S.trackKey('EXS-0A1B2C3D', 'client@exemple.fr');
  assert.match(k, /^[0-9a-f]{64}$/);
  assert.equal(await S.trackKey(' exs-0a1b2c3d ', 'Client@Exemple.FR '), k);
  assert.notEqual(await S.trackKey('EXS-0A1B2C3D', 'autre@exemple.fr'), k);
});
test('réglages : ceux de l\'admin remplacent ceux du code', () => {
  const before = shopDoc();
  const next = structuredClone(before);
  next.freeShip = 60; next.email = 'a@b.fr'; next.legal.siret = '123';
  next.shipping.relais.active = false; next.shipping.standard.price = 5.5; next.shipping.moto = { label: 'Coursier', delay: '2 h', price: 12, freeOver: false, active: true, pos: -1 };
  applyShop(next);
  assert.equal(FREE_SHIP, 60); assert.equal(SHOP.email, 'a@b.fr'); assert.equal(SHOP.legal.siret, '123');
  assert.deepEqual(Object.keys(SHIPPING), ['moto', 'standard', 'express']);
  assert.equal(S.computeTotals([{ id: 'a', size: '42', qty: 1 }], 0, 'standard', byId).shipping, 5.5);
  assert.equal(S.computeTotals([{ id: 'b', size: '42', qty: 1 }], 0, 'standard', byId).shipping, 0);
  applyShop(before);
  assert.deepEqual(shopDoc(), before);
});
test('pays : indicatif pour chaque pays habité, départements français complets', () => {
  const geo = JSON.parse(readFileSync(new URL('../src/geo.json', import.meta.url)));
  assert.equal(geo.countries.length, 249); assert.equal(geo.regions.FR.length, 101);
  assert.ok(geo.countries.filter((c) => !c[2]).length <= 7);
  assert.equal(geo.countries.find((c) => c[0] === 'ES')[2], '34');
});

test('filtres : mixte dans homme et femme, pointure en stock, recherche sans accent', () => {
  const all = [p, q]; const ids = (f) => S.applyFilters(all, { ...F, ...f }).map((x) => x.id);
  assert.deepEqual(ids({ cat: 'femme' }), ['a']);
  assert.deepEqual(ids({ cat: 'homme' }), ['a', 'b']);
  assert.deepEqual(ids({ sizes: ['40'] }), []);
  assert.deepEqual(ids({ sizes: ['40', '42'] }), ['a', 'b']);
  assert.deepEqual(ids({ q: 'ete running' }), ['b']);
  assert.deepEqual(ids({ sale: true }), ['b']);
  assert.deepEqual(ids({ styles: ['basse'], colors: ['blanc'] }), ['a']);
  assert.deepEqual(ids({ sort: 'desc' }), ['b', 'a']);
});
test('filtres : aller-retour par l\'adresse', () => {
  const f = { cat: 'femme', sizes: ['38', '39'], styles: ['running'], colors: ['bleu'], sale: true, q: 'été', sort: 'asc' };
  const url = S.writeFilters(f);
  assert.deepEqual(S.readFilters(Object.fromEntries(new URL(url, 'http://x').searchParams)), f);
  assert.equal(S.writeFilters(F), '/boutique');
  assert.equal(S.countFilters(f), 5);
});
test('pointures : longueur du pied', () => {
  assert.equal(S.footLength(42), 26.5);
  assert.equal(S.sizeForFoot('26,5'), 42);
  for (let eu = 28; eu <= 48; eu++) assert.equal(S.sizeForFoot(S.footLength(eu)), eu);
  assert.equal(S.sizeForFoot('abc'), null); assert.equal(S.sizeForFoot(80), null); assert.equal(S.sizeForFoot(15), null);
});
