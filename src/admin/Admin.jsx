/* Espace administrateur : /admin, /admin/commandes, /admin/produits, /admin/codes, /admin/abonnes, /admin/utilisateurs
   Toutes les lectures et écritures passent par src/lib/backend.js. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ALL_SIZES, CATS, discountPct, FAMILIES, fmt, onSale, ORDER_STATUS, PAYMENTS, plural, SHOP, SIZE_RUN, STYLES } from '../data.js';
import { backend } from '../lib/backend.js';
import { norm, sizesOf, stockOf, totalStock } from '../lib/shop.js';
import { Link } from '../router.jsx';
import { useCatalog } from '../store.jsx';
import { Logo, Photo, Toast, useTrap } from '../ui.jsx';
import './admin.css';

/* ---------- Icônes ---------- */
const P = {
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
  orders: '<path d="M6 3.5h12a1 1 0 0 1 1 1V21l-3-2-2.5 2L11 19l-2.5 2L6 19V4.5a1 1 0 0 1 0-1Z"/><path d="M9 8h6M9 12h6"/>',
  shoe: '<path d="M3 8c1.6 1 3.2.8 4.5-1L12 11.5c2 1.6 4.5 1.8 6.8 2.4 1.6.4 2.2 1.4 2.2 3.1H3V8Z"/><path d="M3 17v2.5h18V17M9.8 9.4 8.4 11M12 11.5 10.6 13"/>',
  mail: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="m3.5 7 8.5 6 8.5-6"/>',
  left: '<path d="M15 6l-6 6 6 6"/>',
  right: '<path d="m9 6 6 6-6 6"/>',
  copy: '<rect x="8.5" y="8.5" width="12" height="12" rx="2"/><path d="M15.5 8.5v-3a2 2 0 0 0-2-2h-8a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h3"/>',
  box: '<path d="M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5v-9Z"/><path d="m3.5 7.5 8.5 4.5 8.5-4.5M12 12v9"/>',
  percent: '<path d="M19 5 5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>',
  store: '<path d="M4 9.5 5.5 4h13L20 9.5"/><path d="M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0"/><path d="M5 11.5V20h14v-8.5"/><path d="M10 20v-5h4v5"/>',
  logout: '<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4"/><path d="M10 16l-4-4 4-4M6 12h10"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="m4 20 1-4L16.5 4.5l3 3L8 19l-4 1Z"/>',
  trash: '<path d="M4 7h16M10 4h4M6 7l1 13h10l1-13M10 11v5M14 11v5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/>',
  upload: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
  refresh: '<path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.5"/><path d="M20 4v4.5h-4.5"/><path d="M20 12a8 8 0 0 1-13.7 5.6L4 15.5"/><path d="M4 20v-4.5h4.5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  euro: '<path d="M17 6.5a7 7 0 1 0 0 11"/><path d="M4 10h9M4 14h9"/>',
  basket: '<path d="M5 8h14l-1 12H6L5 8Z"/><path d="M9 8V7a3 3 0 0 1 6 0v1"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  pin: '<path d="M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  truck: '<path d="M3 6h11v10H3zM14 9h4l3 3.5V16h-7z"/><circle cx="7.5" cy="17.5" r="1.8"/><circle cx="17.5" cy="17.5" r="1.8"/>',
  card: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3 10h18"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M14 9l2 2"/>'
};
function I({ n, s = 18 }) {
  return <svg className="adm-ico" width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: P[n] }} />;
}

// [clé, titre, icône, rôles autorisés]
const SECTIONS = [
  ['tableau', 'Tableau de bord', 'grid', ['admin', 'employe']],
  ['commandes', 'Commandes', 'orders', ['admin', 'employe']],
  ['produits', 'Produits', 'shoe', ['admin', 'employe']],
  ['codes', 'Codes promo', 'percent', ['admin']],
  ['abonnes', 'Abonnés', 'mail', ['admin']],
  ['utilisateurs', 'Utilisateurs', 'users', ['admin']]
];
const ROLES = { admin: 'Administrateur', employe: 'Employé' };
const ROLE_HELP = {
  admin: 'Accès complet : commandes, produits, codes promo, abonnés et utilisateurs.',
  employe: 'Commandes et produits seulement.'
};
const dateFmt = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
const dateOnly = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
const dayFmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
const numFmt = new Intl.NumberFormat('fr-FR');
const counted = (o) => o.status !== 'annulee';
const itemsOf = (o) => o.lines.reduce((n, l) => n + l.qty, 0);
const initials = (u) => (u.name || u.email || '?').split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((x) => x[0].toUpperCase()).join('');

/* ================= Racine ================= */
export default function Admin({ section }) {
  const [session, setSession] = useState(undefined);
  const [orders, setOrders] = useState(null);
  const [toast, setToast] = useState('');
  const timer = useRef();
  const catalog = useCatalog();

  const notify = useCallback((msg) => {
    setToast(msg); clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(''), 2800);
  }, []);
  const loadOrders = useCallback(async () => {
    try { setOrders(await backend.listOrders()); } catch (e) { notify(e.message); setOrders([]); }
  }, [notify]);
  const logout = useCallback(async () => { await backend.signOut(); setSession(null); setOrders(null); }, []);

  useEffect(() => {
    document.title = `Admin | ${SHOP.name}`;
    backend.getSession().then(setSession).catch(() => setSession(null));
  }, []);
  // Une fois connecté, on recharge le catalogue : un membre de l'équipe voit aussi les paires masquées et les codes promo.
  useEffect(() => { if (session?.role) { loadOrders(); catalog.reload(); } }, [session, loadOrders]); // eslint-disable-line react-hooks/exhaustive-deps

  if (session === undefined) return <div className="adm-boot" />;
  if (!session) return <Login onDone={setSession} />;
  if (!session.role) return <NoAccess session={session} onLogout={logout} />;

  const allowed = SECTIONS.filter(([, , , roles]) => roles.includes(session.role));
  const current = allowed.find(([k]) => k === section) || allowed[0];
  const todo = (orders || []).filter((o) => o.status === 'nouvelle').length;
  const ctx = { orders, loadOrders, setOrders, notify, catalog, session };

  return (
    <div className="adm">
      <aside className="adm-side">
        <Link className="adm-brand" to="/admin" aria-label="Tableau de bord"><Logo light /></Link>
        <nav className="adm-nav" aria-label="Sections de l'admin">
          {allowed.map(([k, label, ic]) => (
            <Link key={k} to={k === 'tableau' ? '/admin' : `/admin/${k}`} aria-label={label} className={current[0] === k ? 'is-on' : ''} aria-current={current[0] === k ? 'page' : undefined}>
              <I n={ic} /><span>{label}</span>
              {k === 'commandes' && todo > 0 && <b className="adm-count">{todo}</b>}
            </Link>
          ))}
        </nav>
        <div className="adm-side__foot">
          <div className="adm-me" title={session.user.email}>
            <span className="adm-avatar">{initials({ name: session.name, email: session.user.email })}</span>
            <span className="adm-me__txt"><strong>{session.name || session.user.email}</strong><small>{ROLES[session.role]}</small></span>
          </div>
          <Link to="/" aria-label="Voir la boutique"><I n="store" /><span>Voir la boutique</span></Link>
          <button type="button" onClick={logout} aria-label="Se déconnecter"><I n="logout" /><span>Se déconnecter</span></button>
        </div>
      </aside>

      <div className="adm-main">
        <header className="adm-top">
          <h1>{current[1]}</h1>
          <div className="adm-top__right">
            {backend.name === 'local' && (
              <span className="adm-mode" title="Les données restent dans ce navigateur. Reliez Supabase (voir README.md) pour recevoir de vraies commandes.">
                <I n="info" s={15} />Démonstration
              </span>
            )}
            <button type="button" className="adm-btn adm-btn--ghost adm-btn--icon" onClick={() => { loadOrders(); catalog.reload(); notify('Données actualisées.'); }} aria-label="Actualiser"><I n="refresh" /></button>
          </div>
        </header>
        <main className="adm-content" key={current[0]}>
          {current[0] === 'tableau' && <Dashboard {...ctx} />}
          {current[0] === 'commandes' && <Orders {...ctx} />}
          {current[0] === 'produits' && <Products {...ctx} />}
          {current[0] === 'codes' && <Promos {...ctx} />}
          {current[0] === 'abonnes' && <Subscribers {...ctx} />}
          {current[0] === 'utilisateurs' && <Users {...ctx} />}
        </main>
      </div>
      <Toast className="adm-toast" text={toast} />
    </div>
  );
}

