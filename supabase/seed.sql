-- Catalogue de départ (2 paires) et codes promo. Ne remplace pas ce qui existe déjà.
-- Fichier produit par tools/seed.mjs.
insert into public.products (id, model, name, color, family, swatch, cat, style, price, compare_at, description, stock, images, is_new, active, position) values
  ('nike-air-max-90-drift', 'Air Max 90 Drift', 'Nike Air Max 90 Drift', 'Noir et vert canard', 'Noir', array['#1b1c1f', '#1d4a52']::text[], 'homme', 'Basse', 149.99, null, 'Tige en ripstop gris, empiècements vert canard et bande noire. Bulle Air visible au talon, semelle crantée, tirants à la languette et au talon pour l''enfiler d''un geste.', '{"40":5,"41":5,"42":5,"43":5,"44":5,"45":5,"46":5}'::jsonb, array['air-max-90-drift-profil', 'air-max-90-drift-profil-droit', 'air-max-90-drift-dessus', 'air-max-90-drift-semelle']::text[], true, true, 0),
  ('nike-air-max-plus', 'Air Max Plus', 'Nike Air Max Plus', 'Lavande, blanc et gris', 'Violet', array['#cfd0ee', '#5f6063']::text[], 'homme', 'Basse', 189.99, null, 'Mesh lavande traversé de nervures dégradées, renforts gris et lacets blancs. Bulles Air visibles à l''avant et au talon, semelle blanche sur crampons noirs.', '{"40":5,"41":5,"42":5,"43":5,"44":5,"45":5,"46":5}'::jsonb, array['air-max-plus-profil', 'air-max-plus-profil-droit', 'air-max-plus-dessus', 'air-max-plus-semelle']::text[], true, true, 1)
on conflict (id) do nothing;

insert into public.promos (code, percent, active) values
  ('BIENVENUE10', 10, true)
on conflict (code) do nothing;
