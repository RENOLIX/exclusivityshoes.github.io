import { useEffect, useMemo, useRef, useState } from 'react';
import { CATS, FAMILIES, plural, STYLES } from './data.js';
import { applyFilters, countFilters, onSale, readFilters, sizesOf, slug, stockOf, writeFilters } from './lib/shop.js';
import { go, Link } from './router.jsx';
import { useCatalog, useStore } from './store.jsx';
import { useTitle } from './title.js';
import { CardSkeletons, Icon, LoadError, ProductCard, useTrap } from './ui.jsx';

const toggle = (list, v) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

function Filters({ f, set, products }) {
  // Seulement les choix qui existent vraiment au catalogue
  const sizes = [...new Set(products.flatMap((p) => sizesOf(p).filter((s) => stockOf(p, s) > 0)).concat(f.sizes))].sort((a, b) => a - b);
  const styles = [...new Set([...STYLES, ...products.map((p) => p.style)])].filter((s) => s && products.some((p) => p.style === s));
  const colors = [...new Set([...Object.keys(FAMILIES), ...products.map((p) => p.family)])].filter((c) => c && products.some((p) => p.family === c));
  if (!products.length) return null;
  return (
    <div className="filters">
      <fieldset><legend>Pointure en stock</legend>
        <div className="filters__sizes">{sizes.map((s) => (
          <button type="button" key={s} className={'pick-size' + (f.sizes.includes(s) ? ' is-on' : '')} aria-pressed={f.sizes.includes(s)} onClick={() => set({ sizes: toggle(f.sizes, s).sort() })}>{s}</button>
        ))}</div>
      </fieldset>
      <fieldset><legend>Style</legend>
        <div className="filters__row">{styles.map((s) => (
          <button type="button" key={s} className={'chip' + (f.styles.includes(slug(s)) ? ' is-on' : '')} aria-pressed={f.styles.includes(slug(s))} onClick={() => set({ styles: toggle(f.styles, slug(s)) })}>{s}</button>
        ))}</div>
      </fieldset>
      <fieldset><legend>Couleur</legend>
        <div className="filters__row">{colors.map((c) => (
          <button type="button" key={c} className={'chip chip--color' + (f.colors.includes(slug(c)) ? ' is-on' : '')} aria-pressed={f.colors.includes(slug(c))} onClick={() => set({ colors: toggle(f.colors, slug(c)) })}>
            <i style={{ background: FAMILIES[c] || '#cfd5de' }} aria-hidden="true" />{c}</button>
        ))}</div>
      </fieldset>
      {(products.some(onSale) || f.sale) && (
        <label className="check"><input type="checkbox" checked={f.sale} onChange={(e) => set({ sale: e.target.checked })} />En promotion seulement</label>
      )}
    </div>
  );
}

