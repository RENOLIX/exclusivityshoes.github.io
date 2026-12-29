import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { fmt, ORDER_STATUS, PAYMENTS, plural, SHIPPING, SHOP } from './data.js';
import { accountHint, backend } from './lib/backend.js';
import { hasPaypal, paypalLink } from './lib/paypal.js';
import { lineKey } from './lib/shop.js';
import { go, Link } from './router.jsx';
import { useAccount, useCatalog, useStore } from './store.jsx';
import { useTitle } from './title.js';
import { CardSkeletons, CartLine, EmptyCart, Icon, LoadError, ProductCard, PromoBox, ShipBar, Summary } from './ui.jsx';
import { AddressFields, checkAddress, countryName, EMPTY_ADDRESS, Field, FIELDS, NameFields, phoneOf, PhoneField, regionName, useGeo } from './Address.jsx';
import Combobox from './Combobox.jsx';

const SlideCommit = lazy(() => import('./SlideCommit.jsx'));

/* ================= Favoris ================= */
export function Favorites() {
  useTitle('Mes favoris');
  const { favs } = useStore();
  const { ready, error, byId } = useCatalog();
  const list = favs.map(byId).filter((p) => p && p.active !== false);
  return (
    <div className="container">
      <div className="page-head"><h1>Mes favoris</h1></div>
      <div className="grid" style={{ paddingBottom: 96 }}>
        {!ready && error ? <LoadError /> : !ready ? <CardSkeletons n={4} /> : list.length ? list.map((p) => <ProductCard key={p.id} p={p} heading="h2" />) : (
          <div className="empty">
            <Icon name="heart" size={40} /><h2>Aucun favori pour l'instant</h2>
            <p>Touchez le cœur d'une paire pour la retrouver ici, même après avoir fermé le site.</p>
            <Link className="btn btn--primary" to="/boutique">Voir la boutique</Link>
          </div>
        )}
      </div>
    </div>
  );
}

/* ================= Panier ================= */
export function Cart() {
  useTitle('Panier');
  const { cart, count } = useStore();
  const { ready, error } = useCatalog();
  if (!cart.length) return <div className="container"><EmptyCart heading="h1" /></div>;
  if (error && !ready) return <div className="container"><LoadError /></div>;
  if (!ready) return <div className="container" style={{ minHeight: '60vh' }} aria-busy="true" />;
  return (
    <div className="container">
      <div className="page-head"><h1>Votre panier</h1><p>{plural(count, 'paire', 'paires')}</p></div>
      <div className="cols">
        <div>
          <div className="cart-list">{cart.map((l) => <CartLine key={lineKey(l)} l={l} />)}</div>
          <p style={{ marginTop: 20 }}><Link className="link" to="/boutique">Continuer mes achats</Link></p>
        </div>
        <aside className="panel panel--sticky">
          <h2>Récapitulatif</h2>
          <ShipBar />
          <PromoBox />
          <Summary />
          <div className="foot-actions"><Link className="btn btn--accent btn--block" to="/commande">Passer la commande <Icon name="arrow" size={18} /></Link></div>
        </aside>
      </div>
    </div>
  );
}

