import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { backend } from './lib/backend.js';
import { addLine, computeTotals, lineKey, maxQty, reconcile } from './lib/shop.js';

function load(key, def) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : def; } catch { return def; }
}
function save(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch { /* stockage indisponible */ }
}
const asList = (v) => (Array.isArray(v) ? v : []);

/* ---------- Catalogue : produits et codes promo, chargés depuis le backend ---------- */
const CatalogCtx = createContext(null);
export const useCatalog = () => useContext(CatalogCtx);

export function CatalogProvider({ children }) {
  const [products, setProducts] = useState(null);
  const [promos, setPromos] = useState([]);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    try {
      const [p, c] = await Promise.all([backend.listProducts(), backend.listPromos()]);
      setProducts(p); setPromos(c); setError('');
    } catch (e) {
      setError(e.message || 'Chargement impossible.');
    }
  }, []);
  useEffect(() => { reload(); }, [reload]);

  const value = useMemo(() => {
    const all = products || [];
    const map = new Map(all.map((p) => [p.id, p]));
    return {
      ready: products !== null,
      error,
      all,                                             // toutes les paires (admin)
      products: all.filter((p) => p.active !== false), // paires visibles en boutique
      promos,
      byId: (id) => map.get(id),
      reload
    };
  }, [products, promos, error, reload]);

  return <CatalogCtx.Provider value={value}>{children}</CatalogCtx.Provider>;
}

/* ---------- Panier, favoris, code promo ---------- */
const Ctx = createContext(null);
export const useStore = () => useContext(Ctx);

export function StoreProvider({ children }) {
  const { ready, byId, reload } = useCatalog();
  const [cart, setCart] = useState(() => asList(load('exs_cart', [])).filter((l) => l?.id && l.size && l.qty > 0).map(({ id, size, qty }) => ({ id, size: String(size), qty })));
  const [favs, setFavs] = useState(() => asList(load('exs_favs', [])));
  const [promo, setPromo] = useState(() => { const p = load('exs_promo', null); return p?.code ? p : null; });
  const [ship, setShip] = useState('standard');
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
    if (!ready) return;
    const r = reconcile(cart, byId);
    if (r.changed) { setCart(r.cart); notify('Votre panier a été ajusté au stock disponible.'); }
  }, [ready, byId, cart, notify]);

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
  }), [cart, favs, promo, ship, layer, toast, order, bump, byId, add, setQty, remove, toggleFav, applyPromo, notify, placeOrder]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