/* ================= Connexion ================= */
function Login({ onDone }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [setup, setSetup] = useState(null); // true : aucun administrateur, on propose de créer le premier compte
  const real = backend.authMode === 'password';
  useEffect(() => { if (real) backend.adminExists().then((x) => setSetup(!x)).catch(() => setSetup(false)); }, [real]);

  const submit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v = (k) => String(f.get(k) || '');
    setErr('');
    if (setup) {
      if (v('password').length < 8) return setErr('Choisissez un mot de passe d\'au moins 8 caractères.');
      if (v('password') !== v('confirm')) return setErr('Les deux mots de passe ne sont pas identiques.');
    }
    setBusy(true);
    try {
      onDone(setup
        ? await backend.createFirstAdmin({ email: v('email'), password: v('password'), fullName: v('name').trim() })
        : await backend.signIn(v('email'), v('password')));
    } catch (ex) { setErr(ex.message || 'Connexion impossible.'); setBusy(false); }
  };

  if (real && setup === null) return <div className="adm-boot" />;
  return (
    <div className="adm-login">
      <form className="adm-login__card" onSubmit={submit}>
        <Logo stacked />
        <h1>{setup ? 'Créer le compte administrateur' : 'Espace administrateur'}</h1>
        {!real ? (
          <div className="adm-note">
            <I n="info" />
            <p><strong>Boutique en démonstration.</strong> Pas encore de vrais comptes : les produits et les commandes restent dans ce navigateur. Le fichier README.md explique comment relier la base de données.</p>
          </div>
        ) : setup ? (
          <>
            <p className="adm-muted">Aucun administrateur n'existe encore. Ce premier compte aura tous les droits ; les suivants se créent ensuite depuis la page Utilisateurs.</p>
            <label className="adm-field"><span>Votre nom</span><input className="adm-input" name="name" autoComplete="name" required /></label>
            <label className="adm-field"><span>Adresse e-mail</span><input className="adm-input" name="email" type="email" required autoComplete="username" /></label>
            <label className="adm-field"><span>Mot de passe <small>8 caractères minimum</small></span><input className="adm-input" name="password" type="password" required minLength={8} autoComplete="new-password" /></label>
            <label className="adm-field"><span>Confirmer le mot de passe</span><input className="adm-input" name="confirm" type="password" required autoComplete="new-password" /></label>
          </>
        ) : (
          <>
            <p className="adm-muted">Connectez-vous avec votre compte.</p>
            <label className="adm-field"><span>Adresse e-mail</span><input className="adm-input" name="email" type="email" required autoComplete="username" /></label>
            <label className="adm-field"><span>Mot de passe</span><input className="adm-input" name="password" type="password" required autoComplete="current-password" /></label>
          </>
        )}
        {err && <p className="adm-error" role="alert">{err}</p>}
        <button className="adm-btn adm-btn--primary adm-btn--block" disabled={busy}>
          <I n="lock" />{busy ? 'Un instant…' : !real ? "Entrer dans l'admin" : setup ? 'Créer mon compte' : 'Se connecter'}
        </button>
        <Link className="adm-login__back" to="/">Retour à la boutique</Link>
      </form>
    </div>
  );
}

/* Compte connecté mais sans rôle : un administrateur doit lui en donner un */
function NoAccess({ session, onLogout }) {
  return (
    <div className="adm-login">
      <div className="adm-login__card">
        <Logo stacked />
        <h1>Accès en attente</h1>
        <p className="adm-muted">Le compte {session.user.email} n'a pas encore de rôle. Demandez à un administrateur de vous en attribuer un depuis la page Utilisateurs.</p>
        <button type="button" className="adm-btn adm-btn--ghost adm-btn--block" onClick={onLogout}><I n="logout" />Se déconnecter</button>
        <Link className="adm-login__back" to="/">Retour à la boutique</Link>
      </div>
    </div>
  );
}

/* ================= Éléments communs ================= */
function StatusPill({ status }) {
  return <span className={`adm-pill adm-pill--${status}`}><i aria-hidden="true" />{ORDER_STATUS[status]}</span>;
}
function Empty({ icon, title, children }) {
  return <div className="adm-empty"><I n={icon} s={30} /><h3>{title}</h3>{children && <p>{children}</p>}</div>;
}
function Drawer({ open, onClose, title, sub, children, foot }) {
  const ref = useRef(null);
  useTrap(open, ref);
  useEffect(() => {
    if (!open) return undefined;
    const esc = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', esc);
    const bar = window.innerWidth - document.documentElement.clientWidth; // place de la barre de défilement
    document.body.style.overflow = 'hidden'; document.body.style.paddingRight = `${bar}px`;
    return () => { window.removeEventListener('keydown', esc); document.body.style.overflow = ''; document.body.style.paddingRight = ''; };
  }, [open, onClose]);
  return (
    <>
      <div className={'adm-veil' + (open ? ' is-on' : '')} onClick={onClose} />
      <aside ref={ref} className={'adm-drawer' + (open ? ' is-on' : '')} inert={!open} role="dialog" aria-modal="true" aria-label={title}>
        {open && (
          <>
            <div className="adm-drawer__head">
              <div><h2>{title}</h2>{sub && <div className="adm-muted">{sub}</div>}</div>
              <button type="button" className="adm-btn adm-btn--ghost adm-btn--icon" onClick={onClose} aria-label="Fermer"><I n="x" /></button>
            </div>
            <div className="adm-drawer__body">{children}</div>
            {foot && <div className="adm-drawer__foot">{foot}</div>}
          </>
        )}
      </aside>
    </>
  );
}
function Confirm({ text, onYes, onNo, busy }) {
  const ref = useRef(null);
  useTrap(true, ref);
  useEffect(() => {
    // capture : la touche Échap ferme la confirmation, pas la fiche ouverte derrière
    const esc = (e) => { if (e.key === 'Escape') { e.stopPropagation(); onNo(); } };
    window.addEventListener('keydown', esc, true);
    return () => window.removeEventListener('keydown', esc, true);
  });
  return (
    <div className="adm-modal" role="alertdialog" aria-modal="true" aria-label="Confirmation" ref={ref}>
      <div className="adm-modal__box">
        <p>{text}</p>
        <div className="adm-modal__actions">
          <button type="button" className="adm-btn adm-btn--ghost" data-focus onClick={onNo}>Annuler</button>
          <button type="button" className="adm-btn adm-btn--danger" onClick={onYes} disabled={busy}><I n="trash" />Supprimer</button>
        </div>
      </div>
    </div>
  );
}
function Toggle({ checked, onChange, label }) {
  return (
    <label className="adm-toggle">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <i aria-hidden="true" /><span className="sr-only">{label}</span>
    </label>
  );
}

