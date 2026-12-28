import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { ALL_SIZES, fmt, FREE_SHIP, HOME, RETURN_DAYS, SHOP, telLink, waLink } from './data.js';
import { hasPaypal } from './lib/paypal.js';
import { footLength, lineKey, sizeForFoot } from './lib/shop.js';
import { Link, useRoute } from './router.jsx';
import { useAccount, useCatalog, useStore } from './store.jsx';
import { CartLine, EmptyCart, Icon, Logo, NewsForm, ShipBar, Toast, useTrap } from './ui.jsx';
import Home from './Home.jsx';
import Shop from './Shop.jsx';
import Product from './Product.jsx';
import Info, { INFO } from './Info.jsx';
import Account from './Account.jsx';
import { Cart, Checkout, Confirmation, Favorites, NotFound, Track } from './pages.jsx';

// L'admin est chargé à part : les visiteurs de la boutique ne téléchargent pas son code.
const Admin = lazy(() => import('./admin/Admin.jsx'));

function Header({ route }) {
  const { count, favCount, bump, setLayer } = useStore();
  const account = useAccount();
  const on = route.name === 'boutique' ? route.params.cat || (route.params.promo === '1' ? 'promo' : 'tous') : null;
  const link = (cat, label) => <Link to={cat === 'tous' ? '/boutique' : cat === 'promo' ? '/boutique?promo=1' : `/boutique?cat=${cat}`} aria-current={on === cat ? 'page' : undefined}>{label}</Link>;
  return (
    <header className="header">
      <div className="container header__in">
        <button type="button" className="icon-btn header__burger" onClick={() => setLayer('menu')} aria-label="Ouvrir le menu"><Icon name="menu" /></button>
        <Link to="/" className="header__logo"><Logo /></Link>
        <nav className="nav" aria-label="Navigation principale">
          {link('tous', 'Boutique')}{link('homme', 'Homme')}{link('femme', 'Femme')}{link('enfant', 'Enfant')}{link('promo', 'Promotions')}
          <button type="button" onClick={() => setLayer('sizes')}>Guide des pointures</button>
        </nav>
        <div className="header__actions">
          <Link className="icon-btn" to="/boutique?focus=1" aria-label="Rechercher"><Icon name="search" /></Link>
          <Link className="icon-btn header__user" to="/compte" aria-label={account ? `Mon compte (${account.name || account.email})` : 'Se connecter'}><Icon name="user" />{account && <span className="header__on" />}</Link>
          <Link className="icon-btn header__fav" to="/favoris" aria-label={`Mes favoris (${favCount})`}><Icon name="heart" />{favCount > 0 && <span className="count-dot count-dot--quiet">{favCount}</span>}</Link>
          <button type="button" className="icon-btn" onClick={() => setLayer('cart')} aria-label={`Ouvrir le panier (${count})`}><Icon name="bag" />{count > 0 && <span key={bump} className={'count-dot' + (bump ? ' bump' : '')}>{count}</span>}</button>
        </div>
      </div>
    </header>
  );
}

function Footer() {
  const { setLayer } = useStore();
  const socials = [[SHOP.instagram, 'instagram', 'Instagram'], [SHOP.tiktok, 'tiktok', 'TikTok'], [SHOP.facebook, 'facebook', 'Facebook'], [waLink(), 'chat', 'WhatsApp'], [SHOP.email && `mailto:${SHOP.email}`, 'mail', 'Nous écrire']].filter(([h]) => h);
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer__top">
          <div className="footer__brand">
            <Link to="/"><Logo light /></Link>
            <p>Basses, montantes et running, avec le stock de chaque pointure affiché en direct.</p>
            <address className="footer__contact">
              {SHOP.email && <a href={`mailto:${SHOP.email}`}><Icon name="mail" size={18} />{SHOP.email}</a>}
              {SHOP.phone && <a href={telLink()}><Icon name="phone" size={18} />{SHOP.phone}</a>}
            </address>
            {socials.length > 0 && <div className="footer__social">{socials.map(([href, ic, label]) => <a key={ic} href={href} aria-label={label} {...(href.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}><Icon name={ic} /></a>)}</div>}
          </div>
          <div className="footer__col"><h2>Boutique</h2>
            <Link to="/boutique">Toutes les baskets</Link><Link to="/boutique?cat=homme">Homme</Link><Link to="/boutique?cat=femme">Femme</Link><Link to="/boutique?cat=enfant">Enfant</Link><Link to="/boutique?promo=1">Promotions</Link>
          </div>
          <div className="footer__col"><h2>Aide</h2>
            <Link to="/compte">Mon compte</Link><Link to="/suivi">Suivre ma commande</Link><Link to="/livraison-retours">Livraison et retours</Link><button type="button" onClick={() => setLayer('sizes')}>Guide des pointures</button><Link to="/contact">Nous contacter</Link>
          </div>
          <div className="footer__col footer__news"><h2>Lettre d'information</h2><p>Les nouvelles paires et les promotions, une fois par mois.</p><NewsForm id="news-footer" /></div>
        </div>
        <div className="footer__bottom">
          <p>© {new Date().getFullYear()} {SHOP.name}</p>
          <nav className="footer__legal" aria-label="Informations légales"><Link to="/mentions-legales">Mentions légales</Link><Link to="/cgv">Conditions de vente</Link><Link to="/confidentialite">Confidentialité</Link></nav>
          {hasPaypal() && <p>Paiement sécurisé par PayPal</p>}
        </div>
        <p className="footer__credit">Developed by <a href="https://sitemagique.com" target="_blank" rel="noopener">SITEMAGIQUE</a></p>
      </div>
    </footer>
  );
}

