# Exclusivityshoes

Boutique en ligne de baskets : accueil, catalogue avec filtres, fiches produit, favoris, panier, commande, compte client, suivi et espace administrateur.

React 19 et Vite 8. Les produits, commandes et comptes sont dans Firebase (forfait gratuit), le paiement passe par PayPal.

## Lancer le site sur son ordinateur

```
npm install
npm run dev
```

| Commande | Effet |
| --- | --- |
| `npm run dev` | site en développement, relié à la vraie base |
| `npm test` | tests des règles de la boutique (prix, stock, filtres, pointures) |
| `npm run build` | version à publier, dans `dist/` |
| `npm run preview` | aperçu de la version à publier |

## L'admin

L'adresse est `/admin`. Le tout premier compte créé à cette adresse devient administrateur, avec un nom, un e-mail et un mot de passe ; ensuite la page ne sert plus qu'à se connecter.

- **Tous** : tableau de bord, commandes, produits, clients, messages.
- **Administrateur seulement** : codes promo, abonnés, page d'accueil, réglages (contact, livraison, pays, PayPal, mentions légales, sauvegarde) et équipe.

Avant d'ouvrir : remplir **Réglages** (compte PayPal et mentions légales). Ce qui manque est surligné « à compléter » dans les pages légales.

## La base Firebase

- **Authentication** : fournisseur « Adresse e-mail/Mot de passe ». Aucune confirmation par e-mail n'est demandée.
- **Firestore** : les droits sont dans [`firebase/firestore.rules`](firebase/firestore.rules). Après une modification, copier le fichier dans la console Firebase, **Firestore**, **Règles**, puis **Publier**.
- La clé dans `src/lib/rest.js` est publique, comme pour tout site Firebase : ce sont les règles qui protègent les données.

La base vérifie elle-même les prix, la remise, la livraison et le stock à chaque commande. Une commande annulée remet les paires en stock.

Le forfait gratuit n'a pas de sauvegarde automatique : télécharger une copie depuis **Réglages** une fois par mois.

## Paiement

Pas de paiement à la livraison. Avec un compte PayPal dans **Réglages**, le client est envoyé vers PayPal avec le montant et le numéro de commande. PayPal ne prévient pas le site : avant d'expédier, vérifier dans PayPal que le paiement est bien arrivé, avec la même référence et le même montant, puis marquer la commande « Payée ».

Sans compte PayPal, la commande est enregistrée et le client est prévenu qu'il réglera après confirmation.

## Mettre en ligne avec GitHub Pages

Chaque envoi sur `main` lance les tests puis met le site à jour. Le site est sur https://exclusivityshoes.store : domaine acheté chez Namecheap (quatre enregistrements A vers GitHub Pages, `www` en CNAME vers `renolix.github.io`), indiqué dans **Settings**, **Pages**. Pour changer de domaine, le modifier à ces deux endroits puis relancer le workflow : les adresses s'adaptent toutes seules. L'ajouter aussi dans Firebase, **Authentication**, **Paramètres**, **Domaines autorisés**.

Une paire ajoutée dans l'admin est visible tout de suite. Pour que Google et les aperçus de liens (WhatsApp, Instagram) la connaissent aussi, relancer le workflow « Vérifier et publier » : il crée une page pour chaque paire du catalogue.

## Villes et départements

Le code postal français remplit la ville et le département à partir de `public/villes`, sans service extérieur. Une fois par an : `node tools/villes.mjs`. Source : geo.api.gouv.fr (Insee, La Poste), Licence Ouverte.

## Les tests

`tests/shop.test.js` vérifie les calculs. `tests/base/` se lance sur GitHub, avec une base d'essai séparée de la vraie : `regles.mjs` essaie chaque droit et chaque triche, `parcours.mjs` ouvre le site dans Chrome et fait tout le parcours, de l'inscription à chaque page de l'admin. Les captures d'écran sont jointes au résultat.

## Où se trouve quoi

| Fichier | Contenu |
| --- | --- |
| `src/config.js`, `src/data.js` | réglages, catalogue et accueil de départ, remplacés par ceux de l'admin |
| `src/lib/shop.js` | règles : prix, stock, panier, filtres, pointures |
| `src/lib/rest.js` | lecture du catalogue, sans module Firebase |
| `src/lib/backend.js`, `firebase.js`, `live.js` | comptes, commandes, admin en direct |
| `src/admin/` | espace administrateur |
| `firebase/firestore.rules` | droits de la base |
| `tools/pages.mjs` | pages fixes, plan du site, page 404 |

Les logos de la bande sous le carrousel appartiennent à leurs marques. La liste est dans `src/data.js` (`BRANDS`) : ne garder que les marques réellement vendues.
