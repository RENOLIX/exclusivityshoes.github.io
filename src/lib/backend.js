/* Point d'entrée unique vers les données.
   Si VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY sont définis (fichier .env), tout passe par Supabase ;
   sinon, le site fonctionne en démonstration avec le stockage du navigateur : aucune commande n'est transmise. */
import * as local from './local.js';
import * as supabase from './supabase.js';

export const backend = import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY ? supabase : local;
export const DEMO = backend.name === 'local';
