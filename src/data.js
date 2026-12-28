/* Catalogue de départ d'Exclusivityshoes : il est copié dans la base à la création du premier compte administrateur,
   ensuite tout se gère depuis la page admin (/admin). */
export { FREE_SHIP, RETURN_DAYS, SHIPPING, SHOP, telLink, waLink } from './config.js';
export { discountPct, inCat, onSale } from './lib/shop.js';

export const CATS = { homme: 'Homme', femme: 'Femme', enfant: 'Enfant', mixte: 'Mixte' };
export const STYLES = ['Basse', 'Montante', 'Running'];
export const FAMILIES = { Blanc: '#f6f6f4', Noir: '#17181c', Gris: '#9aa1ad', Bleu: '#2436d9', Vert: '#1f5c43', Rouge: '#b3202c', Orange: '#f0641e', Jaune: '#f2bf1f', Rose: '#eab4bd', Violet: '#a99be0', Beige: '#cbb592' };
export const ALL_SIZES = ['28', '29', '30', '31', '32', '33', '34', '35', '36', '37', '38', '39', '40', '41', '42', '43', '44', '45', '46', '47', '48'];
export const SIZE_RUN = { homme: ['40', '41', '42', '43', '44', '45', '46'], femme: ['36', '37', '38', '39', '40', '41'], enfant: ['28', '29', '30', '31', '32', '33', '34', '35'], mixte: ['37', '38', '39', '40', '41', '42', '43', '44', '45'] };

const each = (cat, n, sizes = SIZE_RUN[cat]) => Object.fromEntries(sizes.map((s) => [s, n])); // n paires par pointure
const views = (id) => ['profil', 'profil-droit', 'dessus', 'semelle'].map((v) => `${id}-${v}`);
/* Une entrée par coloris. Les coloris d'un même modèle partagent « model » : la fiche les propose côte à côte.
   images : fichiers de public/img, chacun en deux tailles (nom.webp et nom-s.webp). */
export const SEED_PRODUCTS = [
  { id: 'nike-air-max-90-drift', model: 'Air Max 90 Drift', name: 'Nike Air Max 90 Drift', color: 'Noir et vert canard', family: 'Noir', swatch: ['#1b1c1f', '#1d4a52'],
    cat: 'homme', style: 'Basse', price: 149.99, stock: each('homme', 5), isNew: true,
    images: views('air-max-90-drift'),
    desc: 'Tige en ripstop gris, empiècements vert canard et bande noire. Bulle Air visible au talon, semelle crantée, tirants à la languette et au talon pour l\'enfiler d\'un geste.' },
  { id: 'nike-air-max-plus', model: 'Air Max Plus', name: 'Nike Air Max Plus', color: 'Lavande, blanc et gris', family: 'Violet', swatch: ['#cfd0ee', '#5f6063'],
    cat: 'homme', style: 'Basse', price: 189.99, stock: each('homme', 5), isNew: true,
    images: views('air-max-plus'),
    desc: 'Mesh lavande traversé de nervures dégradées, renforts gris et lacets blancs. Bulles Air visibles à l\'avant et au talon, semelle blanche sur crampons noirs.' },
  { id: 'nike-air-force-1-07-flyease', model: 'Air Force 1 \'07 FlyEase', name: 'Nike Air Force 1 \'07 FlyEase', color: 'Blanc', family: 'Blanc', swatch: ['#ffffff', '#dcdce4'],
    cat: 'femme', style: 'Basse', price: 119.99, stock: each('femme', 5), isNew: true,
    images: views('air-force-1-07-flyease'),
    desc: 'La Air Force 1 toute blanche, en version FlyEase, pensée pour s\'enfiler facilement. Bout perforé, Swoosh ton sur ton, plaque AF1 sur les lacets et semelle épaisse marquée AIR.' },
  { id: 'nike-p-6000', model: 'P-6000', name: 'Nike P-6000', color: 'Blanc, beige rosé et argent', family: 'Beige', swatch: ['#ece9e6', '#d9c6bd'],
    cat: 'femme', style: 'Basse', price: 119.99, stock: each('femme', 5), isNew: true,
    images: views('p-6000'),
    desc: 'Mesh beige rosé, empiècements blancs et Swoosh argenté souligné de mauve. Lacets crème, semelle blanche striée et crampons beiges.' },
  { id: 'jordan-spizike-low-enfant', model: 'Spizike Low enfant', name: 'Jordan Spizike Low', color: 'Blanc et gris ciment', family: 'Blanc', swatch: ['#ffffff', '#c3c8ca'],
    cat: 'enfant', style: 'Basse', price: 129.99, stock: each('enfant', 5, ['36', '38', '39', '40']), isNew: true,
    images: [...views('spizike-low').slice(0, 2), 'spizike-low-paire', ...views('spizike-low').slice(2)],
    desc: 'Toute blanche, avec des touches gris ciment mouchetées et un filet noir sur le côté. Bulle Air visible au talon, tirant à l\'arrière et logo Jordan rouge sous la semelle.' },
  { id: 'nike-force-1-low-lace-lils', model: 'Force 1 Low Lace Lils', name: 'Nike Force 1 Low Lace Lils', color: 'Bleu ciel, blanc et orange', family: 'Bleu', swatch: ['#a9cdf2', '#f0ae66'],
    cat: 'enfant', style: 'Basse', price: 69.99, stock: each('enfant', 5, ['28', '30', '31', '32', '33', '34', '35']), isNew: true,
    images: views('force-1-lace-lils'),
    desc: 'Bleu ciel et blanche, avec un Swoosh et un talon en bouclette orange. Lacets bleus tressés et petit personnage brodé à l\'arrière.' }
].map((p, i) => ({ active: true, ...p, position: i }));

