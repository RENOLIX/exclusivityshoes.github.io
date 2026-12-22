import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { fmt, ORDER_STATUS, PAYMENTS, plural, SHIPPING } from './data.js';
import { backend, DEMO } from './lib/backend.js';
import { HAS_PAYPAL, paypalLink } from './lib/paypal.js';
import { lineKey } from './lib/shop.js';
import { go, Link } from './router.jsx';
import { useCatalog, useStore } from './store.jsx';
import { useTitle } from './title.js';
import { CardSkeletons, CartLine, DemoNote, EmptyCart, Icon, ProductCard, PromoBox, ShipBar, Summary } from './ui.jsx';
import Combobox from './Combobox.jsx';

const SlideCommit = lazy(() => import('./SlideCommit.jsx'));

/* ================= Favoris ================= */
export function Favorites() {
  useTitle('Mes favoris');
  const { favs } = useStore();
  const { ready, byId } = useCatalog();
  const list = favs.map(byId).filter((p) => p && p.active !== false);
  return (
    <div className="container">
      <div className="page-head"><h1>Mes favoris</h1></div>
      <div className="grid" style={{ paddingBottom: 96 }}>
        {!ready ? <CardSkeletons n={4} /> : list.length ? list.map((p) => <ProductCard key={p.id} p={p} heading="h2" />) : (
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
  const { ready } = useCatalog();
  if (!cart.length) return <div className="container"><EmptyCart heading="h1" /></div>;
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
function Field({ id, label, full, error, ...rest }) {
  return (
    <div className={full ? 'full' : ''}>
      <label className="label" htmlFor={id}>{label}</label>
      <input className="input" id={id} name={id} aria-invalid={!!error} aria-describedby={error ? id + '-err' : undefined} {...rest} />
      {error && <p className="field-error" id={id + '-err'}>{error}</p>}
    </div>
  );
}
// Nom de la subdivision selon le pays (département en France, wilaya en Algérie…)
const REGION_LABEL = {
  FR: 'Département', DZ: 'Wilaya', MA: 'Province ou préfecture', TN: 'Gouvernorat', EG: 'Gouvernorat',
  BE: 'Province', ES: 'Province', IT: 'Province', NL: 'Province', CA: 'Province', CH: 'Canton', DE: 'Land',
  US: 'État', BR: 'État', MX: 'État', AU: 'État ou territoire', IN: 'État ou territoire', PT: 'District'
};
const SHOW_CODE = ['US', 'CA', 'AU', 'BR', 'MX', 'IT', 'CH']; // codes courts utiles à afficher (ex. CA, TX)
const NUMERIC_CP = ['FR', 'BE', 'CH', 'LU', 'DE', 'ES', 'IT', 'DZ', 'MA', 'TN', 'US', 'MC'];
const FALLBACK_COUNTRIES = [{ value: 'FR', label: 'France' }];

// Liste des pays et des subdivisions, chargée seulement sur la page de commande
function useGeo() {
  const [geo, setGeo] = useState(null);
  useEffect(() => {
    let on = true;
    import('./geo.json').then((m) => { if (on) setGeo(m.default); }).catch(() => {});
    return () => { on = false; };
  }, []);
  return geo;
}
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

const REQUIRED = {
  email: 'Indiquez votre adresse e-mail.', tel: 'Indiquez un numéro pour le livreur.', prenom: 'Indiquez votre prénom.', nom: 'Indiquez votre nom.',
  pays: 'Choisissez un pays dans la liste.', region: 'Choisissez dans la liste.', adresse: 'Indiquez le numéro et la rue.', cp: 'Indiquez le code postal.', ville: 'Indiquez la ville.'
};
function check(v, country, needRegion) {
  const errs = {};
  for (const [k, msg] of Object.entries(REQUIRED)) if (!v[k] && (k !== 'region' || needRegion)) errs[k] = msg;
  if (v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) errs.email = 'Vérifiez l\'adresse : elle doit ressembler à nom@exemple.fr.';
  if (v.tel && v.tel.replace(/\D/g, '').length < 8) errs.tel = 'Ce numéro semble trop court.';
  if (v.cp && country === 'FR' && !/^\d{5}$/.test(v.cp.replace(/\s/g, ''))) errs.cp = 'Un code postal français a 5 chiffres.';
  return errs;
}

export function Checkout() {
  useTitle('Commande');
  const { cart, totals, promo, ship, setShip, placeOrder, notify } = useStore();
  const { ready, byId } = useCatalog();
  const saved = useRef(null);
  const [placed, setPlaced] = useState(false); // commande enregistrée : on garde la page le temps de l'animation
  const [slideError, setSlideError] = useState('Vérifiez vos informations');
  const [errs, setErrs] = useState({});
  const [country, setCountry] = useState('FR');
  const [region, setRegion] = useState('');
  const geo = useGeo();
  const countryOptions = useMemo(() => (geo ? geo.countries.map(([value, label]) => ({ value, label })) : FALLBACK_COUNTRIES), [geo]);
  const regionOptions = useMemo(() => (geo?.regions[country] || []).map(([code, label]) => ({ value: code, label, hint: /^\d/.test(code) || SHOW_CODE.includes(country) ? code : undefined })), [geo, country]);
  const formRef = useRef(null);
  const [slotRef, slotWidth] = useWidth();
  const kept = useRef(null); // lignes et totaux figés pendant l'enregistrement : le panier se vide avant la fin de l'animation
  if (cart.length) kept.current = cart;

  if (!cart.length && !placed) return <div className="container"><EmptyCart heading="h1" /></div>;
  if (!ready) return <div className="container" style={{ minHeight: '60vh' }} aria-busy="true" />;

  const values = () => {
    const f = new FormData(formRef.current);
    return Object.fromEntries(['email', 'tel', 'prenom', 'nom', 'pays', 'region', 'adresse', 'complement', 'cp', 'ville'].map((k) => [k, String(f.get(k) || '').trim()]));
  };
  const validate = () => {
    const e = check(values(), country, regionOptions.length > 0);
    setErrs(e);
    const first = Object.keys(REQUIRED).find((k) => e[k]);
    if (first) { const el = document.getElementById(first); el?.scrollIntoView({ block: 'center', behavior: 'smooth' }); el?.focus({ preventScroll: true }); }
    return !first;
  };
  // L'erreur disparaît dès que le champ est corrigé
  const onInput = (e) => { const k = e.target.name || e.target.id; if (errs[k]) setErrs(({ [k]: _, ...rest }) => rest); };

  // Appelé quand le bouton arrive au bout. Une promesse rejetée fait revenir le bouton avec le message d'erreur.
  const confirm = () => {
    if (!validate()) { setSlideError('Vérifiez vos informations'); return Promise.reject(new Error('Formulaire incomplet')); }
    const v = values(); const m = SHIPPING[ship];
    setPlaced(true);
    return placeOrder({
      customer: { prenom: v.prenom, nom: v.nom, email: v.email, tel: v.tel },
      address: { adresse: v.adresse, complement: v.complement, cp: v.cp, ville: v.ville, region: v.region, pays: v.pays },
      shipping: { method: ship, label: m.label, delay: m.delay, price: totals.shipping },
      payment: HAS_PAYPAL ? 'paypal' : 'attente', promo,
      lines: cart.map((l) => { const p = byId(l.id); return { id: l.id, name: p.name, img: p.images[0], size: l.size, qty: l.qty, unit: p.price }; }),
      subtotal: totals.sub, discount: totals.discount, total: totals.total
    }).then((o) => { saved.current = o; }, (err) => {
      setPlaced(false); setSlideError('Commande refusée');
      notify(err.message || 'La commande n\'a pas pu être enregistrée. Réessayez dans un instant.');
      throw err;
    });
  };
  const done = () => setTimeout(() => { if (HAS_PAYPAL && saved.current) window.location.href = paypalLink(saved.current); else go('/confirmation', { replace: true }); }, 700);
  // Entrée dans un champ : on ne commande pas, on indique le bouton à glisser
  const submit = (e) => { e.preventDefault(); if (validate()) notify('Tout est bon : glissez le bouton pour valider.'); };

  const o = placed && saved.current;
  return (
    <div className="container">
      <nav className="crumbs" aria-label="Étapes">
        <Link to="/panier">Panier</Link><Icon name="chevron" size={14} /><span aria-current="step">Commande</span><Icon name="chevron" size={14} /><span>Confirmation</span>
      </nav>
      <div className="page-head"><h1>Finaliser la commande</h1></div>
      <DemoNote>Boutique en démonstration : votre commande reste dans ce navigateur, elle n'est ni transmise ni facturée.</DemoNote>
      <form className="cols" onSubmit={submit} onInput={onInput} ref={formRef} noValidate>
        <div>
          <fieldset className="co-step"><legend>Vos coordonnées</legend>
            <div className="form-grid">
              <Field id="email" label="Adresse e-mail" type="email" autoComplete="email" error={errs.email} />
              <Field id="tel" label="Téléphone" type="tel" autoComplete="tel" error={errs.tel} />
              <Field id="prenom" label="Prénom" autoComplete="given-name" error={errs.prenom} />
              <Field id="nom" label="Nom" autoComplete="family-name" error={errs.nom} />
            </div>
          </fieldset>
          <fieldset className="co-step"><legend>Adresse de livraison</legend>
            <div className="form-grid">
              <div className={regionOptions.length ? '' : 'full'}>
                <Combobox id="pays" name="pays" label="Pays" invalid={!!errs.pays} options={countryOptions} value={country} placeholder="Rechercher un pays"
                  onChange={(v) => { setCountry(v); setRegion(''); setErrs(({ pays, region: _, cp, ...rest }) => rest); }} />
                {errs.pays && <p className="field-error">{errs.pays}</p>}
              </div>
              {regionOptions.length > 0 && (
                <div>
                  <Combobox key={country} id="region" name="region" label={REGION_LABEL[country] || 'Région'} invalid={!!errs.region} options={regionOptions} value={region} placeholder="Nom ou numéro"
                    onChange={(v) => { setRegion(v); setErrs(({ region: _, ...rest }) => rest); }} />
                  {errs.region && <p className="field-error">{errs.region}</p>}
                </div>
              )}
              <Field id="adresse" label="Numéro et rue" full autoComplete="address-line1" error={errs.adresse} />
              <Field id="complement" label="Bâtiment, étage, interphone (facultatif)" full autoComplete="address-line2" />
              <Field id="cp" label="Code postal" autoComplete="postal-code" inputMode={NUMERIC_CP.includes(country) ? 'numeric' : 'text'} error={errs.cp} />
              <Field id="ville" label="Ville" autoComplete="address-level2" error={errs.ville} />
            </div>
          </fieldset>
          <fieldset className="co-step"><legend>Mode de livraison</legend>
            <div className="opts">
              {Object.entries(SHIPPING).map(([k, m]) => (
                <label className="opt" key={k}>
                  <input type="radio" name="ship" value={k} checked={ship === k} onChange={() => setShip(k)} />
                  <span className="opt__txt"><strong>{m.label}</strong><span>{m.delay}</span></span>
                  <span className="opt__price">{totals.priceOf(k) ? fmt(totals.priceOf(k)) : 'Gratuit'}</span>
                </label>
              ))}
            </div>
            {ship === 'relais' && <p className="hint">Nous choisissons le point relais le plus proche de votre adresse.</p>}
          </fieldset>
          <fieldset className="co-step"><legend>Paiement</legend>
            <div className="opt is-only">
              <Icon name="wallet" size={22} />
              <span className="opt__txt">{HAS_PAYPAL
                ? <><strong>PayPal ou carte bancaire</strong><span>Après validation, vous réglez sur la page sécurisée de PayPal.</span></>
                : <><strong>Règlement après confirmation</strong><span>Nous vous contactons pour confirmer la commande et vous indiquer comment régler.</span></>}</span>
            </div>
          </fieldset>
        </div>

        <aside className="panel panel--sticky">
          <h2>Votre commande</h2>
          <div className="co-mini">{(cart.length ? cart : kept.current).map((l) => <CartLine key={lineKey(l)} l={l} mini />)}</div>
          {!placed && <PromoBox />}
          {o ? <div className="sum-row sum-row--total"><span>Total TTC</span><strong>{fmt(o.total)}</strong></div> : <Summary withShipping />}
          <div className="co-slide" ref={slotRef}>
            <Suspense fallback={<div className="co-slide__wait" />}><SlideCommit label={`Glisser pour ${HAS_PAYPAL ? 'payer' : 'commander'} · ${fmt(o ? o.total : totals.total)}`} doneLabel={HAS_PAYPAL ? 'Direction PayPal' : 'Commande enregistrée'} errorLabel={slideError}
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
              : DEMO ? 'Ceci est une démonstration : aucune commande réelle n\'a été transmise.' : 'Nous vous contactons rapidement pour confirmer la commande et le règlement.'}</p>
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
        <p className="hint">Notez le numéro {o.num} : avec votre adresse e-mail, il permet de <Link className="inline" to="/suivi">suivre la commande</Link>.</p>
        <Link className="btn btn--ghost" to="/boutique">Retour à la boutique</Link>
      </div>
    </div>
  );
}

/* ================= Suivi de commande ================= */
const STEPS = ['nouvelle', 'preparation', 'expediee', 'livree'];
const day = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
export function Track() {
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
  const at = res ? STEPS.indexOf(res.status) : -1;
  return (
    <div className="container narrow">
      <div className="page-head"><h1>Suivre ma commande</h1><p>Le numéro figure sur votre page de confirmation.</p></div>
      <form className="panel track" onSubmit={submit} noValidate>
        <div><label className="label" htmlFor="num">Numéro de commande</label><input className="input" id="num" name="num" autoCapitalize="characters" autoComplete="off" defaultValue={order?.num || ''} /></div>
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
              <ol className="steps">{STEPS.map((s, k) => <li key={s} className={k < at ? 'is-done' : k === at ? 'is-on' : ''} aria-current={k === at ? 'step' : undefined}><i>{k <= at && <Icon name="check" size={14} />}</i>{ORDER_STATUS[s]}</li>)}</ol>
            )}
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
