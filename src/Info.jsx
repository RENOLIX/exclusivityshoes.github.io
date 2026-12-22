/* Pages d'information. Les textes suivent les réglages de src/config.js ;
   ce qui manque est signalé « à compléter » pour ne pas être oublié avant l'ouverture. */
import { FREE_SHIP, fmt, RETURN_DAYS, SHIPPING, SHOP } from './data.js';
import { HAS_PAYPAL } from './lib/paypal.js';
import { Link } from './router.jsx';
import { useTitle } from './title.js';
import { Icon } from './ui.jsx';

const L = SHOP.legal;
const Fill = ({ v, what }) => v || <mark className="todo">{what} à compléter</mark>;

export const waLink = SHOP.whatsapp && `https://wa.me/${SHOP.whatsapp.replace(/\D/g, '')}`;

function Shipping() {
  return (
    <>
      <h2>Livraison</h2>
      <p>Les commandes partent sous 48 heures ouvrées. Le délai de livraison se compte à partir de l'expédition.</p>
      <div className="table-wrap"><table>
        <thead><tr><th>Mode</th><th>Délai</th><th>Prix</th></tr></thead>
        <tbody>{Object.values(SHIPPING).map((m) => <tr key={m.label}><td>{m.label}</td><td>{m.delay}</td><td>{fmt(m.price)}{m.freeOver ? `, gratuit dès ${FREE_SHIP} €` : ''}</td></tr>)}</tbody>
      </table></div>
      <h2>Retours et échanges</h2>
      <p>Vous avez {RETURN_DAYS} jours après réception pour nous renvoyer une paire, gratuitement. Elle doit être propre, non portée à l'extérieur et dans sa boîte d'origine.</p>
      <p>Pour un échange de pointure, renvoyez la paire et passez une nouvelle commande : c'est le moyen le plus sûr d'obtenir la bonne taille avant qu'elle ne soit épuisée.</p>
      <h2>Remboursement</h2>
      <p>Il est fait sur le moyen de paiement utilisé, au plus tard 14 jours après réception de la paire ou de la preuve de son envoi.</p>
      <p><Link className="inline" to="/contact">Nous contacter pour un retour</Link></p>
    </>
  );
}
function Contact() {
  const rows = [
    SHOP.email && ['mail', 'E-mail', SHOP.email, `mailto:${SHOP.email}`], SHOP.phone && ['phone', 'Téléphone', SHOP.phone, `tel:${SHOP.phone.replace(/[^+\d]/g, '')}`],
    waLink && ['chat', 'WhatsApp', 'Écrire sur WhatsApp', waLink], SHOP.instagram && ['instagram', 'Instagram', 'Voir le compte', SHOP.instagram]
  ].filter(Boolean);
  return (
    <>
      <p>Une question sur une paire, une pointure ou une commande ? Indiquez votre numéro de commande si vous en avez un, la réponse ira plus vite.</p>
      {rows.length ? (
        <ul className="contact">{rows.map(([ic, t, v, href]) => <li key={t}><a href={href} {...(href.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}><Icon name={ic} size={22} /><span><strong>{t}</strong>{v}</span></a></li>)}</ul>
      ) : <p><Fill what="E-mail ou téléphone de la boutique" /></p>}
      <p><Link className="inline" to="/suivi">Suivre une commande</Link></p>
    </>
  );
}
function Legal() {
  return (
    <>
      <h2>Éditeur du site</h2>
      <p>{SHOP.name}, exploité par <Fill v={L.company} what="Raison sociale" /> (<Fill v={L.status} what="forme juridique" />).</p>
      <p>Adresse : <Fill v={L.address} what="adresse" /><br />SIRET : <Fill v={L.siret} what="numéro SIRET" />{L.vat && <><br />TVA : {L.vat}</>}<br />Responsable de la publication : <Fill v={L.director} what="nom" /><br />Contact : <Fill v={[SHOP.email, SHOP.phone].filter(Boolean).join(', ')} what="e-mail et téléphone" /></p>
      <h2>Hébergement</h2>
      <p>GitHub Pages, GitHub, Inc., 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, États-Unis.</p>
      <h2>Propriété intellectuelle</h2>
      <p>Les textes, images et éléments graphiques du site ne peuvent pas être repris sans autorisation écrite. Les marques citées appartiennent à leurs propriétaires.</p>
    </>
  );
}
function Terms() {
  return (
    <>
      <h2>Objet</h2>
      <p>Ces conditions s'appliquent à toutes les ventes conclues sur le site entre <Fill v={L.company} what="raison sociale" /> et un client particulier. Valider une commande vaut acceptation de ces conditions.</p>
      <h2>Produits et disponibilité</h2>
      <p>Les paires sont vendues dans la limite du stock affiché par pointure. Si une paire venait malgré tout à manquer, vous seriez prévenu et remboursé au plus vite. Les couleurs peuvent varier légèrement selon les écrans.</p>
      <h2>Prix</h2>
      <p>Les prix sont en euros, toutes taxes comprises, hors livraison. Les frais de livraison sont indiqués avant la validation de la commande. Le prix appliqué est celui affiché au moment de cette validation.</p>
      <h2>Commande et paiement</h2>
      <p>{HAS_PAYPAL ? 'Le paiement se fait en ligne sur la page sécurisée de PayPal, par compte PayPal ou carte bancaire. La commande est préparée dès réception du paiement.' : 'Après la commande, la boutique contacte le client pour la confirmer et convenir du règlement. La commande est préparée dès réception du paiement.'}</p>
      <h2>Livraison</h2>
      <p>Les modes, délais et prix figurent sur la page <Link className="inline" to="/livraison-retours">Livraison et retours</Link>. En cas de retard important, vous pouvez demander l'annulation de la commande et son remboursement.</p>
      <h2>Droit de rétractation</h2>
      <p>La loi vous accorde 14 jours après réception pour changer d'avis, sans justification. {SHOP.name} porte ce délai à {RETURN_DAYS} jours et prend les frais de retour à sa charge. Il suffit de nous prévenir par une déclaration claire, puis de renvoyer la paire non portée dans sa boîte.</p>
      <h2>Garanties</h2>
      <p>Vous bénéficiez de la garantie légale de conformité (deux ans après la livraison) et de la garantie contre les vices cachés. En cas de défaut, vous pouvez demander la réparation ou le remplacement de la paire et, à défaut, une réduction du prix ou un remboursement.</p>
      <h2>Litiges</h2>
      <p>Écrivez-nous d'abord : la plupart des problèmes se règlent ainsi. Sinon, vous pouvez saisir gratuitement le médiateur de la consommation : <Fill v={L.mediator} what="nom et site du médiateur" />. Le droit français s'applique.</p>
    </>
  );
}
function Privacy() {
  return (
    <>
      <h2>Ce que nous collectons</h2>
      <p>Pour une commande : nom, adresse, e-mail, téléphone et contenu de la commande. Pour la lettre d'information : votre adresse e-mail. Aucune donnée bancaire ne passe par ce site.</p>
      <h2>Pourquoi</h2>
      <p>Pour préparer, livrer et suivre vos commandes, répondre à vos questions et respecter nos obligations comptables. La lettre n'est envoyée qu'aux personnes inscrites. Vos données ne sont ni vendues ni louées.</p>
      <h2>Qui y a accès</h2>
      <p>La boutique, le transporteur pour la livraison{HAS_PAYPAL ? ', PayPal pour le paiement' : ''} et l'hébergeur de la base de données.</p>
      <h2>Combien de temps</h2>
      <p>Les commandes sont gardées dix ans, durée légale des pièces comptables. L'adresse de la lettre est gardée jusqu'à votre désinscription.</p>
      <h2>Vos droits</h2>
      <p>Vous pouvez demander à consulter, corriger ou effacer vos données en écrivant à <Fill v={SHOP.email} what="adresse e-mail" />. Vous pouvez aussi vous adresser à la CNIL.</p>
      <h2>Cookies</h2>
      <p>Le site n'utilise ni cookie publicitaire ni mesure d'audience. Le panier et les favoris sont gardés dans votre navigateur, chez vous.</p>
    </>
  );
}

export const INFO = {
  'livraison-retours': ['Livraison et retours', Shipping, `Livraison offerte dès ${FREE_SHIP} €, retours gratuits pendant ${RETURN_DAYS} jours : tous les délais et les prix.`],
  contact: ['Nous contacter', Contact, 'Contactez la boutique Exclusivityshoes.'],
  cgv: ['Conditions générales de vente', Terms, 'Conditions générales de vente de la boutique Exclusivityshoes.'],
  'mentions-legales': ['Mentions légales', Legal, 'Mentions légales du site Exclusivityshoes.'],
  confidentialite: ['Confidentialité', Privacy, 'Comment Exclusivityshoes utilise et protège vos données.']
};
export default function Info({ name }) {
  const [title, Body, desc] = INFO[name];
  useTitle(title, desc);
  return <div className="container narrow"><div className="page-head"><h1>{title}</h1></div><div className="prose"><Body /></div></div>;
}
