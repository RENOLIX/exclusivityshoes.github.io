/* Règles de sécurité de la base, essayées une par une sur une base de test (émulateur Firebase).
   Lancé par GitHub à chaque envoi : voir .github/workflows/deploy.yml. */
import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { assertFails as non, assertSucceeds as oui, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, setLogLevel, Timestamp, updateDoc, where, writeBatch } from 'firebase/firestore';
import { homeDoc, SEED_PRODUCTS } from '../../src/data.js';
import { shopDoc } from '../../src/config.js';

setLogLevel('silent');
let env;
const as = (uid) => env.authenticatedContext(uid, { email: `${uid}@exemple.fr` }).firestore();
const guest = () => env.unauthenticatedContext().firestore();
const now = serverTimestamp;
const [A, B] = SEED_PRODUCTS; // 149,99 € et 189,99 €

before(async () => {
  env = await initializeTestEnvironment({ projectId: 'regles-test', firestore: { host: '127.0.0.1', port: 8080, rules: readFileSync('firebase/firestore.rules', 'utf8') } });
});
after(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore();
    const b = writeBatch(db);
    for (const { id, ...p } of SEED_PRODUCTS) b.set(doc(db, 'products', id), { ...p, lastOrder: null });
    for (let i = 0; i < 8; i++) b.set(doc(db, 'products', 'p' + i), { name: 'Paire ' + i, price: 50 + i, active: true, stock: { 40: 5, 41: 5, '42.5': 5 }, images: [], lastOrder: null });
    b.set(doc(db, 'products', 'cachee'), { name: 'Cachée', price: 60, active: false, stock: { 40: 5 }, images: [], lastOrder: null });
    b.set(doc(db, 'settings', 'shop'), shopDoc()); b.set(doc(db, 'settings', 'home'), homeDoc());
    b.set(doc(db, 'promos', 'DIX'), { percent: 10, active: true, until: null });
    b.set(doc(db, 'promos', 'COUPE'), { percent: 50, active: false, until: null });
    b.set(doc(db, 'promos', 'FINI'), { percent: 50, active: true, until: Timestamp.fromDate(new Date('2020-01-01')) });
    b.set(doc(db, 'promos', 'BIENTOT'), { percent: 15, active: true, until: Timestamp.fromDate(new Date('2099-01-01')) });
    b.set(doc(db, 'meta', 'setup'), { uid: 'chef', at: Timestamp.now() });
    for (const [uid, role] of [['chef', 'admin'], ['vendeur', 'employe'], ['client', null], ['autre', null]]) b.set(doc(db, 'users', uid), { name: uid, email: `${uid}@exemple.fr`, role, createdAt: Timestamp.now(), lastSignInAt: Timestamp.now() });
    await b.commit();
  });
});

const cents = (n) => Math.round(n * 100) / 100;
let serial = 0;
/* Une commande complète, comme celle du site. change : triche à essayer sur { order, stock, track }. */
async function buy(db, wanted, { promo = null, percent = 0, method = 'standard', uid = null, change } = {}) {
  const num = 'EXS-' + (++serial).toString(16).toUpperCase().padStart(8, '0');
  const track = 'suivi' + serial;
  const found = {};
  for (const [id] of wanted) if (!found[id]) found[id] = (await getDoc(doc(db, 'products', id))).data();
  const lines = wanted.map(([id, size, qty]) => ({ id, name: found[id].name, img: found[id].images[0] || '', size, qty, unit: found[id].price }));
  const subtotal = cents(lines.reduce((n, l) => n + l.unit * l.qty, 0));
  const discount = cents(subtotal * percent / 100);
  const mode = shopDoc().shipping[method];
  const price = mode.freeOver && cents(subtotal - discount) >= 100 ? 0 : mode.price;
  const total = cents(subtotal - discount + price);
  const d = {
    num, track,
    order: { uid, track, status: 'nouvelle', paid: false, createdAt: now(), customer: { prenom: 'Léa', nom: 'Martin', email: 'lea@exemple.fr', tel: '+33 612345678' },
      address: { adresse: '1 rue du Test', complement: '', cp: '69003', ville: 'Lyon', region: 'Rhône', pays: 'France', paysCode: 'FR' },
      shipping: { method, label: mode.label, delay: mode.delay, price }, payment: 'attente', promo, note: '', lines, subtotal, discount, total },
    stock: Object.fromEntries(Object.entries(found).map(([id, p]) => [id, { ...p.stock }])),
    extra: {},
    seen: { num, status: 'nouvelle', total, items: lines.reduce((n, l) => n + l.qty, 0), delivery: mode.label, createdAt: now() }
  };
  for (const [id, size, qty] of wanted) d.stock[id][size] -= qty;
  change?.(d);
  const b = writeBatch(db);
  if (d.order) b.set(doc(db, 'orders', d.num), d.order);
  for (const id of Object.keys(d.stock)) b.update(doc(db, 'products', id), { stock: d.stock[id], lastOrder: d.num, ...d.extra });
  if (d.seen) b.set(doc(db, 'tracking', d.track), d.seen);
  await b.commit();
  return d;
}

