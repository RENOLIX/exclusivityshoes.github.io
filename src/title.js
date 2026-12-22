import { useEffect } from 'react';
import { SHOP } from './config.js';

// Titre et description de l'onglet, propres à chaque page
export function useTitle(title, desc) {
  useEffect(() => {
    document.title = title ? `${title} | ${SHOP.name}` : `${SHOP.name} | ${SHOP.baseline}`;
    const m = document.querySelector('meta[name="description"]');
    if (m && desc) m.setAttribute('content', desc);
  }, [title, desc]);
}
