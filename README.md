# Exclusivityshoes

Boutique en ligne de baskets : accueil, catalogue avec filtres, fiches produit, favoris, panier, commande, suivi et espace administrateur.

React 19 et Vite 8. La base de données est Supabase, le paiement passe par PayPal. Sans base reliée, le site tourne en **démonstration** : tout fonctionne, mais les commandes restent dans le navigateur du visiteur.

## Lancer le site sur son ordinateur

```
npm install
npm run dev
```

| Commande | Effet |
| --- | --- |
| `npm run dev` | site en développement |
| `npm test` | tests des règles de la boutique (prix, stock, filtres, pointures) |
| `npm run build` | version à publier, dans `dist/` |
| `npm run preview` | aperçu de la version à publier |

## Avant d'ouvrir

1. **Informations de la boutique** : remplir [`src/config.js`](src/config.js) (contact, réseaux, mentions légales, adresse PayPal). Ce qui manque est surligné « à compléter » dans les pages légales, et rappelé à la fin de `npm run build`.
2. **Base de données** : suivre la partie suivante.
3. **Produits** : remplacer les 15 paires d'exemple depuis `/admin`. Leurs noms, prix, stocks et images sont inventés pour la démonstration.
4. **Conditions** : relire la livraison, les retours et les conditions de vente ([`src/Info.jsx`](src/Info.jsx)). Les tarifs de livraison sont dans `src/config.js` **et** dans `supabase/schema.sql` (fonction `create_order`), à modifier ensemble.

## Relier Supabase

1. Créer un projet sur [supabase.com](https://supabase.com).
2. Dans **SQL Editor**, exécuter `supabase/schema.sql`, puis `supabase/seed.sql` (paires d'exemple, facultatif).
3. Dans **Authentication**, **Sign In / Providers**, **Email** : désactiver « Confirm email ».
4. Dans **Project Settings**, **API Keys**, copier l'adresse du projet et la clé « publishable ».
   - sur l'ordinateur : dans un fichier `.env` (modèle : `.env.example`) ;
   - pour le site en ligne : dans GitHub, **Settings**, **Secrets and variables**, **Actions**, onglet **Variables**, créer `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`.
5. Ouvrir `/admin` : le premier compte créé devient administrateur. **À faire tout de suite après l'ouverture**, avant de partager l'adresse du site.

La base recalcule elle-même les prix, la remise et la livraison, vérifie le stock et le réserve à la commande. Une commande annulée remet les paires en stock.

## Paiement

Avec `paypalEmail` rempli, le client est envoyé vers PayPal avec le montant et le numéro de commande. PayPal ne prévient pas le site : avant d'expédier, vérifiez dans votre compte PayPal que le paiement est bien arrivé, avec la même référence et le même montant.

Sans adresse PayPal, la commande est enregistrée et le client est prévenu qu'il réglera après confirmation.

## Mettre en ligne avec GitHub Pages

Dans **Settings**, **Pages**, choisir **Source : GitHub Actions**, puis relancer le workflow « Vérifier et publier » (onglet **Actions**). Ensuite, chaque envoi sur `main` met le site à jour. Avec un nom de domaine, l'indiquer au même endroit : les adresses s'adaptent toutes seules.

Une paire ajoutée dans l'admin est visible tout de suite. Pour que Google et les aperçus de liens (WhatsApp, Instagram) la connaissent aussi, relancer le workflow : il crée une page pour chaque paire du catalogue.

## Où se trouve quoi

| Fichier | Contenu |
| --- | --- |
| `src/config.js` | réglages de la boutique |
| `src/data.js` | paires d'exemple et carrousel d'accueil |
| `src/lib/shop.js` | règles : prix, stock, panier, filtres, pointures |
| `src/lib/supabase.js`, `src/lib/local.js` | accès aux données (vraie base, démonstration) |
| `src/admin/` | espace administrateur |
| `supabase/` | tables, règles de sécurité et fonctions |
| `tools/pages.mjs` | pages fixes, plan du site, page 404 |

Les images des paires d'exemple sont des créations 3D sans marque, faites pour ce site.

Les logos de la bande sous le carrousel appartiennent à leurs marques. La liste est dans `src/data.js` (`BRANDS`) : ne gardez que les marques réellement vendues.