/* ================= Commande ================= */
// Largeur réelle d'un bloc, pour que le bouton à glisser occupe toute la colonne
function useWidth(fallback = 320) {
  const [el, ref] = useState(null); // réf. sous forme d'état : le bloc n'existe qu'une fois le catalogue chargé
  const [w, setW] = useState(fallback);
  useEffect(() => {
    if (!el) return undefined;
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [el]);
  return [ref, w];
}

/* Ce qui est tapé reste dans l'onglet : recharger la page ou revenir du panier n'efface rien */
const DRAFT = 'exs_form';
const readDraft = () => { try { return JSON.parse(sessionStorage.getItem(DRAFT)); } catch { return null; } };

export function Checkout() {
  useTitle('Commande');
  const { cart, totals, promo, ship, setShip, placeOrder, notify } = useStore();
  const { ready, error, byId } = useCatalog();
  const account = useAccount();
  const saved = useRef(null);
  const [placed, setPlaced] = useState(false); // commande enregistrée : on garde la page le temps de l'animation
  const [slideError, setSlideError] = useState('Vérifiez vos informations');
  const [v, setV] = useState(() => ({ ...EMPTY_ADDRESS, email: '', note: '', ...readDraft() }));
  const [errs, setErrs] = useState({});
  const [keep, setKeep] = useState(true); // garder l'adresse dans le compte
  const geo = useGeo();
  const [slotRef, slotWidth] = useWidth();
  const kept = useRef(null); // lignes et totaux figés pendant l'enregistrement : le panier se vide avant la fin de l'animation
  if (cart.length) kept.current = cart;

  const set = useCallback((patch) => {
    setV((x) => ({ ...x, ...patch }));
    setErrs((e) => (Object.keys(patch).some((k) => e[k]) ? Object.fromEntries(Object.entries(e).filter(([k]) => !(k in patch))) : e)); // l'erreur disparaît dès que le champ change
  }, []);
  useEffect(() => { try { sessionStorage.setItem(DRAFT, JSON.stringify(v)); } catch { /* stockage indisponible */ } }, [v]);
  // Client connecté : son adresse est déjà remplie. Sinon, on prépare l'enregistrement pendant qu'il remplit le formulaire.
  useEffect(() => {
    if (!accountHint()) { const t = setTimeout(backend.preload, 1500); return () => clearTimeout(t); }
    let on = true;
    backend.getSession().then((s) => {
      if (!on || !s) return;
      const [first, ...last] = s.name.split(' ');
      setV((x) => (x.adresse || x.nom ? { ...x, email: x.email || s.user.email } : { ...x, prenom: first || '', nom: last.join(' '), ...s.address, email: x.email || s.user.email }));
    }).catch(() => {});
    return () => { on = false; };
  }, []);

  if (!cart.length && !placed) return <div className="container"><EmptyCart heading="h1" /></div>;
  if (error && !ready) return <div className="container"><LoadError /></div>;
  if (!ready) return <div className="container" style={{ minHeight: '60vh' }} aria-busy="true" />;

  const paypal = hasPaypal();
  const validate = () => {
    const e = checkAddress(v, geo);
    setErrs(e);
    const first = FIELDS.find((k) => e[k]);
    if (first) { const el = document.getElementById(first); el?.scrollIntoView({ block: 'center', behavior: 'smooth' }); el?.focus({ preventScroll: true }); }
    return !first;
  };
  // Appelé quand le bouton arrive au bout. Une promesse rejetée fait revenir le bouton avec le message d'erreur.
  const confirm = () => {
    if (!validate()) { setSlideError('Vérifiez vos informations'); return Promise.reject(new Error('Formulaire incomplet')); }
    const t = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, String(x).trim()]));
    setPlaced(true);
    return placeOrder({
      customer: { prenom: t.prenom, nom: t.nom, email: t.email, tel: phoneOf(t, geo) },
      address: { adresse: t.adresse, complement: t.complement, cp: t.cp, ville: t.ville, region: regionName(geo, t.paysCode, t.region), pays: countryName(geo, t.paysCode), paysCode: t.paysCode },
      shipping: { method: ship }, payment: paypal ? 'paypal' : 'attente', promo, note: t.note,
      lines: cart.map((l) => { const p = byId(l.id); return { id: l.id, name: p.name, img: p.images[0] || '', size: l.size, qty: l.qty, unit: p.price }; }),
      total: totals.total
    }).then((o) => {
      saved.current = o;
      try { sessionStorage.removeItem(DRAFT); } catch { /* stockage indisponible */ }
      if (account && keep) backend.saveProfile({ tel: o.customer.tel, address: Object.fromEntries(Object.keys(EMPTY_ADDRESS).map((k) => [k, t[k]])) }).catch(() => {});
    }, (err) => {
      setPlaced(false); setSlideError('Commande refusée');
      notify(err.message || 'La commande n\'a pas pu être enregistrée. Réessayez dans un instant.');
      throw err;
    });
  };
  const done = () => setTimeout(() => { if (paypal && saved.current) window.location.href = paypalLink(saved.current); else go('/confirmation', { replace: true }); }, 700);
  // Entrée dans un champ : on ne commande pas, on indique le bouton à glisser
  const submit = (e) => { e.preventDefault(); if (validate()) notify('Tout est bon : glissez le bouton pour valider.'); };

  const o = placed && saved.current;
  const modes = Object.entries(SHIPPING).map(([k, m]) => ({ value: k, label: m.label, sub: m.delay, hint: totals.priceOf(k) ? fmt(totals.priceOf(k)) : 'Gratuit' }));
  return (
    <div className="container">
      <nav className="crumbs" aria-label="Étapes">
        <Link to="/panier">Panier</Link><Icon name="chevron" size={14} /><span aria-current="step">Commande</span><Icon name="chevron" size={14} /><span>Confirmation</span>
      </nav>
      <div className="page-head"><h1>Finaliser la commande</h1></div>
      <form className="cols" onSubmit={submit} noValidate>
        <button type="submit" className="sr-only" tabIndex={-1} aria-hidden="true">Vérifier</button>
        <div>
          <fieldset className="co-step"><legend>Vos coordonnées</legend>
            <div className="form-grid">
              <p className="full co-who">{account ? <>Connecté avec {account.email}</> : <>Déjà un compte ? <Link className="inline" to="/compte?retour=commande">Connectez-vous</Link> pour retrouver votre adresse. Sinon, continuez sans compte.</>}</p>
              <Field id="email" label="Adresse e-mail" full type="email" autoComplete="email" maxLength={120} value={v.email} onChange={(x) => set({ email: x })} error={errs.email} />
              <NameFields v={v} set={set} errs={errs} />
              <PhoneField v={v} set={set} errs={errs} geo={geo} />
            </div>
          </fieldset>
          <fieldset className="co-step"><legend>Adresse de livraison</legend>
            <div className="form-grid">
              <AddressFields v={v} set={set} errs={errs} geo={geo} />
              {account && <label className="full co-keep"><input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} />Garder cette adresse dans mon compte</label>}
            </div>
          </fieldset>
          <fieldset className="co-step"><legend>Livraison et paiement</legend>
            <div className="form-grid">
              <div className="full">
                <Combobox id="ship" label="Mode de livraison" options={modes} value={ship} onChange={setShip} search={false} />
                <p className="hint co-ship">{SHIPPING[ship].delay}, <strong>{totals.shipping ? fmt(totals.shipping) : 'gratuit'}</strong>{ship === 'relais' && '. Nous choisissons le point relais le plus proche de votre adresse.'}</p>
              </div>
              <Field id="note" as="textarea" rows={2} label="Un mot pour la boutique (facultatif)" full maxLength={500} value={v.note} onChange={(x) => set({ note: x })} />
              <div className="full opt is-only">
                <Icon name="wallet" size={22} />
                <span className="opt__txt">{paypal
                  ? <><strong>PayPal ou carte bancaire</strong><span>Après validation, vous réglez sur la page sécurisée de PayPal.</span></>
                  : <><strong>Règlement après confirmation</strong><span>{SHOP.payText}</span></>}</span>
              </div>
            </div>
          </fieldset>
        </div>

        <aside className="panel panel--sticky">
          <h2>Votre commande</h2>
          <div className="co-mini">{(cart.length ? cart : kept.current).map((l) => <CartLine key={lineKey(l)} l={l} mini />)}</div>
          {!placed && <PromoBox />}
          {o ? <div className="sum-row sum-row--total"><span>Total TTC</span><strong>{fmt(o.total)}</strong></div> : <Summary withShipping />}
          <div className="co-slide" ref={slotRef}>
            <Suspense fallback={<div className="co-slide__wait" />}><SlideCommit label={<>{`Glisser pour ${paypal ? 'payer' : 'commander'}`}<span className="co-slide__sum"> · {fmt(o ? o.total : totals.total)}</span></>} ariaLabel={`Glisser pour ${paypal ? 'payer' : 'commander'} ${fmt(o ? o.total : totals.total)}`} doneLabel={paypal ? 'Direction PayPal' : 'Commande enregistrée'} errorLabel={slideError}
              onConfirm={confirm} onDone={done} trackColor="#0b0e14" handleColor="#ffffff" successColor="#1f9d61" dangerColor="#e5484d" width={slotWidth} height={58} radius={29} holdMs={0} /></Suspense>
          </div>
          <p className="legal">Cette commande implique une obligation de paiement. En la validant, vous acceptez les <Link to="/cgv" className="inline">conditions générales de vente</Link>.</p>
        </aside>
      </form>
    </div>
  );
}

