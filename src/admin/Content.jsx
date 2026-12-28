/* Page d'accueil (bandeau, carrousel, mosaïque) et réglages de la boutique */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useGeo } from '../Address.jsx';
import Combobox from '../Combobox.jsx';
import { homeDoc, plural } from '../data.js';
import { shopDoc } from '../config.js';
import { backend } from '../lib/backend.js';
import { BASE } from '../router.jsx';
import { Photo } from '../ui.jsx';
import { Confirm, download, Drawer, Empty, I, SaveBar, shrinkImage, Text, toField, Toggle, toNumber } from './parts.jsx';

/* Charge un document de réglages, garde la version enregistrée pour savoir ce qui a changé */
function useDoc(name, fallback, notify, catalog) {
  const [saved, setSaved] = useState(null);
  const [v, setV] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let on = true;
    backend.readSettings(name).then((d) => { if (on) { const x = { ...fallback(), ...d }; delete x.id; setSaved(x); setV(x); } }).catch((e) => { if (on) { notify(e.message); const x = fallback(); setSaved(x); setV(x); } });
    return () => { on = false; };
  }, [name]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = async (next, said) => {
    setBusy(true);
    try { await backend.saveSettings(name, next); setSaved(next); setV(next); await catalog.reload(); notify(said); return true; } catch (e) { notify(e.message); return false; } finally { setBusy(false); }
  };
  return { saved, v, setV, busy, save, dirty: !!v && JSON.stringify(v) !== JSON.stringify(saved) };
}
const swap = (list, i, d) => { const l = [...list]; [l[i], l[i + d]] = [l[i + d], l[i]]; return l; };

/* ================= Page d'accueil ================= */
const DECORS = [['#2f9a9c', '#062326'], ['#4f47ad', '#120f38'], ['#d4533a', '#3a0d10'], ['#a94f72', '#2c0d1f'], ['#5f7596', '#0f1624'], ['#cf7a1c', '#3a1a06'], ['#2c8a4b', '#08240f'], ['#1b28c9', '#070b3d']];
const lighter = (hex) => '#' + [1, 3, 5].map((i) => { const n = parseInt(hex.slice(i, i + 2), 16); return Math.round(n + (255 - n) * 0.5).toString(16).padStart(2, '0'); }).join('');
const NEW_SLIDE = { product: '', cut: '', word: '', tag: 'Nouveauté', title: '', text: '', from: DECORS[0][0], to: DECORS[0][1], active: true };

function CutThumb({ name, p }) {
  if (name && !name.startsWith('fs:')) return <img src={`${BASE}img/${name}-s.webp`} alt="" />;
  return <Photo name={name || p?.images[0]} sizes="160px" />;
}

