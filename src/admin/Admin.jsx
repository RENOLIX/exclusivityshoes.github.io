/* Espace administrateur : /admin, puis /admin/commandes, /admin/produits, etc.
   Toutes les lectures et écritures passent par src/lib/backend.js ; les droits sont dans firebase/firestore.rules. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { fmt, SHOP } from '../data.js';
import { backend } from '../lib/backend.js';
import { go, Link } from '../router.jsx';
import { useCatalog } from '../store.jsx';
import { Logo, Toast } from '../ui.jsx';
import './admin.css';
import { Home, Settings } from './Content.jsx';
import Dashboard from './Dashboard.jsx';
import Orders from './Orders.jsx';
import { I, initials, ROLES } from './parts.jsx';
import { Clients, Messages, Subscribers, Users } from './People.jsx';
import Products, { Promos } from './Products.jsx';

const ALL = ['admin', 'employe'];
const ADMIN = ['admin'];
// [clé, titre, icône, rôles autorisés, page]
const SECTIONS = [
  ['tableau', 'Tableau de bord', 'grid', ALL, Dashboard],
  ['commandes', 'Commandes', 'orders', ALL, Orders],
  ['produits', 'Produits', 'shoe', ALL, Products],
  ['clients', 'Clients', 'user', ALL, Clients],
  ['messages', 'Messages', 'chat', ALL, Messages],
  ['codes', 'Codes promo', 'percent', ADMIN, Promos],
  ['abonnes', 'Abonnés', 'mail', ADMIN, Subscribers],
  ['accueil', 'Page d\'accueil', 'home', ADMIN, Home],
  ['reglages', 'Réglages', 'gear', ADMIN, Settings],
  ['utilisateurs', 'Équipe', 'users', ADMIN, Users]
];

export default function Admin({ section }) {
  const [session, setSession] = useState(undefined);
  const [orders, setOrders] = useState(null);
  const [messages, setMessages] = useState(null);
  const [focus, setFocus] = useState(null); // commande ouverte
  const [menu, setMenu] = useState(false);  // menu sur téléphone
  const [toast, setToast] = useState('');
  const timer = useRef();
  const catalog = useCatalog();

  const notify = useCallback((msg) => {
    setToast(msg); clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(''), 3600);
  }, []);
  const logout = useCallback(async () => {
    try { await backend.signOut(); } catch (e) { notify(e.message); return; }
    setSession(null); setOrders(null); setMessages(null);
  }, [notify]);

  useEffect(() => { backend.getSession().then(setSession).catch(() => setSession(null)); }, []);
  const role = session?.role;
  // Commandes et messages en direct ; à la toute première ouverture, la base reçoit le catalogue de départ
  useEffect(() => {
    if (!role) return undefined;
    let stop = [], on = true, known = null;
    if (role === 'admin') backend.seedIfEmpty().then((done) => { if (done && on) { catalog.reload(); notify('La boutique est prête : catalogue, code promo et réglages sont en place.'); } }).catch((e) => notify(e.message));
    const lost = (e) => { if (on) { notify(e.message); setOrders((x) => x || []); setMessages((x) => x || []); } };
    backend.live().then(({ watchOrders, watchMessages }) => {
      if (!on) return;
      stop = [watchOrders((list) => {
        const fresh = known ? list.filter((o) => !known.has(o.num)) : [];
        known = new Set(list.map((o) => o.num));
        setOrders(list);
        if (fresh.length) { notify(fresh.length > 1 ? `${fresh.length} nouvelles commandes` : `Nouvelle commande ${fresh[0].num} : ${fmt(fresh[0].total)}`); catalog.reload(); }
      }, lost), watchMessages(setMessages, lost)];
    }).catch(lost);
    return () => { on = false; stop.forEach((f) => f()); };
  }, [role]); // eslint-disable-line react-hooks/exhaustive-deps

  const todo = (orders || []).filter((o) => o.status === 'nouvelle').length;
  const unread = (messages || []).filter((m) => !m.read).length;
  useEffect(() => { document.title = `${todo ? `(${todo}) ` : ''}Admin | ${SHOP.name}`; }, [todo]);
  useEffect(() => { setMenu(false); window.scrollTo(0, 0); }, [section]);
  useEffect(() => {
    if (!menu) return undefined;
    const esc = (e) => { if (e.key === 'Escape') setMenu(false); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [menu]);

  if (session === undefined) return <div className="adm-boot" />;
  if (!session) return <Login onDone={setSession} />;
  if (!role) return <NoAccess session={session} onLogout={logout} />;

  const allowed = SECTIONS.filter(([, , , roles]) => roles.includes(role));
  const [key, title, , , Page] = allowed.find(([k]) => k === section) || allowed[0];
  const openOrder = (num) => { setFocus(num); go('/admin/commandes'); };
  const ctx = { orders, messages, notify, catalog, session, focus, setFocus, openOrder };

  return (
    <div className={'adm' + (menu ? ' is-menu' : '')}>
      <div className="adm-shade" onClick={() => setMenu(false)} />
      <aside className="adm-side" id="adm-side">
        <Link className="adm-brand" to="/admin" aria-label="Tableau de bord"><Logo light /></Link>
        <nav className="adm-nav" aria-label="Sections de l'admin">
          {allowed.map(([k, label, ic]) => {
            const n = k === 'commandes' ? todo : k === 'messages' ? unread : 0;
            return (
              <Link key={k} to={k === 'tableau' ? '/admin' : `/admin/${k}`} className={key === k ? 'is-on' : ''} aria-current={key === k ? 'page' : undefined} onClick={() => { setMenu(false); setFocus(null); }}>
                <I n={ic} /><span>{label}</span>{n > 0 && <b className="adm-count">{n}</b>}
              </Link>
            );
          })}
        </nav>
        <div className="adm-side__foot">
          <Link className="adm-me" to="/compte" title="Mon compte : nom et mot de passe">
            <span className="adm-avatar">{initials({ name: session.name, email: session.user.email })}</span>
            <span className="adm-me__txt"><strong>{session.name || session.user.email}</strong><small>{ROLES[role]}</small></span>
          </Link>
          <Link to="/"><I n="store" /><span>Voir la boutique</span></Link>
          <button type="button" onClick={logout}><I n="logout" /><span>Se déconnecter</span></button>
        </div>
      </aside>

      <div className="adm-main">
        <header className="adm-top">
          <button type="button" className="adm-btn adm-btn--ghost adm-btn--icon adm-burger" onClick={() => setMenu(true)} aria-label="Ouvrir le menu" aria-expanded={menu} aria-controls="adm-side"><I n="menu" />{todo + unread > 0 && <i />}</button>
          <h1>{title}</h1>
          <div className="adm-top__right">
            <button type="button" className="adm-btn adm-btn--ghost adm-btn--icon" onClick={() => { catalog.reload(); notify('Données actualisées.'); }} aria-label="Actualiser" title="Actualiser"><I n="refresh" /></button>
          </div>
        </header>
        <main className="adm-content" key={key}><Page {...ctx} /></main>
      </div>
      <Toast className="adm-toast" text={toast} />
    </div>
  );
}

/* ================= Connexion : e-mail et mot de passe. Création du tout premier compte : nom, e-mail et mot de passe ================= */
function Login({ onDone }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [show, setShow] = useState(false);
  const [sent, setSent] = useState('');
  const [setup, setSetup] = useState(null); // vrai : aucun administrateur, on propose de créer le premier compte
  const form = useRef(null);
  useEffect(() => { backend.adminExists().then((x) => setSetup(!x)).catch((e) => { setErr(e.message); setSetup(false); }); }, []);

  const submit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v = (k) => String(f.get(k) || '');
    setErr(''); setSent('');
    if (setup && !v('name').trim()) return setErr('Indiquez votre nom.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v('email').trim())) return setErr('Indiquez une adresse e-mail valide.');
    if (!v('password')) return setErr('Indiquez votre mot de passe.');
    if (setup && v('password').length < 8) return setErr('Choisissez un mot de passe d\'au moins 8 caractères.');
    setBusy(true);
    try {
      onDone(setup ? await backend.createFirstAdmin({ name: v('name').trim(), email: v('email'), password: v('password') }) : await backend.signIn(v('email'), v('password')));
    } catch (ex) { setErr(ex.message || 'Connexion impossible.'); setBusy(false); }
    return undefined;
  };
  const forgot = async () => {
    const email = new FormData(form.current).get('email').trim();
    if (!email) { setErr('Écrivez d\'abord votre adresse e-mail.'); return; }
    setErr('');
    try { await backend.resetPassword(email); setSent(`Un lien pour choisir un nouveau mot de passe vient d'être envoyé à ${email}, si ce compte existe.`); } catch (ex) { setErr(ex.message); }
  };

  if (setup === null) return <div className="adm-boot" />;
  return (
    <div className="adm-login">
      <form className="adm-login__card" onSubmit={submit} noValidate ref={form}>
        <Logo stacked />
        <h1>{setup ? 'Créer le compte administrateur' : 'Espace administrateur'}</h1>
        <p className="adm-muted">{setup ? 'Ce premier compte a tous les droits. Ensuite, cette page ne servira plus qu\'à se connecter.' : 'Connectez-vous avec votre compte.'}</p>
        {setup && <label className="adm-field"><span>Nom</span><input className="adm-input" name="name" autoComplete="name" maxLength={80} /></label>}
        <label className="adm-field"><span>Adresse e-mail</span><input className="adm-input" name="email" type="email" autoComplete="username" maxLength={120} /></label>
        <label className="adm-field"><span>Mot de passe {setup && <small>8 caractères minimum</small>}</span>
          <span className="adm-pass"><input className="adm-input" name="password" type={show ? 'text' : 'password'} autoComplete={setup ? 'new-password' : 'current-password'} maxLength={100} />
            <button type="button" onClick={() => setShow((x) => !x)} aria-pressed={show}>{show ? 'Masquer' : 'Afficher'}</button></span></label>
        {err && <p className="adm-error" role="alert">{err}</p>}
        {sent && <p className="adm-muted" role="status">{sent}</p>}
        <button className="adm-btn adm-btn--primary adm-btn--block" disabled={busy}><I n="lock" />{busy ? 'Un instant…' : setup ? 'Créer mon compte' : 'Se connecter'}</button>
        {!setup && <button type="button" className="adm-login__back" onClick={forgot}>Mot de passe oublié ?</button>}
        <Link className="adm-login__back" to="/">Retour à la boutique</Link>
      </form>
    </div>
  );
}

/* Compte client, sans rôle : un administrateur doit lui en donner un */
function NoAccess({ session, onLogout }) {
  return (
    <div className="adm-login">
      <div className="adm-login__card">
        <Logo stacked />
        <h1>Accès réservé à l'équipe</h1>
        <p className="adm-muted">Le compte {session.user.email} est un compte client. Un administrateur peut lui ouvrir l'accès depuis la page Équipe.</p>
        <button type="button" className="adm-btn adm-btn--ghost adm-btn--block" onClick={onLogout}><I n="logout" />Se déconnecter</button>
        <Link className="adm-login__back" to="/">Retour à la boutique</Link>
      </div>
    </div>
  );
}