describe('commandes acceptées', () => {
  test('visiteur, une paire', () => oui(buy(guest(), [[A.id, '42', 1]])));
  test('deux pointures du même modèle et une autre paire', () => oui(buy(guest(), [[A.id, '42', 1], [A.id, '43', 2], [B.id, '44', 1]])));
  test('avec code promo', () => oui(buy(guest(), [[A.id, '42', 1]], { promo: 'DIX', percent: 10 })));
  test('code promo avec date de fin à venir, arrondis', () => oui(buy(guest(), [[A.id, '42', 1], [B.id, '42', 1]], { promo: 'BIENTOT', percent: 15 })));
  test('code promo sur un prix entier impair', () => oui(buy(guest(), [['p1', '40', 1]], { promo: 'DIX', percent: 10 })));
  test('petite commande, livraison payante', () => oui(buy(guest(), [['p0', '40', 1]])));
  test('express, toujours payant', () => oui(buy(guest(), [[B.id, '42', 1]], { method: 'express' })));
  test('huit paires différentes', () => oui(buy(guest(), Array.from({ length: 8 }, (_, i) => ['p' + i, '40', 1]))));
  test('huit paires différentes, code promo, client connecté', () => oui(buy(as('client'), Array.from({ length: 8 }, (_, i) => ['p' + i, '42.5', 2]), { promo: 'DIX', percent: 10, uid: 'client' })));
  test('sept pointures du même modèle', () => oui(buy(guest(), ['40', '41', '42', '43', '44', '45', '46'].map((s) => [A.id, s, 1]))));
  test('huit lignes, trois modèles, client connecté', () => oui(buy(as('client'), [...['40', '41', '42'].map((s) => [A.id, s, 1]), ...['40', '41', '42'].map((s) => [B.id, s, 2]), ['p1', '40', 1], ['p1', '41', 1]], { promo: 'BIENTOT', percent: 15, uid: 'client' })));
  test('huit paires différentes, administrateur', () => oui(buy(as('chef'), Array.from({ length: 8 }, (_, i) => ['p' + i, '41', 1]), { uid: 'chef' })));
  test('commande d\'un administrateur', () => oui(buy(as('chef'), [[A.id, '42', 1]], { uid: 'chef' })));
  test('tout le stock d\'une pointure', () => oui(buy(guest(), [[A.id, '42', 5]])));
});

test('réserve de calcul : les plus grosses commandes passent encore avec 150 calculs de plus par document', async () => {
  const pad = '(' + Array(75).fill('true').join(' && ') + ') && ';
  const rules = readFileSync('firebase/firestore.rules', 'utf8').replace("allow create: if num.matches", `allow create: if ${pad}num.matches`).replace("&& bought(id, getAfter", `&& ${pad}bought(id, getAfter`);
  assert.equal(rules.split(pad).length, 3);
  const save = env;
  const big = await initializeTestEnvironment({ projectId: 'regles-test', firestore: { host: '127.0.0.1', port: 8080, rules } });
  env = big;
  try {
    const tooBig = [];
    const attempt = async (name, f) => { try { await f(); } catch (e) { tooBig.push(name); } };
    await attempt('huit paires', () => buy(as('client'), Array.from({ length: 8 }, (_, i) => ['p' + i, '42.5', 2]), { promo: 'DIX', percent: 10, uid: 'client' }));
    await attempt('sept pointures', () => buy(as('client'), ['40', '41', '42', '43', '44', '45', '46'].map((s) => [A.id, s, 1]), { promo: 'DIX', percent: 10, uid: 'client' }));
    assert.deepEqual(tooBig, []);
  } finally {
    env = await initializeTestEnvironment({ projectId: 'regles-test', firestore: { host: '127.0.0.1', port: 8080, rules: readFileSync('firebase/firestore.rules', 'utf8') } });
    await save.cleanup(); await big.cleanup();
  }
});

