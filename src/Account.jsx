/* Compte client : /compte. Inscription (nom, e-mail, mot de passe), connexion (e-mail, mot de passe),
   commandes, adresse. Aucun e-mail de confirmation à valider. */
import { useCallback, useEffect, useState } from 'react';
import { AddressFields, checkAddress, EMPTY_ADDRESS, Field, FIELDS, NameFields, phoneOf, PhoneField, useGeo } from './Address.jsx';
import { fmt, ORDER_STATUS, plural } from './data.js';
import { accountHint, backend } from './lib/backend.js';
import { hasPaypal, paypalLink } from './lib/paypal.js';
import { Parcel, Steps } from './pages.jsx';
import { go, Link } from './router.jsx';
import { useStore } from './store.jsx';
import { useTitle } from './title.js';
import { CartLine, Icon } from './ui.jsx';

const day = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
const MAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function Password({ id = 'password', label = 'Mot de passe', fresh = false, ...rest }) {
  const [show, setShow] = useState(false);
  return (
    <div className="pass">
      <Field id={id} label={label} type={show ? 'text' : 'password'} autoComplete={fresh ? 'new-password' : 'current-password'} maxLength={100} {...rest} />
      <button type="button" className="pass__eye" onClick={() => setShow((x) => !x)} aria-pressed={show}>{show ? 'Masquer' : 'Afficher'}</button>
    </div>
  );
}

function Entrance({ start, onDone }) {
  const [mode, setMode] = useState(start); // connexion | inscription | oubli
  const [v, setV] = useState({ name: '', email: '', password: '' });
  const [errs, setErrs] = useState({});
  const [msg, setMsg] = useState('');
  const [ok, setOk] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (x) => { setV((o) => ({ ...o, [k]: x })); setErrs(({ [k]: _, ...rest }) => rest); setMsg(''); };
  const turn = (m) => { setMode(m); setErrs({}); setMsg(''); setOk(''); };
  const isNew = mode === 'inscription';

  const submit = async (e) => {
    e.preventDefault();
    const name = v.name.trim(), email = v.email.trim();
    const bad = {
      ...(isNew && !name && { name: 'Indiquez votre nom.' }),
      ...(!MAIL.test(email) && { email: 'Indiquez une adresse e-mail valide.' }),
      ...(mode !== 'oubli' && !v.password && { password: 'Indiquez votre mot de passe.' }),
      ...(isNew && v.password && v.password.length < 8 && { password: 'Choisissez au moins 8 caractères.' })
    };
    setErrs(bad); setMsg('');
    const first = Object.keys(bad)[0];
    if (first) { document.getElementById(first)?.focus(); return; }
    setBusy(true);
    try {
      if (mode === 'oubli') { await backend.resetPassword(email); setOk(`Si un compte existe avec ${email}, un lien pour choisir un nouveau mot de passe vient d'y être envoyé. Regardez aussi dans les courriers indésirables.`); }
      else { onDone(isNew ? await backend.signUp({ name, email, password: v.password }) : await backend.signIn(email, v.password), isNew); return; }
    } catch (ex) { setMsg(ex.message); }
    setBusy(false);
  };

  return (
    <div className="gate">
      <h1>{isNew ? 'Créer un compte' : mode === 'oubli' ? 'Mot de passe oublié' : 'Se connecter'}</h1>
      <form className="panel" onSubmit={submit} noValidate key={mode}>
        {mode !== 'oubli' && (
          <div className="gate__tabs" role="group" aria-label="Connexion ou inscription">
            {[['connexion', 'J\'ai un compte'], ['inscription', 'Je m\'inscris']].map(([m, label]) => <button key={m} type="button" aria-pressed={mode === m} className={mode === m ? 'is-on' : ''} onClick={() => turn(m)}>{label}</button>)}
          </div>
        )}
        {ok ? <p role="status">{ok}</p> : (
          <>
            {mode === 'oubli' && <p className="muted">Indiquez votre adresse : vous recevrez un lien pour en choisir un nouveau.</p>}
            {isNew && <Field id="name" label="Nom" autoComplete="name" maxLength={80} value={v.name} onChange={set('name')} error={errs.name} />}
            <Field id="email" label="Adresse e-mail" type="email" autoComplete={isNew ? 'email' : 'username'} maxLength={120} value={v.email} onChange={set('email')} error={errs.email} />
            {mode !== 'oubli' && <Password label={isNew ? 'Mot de passe (8 caractères minimum)' : 'Mot de passe'} fresh={isNew} value={v.password} onChange={set('password')} error={errs.password} />}
            {msg && <p className="field-error" role="alert">{msg}</p>}
            <button className="btn btn--accent btn--block" disabled={busy}>{busy ? 'Un instant…' : isNew ? 'Créer mon compte' : mode === 'oubli' ? 'Recevoir le lien' : 'Me connecter'}</button>
          </>
        )}
        <button type="button" className="gate__alt" onClick={() => turn(mode === 'connexion' ? 'oubli' : 'connexion')}>{mode === 'connexion' ? 'Mot de passe oublié ?' : mode === 'oubli' ? 'Retour à la connexion' : 'J\'ai déjà un compte'}</button>
      </form>
    </div>
  );
}