export function Home({ catalog, notify }) {
  const { saved, v, setV, busy, save, dirty } = useDoc('home', homeDoc, notify, catalog);
  const [edit, setEdit] = useState(null); // { at, ...diapositive }
  const [errs, setErrs] = useState({});
  const [toDelete, setToDelete] = useState(null);
  const [loading, setLoading] = useState(false);
  const file = useRef(null);
  if (!v || !catalog.ready) return <div className="adm-skel" />;
  const set = (k, x) => setV((o) => ({ ...o, [k]: x }));
  const setSlide = (k, x) => { setEdit((o) => ({ ...o, [k]: x })); setErrs((e) => ({ ...e, [k]: undefined })); };
  const options = catalog.all.map((p) => <option key={p.id} value={p.id}>{p.name}{p.active === false ? ' (masquée)' : ''}</option>);

  const upload = async (f, done) => {
    if (!f) return;
    setLoading(true);
    try { done(await backend.savePhoto(await shrinkImage(f, { clear: true }))); } catch (e) { notify(e.message.includes('lourde') ? e.message : 'Image illisible. Essayez en PNG ou en JPEG.'); }
    setLoading(false);
  };
  const keepSlide = (e) => {
    e.preventDefault();
    const bad = { ...(!edit.product && { product: 'Choisissez une paire.' }), ...(!edit.title.trim() && { title: 'Indiquez un titre.' }) };
    setErrs(bad);
    if (Object.keys(bad).length) return;
    const { at, ...x } = edit;
    const slide = { ...x, title: x.title.trim(), text: x.text.trim(), tag: x.tag.trim() || 'À la une', word: (x.word.trim() || x.title.trim().split(' ')[0]).toUpperCase(), glow: lighter(x.from) };
    set('slides', at == null ? [...v.slides, slide] : v.slides.map((s, i) => (i === at ? slide : s)));
    setEdit(null);
  };

  return (
    <div className="adm-stack">
      <section className="adm-card">
        <div className="adm-card__head"><h2>Bandeau en haut du site</h2></div>
        <Text label="Texte" value={v.announce} onChange={(e) => set('announce', e.target.value)} maxLength={90} placeholder="Livraison offerte dès 100 €, retours gratuits pendant 30 jours"
          hint="Laissez vide pour annoncer la livraison offerte et les retours, selon vos réglages. L'e-mail et le téléphone s'affichent à droite." />
      </section>

      <section className="adm-card">
        <div className="adm-card__head"><h2>Carrousel</h2><button type="button" className="adm-btn adm-btn--primary adm-btn--sm" onClick={() => { setErrs({}); setEdit({ ...NEW_SLIDE, ...Object.fromEntries(['from', 'to'].map((k, i) => [k, DECORS[v.slides.length % DECORS.length][i]])) }); }}><I n="plus" />Ajouter</button></div>
        {v.slides.length === 0 ? <Empty icon="image" title="Carrousel vide">Il n'apparaît pas sur la page d'accueil.</Empty> : (
          <ul className="adm-rows">
            {v.slides.map((s, i) => (
              <li key={i} className={s.active === false ? 'is-off' : ''}>
                <span className="adm-decor" style={{ background: `linear-gradient(160deg, ${s.from}, ${s.to})` }}><CutThumb name={s.cut} p={catalog.byId(s.product)} /></span>
                <div className="adm-rows__txt"><strong>{s.title}</strong><span className="adm-muted">{catalog.byId(s.product)?.name || 'Paire supprimée : le bouton mène à la boutique'}</span></div>
                <Toggle checked={s.active !== false} onChange={(x) => set('slides', v.slides.map((y, k) => (k === i ? { ...y, active: x } : y)))} label={`Afficher ${s.title}`} />
                <span className="adm-order">
                  <button type="button" onClick={() => set('slides', swap(v.slides, i, -1))} disabled={i === 0} aria-label={`Monter ${s.title}`}><I n="up" s={16} /></button>
                  <button type="button" onClick={() => set('slides', swap(v.slides, i, 1))} disabled={i === v.slides.length - 1} aria-label={`Descendre ${s.title}`}><I n="down" s={16} /></button>
                </span>
                <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => { setErrs({}); setEdit({ ...NEW_SLIDE, ...s, at: i }); }}><I n="edit" s={16} />Modifier</button>
                <button type="button" className="adm-btn adm-btn--ghost adm-btn--icon adm-btn--sm" onClick={() => setToDelete(i)} aria-label={`Retirer ${s.title}`}><I n="trash" s={16} /></button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="adm-card">
        <div className="adm-card__head"><h2>Mosaïque « De tout près »</h2><span className="adm-muted">{plural(v.closeups.length, 'paire', 'paires')} sur 6</span></div>
        <ul className="adm-rows">
          {v.closeups.map((c, i) => (
            <li key={i}>
              <span className="adm-thumb adm-thumb--lg">{c.img && !c.img.startsWith('fs:') ? <img src={`${BASE}img/${c.img}.webp`} alt="" /> : <Photo name={c.img || catalog.byId(c.product)?.images[0]} sizes="80px" />}</span>
              <label className="adm-rows__txt"><span className="sr-only">Paire {i + 1}</span>
                <select className="adm-input adm-select" value={c.product} onChange={(e) => set('closeups', v.closeups.map((x, k) => (k === i ? { product: e.target.value, img: '' } : x)))}>{!catalog.byId(c.product) && <option value={c.product}>Paire supprimée</option>}{options}</select>
              </label>
              <label className="adm-btn adm-btn--ghost adm-btn--sm adm-file"><I n="upload" s={16} />Photo<input type="file" accept="image/*" disabled={loading} onChange={(e) => { const f = e.target.files[0]; e.target.value = ''; upload(f, (img) => setV((o) => ({ ...o, closeups: o.closeups.map((x, k) => (k === i ? { ...x, img } : x)) }))); }} /></label>
              <span className="adm-order">
                <button type="button" onClick={() => set('closeups', swap(v.closeups, i, -1))} disabled={i === 0} aria-label={`Monter la paire ${i + 1}`}><I n="up" s={16} /></button>
                <button type="button" onClick={() => set('closeups', swap(v.closeups, i, 1))} disabled={i === v.closeups.length - 1} aria-label={`Descendre la paire ${i + 1}`}><I n="down" s={16} /></button>
              </span>
              <button type="button" className="adm-btn adm-btn--ghost adm-btn--icon adm-btn--sm" onClick={() => set('closeups', v.closeups.filter((_, k) => k !== i))} aria-label={`Retirer la paire ${i + 1}`}><I n="trash" s={16} /></button>
            </li>
          ))}
        </ul>
        {v.closeups.length < 6 && catalog.all.length > 0 && <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" style={{ marginTop: 14 }} onClick={() => set('closeups', [...v.closeups, { product: (catalog.all.find((p) => !v.closeups.some((c) => c.product === p.id)) || catalog.all[0]).id, img: '' }])}><I n="plus" />Ajouter une paire</button>}
        <p className="adm-hint">Six paires remplissent la mosaïque, la première en grand. Il en faut au moins deux pour qu'elle s'affiche. Sans photo ajoutée, celle de la fiche est utilisée.</p>
      </section>

      <Drawer open={!!edit} onClose={() => setEdit(null)} title={edit?.at == null ? 'Nouvelle diapositive' : 'Modifier la diapositive'}
        foot={edit && <><span className="adm-grow" /><button type="button" className="adm-btn adm-btn--ghost" onClick={() => setEdit(null)}>Annuler</button><button type="submit" form="adm-slide" className="adm-btn adm-btn--primary">Valider</button></>}>
        {edit && (
          <form id="adm-slide" className="adm-form" onSubmit={keepSlide} noValidate>
            <div className="adm-field--full adm-decor adm-decor--big" style={{ background: `linear-gradient(160deg, ${edit.from}, ${edit.to})` }}><b>{(edit.word || edit.title.split(' ')[0] || '').toUpperCase()}</b><CutThumb key={edit.cut + edit.product} name={edit.cut} p={catalog.byId(edit.product)} /></div>
            <label className="adm-field adm-field--full"><span>Paire</span>
              <select className="adm-input adm-select" value={edit.product} aria-invalid={!!errs.product} onChange={(e) => { const p = catalog.byId(e.target.value); setEdit((o) => ({ ...o, product: e.target.value, cut: '', title: o.title || p?.name.replace(/^Nike /, '') || '' })); setErrs({}); }}><option value="">Choisir…</option>{edit.product && !catalog.byId(edit.product) && <option value={edit.product}>Paire supprimée</option>}{options}</select>
              {errs.product && <em className="adm-error">{errs.product}</em>}
            </label>
            <div className="adm-field adm-field--full"><span>Photo</span>
              <div className="adm-toolbar__left">
                <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" disabled={loading} onClick={() => file.current.click()}><I n="upload" s={16} />{loading ? 'Envoi…' : 'Ajouter une photo détourée'}</button>
                {edit.cut && <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => setSlide('cut', '')}>Utiliser la photo de la fiche</button>}
              </div>
              <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files[0]; e.target.value = ''; upload(f, (n) => setSlide('cut', n)); }} />
              <small>Idéal : un PNG sans fond, la paire de profil. Sans elle, la photo de la fiche s'affiche dans un cadre.</small>
            </div>
            <Text label="Titre" full value={edit.title} onChange={(e) => setSlide('title', e.target.value)} maxLength={40} error={errs.title} />
            <Text label="Petit texte" full area rows={2} value={edit.text} onChange={(e) => setSlide('text', e.target.value)} maxLength={120} />
            <Text label="Étiquette" value={edit.tag} onChange={(e) => setSlide('tag', e.target.value)} maxLength={24} />
            <Text label="Grand mot du fond" value={edit.word} onChange={(e) => setSlide('word', e.target.value)} maxLength={9} placeholder="Ex. : AIR MAX" />
            <fieldset className="adm-field adm-field--full"><legend>Couleurs</legend>
              <div className="adm-decors">{DECORS.map(([a, b]) => <button key={a} type="button" aria-label={`Décor ${a}`} aria-pressed={edit.from === a && edit.to === b} className={edit.from === a && edit.to === b ? 'is-on' : ''} style={{ background: `linear-gradient(135deg, ${a}, ${b})` }} onClick={() => setEdit((o) => ({ ...o, from: a, to: b }))} />)}
                <div className="adm-colors">{['from', 'to'].map((k) => <input key={k} type="color" value={edit[k]} onChange={(e) => setSlide(k, e.target.value)} aria-label={k === 'from' ? 'Couleur du haut' : 'Couleur du bas'} />)}</div></div>
              <small>Le texte est blanc : gardez des couleurs assez foncées.</small>
            </fieldset>
          </form>
        )}
      </Drawer>
      {toDelete != null && <Confirm text={`Retirer « ${v.slides[toDelete].title} » du carrousel ? La paire reste en vente.`} yes="Retirer" onYes={() => { set('slides', v.slides.filter((_, i) => i !== toDelete)); setToDelete(null); }} onNo={() => setToDelete(null)} />}
      <SaveBar dirty={dirty} busy={busy} onReset={() => setV(saved)} onSave={() => save({ ...v, announce: v.announce.trim() }, 'Page d\'accueil enregistrée.')} />
    </div>
  );
}

/* ================= Réglages ================= */
const LEGAL = [['company', 'Raison sociale', 'Nom de l\'entreprise ou de l\'entrepreneur'], ['status', 'Forme juridique', 'Ex. : micro-entreprise'], ['address', 'Adresse', ''], ['siret', 'SIRET ou numéro d\'entreprise', ''], ['vat', 'Numéro de TVA', 'Facultatif'], ['director', 'Responsable de la publication', ''], ['mediator', 'Médiateur de la consommation', 'Nom et site']];

export function Settings({ catalog, notify }) {
  const { saved, v, setV, busy, save, dirty } = useDoc('shop', shopDoc, notify, catalog);
  const [errs, setErrs] = useState({});
  const [typed, setTyped] = useState({}); // nombres en cours de frappe : « 4, » n'est pas encore 4,90
  const [exporting, setExporting] = useState(false);
  const geo = useGeo();
  const names = useMemo(() => new Map((geo?.countries || []).map((c) => [c[0], c[1]])), [geo]);
  if (!v) return <div className="adm-skel" />;
  const set = (k, x) => { setV((o) => ({ ...o, [k]: x })); setErrs((e) => ({ ...e, [k]: undefined })); };
  const text = (k, label, more = {}) => <Text label={label} value={v[k] || ''} onChange={(e) => set(k, e.target.value)} error={errs[k]} {...more} />;
  const number = (id, value, write) => ({ inputMode: 'decimal', value: typed[id] ?? toField(value), error: errs[id],
    onChange: (e) => { const t = e.target.value.replace(/[^\d.,]/g, ''); setTyped((o) => ({ ...o, [id]: t })); setErrs((o) => ({ ...o, [id]: undefined })); const n = toNumber(t); if (Number.isFinite(n)) write(Math.round(n * 100) / 100); } });
  const modes = Object.entries(v.shipping).sort((a, b) => (a[1].pos || 0) - (b[1].pos || 0));
  const setMode = (k, patch) => set('shipping', { ...v.shipping, [k]: { ...v.shipping[k], ...patch } });

  const submit = async () => {
    const bad = {};
    const mail = (k) => { if (v[k].trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v[k].trim())) bad[k] = 'Adresse e-mail invalide.'; };
    mail('email'); mail('paypalEmail');
    for (const k of ['instagram', 'tiktok', 'facebook']) if (v[k]?.trim() && !/^https:\/\/\S+$/.test(v[k].trim())) bad[k] = 'Collez l\'adresse complète, qui commence par https://';
    if (v.whatsapp.trim() && v.whatsapp.replace(/\D/g, '').length < 8) bad.whatsapp = 'Indiquez le numéro avec son indicatif.';
    for (const [id, t] of Object.entries(typed)) if (!Number.isFinite(toNumber(t))) bad[id] = 'Indiquez un nombre.';
    if (!(v.returnDays >= 14)) bad.returnDays = '14 jours au minimum : c\'est la loi pour la vente en ligne.';
    for (const [k, m] of modes) if (!m.label.trim()) bad[k + '-label'] = 'Indiquez un nom.';
    if (!modes.some(([, m]) => m.active !== false)) bad.shipping = 'Gardez au moins un mode de livraison actif.';
    setErrs(bad);
    if (Object.values(bad).some(Boolean)) { notify('Vérifiez les champs en rouge.'); requestAnimationFrame(() => document.querySelector('.adm-content .adm-error')?.scrollIntoView({ block: 'center', behavior: 'smooth' })); return; }
    const trim = (x) => (typeof x === 'string' ? x.trim() : x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).map(([k, y]) => [k, trim(y)])) : x);
    if (await save({ ...trim(v), whatsapp: v.whatsapp.replace(/\D/g, '').replace(/^00/, ''), returnDays: Math.round(v.returnDays) }, 'Réglages enregistrés : le site est à jour.')) setTyped({});
  };
  const backup = async () => {
    setExporting(true);
    try { download(`exclusivityshoes-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(await backend.exportAll(), null, 2), 'application/json'); notify('Sauvegarde téléchargée. Gardez-la à l\'abri : elle contient les coordonnées de vos clients.'); } catch (e) { notify(e.message); }
    setExporting(false);
  };

  return (
    <div className="adm-stack adm-settings">
      <section className="adm-card">
        <div className="adm-card__head"><h2>Contact et réseaux</h2></div>
        <div className="adm-form">
          {text('email', 'E-mail', { type: 'email', maxLength: 120 })}
          {text('phone', 'Téléphone affiché', { maxLength: 30, placeholder: '+34 611 33 10 32' })}
          {text('whatsapp', 'Numéro WhatsApp', { maxLength: 24, inputMode: 'tel', hint: 'Avec l\'indicatif, sans + ni 00. Vide : pas de bouton WhatsApp.' })}
          {text('instagram', 'Instagram', { maxLength: 200, placeholder: 'https://www.instagram.com/…' })}
          {text('tiktok', 'TikTok', { maxLength: 200, placeholder: 'https://www.tiktok.com/@…' })}
          {text('facebook', 'Facebook', { maxLength: 200, placeholder: 'https://www.facebook.com/…' })}
        </div>
      </section>

      <section className="adm-card">
        <div className="adm-card__head"><h2>Paiement</h2></div>
        <div className="adm-form">
          {text('paypalEmail', 'E-mail du compte PayPal', { type: 'email', maxLength: 120, full: true, hint: 'Rempli : le client paie tout de suite sur PayPal, par compte ou par carte. Vide : il règle après votre confirmation. Pas de paiement à la livraison.' })}
          {text('payText', 'Message quand le client règle après confirmation', { area: true, rows: 3, maxLength: 240, full: true })}
        </div>
      </section>

      <section className="adm-card">
        <div className="adm-card__head"><h2>Livraison et retours</h2><button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => setMode(`mode${Date.now().toString(36)}`, { label: 'Nouveau mode', delay: '', price: 5, freeOver: false, active: true, pos: modes.length ? (modes[modes.length - 1][1].pos || 0) + 1 : 0 })}><I n="plus" />Ajouter un mode</button></div>
        <div className="adm-form">
          <Text label="Livraison offerte dès (€)" {...number('freeShip', v.freeShip, (n) => set('freeShip', n))} />
          <Text label="Délai de retour (jours)" {...number('returnDays', v.returnDays, (n) => set('returnDays', n))} />
        </div>
        {errs.shipping && <p className="adm-error" role="alert">{errs.shipping}</p>}
        <ul className="adm-modes">
          {modes.map(([k, m]) => (
            <li key={k} className={m.active === false ? 'is-off' : ''}>
              <Text label="Nom" value={m.label} onChange={(e) => setMode(k, { label: e.target.value })} maxLength={60} error={errs[k + '-label']} />
              <Text label="Délai affiché" value={m.delay} onChange={(e) => setMode(k, { delay: e.target.value })} maxLength={100} placeholder="2 à 4 jours ouvrés" />
              <Text label="Prix (€)" {...number(k + '-price', m.price, (n) => setMode(k, { price: n }))} />
              <div className="adm-modes__end">
                <label><Toggle checked={!!m.freeOver} onChange={(x) => setMode(k, { freeOver: x })} label={`${m.label} : offert dès le seuil`} />Offert dès le seuil</label>
                <label><Toggle checked={m.active !== false} onChange={(x) => setMode(k, { active: x })} label={`${m.label} : proposé aux clients`} />Proposé</label>
                {modes.length > 1 && <button type="button" className="adm-btn adm-btn--ghost adm-btn--icon adm-btn--sm" onClick={() => { const { [k]: _, ...rest } = v.shipping; set('shipping', rest); setTyped(({ [k + '-price']: __, ...o }) => o); }} aria-label={`Supprimer ${m.label}`}><I n="trash" s={16} /></button>}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="adm-card">
        <div className="adm-card__head"><h2>Pays livrés</h2><span className="adm-muted">{v.countries.length ? plural(v.countries.length, 'pays', 'pays') : 'Tous les pays'}</span></div>
        {v.countries.length > 0 && <div className="adm-chips adm-chips--wrap">{v.countries.map((c) => <button key={c} type="button" onClick={() => set('countries', v.countries.filter((x) => x !== c))} aria-label={`Retirer ${names.get(c) || c}`}>{names.get(c) || c}<I n="x" s={14} /></button>)}</div>}
        <div className="adm-country"><Combobox key={v.countries.length} id="adm-country" label="Ajouter un pays" placeholder="Rechercher un pays" value="" onChange={(c) => c && set('countries', [...v.countries, c])} options={[...names].filter(([c]) => !v.countries.includes(c)).map(([value, label]) => ({ value, label }))} /></div>
        <p className="adm-hint">Liste vide : la commande propose tous les pays. Dès que vous en ajoutez un, seuls ceux de la liste sont proposés.</p>
      </section>

      <section className="adm-card">
        <div className="adm-card__head"><h2>Mentions légales</h2></div>
        <div className="adm-form">{LEGAL.map(([k, label, placeholder]) => <Text key={k} label={label} placeholder={placeholder} full={k === 'address'} maxLength={200} value={v.legal[k] || ''} onChange={(e) => set('legal', { ...v.legal, [k]: e.target.value })} />)}</div>
        <p className="adm-hint">Obligatoires pour vendre en ligne. Ce qui manque est surligné « à compléter » dans les pages légales du site.</p>
      </section>

      <section className="adm-card">
        <div className="adm-card__head"><h2>Sauvegarde</h2></div>
        <p className="adm-muted">Un fichier avec les produits, commandes, clients, messages, abonnés, codes et réglages. Une fois par mois est une bonne habitude.</p>
        <button type="button" className="adm-btn adm-btn--ghost" style={{ marginTop: 14 }} onClick={backup} disabled={exporting}><I n="download" />{exporting ? 'Préparation…' : 'Télécharger une copie'}</button>
      </section>
      <SaveBar dirty={dirty} busy={busy} onReset={() => { setV(saved); setTyped({}); setErrs({}); }} onSave={submit} />
    </div>
  );
}
