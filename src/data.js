/* Catalogue de départ d'Exclusivityshoes.
   Ces paires sont des modèles d'exemple (noms, prix et stocks à remplacer) : elles remplissent la boutique
   au premier lancement, ensuite tout se gère depuis la page admin (/admin). */
export { FREE_SHIP, RETURN_DAYS, SHIPPING, SHOP } from './config.js';
export { discountPct, inCat, onSale } from './lib/shop.js';

export const CATS = { homme: 'Homme', femme: 'Femme', enfant: 'Enfant', mixte: 'Mixte' };
export const STYLES = ['Basse', 'Montante', 'Running'];
export const FAMILIES = { Blanc: '#f6f6f4', Noir: '#17181c', Gris: '#9aa1ad', Bleu: '#2436d9', Vert: '#1f5c43', Rouge: '#b3202c', Orange: '#f0641e', Jaune: '#f2bf1f', Rose: '#eab4bd', Violet: '#a99be0', Beige: '#cbb592' };
export const ALL_SIZES = ['28', '29', '30', '31', '32', '33', '34', '35', '36', '37', '38', '39', '40', '41', '42', '43', '44', '45', '46', '47', '48'];
export const SIZE_RUN = { homme: ['40', '41', '42', '43', '44', '45', '46'], femme: ['36', '37', '38', '39', '40', '41'], enfant: ['28', '29', '30', '31', '32', '33', '34', '35'], mixte: ['37', '38', '39', '40', '41', '42', '43', '44', '45'] };

const stock = (cat, q) => Object.fromEntries(SIZE_RUN[cat].map((s, i) => [s, q[i] ?? 4]));
const shots = (id) => [`${id}-profil`, `${id}-trois-quarts`, `${id}-arriere`];

const P = 'Parvis', C = 'Cadence', R = 'Rempart';
const mini = (model) => `${model} Mini`; // version enfant : mêmes lignes, autres pointures et coloris
const line = (model) => model.replace(' Mini', '');
const TEXT = {
  [P]: 'Basket basse à semelle cousue, col rembourré et bout perforé pour laisser respirer le pied.',
  [C]: 'Basket de running à tige en maille, renforts souples et semelle épaisse qui amortit chaque pas.',
  [R]: 'Basket montante qui maintient la cheville, col rembourré et laçage sur huit rangs.'
};
const STYLE = { [P]: 'Basse', [C]: 'Running', [R]: 'Montante' };
const pair = (model, color, family, swatch, cat, price, q, desc, more = {}) => {
  const id = `${model}-${color}`.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-');
  return { id, model, name: `${model} ${color}`, color, family, swatch, cat, style: STYLE[line(model)], price, stock: stock(cat, q), images: shots(id), desc: `${desc} ${TEXT[line(model)]}`, active: true, ...more };
};

export const SEED_PRODUCTS = [
  pair(R, 'Outremer', 'Bleu', ['#f4f4f1', '#2436d9'], 'homme', 129.9, [3, 5, 6, 5, 4, 2, 1], 'Cuir blanc et empiècements bleu outremer.', { isNew: true }),
  pair(C, 'Braise', 'Orange', ['#23262d', '#f0641e'], 'homme', 119.9, [2, 4, 6, 6, 3, 2, 0], 'Maille anthracite, lames orange vif et semelle crème.', { isNew: true }),
  pair(P, 'Sapin', 'Vert', ['#f4f2ea', '#1f5c43'], 'mixte', 89.9, [3, 4, 5, 4, 6, 5, 4, 3, 2], 'Cuir blanc cassé, contrefort et bande vert sapin.', { isNew: true }),
  pair(C, 'Lilas', 'Violet', ['#efecf8', '#a99be0'], 'femme', 119.9, [2, 4, 5, 4, 2, 0], 'Maille blanche, renforts lilas et semelle bicolore.', { isNew: true }),
  pair(P, 'Craie', 'Blanc', ['#f6f6f4', '#dfe3ea'], 'mixte', 84.9, [4, 6, 6, 7, 8, 8, 6, 5, 3], 'Tout en cuir blanc, relevé de surpiqûres ton sur ton.'),
  pair(R, 'Charbon', 'Noir', ['#1b1d22', '#f1f1ee'], 'mixte', 124.9, [2, 3, 3, 4, 5, 5, 4, 2, 1], 'Cuir noir, bande et semelle blanches.'),
  pair(P, 'Rose thé', 'Rose', ['#f3c9cf', '#f7f1e8'], 'femme', 89.9, [2, 4, 5, 4, 3, 1], 'Cuir rose poudré, semelle crème et lacets assortis.'),
  pair(C, 'Orage', 'Gris', ['#a7aebb', '#2f5fd0'], 'homme', 99.9, [1, 3, 4, 4, 2, 0, 1], 'Maille gris perle, renforts gris acier et touches de bleu.', { compareAt: 119.9 }),
  pair(P, 'Noisette', 'Beige', ['#cdb391', '#b9763a'], 'homme', 69.9, [2, 0, 3, 3, 1, 0, 0], 'Cuir beige sable, renforts noisette et dessous gomme.', { compareAt: 89.9 }),
  pair(R, 'Cerise', 'Rouge', ['#f5f3f0', '#b3202c'], 'femme', 129.9, [2, 3, 4, 4, 2, 1], 'Cuir blanc et empiècements rouge cerise.'),
  pair(C, 'Nuit', 'Noir', ['#15161a', '#3a3e48'], 'mixte', 119.9, [2, 3, 4, 5, 6, 6, 4, 3, 2], 'Noir de la maille à la semelle, reflets discrets sur les lames.'),
  pair(P, 'Marine', 'Bleu', ['#1d2a4d', '#f4f4f1'], 'homme', 89.9, [3, 4, 5, 5, 4, 3, 2], 'Cuir bleu marine, bande et semelle blanches.'),
  pair(mini(P), 'Citron', 'Jaune', ['#f5f4ee', '#f2bf1f'], 'enfant', 59.9, [2, 3, 4, 4, 5, 4, 3, 2], 'Cuir blanc, contrefort et bande jaune citron.'),
  pair(mini(C), 'Corail', 'Rose', ['#f0705a', '#22356b'], 'enfant', 54.9, [1, 3, 3, 4, 4, 2, 2, 0], 'Maille rosée, renforts corail et semelle marine.', { compareAt: 69.9 }),
  pair(mini(R), 'Ciel', 'Bleu', ['#f3f5f6', '#74b7e6'], 'enfant', 69.9, [2, 2, 3, 4, 4, 3, 2, 1], 'Cuir blanc et empiècements bleu ciel.')
].map((p, i) => ({ ...p, position: i }));

