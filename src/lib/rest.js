/* Lecture publique de la base Firestore par de simples adresses web : les visiteurs de la boutique
   n'ont pas à télécharger le module Firebase (il n'est chargé que pour commander, se connecter ou administrer).
   Cette configuration n'est pas secrète : la protection vient de firebase/firestore.rules. */
export const FIREBASE = {
  apiKey: 'AIzaSyCd5xJ8Aa4uxX90--6B2-RTlUYX8eQJ_MI',
  authDomain: 'exclusiviter-2711d.firebaseapp.com',
  projectId: 'exclusiviter-2711d',
  storageBucket: 'exclusiviter-2711d.firebasestorage.app',
  messagingSenderId: '347736369616',
  appId: '1:347736369616:web:352c4a7288ef688d63b1d5'
};

let host = 'https://firestore.googleapis.com';
export const setHost = (h) => { host = h; }; // tests sur l'ordinateur seulement
const address = (path) => `${host}/v1/projects/${FIREBASE.projectId}/databases/(default)/documents/${path}`;

const READ = {
  integerValue: Number, doubleValue: Number, stringValue: (x) => x, booleanValue: (x) => x, nullValue: () => null, timestampValue: (x) => x,
  mapValue: (x) => fields(x.fields), arrayValue: (x) => (x.values || []).map(value)
};
const value = (v) => { const [type, x] = Object.entries(v)[0]; return (READ[type] || (() => null))(x); };
const fields = (f = {}) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, value(v)]));
const idOf = (d) => d.name.slice(d.name.lastIndexOf('/') + 1);

async function read(path, params = '') {
  const stop = new AbortController();
  const t = setTimeout(() => stop.abort(), 15000);
  try {
    const r = await fetch(`${address(path)}?key=${FIREBASE.apiKey}${params}`, { signal: stop.signal });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(`Lecture impossible (${r.status}).`);
    return await r.json();
  } catch (e) {
    throw e.name === 'AbortError' || e instanceof TypeError ? new Error('Connexion impossible. Vérifiez votre accès à internet.') : e;
  } finally { clearTimeout(t); }
}
export async function readDoc(path) {
  const d = await read(path);
  return d ? { ...fields(d.fields), id: idOf(d) } : null;
}
export async function readAll(collection) {
  const out = [];
  let token = '';
  do {
    const page = await read(collection, `&pageSize=300${token && `&pageToken=${encodeURIComponent(token)}`}`);
    for (const d of page?.documents || []) out.push({ ...fields(d.fields), id: idOf(d) });
    token = page?.nextPageToken || '';
  } while (token);
  return out;
}
