// Connexion de la rédaction. Les comptes sont ceux de Supabase (e-mail et mot de passe) ;
// seuls ceux qui portent le rôle « redaction » entrent. La session tient 7 jours dans un cookie signé.
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { supabase, baseReliee } from './stockage.js';
import { Refus } from './journal.js';

const DUREE = 7 * 24 * 3600;
const LOCAL = process.env.STOCKAGE_LOCAL;

// Pour les essais sur ordinateur, un seul compte fictif
const local = { id: '00000000-0000-4000-8000-000000000000', email: 'essai@exemple.test', app_metadata: { role: 'redaction', session: 'a' }, user_metadata: { nom: 'Compte d’essai' } };
let motDePasseLocal = 'essai-local-123';

async function verifier(email, motDePasse) {
  if (typeof email !== 'string' || typeof motDePasse !== 'string' || email.length > 200 || motDePasse.length > 72 || !motDePasse) return null;
  if (LOCAL) return email.trim().toLowerCase() === local.email && motDePasse === motDePasseLocal ? local : null;
  const r = await supabase('/auth/v1/token?grant_type=password', { method: 'POST', corps: { email: email.trim(), password: motDePasse }, accepte: [400, 401, 403, 422, 429] });
  if (r.status === 429) throw new Refus('Trop d’essais. Réessayez dans quelques minutes.', 429);
  return r.ok ? (await r.json()).user : null;
}
async function utilisateur(id) {
  if (LOCAL) return id === local.id ? local : null;
  const r = await supabase(`/auth/v1/admin/users/${id}`, { accepte: [404] });
  return r.ok ? r.json() : null;
}
const autorise = u => u?.app_metadata?.role === 'redaction' && !(u.banned_until && new Date(u.banned_until) > new Date());

function signer(exp, u) {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw Error('SESSION_SECRET manquant ou trop court');
  return createHmac('sha256', s).update(`${exp}|${u.id}|${u.app_metadata.session || ''}`).digest('hex');
}
const cookie = (valeur, age) => `rgm_session=${valeur}; Path=/api/redaction; HttpOnly; SameSite=Strict; Max-Age=${age}${LOCAL ? '' : '; Secure'}`;
const ouvrir = u => { const exp = Math.floor(Date.now() / 1000) + DUREE; return cookie(`${exp}.${u.id}.${signer(exp, u)}`, DUREE); };
export const fermer = () => cookie('', 0);

// Frein contre les essais répétés (par adresse, dans la mémoire du serveur)
const echecs = new Map();
export async function connecter(email, motDePasse, adresse) {
  if (!baseReliee) throw new Refus('L’espace de rédaction n’est pas encore activé. Les comptes seront bientôt disponibles.', 503);
  const maintenant = Date.now(), e = echecs.get(adresse), encore = e && e.fin > maintenant;
  if (encore && e.n >= 8) throw new Refus('Trop d’essais. Réessayez dans 15 minutes.', 429);
  const u = await verifier(email, motDePasse);
  if (!autorise(u)) {
    if (echecs.size > 5000) echecs.clear();
    echecs.set(adresse, { n: encore ? e.n + 1 : 1, fin: maintenant + 15 * 60000 });
    throw new Refus('E-mail ou mot de passe incorrect.', 403);
  }
  echecs.delete(adresse);
  return ouvrir(u);
}

/** Renvoie la personne connectée, ou null. */
export async function session(request) {
  if (!baseReliee) return null;
  const m = /(?:^|;\s*)rgm_session=(\d{1,12})\.([a-f0-9-]{36})\.([a-f0-9]{64})(?:;|$)/.exec(request.headers.get('cookie') || '');
  if (!m || Number(m[1]) < Date.now() / 1000) return null;
  const u = await utilisateur(m[2]);
  return autorise(u) && timingSafeEqual(Buffer.from(m[3]), Buffer.from(signer(m[1], u))) ? u : null;
}

/** Change le mot de passe. Les autres appareils connectés avec ce compte sont déconnectés. */
export async function changerMotDePasse(u, ancien, nouveau) {
  if ((await verifier(u.email, ancien))?.id !== u.id) throw new Refus('Le mot de passe actuel est incorrect.', 403);
  if (typeof nouveau !== 'string' || nouveau.length < 12 || Buffer.byteLength(nouveau) > 72) throw new Refus('Choisissez un mot de passe de 12 caractères au moins et 72 au plus.');
  const app_metadata = { ...u.app_metadata, session: randomBytes(8).toString('hex') };
  if (LOCAL) { motDePasseLocal = nouveau; local.app_metadata = app_metadata; } else await supabase(`/auth/v1/admin/users/${u.id}`, { method: 'PUT', corps: { password: nouveau, app_metadata } });
  return ouvrir({ ...u, app_metadata });
}
