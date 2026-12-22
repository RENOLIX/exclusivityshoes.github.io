/* Réglages de la boutique : c'est le seul fichier à compléter avant l'ouverture.
   Un champ laissé vide n'est pas affiché aux clients (ou est signalé « à compléter » dans les pages légales). */
export const SHOP = {
  name: 'Exclusivityshoes',
  baseline: 'Baskets homme, femme et enfant',

  // Contact et réseaux
  email: '',      // ex. : contact@exclusivityshoes.fr
  phone: '',      // ex. : +33 6 12 34 56 78
  whatsapp: '',   // chiffres seulement, avec l'indicatif. Ex. : 33612345678
  instagram: '',  // adresse complète du compte
  tiktok: '',

  // Paiement : adresse du compte PayPal qui reçoit l'argent.
  // Vide : la commande est enregistrée et le client est prévenu qu'il réglera après confirmation.
  paypalEmail: '',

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

/* Livraison et retours. Les mêmes montants sont recalculés par la base : voir create_order dans supabase/schema.sql. */
export const FREE_SHIP = 100;
export const RETURN_DAYS = 30;
export const SHIPPING = {
  standard: { label: 'Livraison standard', delay: '2 à 4 jours ouvrés, à domicile', price: 4.9, freeOver: true },
  relais: { label: 'Point relais', delay: '3 à 5 jours ouvrés, près de chez vous', price: 3.9, freeOver: true },
  express: { label: 'Livraison express', delay: 'Le lendemain avant 13 h', price: 9.9, freeOver: false }
};
