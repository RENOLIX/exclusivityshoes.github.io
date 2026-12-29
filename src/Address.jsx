/* Téléphone et adresse : mêmes champs dans la commande et dans le compte client.
   Pays, indicatif, ville et département se choisissent dans une liste ; le reste se tape. */
import { useEffect, useMemo, useState } from 'react';
import Combobox from './Combobox.jsx';
import { SHOP } from './config.js';
import { fullPhone, norm } from './lib/shop.js';

export const EMPTY_ADDRESS = { prenom: '', nom: '', dial: 'FR', tel: '', paysCode: 'FR', region: '', adresse: '', complement: '', cp: '', ville: '' };
// Nom de la subdivision selon le pays (département en France, wilaya en Algérie…)
const REGION_LABEL = {
  FR: 'Département', DZ: 'Wilaya', MA: 'Province ou préfecture', TN: 'Gouvernorat', EG: 'Gouvernorat',
  BE: 'Province', ES: 'Province', IT: 'Province', NL: 'Province', CA: 'Province', CH: 'Canton', DE: 'Land',
  US: 'État', BR: 'État', MX: 'État', AU: 'État ou territoire', IN: 'État ou territoire', PT: 'District'
};
const SHOW_CODE = ['US', 'CA', 'AU', 'BR', 'MX', 'IT', 'CH']; // codes courts utiles à afficher (ex. CA, TX)
const NUMERIC_CP = ['FR', 'BE', 'CH', 'LU', 'DE', 'ES', 'IT', 'DZ', 'MA', 'TN', 'US', 'MC'];
const FRENCH_CP = ['FR', 'GP', 'MQ', 'GF', 'RE', 'YT']; // la ville se choisit d'après le code postal
const CP5 = ['FR', 'ES', 'IT', 'DE', 'DZ', 'MA', 'MC', 'GP', 'MQ', 'GF', 'RE', 'YT'];

// Liste des pays, indicatifs et subdivisions, chargée seulement quand un formulaire d'adresse s'affiche
export function useGeo() {
  const [geo, setGeo] = useState(null);
  useEffect(() => {
    let on = true;
    import('./geo.json').then((m) => { if (on) setGeo(m.default); }).catch(() => {});
    return () => { on = false; };
  }, []);
  return geo;
}
export const countryName = (geo, code) => geo?.countries.find((c) => c[0] === code)?.[1] || (code === 'FR' ? 'France' : code);
export const regionName = (geo, country, code) => geo?.regions[country]?.find((r) => r[0] === code)?.[1] || '';
export const dialOf = (geo, code) => geo?.countries.find((c) => c[0] === code)?.[2] || (code === 'FR' ? '33' : '');

// Villes par code postal : fichiers du site (tools/villes.mjs), un par groupe de deux chiffres, demandé dès que ceux-ci sont tapés
const files = new Map();
const townFile = (p) => {
  if (!files.has(p)) {
    files.set(p, fetch(`${import.meta.env.BASE_URL}villes/${p}.json`).then((r) => {
      if (r.ok) return r.json();
      if (r.status === 404) return {};
      throw new Error('indisponible');
    }).catch(() => { files.delete(p); return {}; }));
  }
  return files.get(p);
};
const towns = (cp) => townFile(cp.slice(0, 2)).then((all) => (all[cp] || []).map((t) => { const [name, region] = t.split('|'); return { name, region }; }));

const NEEDED = {
  email: 'Indiquez votre adresse e-mail.', prenom: 'Indiquez votre prénom.', nom: 'Indiquez votre nom.', dial: 'Choisissez l\'indicatif.', tel: 'Indiquez un numéro pour le livreur.',
  paysCode: 'Choisissez un pays dans la liste.', adresse: 'Indiquez le numéro et la rue.', cp: 'Indiquez le code postal.', ville: 'Indiquez la ville.', region: 'Choisissez dans la liste.'
};
export const FIELDS = Object.keys(NEEDED); // dans l'ordre de la page
export function checkAddress(v, geo) {
  const errs = {};
  for (const [k, msg] of Object.entries(NEEDED)) {
    if (k in v && !String(v[k]).trim() && (k !== 'region' || geo?.regions[v.paysCode]?.length)) errs[k] = msg;
  }
  if (v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim())) errs.email = 'Vérifiez l\'adresse : elle doit ressembler à nom@exemple.fr.';
  const digits = v.tel.replace(/\D/g, '');
  if (v.tel && (digits.length < 6 || digits.length > 15)) errs.tel = 'Vérifiez ce numéro.';
  if (v.tel && v.dial === 'FR' && !/^(\+|00)/.test(v.tel.trim()) && digits.replace(/^0/, '').length !== 9) errs.tel = 'Un numéro français a 10 chiffres.';
  if (v.cp && CP5.includes(v.paysCode) && !/^\d{5}$/.test(v.cp.replace(/\s/g, ''))) errs.cp = 'Le code postal a 5 chiffres.';
  return errs;
}
export const phoneOf = (v, geo) => fullPhone(dialOf(geo, v.dial), v.tel);

