// Sert les photos envoyées par la rédaction : /media/<identifiant>.jpg et -p.jpg
import { stockage } from '../lib/stockage.js';

export async function GET(request) {
  const u = new URL(request.url);
  const f = u.searchParams.get('f') ?? u.pathname.split('/').pop();
  const photo = /^[a-f0-9]{24}(-p)?\.jpg$/.test(f) ? await stockage.photo(f) : null;
  if (!photo) return new Response('Photo introuvable', { status: 404 });
  return new Response(photo, { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=31536000, immutable', 'Vercel-CDN-Cache-Control': 'max-age=31536000', 'X-Content-Type-Options': 'nosniff' } });
}

// Certains services vérifient un lien sans télécharger la page
export async function HEAD(request) {
  const r = await GET(request);
  return new Response(null, { status: r.status, headers: r.headers });
}