describe('triches refusées', () => {
  const cheat = (name, wanted, change, more = {}) => test(name, () => non(buy(guest(), wanted, { ...more, change })));
  const one = [[A.id, '42', 1]];
  cheat('prix baissé', one, (d) => { d.order.lines[0].unit = 1; d.order.subtotal = 1; d.order.total = 5.9; d.order.shipping.price = 4.9; d.seen.total = 5.9; });
  cheat('total baissé', one, (d) => { d.order.total = 10; d.seen.total = 10; });
  cheat('sous-total baissé', one, (d) => { d.order.subtotal = 100; d.order.total = 100; d.seen.total = 100; });
  cheat('remise sans code', one, (d) => { d.order.discount = 50; d.order.total = 99.99; d.seen.total = 99.99; });
  cheat('livraison offerte sans y avoir droit', [['p0', '40', 1]], (d) => { d.order.shipping.price = 0; d.order.total = 50; d.seen.total = 50; });
  cheat('mode de livraison inventé', one, (d) => { d.order.shipping.method = 'gratuit'; });
  cheat('code désactivé', one, null, { promo: 'COUPE', percent: 50 });
  cheat('code expiré', one, null, { promo: 'FINI', percent: 50 });
  cheat('code inexistant', one, null, { promo: 'RIEN', percent: 0 });
  cheat('remise plus forte que le code', one, null, { promo: 'DIX', percent: 90 });
  cheat('ligne en double pour ne retirer qu\'une paire', [[A.id, '42', 1], [A.id, '42', 1]], (d) => { d.stock[A.id]['42'] = 4; });
  cheat('nom modifié', one, (d) => { d.order.lines[0].name = 'Autre'; });
  cheat('une paire de la commande non vérifiée', [[A.id, '42', 1], [B.id, '42', 1]], (d) => { delete d.stock[B.id]; });
  cheat('prix baissé sur la dernière de trois', [[A.id, '42', 1], [A.id, '43', 1], [B.id, '42', 1]], (d) => { d.order.lines[2].unit = 1; d.order.subtotal = cents(A.price * 2 + 1); d.order.total = d.order.subtotal; d.seen.total = d.order.total; });
  cheat('pointure mise à zéro en plus de la bonne', [[A.id, '42', 1], [A.id, '43', 1]], (d) => { d.stock[A.id]['44'] = 0; });
  cheat('pointure ajoutée au passage', one, (d) => { d.stock[A.id]['50'] = 9; });
  cheat('champ en plus dans une ligne', one, (d) => { d.order.lines[0].cadeau = true; });
  cheat('stock non retiré', one, (d) => { d.stock[A.id]['42'] = 5; });
  cheat('stock trop retiré', one, (d) => { d.stock[A.id]['42'] = 0; });
  cheat('autre pointure vidée au passage', one, (d) => { d.stock[A.id]['43'] = 0; });
  cheat('pointure supprimée au passage', one, (d) => { delete d.stock[A.id]['43']; });
  cheat('prix de la fiche modifié au passage', one, (d) => { d.extra = { price: 1 }; });
  cheat('plus que le stock', [[A.id, '42', 6]]);
  cheat('quantité nulle', [[A.id, '42', 0]]);
  cheat('quantité négative', [[A.id, '42', -1]]);
  cheat('quantité à virgule', [[A.id, '42', 0.5]]);
  cheat('pointure inconnue', one, (d) => { d.order.lines[0].size = '99'; });
  cheat('paire masquée', [['cachee', '40', 1]]);
  cheat('commande sans toucher au stock', one, (d) => { d.stock = {}; });
  cheat('stock vidé sans commande', one, (d) => { d.order = null; d.seen = null; });
  cheat('déjà payée', one, (d) => { d.order.paid = true; });
  cheat('déjà livrée', one, (d) => { d.order.status = 'livree'; });
  cheat('date inventée', one, (d) => { d.order.createdAt = Timestamp.fromDate(new Date('2020-01-01')); });
  cheat('au nom d\'un client', one, (d) => { d.order.uid = 'client'; });
  cheat('numéro farfelu', one, (d) => { d.num = 'coucou'; d.seen.num = 'coucou'; });
  cheat('champ en plus', one, (d) => { d.order.pirate = true; });
  cheat('e-mail invalide', one, (d) => { d.order.customer.email = 'rien'; });
  cheat('adresse vide', one, (d) => { d.order.address.adresse = ''; });
  cheat('sous-total négatif sans toucher au stock', one, (d) => { d.stock = {}; d.order.subtotal = -10000000; d.order.total = -10000000 + 4.9; d.order.shipping.price = 4.9; d.seen.total = d.order.total; });
  cheat('nom qui n\'est pas un texte', one, (d) => { d.order.customer.nom = { a: 1 }; });
  cheat('champ manquant dans l\'adresse', one, (d) => { delete d.order.address.region; });
  cheat('champ en plus dans l\'adresse', one, (d) => { d.order.address.x = 'y'; });
  cheat('adresse interminable', one, (d) => { d.order.address.complement = 'x'.repeat(800); });
  cheat('panier vide', one, (d) => { d.order.lines = []; d.order.subtotal = 0; d.order.total = 4.9; d.order.shipping.price = 4.9; d.seen.total = 4.9; d.stock = {}; });
  cheat('neuf lignes', Array.from({ length: 8 }, (_, i) => ['p' + i, '40', 1]).concat([[A.id, '42', 1]]));
  cheat('suivi avec un autre total', one, (d) => { d.seen.total = 1; });
  cheat('suivi d\'une autre commande', one, (d) => { d.track = 'ailleurs'; });
  test('réutiliser une ancienne commande pour vider le stock', async () => {
    const d = await buy(guest(), one);
    await non(updateDoc(doc(guest(), 'products', A.id), { stock: { ...d.stock[A.id], 42: 3 }, lastOrder: d.num }));
  });
  test('réécrire une commande existante', async () => {
    const d = await buy(guest(), one);
    await non(setDoc(doc(guest(), 'orders', d.num), { ...d.order, total: 1 }));
    await non(updateDoc(doc(guest(), 'orders', d.num), { status: 'annulee' }));
    await non(deleteDoc(doc(guest(), 'orders', d.num)));
  });
});

