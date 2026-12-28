import { useCallback, useEffect, useRef, useState } from 'react';
import { ALL_SIZES, CATS, discountPct, FAMILIES, fmt, onSale, plural, SIZE_RUN, STYLES } from '../data.js';
import { backend } from '../lib/backend.js';
import { norm, sizesOf, stockOf, totalStock } from '../lib/shop.js';
import { Link } from '../router.jsx';
import { Photo } from '../ui.jsx';
import { Confirm, dateOnly, Drawer, Empty, I, shrinkImage, toField, Toggle, toNumber } from './parts.jsx';

/* ================= Produits ================= */
const MAX_PHOTOS = 6;
const emptyStock = (cat) => Object.fromEntries(SIZE_RUN[cat].map((s) => [s, '0']));
const EMPTY_PRODUCT = { name: '', model: '', color: '', family: '', swatch: ['#f4f4f1', '#17181c'], cat: 'homme', style: STYLES[0], price: '', compareAt: '', desc: '', isNew: true, active: true, images: [] };

const STOCKS = { tous: 'Tous les stocks', epuise: 'Épuisées', faible: 'Stock faible', masque: 'Masquées', promo: 'En promotion' };
const inStock = { tous: () => true, epuise: (p) => totalStock(p) === 0, faible: (p) => sizesOf(p).some((s) => stockOf(p, s) <= 2), masque: (p) => p.active === false, promo: onSale };