export function Field({ id, label, full, error, value, onChange, as: Tag = 'input', ...rest }) {
  return (
    <div className={full ? 'full' : ''}>
      <label className="label" htmlFor={id}>{label}</label>
      <Tag className={'input' + (Tag === 'textarea' ? ' input--area' : '')} id={id} name={id} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={!!error} aria-describedby={error ? id + '-err' : undefined} {...rest} />
      {error && <p className="field-error" id={id + '-err'}>{error}</p>}
    </div>
  );
}
const Pick = ({ error, full, ...rest }) => <div className={full ? 'full' : ''}><Combobox invalid={!!error} {...rest} />{error && <p className="field-error">{error}</p>}</div>;

/* v : valeurs, set({ champ: valeur }), errs : { champ: message } */
export function NameFields({ v, set, errs }) {
  return (
    <>
      <Field id="prenom" label="Prénom" autoComplete="given-name" maxLength={60} value={v.prenom} onChange={(x) => set({ prenom: x })} error={errs.prenom} />
      <Field id="nom" label="Nom" autoComplete="family-name" maxLength={60} value={v.nom} onChange={(x) => set({ nom: x })} error={errs.nom} />
    </>
  );
}
export function PhoneField({ v, set, errs, geo }) {
  const options = useMemo(() => (geo ? geo.countries.filter((c) => c[2]).map(([value, label, dial]) => ({ value, label: `${label} (+${dial})`, short: `+${dial}` })) : [{ value: 'FR', label: 'France (+33)', short: '+33' }]), [geo]);
  return (
    <div className="full tel">
      <Pick id="dial" label="Indicatif" options={options} value={v.dial} placeholder="Pays" onChange={(x) => set({ dial: x })} error={errs.dial} wide />
      <Field id="tel" label="Téléphone" type="tel" autoComplete="tel-national" maxLength={22} value={v.tel} onChange={(x) => set({ tel: x.replace(/[^\d+ .()-]/g, '') })} error={errs.tel} />
    </div>
  );
}
export function AddressFields({ v, set, errs, geo }) {
  const country = v.paysCode;
  const cp = v.cp.replace(/\s/g, '');
  const countries = useMemo(() => {
    const all = (geo?.countries || [['FR', 'France']]).map(([value, label]) => ({ value, label }));
    const open = SHOP.countries.length ? all.filter((c) => SHOP.countries.includes(c.value)) : all;
    return open.length ? open : all;
  }, [geo]);
  const regions = useMemo(() => (geo?.regions[country] || []).map(([code, label]) => ({ value: code, label, hint: /^\d/.test(code) || SHOW_CODE.includes(country) ? code : undefined })), [geo, country]);
  const [list, setList] = useState({ cp: '', towns: [] });

  // Pays qui n'est pas (ou plus) livré : on prend le premier de la liste
  useEffect(() => { if (geo && country && !countries.some((c) => c.value === country)) set({ paysCode: countries[0].value, region: '' }); }, [geo, countries, country]); // eslint-disable-line react-hooks/exhaustive-deps
  // Code postal français complet : on propose les villes et on remplit le département
  useEffect(() => {
    if (FRENCH_CP.includes(country) && /^\d{2}/.test(cp)) townFile(cp.slice(0, 2));
    if (!FRENCH_CP.includes(country) || !/^\d{5}$/.test(cp)) { setList({ cp: '', towns: [] }); return undefined; }
    let on = true;
    towns(cp).then((found) => {
      if (!on) return;
      setList({ cp, towns: found });
      if (!found.length) return;
      const same = found.find((t) => norm(t.name) === norm(v.ville));
      const patch = { ville: same ? same.name : found.length === 1 ? found[0].name : '' };
      if (country === 'FR') patch.region = (same || found[0]).region;
      set(patch);
    });
    return () => { on = false; };
  }, [country, cp]); // eslint-disable-line react-hooks/exhaustive-deps

  const cities = list.cp === cp ? list.towns.map((t) => ({ value: t.name, label: t.name })) : [];
  return (
    <>
      <Pick id="paysCode" full label="Pays" options={countries} value={country} placeholder="Rechercher un pays" error={errs.paysCode}
        onChange={(x) => set({ paysCode: x, region: '', cp: '', ville: '', ...(v.tel ? {} : { dial: x }) })} />
      <Field id="adresse" label="Numéro et rue" full autoComplete="address-line1" maxLength={160} value={v.adresse} onChange={(x) => set({ adresse: x })} error={errs.adresse} />
      <Field id="complement" label="Bâtiment, étage, interphone (facultatif)" full autoComplete="address-line2" maxLength={160} value={v.complement} onChange={(x) => set({ complement: x })} />
      <Field id="cp" label="Code postal" autoComplete="postal-code" inputMode={NUMERIC_CP.includes(country) ? 'numeric' : 'text'} maxLength={12} value={v.cp} onChange={(x) => set({ cp: x })} error={errs.cp} />
      {cities.length
        ? <Pick key={cp} id="ville" label="Ville" options={cities} value={v.ville} placeholder="Choisir la ville" onChange={(x) => set({ ville: x, ...(country === 'FR' ? { region: list.towns.find((t) => t.name === x)?.region || v.region } : {}) })} error={errs.ville} />
        : <Field id="ville" label="Ville" autoComplete="address-level2" maxLength={80} value={v.ville} onChange={(x) => set({ ville: x })} error={errs.ville} />}
      {regions.length > 0 && <Pick key={country} id="region" full label={REGION_LABEL[country] || 'Région'} options={regions} value={v.region} placeholder="Nom ou numéro" onChange={(x) => set({ region: x })} error={errs.region} />}
    </>
  );
}