describe('lecture', () => {
  test('visiteur : catalogue, réglages, code connu et suivi, rien d\'autre', async () => {
    const d = await buy(guest(), [[A.id, '42', 1]]);
    const db = guest();
    await oui(getDocs(collection(db, 'products'))); await oui(getDoc(doc(db, 'settings', 'shop'))); await oui(getDoc(doc(db, 'promos', 'DIX'))); await oui(getDoc(doc(db, 'tracking', d.track)));
    for (const c of ['orders', 'users', 'messages', 'news', 'promos', 'tracking', 'photos', 'meta', 'autre']) await non(getDocs(collection(db, c)));
    await non(getDoc(doc(db, 'orders', d.num))); await non(getDoc(doc(db, 'users', 'client')));
  });
  test('client : ses commandes, pas celles des autres', async () => {
    const mine = await buy(as('client'), [[A.id, '42', 1]], { uid: 'client' });
    await oui(getDoc(doc(as('client'), 'orders', mine.num)));
    await oui(getDocs(query(collection(as('client'), 'orders'), where('uid', '==', 'client'))));
    await non(getDoc(doc(as('autre'), 'orders', mine.num)));
    await non(getDocs(query(collection(as('autre'), 'orders'), where('uid', '==', 'client'))));
    await non(getDocs(collection(as('client'), 'orders'))); await non(getDocs(collection(as('client'), 'users')));
  });
  test('employé : commandes, clients, messages ; ni codes ni abonnés', async () => {
    for (const c of ['orders', 'users', 'messages']) await oui(getDocs(collection(as('vendeur'), c)));
    for (const c of ['promos', 'news']) await non(getDocs(collection(as('vendeur'), c)));
    for (const c of ['orders', 'users', 'messages', 'promos', 'news']) await oui(getDocs(collection(as('chef'), c)));
  });
});

