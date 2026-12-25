/* Écrit supabase/seed.sql à partir du catalogue de départ : node tools/seed.mjs */
import { writeFileSync } from 'node:fs';
import { SEED_PRODUCTS, SEED_PROMOS } from '../src/data.js';

const q = (v) => (v == null ? 'null' : `'${String(v).replace(/'/g, "''")}'`);
const arr = (v) => `array[${v.map(q).join(', ')}]::text[]`;
const rows = SEED_PRODUCTS.map((p) => `  (${[q(p.id), q(p.model), q(p.name), q(p.color), q(p.family), arr(p.swatch), q(p.cat), q(p.style), p.price, p.compareAt ?? 'null',
  q(p.desc), `${q(JSON.stringify(p.stock))}::jsonb`, arr(p.images), !!p.isNew, true, p.position].join(', ')})`);
writeFileSync(new URL('../supabase/seed.sql', import.meta.url), `-- Catalogue de départ (${rows.length} ${rows.length > 1 ? 'paires' : 'paire'}) et codes promo. Ne remplace pas ce qui existe déjà.
-- Fichier produit par tools/seed.mjs.
insert into public.products (id, model, name, color, family, swatch, cat, style, price, compare_at, description, stock, images, is_new, active, position) values
${rows.join(',\n')}
on conflict (id) do nothing;

insert into public.promos (code, percent, active) values
${SEED_PROMOS.map((p) => `  (${q(p.code)}, ${p.percent}, ${p.active})`).join(',\n')}
on conflict (code) do nothing;
`);
