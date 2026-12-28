/* Réglages de départ. Une fois la boutique ouverte, tout se modifie dans /admin (Réglages et Accueil) :
   ces valeurs ne servent plus que de secours si la base est injoignable. */
export const SHOP = {
  name: 'Exclusivityshoes',
  baseline: 'Baskets homme, femme et enfant',

  // Contact et réseaux
  email: 'Exclusivityshoes@gmail.com',
  phone: '+34 611 33 10 32',
  whatsapp: '34611331032', // chiffres seulement, avec l'indicatif
  instagram: '',           // adresse complète du compte
  tiktok: '',
  facebook: '',

  // Paiement : adresse du compte PayPal qui reçoit l'argent.
  // Vide : la commande est enregistrée et le client est prévenu qu'il réglera après confirmation.
  paypalEmail: '',
  payText: 'Nous vous contactons pour confirmer la commande et vous indiquer comment régler.',

  // Pays livrés (codes à deux lettres). Vide : tous les pays.
  countries: [],

  // Mentions légales (obligatoires pour vendre en ligne)
  legal: {
    company: '',    // raison sociale ou nom de l'entrepreneur
    status: '',     // ex. : micro-entreprise, SAS au capital de 1 000 €
    address: '',
    siret: '',
    vat: '',        // numéro de TVA, si vous en avez un
    director: '',   // responsable de la publication
    mediator: ''    // médiateur de la consommation (nom et site)
  }
};

/* Livraison et retours. Le montant de chaque commande est revérifié par la base (firebase/firestore.rules). */
export let FREE_SHIP = 100;
export let RETURN_DAYS = 30;
export const SHIPPING = {
  standard: { label: 'Livraison standard', delay: '2 à 4 jours ouvrés, à domicile', price: 4.9, freeOver: true },
  relais: { label: 'Point relais', delay: '3 à 5 jours ouvrés, près de chez vous', price: 3.9, freeOver: true },
  express: { label: 'Livraison express', delay: 'Le lendemain avant 13 h', price: 9.9, freeOver: false }
};

/* Le document settings/shop de la base, tel que l'admin l'enregistre */
export const shopDoc = () => {
  const { name, baseline, ...rest } = SHOP;
  return structuredClone({ ...rest, freeShip: FREE_SHIP, returnDays: RETURN_DAYS,
    shipping: Object.fromEntries(Object.entries(SHIPPING).map(([k, m], pos) => [k, { active: true, pos, ...m }])) });
};
export function applyShop(d) {
  if (!d) return;
  for (const k of Object.keys(SHOP)) if (k !== 'legal' && d[k] !== undefined) SHOP[k] = d[k];
  Object.assign(SHOP.legal, d.legal);
  if (Number.isFinite(d.freeShip)) FREE_SHIP = d.freeShip;
  if (Number.isFinite(d.returnDays)) RETURN_DAYS = d.returnDays;
  const modes = Object.entries(d.shipping || {}).filter(([, m]) => m.active !== false).sort((a, b) => (a[1].pos || 0) - (b[1].pos || 0));
  if (modes.length) {
    for (const k of Object.keys(SHIPPING)) delete SHIPPING[k];
    for (const [k, m] of modes) SHIPPING[k] = { label: m.label, delay: m.delay, price: Number(m.price) || 0, freeOver: !!m.freeOver };
  }
}

export const waLink = () => SHOP.whatsapp && `https://wa.me/${SHOP.whatsapp.replace(/\D/g, '')}`;
export const telLink = () => SHOP.phone && `tel:${SHOP.phone.replace(/[^+\d]/g, '')}`;
