// Données du journal : articles, une, encarts. Contrôle de tout ce qui vient de la rédaction.
import fs from 'node:fs';
import { randomBytes } from 'node:crypto';
import { stockage, Conflit } from './stockage.js';

export const rubriques = JSON.parse(fs.readFileSync(new URL('../site-v2/contenu.json', import.meta.url), 'utf8')).rubriques;

export async function chargerJournal() {
  const [articles, r] = await Promise.all([stockage.articles(), stockage.reglages()]);
  return { articles, mosaique: r.mosaique || [], chiffre: r.chiffre || null, mot: r.mot || null };
}

/** Erreur dont le message est montré tel quel à la personne qui rédige. */
export class Refus extends Error {
  constructor(message, statut = 400) { super(message); this.statut = statut; }
}

const texte = (v, max) => (typeof v === 'string' ? v : '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
const lien = v => { try { const u = new URL(v); return ['http:', 'https:', 'mailto:'].includes(u.protocol) ? u.href.slice(0, 2000) : undefined; } catch { return undefined; } };

function blocs(v) {
  if (!Array.isArray(v)) return [];
  return v.slice(0, 1000).map(b => ({
    t: ['p', 'h2', 'citation', 'li'].includes(b?.t) ? b.t : 'p',
    c: (Array.isArray(b?.c) ? b.c : []).slice(0, 500).filter(r => typeof r?.x === 'string' && r.x).map(r => {
      const o = { x: r.x.replace(/[\u0000-\u001f]/g, ' ').slice(0, 20000) };
      if (r.g) o.g = 1;
      if (r.i) o.i = 1;
      const l = r.l && lien(r.l);
      if (l) o.l = l;
      return o;
    }),
  })).filter(b => b.c.some(r => r.x.trim()));
}

function photo(v) {
  if (!v || !/^(photos\/[a-z0-9-]{1,100}|media\/[a-f0-9]{24})$/.test(v.src)) return null;
  const p = { src: v.src, legende: texte(v.legende, 300), auteur: texte(v.auteur, 120) };
  if (v.licence) p.licence = texte(v.licence, 40);
  const s = v.source && lien(v.source);
  if (s) p.source = s;
  return p;
}

export function nettoyerArticle(v) {
  return {
    titre: texte(v?.titre, 160), chapo: texte(v?.chapo, 400),
    rubrique: rubriques.some(r => r.id === v?.rubrique) ? v.rubrique : '',
    signature: texte(v?.signature, 80) || 'La rédaction',
    retenir: (Array.isArray(v?.retenir) ? v.retenir : []).slice(0, 4).map(x => texte(x, 200)).filter(Boolean),
    texte: blocs(v?.texte), photo: photo(v?.photo),
  };
}

export function manques(a) {
  return [[a.titre, 'un titre'], [a.chapo, 'un résumé'], [a.rubrique, 'une rubrique'], [a.photo, 'une photo'], [a.photo?.legende || !a.photo, 'une description de la photo'], [a.texte.length, 'le texte de l’article']].filter(([ok]) => !ok).map(([, nom]) => nom);
}

function creerSlug(titre, articles) {
  let s = titre.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[^a-z0-9]+/g, '-').slice(0, 80).replace(/^-+|-+$/g, '') || 'article';
  if (/^(index|recherche|credits|404|rubrique-.*)$/.test(s)) s = 'article-' + s;
  const pris = new Set(articles.map(a => a.slug));
  if (!pris.has(s)) return s;
  let n = 2;
  while (pris.has(`${s}-${n}`)) n++;
  return `${s}-${n}`;
}

const AILLEURS = 'Cet article a été modifié depuis un autre appareil. Rechargez la page pour voir la dernière version.';
async function tenter(fn) {
  try { return await fn(); } catch (e) { throw e instanceof Conflit ? new Refus(AILLEURS, 409) : e; }
}
const trouver = (j, id) => {
  const a = j.articles.find(x => x.id === id);
  if (!a) throw new Refus('Cet article n’existe plus.', 404);
  return a;
};

/** Enregistre un article. publier : le met (ou le laisse) en ligne. Renvoie l'article. */
export async function enregistrer({ id, version, article, publier, une }) {
  const propre = nettoyerArticle(article), maintenant = new Date().toISOString(), j = await chargerJournal();
  const avant = id ? trouver(j, id) : null;
  if (avant && version !== avant.version) throw new Refus(AILLEURS, 409);
  const enLigne = Boolean(publier) || avant?.statut === 'publie';
  if (enLigne) { const m = manques(propre); if (m.length) throw new Refus(`Il manque : ${m.join(', ')}.`); }
  else if (!propre.titre && !propre.texte.length && !propre.chapo) throw new Refus('Écrivez au moins un titre avant d’enregistrer.');
  const a = { ...(avant || { id: randomBytes(8).toString('hex'), version: 0 }), ...propre, modifie: maintenant, statut: enLigne ? 'publie' : 'brouillon' };
  a.version++;
  if (enLigne) {
    a.slug ||= creerSlug(a.titre, j.articles);
    a.publie ||= maintenant;
  }
  await tenter(() => (avant ? stockage.remplacer(a, avant.version) : stockage.creer(a)));
  let mosaique = j.mosaique;
  if (enLigne && Boolean(une) !== (mosaique[0] === a.id)) {
    // Le nouvel article prend la grande place, les précédents glissent dans les petits carrés
    mosaique = [...(une ? [a.id] : []), ...mosaique.filter(x => x !== a.id)].slice(0, 3);
    await stockage.regler({ mosaique });
  }
  return { article: a, mosaique };
}

/** Retire du site, met à la corbeille ou restaure (un article restauré revient en brouillon). */
export async function changerStatut({ id, statut }) {
  if (!['brouillon', 'corbeille'].includes(statut)) throw new Refus('Action inconnue.');
  const j = await chargerJournal(), avant = trouver(j, id);
  const article = { ...avant, statut, modifie: new Date().toISOString(), version: avant.version + 1 };
  await tenter(() => stockage.remplacer(article, avant.version));
  const mosaique = j.mosaique.filter(x => x !== id);
  if (mosaique.length !== j.mosaique.length) await stockage.regler({ mosaique });
  return { article, mosaique };
}

export async function supprimer({ id }) {
  if (trouver(await chargerJournal(), id).statut !== 'corbeille') throw new Refus('Mettez d’abord l’article à la corbeille.');
  await stockage.effacer(id);
}

export async function enregistrerEncarts(d) {
  const j = await chargerJournal(), connu = id => (j.articles.some(a => a.id === id) ? id : '');
  const chiffre = { valeur: texte(d.chiffre?.valeur, 24), texte: texte(d.chiffre?.texte, 180), article: connu(d.chiffre?.article) };
  const mot = { terme: texte(d.mot?.terme, 30), texte: texte(d.mot?.texte, 220), article: connu(d.mot?.article) };
  if (!chiffre.valeur || !chiffre.texte || !mot.terme || !mot.texte) throw new Refus('Remplissez le chiffre, le mot et leurs explications.');
  await stockage.regler({ chiffre, mot });
  return { chiffre, mot };
}