function OrderRow({ o }) {
  const n = o.lines.reduce((x, l) => x + l.qty, 0);
  return (
    <details className="myorder">
      <summary>
        <span><strong>{o.num}</strong><span className="muted">{day.format(new Date(o.createdAt))}, {plural(n, 'paire', 'paires')}</span></span>
        <span className="myorder__end"><b>{fmt(o.total)}</b><span className={`state state--${o.status}`}>{ORDER_STATUS[o.status]}</span></span>
        <Icon name="down" size={18} />
      </summary>
      <div className="myorder__body">
        {o.status === 'annulee' ? <p className="track__off">Cette commande a été annulée.</p> : <Steps status={o.status} />}
        <Parcel o={o} />
        <div className="co-mini">{o.lines.map((l) => <CartLine key={l.id + l.size} l={l} mini />)}</div>
        {o.discount > 0 && <div className="sum-row"><span>Code {o.promo}</span><span className="good">- {fmt(o.discount)}</span></div>}
        <div className="sum-row"><span>{o.shipping.label}</span>{o.shipping.price ? <b>{fmt(o.shipping.price)}</b> : <span className="good">Gratuit</span>}</div>
        <div className="sum-row sum-row--total"><span>Total TTC</span><strong>{fmt(o.total)}</strong></div>
        {o.payment === 'paypal' && !o.paid && o.status === 'nouvelle' && hasPaypal() && <a className="btn btn--accent btn--sm" href={paypalLink(o)}><Icon name="wallet" size={18} />Payer avec PayPal</a>}
      </div>
    </details>
  );
}

function AddressBook({ session, onSaved }) {
  const { notify } = useStore();
  const geo = useGeo();
  const [v, setV] = useState(() => { const [first, ...last] = session.name.split(' '); return { ...EMPTY_ADDRESS, prenom: first || '', nom: last.join(' '), ...session.address }; });
  const [errs, setErrs] = useState({});
  const [busy, setBusy] = useState(false);
  const set = useCallback((patch) => { setV((x) => ({ ...x, ...patch })); setErrs((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !(k in patch)))); }, []);
  const submit = async (e) => {
    e.preventDefault();
    const bad = checkAddress(v, geo);
    setErrs(bad);
    const first = FIELDS.find((k) => bad[k]);
    if (first) { document.getElementById(first)?.focus(); return; }
    setBusy(true);
    const t = Object.fromEntries(Object.keys(EMPTY_ADDRESS).map((k) => [k, String(v[k]).trim()]));
    try { onSaved(await backend.saveProfile({ tel: phoneOf(t, geo), address: t })); notify('Adresse enregistrée.'); } catch (ex) { notify(ex.message); }
    setBusy(false);
  };
  return (
    <form className="panel" onSubmit={submit} noValidate>
      <h2>Mon adresse</h2>
      <div className="form-grid">
        <NameFields v={v} set={set} errs={errs} />
        <PhoneField v={v} set={set} errs={errs} geo={geo} />
        <AddressFields v={v} set={set} errs={errs} geo={geo} />
      </div>
      <button className="btn btn--primary btn--sm" style={{ marginTop: 20 }} disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button>
    </form>
  );
}