export default function Shop({ params }) {
  const { products, ready, error } = useCatalog();
  const { layer, setLayer } = useStore();
  const f = useMemo(() => readFilters(params), [params]);
  const set = (more) => go(writeFilters({ ...f, ...more }), { replace: true, keepScroll: true });
  const list = useMemo(() => applyFilters(products, f), [products, f]);
  const inCatalog = useMemo(() => applyFilters(products, readFilters({ cat: params.cat })), [products, params.cat]);
  const promo = f.sale && f.cat === 'tous'; // rayon Promotions : ce n'est pas un filtre en plus
  const active = countFilters({ ...f, sale: promo ? false : f.sale });

  // Recherche : l'adresse suit la saisie avec un léger délai
  const [q, setQ] = useState(f.q);
  const input = useRef(null);
  const typed = useRef(f.q);
  useEffect(() => { if (f.q !== typed.current) { typed.current = f.q; setQ(f.q); } }, [f.q]);
  useEffect(() => {
    if (q === typed.current) return undefined;
    const t = setTimeout(() => { typed.current = q; set({ q }); }, 220);
    return () => clearTimeout(t);
  });
  useEffect(() => { if (params.focus) input.current?.focus(); }, [params.focus]);

  const panel = useRef(null);
  const open = layer === 'filters';
  useTrap(open, panel);

  const title = promo ? 'Promotions' : f.cat === 'tous' ? 'Toutes les baskets' : `Baskets ${CATS[f.cat].toLowerCase()}`;
  useTitle(title, `${title} : filtrez par pointure en stock, style et couleur. Livraison offerte dès 100 €.`);
  // Rayon encore vide, sans filtre ni recherche : rien à « effacer »
  const bare = !f.q && active === 0;
  const soon = ready && bare && !list.length;
  const clear = () => { typed.current = ''; setQ(''); go(writeFilters({ ...readFilters({ cat: params.cat }), sale: promo }), { replace: true, keepScroll: true }); };

  return (
    <div className="container shop">
      <div className="page-head"><h1>{title}</h1></div>
      <div className="toolbar">
        <nav className="chips" aria-label="Catégories">
          {[['tous', 'Toutes'], ['homme', 'Homme'], ['femme', 'Femme'], ['enfant', 'Enfant'], ['promo', 'Promotions']].map(([c, label]) => {
            const on = c === (promo ? 'promo' : f.cat);
            const to = c === 'promo' ? { ...f, cat: 'tous', sale: true } : { ...f, cat: c, sale: promo ? false : f.sale };
            return <Link key={c} className={'chip' + (on ? ' is-on' : '')} aria-current={on ? 'page' : undefined} to={writeFilters(to)}>{label}</Link>;
          })}
        </nav>
        <div className="toolbar__right">
          <label className="search"><Icon name="search" size={18} /><span className="sr-only">Rechercher une basket</span>
            <input ref={input} type="search" placeholder="Modèle, couleur, style" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <button type="button" className="btn btn--ghost btn--sm shop__open" onClick={() => setLayer('filters')} aria-expanded={open}><Icon name="sliders" size={18} />Filtrer{active > 0 && <b>{active}</b>}</button>
          <label className="shop__sort"><span className="sr-only">Trier par</span>
            <select className="select" value={f.sort} onChange={(e) => set({ sort: e.target.value })}>
              <option value="choix">Notre sélection</option>
              <option value="new">Nouveautés d'abord</option>
              <option value="asc">Prix croissant</option>
              <option value="desc">Prix décroissant</option>
            </select>
          </label>
        </div>
      </div>

      <div className={'shop__cols' + (soon ? ' is-bare' : '')}>
        {!soon && <aside className={'shop__filters' + (open ? ' is-open' : '')} aria-label="Filtres" ref={panel}>
          <div className="shop__filters-head"><h2>Filtrer</h2><button type="button" className="icon-btn" onClick={() => setLayer(null)} aria-label="Fermer les filtres"><Icon name="x" /></button></div>
          <Filters f={f} set={set} products={inCatalog} />
          <div className="shop__filters-foot"><button type="button" className="btn btn--primary btn--block" onClick={() => setLayer(null)}>Voir {plural(list.length, 'paire', 'paires')}</button></div>
        </aside>}
        <div>
          <div className="count">
            <span role="status" className={soon ? 'sr-only' : undefined}>{ready ? plural(list.length, 'modèle', 'modèles') : 'Chargement…'}</span>
            {!bare && <button type="button" onClick={clear}>Effacer les filtres</button>}
          </div>
          {error && !ready ? <LoadError /> : (
            <div className="grid grid--3">
              {!ready ? <CardSkeletons n={9} /> : list.length ? list.map((p, k) => <ProductCard key={p.id} p={p} eager={k < 3} heading="h2" />) : bare ? (
                <div className="empty">
                  <Icon name="box" size={36} /><h2>{promo ? 'Pas de promotion en ce moment' : 'Les premières paires arrivent bientôt'}</h2>
                  <p>En attendant, découvrez les baskets déjà en boutique.</p>
                  <Link className="btn btn--primary" to="/boutique">Voir toutes les baskets</Link>
                </div>
              ) : (
                <div className="empty">
                  <Icon name="search" size={36} /><h2>Aucune paire ne correspond</h2>
                  <p>Essayez la pointure voisine, une autre couleur, ou effacez les filtres.</p>
                  <button type="button" className="btn btn--primary" onClick={clear}>Effacer les filtres</button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