export const SEED_PROMOS = [{ code: 'BIENVENUE10', percent: 10, active: true }];

/* Carrousel d'accueil. cut : basket détourée (public/img/hero-*.webp) ; from / to : couleurs du décor. */
export const SLIDES = [
  { product: 'nike-air-max-90-drift', cut: 'hero-air-max-90-drift', word: 'AIR MAX', tag: 'Nouveauté', title: 'Air Max 90 Drift',
    text: 'Ripstop gris, vert canard et noir, avec la bulle Air visible au talon.', from: '#2f9a9c', to: '#062326', glow: '#9be6de' },
  { product: 'nike-air-max-plus', cut: 'hero-air-max-plus', word: 'MAX PLUS', tag: 'Nouveauté', title: 'Air Max Plus',
    text: 'Mesh lavande, nervures dégradées et bulles Air de l\'avant au talon.', from: '#4f47ad', to: '#120f38', glow: '#8b84e6' },
  { product: 'nike-air-force-1-07-flyease', cut: 'hero-air-force-1-07-flyease', word: 'FORCE 1', tag: 'Nouveauté femme', title: 'Air Force 1 \'07 FlyEase',
    text: 'Toute blanche, du bout perforé à la semelle, et facile à enfiler.', from: '#d4533a', to: '#3a0d10', glow: '#f59a78' },
  { product: 'nike-p-6000', cut: 'hero-p-6000', word: 'P-6000', tag: 'Nouveauté femme', title: 'Nike P-6000',
    text: 'Mesh beige rosé, empiècements blancs et Swoosh argenté.', from: '#a94f72', to: '#2c0d1f', glow: '#e79ab4' },
  { product: 'jordan-spizike-low-enfant', cut: 'hero-spizike-low', word: 'SPIZIKE', tag: 'Nouveauté enfant', title: 'Jordan Spizike Low',
    text: 'Blanche et gris ciment moucheté, avec la bulle Air au talon.', from: '#5f7596', to: '#0f1624', glow: '#a9bedd' },
  { product: 'nike-force-1-low-lace-lils', cut: 'hero-force-1-lace-lils', word: 'LILS', tag: 'Nouveauté enfant', title: 'Force 1 Low Lace Lils',
    text: 'Bleu ciel, Swoosh en bouclette orange et petit personnage au talon.', from: '#cf7a1c', to: '#3a1a06', glow: '#f7bd6a' }
];
/* Visuels des catégories (public/img/cat-*). Ils sont permanents : ils ne dépendent d'aucune paire et restent affichés
   même si un rayon est vide. Ne pas les supprimer avec les photos d'une paire. */
export const CAT_THUMBS = { homme: 'cat-homme.webp', femme: 'cat-femme.webp', enfant: 'cat-enfant.webp', promotions: 'cat-promotions.svg' };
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
/* Mosaïque « De tout près » : un gros plan par paire (public/img/detail-*.webp).
   area : place dans la grille (a grande, c haute, f large). Une paire supprimée quitte la mosaïque toute seule. */
export const CLOSEUPS = [
  { product: 'nike-air-max-plus', img: 'detail-air-max-plus', area: 'a' },
  { product: 'nike-force-1-low-lace-lils', img: 'detail-force-1-lace-lils', area: 'b' },
  { product: 'nike-air-max-90-drift', img: 'detail-air-max-90-drift', area: 'c' },
  { product: 'jordan-spizike-low-enfant', img: 'detail-spizike-low', area: 'd' },
  { product: 'nike-air-force-1-07-flyease', img: 'detail-air-force-1', area: 'e' },
  { product: 'nike-p-6000', img: 'detail-p-6000', area: 'f' }
];

/* Accueil : ce que l'admin a enregistré remplace ces valeurs (document settings/home).
   Une diapositive peut avoir une photo détourée (cut) ou, sans elle, la première photo de la paire. */
export const HOME = { announce: '', slides: SLIDES, closeups: CLOSEUPS };
export const homeDoc = () => structuredClone({ announce: HOME.announce, slides: HOME.slides, closeups: HOME.closeups.map(({ product, img }) => ({ product, img })) });
export function applyHome(d) {
  if (!d) return;
  if (typeof d.announce === 'string') HOME.announce = d.announce;
  if (Array.isArray(d.slides)) HOME.slides = d.slides;
  if (Array.isArray(d.closeups)) HOME.closeups = d.closeups.slice(0, 6).map((x, i) => ({ ...x, area: 'abcdef'[i] }));
}

/* Commandes */
export const ORDER_STATUS = { nouvelle: 'Nouvelle', preparation: 'En préparation', expediee: 'Expédiée', livree: 'Livrée', annulee: 'Annulée' };
export const PAYMENTS = { paypal: 'PayPal', attente: 'À régler après confirmation' };

const eur = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
export const fmt = (n) => eur.format(n);
export const plural = (n, one, many) => `${n} ${n > 1 ? many : one}`;
