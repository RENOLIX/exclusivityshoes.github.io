import { useEffect, useMemo, useRef, useState } from 'react';
import { fmt, plural } from '../data.js';
import { sizesOf, stockOf } from '../lib/shop.js';
import { Link } from '../router.jsx';
import { Photo } from '../ui.jsx';
import { at, counted, Empty, I, itemsOf, numFmt, StatusPill } from './parts.jsx';

const dayFmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
const PERIODS = [7, 14, 30];

/* ================= Tableau de bord ================= */
export default function Dashboard({ orders, catalog, openOrder }) {
  const [period, setPeriod] = useState(14);
  if (!orders) return <div className="adm-skel" />;
  const ok = orders.filter(counted);
  const revenue = ok.reduce((n, o) => n + o.total, 0);
  const todo = orders.filter((o) => o.status === 'nouvelle' || o.status === 'preparation').length;
  const start = new Date(); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - period + 1);
  const recent = ok.filter((o) => new Date(o.createdAt) >= start);
  const earned = recent.reduce((n, o) => n + o.total, 0);
  const unpaid = ok.filter((o) => !o.paid);

  const best = {};
  ok.forEach((o) => o.lines.forEach((l) => {
    best[l.id] = best[l.id] || { id: l.id, name: l.name, img: l.img, qty: 0, total: 0 };
    best[l.id].qty += l.qty; best[l.id].total += l.qty * l.unit;
  }));
  const top = Object.values(best).sort((a, b) => b.qty - a.qty).slice(0, 5);

  // Pointures à recommander : 2 paires ou moins, sur les fiches visibles
  const low = catalog.products.flatMap((p) => sizesOf(p).filter((x) => stockOf(p, x) <= 2).map((x) => ({ p, size: x, left: stockOf(p, x) })))
    .sort((a, b) => a.left - b.left);

  const tiles = [
    ['euro', "Chiffre d'affaires", fmt(earned), `${fmt(revenue)} depuis l'ouverture`],
    ['orders', 'Commandes', numFmt.format(recent.length), `${plural(recent.reduce((n, o) => n + itemsOf(o), 0), 'paire vendue', 'paires vendues')}`],
    ['basket', 'Panier moyen', fmt(recent.length ? earned / recent.length : 0), 'Par commande, livraison comprise'],
    ['clock', 'À traiter', numFmt.format(todo), unpaid.length ? `${plural(unpaid.length, 'commande à encaisser', 'commandes à encaisser')} : ${fmt(unpaid.reduce((n, o) => n + o.total, 0))}` : 'Nouvelles ou en préparation']
  ];

  return (
    <div className="adm-stack">
      <div className="adm-chips" role="group" aria-label="Période">
        {PERIODS.map((n) => <button key={n} type="button" aria-pressed={period === n} className={period === n ? 'is-on' : ''} onClick={() => setPeriod(n)}>{n} jours</button>)}
      </div>
      <section className="adm-tiles">
        {tiles.map(([ic, label, value, sub]) => (
          <div className="adm-tile" key={label}>
            <div className="adm-tile__label"><I n={ic} s={16} />{label}</div>
            <div className="adm-tile__value">{value}</div>
            <div className="adm-tile__sub">{sub}</div>
          </div>
        ))}
      </section>

      <section className="adm-card">
        <div className="adm-card__head"><h2>Ventes des {period} derniers jours</h2><span className="adm-muted">Hors commandes annulées</span></div>
        <SalesChart orders={ok} length={period} />
      </section>

      <div className="adm-cols">
        <section className="adm-card">
          <div className="adm-card__head"><h2>Dernières commandes</h2><Link className="adm-link" to="/admin/commandes">Tout voir <I n="arrow" s={15} /></Link></div>
          {orders.length === 0 ? (
            <Empty icon="orders" title="Aucune commande pour l'instant">Passez une commande sur la boutique : elle apparaîtra ici.</Empty>
          ) : (
            <ul className="adm-list">
              {orders.slice(0, 6).map((o) => (
                <li key={o.id}>
                  <div><button type="button" className="adm-open" onClick={() => openOrder(o.num)}>{o.num}</button><span className="adm-muted">{o.customer.prenom} {o.customer.nom} · {at(o.createdAt)}</span></div>
                  <div className="adm-list__end"><span className="adm-num">{fmt(o.total)}</span><StatusPill status={o.status} /></div>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="adm-card">
          <div className="adm-card__head"><h2>Meilleures ventes</h2><span className="adm-muted">{plural(catalog.all.length, 'paire', 'paires')} au catalogue</span></div>
          {top.length === 0 ? (
            <Empty icon="shoe" title="Pas encore de ventes" />
          ) : (
            <ul className="adm-list">
              {top.map((t, k) => (
                <li key={t.id}>
                  <div className="adm-list__prod"><span className="adm-rank">{k + 1}</span><span className="adm-thumb"><Photo name={catalog.byId(t.id)?.images[0] || t.img} sizes="60px" /></span><strong>{catalog.byId(t.id)?.name || t.name}</strong></div>
                  <div className="adm-list__end"><span className="adm-muted">{plural(t.qty, 'vendue', 'vendues')}</span><span className="adm-num">{fmt(t.total)}</span></div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="adm-card">
        <div className="adm-card__head"><h2>Stock à surveiller</h2><Link className="adm-link" to="/admin/produits">Gérer les produits <I n="arrow" s={15} /></Link></div>
        {low.length === 0 ? <Empty icon="box" title="Tout est en stock">Aucune pointure à moins de 3 paires.</Empty> : (
          <ul className="adm-low">
            {low.slice(0, 18).map(({ p, size, left }) => <li key={p.id + size} className={left ? '' : 'is-out'}><strong>{p.name}</strong><span>Pointure {size}</span><b>{left ? `Reste ${left}` : 'Épuisée'}</b></li>)}
          </ul>
        )}
        {low.length > 18 && <p className="adm-hint">Et {low.length - 18} autres pointures à 2 paires ou moins.</p>}
      </section>
    </div>
  );
}

/* Graphique : une barre par jour, chiffre d'affaires, info-bulle au survol */
function SalesChart({ orders, length }) {
  const [hover, setHover] = useState(null);
  // Le dessin prend la largeur réelle du bloc : les textes gardent leur taille sur téléphone
  const box = useRef(null);
  const [width, setWidth] = useState(720);
  useEffect(() => {
    const el = box.current;
    if (!el || !('ResizeObserver' in window)) return undefined;
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const days = useMemo(() => {
    const out = [];
    const today = new Date(); today.setHours(0, 0, 0, 0);
    for (let k = length - 1; k >= 0; k--) {
      const d = new Date(today); d.setDate(d.getDate() - k);
      out.push({ d, key: d.toDateString(), total: 0, count: 0 });
    }
    const map = new Map(out.map((x) => [x.key, x]));
    orders.forEach((o) => {
      const slot = map.get(new Date(o.createdAt).toDateString());
      if (slot) { slot.total += o.total; slot.count += 1; }
    });
    return out;
  }, [orders, length]);

  const W = Math.max(280, width), H = W < 520 ? 200 : 240, L = 56, R = 8, T = 12, B = 28;
  const pw = W - L - R, ph = H - T - B, base = T + ph;
  const peak = Math.max(...days.map((x) => x.total));
  const step = peak <= 0 ? 50 : [10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000].find((s) => s * 4 >= peak) || Math.ceil(peak / 4 / 1000) * 1000;
  const max = step * 4;
  const band = pw / days.length;
  const bw = Math.max(4, Math.min(26, band * 0.7));
  const every = Math.ceil(36 / band); // une date tous les 36 px au moins
  const y = (v) => base - (v / max) * ph;
  const bar = (x, top) => {
    const h = base - top; const r = Math.min(4, h, bw / 2);
    return `M${x},${base} V${top + r} Q${x},${top} ${x + r},${top} H${x + bw - r} Q${x + bw},${top} ${x + bw},${top + r} V${base} Z`;
  };
  const h = hover != null ? days[hover] : null;

  return (
    <div className="adm-chart" ref={box}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Chiffre d'affaires par jour sur les ${length} derniers jours (détail dans le tableau qui suit)`}>
        {[0, 1, 2, 3, 4].map((g) => (
          <g key={g}>
            <line x1={L} x2={W - R} y1={y(g * step)} y2={y(g * step)} className={g === 0 ? 'adm-chart__base' : 'adm-chart__grid'} />
            <text x={L - 10} y={y(g * step)} className="adm-chart__y" dominantBaseline="middle" textAnchor="end">{numFmt.format(g * step)} €</text>
          </g>
        ))}
        {days.map((x, k) => {
          const cx = L + band * k + band / 2;
          return (
            <g key={x.key}>
              {x.total > 0 && <path d={bar(cx - bw / 2, y(x.total))} className={'adm-chart__bar' + (hover === k ? ' is-on' : '')} />}
              {(days.length - 1 - k) % every === 0 && <text x={cx} y={H - 8} className="adm-chart__x" textAnchor="middle">{x.d.getDate()}/{x.d.getMonth() + 1}</text>}
              <rect x={L + band * k} y={T} width={band} height={ph} fill="transparent" onMouseEnter={() => setHover(k)} onMouseLeave={() => setHover(null)} />
            </g>
          );
        })}
      </svg>
      {h && (
        <div className="adm-tip" style={{ left: `${((L + band * hover + band / 2) / W) * 100}%`, top: `${(Math.min(y(h.total), base - 8) / H) * 100}%` }}>
          <div className="adm-tip__date">{dayFmt.format(h.d)}</div>
          <div className="adm-tip__val">{fmt(h.total)}</div>
          <div className="adm-muted">{h.count} commande{h.count > 1 ? 's' : ''}</div>
        </div>
      )}
      {peak <= 0 && <p className="adm-chart__empty">Aucune vente sur la période.</p>}
      {/* Tableau pour les lecteurs d'écran ; enveloppé dans un bloc car une table ne se réduit pas à 1 px */}
      <div className="sr-only"><table>
        <caption>Chiffre d'affaires par jour</caption>
        <thead><tr><th>Jour</th><th>Chiffre d'affaires</th><th>Commandes</th></tr></thead>
        <tbody>{days.map((x) => <tr key={x.key}><td>{dayFmt.format(x.d)}</td><td>{fmt(x.total)}</td><td>{x.count}</td></tr>)}</tbody>
      </table></div>
    </div>
  );
}