/* ================= Confirmation ================= */
export function Confirmation({ params }) {
  const { order: o } = useStore();
  const account = useAccount();
  const paid = params.paypal === 'ok';
  const unpaid = o?.payment === 'paypal' && !paid;
  useTitle(!o ? 'Commande' : unpaid ? 'Paiement à finaliser' : 'Commande enregistrée');
  if (!o) {
    return (
      <div className="container"><div className="empty"><Icon name="box" size={40} /><h1>Aucune commande récente ici</h1>
        <p>Pour retrouver une commande passée, il vous faut son numéro et votre adresse e-mail.</p><Link className="btn btn--primary" to="/suivi">Suivre une commande</Link></div></div>
    );
  }
  return (
    <div className="container">
      <div className="confirm">
        <div className={'confirm__icon' + (unpaid ? ' is-wait' : '')}><Icon name={unpaid ? 'wallet' : 'check'} size={30} /></div>
        {unpaid ? (
          <>
            <h1>Il reste à payer</h1>
            <p>Votre commande <strong>{o.num}</strong> est enregistrée, mais le paiement PayPal n'a pas été effectué.</p>
            <a className="btn btn--accent" href={paypalLink(o)}><Icon name="wallet" size={18} />Payer {fmt(o.total)} avec PayPal</a>
          </>
        ) : (
          <>
            <h1>Merci {o.customer.prenom}, c'est commandé.</h1>
            <p>Commande <strong>{o.num}</strong>. {o.payment === 'paypal'
              ? 'Dès réception de votre paiement PayPal, nous préparons votre colis.'
              : SHOP.payText}</p>
          </>
        )}
        <div className="panel">
          <div className="co-mini">{o.lines.map((l) => <CartLine key={l.id + l.size} l={l} mini />)}</div>
          <div className="sum-row"><span>Sous-total</span><b>{fmt(o.subtotal)}</b></div>
          {o.discount > 0 && <div className="sum-row"><span>Code {o.promo}</span><span className="good">- {fmt(o.discount)}</span></div>}
          <div className="sum-row"><span>{o.shipping.label}</span>{o.shipping.price ? <b>{fmt(o.shipping.price)}</b> : <span className="good">Gratuit</span>}</div>
          <div className="sum-row"><span>Paiement</span><b>{PAYMENTS[o.payment] || o.payment}</b></div>
          <div className="sum-row sum-row--total"><span>Total TTC</span><strong>{fmt(o.total)}</strong></div>
          <div className="confirm__addr">
            <Icon name="pin" size={18} />
            <address>
              {[`${o.customer.prenom} ${o.customer.nom}`, o.address.adresse, o.address.complement, `${o.address.cp} ${o.address.ville}`, o.address.region, o.address.pays]
                .filter(Boolean).map((a, k) => <span key={k}>{a}</span>)}
              <span className="muted">{o.shipping.delay}</span>
            </address>
          </div>
        </div>
        <p className="hint">Notez le numéro {o.num} : avec votre adresse e-mail, il permet de <Link className="inline" to="/suivi">suivre la commande</Link>.{account && <> Elle est aussi dans <Link className="inline" to="/compte">votre compte</Link>.</>}</p>
        <Link className="btn btn--ghost" to="/boutique">Retour à la boutique</Link>
      </div>
    </div>
  );
}

