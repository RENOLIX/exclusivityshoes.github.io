/* Lien de paiement PayPal d'une commande : montant et numéro repris de la commande enregistrée.
   Au retour, PayPal renvoie sur la page de confirmation (payé ou annulé). */
import { SHOP } from '../config.js';
import { url } from '../router.jsx';

export const hasPaypal = () => !!SHOP.paypalEmail;
export function paypalLink(order) {
  const back = window.location.origin + url('/confirmation');
  return 'https://www.paypal.com/cgi-bin/webscr?' + new URLSearchParams({
    cmd: '_xclick', business: SHOP.paypalEmail, item_name: `Commande ${order.num} - ${SHOP.name}`, invoice: order.num,
    amount: Number(order.total).toFixed(2), currency_code: 'EUR', no_shipping: '1', no_note: '1', lc: 'FR', charset: 'utf-8',
    return: back + '?paypal=ok', cancel_return: back + '?paypal=annule'
  });
}
