/* Comptes, commandes et administration : tout ce qui demande le module Firebase.
   Chargé seulement quand on en a besoin (voir backend.js). Les droits sont dans firebase/firestore.rules. */
import { deleteApp, initializeApp } from 'firebase/app';
import {
  browserLocalPersistence, connectAuthEmulator, createUserWithEmailAndPassword, EmailAuthProvider, indexedDBLocalPersistence, initializeAuth, inMemoryPersistence,
  reauthenticateWithCredential, sendPasswordResetEmail, signInWithEmailAndPassword, signOut as leave, updatePassword, updateProfile
} from 'firebase/auth';
import {
  collection, connectFirestoreEmulator, deleteDoc, doc, getDoc, getDocs, getFirestore, orderBy, query, runTransaction, serverTimestamp, setDoc, Timestamp, updateDoc, where, writeBatch
} from 'firebase/firestore/lite';
import { applyShop, shopDoc, SHIPPING } from '../config.js';
import { homeDoc, SEED_PRODUCTS, SEED_PROMOS } from '../data.js';
import { FIREBASE } from './rest.js';
import { computeTotals, digest, MAX_LINES, promoOn, slug, stockOf, trackKey } from './shop.js';

export const app = initializeApp(FIREBASE);
const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence, inMemoryPersistence] });
auth.languageCode = 'fr';
const db = getFirestore(app);
export const EMULATOR = import.meta.env.VITE_EMULATOR; // tests sur l'ordinateur : « 127.0.0.1 »
if (EMULATOR) { connectAuthEmulator(auth, `http://${EMULATOR}:9099`, { disableWarnings: true }); connectFirestoreEmulator(db, EMULATOR, 8080); }

/* ---------- Erreurs en français ---------- */
const MESSAGES = {
  'auth/email-already-in-use': 'Cette adresse e-mail a déjà un compte. Connectez-vous.',
  'auth/invalid-credential': 'Adresse e-mail ou mot de passe incorrect.',
  'auth/wrong-password': 'Adresse e-mail ou mot de passe incorrect.',
  'auth/user-not-found': 'Adresse e-mail ou mot de passe incorrect.',
  'auth/invalid-email': 'Cette adresse e-mail n\'est pas valide.',
  'auth/weak-password': 'Choisissez un mot de passe d\'au moins 8 caractères.',
  'auth/password-does-not-meet-requirements': 'Ce mot de passe est trop simple.',
  'auth/too-many-requests': 'Trop d\'essais. Patientez quelques minutes avant de recommencer.',
  'auth/network-request-failed': 'Connexion impossible. Vérifiez votre accès à internet.',
  'auth/user-disabled': 'Ce compte est désactivé.',
  'permission-denied': 'Votre compte n\'a pas le droit de faire cette action.',
  'resource-exhausted': 'La limite gratuite de la base est atteinte pour aujourd\'hui. Réessayez demain ou passez au forfait supérieur.',
  unavailable: 'Connexion impossible. Vérifiez votre accès à internet.'
};
export const explain = (e, instead = {}) => {
  if (!e?.code) return e instanceof Error ? e : new Error('Opération impossible.');
  const out = new Error(instead[e.code] || MESSAGES[e.code] || 'Opération impossible pour le moment. Réessayez dans un instant.');
  out.code = e.code;
  return out;
};
const safe = (fn, instead) => async (...args) => { try { return await fn(...args); } catch (e) { throw explain(e, instead); } };

/* ---------- Conversion des documents : les dates deviennent du texte ---------- */
const when = (v) => (v && typeof v.toDate === 'function' ? v.toDate().toISOString() : v);
export const plain = (s) => ({ ...Object.fromEntries(Object.entries(s.data() || {}).map(([k, v]) => [k, when(v)])), id: s.id });
const all = async (q) => (await getDocs(q)).docs.map(plain);
const ref = (col, id) => doc(db, col, id);
const newId = () => doc(collection(db, 'photos')).id;

