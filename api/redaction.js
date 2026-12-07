// Toutes les actions de l'espace de rédaction passent ici : POST { action, ... }
import { randomBytes } from 'node:crypto';
import { dangerouslyDeleteByTag } from '@vercel/functions';
import { chargerJournal, rubriques, enregistrer, changerStatut, supprimer, enregistrerEncarts, nettoyerArticle, Refus } from '../lib/journal.js';
import { connecter, session, fermer, changerMotDePasse } from '../lib/session.js';
import { stockage } from '../lib/stockage.js';
import { creerRendu } from '../lib/rendu.js';

const repondre = (donnees, status = 200, cookie) => Response.json(donnees, { status, headers: { 'Cache-Control': 'no-store', ...(cookie ? { 'Set-Cookie': cookie } : {}) } });

// Vide le cache des pages pour que le changement soit visible tout de suite
async function rafraichir() {
  if (!process.env.VERCEL) return true;
  try { await dangerouslyDeleteByTag('journal'); return true; } catch (e) { console.error('Purge du cache impossible', e); return false; }
}

function jpeg(b64, max) {
  const b = Buffer.from(typeof b64 === 'string' ? b64 : '', 'base64');
  if (b.length < 1000 || b.length > max || b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) throw new Refus('Cette photo n’a pas pu être lue. Essayez une autre photo.');
  return b;
}

const actions = {
  etat: async (d, u) => {
    const j = await chargerJournal();
    return { nom: u.user_metadata?.nom || '', email: u.email, rubriques: rubriques.map(({ id, nom }) => ({ id, nom })), articles: j.articles, mosaique: j.mosaique, chiffre: j.chiffre, mot: j.mot };
  },
  enregistrer: async d => { const r = await enregistrer(d); return { ...r, immediat: r.article.statut !== 'publie' || await rafraichir() }; },
  statut: async d => { const r = await changerStatut(d); return { ...r, immediat: await rafraichir() }; },
  supprimer: async d => { await supprimer(d); return {}; },
  encarts: async d => { const r = await enregistrerEncarts(d); return { ...r, immediat: await rafraichir() }; },
  photo: async d => {
    const grand = jpeg(d.grand, 2_500_000), petit = jpeg(d.petit, 800_000), id = randomBytes(12).toString('hex');
    await Promise.all([stockage.deposerPhoto(`${id}.jpg`, grand), stockage.deposerPhoto(`${id}-p.jpg`, petit)]);
    return { src: `media/${id}` };
  },
  apercu: async d => {
    const a = { id: d.id || 'apercu', slug: 'apercu', publie: d.publie || new Date().toISOString(), ...nettoyerArticle(d.article) };
    return { html: creerRendu(await chargerJournal(), '').article({ ...a, titre: a.titre || 'Sans titre' }) };
  },
};

export async function POST(request) {
  try {
    const hote = request.headers.get('x-forwarded-host') || request.headers.get('host');
    const origine = request.headers.get('origin');
    if (!origine || new URL(origine).host !== hote) throw new Refus('Requête refusée.', 403);
    let d;
    try { d = await request.json(); } catch { throw new Refus('Requête illisible.'); }
    if (d?.action === 'connexion') return repondre({}, 200, await connecter(d.email, d.motDePasse, request.headers.get('x-real-ip') || 'local'));
    if (d?.action === 'deconnexion') return repondre({}, 200, fermer());
    const u = await session(request);
    if (!u) throw new Refus('Votre session a expiré. Reconnectez-vous.', 401);
    if (d.action === 'motdepasse') return repondre({}, 200, await changerMotDePasse(u, d.ancien, d.nouveau));
    if (!Object.hasOwn(actions, d.action)) throw new Refus('Action inconnue.');
    return repondre(await actions[d.action](d, u));
  } catch (e) {
    if (e instanceof Refus) return repondre({ erreur: e.message }, e.statut);
    console.error(e);
    return repondre({ erreur: 'Le serveur n’a pas pu répondre. Votre texte est gardé sur cet appareil, réessayez dans un instant.' }, 500);
  }
}