function Drawer({ id, side, label, head, children, foot }) {
  const { layer, setLayer } = useStore();
  const ref = useRef(null);
  const open = layer === id;
  useTrap(open, ref);
  return (
    <aside ref={ref} className={`drawer drawer--${side}${open ? ' is-open' : ''}`} role="dialog" aria-modal="true" aria-label={label} inert={!open}>
      <div className="drawer__head">{head}<button type="button" className="icon-btn" data-focus onClick={() => setLayer(null)} aria-label="Fermer"><Icon name="x" /></button></div>
      {children}
      {foot}
    </aside>
  );
}
function CartDrawer() {
  const { cart, count, totals, promo, setLayer } = useStore();
  return (
    <Drawer id="cart" side="right" label="Panier" head={<h2>Panier {count > 0 && <span className="muted">({count})</span>}</h2>}
      foot={cart.length > 0 && (
        <div className="drawer__foot">
          <div className="sum-row"><span>Sous-total</span><b>{fmt(totals.sub)}</b></div>
          {totals.discount > 0 && <div className="sum-row"><span>Code {promo}</span><span className="good">- {fmt(totals.discount)}</span></div>}
          <div className="foot-actions">
            <Link className="btn btn--accent btn--block" to="/commande" onClick={() => setLayer(null)}>Commander · {fmt(totals.after)}</Link>
            <Link className="btn btn--ghost btn--block" to="/panier" onClick={() => setLayer(null)}>Voir le panier</Link>
          </div>
        </div>
      )}>
      <div className="drawer__body">{cart.length === 0 ? <EmptyCart /> : <><ShipBar />{cart.map((l) => <CartLine key={lineKey(l)} l={l} />)}</>}</div>
    </Drawer>
  );
}
function MenuDrawer() {
  const { setLayer } = useStore();
  const close = () => setLayer(null);
  const account = useAccount();
  return (
    <Drawer id="menu" side="left" label="Menu" head={<Logo />}>
      <nav className="mnav">
        {[['/boutique', 'Toutes les baskets'], ['/boutique?cat=homme', 'Homme'], ['/boutique?cat=femme', 'Femme'], ['/boutique?cat=enfant', 'Enfant'], ['/boutique?promo=1', 'Promotions'], ['/compte', account ? 'Mon compte' : 'Se connecter'], ['/favoris', 'Mes favoris'], ['/suivi', 'Suivre ma commande'], ['/contact', 'Nous contacter']]
          .map(([to, label]) => <Link key={to} to={to} onClick={close}>{label}</Link>)}
        <button type="button" onClick={() => setLayer('sizes')}>Guide des pointures</button>
      </nav>
    </Drawer>
  );
}

