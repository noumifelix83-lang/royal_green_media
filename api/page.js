// Sert les pages du journal. Elles restent en cache jusqu'à la prochaine publication.
import { chargerJournal } from '../lib/journal.js';
import { creerRendu, introuvable } from '../lib/rendu.js';

const html = (corps, status, cache) => new Response(corps, {
  status,
  headers: {
    'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=0, must-revalidate', 'X-Content-Type-Options': 'nosniff',
    ...(cache ? { 'Vercel-CDN-Cache-Control': 'max-age=21600', 'Vercel-Cache-Tag': 'journal' } : {}),
  },
});

export async function GET(request) {
  const u = new URL(request.url);
  const demande = (u.searchParams.get('p') ?? u.pathname).replace(/^\/+/, '');
  const nom = demande === '' ? 'index' : /^([a-z0-9-]{1,120})\.html$/.exec(demande)?.[1];
  if (!nom) return html(introuvable(), 404, false);
  const hote = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const corps = creerRendu(await chargerJournal(), hote ? `https://${hote}` : u.origin).parNom(nom, u.searchParams.get('q') || '');
  return corps ? html(corps, 200, nom !== 'recherche') : html(introuvable(), 404, true);
}

// Certains services vérifient un lien sans télécharger la page
export async function HEAD(request) {
  const r = await GET(request);
  return new Response(null, { status: r.status, headers: r.headers });
}
