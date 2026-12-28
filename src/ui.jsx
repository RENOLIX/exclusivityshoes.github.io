import { useEffect, useRef, useState } from 'react';
import { CATS, fmt, FREE_SHIP, SHIPPING } from './data.js';
import { backend } from './lib/backend.js';
import { isStored, photoUrl } from './lib/photo.js';
import { discountPct, lineKey, maxQty, onSale, sizesOf, soldOut, stockOf } from './lib/shop.js';
import { BASE, Link } from './router.jsx';
import { useCatalog, useStore } from './store.jsx';

/* ---------- Icônes ---------- */
const ICONS = {
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/>',
  bag: '<path d="M5 8h14l-1 12H6L5 8Z"/><path d="M9 8V7a3 3 0 0 1 6 0v1"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  sliders: '<path d="M4 8h9M17 8h3M4 16h3M11 16h9"/><circle cx="15" cy="8" r="2"/><circle cx="9" cy="16" r="2"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  left: '<path d="m15 6-6 6 6 6"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  truck: '<path d="M3 6h11v10H3zM14 9h4l3 3.5V16h-7z"/><circle cx="7.5" cy="17.5" r="1.8"/><circle cx="17.5" cy="17.5" r="1.8"/>',
  refresh: '<path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.5"/><path d="M20 4v4.5h-4.5"/><path d="M20 12a8 8 0 0 1-13.7 5.6L4 15.5"/><path d="M4 20v-4.5h4.5"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  ruler: '<path d="m3 16 13-13 5 5L8 21l-5-5Z"/><path d="m7 12 2 2M10 9l2 2M13 6l2 2"/>',
  trash: '<path d="M4 7h16M10 4h4M6 7l1 13h10l1-13M10 11v5M14 11v5"/>',
  wallet: '<path d="M4 7a2 2 0 0 1 2-2h11v4"/><path d="M4 7v10a2 2 0 0 0 2 2h14V9H6a2 2 0 0 1-2-2Z"/><circle cx="16.5" cy="14" r="1"/>',
  box: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z"/><path d="m4 7.5 8 4.5 8-4.5M12 12v9"/>',
  pin: '<path d="M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/>',
  mail: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="m4 7 8 6 8-6"/>',
  phone: '<path d="M5 4h4l1.5 4.5L8 10.2a12 12 0 0 0 5.8 5.8l1.7-2.5L20 15v4a1.5 1.5 0 0 1-1.6 1.5A15.5 15.5 0 0 1 3.5 5.6 1.5 1.5 0 0 1 5 4Z"/>',
  chat: '<path d="M4 20l1.3-4A8 8 0 1 1 8.2 18.8L4 20Z"/>',
  instagram: '<rect x="4" y="4" width="16" height="16" rx="4.5"/><circle cx="12" cy="12" r="3.6"/><circle cx="16.6" cy="7.4" r=".6" fill="currentColor"/>',
  tiktok: '<path d="M14 4v10.5a3.5 3.5 0 1 1-3.5-3.5"/><path d="M14 4c.3 2.7 2 4.3 4.5 4.5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>',
  logout: '<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4"/><path d="M10 16l-4-4 4-4M6 12h10"/>',
  facebook: '<path d="M14 8.5h2.5V5H14a3.5 3.5 0 0 0-3.5 3.5V11H8v3.5h2.5V21H14v-6.5h2.5L17 11h-3V8.5Z"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>'
};
export function Icon({ name, size = 20 }) {
  return (
    <svg className={`icon icon--${name}`} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICONS[name] || '' }} />
  );
}

/* ---------- Logo : le X en lacets croisés et le nom (tracés dans public/img/logo.svg) ---------- */
export function Logo({ light = false, stacked = false }) {
  const file = stacked ? 'logo-empile' : light ? 'logo-clair' : 'logo';
  return <img className={stacked ? "logo logo--stacked" : "logo"} src={`${BASE}img/${file}.svg`} alt="Exclusivityshoes" width={532} height={stacked ? 157 : 39} />;
}

/* ---------- Message en bas d'écran : le texte reste affiché pendant qu'il disparaît ---------- */
export function Toast({ text, className = 'toast' }) {
  const last = useRef('');
  if (text) last.current = text;
  return <div className={className + (text ? ' is-on' : '')} role="status">{last.current}</div>;
}

