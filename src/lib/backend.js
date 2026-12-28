/* Point d'entrée unique vers les données. Le catalogue, les codes et le suivi se lisent directement (rest.js) ;
   le reste charge le module Firebase au premier appel (firebase.js). */
import { promoOn, trackKey } from './shop.js';
import { readAll, readDoc } from './rest.js';

const OUTDATED = 'Le site vient d\'être mis à jour. Rechargez la page, puis recommencez.';
const load = (get) => get().catch(() => { throw new Error(navigator.onLine === false ? 'Connexion impossible. Vérifiez votre accès à internet.' : OUTDATED); });
const sdk = () => load(() => import('./firebase.js'));
const call = (name) => async (...args) => (await sdk())[name](...args);

/* Compte connecté : seuls le nom, l'e-mail et le rôle sont gardés, pour afficher l'en-tête sans charger Firebase */
const HINT = 'exs_account';
export const ACCOUNT_EVENT = 'exs:account';
export const accountHint = () => { try { return JSON.parse(localStorage.getItem(HINT)); } catch { return null; } };
function remember(s) {
  try {
    if (s) localStorage.setItem(HINT, JSON.stringify({ name: s.name, email: s.user.email, role: s.role })); else localStorage.removeItem(HINT);
  } catch { /* stockage indisponible */ }
  window.dispatchEvent(new Event(ACCOUNT_EVENT));
  return s;
}
const account = (name) => async (...args) => remember(await call(name)(...args));

const byPlace = (a, b) => (a.position ?? 0) - (b.position ?? 0) || String(a.name).localeCompare(b.name);
export const backend = {
  /* Lecture directe */
  listProducts: async () => (await readAll('products')).sort(byPlace),
  checkPromo: async (code) => { const c = String(code).trim().toUpperCase(); const p = /^[A-Z0-9]{3,20}$/.test(c) ? await readDoc(`promos/${c}`) : null; return promoOn(p) ? p.percent : null; },
  readSettings: (name) => readDoc(`settings/${name}`),
  trackOrder: async (num, email) => readDoc(`tracking/${await trackKey(num, email)}`),

  /* Comptes */
  getSession: account('getSession'), signIn: account('signIn'), signUp: account('signUp'), createFirstAdmin: account('createFirstAdmin'), saveProfile: account('saveProfile'),
  signOut: async () => { await call('signOut')(); remember(null); },

  ...Object.fromEntries([
    'resetPassword', 'changePassword', 'adminExists', 'seedIfEmpty', 'listUsers', 'createUser', 'updateUser',
    'createOrder', 'myOrders', 'listOrders', 'updateOrder', 'deleteOrder',
    'savePhoto', 'saveProduct', 'patchProduct', 'sortProducts', 'deleteProduct', 'listPromos', 'savePromo', 'deletePromo',
    'saveSettings', 'sendMessage', 'markMessage', 'deleteMessage', 'subscribe', 'listSubscribers', 'deleteSubscriber', 'exportAll'
  ].map((n) => [n, call(n)])),
  preload: () => { sdk().catch(() => {}); },
  live: () => load(() => import('./live.js')) // watchOrders, watchMessages
};
