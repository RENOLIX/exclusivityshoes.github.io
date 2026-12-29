/* Refait public/villes : pour chaque code postal français, ses communes et leur département, rangés par les deux premiers
   chiffres. À relancer une fois par an : node tools/villes.mjs. Source : geo.api.gouv.fr (Insee, La Poste), Licence Ouverte. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const file = process.argv[2]; // facultatif : une copie déjà téléchargée
const all = file ? JSON.parse(readFileSync(file, 'utf8'))
  : await (await fetch('https://geo.api.gouv.fr/communes?fields=nom,codeDepartement,codesPostaux')).json();
if (all.length < 30000) throw new Error(`Liste incomplète : ${all.length} communes`);
const parts = {};
for (const c of all) for (const cp of c.codesPostaux || []) ((parts[cp.slice(0, 2)] ||= {})[cp] ||= []).push(`${c.nom}|${c.codeDepartement}`);
const dir = new URL('../public/villes/', import.meta.url);
mkdirSync(dir, { recursive: true });
for (const [p, list] of Object.entries(parts)) {
  const sorted = Object.keys(list).sort().map((cp) => [cp, list[cp].sort((a, b) => a.localeCompare(b, 'fr'))]);
  writeFileSync(new URL(`${p}.json`, dir), JSON.stringify(Object.fromEntries(sorted)));
}
console.log(`${Object.keys(parts).length} fichiers, ${Object.values(parts).reduce((n, l) => n + Object.keys(l).length, 0)} codes postaux`);
