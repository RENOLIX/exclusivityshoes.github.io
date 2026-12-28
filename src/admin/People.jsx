import { useCallback, useEffect, useMemo, useState } from 'react';
import { fmt, plural, SHOP } from '../data.js';
import { backend } from '../lib/backend.js';
import { norm } from '../lib/shop.js';
import { at, Confirm, counted, dateOnly, downloadCsv, Drawer, Empty, I, initials, ROLES, StatusPill } from './parts.jsx';

const ROLE_HELP = {
  admin: 'Accès complet : commandes, produits, clients, codes promo, réglages et équipe.',
  employe: 'Commandes, produits, clients et messages seulement.'
};

/* ================= Clients : comptes créés sur le site et acheteurs sans compte, réunis par adresse e-mail ================= */
export function Clients({ orders, notify, openOrder }) {
  const [users, setUsers] = useState(null);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(null);
  useEffect(() => { backend.listUsers().then(setUsers).catch((e) => { notify(e.message); setUsers([]); }); }, [notify]);
  const list = useMemo(() => {
    if (!users || !orders) return null;
    const map = new Map();
    const get = (email) => { const k = email.toLowerCase(); if (!map.has(k)) map.set(k, { email: k, name: '', tel: '', account: null, orders: [], total: 0, since: '' }); return map.get(k); };
    for (const u of users) if (!u.role) Object.assign(get(u.email), { name: u.name, tel: u.tel || '', account: u, since: u.createdAt || '' });
    const team = new Set(users.filter((u) => u.role).map((u) => u.email.toLowerCase()));
    for (const o of orders) { // de la plus récente à la plus ancienne
      if (team.has(o.customer.email.toLowerCase())) continue;
      const c = get(o.customer.email);
      c.name = c.name || `${o.customer.prenom} ${o.customer.nom}`;
      c.tel = c.tel || o.customer.tel;
      c.orders.push(o);
      if (counted(o)) c.total += o.total;
      if (!c.since || o.createdAt < c.since) c.since = o.createdAt;
    }
    const last = (c) => c.orders[0]?.createdAt || c.since;
    return [...map.values()].sort((a, b) => last(b).localeCompare(last(a)));
  }, [users, orders]);
  if (!list) return <div className="adm-skel" />;

  const shown = list.filter((c) => !q || norm(`${c.name} ${c.email} ${c.tel}`).includes(norm(q)));
  const c = list.find((x) => x.email === open);
  const where = c && (c.account?.address?.adresse ? c.account.address : c.orders[0]?.address);
  return (
    <div className="adm-stack">
      <div className="adm-toolbar">
        <label className="adm-search"><I n="search" s={17} /><span className="sr-only">Rechercher</span><input type="search" placeholder="Nom, e-mail ou téléphone" value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <button type="button" className="adm-btn adm-btn--ghost" disabled={!shown.length} onClick={() => downloadCsv('clients', [['Nom', 'E-mail', 'Téléphone', 'Compte', 'Commandes', 'Total dépensé', 'Client depuis'], ...shown.map((x) => [x.name, x.email, x.tel, x.account ? 'Oui' : 'Non', x.orders.length, Math.round(x.total * 100) / 100, at(x.since, dateOnly)])])}><I n="download" />Exporter (Excel)</button>
      </div>
      <section className="adm-card adm-card--flush">
        {shown.length === 0 ? <Empty icon="user" title={list.length ? 'Aucun client ne correspond' : 'Aucun client pour l\'instant'}>{list.length ? 'Changez la recherche.' : 'Les comptes créés et les acheteurs arrivent ici.'}</Empty> : (
          <table className="adm-table">
            <thead><tr><th>Client</th><th>Téléphone</th><th>Compte</th><th>Commandes</th><th className="r">Total dépensé</th><th>Client depuis</th></tr></thead>
            <tbody>
              {shown.map((x) => (
                <tr key={x.email} tabIndex={0} onClick={() => setOpen(x.email)} onKeyDown={(e) => { if (e.key === 'Enter') setOpen(x.email); }}>
                  <td data-label="Client"><div className="adm-prod"><span className="adm-avatar adm-avatar--light">{initials(x)}</span><div className="adm-clip"><strong>{x.name}</strong><span className="adm-muted">{x.email}</span></div></div></td>
                  <td data-label="Téléphone">{x.tel || 'Non indiqué'}</td>
                  <td data-label="Compte">{x.account ? 'Inscrit' : 'Sans compte'}</td>
                  <td data-label="Commandes">{x.orders.length}</td>
                  <td data-label="Total dépensé" className="r adm-num">{fmt(x.total)}</td>
                  <td data-label="Client depuis">{at(x.since, dateOnly)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      <Drawer open={!!c} onClose={() => setOpen(null)} title={c?.name || ''} sub={c?.email}>
        {c && (
          <div className="adm-stack adm-stack--tight">
            <div className="adm-info">
              <div><div className="adm-label"><I n="user" s={15} />Contact</div><p><a href={`mailto:${c.email}`}>{c.email}</a>{c.tel && <><br /><a href={`tel:${c.tel.replace(/[^+\d]/g, '')}`}>{c.tel}</a><br /><a href={`https://wa.me/${c.tel.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer">Écrire sur WhatsApp</a></>}</p></div>
              <div><div className="adm-label"><I n="pin" s={15} />Adresse</div><p>{where ? <>{where.adresse}{where.complement && <><br />{where.complement}</>}<br />{where.cp} {where.ville}<br />{c.orders[0]?.address.pays || where.paysCode}</> : 'Pas encore indiquée'}</p></div>
              <div><div className="adm-label"><I n="euro" s={15} />Total dépensé</div><p>{fmt(c.total)}</p></div>
              <div><div className="adm-label"><I n="clock" s={15} />Dernière connexion</div><p>{c.account ? at(c.account.lastSignInAt) || 'Jamais' : 'Achète sans compte'}</p></div>
            </div>
            <div><div className="adm-label">Commandes</div>
              {c.orders.length ? <ul className="adm-list" style={{ marginTop: 14 }}>{c.orders.map((o) => <li key={o.num}><div><button type="button" className="adm-open" onClick={() => openOrder(o.num)}>{o.num}</button><span className="adm-muted">{at(o.createdAt)}</span></div><div className="adm-list__end"><span className="adm-num">{fmt(o.total)}</span><StatusPill status={o.status} /></div></li>)}</ul> : <p className="adm-hint">Aucune commande pour l'instant.</p>}
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}

/* ================= Messages du formulaire de contact ================= */
export function Messages({ messages, orders, notify, openOrder }) {
  const [open, setOpen] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  if (!messages) return <div className="adm-skel" />;
  const m = messages.find((x) => x.id === open);
  const run = async (f, said) => { try { await f(); if (said) notify(said); } catch (e) { notify(e.message); } };
  const show = (x) => { setOpen(x.id); if (!x.read) run(() => backend.markMessage(x.id, true)); };
  const known = m?.order && orders?.find((o) => o.num === m.order.trim().toUpperCase());
  return (
    <div className="adm-stack">
      <section className="adm-card adm-card--flush">
        {messages.length === 0 ? <Empty icon="chat" title="Aucun message pour l'instant">Les messages envoyés depuis la page « Nous contacter » arrivent ici.</Empty> : (
          <table className="adm-table">
            <thead><tr><th>De</th><th>Message</th><th>Reçu</th></tr></thead>
            <tbody>
              {messages.map((x) => (
                <tr key={x.id} tabIndex={0} className={x.read ? '' : 'is-unread'} onClick={() => show(x)} onKeyDown={(e) => { if (e.key === 'Enter') show(x); }}>
                  <td data-label="De"><span className="adm-clip"><strong>{x.name}</strong><span className="adm-muted">{x.email}</span></span></td>
                  <td data-label="Message"><span className="adm-extract">{x.text}</span></td>
                  <td data-label="Reçu">{at(x.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      <Drawer open={!!m} onClose={() => setOpen(null)} title={m?.name || ''} sub={m && `${m.email}, ${at(m.createdAt)}`}
        foot={m && (
          <>
            <button type="button" className="adm-btn adm-btn--ghost adm-btn--danger-text" onClick={() => setToDelete(m)}><I n="trash" s={16} />Supprimer</button>
            <span className="adm-grow" />
            <button type="button" className="adm-btn adm-btn--ghost" onClick={() => { run(() => backend.markMessage(m.id, false)); setOpen(null); }}>Marquer non lu</button>
            <a className="adm-btn adm-btn--primary" href={`mailto:${m.email}?subject=${encodeURIComponent(`${SHOP.name}${m.order ? `, commande ${m.order}` : ''}`)}&body=${encodeURIComponent(`Bonjour ${m.name},\n\n`)}`}><I n="mail" />Répondre</a>
          </>
        )}>
        {m && <div className="adm-stack adm-stack--tight">{m.order && <p>Commande indiquée : {known ? <button type="button" className="adm-open" onClick={() => openOrder(known.num)}>{known.num}</button> : <strong>{m.order}</strong>}</p>}<p className="adm-letter">{m.text}</p></div>}
      </Drawer>
      {toDelete && <Confirm text={`Supprimer le message de ${toDelete.name} ? Cette action est définitive.`} onYes={() => { run(() => backend.deleteMessage(toDelete.id), 'Message supprimé.'); setToDelete(null); setOpen(null); }} onNo={() => setToDelete(null)} />}
    </div>
  );
}

/* ================= Abonnés à la lettre d'information ================= */
export function Subscribers({ notify }) {
  const [list, setList] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  useEffect(() => { backend.listSubscribers().then(setList).catch((e) => { notify(e.message); setList([]); }); }, [notify]);
  if (!list) return <div className="adm-skel" />;
  const copy = async () => {
    try { await navigator.clipboard.writeText(list.map((x) => x.email).join(', ')); notify(`${plural(list.length, 'adresse copiée', 'adresses copiées')}.`); }
    catch { notify('La copie a été refusée par le navigateur.'); }
  };
  const remove = async () => {
    try { await backend.deleteSubscriber(toDelete.id); setList((l) => l.filter((x) => x.id !== toDelete.id)); notify('Adresse désinscrite.'); } catch (e) { notify(e.message); }
    setToDelete(null);
  };
  return (
    <div className="adm-stack">
      <div className="adm-toolbar">
        <p className="adm-muted">{plural(list.length, 'personne inscrite', 'personnes inscrites')}. Collez les adresses en copie cachée (Cci), ou dans votre outil d'envoi.</p>
        <div className="adm-toolbar__left"><button type="button" className="adm-btn adm-btn--ghost" disabled={!list.length} onClick={() => downloadCsv('abonnes', [['E-mail', 'Inscription'], ...list.map((x) => [x.email, at(x.createdAt, dateOnly)])])}><I n="download" />Exporter (Excel)</button>
        <button type="button" className="adm-btn adm-btn--primary" onClick={copy} disabled={!list.length}><I n="copy" />Copier les adresses</button></div>
      </div>
      <section className="adm-card adm-card--flush">
        {list.length === 0 ? <Empty icon="mail" title="Aucun abonné pour l'instant">Les inscriptions faites en bas de la boutique arrivent ici.</Empty> : (
          <table className="adm-table">
            <thead><tr><th>Adresse e-mail</th><th>Inscription</th><th className="r"><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>{list.map((x) => <tr key={x.id}><td data-label="Adresse e-mail"><strong>{x.email}</strong></td><td data-label="Inscription">{at(x.createdAt, dateOnly)}</td><td className="r adm-actions"><button type="button" className="adm-btn adm-btn--ghost adm-btn--icon adm-btn--sm" onClick={() => setToDelete(x)} aria-label={`Désinscrire ${x.email}`}><I n="trash" s={16} /></button></td></tr>)}</tbody>
          </table>
        )}
      </section>
      {toDelete && <Confirm text={`Désinscrire ${toDelete.email} de la lettre d'information ?`} yes="Désinscrire" onYes={remove} onNo={() => setToDelete(null)} />}
    </div>
  );
}

/* ================= Équipe : les comptes qui ouvrent l'admin ================= */
const EMPTY_USER = { name: '', email: '', password: '', role: 'employe' };

export function Users({ session, notify }) {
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

  const counts = { admin: users.filter((u) => u.role === 'admin').length, employe: users.filter((u) => u.role === 'employe').length };
  const team = users.filter((u) => u.role);
  const list = team.filter((u) => !q || norm(`${u.name} ${u.email}`).includes(norm(q)));
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const save = async (e) => {
    e.preventDefault();
    const errs = {};
    if (form.mode === 'new') {
      if (!form.name.trim()) errs.name = 'Indiquez un nom.';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errs.email = 'Adresse e-mail invalide.';
      const known = users.find((u) => u.email.toLowerCase() === form.email.trim().toLowerCase());
      if (known?.role) errs.email = 'Cette personne fait déjà partie de l\'équipe.';
      else if (!known && form.password.length < 8) errs.password = '8 caractères minimum.';
    }
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const known = form.mode === 'new' && users.find((u) => u.email.toLowerCase() === form.email.trim().toLowerCase());
      if (known) {
        await backend.updateUser(known.id, { role: form.role, name: form.name.trim() });
        notify(`${known.email} avait déjà un compte client : l'accès est ouvert, avec son mot de passe actuel.`);
      } else if (form.mode === 'new') {
        await backend.createUser({ email: form.email, password: form.password, name: form.name.trim(), role: form.role });
        notify(`Compte créé pour ${form.email.trim()}.`);
      } else {
        await backend.updateUser(form.id, form.me ? { name: form.name.trim() } : { role: form.role || null, name: form.name.trim() || form.email });
        notify('Compte mis à jour.');
      }
      setForm(null);
      await load();
    } catch (ex) { notify(ex.message); }
    setBusy(false);
  };
  const remove = async () => {
    setBusy(true);
    try { await backend.updateUser(toDelete.id, { role: null }); notify(`${toDelete.email} n'a plus accès à l'admin.`); setToDelete(null); setForm(null); await load(); }
    catch (ex) { notify(ex.message); }
    setBusy(false);
  };

  return (
    <div className="adm-stack">
      <section className="adm-tiles adm-tiles--2">
        <div className="adm-tile"><div className="adm-tile__label"><I n="key" s={16} />Administrateurs</div><div className="adm-tile__value">{counts.admin}</div><div className="adm-tile__sub">{ROLE_HELP.admin}</div></div>
        <div className="adm-tile"><div className="adm-tile__label"><I n="users" s={16} />Employés</div><div className="adm-tile__value">{counts.employe}</div><div className="adm-tile__sub">{ROLE_HELP.employe}</div></div>
      </section>

      <div className="adm-toolbar">
        <label className="adm-search"><I n="search" s={17} /><span className="sr-only">Rechercher</span>
          <input type="search" placeholder="Nom ou e-mail" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <button type="button" className="adm-btn adm-btn--primary" onClick={() => { setErrors({}); setForm({ mode: 'new', ...EMPTY_USER }); }}><I n="plus" />Ajouter une personne</button>
      </div>

      <section className="adm-card adm-card--flush">
        {list.length === 0 ? <Empty icon="users" title="Personne ne correspond" /> : (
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
                    <td data-label="Rôle"><span className={`adm-role adm-role--${u.role}`}>{ROLES[u.role]}</span></td>
                    <td data-label="Créé le">{at(u.createdAt, dateOnly)}</td>
                    <td data-label="Dernière connexion" className="adm-muted">{at(u.lastSignInAt) || 'Jamais'}</td>
                    <td className="r adm-actions">
                      <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => { setErrors({}); setForm({ mode: 'edit', id: u.id, email: u.email, name: u.name, role: u.role || '', me }); }}><I n="edit" s={16} />Modifier</button>
                      {!me && <button type="button" className="adm-btn adm-btn--ghost adm-btn--icon adm-btn--sm" onClick={() => setToDelete(u)} aria-label={`Retirer l'accès de ${u.email}`} title="Retirer l'accès"><I n="x" s={16} /></button>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      <Drawer open={!!form} onClose={() => setForm(null)}
        title={form?.mode === 'new' ? 'Ajouter une personne' : 'Modifier l\'accès'}
        sub={form?.mode === 'new' ? 'Il pourra se connecter tout de suite, sans confirmation par e-mail.' : form?.email}
        foot={form && (
          <>
            {form.mode === 'edit' && !form.me && <button type="button" className="adm-btn adm-btn--ghost adm-btn--danger-text" onClick={() => setToDelete(form)}><I n="x" s={16} />Retirer l'accès</button>}
            <span className="adm-grow" />
            <button type="button" className="adm-btn adm-btn--ghost" onClick={() => setForm(null)}>Annuler</button>
            <button type="submit" form="adm-user" className="adm-btn adm-btn--primary" disabled={busy}>{busy ? 'Enregistrement…' : form.mode === 'new' ? 'Créer le compte' : 'Enregistrer'}</button>
          </>
        )}>
        {form && (
          <form id="adm-user" className="adm-form" onSubmit={save} noValidate>
            <label className="adm-field adm-field--full"><span>Nom</span>
              <input className="adm-input" value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="Prénom Nom" autoComplete="off" maxLength={80} aria-invalid={!!errors.name} />
              {errors.name && <em className="adm-error">{errors.name}</em>}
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
                {[['admin', ROLES.admin, ROLE_HELP.admin], ['employe', ROLES.employe, ROLE_HELP.employe], ...(form.mode === 'edit' ? [['', 'Sans accès', 'Redevient un simple compte client.']] : [])].map(([v, label, help]) => (
                  <label key={v || 'none'} className={'adm-roleopt' + (form.role === v ? ' is-on' : '')}>
                    <input type="radio" name="role" value={v} checked={form.role === v} onChange={() => set('role', v)} disabled={form.me && v !== 'admin'} />
                    <span><strong>{label}</strong><small>{help}</small></span>
                  </label>
                ))}
              </div>
              {form.me && <p className="adm-hint">Vous ne pouvez pas retirer votre propre rôle d'administrateur.</p>}
            </fieldset>
            {form.mode === 'edit' && <div className="adm-field--full"><button type="button" className="adm-btn adm-btn--ghost" onClick={async () => { try { await backend.resetPassword(form.email); notify(`Lien envoyé à ${form.email}.`); } catch (ex) { notify(ex.message); } }}><I n="key" />Envoyer un lien pour changer le mot de passe</button></div>}
          </form>
        )}
      </Drawer>

      {toDelete && <Confirm text={`Retirer l'accès de ${toDelete.email} à l'admin ? Son compte redevient un simple compte client.`} yes="Retirer l'accès" icon="x" onYes={remove} onNo={() => setToDelete(null)} busy={busy} />}
    </div>
  );
}