/* ---------- Photo ----------
   name : nom d'image du site (air-max-90-drift-profil → public/img/air-max-90-drift-profil.webp et -s.webp)
   « fs:… » pour une photo ajoutée depuis l'admin (voir lib/photo.js), ou une adresse complète. */
export const isUrl = (name) => /^(data:|https?:|blob:)/.test(name || '');
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
// Photo rangée dans la base : lue seulement quand elle approche de l'écran, dans la taille utile
function StoredPhoto({ name, eager, ...img }) {
  const ref = useRef(null);
  const [src, setSrc] = useState(null);
  useEffect(() => {
    let on = true;
    const el = ref.current;
    const show = () => photoUrl(name, el.clientWidth * Math.min(2, window.devicePixelRatio || 1) <= 520).then((u) => on && setSrc(u), () => {});
    if (eager || !('IntersectionObserver' in window)) { show(); return () => { on = false; }; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); show(); } }, { rootMargin: '300px' });
    io.observe(el);
    return () => { on = false; io.disconnect(); };
  }, [name, eager]);
  return <img {...img} ref={ref} src={src || BLANK} style={src ? undefined : { opacity: 0 }} />;
}
export function Photo({ name, alt = '', eager = false, className, sizes = '(max-width: 640px) 50vw, 300px' }) {
  if (!name) return null;
  const common = { className, alt, width: 820, height: 754, decoding: 'async' };
  if (isStored(name)) return <StoredPhoto key={name} name={name} eager={eager} {...common} />;
  common.loading = eager ? 'eager' : 'lazy';
  if (eager) common.fetchPriority = 'high';
  if (isUrl(name)) return <img {...common} src={name} />;
  return <img {...common} src={`${BASE}img/${name}.webp`} srcSet={`${BASE}img/${name}-s.webp 440w, ${BASE}img/${name}.webp 820w`} sizes={sizes} />;
}