/* ================= Suivi de commande ================= */
const STEPS = ['nouvelle', 'preparation', 'expediee', 'livree'];
const day = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
export function Steps({ status }) {
  const at = STEPS.indexOf(status);
  return <ol className="steps">{STEPS.map((s, k) => <li key={s} className={k < at ? 'is-done' : k === at ? 'is-on' : ''} aria-current={k === at ? 'step' : undefined}><i>{k <= at && <Icon name="check" size={14} />}</i>{ORDER_STATUS[s]}</li>)}</ol>;
}
// Numéro de colis, une fois saisi par la boutique
export function Parcel({ o }) {
  if (!o.tracking) return null;
  return <p className="parcel"><Icon name="truck" size={18} /><span>{o.carrier ? `Colis ${o.carrier} : ` : 'Numéro de colis : '}<strong>{o.tracking}</strong></span></p>;
}
export function Track({ params = {} }) {
  useTitle('Suivre ma commande', 'Suivez votre commande Exclusivityshoes avec son numéro et votre adresse e-mail.');
  const { order } = useStore();
  const [res, setRes] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget); const num = String(f.get('num')).trim(), mail = String(f.get('mail')).trim();
    if (!num || !mail) { setErr('Remplissez le numéro de commande et l\'adresse e-mail.'); return; }
    setErr(''); setRes(null); setBusy(true);
    try { const o = await backend.trackOrder(num, mail); if (o) setRes(o); else setErr('Aucune commande ne correspond. Vérifiez le numéro (EXS-…) et l\'adresse e-mail utilisée.'); }
    catch { setErr('Recherche impossible pour le moment. Réessayez dans un instant.'); }
    setBusy(false);
  };
  return (
    <div className="container narrow">
      <div className="page-head"><h1>Suivre ma commande</h1><p>Le numéro figure sur votre page de confirmation.</p></div>
      <form className="panel track" onSubmit={submit} noValidate>
        <div><label className="label" htmlFor="num">Numéro de commande</label><input className="input" id="num" name="num" autoCapitalize="characters" autoComplete="off" defaultValue={params.num || order?.num || ''} /></div>
        <div><label className="label" htmlFor="mail">Adresse e-mail</label><input className="input" id="mail" name="mail" type="email" autoComplete="email" defaultValue={order?.customer.email || ''} /></div>
        <button className="btn btn--primary" disabled={busy}>{busy ? 'Recherche…' : 'Suivre'}</button>
        {err && <p className="field-error" role="alert">{err}</p>}
      </form>
      <div role="status">
        {res && (
          <div className="panel track__res">
            <h2>Commande {res.num}</h2>
            <p className="muted">Passée le {day.format(new Date(res.createdAt))}, {plural(res.items, 'paire', 'paires')}, {fmt(res.total)}. {res.delivery}.</p>
            {res.status === 'annulee' ? <p className="track__off">Cette commande a été annulée.</p> : (
              <Steps status={res.status} />
            )}
            <Parcel o={res} />
          </div>
        )}
      </div>
    </div>
  );
}

export function NotFound({ text = 'Cette adresse ne mène nulle part. La page a peut-être été déplacée.' }) {
  useTitle('Page introuvable');
  return (
    <div className="container">
      <div className="empty">
        <Icon name="search" size={40} /><h1>Page introuvable</h1>
        <p>{text}</p>
        <Link className="btn btn--primary" to="/boutique">Voir la boutique</Link>
      </div>
    </div>
  );
}