export default function Products({ catalog, notify }) {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('tous');
  const [stock, setStock] = useState('tous');
  const smalls = useRef(new Map()); // petites tailles des photos pas encore enregistrées
  const [edit, setEdit] = useState(null);     // fiche en cours d'édition
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const closeEdit = useCallback(() => setEdit(null), []);
  if (!catalog.ready) return <div className="adm-skel" />;

  const list = catalog.all.filter((p) => (cat === 'tous' || p.cat === cat) && inStock[stock](p) && (!q || norm(`${p.name} ${p.model} ${p.color} ${p.style}`).includes(norm(q))));
  const models = [...new Set(catalog.all.map((p) => p.model).filter(Boolean))];
  const filtered = q || cat !== 'tous' || stock !== 'tous';
  const usedElsewhere = (name, id) => catalog.all.some((x) => x.id !== id && x.images?.includes(name));
  const own = (p) => (p.images || []).filter((n) => !usedElsewhere(n, p.id)); // photos à effacer avec la fiche
  const openEdit = (p, copy) => {
    setErrors({});
    setEdit(p
      ? { before: copy ? null : p, ...EMPTY_PRODUCT, ...p, swatch: p.swatch?.length === 2 ? p.swatch : EMPTY_PRODUCT.swatch, price: toField(p.price), compareAt: p.compareAt ? toField(p.compareAt) : '', stock: Object.fromEntries(sizesOf(p).map((s) => [s, String(stockOf(p, s))])), ...(copy ? { id: undefined, name: `${p.name} (copie)`, active: false } : {}) }
      : { ...EMPTY_PRODUCT, stock: emptyStock('homme') });
  };
  const set = (k, v) => setEdit((e) => ({ ...e, [k]: v }));
  // Nouvelle fiche sans quantité saisie : la grille suit la catégorie
  const setCategory = (v) => setEdit((e) => ({ ...e, cat: v, stock: !e.id && Object.values(e.stock).every((n) => !Number(n)) ? emptyStock(v) : e.stock }));
  const toggleSize = (s) => setEdit((e) => {
    const stock = { ...e.stock };
    if (s in stock) delete stock[s]; else stock[s] = '0';
    return { ...e, stock };
  });

  const save = async (e) => {
    e.preventDefault();
    const price = toNumber(edit.price);
    const compareAt = String(edit.compareAt).trim() ? toNumber(edit.compareAt) : null;
    const errs = {};
    if (!edit.name.trim()) errs.name = 'Le nom est obligatoire.';
    if (!(price > 0)) errs.price = 'Indiquez un prix supérieur à 0.';
    if (compareAt != null && !(compareAt > price)) errs.compareAt = 'Le prix barré doit être plus élevé que le prix.';
    if (!Object.keys(edit.stock).length) errs.stock = 'Ajoutez au moins une pointure.';
    if (!edit.images.length) errs.images = 'Ajoutez au moins une photo.';
    setErrors(errs);
    if (Object.keys(errs).length) {
      requestAnimationFrame(() => document.querySelector('#adm-product .adm-error')?.scrollIntoView({ block: 'center', behavior: 'smooth' }));
      return;
    }
    setBusy(true);
    try {
      const images = [];
      for (const n of edit.images) images.push(n.startsWith('data:') ? await backend.savePhoto({ large: n, small: smalls.current.get(n) || n }) : n);
      const { before, lastOrder: _, ...fields } = edit;
      const out = { ...fields, images, position: edit.position ?? Math.min(0, ...catalog.all.map((p) => p.position ?? 0)) - 1, name: edit.name.trim(), model: edit.model.trim(), color: edit.color.trim(), desc: edit.desc.trim(), price,
        stock: Object.fromEntries(Object.entries(edit.stock).map(([s, n]) => [s, Math.max(0, parseInt(n, 10) || 0)])) };
      if (compareAt) out.compareAt = compareAt; else delete out.compareAt;
      if (!out.id) delete out.id;
      await backend.saveProduct(out, before && { ...before, images: own(before) });
      await catalog.reload();
      notify(edit.id ? 'Paire enregistrée.' : 'Paire ajoutée au catalogue.');
      setEdit(null);
    } catch (ex) { notify(ex.message || 'Enregistrement impossible.'); }
    setBusy(false);
  };
  const toggleActive = async (p, active) => {
    try { await backend.patchProduct(p.id, { active }); await catalog.reload(); notify(active ? `${p.name} : visible en boutique.` : `${p.name} : masquée de la boutique.`); }
    catch (ex) { notify(ex.message); }
  };
  const move = async (i, d) => {
    const ids = catalog.all.map((p) => p.id);
    [ids[i], ids[i + d]] = [ids[i + d], ids[i]];
    setBusy(true);
    try { await backend.sortProducts(ids); await catalog.reload(); } catch (ex) { notify(ex.message); }
    setBusy(false);
  };
  const remove = async () => {
    setBusy(true);
    try { await backend.deleteProduct({ id: toDelete.id, images: own(catalog.byId(toDelete.id) || toDelete) }); await catalog.reload(); notify('Paire supprimée.'); setToDelete(null); setEdit(null); }
    catch (ex) { notify(ex.message); }
    setBusy(false);
  };
  const addPhotos = async (files) => {
    const room = MAX_PHOTOS - edit.images.length;
    const picked = [...files].slice(0, room);
    const done = [], bad = [];
    for (const f of picked) { try { const { large, small } = await shrinkImage(f); smalls.current.set(large, small); done.push(large); } catch { bad.push(f.name); } }
    setEdit((e) => (e ? { ...e, images: [...e.images, ...done].slice(0, MAX_PHOTOS) } : e));
    setErrors((x) => ({ ...x, images: bad.length ? `Image illisible : ${bad.join(', ')}. Essayez en JPEG ou en PNG.`
      : files.length > room ? `${MAX_PHOTOS} photos au maximum : les premières ont été gardées.` : undefined }));
  };
  const movePhoto = (i, d) => setEdit((e) => {
    const images = [...e.images];
    [images[i], images[i + d]] = [images[i + d], images[i]];
    return { ...e, images };
  });

  return (
    <div className="adm-stack">
      <div className="adm-toolbar">
        <div className="adm-toolbar__left">
          <label className="adm-search"><I n="search" s={17} /><span className="sr-only">Rechercher</span>
            <input type="search" placeholder="Rechercher une paire" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <label><span className="sr-only">Catégorie</span>
            <select className="adm-input adm-select" value={cat} onChange={(e) => setCat(e.target.value)}>
              <option value="tous">Toutes les catégories</option>
              {Object.entries(CATS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
            </select>
          </label>
          <label><span className="sr-only">Stock</span>
            <select className="adm-input adm-select" value={stock} onChange={(e) => setStock(e.target.value)}>
              {Object.entries(STOCKS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
            </select>
          </label>
        </div>
        <button type="button" className="adm-btn adm-btn--primary" onClick={() => openEdit(null)}><I n="plus" />Ajouter une paire</button>
      </div>

      <section className="adm-card adm-card--flush">
        {list.length === 0 ? (
          <Empty icon="shoe" title={catalog.all.length ? 'Aucune paire ne correspond' : 'Le catalogue est vide'}>
            {catalog.all.length ? 'Changez la recherche ou la catégorie.' : 'Ajoutez votre première paire.'}
          </Empty>
        ) : (
          <table className="adm-table adm-table--products">
            <thead><tr><th>Paire</th><th>Catégorie</th><th>Stock par pointure</th><th className="r">Prix</th><th>Visible</th><th className="r"><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {list.map((p, i) => (
                <tr key={p.id} className={p.active === false ? 'is-off' : ''}>
                  <td data-label="Paire">
                    <div className="adm-prod">
                      <span className="adm-thumb adm-thumb--lg"><Photo name={p.images[0]} sizes="80px" /></span>
                      <div><strong>{p.name}</strong><span className="adm-muted">{[p.style, p.isNew && 'Nouveauté'].filter(Boolean).join(' · ')}</span></div>
                    </div>
                  </td>
                  <td data-label="Catégorie">{CATS[p.cat]}</td>
                  <td data-label="Stock"><div className="adm-stock"><b>{plural(totalStock(p), 'paire', 'paires')}</b><span>{sizesOf(p).map((s) => <i key={s} className={stockOf(p, s) === 0 ? 'is-out' : stockOf(p, s) <= 2 ? 'is-low' : ''}>{s}<small>{stockOf(p, s)}</small></i>)}</span></div></td>
                  <td data-label="Prix" className="r adm-num">
                    {fmt(p.price)}
                    {onSale(p) && <span className="adm-sale"><s>{fmt(p.compareAt)}</s> -{discountPct(p)} %</span>}
                  </td>
                  <td data-label="Visible"><Toggle checked={p.active !== false} onChange={(v) => toggleActive(p, v)} label={`Afficher ${p.name} en boutique`} /></td>
                  <td className="r adm-actions">
                    {!filtered && <span className="adm-order">
                      <button type="button" onClick={() => move(i, -1)} disabled={busy || i === 0} aria-label={`Monter ${p.name}`}><I n="up" s={16} /></button>
                      <button type="button" onClick={() => move(i, 1)} disabled={busy || i === list.length - 1} aria-label={`Descendre ${p.name}`}><I n="down" s={16} /></button>
                    </span>}
                    <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => openEdit(p)} aria-label={`Modifier ${p.name}`}><I n="edit" s={16} />Modifier</button>
                    <button type="button" className="adm-btn adm-btn--ghost adm-btn--icon adm-btn--sm" onClick={() => openEdit(p, true)} aria-label={`Dupliquer ${p.name}`} title="Dupliquer"><I n="copy" s={16} /></button>
                    <button type="button" className="adm-btn adm-btn--ghost adm-btn--icon adm-btn--sm" onClick={() => setToDelete(p)} aria-label={`Supprimer ${p.name}`}><I n="trash" s={16} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <Drawer open={!!edit} onClose={closeEdit} title={edit?.id ? 'Modifier la paire' : 'Nouvelle paire'} sub={edit?.id ? edit.name : 'Elle apparaîtra en boutique dès l\'enregistrement.'}
        foot={edit && (
          <>
            {edit.id && <Link className="adm-btn adm-btn--ghost adm-btn--icon" to={`/produit/${edit.id}`} target="_blank" aria-label="Voir la fiche en boutique" title="Voir en boutique"><I n="store" /></Link>}
            {edit.id && <button type="button" className="adm-btn adm-btn--ghost adm-btn--danger-text" onClick={() => setToDelete(edit)}><I n="trash" s={16} />Supprimer</button>}
            <span className="adm-grow" />
            <button type="button" className="adm-btn adm-btn--ghost" onClick={closeEdit}>Annuler</button>
            <button type="submit" form="adm-product" className="adm-btn adm-btn--primary" disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button>
          </>
        )}>
        {edit && (
          <form id="adm-product" className="adm-form" onSubmit={save} noValidate>
            <div className="adm-field--full">
              <div className="adm-label">Photos</div>
              <ul className="adm-photos">
                {edit.images.map((img, i) => (
                  <li key={img.slice(-40) + i}>
                    <Photo name={img} alt={`Photo ${i + 1}`} sizes="140px" />
                    {i === 0 && <span className="adm-photos__main">Principale</span>}
                    <div className="adm-photos__tools">
                      <button type="button" onClick={() => movePhoto(i, -1)} disabled={i === 0} aria-label={`Avancer la photo ${i + 1}`}><I n="left" s={16} /></button>
                      <button type="button" onClick={() => movePhoto(i, 1)} disabled={i === edit.images.length - 1} aria-label={`Reculer la photo ${i + 1}`}><I n="right" s={16} /></button>
                      <button type="button" onClick={() => set('images', edit.images.filter((_, k) => k !== i))} aria-label={`Retirer la photo ${i + 1}`}><I n="trash" s={16} /></button>
                    </div>
                  </li>
                ))}
                {edit.images.length < MAX_PHOTOS && (
                  <li className="adm-photos__add">
                    <label><I n="upload" s={22} />Ajouter
                      <input type="file" accept="image/*" multiple onChange={(e) => { addPhotos(e.target.files); e.target.value = ''; }} />
                    </label>
                  </li>
                )}
              </ul>
              <p className="adm-hint">La première photo s'affiche sur la carte, la deuxième au survol. Cadrez la paire au centre, en paysage. Les photos sont réduites automatiquement.</p>
              {errors.images && <p className="adm-error" role="alert">{errors.images}</p>}
            </div>

            <label className="adm-field adm-field--full"><span>Nom affiché</span>
              <input className="adm-input" value={edit.name} onChange={(e) => set('name', e.target.value)} placeholder="Ex. : Nike Air Max 90 Drift" aria-invalid={!!errors.name} />
              {errors.name && <em className="adm-error">{errors.name}</em>}
            </label>
            <label className="adm-field"><span>Modèle</span>
              <input className="adm-input" list="adm-models" value={edit.model} onChange={(e) => set('model', e.target.value)} placeholder="Ex. : Air Max 90 Drift" />
              <datalist id="adm-models">{models.map((m) => <option key={m} value={m} />)}</datalist>
            </label>
            <label className="adm-field"><span>Coloris</span>
              <input className="adm-input" value={edit.color} onChange={(e) => set('color', e.target.value)} placeholder="Ex. : Sapin" />
            </label>
            <p className="adm-hint adm-field--full adm-hint--up">Les paires qui portent le même nom de modèle sont proposées ensemble comme coloris sur la fiche.</p>
            <label className="adm-field"><span>Catégorie</span>
              <select className="adm-input adm-select" value={edit.cat} onChange={(e) => setCategory(e.target.value)}>
                {Object.entries(CATS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
              </select>
            </label>
            <label className="adm-field"><span>Style</span>
              <select className="adm-input adm-select" value={edit.style} onChange={(e) => set('style', e.target.value)}>
                {STYLES.map((x) => <option key={x} value={x}>{x}</option>)}
              </select>
            </label>
            <label className="adm-field"><span>Couleur dans les filtres</span>
              <select className="adm-input adm-select" value={edit.family} onChange={(e) => set('family', e.target.value)}>
                <option value="">Aucune</option>
                {Object.keys(FAMILIES).map((x) => <option key={x} value={x}>{x}</option>)}
              </select>
            </label>
            <fieldset className="adm-field"><legend>Pastille du coloris</legend>
              <div className="adm-colors">
                {[0, 1].map((k) => <input key={k} type="color" value={edit.swatch[k]} onChange={(e) => set('swatch', edit.swatch.map((c, n) => (n === k ? e.target.value : c)))} aria-label={k ? 'Seconde couleur' : 'Couleur principale'} />)}
              </div>
            </fieldset>
            <label className="adm-field"><span>Prix (€)</span>
              <input className="adm-input" inputMode="decimal" value={edit.price} onChange={(e) => set('price', e.target.value)} placeholder="89,90" aria-invalid={!!errors.price} />
              {errors.price && <em className="adm-error">{errors.price}</em>}
            </label>
            <label className="adm-field"><span>Prix barré (€) <small>facultatif</small></span>
              <input className="adm-input" inputMode="decimal" value={edit.compareAt} onChange={(e) => set('compareAt', e.target.value)} placeholder="109,90" aria-invalid={!!errors.compareAt} />
              {errors.compareAt && <em className="adm-error">{errors.compareAt}</em>}
            </label>
            {edit.compareAt && <p className="adm-hint adm-field--full adm-hint--up">En France, le prix barré doit être le prix le plus bas pratiqué au cours des 30 jours précédant la promotion.</p>}
            <label className="adm-field adm-field--full"><span>Description</span>
              <textarea className="adm-input adm-textarea" rows={3} value={edit.desc} onChange={(e) => set('desc', e.target.value)} placeholder="Matières, semelle, couleurs…" />
            </label>
            <fieldset className="adm-field adm-field--full">
              <legend>Pointures et quantités</legend>
              <div className="adm-sizes">
                {ALL_SIZES.map((s) => (
                  <div key={s} className={'adm-size' + (s in edit.stock ? ' is-on' : '')}>
                    <button type="button" aria-pressed={s in edit.stock} onClick={() => toggleSize(s)}>{s}</button>
                    {s in edit.stock && <input inputMode="numeric" value={edit.stock[s]} aria-label={`Quantité en ${s}`} onFocus={(e) => e.target.select()} onChange={(e) => set('stock', { ...edit.stock, [s]: e.target.value.replace(/\D/g, '').slice(0, 4) })} />}
                  </div>
                ))}
              </div>
              <p className="adm-hint">Touchez une pointure pour l'ajouter ou la retirer, puis indiquez le nombre de paires. À 0, elle s'affiche barrée en boutique.</p>
              {errors.stock && <em className="adm-error">{errors.stock}</em>}
            </fieldset>
            <div className="adm-switches adm-field--full">
              <label className="adm-switch"><Toggle checked={edit.active !== false} onChange={(v) => set('active', v)} label="Visible en boutique" /><span><strong>Visible en boutique</strong><small>Masquée, la paire reste ici mais disparaît du site.</small></span></label>
              <label className="adm-switch"><Toggle checked={!!edit.isNew} onChange={(v) => set('isNew', v)} label="Nouveauté" /><span><strong>Nouveauté</strong><small>Elle apparaît dans les nouveautés de l'accueil.</small></span></label>
            </div>
          </form>
        )}
      </Drawer>

      {toDelete && <Confirm text={`Supprimer « ${toDelete.name} » du catalogue ? Cette action est définitive.`} onYes={remove} onNo={() => setToDelete(null)} busy={busy} />}
    </div>
  );
}

/* ================= Codes promo ================= */
export function Promos({ notify }) {
  const [promos, setPromos] = useState(null);
  const [code, setCode] = useState('');
  const [percent, setPercent] = useState('10');
  const [until, setUntil] = useState('');
  const [err, setErr] = useState('');
  const [toDelete, setToDelete] = useState(null);

  const load = useCallback(async () => { try { setPromos(await backend.listPromos()); } catch (ex) { notify(ex.message); setPromos((x) => x || []); } }, [notify]);
  useEffect(() => { load(); }, [load]);
  if (!promos) return <div className="adm-skel" />;
  const end = (p) => (p.until ? new Date(p.until) : null);

  const add = async (e) => {
    e.preventDefault();
    const c = code.trim().toUpperCase();
    const pct = parseInt(percent, 10);
    if (!/^[A-Z0-9]{3,20}$/.test(c)) return setErr('Le code fait 3 à 20 lettres ou chiffres, sans espace.');
    if (!(pct >= 1 && pct <= 90)) return setErr('La remise va de 1 à 90 %.');
    if (promos.some((p) => p.code === c)) return setErr('Ce code existe déjà.');
    if (until && new Date(`${until}T23:59:59`) < new Date()) return setErr('La date de fin est déjà passée.');
    setErr('');
    try { await backend.savePromo({ code: c, percent: pct, active: true, until: until ? new Date(`${until}T23:59:59`).toISOString() : null }); await load(); setCode(''); setUntil(''); notify(`Code ${c} créé.`); }
    catch (ex) { notify(ex.message); }
  };
  const toggle = async (p, active) => {
    try { await backend.savePromo({ ...p, active }); await load(); notify(active ? `Code ${p.code} activé.` : `Code ${p.code} désactivé.`); }
    catch (ex) { notify(ex.message); }
  };
  const remove = async () => {
    try { await backend.deletePromo(toDelete.code); await load(); notify(`Code ${toDelete.code} supprimé.`); }
    catch (ex) { notify(ex.message); }
    setToDelete(null);
  };

  return (
    <div className="adm-stack">
      <section className="adm-card">
        <div className="adm-card__head"><h2>Nouveau code</h2></div>
        <form className="adm-promo-form" onSubmit={add} noValidate>
          <label className="adm-field"><span>Code</span>
            <input className="adm-input adm-mono" value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} placeholder="Ex. : ETE20" maxLength={20} />
          </label>
          <label className="adm-field"><span>Remise (%)</span>
            <input className="adm-input" inputMode="numeric" value={percent} onChange={(e) => setPercent(e.target.value.replace(/\D/g, '').slice(0, 2))} />
          </label>
          <label className="adm-field"><span>Dernier jour <small>facultatif</small></span>
            <input className="adm-input" type="date" value={until} onChange={(e) => setUntil(e.target.value)} />
          </label>
          <button className="adm-btn adm-btn--primary"><I n="plus" />Créer le code</button>
        </form>
        {err && <p className="adm-error" role="alert">{err}</p>}
      </section>

      <section className="adm-card adm-card--flush">
        {promos.length === 0 ? <Empty icon="percent" title="Aucun code promo" /> : (
          <table className="adm-table">
            <thead><tr><th>Code</th><th>Remise</th><th>Validité</th><th>Actif</th><th className="r"><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {promos.map((p) => (
                <tr key={p.code} className={p.active ? '' : 'is-off'}>
                  <td data-label="Code"><span className="adm-code">{p.code}</span></td>
                  <td data-label="Remise">{p.percent} %</td>
                  <td data-label="Validité">{!end(p) ? 'Sans limite' : end(p) < new Date() ? `Terminé le ${dateOnly.format(end(p))}` : `Jusqu'au ${dateOnly.format(end(p))}`}</td>
                  <td data-label="Actif"><Toggle checked={!!p.active} onChange={(v) => toggle(p, v)} label={`Activer le code ${p.code}`} /></td>
                  <td className="r adm-actions"><button type="button" className="adm-btn adm-btn--ghost adm-btn--icon adm-btn--sm" onClick={() => setToDelete(p)} aria-label={`Supprimer le code ${p.code}`}><I n="trash" s={16} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      {toDelete && <Confirm text={`Supprimer le code ${toDelete.code} ? Les clients ne pourront plus l'utiliser.`} onYes={remove} onNo={() => setToDelete(null)} />}
    </div>
  );
}
