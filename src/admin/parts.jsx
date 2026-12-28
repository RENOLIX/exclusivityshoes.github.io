/* Éléments communs aux pages de l'admin : icônes, panneau, confirmation, interrupteur, exports. */
import { useEffect, useRef, useState } from 'react';
import { ORDER_STATUS } from '../data.js';
import { useTrap } from '../ui.jsx';

/* ---------- Icônes ---------- */
const P = {
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
  orders: '<path d="M6 3.5h12a1 1 0 0 1 1 1V21l-3-2-2.5 2L11 19l-2.5 2L6 19V4.5a1 1 0 0 1 0-1Z"/><path d="M9 8h6M9 12h6"/>',
  shoe: '<path d="M3 8c1.6 1 3.2.8 4.5-1L12 11.5c2 1.6 4.5 1.8 6.8 2.4 1.6.4 2.2 1.4 2.2 3.1H3V8Z"/><path d="M3 17v2.5h18V17M9.8 9.4 8.4 11M12 11.5 10.6 13"/>',
  mail: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="m3.5 7 8.5 6 8.5-6"/>',
  left: '<path d="M15 6l-6 6 6 6"/>',
  right: '<path d="m9 6 6 6-6 6"/>',
  copy: '<rect x="8.5" y="8.5" width="12" height="12" rx="2"/><path d="M15.5 8.5v-3a2 2 0 0 0-2-2h-8a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h3"/>',
  box: '<path d="M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5v-9Z"/><path d="m3.5 7.5 8.5 4.5 8.5-4.5M12 12v9"/>',
  percent: '<path d="M19 5 5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>',
  store: '<path d="M4 9.5 5.5 4h13L20 9.5"/><path d="M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0"/><path d="M5 11.5V20h14v-8.5"/><path d="M10 20v-5h4v5"/>',
  logout: '<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4"/><path d="M10 16l-4-4 4-4M6 12h10"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="m4 20 1-4L16.5 4.5l3 3L8 19l-4 1Z"/>',
  trash: '<path d="M4 7h16M10 4h4M6 7l1 13h10l1-13M10 11v5M14 11v5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/>',
  upload: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
  refresh: '<path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.5"/><path d="M20 4v4.5h-4.5"/><path d="M20 12a8 8 0 0 1-13.7 5.6L4 15.5"/><path d="M4 20v-4.5h4.5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  euro: '<path d="M17 6.5a7 7 0 1 0 0 11"/><path d="M4 10h9M4 14h9"/>',
  basket: '<path d="M5 8h14l-1 12H6L5 8Z"/><path d="M9 8V7a3 3 0 0 1 6 0v1"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  pin: '<path d="M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  truck: '<path d="M3 6h11v10H3zM14 9h4l3 3.5V16h-7z"/><circle cx="7.5" cy="17.5" r="1.8"/><circle cx="17.5" cy="17.5" r="1.8"/>',
  card: '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3 10h18"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>',
  home: '<path d="m3.5 11 8.5-7 8.5 7"/><path d="M6 9.5V20h12V9.5"/>',
  gear: '<path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h9M17 17h3"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="15" cy="17" r="2"/>',
  chat: '<path d="M4 20l1.3-4A8 8 0 1 1 8.2 18.8L4 20Z"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  up: '<path d="m6 15 6-6 6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  print: '<path d="M7 9V4h10v5M7 17H4V9h16v8h-3"/><path d="M7 14h10v6H7z"/>',
  download: '<path d="M12 4v11M7 11l5 5 5-5"/><path d="M4 19h16"/>',
  image: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m4 17 5-4 3.5 2.5L16 12l4.5 4"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c5 5.5 5 11.5 0 17-5-5.5-5-11.5 0-17Z"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M14 9l2 2"/>'
};
export function I({ n, s = 18 }) {
  return <svg className="adm-ico" width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: P[n] }} />;
}

export const ROLES = { admin: 'Administrateur', employe: 'Employé' };
export const dateFmt = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
export const dateOnly = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
export const numFmt = new Intl.NumberFormat('fr-FR');
export const at = (iso, f = dateFmt) => (iso ? f.format(new Date(iso)) : '');
export const counted = (o) => o.status !== 'annulee';
export const itemsOf = (o) => o.lines.reduce((n, l) => n + l.qty, 0);
export const initials = (u) => (u.name || u.email || '?').split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((x) => x[0].toUpperCase()).join('');
export const toNumber = (v) => parseFloat(String(v).replace(/\s/g, '').replace(',', '.'));
export const toField = (n) => (Number.isInteger(n) || !Number.isFinite(n) ? String(n ?? '') : n.toFixed(2)).replace('.', ',');