/* ================= Comptes ================= */
async function sessionOf(user) {
  const s = await getDoc(ref('users', user.uid));
  let u = s.exists() ? s.data() : null;
  if (!u) { // inscription interrompue juste après la création du compte : on complète la fiche
    u = { name: (user.displayName || user.email.split('@')[0]).slice(0, 80), email: user.email, role: null };
    await setDoc(ref('users', user.uid), { ...u, createdAt: serverTimestamp(), lastSignInAt: serverTimestamp() });
  }
  return { user: { id: user.uid, email: user.email }, role: u.role || null, name: u.name || '', tel: u.tel || '', address: u.address || null };
}
export const getSession = safe(async () => {
  await auth.authStateReady();
  return auth.currentUser ? sessionOf(auth.currentUser) : null;
});
export const signIn = safe(async (email, password) => {
  const { user } = await signInWithEmailAndPassword(auth, email.trim(), password);
  const s = await sessionOf(user);
  updateDoc(ref('users', user.uid), { lastSignInAt: serverTimestamp() }).catch(() => {});
  return s;
});
export const signUp = safe(async ({ name, email, password }) => {
  const { user } = await createUserWithEmailAndPassword(auth, email.trim(), password);
  await updateProfile(user, { displayName: name }).catch(() => {});
  return sessionOf(user);
});
export const signOut = safe(() => leave(auth));
export const resetPassword = safe((email) => sendPasswordResetEmail(auth, email.trim()), { 'auth/user-not-found': 'Aucun compte avec cette adresse.' });
export const changePassword = safe(async (current, next) => {
  await reauthenticateWithCredential(auth.currentUser, EmailAuthProvider.credential(auth.currentUser.email, current));
  await updatePassword(auth.currentUser, next);
}, { 'auth/invalid-credential': 'Le mot de passe actuel est incorrect.', 'auth/wrong-password': 'Le mot de passe actuel est incorrect.' });
export const saveProfile = safe(async (patch) => { await updateDoc(ref('users', auth.currentUser.uid), patch); return sessionOf(auth.currentUser); });

/* ---------- Premier administrateur : possible une seule fois, tant que meta/setup n'existe pas ---------- */
export const adminExists = safe(async () => (await getDoc(ref('meta', 'setup'))).exists());
export const createFirstAdmin = safe(async ({ name, email, password }) => {
  let user;
  try { ({ user } = await createUserWithEmailAndPassword(auth, email.trim(), password)); }
  catch (e) { // l'adresse a déjà un compte client : on s'y connecte pour lui donner le rôle
    if (e.code !== 'auth/email-already-in-use') throw e;
    ({ user } = await signInWithEmailAndPassword(auth, email.trim(), password));
  }
  await updateProfile(user, { displayName: name }).catch(() => {});
  const known = (await getDoc(ref('users', user.uid))).exists();
  const b = writeBatch(db);
  b.set(ref('meta', 'setup'), { uid: user.uid, at: serverTimestamp() });
  if (known) b.update(ref('users', user.uid), { role: 'admin' });
  else b.set(ref('users', user.uid), { name, email: user.email, role: 'admin', createdAt: serverTimestamp(), lastSignInAt: serverTimestamp() });
  await b.commit();
  return sessionOf(user);
}, { 'permission-denied': 'Un administrateur existe déjà. Demandez-lui de vous donner un accès.' });
// Base neuve : catalogue de départ, code promo et réglages
export const seedIfEmpty = safe(async () => {
  if ((await getDoc(ref('settings', 'shop'))).exists()) return false;
  const b = writeBatch(db);
  for (const { id, ...p } of SEED_PRODUCTS) b.set(ref('products', id), { ...p, lastOrder: null });
  for (const { code, ...p } of SEED_PROMOS) b.set(ref('promos', code), { ...p, until: null });
  b.set(ref('settings', 'home'), homeDoc());
  b.set(ref('settings', 'shop'), shopDoc());
  await b.commit();
  return true;
});

/* ---------- Équipe et clients ---------- */
export const listUsers = safe(() => all(query(collection(db, 'users'), orderBy('createdAt', 'desc'))));
export const createUser = safe(async ({ name, email, password, role }) => {
  // Une seconde connexion, le temps de la création : l'administrateur garde la sienne
  const other = initializeApp(FIREBASE, `equipe-${Date.now()}`);
  try {
    const a = initializeAuth(other, { persistence: inMemoryPersistence });
    if (EMULATOR) connectAuthEmulator(a, `http://${EMULATOR}:9099`, { disableWarnings: true });
    const { user } = await createUserWithEmailAndPassword(a, email.trim(), password);
    await updateProfile(user, { displayName: name }).catch(() => {});
    await setDoc(ref('users', user.uid), { name, email: user.email, role, createdAt: serverTimestamp(), lastSignInAt: null });
  } finally { deleteApp(other).catch(() => {}); }
}, { 'auth/email-already-in-use': 'Cette adresse a déjà un compte. Demandez à la personne de se connecter une fois sur le site : elle apparaîtra ici et vous pourrez lui donner un rôle.' });
export const updateUser = safe((id, patch) => updateDoc(ref('users', id), patch));

/* ================= Commandes ================= */
const hex = () => [...crypto.getRandomValues(new Uint8Array(4))].map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase();

/* Tout se fait en une fois : la commande, le stock et le suivi. Si une paire part entre-temps, rien n'est enregistré.
   Les prix sont relus dans la base, et les règles de la base refusent tout montant différent. */