describe('comptes et rôles', () => {
  const card = (uid, more = {}) => ({ name: 'Nom', email: `${uid}@exemple.fr`, role: null, createdAt: now(), lastSignInAt: now(), ...more });
  test('inscription simple', () => oui(setDoc(doc(as('neuf'), 'users', 'neuf'), card('neuf'))));
  test('s\'inscrire administrateur ou employé', async () => {
    await non(setDoc(doc(as('neuf'), 'users', 'neuf'), card('neuf', { role: 'admin' })));
    await non(setDoc(doc(as('neuf'), 'users', 'neuf'), card('neuf', { role: 'employe' })));
  });
  test('prendre la place du premier administrateur', async () => {
    const db = as('neuf'); const b = writeBatch(db);
    b.set(doc(db, 'meta', 'setup'), { uid: 'neuf', at: now() }); b.set(doc(db, 'users', 'neuf'), card('neuf', { role: 'admin' }));
    await non(b.commit());
    await non(deleteDoc(doc(as('chef'), 'meta', 'setup')));
  });
  test('se donner un rôle, changer la fiche d\'un autre', async () => {
    await non(updateDoc(doc(as('client'), 'users', 'client'), { role: 'admin' }));
    await non(updateDoc(doc(as('vendeur'), 'users', 'vendeur'), { role: 'admin' }));
    await non(updateDoc(doc(as('vendeur'), 'users', 'client'), { role: 'employe' }));
    await non(updateDoc(doc(as('autre'), 'users', 'client'), { name: 'Pirate' }));
    await non(setDoc(doc(as('neuf'), 'users', 'neuf'), card('neuf', { email: 'chef@exemple.fr' })));
  });
  test('client : son nom, son téléphone, son adresse', async () => {
    await oui(updateDoc(doc(as('client'), 'users', 'client'), { name: 'Léa M', tel: '+33 612345678', address: { ville: 'Lyon' } }));
    await oui(updateDoc(doc(as('client'), 'users', 'client'), { lastSignInAt: now() }));
    await non(updateDoc(doc(as('client'), 'users', 'client'), { name: '' }));
  });
  test('administrateur : donne et retire un accès, sauf le sien', async () => {
    await oui(updateDoc(doc(as('chef'), 'users', 'client'), { role: 'employe' }));
    await oui(updateDoc(doc(as('chef'), 'users', 'client'), { role: null }));
    await non(updateDoc(doc(as('chef'), 'users', 'client'), { role: 'roi' }));
    await non(updateDoc(doc(as('chef'), 'users', 'chef'), { role: null }));
    await oui(updateDoc(doc(as('chef'), 'users', 'chef'), { name: 'Chef' }));
    await oui(setDoc(doc(as('chef'), 'users', 'recrue'), { ...card('recrue'), role: 'employe', lastSignInAt: null }));
    await non(setDoc(doc(as('vendeur'), 'users', 'recrue2'), { ...card('recrue2'), role: 'employe', lastSignInAt: null }));
  });
  test('premier administrateur sur une base vide, une seule fois', async () => {
    await env.clearFirestore();
    const db = as('premier');
    await non(setDoc(doc(db, 'meta', 'setup'), { uid: 'premier', at: now() })); // sans la fiche administrateur
    await non(setDoc(doc(db, 'users', 'premier'), card('premier', { role: 'admin' }))); // sans la réservation
    const claim = (d, uid) => { const b = writeBatch(d); b.set(doc(d, 'meta', 'setup'), { uid, at: now() }); b.set(doc(d, 'users', uid), card(uid, { role: 'admin' })); return b.commit(); };
    await oui(claim(db, 'premier')); await non(claim(as('second'), 'second'));
  });
  test('premier administrateur qui avait déjà un compte client', async () => {
    await env.clearFirestore();
    const db = as('premier');
    await oui(setDoc(doc(db, 'users', 'premier'), card('premier')));
    const b = writeBatch(db); b.set(doc(db, 'meta', 'setup'), { uid: 'premier', at: now() }); b.update(doc(db, 'users', 'premier'), { role: 'admin' });
    await oui(b.commit());
  });
});

