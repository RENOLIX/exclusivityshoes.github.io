import { useEffect, useRef, useState } from 'react';
import { CATS, fmt, FREE_SHIP, NO_PHOTO, RETURN_DAYS, SHIPPING, SHOP } from './data.js';
import { discountPct, inCat, maxQty, onSale, sizesOf, slug, soldOut, stockOf } from './lib/shop.js';
import { go, Link } from './router.jsx';
import { useCatalog, useStore } from './store.jsx';
import { useTitle } from './title.js';
import { FavButton, Icon, isUrl, LoadError, Photo, ProductCard, Swatch } from './ui.jsx';
import { NotFound } from './pages.jsx';

function Gallery({ p }) {
  const [k, setK] = useState(0);
  const [zoom, setZoom] = useState(null);
  const x0 = useRef(null);
  const n = p.images.length;
  const go2 = (d) => setK((v) => (v + d + n) % n);
  const move = (e) => {
    if (e.pointerType !== 'mouse') return;
    const r = e.currentTarget.getBoundingClientRect();
    setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
  };
  return (
    <div className="pdp__media">
      <div className={'pdp__stage' + (zoom ? ' is-zoom' : '')} onPointerMove={move} onPointerLeave={() => setZoom(null)}
        onTouchStart={(e) => { x0.current = e.touches[0].clientX; }}
        onTouchEnd={(e) => { const dx = e.changedTouches[0].clientX - (x0.current ?? e.changedTouches[0].clientX); if (n > 1 && Math.abs(dx) > 40) go2(dx < 0 ? 1 : -1); x0.current = null; }}>
        <FavButton p={p} className="card__fav" />
        <div className="pdp__zoom" style={zoom ? { transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}>
          <Photo key={p.images[k]} name={p.images[k]} alt={p.images[k] === NO_PHOTO ? `${p.name}, photo à venir` : `${p.name}, photo ${k + 1} sur ${n}`} eager sizes="(max-width: 900px) 100vw, 640px" />
        </div>
      </div>
      {n > 1 && (
        <div className="pdp__views" role="group" aria-label="Photos de la paire">
          {p.images.map((img, i) => (
            <button key={img + i} type="button" className={'pdp__view' + (i === k ? ' is-on' : '')} aria-pressed={i === k} aria-label={`Voir la photo ${i + 1}`} onClick={() => setK(i)}><Photo name={img} alt="" sizes="96px" /></button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Product({ id }) {
  const { ready, error, byId, products } = useCatalog();
  const { add, setLayer } = useStore();
  const found = byId(id);
  const p = found && found.active !== false ? found : null;
  const [size, setSize] = useState(null);
  const [qty, setQty] = useState(1);
  const [err, setErr] = useState('');
  const sizesRef = useRef(null);
  const buyRef = useRef(null);
  const [bar, setBar] = useState(false); // barre d'achat collée en bas sur téléphone
  useTitle(p ? p.name : ready ? 'Page introuvable' : 'Chargement', p ? `${p.name} à ${fmt(p.price)}. ${p.desc}` : undefined);

  useEffect(() => {
    if (!buyRef.current || !('IntersectionObserver' in window)) return undefined;
    const io = new IntersectionObserver(([e]) => setBar(!e.isIntersecting && e.boundingClientRect.top < 0));
    io.observe(buyRef.current);
    return () => io.disconnect();
  }, [p?.id]);

  // Fiche lisible par Google (prix, disponibilité)
  useEffect(() => {
    if (!p) return undefined;
    const s = document.createElement('script');
    s.type = 'application/ld+json';
    const abs = (n) => new URL(isUrl(n) ? n : `${import.meta.env.BASE_URL}img/${n}.webp`, window.location.origin).href;
    s.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'Product', name: p.name, description: p.desc, color: p.color || undefined, sku: p.id, image: p.images.filter((i) => i !== NO_PHOTO && !i.startsWith('data:')).map(abs),
      offers: { '@type': 'Offer', price: p.price.toFixed(2), priceCurrency: 'EUR', availability: `https://schema.org/${soldOut(p) ? 'OutOfStock' : 'InStock'}`, url: window.location.origin + window.location.pathname, seller: { '@type': 'Organization', name: SHOP.name } } }).replace(/</g, '\\u003c');
    document.head.append(s);
    return () => s.remove();
  }, [p]);

  if (error && !ready) return <div className="container"><LoadError /></div>;
  if (!ready) return <div className="container pdp" aria-busy="true"><div className="pdp__media skel"><div className="pdp__stage" /></div><div /></div>;
  if (!p) return <NotFound text="Cette paire n'existe pas ou n'est plus en vente." />;

  const sizes = sizesOf(p);
  const out = soldOut(p);
  const left = size ? stockOf(p, size) : null;
  const max = size ? maxQty(p, size) : 1;
  const colors = p.model ? products.filter((x) => slug(x.model || '') === slug(p.model)) : [];
  const kid = p.cat === 'enfant'; // enfant et adulte ne se mélangent pas dans les suggestions
  const related = products.filter((x) => x.id !== p.id && !soldOut(x) && (x.cat === 'enfant') === kid)
    .map((x) => [x, (x.style === p.style ? 2 : 0) + (x.cat === p.cat || inCat(x, p.cat) ? 1 : 0) - (colors.includes(x) ? 3 : 0)]).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([x]) => x);

  const buy = (then) => {
    if (!size) {
      setErr('Choisissez votre pointure pour continuer.');
      sizesRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      sizesRef.current?.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
      return;
    }
    if (add({ id: p.id, size, qty: Math.min(qty, max) })) then();
  };

  return (
    <div className="container">
      <nav className="crumbs" aria-label="Fil d'Ariane">
        <Link to="/">Accueil</Link><Icon name="chevron" size={14} />
        <Link to={p.cat === 'mixte' ? '/boutique' : `/boutique?cat=${p.cat}`}>{p.cat === 'mixte' ? 'Boutique' : CATS[p.cat]}</Link><Icon name="chevron" size={14} />
        <span aria-current="page">{p.name}</span>
      </nav>
      <div className="pdp">
        <Gallery key={p.id} p={p} />
        <div className="pdp__info">
          <h1>{p.name}</h1>
          <p className="pdp__sub">{CATS[p.cat]}{p.style ? `, ${p.style.toLowerCase()}` : ''}</p>
          <div className="pdp__price">
            <span>{fmt(p.price)}</span>
            {onSale(p) && <><s><span className="sr-only">au lieu de </span>{fmt(p.compareAt)}</s><span className="badge badge--sale">-{discountPct(p)} %</span></>}
          </div>
          <p className="pdp__desc">{p.desc}</p>

          {colors.length > 1 && (
            <div className="colors">
              <p className="field-head"><span>Coloris : {p.color}</span></p>
              <div className="colors__list">
                {colors.map((c) => (
                  <Link key={c.id} to={`/produit/${c.id}`} className={c.id === p.id ? 'is-on' : ''} aria-current={c.id === p.id ? 'true' : undefined} aria-label={c.color || c.name} title={c.color || c.name}><Swatch colors={c.swatch} size={34} /></Link>
                ))}
              </div>
            </div>
          )}

          <div className="field-head">
            <span id="lbl-size">Pointure{size ? ` : ${size}` : ''}</span>
            <button type="button" onClick={() => setLayer('sizes')}><Icon name="ruler" size={16} />Trouver ma pointure</button>
          </div>
          <div className="sizes" role="group" aria-labelledby="lbl-size" ref={sizesRef}>
            {sizes.map((s) => {
              const none = !stockOf(p, s);
              return (
                <button type="button" key={s} disabled={none} className={'size' + (s === size ? ' is-on' : '')} aria-pressed={s === size} aria-label={none ? `${s}, épuisé` : s}
                  onClick={() => { setSize(s); setErr(''); setQty((v) => Math.min(v, maxQty(p, s))); }}>{s}</button>
              );
            })}
          </div>
          <p className={'size-msg' + (err ? ' is-err' : '')} role="status">
            {err || (out ? 'Toutes les pointures sont épuisées pour le moment.' : left ? (left <= 2 ? (left === 1 ? `Dernière paire en ${size}.` : `Plus que ${left} paires en ${size}.`) : `En stock en ${size}, expédié sous 48 h.`) : '')}
          </p>

          <div className="buy" ref={buyRef}>
            <div className="qty" role="group" aria-label="Quantité">
              <button type="button" onClick={() => setQty((v) => Math.max(1, v - 1))} disabled={qty <= 1} aria-label="Une paire de moins"><Icon name="minus" size={18} /></button>
              <span aria-live="polite">{qty}</span>
              <button type="button" onClick={() => setQty((v) => Math.min(max, v + 1))} disabled={qty >= max} aria-label="Une paire de plus"><Icon name="plus" size={18} /></button>
            </div>
            <button type="button" className="btn btn--accent" disabled={out} onClick={() => buy(() => setLayer('cart'))}>
              <Icon name="bag" size={18} />{out ? 'Épuisé' : 'Ajouter au panier'}
            </button>
            {!out && <button type="button" className="btn btn--ghost" onClick={() => buy(() => go('/commande'))}>Commander maintenant</button>}
          </div>

          <ul className="perks">
            <li><Icon name="truck" />Livraison offerte dès {FREE_SHIP} € d'achat</li>
            <li><Icon name="refresh" />Retours gratuits pendant {RETURN_DAYS} jours</li>
          </ul>

          <div className="acc">
            <details>
              <summary>Livraison et retours<Icon name="down" size={18} /></summary>
              <ul>
                {Object.values(SHIPPING).map((m) => <li key={m.label}>{m.label} : {m.delay.charAt(0).toLowerCase() + m.delay.slice(1)}, {fmt(m.price)}{m.freeOver ? `, gratuit dès ${FREE_SHIP} €` : ''}</li>)}
                <li>Retour gratuit pendant {RETURN_DAYS} jours, paire non portée dans sa boîte</li>
              </ul>
            </details>
            <details>
              <summary>Entretien<Icon name="down" size={18} /></summary>
              <ul>
                <li>Retirez les lacets, puis dépoussiérez avec une brosse douce</li>
                <li>Nettoyez à l'eau tiède et au savon doux, sans machine</li>
                <li>Laissez sécher à l'air libre, loin d'un radiateur</li>
              </ul>
            </details>
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section className="section">
          <div className="section__head"><h2>Dans le même esprit</h2></div>
          <div className="grid">{related.map((x) => <ProductCard key={x.id} p={x} />)}</div>
        </section>
      )}

      {!out && (
        <div className={'buybar' + (bar ? ' is-on' : '')} inert={!bar}>
          <div><strong>{p.name}</strong><span>{fmt(p.price)}{size ? `, pointure ${size}` : ''}</span></div>
          <button type="button" className="btn btn--accent btn--sm" onClick={() => buy(() => setLayer('cart'))}>{size ? 'Ajouter' : 'Choisir'}</button>
        </div>
      )}
    </div>
  );
}