function Security({ session, onSaved }) {
  const { notify } = useStore();
  const [name, setName] = useState(session.name);
  const [p, setP] = useState({ now: '', next: '' });
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  const saveName = async (e) => {
    e.preventDefault();
    if (!name.trim()) { setErr({ name: 'Indiquez votre nom.' }); return; }
    setBusy(true); setErr({});
    try { onSaved(await backend.saveProfile({ name: name.trim() })); notify('Nom enregistré.'); } catch (ex) { setErr({ name: ex.message }); }
    setBusy(false);
  };
  const savePass = async (e) => {
    e.preventDefault();
    if (!p.now) { setErr({ now: 'Indiquez votre mot de passe actuel.' }); return; }
    if (p.next.length < 8) { setErr({ next: 'Choisissez au moins 8 caractères.' }); return; }
    setBusy(true); setErr({});
    try { await backend.changePassword(p.now, p.next); setP({ now: '', next: '' }); notify('Mot de passe modifié.'); } catch (ex) { setErr({ now: ex.message }); }
    setBusy(false);
  };
  return (
    <div className="panel">
      <h2>Mes informations</h2>
      <p className="muted">{session.user.email}</p>
      <form onSubmit={saveName} noValidate className="gate__fields">
        <Field id="acc-name" label="Nom" autoComplete="name" maxLength={80} value={name} onChange={setName} error={err.name} />
        <button className="btn btn--ghost btn--sm" disabled={busy}>Enregistrer le nom</button>
      </form>
      <form onSubmit={savePass} noValidate className="gate__fields">
        <Password id="acc-now" label="Mot de passe actuel" value={p.now} onChange={(x) => setP((o) => ({ ...o, now: x }))} error={err.now} />
        <Password id="acc-next" label="Nouveau mot de passe" fresh value={p.next} onChange={(x) => setP((o) => ({ ...o, next: x }))} error={err.next} />
        <button className="btn btn--ghost btn--sm" disabled={busy}>Changer le mot de passe</button>
      </form>
    </div>
  );
}

export default function Account({ params }) {
  useTitle('Mon compte', 'Vos commandes et votre adresse Exclusivityshoes.');
  const { notify } = useStore();
  const [session, setSession] = useState(() => (accountHint() ? undefined : null)); // undefined : on vérifie la connexion
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let on = true;
    backend.getSession().then((s) => on && setSession(s)).catch((e) => { if (on) { setError(e.message); setSession((x) => x || null); } });
    return () => { on = false; };
  }, []);
  const id = session?.user.id;
  useEffect(() => {
    if (!id) return;
    backend.myOrders().then(setOrders).catch((e) => { setError(e.message); setOrders([]); });
  }, [id]);

  if (session === undefined) return <div className="container" style={{ minHeight: '70vh' }} aria-busy="true" />;
  if (!session) {
    return (
      <div className="container">
        <Entrance start={params.inscription ? 'inscription' : 'connexion'} onDone={(s, isNew) => {
          setError(''); setSession(s); notify(isNew ? `Bienvenue ${s.name}, votre compte est créé.` : `Bonjour ${s.name}.`);
          if (params.retour === 'commande') go('/commande', { replace: true }); else window.scrollTo({ top: 0 });
        }} />
      </div>
    );
  }
  const logout = async () => { try { await backend.signOut(); setSession(null); setOrders(null); notify('Vous êtes déconnecté.'); } catch (e) { notify(e.message); } };
  return (
    <div className="container">
      <div className="page-head account__head">
        <div><h1>Bonjour {session.name.split(' ')[0]}</h1><p>{session.user.email}</p></div>
        <div className="account__end">
          {session.role && <Link className="btn btn--primary btn--sm" to="/admin">Ouvrir l'admin</Link>}
          <button type="button" className="btn btn--ghost btn--sm" onClick={logout}><Icon name="logout" size={18} />Me déconnecter</button>
        </div>
      </div>
      {error && <p className="field-error" role="alert">{error}</p>}
      <div className="account">
        <section>
          <h2 className="account__title">Mes commandes</h2>
          {!orders ? <div className="account__wait" aria-busy="true" /> : orders.length ? orders.map((o) => <OrderRow key={o.num} o={o} />) : (
            <div className="panel"><p>Aucune commande pour l'instant. Une commande passée sans être connecté se retrouve avec <Link className="inline" to="/suivi">le suivi de commande</Link>.</p><p style={{ marginTop: 16 }}><Link className="btn btn--primary btn--sm" to="/boutique">Voir la boutique</Link></p></div>
          )}
        </section>
        <div className="account__side">
          <AddressBook key={'a' + id} session={session} onSaved={setSession} />
          <Security key={'s' + id} session={session} onSaved={setSession} />
        </div>
      </div>
    </div>
  );
}
