import { useEffect, useRef, useState } from 'react';
import { BRANDS, CAT_THUMBS, CATS, fmt, FREE_SHIP, HOME, plural, RETURN_DAYS } from './data.js';
import { inCat, onSale } from './lib/shop.js';
import { BASE, Link } from './router.jsx';
import { useCatalog } from './store.jsx';
import { useTitle } from './title.js';
import { CardSkeletons, Icon, LoadError, NewsForm, Photo, ProductCard } from './ui.jsx';

const media = (q) => window.matchMedia(q).matches;
function useMedia(query) {
  const [on, setOn] = useState(() => media(query));
  useEffect(() => {
    const mq = window.matchMedia(query);
    const f = () => setOn(mq.matches);
    mq.addEventListener('change', f);
    return () => mq.removeEventListener('change', f);
  }, [query]);
  return on;
}

/* Vrai quand l'élément est hors de l'écran : on y arrête les animations */
function useAway(ref) {
  const [away, setAway] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const io = new IntersectionObserver(([e]) => setAway(!e.isIntersecting));
    io.observe(ref.current);
    return () => io.disconnect();
  }, [ref]);
  return away;
}

const LOCAL = '(max-width: 640px) 96vw, 58vw';
// Photo détourée du site, photo détourée ajoutée dans l'admin (fs:…) ou, à défaut, photo de la fiche dans un cadre
function Cut({ slide, p, eager }) {
  if (!slide.cut || /^fs:/.test(slide.cut)) {
    const name = slide.cut || p?.images[0];
    return name ? <span className={slide.cut ? 'slide__cut' : 'slide__frame'}><Photo name={name} eager={eager} sizes={LOCAL} /></span> : null;
  }
  return <img src={`${BASE}img/${slide.cut}.webp`} srcSet={`${BASE}img/${slide.cut}-s.webp 620w, ${BASE}img/${slide.cut}.webp 1107w`} sizes={LOCAL}
    alt="" width="1107" height="863" loading={eager ? 'eager' : 'lazy'} decoding="async" fetchPriority={eager ? 'high' : undefined} />;
}