describe('gestion', () => {
  test('commande : suivie par l\'équipe, montant intouchable, suppression réservée à l\'administrateur', async () => {
    const d = await buy(guest(), [[A.id, '42', 1]]);
    await oui(updateDoc(doc(as('vendeur'), 'orders', d.num), { status: 'expediee', paid: true, carrier: 'DHL', tracking: 'X1', memo: 'ok', updatedAt: now() }));
    await oui(updateDoc(doc(as('vendeur'), 'tracking', d.track), { status: 'expediee', carrier: 'DHL', tracking: 'X1', updatedAt: now() }));
    await non(updateDoc(doc(as('vendeur'), 'orders', d.num), { total: 1 }));
    await non(updateDoc(doc(as('client'), 'orders', d.num), { status: 'livree' }));
    await non(updateDoc(doc(guest(), 'tracking', d.track), { status: 'livree' }));
    await non(deleteDoc(doc(as('vendeur'), 'orders', d.num)));
    await oui(deleteDoc(doc(as('chef'), 'orders', d.num)));
  });
  test('catalogue, photos : équipe seulement', async () => {
    const p = { name: 'X', price: 10, active: true, stock: { 40: 1 }, images: [], lastOrder: null };
    for (const u of ['chef', 'vendeur']) {
      await oui(setDoc(doc(as(u), 'products', 'x-' + u), p)); await oui(updateDoc(doc(as(u), 'products', A.id), { price: 99 })); await oui(updateDoc(doc(as(u), 'products', A.id), { stock: { 40: 9 } }));
      await oui(setDoc(doc(as(u), 'photos', 'f-' + u), { data: 'data:' })); await oui(deleteDoc(doc(as(u), 'products', 'x-' + u)));
    }
    for (const db of [guest(), as('client')]) { await non(setDoc(doc(db, 'products', 'y'), p)); await non(updateDoc(doc(db, 'products', A.id), { price: 1 })); await non(updateDoc(doc(db, 'products', A.id), { stock: { 40: 0 } })); await non(deleteDoc(doc(db, 'products', A.id))); await non(setDoc(doc(db, 'photos', 'z'), { data: 'x' })); }
  });
  test('réglages et codes : administrateur seulement', async () => {
    await oui(updateDoc(doc(as('chef'), 'settings', 'shop'), { freeShip: 80 })); await oui(setDoc(doc(as('chef'), 'promos', 'NEUF'), { percent: 5, active: true, until: null }));
    for (const db of [guest(), as('client'), as('vendeur')]) { await non(updateDoc(doc(db, 'settings', 'shop'), { freeShip: 1 })); await non(setDoc(doc(db, 'promos', 'GRATUIT'), { percent: 90, active: true, until: null })); }
  });
  test('messages et lettre d\'information', async () => {
    const m = { name: 'Léa', email: 'lea@exemple.fr', order: '', text: 'Bonjour', createdAt: now(), read: false };
    await oui(setDoc(doc(guest(), 'messages', 'm1'), m));
    await non(setDoc(doc(guest(), 'messages', 'm2'), { ...m, read: true })); await non(setDoc(doc(guest(), 'messages', 'm3'), { ...m, text: 'x'.repeat(3001) })); await non(setDoc(doc(guest(), 'messages', 'm4'), { ...m, pirate: 1 }));
    await oui(updateDoc(doc(as('vendeur'), 'messages', 'm1'), { read: true })); await non(updateDoc(doc(as('vendeur'), 'messages', 'm1'), { text: 'autre' })); await non(deleteDoc(doc(guest(), 'messages', 'm1'))); await oui(deleteDoc(doc(as('vendeur'), 'messages', 'm1')));
    await oui(setDoc(doc(guest(), 'news', 'n1'), { email: 'lea@exemple.fr', createdAt: now() })); await non(setDoc(doc(guest(), 'news', 'n1'), { email: 'autre@exemple.fr', createdAt: now() }));
    await non(setDoc(doc(guest(), 'news', 'n2'), { email: 'rien', createdAt: now() })); await non(deleteDoc(doc(as('vendeur'), 'news', 'n1'))); await oui(deleteDoc(doc(as('chef'), 'news', 'n1')));
  });
});
