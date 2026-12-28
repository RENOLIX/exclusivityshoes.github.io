/* Photos ajoutées depuis l'admin. Elles sont rangées dans la base (collection photos), en deux tailles :
   « ID » (1200 px) et « ID-s » (480 px). Une photo ne change jamais : le navigateur la garde après le premier affichage. */
import { readDoc } from './rest.js';

export const isStored = (name) => String(name || '').startsWith('fs:');
const ready = new Map(); // nom → promesse d'adresse blob:

async function load(id) {
  const key = `/exs-photo/${id}`;
  const store = 'caches' in window ? await caches.open('exs-photos').catch(() => null) : null;
  const kept = await store?.match(key).catch(() => null);
  if (kept) return URL.createObjectURL(await kept.blob());
  const d = await readDoc(`photos/${id}`);
  if (!d?.data) throw new Error('Photo introuvable.');
  const blob = await (await fetch(d.data)).blob();
  store?.put(key, new Response(blob)).catch(() => {});
  return URL.createObjectURL(blob);
}
export function photoUrl(name, small) {
  const id = name.slice(3) + (small ? '-s' : '');
  if (!ready.has(id)) ready.set(id, load(id).catch((e) => { ready.delete(id); throw e; }));
  return ready.get(id);
}
