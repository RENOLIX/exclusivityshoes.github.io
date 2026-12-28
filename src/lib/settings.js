/* Réglages de la boutique et de l'accueil, modifiés dans l'admin et gardés dans le navigateur pour s'afficher sans attendre. */
import { applyShop } from '../config.js';
import { applyHome } from '../data.js';
import { readDoc } from './rest.js';

const KEY = 'exs_settings';
let current = '';

function apply(text) {
  if (!text || text === current) return false;
  try { const s = JSON.parse(text); applyShop(s.shop); applyHome(s.home); } catch { return false; }
  current = text;
  return true;
}
export function applyStored() { try { apply(localStorage.getItem(KEY)); } catch { /* stockage indisponible */ } }
export async function refreshSettings() {
  const [shop, home] = await Promise.all([readDoc('settings/shop'), readDoc('settings/home')]);
  if (!shop && !home) return false;
  const text = JSON.stringify({ shop, home });
  const changed = apply(text);
  if (changed) try { localStorage.setItem(KEY, text); } catch { /* stockage indisponible */ }
  return changed;
}