/* ---------- Fenêtres (tiroirs, guide des tailles) : le clavier reste dedans, puis revient où il était ---------- */
export function useTrap(open, ref) {
  useEffect(() => {
    if (!open || !ref.current) return undefined;
    const back = document.activeElement;
    const box = ref.current;
    const list = () => [...box.querySelectorAll('a[href], button:not(:disabled), input:not(:disabled), select, summary, [tabindex="0"]')].filter((el) => el.offsetParent !== null);
    const t = setTimeout(() => (box.querySelector('[data-focus]') || list()[0])?.focus({ preventScroll: true }), 60);
    const onKey = (e) => {
      if (e.key !== 'Tab') return;
      const els = list(); if (!els.length) return;
      const first = els[0], last = els[els.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    box.addEventListener('keydown', onKey);
    return () => { clearTimeout(t); box.removeEventListener('keydown', onKey); if (back?.isConnected) back.focus({ preventScroll: true }); };
  }, [open, ref]);
}

/* ---------- Produit ---------- */
export function Price({ p }) {
  return onSale(p)
    ? <span className="price price--sale"><span className="sr-only">Prix réduit : </span>{fmt(p.price)} <s><span className="sr-only">au lieu de </span>{fmt(p.compareAt)}</s></span>
    : <span className="price">{fmt(p.price)}</span>;
}
export function Swatch({ colors, size = 18 }) {
  const [a, b = a] = colors?.length ? colors : ['#cfd5de'];
  return <span className="swatch" style={{ width: size, height: size, background: `linear-gradient(135deg, ${a} 50%, ${b} 50%)` }} aria-hidden="true" />;
}
export function FavButton({ p, className = '' }) {
  const { favs, toggleFav } = useStore();
  const on = favs.includes(p.id);
  return (
    <button type="button" className={`fav ${on ? 'is-on' : ''} ${className}`} aria-pressed={on}
      aria-label={on ? `Retirer ${p.name} des favoris` : `Ajouter ${p.name} aux favoris`} onClick={() => toggleFav(p.id)}><Icon name="heart" /></button>
  );
}
// Pointures sur la carte, comme sur l'étiquette d'une boîte : celles qui sont épuisées sont barrées
function SizeRun({ p }) {
  const all = sizesOf(p);
  const left = all.filter((s) => stockOf(p, s) > 0);
  return (
    <div className="run">
      <span className="sr-only">{left.length ? `Pointures disponibles : ${left.join(', ')}` : 'Épuisé'}</span>
      {all.map((s) => <span key={s} aria-hidden="true" className={stockOf(p, s) ? '' : 'is-out'}>{s}</span>)}
    </div>
  );
}
export function ProductCard({ p, eager = false, heading: H = 'h3' }) {
  const out = soldOut(p);
  const [over, setOver] = useState(false);
  return (
    <article className={'card' + (out ? ' is-out' : '')} onPointerEnter={(e) => e.pointerType === 'mouse' && setOver(true)}>
      <div className="card__media">
        <Link to={`/produit/${p.id}`} className="card__link" tabIndex={-1} aria-hidden="true">
          <Photo name={p.images[0]} alt="" eager={eager} />
          {over && p.images[1] && <span className="card__alt"><Photo name={p.images[1]} alt="" /></span>}
          <span className="card__cta">Voir la paire <Icon name="arrow" size={16} /></span>
        </Link>
        <span className="card__badges">
          {out ? <span className="badge badge--out">Épuisé</span> : onSale(p) ? <span className="badge badge--sale">-{discountPct(p)} %</span> : p.isNew ? <span className="badge">Nouveau</span> : null}
        </span>
        <FavButton p={p} className="card__fav" />
      </div>
      <div className="card__info">
        <H className="card__name"><Link to={`/produit/${p.id}`}>{p.name}</Link></H>
        <Price p={p} />
        <p className="card__sub">{CATS[p.cat]}{p.style ? `, ${p.style.toLowerCase()}` : ''}</p>
      </div>
      <SizeRun p={p} />
    </article>
  );
}
export function CardSkeletons({ n = 8 }) {
  return Array.from({ length: n }, (_, i) => <div key={i} className="card skel" aria-hidden="true"><div className="card__media" /><i /><i /></div>);
}
export function LoadError() {
  const { reload } = useCatalog();
  return (
    <div className="empty" role="alert">
      <Icon name="info" size={36} /><h2>La boutique n'a pas pu se charger</h2>
      <p>Vérifiez votre connexion internet, puis réessayez.</p>
      <button type="button" className="btn btn--primary" onClick={reload}>Réessayer</button>
    </div>
  );
}

/* ---------- Panier ---------- */
export function CartLine({ l, mini = false }) {
  const { setQty, remove } = useStore();
  const { byId } = useCatalog();
  // l.name, l.img, l.unit : copie enregistrée avec une commande, au cas où la paire a changé depuis
  const p = byId(l.id);
  const name = l.name || p?.name;
  if (!name) return null;
  const img = l.img || p.images[0];
  const unit = l.unit ?? p.price;
  const k = lineKey(l);
  if (mini) {
    return (
      <div className="line">
        <div className="line__img"><Photo name={img} alt="" sizes="60px" /><span className="line__qty">{l.qty}</span></div>
        <div>
          <div className="line__top"><span className="line__name">{name}</span><span className="line__price">{fmt(unit * l.qty)}</span></div>
          <div className="line__meta">Pointure {l.size}</div>
        </div>
      </div>
    );
  }
  const max = maxQty(p, l.size);
  return (
    <div className="line">
      <Link className="line__img" to={`/produit/${l.id}`} tabIndex={-1} aria-hidden="true"><Photo name={img} alt="" sizes="112px" /></Link>
      <div>
        <div className="line__top">
          <Link className="line__name" to={`/produit/${l.id}`}>{name}</Link>
          <span className="line__price">{fmt(unit * l.qty)}</span>
        </div>
        <div className="line__meta">Pointure {l.size}{l.qty >= max ? ', dernières paires en stock' : ''}</div>
        <div className="line__bottom">
          <div className="qty qty--sm" role="group" aria-label={`Quantité pour ${name}`}>
            <button type="button" onClick={() => setQty(k, l.qty - 1)} aria-label={l.qty === 1 ? 'Retirer du panier' : 'Une paire de moins'}><Icon name="minus" size={16} /></button>
            <span aria-live="polite">{l.qty}</span>
            <button type="button" onClick={() => setQty(k, l.qty + 1)} disabled={l.qty >= max} aria-label="Une paire de plus"><Icon name="plus" size={16} /></button>
          </div>
          <button type="button" className="line__remove" onClick={() => remove(k)} aria-label={`Retirer ${name} du panier`}><Icon name="trash" size={16} />Retirer</button>
        </div>
      </div>
    </div>
  );
}
export function ShipBar() {
  const { totals } = useStore();
  const left = FREE_SHIP - totals.after;
  const part = Math.min(1, Math.max(0, totals.after / FREE_SHIP));
  if (!Object.values(SHIPPING).some((m) => m.freeOver)) return null; // aucun mode offert : pas de barre
  return (
    <div className="ship-bar">
      {left > 0
        ? <span>Plus que <strong>{fmt(left)}</strong> pour la livraison offerte</span>
        : <span className="ok"><Icon name="check" size={16} />Livraison offerte</span>}
      <div className="ship-bar__track"><div className="ship-bar__fill" style={{ transform: `scaleX(${part})` }} /></div>
    </div>
  );
}
export function EmptyCart({ heading: H = 'h2' }) {
  return (
    <div className="empty">
      <Icon name="bag" size={40} />
      <H>Votre panier est vide</H>
      <p>Choisissez une paire et votre pointure, elle vous attendra ici.</p>
      <Link className="btn btn--primary" to="/boutique">Voir la boutique</Link>
    </div>
  );
}
export function PromoBox({ id = 'promo' }) {
  const { promo, applyPromo, removePromo } = useStore();
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  if (promo) {
    return <div className="promo-on" role="status"><span>Code {promo} appliqué</span><button type="button" onClick={removePromo}>Retirer</button></div>;
  }
  const submit = async () => { setBusy(true); const e = await applyPromo(code); setErr(e); setBusy(false); if (!e) setCode(''); };
  return (
    <div className="promo-box">
      <label className="label" htmlFor={id}>Code promo</label>
      <div className="promo">
        <input className="input" id={id} autoComplete="off" autoCapitalize="characters" value={code} aria-invalid={!!err} aria-describedby={err ? id + '-err' : undefined}
          onChange={(e) => { setCode(e.target.value); setErr(''); }}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); submit(); } }} />
        <button className="btn btn--ghost btn--sm" type="button" onClick={submit} disabled={busy}>Appliquer</button>
      </div>
      {err && <p className="field-error" id={id + '-err'} role="alert">{err}</p>}
    </div>
  );
}
export function Summary({ withShipping = false }) {
  const { totals: t, promo } = useStore();
  return (
    <>
      <div className="sum-row"><span>Sous-total</span><b>{fmt(t.sub)}</b></div>
      {t.discount > 0 && <div className="sum-row"><span>Code {promo}</span><span className="good">- {fmt(t.discount)}</span></div>}
      <div className="sum-row">
        <span>Livraison</span>
        {withShipping
          ? (t.shipping ? <b>{fmt(t.shipping)}</b> : <span className="good">Offerte</span>)
          : (t.after >= FREE_SHIP && Object.values(SHIPPING).some((m) => m.freeOver) ? <span className="good">Offerte</span> : <span>Calculée à l'étape suivante</span>)}
      </div>
      <div className="sum-row sum-row--total"><span>Total TTC</span><strong>{fmt(withShipping ? t.total : t.after)}</strong></div>
    </>
  );
}

/* ---------- Lettre d'information ---------- */
export function NewsForm({ id }) {
  const [mail, setMail] = useState('');
  const [state, setState] = useState({ kind: '', msg: '' });
  const [busy, setBusy] = useState(false);
  const input = useRef(null);
  const submit = async (e) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail.trim())) { setState({ kind: 'err', msg: 'Vérifiez l\'adresse e-mail : il manque peut-être le @ ou le point.' }); input.current?.focus(); return; }
    setBusy(true);
    try {
      await backend.subscribe(mail);
      setMail('');
      setState({ kind: 'ok', msg: 'Merci, votre inscription est enregistrée.' });
    } catch (ex) { setState({ kind: 'err', msg: ex.message || 'Inscription impossible. Réessayez dans un instant.' }); }
    setBusy(false);
  };
  return (
    <form className="news" onSubmit={submit} noValidate>
      <label className="sr-only" htmlFor={id}>Adresse e-mail</label>
      <div className="news-form">
        <input ref={input} id={id} type="email" placeholder="Votre adresse e-mail" autoComplete="email" value={mail} aria-invalid={state.kind === 'err'} aria-describedby={id + '-msg'}
          onChange={(e) => { setMail(e.target.value); setState({ kind: '', msg: '' }); }} />
        <button type="submit" disabled={busy}>S'inscrire</button>
      </div>
      <p className={'news__msg' + (state.kind === 'err' ? ' is-err' : '')} id={id + '-msg'} role="status">{state.msg}</p>
    </form>
  );
}