function SizeGuide() {
  const { layer, setLayer } = useStore();
  const open = layer === 'sizes';
  const ref = useRef(null);
  const [cm, setCm] = useState('');
  useTrap(open, ref);
  const found = sizeForFoot(cm);
  return (
    <div className={'modal' + (open ? ' is-open' : '')} role="dialog" aria-modal="true" aria-labelledby="sg-title" inert={!open} ref={ref}>
      <div className="modal__box">
        <div className="modal__head"><h2 id="sg-title">Trouver ma pointure</h2><button type="button" className="icon-btn" onClick={() => setLayer(null)} aria-label="Fermer"><Icon name="x" /></button></div>
        <p>Posez le talon contre un mur et mesurez jusqu'au bout de l'orteil le plus long. Mesurez les deux pieds et gardez le plus grand.</p>
        <div className="sg-calc">
          <label htmlFor="sg-cm">Longueur du pied</label>
          <span className="sg-input"><input id="sg-cm" data-focus inputMode="decimal" autoComplete="off" value={cm} onChange={(e) => setCm(e.target.value.replace(/[^\d.,]/g, '').slice(0, 4))} />cm</span>
          <p role="status">{found ? <>Prenez du <strong>{found}</strong></> : cm.length > 1 ? 'Entrez une longueur entre 17 et 30,5 cm' : ''}</p>
        </div>
        <table className="sg-table">
          <caption className="sr-only">Longueur du pied pour chaque pointure européenne</caption>
          <tbody>{[0, 1, 2].map((r) => (
            <tr key={r}>{ALL_SIZES.slice(r * 7, r * 7 + 7).map((s) => <td key={s} className={Number(s) === found ? 'is-on' : ''}><b>{s}</b><span>{footLength(Number(s)).toLocaleString('fr-FR', { minimumFractionDigits: 1 })}</span></td>)}</tr>
          ))}</tbody>
        </table>
        <p className="hint">Repères en centimètres, avec 1,5 cm d'aisance. Entre deux pointures, prenez la plus grande.</p>
      </div>
    </div>
  );
}

export default function App() {
  const route = useRoute();
  const { layer, setLayer, toast } = useStore();
  useCatalog(); // les réglages de l'admin arrivent avec le catalogue : tout le site suit
  const main = useRef(null);
  const first = useRef(true);

  // Nouvelle page : on ferme les tiroirs et le lecteur d'écran repart du début du contenu
  useEffect(() => {
    setLayer(null);
    if (first.current) { first.current = false; return; }
    main.current?.focus({ preventScroll: true });
  }, [route.key, setLayer]);
  useEffect(() => {
    // la barre de défilement disparaît : on garde sa place pour que la page ne bouge pas
    if (layer && !document.body.classList.contains('lock')) document.body.style.setProperty('--bar-w', `${window.innerWidth - document.documentElement.clientWidth}px`);
    document.body.classList.toggle('lock', !!layer);
    const esc = (e) => { if (e.key === 'Escape') setLayer(null); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [layer, setLayer]);

  if (route.name === 'admin') return <Suspense fallback={<div className="adm-boot" />}><Admin section={route.arg || 'tableau'} /></Suspense>;

  let page;
  if (route.name === 'home') page = <Home />;
  else if (route.name === 'boutique') page = <Shop params={route.params} />;
  else if (route.name === 'produit') page = <Product key={route.arg} id={route.arg} />;
  else if (route.name === 'favoris') page = <Favorites />;
  else if (route.name === 'panier') page = <Cart />;
  else if (route.name === 'commande') page = <Checkout />;
  else if (route.name === 'confirmation') page = <Confirmation params={route.params} />;
  else if (route.name === 'suivi') page = <Track params={route.params} />;
  else if (route.name === 'compte') page = <Account params={route.params} />;
  else if (Object.hasOwn(INFO, route.name)) page = <Info name={route.name} />;
  else page = <NotFound />;

  return (
    <>
      <a className="skip" href="#app">Aller au contenu</a>
      <div className="announce"><div className="container announce__in">
        <p>{HOME.announce || <>Livraison offerte dès {FREE_SHIP} €<span>, retours gratuits pendant {RETURN_DAYS} jours</span></>}</p>
        {SHOP.email && <a className="announce__mail" href={`mailto:${SHOP.email}`}><Icon name="mail" size={15} />{SHOP.email}</a>}
        {SHOP.phone && <a href={telLink()}><Icon name="phone" size={15} />{SHOP.phone}</a>}
      </div></div>
      <Header route={route} />
      <main id="app" tabIndex={-1} ref={main} key={route.key}>{page}</main>
      <Footer />
      <div className={'overlay' + (layer ? ' is-open' : '')} onClick={() => setLayer(null)} />
      <CartDrawer />
      <MenuDrawer />
      <SizeGuide />
      <Toast text={toast} />
    </>
  );
}