/* ================= Tableau de bord ================= */
function Dashboard({ orders, catalog }) {
  if (!orders) return <div className="adm-skel" />;
  const ok = orders.filter(counted);
  const revenue = ok.reduce((n, o) => n + o.total, 0);
  const avg = ok.length ? revenue / ok.length : 0;
  const todo = orders.filter((o) => o.status === 'nouvelle' || o.status === 'preparation').length;
  const weekAgo = Date.now() - 7 * 864e5;
  const week = ok.filter((o) => new Date(o.createdAt).getTime() >= weekAgo);

  const best = {};
  ok.forEach((o) => o.lines.forEach((l) => {
    best[l.id] = best[l.id] || { id: l.id, name: l.name, img: l.img, qty: 0, total: 0 };
    best[l.id].qty += l.qty; best[l.id].total += l.qty * l.unit;
  }));
  const top = Object.values(best).sort((a, b) => b.qty - a.qty).slice(0, 5);

  // Pointures à recommander : 2 paires ou moins, sur les fiches visibles
  const low = catalog.products.flatMap((p) => sizesOf(p).filter((x) => stockOf(p, x) <= 2).map((x) => ({ p, size: x, left: stockOf(p, x) })))
    .sort((a, b) => a.left - b.left);

  const tiles = [
    ['euro', "Chiffre d'affaires", fmt(revenue), `${fmt(week.reduce((n, o) => n + o.total, 0))} sur 7 jours`],
    ['orders', 'Commandes', numFmt.format(ok.length), `${week.length} sur 7 jours`],
    ['basket', 'Panier moyen', fmt(avg), `${plural(ok.reduce((n, o) => n + itemsOf(o), 0), 'paire vendue', 'paires vendues')}`],
    ['clock', 'À traiter', numFmt.format(todo), 'Nouvelles ou en préparation']
  ];

  return (
    <div className="adm-stack">
      <section className="adm-tiles">
        {tiles.map(([ic, label, value, sub]) => (
          <div className="adm-tile" key={label}>
            <div className="adm-tile__label"><I n={ic} s={16} />{label}</div>
            <div className="adm-tile__value">{value}</div>
            <div className="adm-tile__sub">{sub}</div>
          </div>
        ))}
      </section>

      <section className="adm-card">
        <div className="adm-card__head"><h2>Ventes des 14 derniers jours</h2><span className="adm-muted">Hors commandes annulées</span></div>
        <SalesChart orders={ok} />
      </section>

      <div className="adm-cols">
        <section className="adm-card">
          <div className="adm-card__head"><h2>Dernières commandes</h2><Link className="adm-link" to="/admin/commandes">Tout voir <I n="arrow" s={15} /></Link></div>
          {orders.length === 0 ? (
            <Empty icon="orders" title="Aucune commande pour l'instant">Passez une commande sur la boutique : elle apparaîtra ici.</Empty>
          ) : (
            <ul className="adm-list">
              {orders.slice(0, 6).map((o) => (
                <li key={o.id}>
                  <div><strong>{o.num}</strong><span className="adm-muted">{o.customer.prenom} {o.customer.nom} · {dateFmt.format(new Date(o.createdAt))}</span></div>
                  <div className="adm-list__end"><span className="adm-num">{fmt(o.total)}</span><StatusPill status={o.status} /></div>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="adm-card">
          <div className="adm-card__head"><h2>Meilleures ventes</h2><span className="adm-muted">{plural(catalog.all.length, 'paire', 'paires')} au catalogue</span></div>
          {top.length === 0 ? (
            <Empty icon="shoe" title="Pas encore de ventes" />
          ) : (
            <ul className="adm-list">
              {top.map((t, k) => (
                <li key={t.id}>
                  <div className="adm-list__prod"><span className="adm-rank">{k + 1}</span><span className="adm-thumb"><Photo name={catalog.byId(t.id)?.images[0] || t.img} sizes="60px" /></span><strong>{catalog.byId(t.id)?.name || t.name}</strong></div>
                  <div className="adm-list__end"><span className="adm-muted">{plural(t.qty, 'vendue', 'vendues')}</span><span className="adm-num">{fmt(t.total)}</span></div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="adm-card">
        <div className="adm-card__head"><h2>Stock à surveiller</h2><Link className="adm-link" to="/admin/produits">Gérer les produits <I n="arrow" s={15} /></Link></div>
        {low.length === 0 ? <Empty icon="box" title="Tout est en stock">Aucune pointure à moins de 3 paires.</Empty> : (
          <ul className="adm-low">
            {low.slice(0, 18).map(({ p, size, left }) => <li key={p.id + size} className={left ? '' : 'is-out'}><strong>{p.name}</strong><span>Pointure {size}</span><b>{left ? `Reste ${left}` : 'Épuisée'}</b></li>)}
          </ul>
        )}
        {low.length > 18 && <p className="adm-hint">Et {low.length - 18} autres pointures à 2 paires ou moins.</p>}
      </section>
    </div>
  );
}

/* Graphique : une barre par jour, chiffre d'affaires, info-bulle au survol */
function SalesChart({ orders }) {
  const [hover, setHover] = useState(null);
  // Le dessin prend la largeur réelle du bloc : les textes gardent leur taille sur téléphone
  const box = useRef(null);
  const [width, setWidth] = useState(720);
  useEffect(() => {
    const el = box.current;
    if (!el || !('ResizeObserver' in window)) return undefined;
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const days = useMemo(() => {
    const out = [];
    const today = new Date(); today.setHours(0, 0, 0, 0);
    for (let k = 13; k >= 0; k--) {
      const d = new Date(today); d.setDate(d.getDate() - k);
      out.push({ d, key: d.toDateString(), total: 0, count: 0 });
    }
    const map = new Map(out.map((x) => [x.key, x]));
    orders.forEach((o) => {
      const slot = map.get(new Date(o.createdAt).toDateString());
      if (slot) { slot.total += o.total; slot.count += 1; }
    });
    return out;
  }, [orders]);

  const W = Math.max(280, width), H = W < 520 ? 200 : 240, L = 56, R = 8, T = 12, B = 28;
  const pw = W - L - R, ph = H - T - B, base = T + ph;
  const peak = Math.max(...days.map((x) => x.total));
  const step = peak <= 0 ? 50 : [10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000].find((s) => s * 4 >= peak) || Math.ceil(peak / 4 / 1000) * 1000;
  const max = step * 4;
  const band = pw / days.length;
  const bw = Math.max(4, Math.min(26, band - 6));
  const every = W < 420 ? 3 : W < 620 ? 2 : 1;
  const y = (v) => base - (v / max) * ph;
  const bar = (x, top) => {
    const h = base - top; const r = Math.min(4, h, bw / 2);
    return `M${x},${base} V${top + r} Q${x},${top} ${x + r},${top} H${x + bw - r} Q${x + bw},${top} ${x + bw},${top + r} V${base} Z`;
  };
  const h = hover != null ? days[hover] : null;

  return (
    <div className="adm-chart" ref={box}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Chiffre d'affaires par jour sur les 14 derniers jours (détail dans le tableau qui suit)">
        {[0, 1, 2, 3, 4].map((g) => (
          <g key={g}>
            <line x1={L} x2={W - R} y1={y(g * step)} y2={y(g * step)} className={g === 0 ? 'adm-chart__base' : 'adm-chart__grid'} />
            <text x={L - 10} y={y(g * step)} className="adm-chart__y" dominantBaseline="middle" textAnchor="end">{numFmt.format(g * step)} €</text>
          </g>
        ))}
        {days.map((x, k) => {
          const cx = L + band * k + band / 2;
          return (
            <g key={x.key}>
              {x.total > 0 && <path d={bar(cx - bw / 2, y(x.total))} className={'adm-chart__bar' + (hover === k ? ' is-on' : '')} />}
              {(days.length - 1 - k) % every === 0 && <text x={cx} y={H - 8} className="adm-chart__x" textAnchor="middle">{x.d.getDate()}/{x.d.getMonth() + 1}</text>}
              <rect x={L + band * k} y={T} width={band} height={ph} fill="transparent" onMouseEnter={() => setHover(k)} onMouseLeave={() => setHover(null)} />
            </g>
          );
        })}
      </svg>
      {h && (
        <div className="adm-tip" style={{ left: `${((L + band * hover + band / 2) / W) * 100}%`, top: `${(Math.min(y(h.total), base - 8) / H) * 100}%` }}>
          <div className="adm-tip__date">{dayFmt.format(h.d)}</div>
          <div className="adm-tip__val">{fmt(h.total)}</div>
          <div className="adm-muted">{h.count} commande{h.count > 1 ? 's' : ''}</div>
        </div>
      )}
      {peak <= 0 && <p className="adm-chart__empty">Aucune vente sur la période.</p>}
      {/* Tableau pour les lecteurs d'écran ; enveloppé dans un bloc car une table ne se réduit pas à 1 px */}
      <div className="sr-only"><table>
        <caption>Chiffre d'affaires par jour</caption>
        <thead><tr><th>Jour</th><th>Chiffre d'affaires</th><th>Commandes</th></tr></thead>
        <tbody>{days.map((x) => <tr key={x.key}><td>{dayFmt.format(x.d)}</td><td>{fmt(x.total)}</td><td>{x.count}</td></tr>)}</tbody>
      </table></div>
    </div>
  );
}

/* ================= Commandes ================= */
function Orders({ orders, setOrders, notify, catalog }) {
  const [filter, setFilter] = useState('toutes');
  const [q, setQ] = useState('');
  const [openId, setOpenId] = useState(null);
  const [saving, setSaving] = useState(false);
  if (!orders) return <div className="adm-skel" />;

  const counts = Object.fromEntries(Object.keys(ORDER_STATUS).map((k) => [k, orders.filter((o) => o.status === k).length]));
  const list = orders.filter((o) => (filter === 'toutes' || o.status === filter)
    && (!q || norm(`${o.num} ${o.customer.prenom} ${o.customer.nom} ${o.customer.email} ${o.address.ville}`).includes(norm(q))));
  const open = orders.find((o) => o.id === openId);

  const setStatus = async (status) => {
    setSaving(true);
    try {
      const saved = await backend.updateOrderStatus(open.id, status);
      setOrders((all) => all.map((o) => (o.id === saved.id ? saved : o)));
      catalog.reload(); // une annulation remet les paires en stock
      notify(`${saved.num} : ${ORDER_STATUS[status].toLowerCase()}.`);
    } catch (e) { notify(e.message); }
    setSaving(false);
  };

  return (
    <div className="adm-stack">
      <div className="adm-toolbar">
        <div className="adm-chips" role="group" aria-label="Filtrer par statut">
          <button type="button" aria-pressed={filter === 'toutes'} className={filter === 'toutes' ? 'is-on' : ''} onClick={() => setFilter('toutes')}>Toutes <b>{orders.length}</b></button>
          {Object.entries(ORDER_STATUS).map(([k, label]) => (
            <button key={k} type="button" aria-pressed={filter === k} className={filter === k ? 'is-on' : ''} onClick={() => setFilter(k)}>{label} <b>{counts[k]}</b></button>
          ))}
        </div>
        <label className="adm-search"><I n="search" s={17} /><span className="sr-only">Rechercher</span>
          <input type="search" placeholder="N°, client, e-mail, ville" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
      </div>

      <section className="adm-card adm-card--flush">
        {list.length === 0 ? (
          <Empty icon="orders" title={orders.length ? 'Aucune commande ne correspond' : "Aucune commande pour l'instant"}>
            {orders.length ? 'Changez le filtre ou la recherche.' : 'Les commandes passées sur la boutique arrivent ici.'}
          </Empty>
        ) : (
          <table className="adm-table">
            <thead><tr><th>Commande</th><th>Client</th><th>Paires</th><th>Paiement</th><th className="r">Total</th><th>Statut</th></tr></thead>
            <tbody>
              {list.map((o) => (
                <tr key={o.id} tabIndex={0} onClick={() => setOpenId(o.id)} onKeyDown={(e) => { if (e.key === 'Enter') setOpenId(o.id); }}>
                  <td data-label="Commande"><strong>{o.num}</strong><span className="adm-muted">{dateFmt.format(new Date(o.createdAt))}</span></td>
                  <td data-label="Client">{o.customer.prenom} {o.customer.nom}<span className="adm-muted">{o.customer.email}</span></td>
                  <td data-label="Paires">{itemsOf(o)}</td>
                  <td data-label="Paiement">{PAYMENTS[o.payment] || o.payment}</td>
                  <td data-label="Total" className="r adm-num">{fmt(o.total)}</td>
                  <td data-label="Statut"><StatusPill status={o.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <Drawer open={!!open} onClose={() => setOpenId(null)} title={open ? `Commande ${open.num}` : ''} sub={open ? dateFmt.format(new Date(open.createdAt)) : ''}>
        {open && (
          <div className="adm-stack adm-stack--tight">
            <div>
              <div className="adm-label">Statut</div>
              <div className="adm-steps" role="radiogroup" aria-label="Statut de la commande">
                {Object.entries(ORDER_STATUS).map(([k, label]) => (
                  <button key={k} type="button" role="radio" aria-checked={open.status === k} disabled={saving}
                    className={`adm-step adm-step--${k}` + (open.status === k ? ' is-on' : '')} onClick={() => open.status !== k && setStatus(k)}>
                    <i aria-hidden="true" />{label}
                  </button>
                ))}
              </div>
            </div>
            <div className="adm-info">
              <div><div className="adm-label"><I n="user" s={15} />Client</div>
                <p>{open.customer.prenom} {open.customer.nom}<br /><a href={`mailto:${open.customer.email}`}>{open.customer.email}</a><br />{open.customer.tel}</p></div>
              <div><div className="adm-label"><I n="pin" s={15} />Livraison</div>
                <p>{open.address.adresse}{open.address.complement && <><br />{open.address.complement}</>}<br />{open.address.cp} {open.address.ville}{open.address.region && <><br />{open.address.region}</>}<br />{open.address.pays}</p></div>
              <div><div className="adm-label"><I n="truck" s={15} />Mode</div><p>{open.shipping.label}<br /><span className="adm-muted">{open.shipping.delay}</span></p></div>
              <div><div className="adm-label"><I n="card" s={15} />Paiement</div><p>{PAYMENTS[open.payment] || open.payment}{open.payment === 'paypal' && <><br /><span className="adm-muted">À vérifier dans PayPal : référence {open.num}, montant {fmt(open.total)}</span></>}</p></div>
            </div>
            <div>
              <div className="adm-label">Articles</div>
              <ul className="adm-lines">
                {open.lines.map((l) => (
                  <li key={l.id + l.size}>
                    <span className="adm-thumb"><Photo name={catalog.byId(l.id)?.images[0] || l.img} sizes="60px" /></span>
                    <div><strong>{l.name}</strong><span className="adm-muted">Pointure {l.size} · {l.qty} × {fmt(l.unit)}</span></div>
                    <span className="adm-num">{fmt(l.qty * l.unit)}</span>
                  </li>
                ))}
              </ul>
              <div className="adm-sum">
                <div><span>Sous-total</span><span>{fmt(open.subtotal)}</span></div>
                {open.discount > 0 && <div><span>Code {open.promo}</span><span>- {fmt(open.discount)}</span></div>}
                <div><span>Livraison</span><span>{open.shipping.price ? fmt(open.shipping.price) : 'Offerte'}</span></div>
                <div className="adm-sum__total"><span>Total TTC</span><span>{fmt(open.total)}</span></div>
              </div>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}

/* ================= Produits ================= */
const MAX_PHOTOS = 6;
const emptyStock = (cat) => Object.fromEntries(SIZE_RUN[cat].map((s) => [s, '0']));
const EMPTY_PRODUCT = { name: '', model: '', color: '', family: '', swatch: ['#f4f4f1', '#17181c'], cat: 'homme', style: STYLES[0], price: '', compareAt: '', desc: '', isNew: true, active: true, images: [] };
const toNumber = (v) => parseFloat(String(v).replace(/\s/g, '').replace(',', '.'));
const toField = (n) => String(n).replace('.', ',');

// Réduit une photo envoyée depuis l'ordinateur ou le téléphone (1200 px au plus grand côté) pour qu'elle reste légère.
async function shrinkImage(file) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1200 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e3e8ef'; ctx.fillRect(0, 0, c.width, c.height); // même fond que la boutique derrière un PNG transparent
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  const webp = c.toDataURL('image/webp', 0.82);
  return webp.startsWith('data:image/webp') ? webp : c.toDataURL('image/jpeg', 0.85); // Safari n'écrit pas le WebP
}

function Products({ catalog, notify }) {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('tous');
  const [edit, setEdit] = useState(null);     // fiche en cours d'édition
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const closeEdit = useCallback(() => setEdit(null), []);
  if (!catalog.ready) return <div className="adm-skel" />;

  const list = catalog.all.filter((p) => (cat === 'tous' || p.cat === cat) && (!q || norm(`${p.name} ${p.model} ${p.color} ${p.style}`).includes(norm(q))));
  const models = [...new Set(catalog.all.map((p) => p.model).filter(Boolean))];
  const openEdit = (p) => {
    setErrors({});
    setEdit(p
      ? { ...EMPTY_PRODUCT, ...p, swatch: p.swatch?.length === 2 ? p.swatch : EMPTY_PRODUCT.swatch, price: toField(p.price), compareAt: p.compareAt ? toField(p.compareAt) : '', stock: Object.fromEntries(sizesOf(p).map((s) => [s, String(stockOf(p, s))])) }
      : { ...EMPTY_PRODUCT, stock: emptyStock('homme') });
  };
  const set = (k, v) => setEdit((e) => ({ ...e, [k]: v }));
  // Nouvelle fiche sans quantité saisie : la grille suit la catégorie
  const setCategory = (v) => setEdit((e) => ({ ...e, cat: v, stock: !e.id && Object.values(e.stock).every((n) => !Number(n)) ? emptyStock(v) : e.stock }));
  const toggleSize = (s) => setEdit((e) => {
    const stock = { ...e.stock };
    if (s in stock) delete stock[s]; else stock[s] = '0';
    return { ...e, stock };
  });

  const save = async (e) => {
    e.preventDefault();
    const price = toNumber(edit.price);
    const compareAt = String(edit.compareAt).trim() ? toNumber(edit.compareAt) : null;
    const errs = {};
    if (!edit.name.trim()) errs.name = 'Le nom est obligatoire.';
    if (!(price > 0)) errs.price = 'Indiquez un prix supérieur à 0.';
    if (compareAt != null && !(compareAt > price)) errs.compareAt = 'Le prix barré doit être plus élevé que le prix.';
    if (!Object.keys(edit.stock).length) errs.stock = 'Ajoutez au moins une pointure.';
    if (!edit.images.length) errs.images = 'Ajoutez au moins une photo.';
    setErrors(errs);
    if (Object.keys(errs).length) {
      requestAnimationFrame(() => document.querySelector('#adm-product .adm-error')?.scrollIntoView({ block: 'center', behavior: 'smooth' }));
      return;
    }
    setBusy(true);
    try {
      const out = { ...edit, name: edit.name.trim(), model: edit.model.trim(), color: edit.color.trim(), desc: edit.desc.trim(), price,
        stock: Object.fromEntries(Object.entries(edit.stock).map(([s, n]) => [s, Math.max(0, parseInt(n, 10) || 0)])) };
      if (compareAt) out.compareAt = compareAt; else delete out.compareAt;
      await backend.saveProduct(out);
      await catalog.reload();
      notify(edit.id ? 'Paire enregistrée.' : 'Paire ajoutée au catalogue.');
      setEdit(null);
    } catch (ex) { notify(ex.message || 'Enregistrement impossible.'); }
    setBusy(false);
  };
  const toggleActive = async (p, active) => {
    try { await backend.saveProduct({ ...p, active }); await catalog.reload(); notify(active ? `${p.name} : visible en boutique.` : `${p.name} : masquée de la boutique.`); }
    catch (ex) { notify(ex.message); }
  };
  const remove = async () => {
    setBusy(true);
    try { await backend.deleteProduct(toDelete.id); await catalog.reload(); notify('Paire supprimée.'); setToDelete(null); setEdit(null); }
    catch (ex) { notify(ex.message); }
    setBusy(false);
  };
  const addPhotos = async (files) => {
    const room = MAX_PHOTOS - edit.images.length;
    const picked = [...files].slice(0, room);
    const done = [], bad = [];
    for (const f of picked) { try { done.push(await shrinkImage(f)); } catch { bad.push(f.name); } }
    setEdit((e) => (e ? { ...e, images: [...e.images, ...done].slice(0, MAX_PHOTOS) } : e));
    setErrors((x) => ({ ...x, images: bad.length ? `Image illisible : ${bad.join(', ')}. Essayez en JPEG ou en PNG.`
      : files.length > room ? `${MAX_PHOTOS} photos au maximum : les premières ont été gardées.` : undefined }));
  };
  const movePhoto = (i, d) => setEdit((e) => {
    const images = [...e.images];
    [images[i], images[i + d]] = [images[i + d], images[i]];
    return { ...e, images };
  });

  return (
    <div className="adm-stack">
      <div className="adm-toolbar">
        <div className="adm-toolbar__left">
          <label className="adm-search"><I n="search" s={17} /><span className="sr-only">Rechercher</span>
            <input type="search" placeholder="Rechercher une paire" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <label><span className="sr-only">Catégorie</span>
            <select className="adm-input adm-select" value={cat} onChange={(e) => setCat(e.target.value)}>
              <option value="tous">Toutes les catégories</option>
              {Object.entries(CATS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
            </select>
          </label>
        </div>
        <button type="button" className="adm-btn adm-btn--primary" onClick={() => openEdit(null)}><I n="plus" />Ajouter une paire</button>
      </div>

      <section className="adm-card adm-card--flush">
        {list.length === 0 ? (
          <Empty icon="shoe" title={catalog.all.length ? 'Aucune paire ne correspond' : 'Le catalogue est vide'}>
            {catalog.all.length ? 'Changez la recherche ou la catégorie.' : 'Ajoutez votre première paire.'}
          </Empty>
        ) : (
          <table className="adm-table adm-table--products">
            <thead><tr><th>Paire</th><th>Catégorie</th><th>Stock par pointure</th><th className="r">Prix</th><th>Visible</th><th className="r"><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id} className={p.active === false ? 'is-off' : ''}>
                  <td data-label="Paire">
                    <div className="adm-prod">
                      <span className="adm-thumb adm-thumb--lg"><Photo name={p.images[0]} sizes="80px" /></span>
                      <div><strong>{p.name}</strong><span className="adm-muted">{[p.style, p.isNew && 'Nouveauté'].filter(Boolean).join(' · ')}</span></div>
                    </div>
                  </td>
                  <td data-label="Catégorie">{CATS[p.cat]}</td>
                  <td data-label="Stock"><div className="adm-stock"><b>{plural(totalStock(p), 'paire', 'paires')}</b><span>{sizesOf(p).map((s) => <i key={s} className={stockOf(p, s) === 0 ? 'is-out' : stockOf(p, s) <= 2 ? 'is-low' : ''}>{s}<small>{stockOf(p, s)}</small></i>)}</span></div></td>
                  <td data-label="Prix" className="r adm-num">
                    {fmt(p.price)}
                    {onSale(p) && <span className="adm-sale"><s>{fmt(p.compareAt)}</s> -{discountPct(p)} %</span>}
                  </td>
                  <td data-label="Visible"><Toggle checked={p.active !== false} onChange={(v) => toggleActive(p, v)} label={`Afficher ${p.name} en boutique`} /></td>
                  <td className="r adm-actions">
                    <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => openEdit(p)} aria-label={`Modifier ${p.name}`}><I n="edit" s={16} />Modifier</button>
                    <button type="button" className="adm-btn adm-btn--ghost adm-btn--icon adm-btn--sm" onClick={() => setToDelete(p)} aria-label={`Supprimer ${p.name}`}><I n="trash" s={16} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <Drawer open={!!edit} onClose={closeEdit} title={edit?.id ? 'Modifier la paire' : 'Nouvelle paire'} sub={edit?.id ? edit.name : 'Elle apparaîtra en boutique dès l\'enregistrement.'}
        foot={edit && (
          <>
            {edit.id && <button type="button" className="adm-btn adm-btn--ghost adm-btn--danger-text" onClick={() => setToDelete(edit)}><I n="trash" s={16} />Supprimer</button>}
            <span className="adm-grow" />
            <button type="button" className="adm-btn adm-btn--ghost" onClick={closeEdit}>Annuler</button>
            <button type="submit" form="adm-product" className="adm-btn adm-btn--primary" disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button>
          </>
        )}>
        {edit && (
          <form id="adm-product" className="adm-form" onSubmit={save} noValidate>
            <div className="adm-field--full">
              <div className="adm-label">Photos</div>
              <ul className="adm-photos">
                {edit.images.map((img, i) => (
                  <li key={img.slice(-40) + i}>
                    <Photo name={img} alt={`Photo ${i + 1}`} sizes="140px" />
                    {i === 0 && <span className="adm-photos__main">Principale</span>}
                    <div className="adm-photos__tools">
                      <button type="button" onClick={() => movePhoto(i, -1)} disabled={i === 0} aria-label={`Avancer la photo ${i + 1}`}><I n="left" s={16} /></button>
                      <button type="button" onClick={() => movePhoto(i, 1)} disabled={i === edit.images.length - 1} aria-label={`Reculer la photo ${i + 1}`}><I n="right" s={16} /></button>
                      <button type="button" onClick={() => set('images', edit.images.filter((_, k) => k !== i))} aria-label={`Retirer la photo ${i + 1}`}><I n="trash" s={16} /></button>
                    </div>
                  </li>
                ))}
                {edit.images.length < MAX_PHOTOS && (
                  <li className="adm-photos__add">
                    <label><I n="upload" s={22} />Ajouter
                      <input type="file" accept="image/*" multiple onChange={(e) => { addPhotos(e.target.files); e.target.value = ''; }} />
                    </label>
                  </li>
                )}
              </ul>
              <p className="adm-hint">La première photo s'affiche sur la carte, la deuxième au survol. Cadrez la paire au centre, en paysage. Les photos sont réduites automatiquement.</p>
              {errors.images && <p className="adm-error" role="alert">{errors.images}</p>}
            </div>

            <label className="adm-field adm-field--full"><span>Nom affiché</span>
              <input className="adm-input" value={edit.name} onChange={(e) => set('name', e.target.value)} placeholder="Ex. : Nike Air Max 90 Drift" aria-invalid={!!errors.name} />
              {errors.name && <em className="adm-error">{errors.name}</em>}
            </label>
            <label className="adm-field"><span>Modèle</span>
              <input className="adm-input" list="adm-models" value={edit.model} onChange={(e) => set('model', e.target.value)} placeholder="Ex. : Air Max 90 Drift" />
              <datalist id="adm-models">{models.map((m) => <option key={m} value={m} />)}</datalist>
            </label>
            <label className="adm-field"><span>Coloris</span>
              <input className="adm-input" value={edit.color} onChange={(e) => set('color', e.target.value)} placeholder="Ex. : Sapin" />
            </label>
            <p className="adm-hint adm-field--full adm-hint--up">Les paires qui portent le même nom de modèle sont proposées ensemble comme coloris sur la fiche.</p>
            <label className="adm-field"><span>Catégorie</span>
              <select className="adm-input adm-select" value={edit.cat} onChange={(e) => setCategory(e.target.value)}>
                {Object.entries(CATS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
              </select>
            </label>
            <label className="adm-field"><span>Style</span>
              <select className="adm-input adm-select" value={edit.style} onChange={(e) => set('style', e.target.value)}>
                {STYLES.map((x) => <option key={x} value={x}>{x}</option>)}
              </select>
            </label>
            <label className="adm-field"><span>Couleur dans les filtres</span>
              <select className="adm-input adm-select" value={edit.family} onChange={(e) => set('family', e.target.value)}>
                <option value="">Aucune</option>
                {Object.keys(FAMILIES).map((x) => <option key={x} value={x}>{x}</option>)}
              </select>
            </label>
            <fieldset className="adm-field"><legend>Pastille du coloris</legend>
              <div className="adm-colors">
                {[0, 1].map((k) => <input key={k} type="color" value={edit.swatch[k]} onChange={(e) => set('swatch', edit.swatch.map((c, n) => (n === k ? e.target.value : c)))} aria-label={k ? 'Seconde couleur' : 'Couleur principale'} />)}
              </div>
            </fieldset>
            <label className="adm-field"><span>Prix (€)</span>
              <input className="adm-input" inputMode="decimal" value={edit.price} onChange={(e) => set('price', e.target.value)} placeholder="89,90" aria-invalid={!!errors.price} />
              {errors.price && <em className="adm-error">{errors.price}</em>}
            </label>
            <label className="adm-field"><span>Prix barré (€) <small>facultatif</small></span>
              <input className="adm-input" inputMode="decimal" value={edit.compareAt} onChange={(e) => set('compareAt', e.target.value)} placeholder="109,90" aria-invalid={!!errors.compareAt} />
              {errors.compareAt && <em className="adm-error">{errors.compareAt}</em>}
            </label>
            {edit.compareAt && <p className="adm-hint adm-field--full adm-hint--up">En France, le prix barré doit être le prix le plus bas pratiqué au cours des 30 jours précédant la promotion.</p>}
            <label className="adm-field adm-field--full"><span>Description</span>
              <textarea className="adm-input adm-textarea" rows={3} value={edit.desc} onChange={(e) => set('desc', e.target.value)} placeholder="Matières, semelle, couleurs…" />
            </label>
            <fieldset className="adm-field adm-field--full">
              <legend>Pointures et quantités</legend>
              <div className="adm-sizes">
                {ALL_SIZES.map((s) => (
                  <div key={s} className={'adm-size' + (s in edit.stock ? ' is-on' : '')}>
                    <button type="button" aria-pressed={s in edit.stock} onClick={() => toggleSize(s)}>{s}</button>
                    {s in edit.stock && <input inputMode="numeric" value={edit.stock[s]} aria-label={`Quantité en ${s}`} onFocus={(e) => e.target.select()} onChange={(e) => set('stock', { ...edit.stock, [s]: e.target.value.replace(/\D/g, '').slice(0, 4) })} />}
                  </div>
                ))}
              </div>
              <p className="adm-hint">Touchez une pointure pour l'ajouter ou la retirer, puis indiquez le nombre de paires. À 0, elle s'affiche barrée en boutique.</p>
              {errors.stock && <em className="adm-error">{errors.stock}</em>}
            </fieldset>
            <div className="adm-switches adm-field--full">
              <label className="adm-switch"><Toggle checked={edit.active !== false} onChange={(v) => set('active', v)} label="Visible en boutique" /><span><strong>Visible en boutique</strong><small>Masquée, la paire reste ici mais disparaît du site.</small></span></label>
              <label className="adm-switch"><Toggle checked={!!edit.isNew} onChange={(v) => set('isNew', v)} label="Nouveauté" /><span><strong>Nouveauté</strong><small>Elle apparaît dans les nouveautés de l'accueil.</small></span></label>
            </div>
          </form>
        )}
      </Drawer>

      {toDelete && <Confirm text={`Supprimer « ${toDelete.name} » du catalogue ? Cette action est définitive.`} onYes={remove} onNo={() => setToDelete(null)} busy={busy} />}
    </div>
  );
}

/* ================= Codes promo ================= */
function Promos({ catalog, notify }) {
  const [code, setCode] = useState('');
  const [percent, setPercent] = useState('10');
  const [err, setErr] = useState('');
  const [toDelete, setToDelete] = useState(null);

  const add = async (e) => {
    e.preventDefault();
    const c = code.trim().toUpperCase();
    const pct = parseInt(percent, 10);
    if (!/^[A-Z0-9]{3,20}$/.test(c)) return setErr('Le code fait 3 à 20 lettres ou chiffres, sans espace.');
    if (!(pct >= 1 && pct <= 90)) return setErr('La remise va de 1 à 90 %.');
    if (catalog.promos.some((p) => p.code === c)) return setErr('Ce code existe déjà.');
    setErr('');
    try { await backend.savePromo({ code: c, percent: pct, active: true }); await catalog.reload(); setCode(''); notify(`Code ${c} créé.`); }
    catch (ex) { notify(ex.message); }
  };
  const toggle = async (p, active) => {
    try { await backend.savePromo({ ...p, active }); await catalog.reload(); notify(active ? `Code ${p.code} activé.` : `Code ${p.code} désactivé.`); }
    catch (ex) { notify(ex.message); }
  };
  const remove = async () => {
    try { await backend.deletePromo(toDelete.code); await catalog.reload(); notify(`Code ${toDelete.code} supprimé.`); }
    catch (ex) { notify(ex.message); }
    setToDelete(null);
  };

  return (
    <div className="adm-stack">
      <section className="adm-card">
        <div className="adm-card__head"><h2>Nouveau code</h2></div>
        <form className="adm-promo-form" onSubmit={add} noValidate>
          <label className="adm-field"><span>Code</span>
            <input className="adm-input adm-mono" value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} placeholder="Ex. : ETE20" maxLength={20} />
          </label>
          <label className="adm-field"><span>Remise (%)</span>
            <input className="adm-input" inputMode="numeric" value={percent} onChange={(e) => setPercent(e.target.value.replace(/\D/g, '').slice(0, 2))} />
          </label>
          <button className="adm-btn adm-btn--primary"><I n="plus" />Créer le code</button>
        </form>
        {err && <p className="adm-error" role="alert">{err}</p>}
      </section>

      <section className="adm-card adm-card--flush">
        {catalog.promos.length === 0 ? <Empty icon="percent" title="Aucun code promo" /> : (
          <table className="adm-table">
            <thead><tr><th>Code</th><th>Remise</th><th>Actif</th><th className="r"><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {catalog.promos.map((p) => (
                <tr key={p.code} className={p.active ? '' : 'is-off'}>
                  <td data-label="Code"><span className="adm-code">{p.code}</span></td>
                  <td data-label="Remise">{p.percent} %</td>
                  <td data-label="Actif"><Toggle checked={!!p.active} onChange={(v) => toggle(p, v)} label={`Activer le code ${p.code}`} /></td>
                  <td className="r adm-actions"><button type="button" className="adm-btn adm-btn--ghost adm-btn--icon adm-btn--sm" onClick={() => setToDelete(p)} aria-label={`Supprimer le code ${p.code}`}><I n="trash" s={16} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      {toDelete && <Confirm text={`Supprimer le code ${toDelete.code} ? Les clients ne pourront plus l'utiliser.`} onYes={remove} onNo={() => setToDelete(null)} />}
    </div>
  );
}

/* ================= Abonnés à la lettre d'information ================= */
function Subscribers({ notify }) {
  const [list, setList] = useState(null);
  useEffect(() => { backend.listSubscribers().then(setList).catch((e) => { notify(e.message); setList([]); }); }, [notify]);
  if (!list) return <div className="adm-skel" />;
  const copy = async () => {
    try { await navigator.clipboard.writeText(list.map((x) => x.email).join(', ')); notify(`${plural(list.length, 'adresse copiée', 'adresses copiées')}.`); }
    catch { notify('La copie a été refusée par le navigateur.'); }
  };
  return (
    <div className="adm-stack">
      <div className="adm-toolbar">
        <p className="adm-muted">{plural(list.length, 'personne inscrite', 'personnes inscrites')}. Collez les adresses en copie cachée (Cci), ou dans votre outil d'envoi.</p>
        <button type="button" className="adm-btn adm-btn--primary" onClick={copy} disabled={!list.length}><I n="copy" />Copier les adresses</button>
      </div>
      <section className="adm-card adm-card--flush">
        {list.length === 0 ? <Empty icon="mail" title="Aucun abonné pour l'instant">Les inscriptions faites en bas de la boutique arrivent ici.</Empty> : (
          <table className="adm-table">
            <thead><tr><th>Adresse e-mail</th><th>Inscription</th></tr></thead>
            <tbody>{list.map((x) => <tr key={x.email}><td data-label="Adresse e-mail"><strong>{x.email}</strong></td><td data-label="Inscription">{dateOnly.format(new Date(x.createdAt))}</td></tr>)}</tbody>
          </table>
        )}
      </section>
    </div>
  );
}

/* ================= Utilisateurs ================= */
const EMPTY_USER = { name: '', email: '', password: '', role: 'employe' };

function Users({ session, notify }) {
  const [users, setUsers] = useState(null);
  const [q, setQ] = useState('');
  const [form, setForm] = useState(null);        // { mode: 'new' | 'edit', ...champs }
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [toDelete, setToDelete] = useState(null);

  const load = useCallback(async () => {
    try { setUsers(await backend.listUsers()); } catch (e) { notify(e.message); setUsers([]); }
  }, [notify]);
  useEffect(() => { load(); }, [load]);
  if (!users) return <div className="adm-skel" />;

  const counts = { admin: users.filter((u) => u.role === 'admin').length, employe: users.filter((u) => u.role === 'employe').length, aucun: users.filter((u) => !u.role).length };
  const list = users.filter((u) => !q || norm(`${u.name} ${u.email}`).includes(norm(q)));
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const save = async (e) => {
    e.preventDefault();
    const errs = {};
    if (form.mode === 'new') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errs.email = 'Adresse e-mail invalide.';
      if (form.password.length < 8) errs.password = '8 caractères minimum.';
    }
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      if (form.mode === 'new') {
        await backend.createUser({ email: form.email, password: form.password, name: form.name.trim(), role: form.role });
        notify(`Compte créé pour ${form.email.trim()}.`);
      } else {
        await backend.updateUser(form.id, { role: form.role || null, name: form.name.trim() });
        notify('Compte mis à jour.');
      }
      setForm(null);
      await load();
    } catch (ex) { notify(ex.message); }
    setBusy(false);
  };
  const remove = async () => {
    setBusy(true);
    try { await backend.deleteUser(toDelete.id); notify(`Compte ${toDelete.email} supprimé.`); setToDelete(null); setForm(null); await load(); }
    catch (ex) { notify(ex.message); }
    setBusy(false);
  };

  return (
    <div className="adm-stack">
      <section className="adm-tiles adm-tiles--3">
        <div className="adm-tile"><div className="adm-tile__label"><I n="key" s={16} />Administrateurs</div><div className="adm-tile__value">{counts.admin}</div><div className="adm-tile__sub">{ROLE_HELP.admin}</div></div>
        <div className="adm-tile"><div className="adm-tile__label"><I n="users" s={16} />Employés</div><div className="adm-tile__value">{counts.employe}</div><div className="adm-tile__sub">{ROLE_HELP.employe}</div></div>
        <div className="adm-tile"><div className="adm-tile__label"><I n="lock" s={16} />Sans accès</div><div className="adm-tile__value">{counts.aucun}</div><div className="adm-tile__sub">Comptes qui ne peuvent pas ouvrir l'admin.</div></div>
      </section>

      <div className="adm-toolbar">
        <label className="adm-search"><I n="search" s={17} /><span className="sr-only">Rechercher</span>
          <input type="search" placeholder="Nom ou e-mail" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <button type="button" className="adm-btn adm-btn--primary" onClick={() => { setErrors({}); setForm({ mode: 'new', ...EMPTY_USER }); }}><I n="plus" />Ajouter un utilisateur</button>
      </div>

      <section className="adm-card adm-card--flush">
        {list.length === 0 ? <Empty icon="users" title="Aucun utilisateur ne correspond" /> : (
          <table className="adm-table">
            <thead><tr><th>Utilisateur</th><th>Rôle</th><th>Créé le</th><th>Dernière connexion</th><th className="r"><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {list.map((u) => {
                const me = u.id === session.user.id;
                return (
                  <tr key={u.id}>
                    <td data-label="Utilisateur">
                      <div className="adm-prod">
                        <span className="adm-avatar adm-avatar--light">{initials(u)}</span>
                        <div><strong>{u.name || u.email}{me && <span className="adm-you">vous</span>}</strong><span className="adm-muted">{u.email}</span></div>
                      </div>
                    </td>
                    <td data-label="Rôle">{u.role ? <span className={`adm-role adm-role--${u.role}`}>{ROLES[u.role]}</span> : <span className="adm-role adm-role--none">Sans accès</span>}</td>
                    <td data-label="Créé le">{dateOnly.format(new Date(u.createdAt))}</td>
                    <td data-label="Dernière connexion" className="adm-muted">{u.lastSignInAt ? dateFmt.format(new Date(u.lastSignInAt)) : 'Jamais'}</td>
                    <td className="r adm-actions">
                      <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => { setErrors({}); setForm({ mode: 'edit', id: u.id, email: u.email, name: u.name, role: u.role || '', me }); }}><I n="edit" s={16} />Modifier</button>
                      {!me && <button type="button" className="adm-btn adm-btn--ghost adm-btn--icon adm-btn--sm" onClick={() => setToDelete(u)} aria-label={`Supprimer ${u.email}`}><I n="trash" s={16} /></button>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      <Drawer open={!!form} onClose={() => setForm(null)}
        title={form?.mode === 'new' ? 'Nouvel utilisateur' : 'Modifier l\'utilisateur'}
        sub={form?.mode === 'new' ? 'Il pourra se connecter tout de suite, sans confirmation par e-mail.' : form?.email}
        foot={form && (
          <>
            {form.mode === 'edit' && !form.me && <button type="button" className="adm-btn adm-btn--ghost adm-btn--danger-text" onClick={() => setToDelete(form)}><I n="trash" s={16} />Supprimer</button>}
            <span className="adm-grow" />
            <button type="button" className="adm-btn adm-btn--ghost" onClick={() => setForm(null)}>Annuler</button>
            <button type="submit" form="adm-user" className="adm-btn adm-btn--primary" disabled={busy}>{busy ? 'Enregistrement…' : form.mode === 'new' ? 'Créer le compte' : 'Enregistrer'}</button>
          </>
        )}>
        {form && (
          <form id="adm-user" className="adm-form" onSubmit={save} noValidate>
            <label className="adm-field adm-field--full"><span>Nom</span>
              <input className="adm-input" value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="Prénom Nom" autoComplete="off" />
            </label>
            {form.mode === 'new' && (
              <>
                <label className="adm-field adm-field--full"><span>Adresse e-mail</span>
                  <input className="adm-input" type="email" value={form.email} onChange={(e) => set('email', e.target.value)} autoComplete="off" aria-invalid={!!errors.email} />
                  {errors.email && <em className="adm-error">{errors.email}</em>}
                </label>
                <label className="adm-field adm-field--full"><span>Mot de passe <small>à transmettre à la personne, 8 caractères minimum</small></span>
                  <input className="adm-input" type="password" value={form.password} onChange={(e) => set('password', e.target.value)} autoComplete="new-password" aria-invalid={!!errors.password} />
                  {errors.password && <em className="adm-error">{errors.password}</em>}
                </label>
              </>
            )}
            <fieldset className="adm-field adm-field--full">
              <legend>Rôle</legend>
              <div className="adm-roles">
                {[['admin', ROLES.admin, ROLE_HELP.admin], ['employe', ROLES.employe, ROLE_HELP.employe], ...(form.mode === 'edit' ? [['', 'Sans accès', 'Le compte existe mais ne peut plus ouvrir l\'admin.']] : [])].map(([v, label, help]) => (
                  <label key={v || 'none'} className={'adm-roleopt' + (form.role === v ? ' is-on' : '')}>
                    <input type="radio" name="role" value={v} checked={form.role === v} onChange={() => set('role', v)} disabled={form.me && v !== 'admin'} />
                    <span><strong>{label}</strong><small>{help}</small></span>
                  </label>
                ))}
              </div>
              {form.me && <p className="adm-hint">Vous ne pouvez pas retirer votre propre rôle d'administrateur.</p>}
            </fieldset>
          </form>
        )}
      </Drawer>

      {toDelete && <Confirm text={`Supprimer le compte ${toDelete.email} ? La personne ne pourra plus se connecter. Cette action est définitive.`} onYes={remove} onNo={() => setToDelete(null)} busy={busy} />}
    </div>
  );
}