export const createOrder = safe(async (input) => {
  await auth.authStateReady();
  const uid = auth.currentUser?.uid || null;
  const num = `EXS-${hex()}`;
  const track = await trackKey(num, input.customer.email);
  if (input.lines.length > MAX_LINES) throw new Error(`Une commande contient ${MAX_LINES} paires différentes au maximum.`);
  const order = await runTransaction(db, async (t) => {
    const ids = [...new Set(input.lines.map((l) => l.id))];
    const [shop, promo, ...found] = await Promise.all([t.get(ref('settings', 'shop')), input.promo ? t.get(ref('promos', input.promo)) : null, ...ids.map((id) => t.get(ref('products', id)))]);
    const products = new Map(found.filter((s) => s.exists()).map((s) => [s.id, plain(s)]));
    const stocks = {};
    for (const l of input.lines) {
      const p = products.get(l.id);
      if (!p || p.active === false) throw new Error(`${l.name} n'est plus en vente. Retirez cette paire de votre panier.`);
      if (p.price !== l.unit || p.name !== l.name) throw new Error(`La fiche de ${p.name} vient de changer (${p.price.toFixed(2).replace('.', ',')} €). Vérifiez votre panier, puis validez à nouveau.`);
      stocks[l.id] = stocks[l.id] || { ...p.stock };
      const left = stockOf({ stock: stocks[l.id] }, l.size) - l.qty;
      if (left < 0) throw new Error(`Il ne reste plus assez de ${p.name} en ${l.size}.`);
      stocks[l.id][l.size] = left;
    }
    applyShop(shop.data());
    if (!SHIPPING[input.shipping.method]) throw new Error('Ce mode de livraison n\'est plus proposé. Choisissez-en un autre.');
    const code = promo?.exists() ? plain(promo) : null;
    if (input.promo && !promoOn(code)) throw new Error(`Le code ${input.promo} n'est plus valable. Retirez-le, puis validez à nouveau.`);
    const totals = computeTotals(input.lines, code?.percent, input.shipping.method, (id) => products.get(id));
    if (Math.abs(totals.total - input.total) > 0.005) throw new Error(`Le total vient de changer : ${totals.total.toFixed(2).replace('.', ',')} €. Vérifiez votre commande, puis validez à nouveau.`);
    const saved = {
      uid, track, status: 'nouvelle', paid: false, customer: input.customer, address: input.address, payment: input.payment, promo: input.promo || null, note: input.note || '',
      shipping: { method: input.shipping.method, label: SHIPPING[input.shipping.method].label, delay: SHIPPING[input.shipping.method].delay, price: totals.shipping },
      lines: input.lines.map(({ id, name, img, size, qty, unit }) => ({ id, name, img: img || '', size, qty, unit })),
      subtotal: totals.sub, discount: totals.discount, total: totals.total
    };
    t.set(ref('orders', num), { ...saved, createdAt: serverTimestamp() });
    for (const id of ids) t.update(ref('products', id), { stock: stocks[id], lastOrder: num });
    t.set(ref('tracking', track), { num, status: 'nouvelle', total: totals.total, items: input.lines.reduce((n, l) => n + l.qty, 0), delivery: saved.shipping.label, createdAt: serverTimestamp() });
    return saved;
  });
  return { ...order, id: num, num, createdAt: new Date().toISOString() };
}, { 'permission-denied': 'La commande n\'a pas été acceptée : un prix ou un stock vient peut-être de changer. Rechargez la page, puis recommencez.', aborted: 'Plusieurs clients commandent ces paires en même temps. Recommencez dans un instant.' });

const withNum = (o) => ({ ...o, num: o.id });
export const myOrders = safe(async () => {
  await auth.authStateReady();
  if (!auth.currentUser) return [];
  return (await all(query(collection(db, 'orders'), where('uid', '==', auth.currentUser.uid)))).map(withNum).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
});
export const listOrders = safe(async () => (await all(query(collection(db, 'orders'), orderBy('createdAt', 'desc')))).map(withNum));

/* patch : { status, paid, carrier, tracking, memo }. Annuler remet les paires en stock, rétablir les reprend. */
export const updateOrder = safe((num, patch) => runTransaction(db, async (t) => {
  const s = await t.get(ref('orders', num));
  if (!s.exists()) throw new Error('Cette commande n\'existe plus.');
  const o = s.data();
  const sign = patch.status === undefined || patch.status === o.status ? 0 : patch.status === 'annulee' ? 1 : o.status === 'annulee' ? -1 : 0;
  if (sign) {
    const ids = [...new Set(o.lines.map((l) => l.id))];
    for (const p of await Promise.all(ids.map((id) => t.get(ref('products', id))))) {
      if (!p.exists()) continue; // la paire a été supprimée du catalogue
      const stock = { ...p.data().stock };
      for (const l of o.lines.filter((x) => x.id === p.id)) {
        const n = stockOf({ stock }, l.size) + sign * l.qty;
        if (n < 0) throw new Error(`Stock insuffisant pour rétablir la commande : ${l.name} en ${l.size}.`);
        stock[l.size] = n;
      }
      t.update(ref('products', p.id), { stock });
    }
  }
  t.update(ref('orders', num), { ...patch, updatedAt: serverTimestamp() });
  const seen = Object.fromEntries(['status', 'carrier', 'tracking'].filter((k) => patch[k] !== undefined).map((k) => [k, patch[k]]));
  if (Object.keys(seen).length) t.set(ref('tracking', o.track), { ...seen, updatedAt: serverTimestamp() }, { merge: true });
}));
export const deleteOrder = safe(async (o) => {
  const b = writeBatch(db);
  b.delete(ref('orders', o.num)); b.delete(ref('tracking', o.track));
  await b.commit();
});

