import { useEffect, useState } from 'react';
import { fmt, ORDER_STATUS, PAYMENTS, SHOP } from '../data.js';
import { backend } from '../lib/backend.js';
import { norm } from '../lib/shop.js';
import { Photo } from '../ui.jsx';
import { at, Confirm, downloadCsv, Drawer, Empty, I, itemsOf, StatusPill, Text, Toggle } from './parts.jsx';

const FULL = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeStyle: 'short' });
const CARRIERS = ['Colissimo', 'Chronopost', 'Mondial Relay', 'DHL', 'UPS', 'DPD', 'GLS', 'Correos', 'SEUR'];
const addressOf = (o) => [o.address.adresse, o.address.complement, `${o.address.cp} ${o.address.ville}`, o.address.region, o.address.pays].filter(Boolean);
export const payLabel = (o) => (o.paid ? 'Payée' : PAYMENTS[o.payment] || o.payment);

/* Bon de commande à glisser dans le colis : imprimé depuis une page invisible */
function printOrder(o) {
  const e = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const row = (a, b) => `<tr><td colspan="3">${e(a)}</td><td>${e(b)}</td></tr>`;
  const L = SHOP.legal;
  const html = `<!doctype html><html lang="fr"><meta charset="utf-8"><title>${e(o.num)}</title><style>
    body{font:14px/1.5 Arial,sans-serif;color:#111;margin:32px}h1{font-size:22px;margin:0}header{display:flex;justify-content:space-between;gap:24px;border-bottom:2px solid #111;padding-bottom:16px}
    header p{margin:4px 0 0}section{display:flex;gap:48px;margin:24px 0}h2{font-size:13px;margin:0 0 6px}p{margin:0}table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:9px 6px;border-bottom:1px solid #ccc}
    td:last-child,th:last-child{text-align:right;white-space:nowrap}tfoot td{border:0;padding:4px 6px}tfoot tr:last-child td{font-weight:700;font-size:16px;border-top:2px solid #111;padding-top:10px}footer{margin-top:36px;font-size:12px;color:#444}</style>
    <header><div><h1>${e(SHOP.name)}</h1><p>${[SHOP.email, SHOP.phone].filter(Boolean).map(e).join('<br>')}</p></div><div><strong>Bon de commande ${e(o.num)}</strong><p>${e(FULL.format(new Date(o.createdAt)))}</p></div></header>
    <section><div><h2>Livraison</h2><p>${[`${o.customer.prenom} ${o.customer.nom}`, ...addressOf(o)].map(e).join('<br>')}</p></div><div><h2>Client</h2><p>${e(o.customer.tel)}<br>${e(o.customer.email)}</p></div><div><h2>Expédition</h2><p>${e(o.shipping.label)}${o.tracking ? `<br>${e(o.carrier || '')} ${e(o.tracking)}` : ''}<br>${e(payLabel(o))}</p></div></section>
    <table><thead><tr><th>Paire</th><th>Pointure</th><th>Quantité</th><th>Montant</th></tr></thead><tbody>${o.lines.map((l) => `<tr><td>${e(l.name)}</td><td>${e(l.size)}</td><td>${l.qty} × ${e(fmt(l.unit))}</td><td>${e(fmt(l.qty * l.unit))}</td></tr>`).join('')}</tbody>
    <tfoot>${row('Sous-total', fmt(o.subtotal))}${o.discount ? row(`Code ${o.promo}`, `- ${fmt(o.discount)}`) : ''}${row('Livraison', o.shipping.price ? fmt(o.shipping.price) : 'Offerte')}${row('Total TTC', fmt(o.total))}</tfoot></table>
    <footer>${[L.company, L.status, L.address, L.siret && `SIRET ${L.siret}`, L.vat && `TVA ${L.vat}`].filter(Boolean).map(e).join(' · ')}</footer></html>`;
  const f = document.createElement('iframe');
  f.style.cssText = 'position:fixed;width:0;height:0;border:0;visibility:hidden';
  f.srcdoc = html;
  f.onload = () => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 60000); };
  document.body.append(f);
}

