// Accès aux données : Supabase en ligne, un simple dossier pour les essais sur ordinateur (STOCKAGE_LOCAL).
import fs from 'node:fs/promises';
import path from 'node:path';

export class Conflit extends Error {}

const COLONNES = ['id', 'slug', 'statut', 'version', 'publie', 'modifie', 'titre', 'chapo', 'rubrique', 'signature', 'retenir', 'texte', 'photo'];
const ligne = a => Object.fromEntries(COLONNES.map(c => [c, a[c] ?? null]));
const SEAU = 'photos';

/** Appel à Supabase avec la clé secrète. Ne jamais l'utiliser depuis le navigateur. */
export async function supabase(chemin, { method = 'GET', corps, entetes = {}, accepte = [] } = {}) {
  const base = process.env.SUPABASE_URL, cle = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base || !cle) throw Error('SUPABASE_URL ou clé secrète manquante');
  const binaire = Buffer.isBuffer(corps);
  const r = await fetch(base.replace(/\/$/, '') + chemin, {
    method, signal: AbortSignal.timeout(15000),
    // Les anciennes clés sont des jetons et vont aussi dans Authorization
    headers: { apikey: cle, ...(cle.startsWith('eyJ') ? { Authorization: `Bearer ${cle}` } : {}), ...(corps && !binaire ? { 'Content-Type': 'application/json' } : {}), ...entetes },
    body: corps && !binaire ? JSON.stringify(corps) : corps,
  });
  if (!r.ok && !accepte.includes(r.status)) throw Error(`Supabase ${method} ${chemin.split('?')[0]} : ${r.status} ${(await r.text()).slice(0, 300)}`);
  return r;
}

const enLigne = {
  async articles() { return (await supabase('/rest/v1/articles?select=*&order=publie.desc.nullsfirst,ordre.asc')).json(); },
  async creer(a) {
    const r = await supabase('/rest/v1/articles', { method: 'POST', corps: ligne(a), accepte: [409] });
    if (r.status === 409) throw new Conflit();
  },
  async remplacer(a, version) {
    const r = await supabase(`/rest/v1/articles?id=eq.${encodeURIComponent(a.id)}&version=eq.${version}`, { method: 'PATCH', corps: ligne(a), entetes: { Prefer: 'return=representation' }, accepte: [409] });
    if (r.status === 409 || !(await r.json()).length) throw new Conflit();
  },
  async effacer(id) { await supabase(`/rest/v1/articles?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' }); },
  async reglages() { return Object.fromEntries((await (await supabase('/rest/v1/reglages?select=*')).json()).map(r => [r.cle, r.valeur])); },
  async regler(valeurs) { await supabase('/rest/v1/reglages', { method: 'POST', corps: Object.entries(valeurs).map(([cle, valeur]) => ({ cle, valeur })), entetes: { Prefer: 'resolution=merge-duplicates' } }); },
  async deposerPhoto(nom, corps) { await supabase(`/storage/v1/object/${SEAU}/${nom}`, { method: 'POST', corps, entetes: { 'Content-Type': 'image/jpeg' } }); },
  async photo(nom) {
    const r = await supabase(`/storage/v1/object/authenticated/${SEAU}/${nom}`, { accepte: [400, 404] });
    return r.ok ? Buffer.from(await r.arrayBuffer()) : null;
  },
};

const dossier = process.env.STOCKAGE_LOCAL;
const fichier = () => path.join(dossier, 'base.json');
const base = async () => JSON.parse(await fs.readFile(fichier(), 'utf8'));
let file = Promise.resolve();
const changer = fn => (file = file.catch(() => {}).then(async () => { const b = await base(); fn(b); await fs.writeFile(fichier(), JSON.stringify(b)); }));
const enLocal = {
  async articles() { return (await base()).articles; },
  creer: a => changer(b => { if (b.articles.some(x => x.id === a.id || (a.slug && x.slug === a.slug))) throw new Conflit(); b.articles.unshift(ligne(a)); }),
  remplacer: (a, version) => changer(b => { const i = b.articles.findIndex(x => x.id === a.id && x.version === version); if (i < 0) throw new Conflit(); b.articles[i] = ligne(a); }),
  effacer: id => changer(b => { b.articles = b.articles.filter(a => a.id !== id); }),
  async reglages() { return (await base()).reglages; },
  regler: v => changer(b => { Object.assign(b.reglages, v); }),
  deposerPhoto: (nom, corps) => fs.writeFile(path.join(dossier, nom), corps),
  async photo(nom) { try { return await fs.readFile(path.join(dossier, nom)); } catch { return null; } },
};

// Tant qu'aucune base n'est reliée, le journal montre les articles d'exemple, en lecture seule
const exemple = async f => JSON.parse(await fs.readFile(new URL(`../site-v2/${f}.json`, import.meta.url), 'utf8'));
const enAttente = {
  articles: () => exemple('articles-exemple'),
  async reglages() { const { mosaique, chiffre, mot } = await exemple('contenu'); return { mosaique, chiffre, mot }; },
  photo: async () => null,
};

export const baseReliee = Boolean(dossier || process.env.SUPABASE_URL);
export const stockage = dossier ? enLocal : baseReliee ? enLigne : enAttente;
