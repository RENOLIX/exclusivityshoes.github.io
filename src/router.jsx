/* Navigation sans rechargement. Fonctionne à la racine d'un domaine comme dans un sous-dossier (GitHub Pages) :
   dans tout le code on écrit « /boutique », le préfixe est ajouté ici. */
import { useEffect, useLayoutEffect, useState } from 'react';

export const BASE = import.meta.env.BASE_URL; // toujours terminé par « / »
const PREFIX = BASE.replace(/\/$/, '');
const NAV = 'exs:navigate';

export const url = (to) => PREFIX + to;
const inner = () => {
  const p = window.location.pathname;
  return (PREFIX && p.startsWith(PREFIX) ? p.slice(PREFIX.length) : p) || '/';
};
export const here = () => inner() + window.location.search;

function parse() {
  const path = inner().replace(/\.html$/, '');
  const seg = path.split('/').filter(Boolean).map((s) => { try { return decodeURIComponent(s); } catch { return s; } });
  return { name: seg[0] || 'home', arg: seg[1], path, params: Object.fromEntries(new URLSearchParams(window.location.search)), key: path };
}

/* Position de défilement : on remonte en haut sur une nouvelle page, on la retrouve avec « Précédent ». */
if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';
const spots = new Map();
let current = window.history.state?.exs || `${Date.now()}`;
if (!window.history.state?.exs) window.history.replaceState({ ...window.history.state, exs: current }, '');

export function go(to, { replace = false, keepScroll = false } = {}) {
  if (to === here()) { if (!keepScroll) window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
  spots.set(current, window.scrollY);
  if (!replace) current = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  window.history[replace ? 'replaceState' : 'pushState']({ exs: current }, '', url(to));
  window.dispatchEvent(new CustomEvent(NAV, { detail: { top: keepScroll ? null : 0 } }));
}

export function useRoute() {
  const [route, setRoute] = useState(parse);
  useEffect(() => {
    const show = (top) => setRoute({ ...parse(), top });
    const onNav = (e) => show(e.detail.top);
    const onPop = (e) => { spots.set(current, window.scrollY); current = e.state?.exs || 'debut'; show(spots.get(current) || 0); };
    window.addEventListener(NAV, onNav);
    window.addEventListener('popstate', onPop);
    return () => { window.removeEventListener(NAV, onNav); window.removeEventListener('popstate', onPop); };
  }, []);
  // La nouvelle page est en place mais pas encore peinte : on se place au bon endroit sans saut visible
  useLayoutEffect(() => { if (route.top != null) window.scrollTo({ top: route.top, behavior: 'instant' }); }, [route]);
  return route;
}

export function Link({ to, onClick, children, ...rest }) {
  const click = (e) => {
    onClick?.(e);
    if (e.defaultPrevented || rest.target || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    go(to);
  };
  return <a href={url(to)} onClick={click} {...rest}>{children}</a>;
}
