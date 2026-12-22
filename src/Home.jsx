import { useEffect, useRef, useState } from 'react';
import { CATS, FEATURE, fmt, FREE_SHIP, plural, RETURN_DAYS, SLIDES } from './data.js';
import { inCat, onSale, sizesOf, stockOf } from './lib/shop.js';
import { BASE, Link } from './router.jsx';
import { useCatalog } from './store.jsx';
import { useTitle } from './title.js';
import { CardSkeletons, Icon, LoadError, NewsForm, ProductCard } from './ui.jsx';
import GlassSurface from './GlassSurface.jsx';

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

// Bouton en verre du carrousel, plus compact sur téléphone
function GlassButton({ to, width, className = '', children }) {
  const phone = useMedia('(max-width: 640px)');
  return (
    <Link className={'glass-btn ' + className} to={to}>
      <GlassSurface width={phone ? 'auto' : width} height={phone ? 50 : 68} borderRadius={phone ? 25 : 34} distortionScale={-180} displace={0.5} backgroundOpacity={0.1}>
        <span className="glass-btn__label">{children}</span>
      </GlassSurface>
    </Link>
  );
}
const Cut = ({ name, eager, sizes = '(max-width: 640px) 96vw, 58vw' }) => (
  <img src={`${BASE}img/${name}.webp`} srcSet={`${BASE}img/${name}-s.webp 620w, ${BASE}img/${name}.webp 1107w`} sizes={sizes}
    alt="" width="1107" height="863" loading={eager ? 'eager' : 'lazy'} decoding="async" fetchPriority={eager ? 'high' : undefined} />
);