/* ================= Carrousel ================= */
function HeroSlider({ slides }) {
  const { byId } = useCatalog();
  const calm = useMedia('(prefers-reduced-motion: reduce)');
  const [i, setI] = useState(0);
  const [from, setFrom] = useState(null);     // diapositive qui s'en va
  const [seen, setSeen] = useState([0]);       // on ne charge une photo que lorsqu'elle va servir
  const [hold, setHold] = useState(false);     // souris ou clavier dessus
  const [stopped, setStopped] = useState(calm);
  const box = useRef(null);
  const away = useAway(box);
  const startX = useRef(null);
  const n = slides.length;

  const goTo = (k) => { if (k !== i) { setFrom(i); setI(k); } };
  const next = () => goTo((i + 1) % n);
  const prev = () => goTo((i - 1 + n) % n);
  useEffect(() => { const t = setTimeout(() => setSeen((s) => [...new Set([...s, i, (i + 1) % n, (i - 1 + n) % n])]), 1200); return () => clearTimeout(t); }, [i, n]);

  const s = slides[i];
  const p = byId(s.product);
  const live = p && p.active !== false ? p : null;

  return (
    <section ref={box} className={'hero' + (hold || stopped || away ? ' is-paused' : '') + (n > 1 ? '' : ' hero--solo')} aria-roledescription="carrousel" aria-label="À la une"
      onPointerEnter={(e) => e.pointerType === 'mouse' && setHold(true)} onPointerLeave={(e) => e.pointerType === 'mouse' && setHold(false)}
      onFocus={() => setHold(true)} onBlur={() => setHold(false)}
      onTouchStart={(e) => { startX.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => {
        const dx = startX.current == null ? 0 : e.changedTouches[0].clientX - startX.current;
        if (Math.abs(dx) > 45) (dx < 0 ? next : prev)();
        startX.current = null;
      }}
      onKeyDown={(e) => { if (e.key === 'ArrowRight') next(); if (e.key === 'ArrowLeft') prev(); }}>

      {slides.map((x, k) => (
        <div key={k} className={'slide' + (k === i ? ' is-active' : k === from ? ' is-prev' : '')} style={{ '--from': x.from, '--to': x.to, '--glow': x.glow }} aria-hidden="true">
          <div className={'slide__word' + (x.word.length > 7 ? ' slide__word--long' : '')}>{x.word}</div>
          <div className="slide__shoe">{(seen.includes(k) || k === i) && <Cut slide={x} p={byId(x.product)} eager={k === 0} />}</div>
        </div>
      ))}

      <div className="container hero__content">
        <div className="hero__texts" aria-live={stopped ? 'polite' : 'off'}>
          {slides.map((x, k) => {
            const q = byId(x.product);
            const T = k === 0 ? 'h1' : 'h2';
            return (
              <div key={k} className={'hero__text' + (k === i ? ' is-on' : '')} aria-hidden={k !== i}>
                <span className="tag">{x.tag}</span>
                <T>{x.title}</T>
                <p>{x.text}</p>
                {q && <div className="hero__price">{fmt(q.price)}{onSale(q) && <s>{fmt(q.compareAt)}</s>}</div>}
              </div>
            );
          })}
        </div>
        <div className="hero__cta">
          <Link className="glass glass-btn" to={live ? `/produit/${live.id}` : '/boutique'}>Voir la paire <Icon name="arrow" size={18} /></Link>
          <Link className="glass glass-btn" to="/boutique">Toute la collection</Link>
        </div>
      </div>

      {n > 1 && <div className="container hero__nav">
        <button type="button" className="hero__pause" onClick={() => setStopped((v) => !v)} aria-label={stopped ? 'Reprendre le défilement' : 'Arrêter le défilement'}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{stopped ? <path d="M7 4.5v15l12-7.5z" /> : <path d="M6 5h4v14H6zM14 5h4v14h-4z" />}</svg>
        </button>
        <div className="hero__bars">
          {slides.map((x, k) => (
            <button type="button" key={k} className={'bar' + (k === i ? ' is-on' : k < i ? ' is-done' : '')} onClick={() => goTo(k)} aria-label={`Voir ${x.title}`} aria-current={k === i}>
              <span onAnimationEnd={k === i ? next : undefined} />
            </button>
          ))}
        </div>
        <div className="hero__arrows">
          {[['left', prev, 'Précédent'], ['chevron', next, 'Suivant']].map(([ic, f, label]) => (
            <button type="button" key={ic} className="glass" onClick={f} aria-label={label}><Icon name={ic} /></button>
          ))}
        </div>
      </div>}
    </section>
  );
}

const assure = () => [
  ['truck', 'Livraison offerte', `Dès ${FREE_SHIP} € d'achat`],
  ['refresh', 'Retours gratuits', `Pendant ${RETURN_DAYS} jours`],
  ['box', 'Expédition sous 48 h', 'Colis suivi jusqu\'à chez vous'],
  ['ruler', 'Aide à la pointure', 'En mesurant votre pied']
];
const TILES = [
  { key: 'homme', to: '/boutique?cat=homme', label: CATS.homme, has: (p) => inCat(p, 'homme') },
  { key: 'femme', to: '/boutique?cat=femme', label: CATS.femme, has: (p) => inCat(p, 'femme') },
  { key: 'enfant', to: '/boutique?cat=enfant', label: CATS.enfant, has: (p) => inCat(p, 'enfant') },
  { key: 'promotions', to: '/boutique?promo=1', label: 'Promotions', has: onSale }
];
const count = (n) => (n ? plural(n, 'modèle', 'modèles') : 'Bientôt');

/* Bande de logos : la liste est doublée pour que la boucle soit invisible */
function Brands() {
  const box = useRef(null);
  const away = useAway(box);
  if (!BRANDS.length) return null;
  const row = (copy) => (
    <ul className="brands__row" aria-hidden={copy || undefined}>
      {BRANDS.map(([file, name, w, h]) => <li key={file}><img src={`${BASE}img/marques/${file}.webp`} alt={copy ? '' : name} width={w} height={h} decoding="async" /></li>)}
    </ul>
  );
  return <section ref={box} className={'brands' + (away ? ' is-away' : '')} aria-label="Marques"><div className="brands__track">{row(false)}{row(true)}</div></section>;
}

/* Un gros plan ; à la souris, la paire entière apparaît */
function Closeup({ p, img, area }) {
  const [over, setOver] = useState(false);
  const [loaded, setLoaded] = useState(false);
  return (
    <Link className="closeup" style={{ '--area': area }} to={`/produit/${p.id}`} onPointerEnter={(e) => e.pointerType === 'mouse' && setOver(true)}>
      {!img || /^fs:/.test(img) ? <Photo name={img || p.images[0]} sizes="(max-width: 900px) 50vw, 600px" /> : <img src={`${BASE}img/${img}.webp`} alt="" loading="lazy" decoding="async" />}
      {over && <span className={'closeup__full' + (loaded ? ' is-ready' : '')} onLoadCapture={() => setLoaded(true)}><Photo name={p.images[0]} alt="" /></span>}
      <span className="closeup__tag"><strong>{p.name.replace(/^Nike /, '')}</strong><span>{fmt(p.price)}</span></span>
    </Link>
  );
}

export default function Home() {
  useTitle('', 'Baskets basses, montantes et running pour homme, femme et enfant. Stock par pointure en direct, livraison et retours suivis.');
  const { products, byId, ready, error } = useCatalog();
  const news = products.filter((p) => p.isNew).slice(0, 4);
  const rest = products.filter((p) => !news.includes(p)).slice(0, 8);
  const slides = HOME.slides.filter((x) => x.active !== false);
  const close = HOME.closeups.map((x) => ({ ...x, p: byId(x.product) })).filter((x) => x.p && x.p.active !== false && (x.img || x.p.images.length));
  if (error && !ready) return <div className="container"><LoadError /></div>;

  return (
    <>
      {slides.length > 0 && <HeroSlider key={slides.map((x) => x.product + x.cut + x.title).join()} slides={slides} />}
      <Brands />

      <section className="container assure" aria-label="Nos garanties">
        {assure().map(([ic, t, d]) => <div key={t}><Icon name={ic} size={24} /><p><strong>{t}</strong>{d}</p></div>)}
      </section>

      <nav className="container cats" aria-label="Catégories">
        {TILES.map((t) => (
          <Link key={t.key} className={`cat cat--${t.key}`} to={t.to}>
            {CAT_THUMBS[t.key] && <img src={`${BASE}img/${CAT_THUMBS[t.key]}`} alt="" decoding="async" />}
            <strong>{t.label}</strong>
            <span>{ready ? count(products.filter(t.has).length) : ' '}</span>
          </Link>
        ))}
      </nav>

      {(!ready || news.length > 0) && (
        <section className="container section">
          <div className="section__head"><h2>Les nouveautés</h2><Link className="link" to="/boutique?tri=new">Tout voir <Icon name="arrow" size={16} /></Link></div>
          <div className={'grid' + (ready && news.length < 5 ? ['', ' grid--solo', ' grid--2', ' grid--3', ' grid--4'][news.length] : '')}>{ready ? news.map((p) => <ProductCard key={p.id} p={p} />) : <CardSkeletons n={4} />}</div>
        </section>
      )}

      {close.length > 1 && (
        <section className="container section">
          <div className="section__head"><h2>De tout près</h2></div>
          <div className={'mosaic' + (close.length < 6 ? ' mosaic--even' : '')}>{close.map((x, i) => <Closeup key={x.product} {...x} area={'abcdef'[i]} />)}</div>
        </section>
      )}

      {(!ready || rest.length > 0) && (
        <section className="container section">
          <div className="section__head"><h2>La collection</h2><Link className="link" to="/boutique">Ouvrir la boutique <Icon name="arrow" size={16} /></Link></div>
          <div className="grid">{ready ? rest.map((p) => <ProductCard key={p.id} p={p} />) : <CardSkeletons n={8} />}</div>
        </section>
      )}

      <section className="container section">
        <div className="newsletter">
          <div><h2>Les nouvelles paires, en avant-première.</h2><p>Une lettre par mois avec les nouvelles paires et les promotions. Désinscription sur simple demande.</p></div>
          <NewsForm id="news-home" />
        </div>
      </section>
    </>
  );
}
