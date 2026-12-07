// Essai sur son ordinateur : npm run local, puis http://localhost:3000
// Compte de rédaction en local : essai@exemple.test, mot de passe « essai-local-123 ». Les données vont dans .donnees-locales/
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

process.env.STOCKAGE_LOCAL ||= path.resolve('.donnees-locales');
process.env.SESSION_SECRET ||= 'secret-local-uniquement-pour-les-essais-0000';
const base = path.join(process.env.STOCKAGE_LOCAL, 'base.json');
if (!fs.existsSync(base)) {
  const lire = f => JSON.parse(fs.readFileSync(`site-v2/${f}.json`, 'utf8')), { mosaique, chiffre, mot } = lire('contenu');
  fs.mkdirSync(process.env.STOCKAGE_LOCAL, { recursive: true });
  fs.writeFileSync(base, JSON.stringify({ articles: lire('articles-exemple'), reglages: { mosaique, chiffre, mot } }));
}
const [pages, media, redaction] = await Promise.all(['page', 'media', 'redaction'].map(f => import(`./api/${f}.js`)));

const PUBLIC = path.resolve('site/public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const port = process.env.PORT || 3000;

http.createServer(async (req, res) => {
  const u = new URL(req.url, `http://localhost:${port}`);
  let f = path.join(PUBLIC, decodeURIComponent(u.pathname));
  if (f.startsWith(PUBLIC) && f !== PUBLIC + path.sep && fs.existsSync(f)) {
    if (fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
    if (fs.existsSync(f)) { res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); return fs.createReadStream(f).pipe(res); }
  }
  const morceaux = [];
  for await (const m of req) morceaux.push(m);
  const requete = new Request(u, { method: req.method, headers: req.headers, body: req.method === 'POST' ? Buffer.concat(morceaux) : undefined });
  const module = u.pathname === '/api/redaction' ? redaction : u.pathname.startsWith('/media/') ? media : pages;
  const r = module[req.method] ? await module[req.method](requete) : new Response('Méthode refusée', { status: 405 });
  res.writeHead(r.status, Object.fromEntries(r.headers));
  res.end(Buffer.from(await r.arrayBuffer()));
}).listen(port, () => console.log(`Journal : http://localhost:${port}  |  Rédaction : http://localhost:${port}/redaction`));