/* ================= Carrousel ================= */
function HeroSlider() {
  const { byId } = useCatalog();
  const calm = useMedia('(prefers-reduced-motion: reduce)');
  const [i, setI] = useState(0);
  const [from, setFrom] = useState(null);     // diapositive qui s'en va
  const [seen, setSeen] = useState([0]);       // on ne charge une photo que lorsqu'elle va servir
  const [hold, setHold] = useState(false);     // souris ou clavier dessus
  const [stopped, setStopped] = useState(calm);
  const startX = useRef(null);
  const n = SLIDES.length;

  const goTo = (k) => { if (k !== i) { setFrom(i); setI(k); } };
  const next = () => goTo((i + 1) % n);
  const prev = () => goTo((i - 1 + n) % n);
  useEffect(() => { const t = setTimeout(() => setSeen((s) => [...new Set([...s, i, (i + 1) % n, (i - 1 + n) % n])]), 1200); return () => clearTimeout(t); }, [i, n]);

  const s = SLIDES[i];
  const p = byId(s.product);
  const live = p && p.active !== false ? p : null;

  return (
    <section className={'hero' + (hold || stopped ? ' is-paused' : '')} aria-roledescription="carrousel" aria-label="À la une"
      onPointerEnter={(e) => e.pointerType === 'mouse' && setHold(true)} onPointerLeave={(e) => e.pointerType === 'mouse' && setHold(false)}
      onFocus={() => setHold(true)} onBlur={() => setHold(false)}
      onTouchStart={(e) => { startX.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => {
        const dx = startX.current == null ? 0 : e.changedTouches[0].clientX - startX.current;
        if (Math.abs(dx) > 45) (dx < 0 ? next : prev)();
        startX.current = null;
      }}
      onKeyDown={(e) => { if (e.key === 'ArrowRight') next(); if (e.key === 'ArrowLeft') prev(); }}>

      {SLIDES.map((x, k) => (
        <div key={x.product} className={'slide' + (k === i ? ' is-active' : k === from ? ' is-prev' : '')} style={{ '--from': x.from, '--to': x.to, '--glow': x.glow }} aria-hidden="true">
          <div className="marquee"><div className="marquee__track">{Array.from({ length: 8 }, (_, j) => <span key={j}>{x.word}</span>)}</div></div>
          <div className="slide__shoe">{(seen.includes(k) || k === i) && <Cut name={x.cut} eager={k === 0} />}</div>
        </div>
      ))}

      <div className="container hero__content">
        <div className="hero__texts" aria-live={stopped ? 'polite' : 'off'}>
          {SLIDES.map((x, k) => {
            const q = byId(x.product);
            const T = k === 0 ? 'h1' : 'h2';
            return (
              <div key={x.product} className={'hero__text' + (k === i ? ' is-on' : '')} aria-hidden={k !== i}>
                <span className="tag">{x.tag}</span>
                <T>{x.title}</T>
                <p>{x.text}</p>
                {q && <div className="hero__price">{fmt(q.price)}{onSale(q) && <s>{fmt(q.compareAt)}</s>}</div>}
              </div>
            );
          })}
        </div>
        <div className="hero__cta">
          <GlassButton width={250} to={live ? `/produit/${live.id}` : '/boutique'}>Voir la paire <Icon name="arrow" size={18} /></GlassButton>
          <GlassButton width={250} className="glass-btn--more" to="/boutique">Toute la collection</GlassButton>
        </div>
      </div>

      <div className="container hero__nav">
        <button type="button" className="hero__pause" onClick={() => setStopped((v) => !v)} aria-label={stopped ? 'Reprendre le défilement' : 'Arrêter le défilement'}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{stopped ? <path d="M7 4.5v15l12-7.5z" /> : <path d="M6 5h4v14H6zM14 5h4v14h-4z" />}</svg>
        </button>
        <div className="hero__bars">
          {SLIDES.map((x, k) => (
            <button type="button" key={x.product} className={'bar' + (k === i ? ' is-on' : k < i ? ' is-done' : '')} onClick={() => goTo(k)} aria-label={`Voir ${x.title}`} aria-current={k === i}>
              <span onAnimationEnd={k === i ? next : undefined} />
            </button>
          ))}
        </div>
        <div className="hero__arrows">
          {[['left', prev, 'Précédent'], ['chevron', next, 'Suivant']].map(([ic, f, label]) => (
            <button type="button" key={ic} onClick={f} aria-label={label}>
              <GlassSurface width={46} height={46} borderRadius={23} distortionScale={-180} displace={0.5} backgroundOpacity={0.1}><Icon name={ic} /></GlassSurface>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

const ASSURE = [
  ['truck', 'Livraison offerte', `Dès ${FREE_SHIP} € d'achat`],
  ['refresh', 'Retours gratuits', `Pendant ${RETURN_DAYS} jours`],
  ['box', 'Expédition sous 48 h', 'Colis suivi jusqu\'à chez vous'],
  ['ruler', 'Aide à la pointure', 'En mesurant votre pied']
];
const TILES = [
  { cat: 'homme', cut: 'hero-parvis-marine', from: '#cfd9ee', to: '#a9b9da' },
  { cat: 'femme', cut: 'hero-parvis-rose-the', from: '#f8e1e3', to: '#ecc0c6' }
];
const BEAMS = [
  ['8%', '-30deg', '9deg', '7s', '0s'], ['20%', '-14deg', '10deg', '8.5s', '-3s'],
  ['52%', '-4deg', '11deg', '9s', '-1.5s'], ['66%', '6deg', '11deg', '10s', '-5s'],
  ['88%', '18deg', '10deg', '8s', '-2s'], ['96%', '32deg', '9deg', '7.5s', '-4.5s']
];

export default function Home() {
  useTitle('', 'Baskets basses, montantes et running pour homme et femme. Stock par pointure en direct, livraison offerte dès 100 €, retours gratuits pendant 30 jours.');
  const { products, byId, ready, error } = useCatalog();
  const news = products.filter((p) => p.isNew).slice(0, 4);
  const rest = products.filter((p) => !news.includes(p)).slice(0, 8);
  const star = byId(FEATURE.product);
  const sizes = [...new Set(products.flatMap((p) => sizesOf(p).filter((s) => stockOf(p, s) > 0)))].sort((a, b) => a - b);
  if (error && !ready) return <div className="container"><LoadError /></div>;

  return (
    <>
      <HeroSlider />

      <section className="container assure" aria-label="Nos garanties">
        {ASSURE.map(([ic, t, d]) => <div key={t}><Icon name={ic} size={24} /><p><strong>{t}</strong>{d}</p></div>)}
      </section>

      {sizes.length > 0 && (
        <section className="container pick">
          <h2>Quelle est votre pointure ?</h2>
          <p>On ne vous montre que les paires en stock à votre taille.</p>
          <div className="pick__list">{sizes.map((s) => <Link key={s} to={`/boutique?pointure=${s}`} aria-label={`Voir les paires en ${s}`}>{s}</Link>)}</div>
        </section>
      )}

      <section className="container section cats" aria-label="Homme et femme">
        {TILES.map((t) => {
          const n = products.filter((p) => inCat(p, t.cat)).length;
          return (
            <Link key={t.cat} className="cat" to={`/boutique?cat=${t.cat}`} style={{ '--from': t.from, '--to': t.to }}>
              <Cut name={t.cut} sizes="(max-width: 900px) 80vw, 40vw" />
              <span className="cat__label"><strong>{CATS[t.cat]}</strong><span>{ready ? plural(n, 'modèle', 'modèles') : ' '}</span></span>
              <span className="cat__go"><Icon name="arrow" /></span>
            </Link>
          );
        })}
      </section>

      {(!ready || news.length > 0) && (
        <section className="container section">
          <div className="section__head"><h2>Les nouveautés</h2><Link className="link" to="/boutique?tri=new">Tout voir <Icon name="arrow" size={16} /></Link></div>
          <div className="grid">{ready ? news.map((p) => <ProductCard key={p.id} p={p} />) : <CardSkeletons n={4} />}</div>
        </section>
      )}

      {star && star.active !== false && (
        <section className="container section">
          <div className="feature">
            <div className="feature__lights" aria-hidden="true">
              {BEAMS.map(([x, a, sw, t, d]) => <i key={x} className="beam" style={{ '--x': x, '--a': a, '--s': sw, '--t': t, '--d': d }} />)}
            </div>
            <div className="feature__shoe" aria-hidden="true"><Cut name={FEATURE.cut} /></div>
            <div className="feature__txt">
              <h2>{star.name}, sous les projecteurs.</h2>
              <p>Cuir noir, bande blanche, cheville tenue. Elle va avec tout et ne passe jamais inaperçue.</p>
              <div className="feature__row">
                <Link className="btn btn--light" to={`/produit/${star.id}`}>Voir la paire <Icon name="arrow" size={18} /></Link>
                <span>{fmt(star.price)}</span>
              </div>
            </div>
          </div>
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