export const SEED_PROMOS = [{ code: 'BIENVENUE10', percent: 10, active: true }];

/* Carrousel d'accueil. cut : basket détourée (public/img/hero-*.webp) ; from / to : couleurs du décor. */
export const SLIDES = [
  { product: 'rempart-outremer', cut: 'hero-rempart-outremer', word: 'REMPART', tag: 'Nouveauté', title: 'Rempart Outremer',
    text: 'La montante en cuir blanc et bleu, faite pour qu\'on la remarque.', from: '#1b28c9', to: '#0a0f4d', glow: '#5b6bff' },
  { product: 'cadence-braise', cut: 'hero-cadence-braise', word: 'CADENCE', tag: 'Nouveauté', title: 'Cadence Braise',
    text: 'Maille anthracite et lames orange, sur une semelle qui amortit.', from: '#c9440c', to: '#4a1204', glow: '#ff9a52' },
  { product: 'parvis-sapin', cut: 'hero-parvis-sapin', word: 'PARVIS', tag: 'Pour elle et lui', title: 'Parvis Sapin',
    text: 'La basse du quotidien, du 37 au 45.', from: '#1f6a4c', to: '#06251a', glow: '#66c79b' },
  { product: 'cadence-lilas', cut: 'hero-cadence-lilas', word: 'CADENCE', tag: 'Nouveauté', title: 'Cadence Lilas',
    text: 'Maille blanche et renforts lilas, légère du matin au soir.', from: '#6a57b8', to: '#241a4f', glow: '#c9bdff' }
];
/* Bande de logos sous le carrousel : [fichier de public/img/marques, nom, largeur, hauteur].
   Ne gardez que les marques réellement vendues : supprimer une ligne suffit. */
export const BRANDS = [
  ['nike', 'Nike', 124, 44], ['adidas', 'Adidas', 80, 54], ['lacoste', 'Lacoste', 138, 24], ['puma', 'Puma', 99, 49],
  ['new-balance', 'New Balance', 95, 52], ['jordan', 'Jordan', 58, 54], ['asics', 'Asics', 122, 41], ['converse', 'Converse', 80, 54],
  ['vans', 'Vans', 83, 47], ['reebok', 'Reebok', 100, 50], ['on', 'On', 28, 54], ['salomon', 'Salomon', 138, 16],
  ['hoka', 'Hoka', 124, 34], ['fila', 'Fila', 113, 37], ['onitsuka-tiger', 'Onitsuka Tiger', 80, 50], ['le-coq-sportif', 'Le Coq Sportif', 67, 54],
  ['the-north-face', 'The North Face', 98, 46], ['saucony', 'Saucony', 138, 33], ['under-armour', 'Under Armour', 92, 54], ['mizuno', 'Mizuno', 97, 53],
  ['diadora', 'Diadora', 117, 40], ['skechers', 'Skechers', 138, 13], ['kappa', 'Kappa', 69, 54], ['umbro', 'Umbro', 83, 54],
  ['champion', 'Champion', 138, 25], ['birkenstock', 'Birkenstock', 138, 22], ['crocs', 'Crocs', 138, 25]
];
// Grande bannière de l'accueil
export const FEATURE = { product: 'rempart-charbon', cut: 'hero-rempart-charbon' };

/* Commandes */
export const ORDER_STATUS = { nouvelle: 'Nouvelle', preparation: 'En préparation', expediee: 'Expédiée', livree: 'Livrée', annulee: 'Annulée' };
export const PAYMENTS = { paypal: 'PayPal', attente: 'À régler après confirmation' };

const eur = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
export const fmt = (n) => eur.format(n);
export const plural = (n, one, many) => `${n} ${n > 1 ? many : one}`;