export default function Orders({ orders, notify, catalog, session, focus, setFocus }) {
  const [filter, setFilter] = useState('toutes');
  const [pay, setPay] = useState('tous');
  const [q, setQ] = useState('');
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const open = orders?.find((o) => o.num === focus);
  const close = () => setFocus(null);
  if (!orders) return <div className="adm-skel" />;

  const counts = Object.fromEntries(Object.keys(ORDER_STATUS).map((k) => [k, orders.filter((o) => o.status === k).length]));
  const list = orders.filter((o) => (filter === 'toutes' || o.status === filter)
    && (pay === 'tous' || (pay === 'oui') === !!o.paid)
    && (!q || norm(`${o.num} ${o.customer.prenom} ${o.customer.nom} ${o.customer.email} ${o.customer.tel} ${o.address.ville} ${o.address.pays} ${o.tracking || ''}`).includes(norm(q))));

  const change = async (patch, said) => {
    setSaving(true);
    try {
      await backend.updateOrder(open.num, patch);
      if (patch.status === 'annulee' || (patch.status && open.status === 'annulee')) catalog.reload(); // les paires sont rendues ou reprises
      notify(said);
    } catch (e) { notify(e.message); }
    setSaving(false);
  };
  const remove = async () => {
    setSaving(true);
    try { await backend.deleteOrder(toDelete); notify(`Commande ${toDelete.num} supprimée.`); setToDelete(null); close(); } catch (e) { notify(e.message); }
    setSaving(false);
  };
  const exportCsv = () => downloadCsv('commandes', [
    ['Numéro', 'Date', 'Statut', 'Payée', 'Prénom', 'Nom', 'E-mail', 'Téléphone', 'Adresse', 'Complément', 'Code postal', 'Ville', 'Région', 'Pays', 'Articles', 'Paires', 'Sous-total', 'Code promo', 'Remise', 'Livraison', 'Prix livraison', 'Total', 'Transporteur', 'Numéro de colis'],
    ...list.map((o) => [o.num, FULL.format(new Date(o.createdAt)), ORDER_STATUS[o.status], o.paid ? 'Oui' : 'Non', o.customer.prenom, o.customer.nom, o.customer.email, o.customer.tel, o.address.adresse, o.address.complement, o.address.cp, o.address.ville, o.address.region, o.address.pays,
      o.lines.map((l) => `${l.qty} × ${l.name} (${l.size})`).join(', '), itemsOf(o), o.subtotal, o.promo, o.discount, o.shipping.label, o.shipping.price, o.total, o.carrier, o.tracking])
  ]);

  return (
    <div className="adm-stack">
      <div className="adm-toolbar">
        <div className="adm-chips" role="group" aria-label="Filtrer par statut">
          <button type="button" aria-pressed={filter === 'toutes'} className={filter === 'toutes' ? 'is-on' : ''} onClick={() => setFilter('toutes')}>Toutes <b>{orders.length}</b></button>
          {Object.entries(ORDER_STATUS).map(([k, label]) => (
            <button key={k} type="button" aria-pressed={filter === k} className={filter === k ? 'is-on' : ''} onClick={() => setFilter(k)}>{label} <b>{counts[k]}</b></button>
          ))}
        </div>
        <div className="adm-toolbar__left">
          <label className="adm-search"><I n="search" s={17} /><span className="sr-only">Rechercher</span>
            <input type="search" placeholder="N°, client, e-mail, ville" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <label><span className="sr-only">Paiement</span>
            <select className="adm-input adm-select" value={pay} onChange={(e) => setPay(e.target.value)}><option value="tous">Tous les paiements</option><option value="oui">Payées</option><option value="non">À encaisser</option></select>
          </label>
          <button type="button" className="adm-btn adm-btn--ghost" onClick={exportCsv} disabled={!list.length}><I n="download" />Exporter (Excel)</button>
        </div>
      </div>

      <section className="adm-card adm-card--flush">
        {list.length === 0 ? (
          <Empty icon="orders" title={orders.length ? 'Aucune commande ne correspond' : "Aucune commande pour l'instant"}>
            {orders.length ? 'Changez le filtre ou la recherche.' : 'Elles arrivent ici toutes seules, sans recharger la page.'}
          </Empty>
        ) : (
          <table className="adm-table">
            <thead><tr><th>Commande</th><th>Client</th><th>Destination</th><th>Paires</th><th>Paiement</th><th className="r">Total</th><th>Statut</th></tr></thead>
            <tbody>
              {list.map((o) => (
                <tr key={o.num} tabIndex={0} onClick={() => setFocus(o.num)} onKeyDown={(e) => { if (e.key === 'Enter') setFocus(o.num); }}>
                  <td data-label="Commande"><strong>{o.num}</strong><span className="adm-muted">{at(o.createdAt)}</span></td>
                  <td data-label="Client"><span className="adm-clip">{o.customer.prenom} {o.customer.nom}<span className="adm-muted">{o.customer.email}</span></span></td>
                  <td data-label="Destination"><span className="adm-clip">{o.address.ville}<span className="adm-muted">{o.address.pays}</span></span></td>
                  <td data-label="Paires">{itemsOf(o)}</td>
                  <td data-label="Paiement"><span className={'adm-paid' + (o.paid ? ' is-on' : '')}>{o.paid ? 'Payée' : 'À encaisser'}</span></td>
                  <td data-label="Total" className="r adm-num">{fmt(o.total)}</td>
                  <td data-label="Statut"><StatusPill status={o.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <Drawer open={!!open} onClose={close} title={open ? `Commande ${open.num}` : ''} sub={open ? FULL.format(new Date(open.createdAt)) : ''}
        foot={open && (
          <>
            {session.role === 'admin' && open.status === 'annulee' && <button type="button" className="adm-btn adm-btn--ghost adm-btn--danger-text" onClick={() => setToDelete(open)}><I n="trash" s={16} />Supprimer</button>}
            <span className="adm-grow" />
            <button type="button" className="adm-btn adm-btn--ghost" onClick={() => printOrder(open)}><I n="print" />Imprimer le bon</button>
          </>
        )}>
        {open && (
          <div className="adm-stack adm-stack--tight">
            <div>
              <div className="adm-label">Statut</div>
              <div className="adm-steps" role="radiogroup" aria-label="Statut de la commande">
                {Object.entries(ORDER_STATUS).map(([k, label]) => (
                  <button key={k} type="button" role="radio" aria-checked={open.status === k} disabled={saving}
                    className={`adm-step adm-step--${k}` + (open.status === k ? ' is-on' : '')} onClick={() => open.status !== k && change({ status: k }, `${open.num} : ${label.toLowerCase()}.`)}>
                    <i aria-hidden="true" />{label}
                  </button>
                ))}
              </div>
              <p className="adm-hint">Le client voit ce statut sur la page de suivi. Annuler remet les paires en stock.</p>
            </div>
            <label className="adm-switch"><Toggle checked={!!open.paid} onChange={(v) => change({ paid: v }, v ? 'Commande marquée payée.' : 'Commande marquée à encaisser.')} label="Commande payée" />
              <span><strong>{open.paid ? 'Payée' : 'À encaisser'} : {fmt(open.total)}</strong><small>{open.payment === 'paypal' ? `À vérifier dans PayPal, référence ${open.num}` : 'Le client attend vos instructions pour régler'}</small></span></label>
            <div className="adm-info">
              <div><div className="adm-label"><I n="user" s={15} />Client</div>
                <p>{open.customer.prenom} {open.customer.nom}<br /><a href={`mailto:${open.customer.email}?subject=${encodeURIComponent(`Votre commande ${open.num}`)}`}>{open.customer.email}</a><br /><a href={`tel:${open.customer.tel.replace(/[^+\d]/g, '')}`}>{open.customer.tel}</a><br /><a href={`https://wa.me/${open.customer.tel.replace(/\D/g, '')}?text=${encodeURIComponent(`Bonjour ${open.customer.prenom}, c'est ${SHOP.name} au sujet de votre commande ${open.num}.`)}`} target="_blank" rel="noopener noreferrer">Écrire sur WhatsApp</a></p></div>
              <div><div className="adm-label"><I n="pin" s={15} />Livraison</div><p>{addressOf(open).map((a, i) => <span key={i}>{a}<br /></span>)}</p></div>
              <div><div className="adm-label"><I n="truck" s={15} />Mode</div><p>{open.shipping.label}<br /><span className="adm-muted">{open.shipping.delay}</span></p></div>
              <div><div className="adm-label"><I n="card" s={15} />Paiement</div><p>{payLabel(open)}</p></div>
            </div>
            {open.note && <div className="adm-note"><I n="chat" /><p><strong>Mot du client</strong><br />{open.note}</p></div>}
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
            <Parcel key={open.num} o={open} busy={saving} onSave={(patch) => change(patch, 'Expédition et note enregistrées.')} />
          </div>
        )}
      </Drawer>
      {toDelete && <Confirm text={`Supprimer la commande ${toDelete.num} ? Elle disparaît aussi du chiffre d'affaires et du suivi. Cette action est définitive.`} onYes={remove} onNo={() => setToDelete(null)} busy={saving} />}
    </div>
  );
}

function Parcel({ o, busy, onSave }) {
  const start = { carrier: o.carrier || '', tracking: o.tracking || '', memo: o.memo || '' };
  const [v, setV] = useState(start);
  const set = (k) => (e) => setV((x) => ({ ...x, [k]: e.target.value }));
  useEffect(() => { setV({ carrier: o.carrier || '', tracking: o.tracking || '', memo: o.memo || '' }); }, [o.carrier, o.tracking, o.memo]);
  const same = Object.keys(start).every((k) => start[k] === v[k].trim());
  return (
    <form className="adm-form" onSubmit={(e) => { e.preventDefault(); onSave({ carrier: v.carrier.trim(), tracking: v.tracking.trim(), memo: v.memo.trim() }); }}>
      <Text label="Transporteur" list="adm-carriers" value={v.carrier} onChange={set('carrier')} maxLength={40} placeholder="Ex. : Colissimo" />
      <datalist id="adm-carriers">{CARRIERS.map((c) => <option key={c} value={c} />)}</datalist>
      <Text label="Numéro de colis" value={v.tracking} onChange={set('tracking')} maxLength={60} autoComplete="off" />
      <Text label="Note interne" small="jamais montrée au client" full area rows={2} value={v.memo} onChange={set('memo')} maxLength={1000} />
      <div className="adm-field--full"><button className="adm-btn adm-btn--primary" disabled={busy || same}>Enregistrer l'expédition et la note</button></div>
    </form>
  );
}
