// Crée les tables Supabase et y place les articles d'exemple si la base est vide : npm run base
import fs from 'node:fs';
import pg from 'pg';

const url = process.env.POSTGRES_URL_NON_POOLING;
if (!url) throw Error('POSTGRES_URL_NON_POOLING manquant. Lancez d’abord : vercel env pull .env.local');
const u = new URL(url);
u.searchParams.delete('sslmode');
// Supabase signe avec sa propre autorité : la liaison est chiffrée, le certificat n'est pas vérifié ici
const c = new pg.Client({ connectionString: u.href, ssl: { rejectUnauthorized: false } });
const lire = f => JSON.parse(fs.readFileSync(new URL(`../site-v2/${f}.json`, import.meta.url), 'utf8'));
await c.connect();
try {
  await c.query('begin');
  await c.query(fs.readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8'));
  const vide = (await c.query('select count(*)::int n from public.articles')).rows[0].n === 0 && (await c.query('select count(*)::int n from public.reglages')).rows[0].n === 0;
  if (vide) {
    for (const a of lire('articles-exemple')) {
      await c.query('insert into public.articles (id, slug, statut, version, publie, modifie, titre, chapo, rubrique, signature, retenir, texte, photo) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)',
        [a.id, a.slug, a.statut, a.version, a.publie, a.modifie, a.titre, a.chapo, a.rubrique, a.signature, ...[a.retenir, a.texte, a.photo].map(x => JSON.stringify(x))]);
    }
    const k = lire('contenu');
    for (const cle of ['mosaique', 'chiffre', 'mot']) await c.query('insert into public.reglages values ($1, $2)', [cle, JSON.stringify(k[cle])]);
  }
  await c.query("notify pgrst, 'reload schema'");
  await c.query('commit');
  console.log(`Base prête : ${(await c.query('select count(*)::int n from public.articles')).rows[0].n} articles${vide ? ' (exemples ajoutés)' : ''}.`);
} catch (e) { await c.query('rollback'); throw e; } finally { await c.end(); }