/* ================= Catalogue ================= */
// Les nouvelles photos (data:) sont rangées dans la base en deux tailles, la fiche ne garde que leur nom
export const savePhoto = safe(async ({ large, small }) => {
  const id = newId();
  const b = writeBatch(db);
  b.set(ref('photos', id), { data: large }); b.set(ref('photos', `${id}-s`), { data: small });
  await b.commit();
  return `fs:${id}`;
});
// La petite taille est gardée : elle illustre encore les commandes passées
const dropPhotos = (names) => Promise.all(names.filter((n) => String(n).startsWith('fs:')).map((n) => deleteDoc(ref('photos', n.slice(3))).catch(() => {})));

/* before : la fiche telle qu'elle était à l'ouverture. Une pointure que l'on n'a pas touchée garde le stock du moment,
   même si un client vient d'en acheter une pendant la modification. */
export const saveProduct = safe(async (input, before) => {
  const p = JSON.parse(JSON.stringify(input));
  let id = p.id;
  if (!id) {
    const base = slug(p.name) || 'basket';
    id = base;
    for (let n = 2; (await getDoc(ref('products', id))).exists(); n++) id = `${base}-${n}`;
  }
  delete p.id;
  await runTransaction(db, async (t) => {
    const s = await t.get(ref('products', id));
    const now = s.exists() ? s.data() : null;
    if (now && before) for (const k of Object.keys(p.stock)) if (before.stock?.[k] === p.stock[k] && now.stock[k] !== undefined) p.stock[k] = now.stock[k];
    t.set(ref('products', id), { ...p, lastOrder: now?.lastOrder || null });
  });
  if (before) await dropPhotos(before.images.filter((n) => !p.images.includes(n)));
  return id;
});
export const patchProduct = safe((id, patch) => updateDoc(ref('products', id), patch));
export const sortProducts = safe(async (ids) => {
  const b = writeBatch(db);
  ids.forEach((id, position) => b.update(ref('products', id), { position }));
  await b.commit();
});
export const deleteProduct = safe(async (p) => { await deleteDoc(ref('products', p.id)); await dropPhotos(p.images || []); });

export const listPromos = safe(async () => (await all(collection(db, 'promos'))).map(({ id, ...p }) => ({ ...p, code: id })));
export const savePromo = safe(({ code, percent, active, until }) => setDoc(ref('promos', code), { percent, active, until: until ? Timestamp.fromDate(new Date(until)) : null }));
export const deletePromo = safe((code) => deleteDoc(ref('promos', code)));

/* ================= Réglages, messages, lettre ================= */
export const saveSettings = safe((name, data) => setDoc(ref('settings', name), JSON.parse(JSON.stringify(data))));

export const sendMessage = safe(({ name, email, order, text }) => setDoc(doc(collection(db, 'messages')), { name, email, order, text, createdAt: serverTimestamp(), read: false }));
export const markMessage = safe((id, read) => updateDoc(ref('messages', id), { read }));
export const deleteMessage = safe((id) => deleteDoc(ref('messages', id)));

export const subscribe = async (email) => {
  const e = email.trim().toLowerCase();
  try { await setDoc(ref('news', await digest(e)), { email: e, createdAt: serverTimestamp() }); }
  catch (ex) { if (ex.code !== 'permission-denied') throw explain(ex); } // déjà inscrit : rien à changer
};
export const listSubscribers = safe(() => all(query(collection(db, 'news'), orderBy('createdAt', 'desc'))));
export const deleteSubscriber = safe((id) => deleteDoc(ref('news', id)));

/* Copie complète de la boutique (sans les mots de passe, que personne ne peut lire) */
export const exportAll = safe(async () => {
  const names = ['products', 'promos', 'orders', 'users', 'messages', 'news', 'settings'];
  const read = async (n) => (n === 'settings' ? Promise.all(['shop', 'home'].map(async (id) => plain(await getDoc(ref(n, id))))) : all(collection(db, n)));
  const parts = await Promise.all(names.map(read));
  return Object.fromEntries(names.map((n, i) => [n, parts[i]]));
});
