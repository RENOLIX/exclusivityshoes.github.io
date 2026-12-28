/* Admin : commandes et messages en direct. Une nouvelle commande apparaît sans recharger la page. */
import { collection, connectFirestoreEmulator, getFirestore, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { app, EMULATOR, explain, plain } from './firebase.js';

const db = getFirestore(app);
if (EMULATOR) connectFirestoreEmulator(db, EMULATOR, 8080);

const watch = (name, max) => (onList, onError) => onSnapshot(query(collection(db, name), orderBy('createdAt', 'desc'), limit(max)),
  (s) => onList(s.docs.map(plain)), (e) => onError(explain(e)));
const orders = watch('orders', 2000);
export const watchOrders = (onList, onError) => orders((l) => onList(l.map((o) => ({ ...o, num: o.id }))), onError);
export const watchMessages = watch('messages', 500);