/* ---------- Fichiers ---------- */
export function download(name, content, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
// Tableau pour Excel : point-virgule, accents corrects, et aucune cellule interprétée comme une formule
export function downloadCsv(name, rows) {
  const cell = (v) => { const s = typeof v === 'number' ? String(v).replace('.', ',') : String(v ?? ''); return `"${(typeof v !== 'number' && /^[=+\-@\t]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`; };
  download(`${name}-${new Date().toISOString().slice(0, 10)}.csv`, '\ufeff' + rows.map((r) => r.map(cell).join(';')).join('\r\n'), 'text/csv;charset=utf-8');
}

/* Réduit une photo de l'ordinateur ou du téléphone : une grande taille pour la fiche, une petite pour les cartes.
   clear : garde la transparence (photo détourée du carrousel). */
export async function shrinkImage(file, { clear = false } = {}) {
  const bmp = await createImageBitmap(file);
  const draw = (max, quality) => {
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
    const ctx = c.getContext('2d');
    if (!clear) { ctx.fillStyle = '#e3e8ef'; ctx.fillRect(0, 0, c.width, c.height); } // même fond que la boutique derrière un PNG transparent
    ctx.drawImage(bmp, 0, 0, c.width, c.height);
    const webp = c.toDataURL('image/webp', quality);
    if (webp.startsWith('data:image/webp')) return webp;
    return clear ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', quality); // Safari n'écrit pas le WebP
  };
  // Un document de la base ne dépasse pas 1 Mo
  for (const [max, q] of [[1200, 0.84], [1200, 0.7], [1000, 0.65], [800, 0.6], [600, 0.6]]) {
    const large = draw(max, q);
    if (large.length < 900000) return { large, small: draw(480, 0.8) };
  }
  throw new Error('Image trop lourde.');
}
/* ================= Éléments communs ================= */
export function StatusPill({ status }) {
  return <span className={`adm-pill adm-pill--${status}`}><i aria-hidden="true" />{ORDER_STATUS[status]}</span>;
}
export function Empty({ icon, title, children }) {
  return <div className="adm-empty"><I n={icon} s={30} /><h3>{title}</h3>{children && <p>{children}</p>}</div>;
}
export function Drawer({ open, onClose, title, sub, children, foot }) {
  const ref = useRef(null);
  useTrap(open, ref);
  useEffect(() => {
    if (!open) return undefined;
    const esc = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', esc);
    const bar = window.innerWidth - document.documentElement.clientWidth; // place de la barre de défilement
    document.body.style.overflow = 'hidden'; document.body.style.paddingRight = `${bar}px`;
    return () => { window.removeEventListener('keydown', esc); document.body.style.overflow = ''; document.body.style.paddingRight = ''; };
  }, [open, onClose]);
  return (
    <>
      <div className={'adm-veil' + (open ? ' is-on' : '')} onClick={onClose} />
      <aside ref={ref} className={'adm-drawer' + (open ? ' is-on' : '')} inert={!open} role="dialog" aria-modal="true" aria-label={title}>
        {open && (
          <>
            <div className="adm-drawer__head">
              <div><h2>{title}</h2>{sub && <div className="adm-muted">{sub}</div>}</div>
              <button type="button" className="adm-btn adm-btn--ghost adm-btn--icon" onClick={onClose} aria-label="Fermer"><I n="x" /></button>
            </div>
            <div className="adm-drawer__body">{children}</div>
            {foot && <div className="adm-drawer__foot">{foot}</div>}
          </>
        )}
      </aside>
    </>
  );
}
export function Confirm({ text, onYes, onNo, busy, yes = 'Supprimer', icon = 'trash' }) {
  const ref = useRef(null);
  useTrap(true, ref);
  useEffect(() => {
    // capture : la touche Échap ferme la confirmation, pas la fiche ouverte derrière
    const esc = (e) => { if (e.key === 'Escape') { e.stopPropagation(); onNo(); } };
    window.addEventListener('keydown', esc, true);
    return () => window.removeEventListener('keydown', esc, true);
  });
  return (
    <div className="adm-modal" role="alertdialog" aria-modal="true" aria-label="Confirmation" ref={ref}>
      <div className="adm-modal__box">
        <p>{text}</p>
        <div className="adm-modal__actions">
          <button type="button" className="adm-btn adm-btn--ghost" data-focus onClick={onNo}>Annuler</button>
          <button type="button" className="adm-btn adm-btn--danger" onClick={onYes} disabled={busy}><I n={icon} />{yes}</button>
        </div>
      </div>
    </div>
  );
}
/* Interrupteur. Quand onChange enregistre dans la base, il bascule tout de suite, puis suit la vraie valeur (retour en arrière si c'est refusé). */
export function Toggle({ checked, onChange, label }) {
  const [want, setWant] = useState(null);
  const timer = useRef(0);
  useEffect(() => { setWant(null); return () => clearTimeout(timer.current); }, [checked]);
  const change = (e) => {
    const v = e.target.checked;
    const out = onChange(v);
    if (typeof out?.then !== 'function') return;
    clearTimeout(timer.current);
    setWant(v);
    out.finally(() => { timer.current = setTimeout(() => setWant(null), 700); });
  };
  return (
    <span className="adm-toggle">
      <input type="checkbox" checked={want ?? checked} onChange={change} aria-label={label} />
      <i aria-hidden="true" />
    </span>
  );
}

/* Barre qui apparaît quand une page a des modifications non enregistrées */
export function SaveBar({ dirty, busy, onSave, onReset }) {
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  return (
    <div className={'adm-savebar' + (dirty ? ' is-on' : '')} inert={!dirty}>
      <span>Modifications non enregistrées</span>
      <button type="button" className="adm-btn adm-btn--ghost" onClick={onReset} disabled={busy}>Annuler</button>
      <button type="button" className="adm-btn adm-btn--primary" onClick={onSave} disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button>
    </div>
  );
}
export const Text = ({ label, hint, small, error, full, area, ...rest }) => (
  <label className={'adm-field' + (full ? ' adm-field--full' : '')}><span>{label}{small && <small>{small}</small>}</span>
    {area ? <textarea className="adm-input adm-textarea" rows={3} aria-invalid={!!error} {...rest} /> : <input className="adm-input" aria-invalid={!!error} {...rest} />}
    {error && <em className="adm-error">{error}</em>}
    {hint && <small>{hint}</small>}
  </label>
);
