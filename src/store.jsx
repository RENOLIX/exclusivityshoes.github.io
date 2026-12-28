import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { SHIPPING } from './config.js';
import { ACCOUNT_EVENT, accountHint, backend } from './lib/backend.js';
import { refreshSettings } from './lib/settings.js';
import { addLine, computeTotals, lineKey, MAX_LINES, maxQty, reconcile } from './lib/shop.js';

function load(key, def) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : def; } catch { return def; }
}
function save(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch { /* stockage indisponible */ }
}
const asList = (v) => (Array.isArray(v) ? v : []);

/* ---------- Catalogue et réglages ----------
   Le dernier catalogue connu s'affiche tout de suite, puis il est remplacé par celui de la base. */
const CatalogCtx = createContext(null);
export const useCatalog = () => useContext(CatalogCtx);
const known = () => { const l = load('exs_catalog', null); return Array.isArray(l) && l.length ? l : null; };

export function CatalogProvider({ children }) {
  const [products, setProducts] = useState(known);
  const [fresh, setFresh] = useState(false); // vrai : le stock affiché vient de la base, pas de la visite précédente
  const [version, setVersion] = useState(0); // change avec les réglages : tout le site se remet à jour
  const [error, setError] = useState('');
  const at = useRef(0);

  const reload = useCallback(async () => {
    at.current = Date.now();
    try {
      const [p] = await Promise.all([backend.listProducts(), refreshSettings().then((changed) => { if (changed) setVersion((v) => v + 1); }).catch(() => {})]);
      setProducts(p); setFresh(true); setError(''); save('exs_catalog', p);
    } catch (e) {
      setError(e.message || 'Chargement impossible.');
    }
  }, []);
  useEffect(() => { reload(); }, [reload]);
  // De retour sur l'onglet après quelques minutes : le stock a pu changer
  useEffect(() => {
    const back = () => { if (document.visibilityState === 'visible' && Date.now() - at.current > 180000) reload(); };
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, [reload]);

  const value = useMemo(() => {
    const all = products || [];
    const map = new Map(all.map((p) => [p.id, p]));
    return {
      ready: products !== null,
      fresh, version, error,
      all,                                             // toutes les paires (admin)
      products: all.filter((p) => p.active !== false), // paires visibles en boutique
      byId: (id) => map.get(id),
      reload
    };
  }, [products, fresh, version, error, reload]);

  return <CatalogCtx.Provider value={value}>{children}</CatalogCtx.Provider>;
}

/* ---------- Compte du client, connu d'une visite à l'autre ---------- */
export function useAccount() {
  const [a, setA] = useState(accountHint);
  useEffect(() => {
    const on = (e) => { if (e.type !== 'storage' || e.key === 'exs_account') setA(accountHint()); };
    window.addEventListener(ACCOUNT_EVENT, on); window.addEventListener('storage', on);
    return () => { window.removeEventListener(ACCOUNT_EVENT, on); window.removeEventListener('storage', on); };
  }, []);
  return a;
}

/* ---------- Panier, favoris, code promo ---------- */
const Ctx = createContext(null);
export const useStore = () => useContext(Ctx);

export function StoreProvider({ children }) {
  const { fresh, version, byId, reload } = useCatalog();
  const [cart, setCart] = useState(() => asList(load('exs_cart', [])).filter((l) => l?.id && l.size && l.qty > 0).map(({ id, size, qty }) => ({ id, size: String(size), qty })));
  const [favs, setFavs] = useState(() => asList(load('exs_favs', [])));
  const [promo, setPromo] = useState(() => { const p = load('exs_promo', null); return p?.code ? p : null; });
  const [picked, setShip] = useState('');
  const ship = SHIPPING[picked] ? picked : Object.keys(SHIPPING)[0];
  const [layer, setLayer] = useState(null); // 'cart' | 'menu' | 'sizes' | 'filters'
  const [toast, setToast] = useState('');
  // Dernière commande, gardée pour l'onglet en cours : on la retrouve au retour de PayPal
  const [order, setOrder] = useState(() => { try { return JSON.parse(sessionStorage.getItem('exs_order')) || null; } catch { return null; } });
  const [bump, setBump] = useState(0);
  const timer = useRef();

  const notify = useCallback((msg) => {
    setToast(msg);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(''), 3200);
  }, []);

  // Le stock ou le catalogue ont pu changer : on ajuste le panier et on prévient.
  useEffect(() => {
    if (!fresh) return;
    const r = reconcile(cart, byId);
    if (r.changed) { setCart(r.cart); notify('Votre panier a été ajusté au stock disponible.'); }
  }, [fresh, byId, cart, notify]);

  // Au chargement, on revérifie le code gardé en mémoire : il a pu être désactivé depuis.
  useEffect(() => {
    const code = load('exs_promo', null)?.code;
    if (!code) return;
    backend.checkPromo(code)
      .then((percent) => setPromo((p) => (p?.code === code ? (percent ? { code, percent } : null) : p)))
      .catch(() => {});
  }, []);

  useEffect(() => save('exs_cart', cart), [cart]);
  useEffect(() => save('exs_favs', favs), [favs]);
  useEffect(() => save('exs_promo', promo), [promo]);
  // Panier et favoris suivent d'un onglet à l'autre
  useEffect(() => {
    const on = (e) => {
      if (e.key === 'exs_cart') setCart(asList(load('exs_cart', [])));
      if (e.key === 'exs_favs') setFavs(asList(load('exs_favs', [])));
    };
    window.addEventListener('storage', on);
    return () => window.removeEventListener('storage', on);
  }, []);

  const add = useCallback((item) => {
    const r = addLine(cart, item, byId(item.id));
    if (r.full) { notify(`Un panier contient ${MAX_LINES} paires différentes au maximum.`); return false; }
    if (!r.added) { notify(`Tout le stock en ${item.size} est déjà dans votre panier.`); return false; }
    setCart(r.cart);
    setBump((b) => b + 1);
    if (r.added < item.qty) notify(`Il n'en restait que ${r.added} en ${item.size}.`);
    return true;
  }, [cart, byId, notify]);
  const setQty = useCallback((key, qty) => {
    setCart((c) => (qty < 1 ? c.filter((l) => lineKey(l) !== key) : c.map((l) => (lineKey(l) === key ? { ...l, qty: Math.min(maxQty(byId(l.id), l.size), qty) } : l))));
  }, [byId]);
  const remove = useCallback((key) => setCart((c) => c.filter((l) => lineKey(l) !== key)), []);
  const toggleFav = useCallback((id) => {
    const on = !favs.includes(id);
    setFavs(on ? [...favs, id] : favs.filter((x) => x !== id));
    notify(on ? 'Ajouté à vos favoris.' : 'Retiré de vos favoris.');
  }, [favs, notify]);
  const applyPromo = useCallback(async (raw) => {
    const code = (raw || '').trim().toUpperCase();
    if (!code) return 'Saisissez un code promo.';
    let percent = null;
    try { percent = await backend.checkPromo(code); } catch { return 'Vérification impossible. Réessayez dans un instant.'; }
    if (!percent) return `Le code ${code} n'est pas valide.`;
    setPromo({ code, percent });
    return '';
  }, []);

  // Enregistre la commande ; la confirmation affiche la version enregistrée (prix recalculés par la base).
  const placeOrder = useCallback(async (o) => {
    try {
      const saved = await backend.createOrder(o);
      setOrder(saved); setCart([]); setPromo(null);
      try { sessionStorage.setItem('exs_order', JSON.stringify(saved)); } catch { /* stockage indisponible */ }
      return saved;
    } finally { reload(); } // le stock vient de changer (ou a changé entre-temps)
  }, [reload]);

  const value = useMemo(() => ({
    cart, favs, favCount: favs.filter((id) => byId(id)).length, promo: promo?.code || null, ship, layer, toast, order, bump,
    count: cart.reduce((n, l) => n + l.qty, 0),
    totals: computeTotals(cart, promo?.percent, ship, byId),
    add, setQty, remove, toggleFav, applyPromo, removePromo: () => setPromo(null),
    setShip, setLayer, notify, placeOrder
  }), [cart, favs, promo, ship, version, layer, toast, order, bump, byId, add, setQty, remove, toggleFav, applyPromo, notify, placeOrder]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
