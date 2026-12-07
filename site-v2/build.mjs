// Version 2, site principal : node site-v2/build.mjs
// Les pages sont créées dans site/public/. Ce script vide le dossier : le lancer en premier.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const D = path.dirname(fileURLToPath(import.meta.url));
const V1 = path.join(D, '../site');
const OUT = path.join(V1, 'public');
const DEMO = process.env.DEMO !== '0';
const json = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const C = json(path.join(D, 'contenu.json'));
const photos = json(path.join(D, 'photos.json'));
const rubriques = C.rubriques;
const deV1 = Object.fromEntries(rubriques.map(r => [r.v1, r]));
const articles = [...json(path.join(V1, 'contenu/articles.json')), ...C.articles].map(a => ({ ...a, r: deV1[a.rubrique], photo: photos[a.slug] }));
const parSlug = Object.fromEntries(articles.map(a => [a.slug, a]));
for (const a of articles) if (!a.r || !a.photo) throw Error(`Rubrique ou photo manquante : ${a.slug}`);

const e = s => String(s).replace(/ ([:;?!»])/g, ' $1').replace(/« /g, '« ').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const url = a => `${a.slug}.html`;
const urlR = r => `rubrique-${r.id}.html`;
const date = d => new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(d));

const img = (a, { grand = false, alt = '', tot = false } = {}) => `<img src="photos/${a.slug}${grand ? '' : '-p'}.jpg" alt="${e(alt)}"${tot ? ' fetchpriority="high"' : ' loading="lazy"'}>`;
const tag = a => `<a class="tag" href="${urlR(a.r)}">${e(a.r.nom)}</a>`;
// La photo double le lien du titre : elle est retirée du parcours clavier
const vue = (a, o) => `<a class="vue" href="${url(a)}" tabindex="-1" aria-hidden="true">${img(a, o)}</a>`;
const titre = (a, h) => `<h${h}><a href="${url(a)}">${e(a.titre)}</a></h${h}>`;
const carte = (a, { h = 3, classe = '', chapo = true, rub = false, grand = false } = {}) => `<article class="carte ${classe}">${vue(a, { grand })}<div>${rub ? tag(a) : ''}${titre(a, h)}${chapo ? `<p>${e(a.chapo)}</p>` : ''}</div></article>`;
const entete = r => `<header class="bloc-tete"><h2><a href="${urlR(r)}">${e(r.nom)}</a></h2><p>${e(r.intro)}</p></header>`;

const page = ({ titre: t, desc, corps, actif, script = '', base = '' }) => `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">${base}
<meta name="viewport" content="width=device-width,initial-scale=1">
${DEMO ? '<meta name="robots" content="noindex,nofollow">' : ''}
<title>${e(t)}</title>
<meta name="description" content="${e(desc)}">
<meta property="og:title" content="${e(t)}">
<meta property="og:description" content="${e(desc)}">
<meta name="theme-color" content="#04452A">
<link rel="icon" href="assets/icone.svg" type="image/svg+xml">
<link rel="stylesheet" href="assets/style.css">
</head>
<body>
<a class="saut" href="#contenu">Aller au contenu</a>
<div class="barre"><div class="large"><time id="jour"></time>${DEMO ? '<span>Démonstration<i> : articles d’exemple</i></span>' : ''}</div></div>
<header class="large tete"><a href="index.html"><img class="logo" src="assets/bandeau-couleur.svg" alt="Royal Green Media, accueil"></a>
<form action="recherche.html" role="search"><label class="cache" for="q">Rechercher un article</label><input id="q" name="q" type="search" placeholder="Rechercher" required><button>Chercher</button></form></header>
<nav aria-label="Rubriques"><ul class="large"><li><a href="index.html"${actif === 'une' ? ' aria-current="page"' : ''}>À la une</a></li>${rubriques.map(r => `<li><a href="${urlR(r)}"${actif === r.id ? ' aria-current="page"' : ''}>${e(r.nom)}</a></li>`).join('')}</ul></nav>
<main id="contenu">${corps}</main>
<footer><div class="large"><img src="assets/bandeau-fond-sombre.svg" alt="Royal Green Media"><ul>${rubriques.map(r => `<li><a href="${urlR(r)}">${e(r.nom)}</a></li>`).join('')}<li><a href="credits.html">Crédits photo</a></li></ul></div></footer>
<script>document.getElementById('jour').textContent=new Intl.DateTimeFormat('fr-FR',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(new Date());document.querySelector('nav [aria-current]')?.scrollIntoView({block:'nearest',inline:'center'});${script}</script>
</body>
</html>`;

fs.rmSync(OUT, { recursive: true, force: true });
fs.cpSync(path.join(D, 'assets'), path.join(OUT, 'assets'), { recursive: true });
fs.cpSync(path.join(D, 'photos'), path.join(OUT, 'photos'), { recursive: true });
for (const f of ['bandeau-couleur.svg', 'bandeau-fond-sombre.svg', 'icone.svg', 'polices/montserrat-latin-700-normal.woff2', 'polices/source-serif-4-latin-400-normal.woff2']) fs.copyFileSync(path.join(V1, 'assets', f), path.join(OUT, 'assets', f));
const ecrire = (f, o) => fs.writeFileSync(path.join(OUT, f), page(o));

// --- Accueil : chaque article n'y apparaît qu'une fois
const [une, A, B] = C.mosaique.map(s => parSlug[s]);
const de = id => articles.filter(a => a.r.id === id && ![une, A, B].includes(a));
const R = Object.fromEntries(rubriques.map(r => [r.id, r]));
const pave = (a, c) => `<div class="pave ${c}">${tag(a)}${titre(a, 2)}<p>${e(a.chapo)}</p></div>`;
const encart = (classe, fort, texte, slug, nom) => `<aside class="encart ${classe}"><h3>${nom}</h3><strong>${e(fort)}</strong><p>${e(texte)}</p><a href="${slug}.html">Lire l’explication</a></aside>`;
const fin = de('finance'), ent = de('entreprises'), dec = de('decryptages');
ecrire('index.html', {
  actif: 'une', titre: 'Royal Green Media | Le journal de l’économie verte', desc: 'Climat, énergie, finance verte, entreprises, agriculture : le journal en ligne de l’économie verte.',
  corps: `<h1 class="cache">Royal Green Media, à la une</h1>
<section class="mosaique" aria-label="À la une"><article class="grande">${vue(une, { grand: true, tot: true })}<div>${tag(une)}${titre(une, 2)}<p>${e(une.chapo)}</p></div></article>
<article class="duo">${vue(A, { tot: true })}${pave(A, 'vert')}</article><article class="duo inverse">${vue(B, { tot: true })}${pave(B, 'nuit')}</article></section>
<section class="large bloc">${entete(R.finance)}<div class="g-finance">${carte(fin[0], { classe: 'forte', grand: true })}<div class="pile">${fin.slice(1, 3).map(a => carte(a, { classe: 'ligne', chapo: false })).join('')}</div>${encart('clair', C.chiffre.valeur, C.chiffre.texte, C.chiffre.article, 'Le chiffre')}</div></section>
<div class="large deux">${['climat', 'energie'].map(id => `<section class="bloc">${entete(R[id])}<div class="g2">${de(id).slice(0, 2).map(a => carte(a)).join('')}</div></section>`).join('')}</div>
<section class="bande">${vue(dec[0], { grand: true })}<div class="bande-texte">${entete(R.decryptages)}<article class="tete-d">${titre(dec[0], 3)}<p>${e(dec[0].chapo)}</p></article><div class="g2">${dec.slice(1, 3).map(a => carte(a, { classe: 'ligne', chapo: false })).join('')}</div></div></section>
<section class="large bloc">${entete(R.entreprises)}<div class="g4">${ent.slice(0, 3).map(a => carte(a)).join('')}${encart('mot', C.mot.terme, C.mot.texte, C.mot.article, 'Le mot')}</div></section>
<section class="large bloc">${entete(R.agriculture)}<div class="g2 larges">${de('agriculture').slice(0, 2).map(a => carte(a, { classe: 'ligne grande-ligne' })).join('')}</div></section>`,
});

for (const r of rubriques) {
  const [p, ...l] = articles.filter(a => a.r === r);
  ecrire(urlR(r), {
    actif: r.id, titre: `${r.nom} | Royal Green Media`, desc: r.intro,
    corps: `<div class="large page-tete"><h1>${e(r.nom)}</h1><p>${e(r.intro)}</p></div><div class="large rub">${carte(p, { h: 2, classe: 'tete-rub', grand: true })}<div class="g2 larges">${l.map(a => carte(a, { h: 2 })).join('')}</div></div>`,
  });
}

for (const a of articles) {
  const autres = articles.filter(b => b !== a);
  const suite = [...autres.filter(b => b.r === a.r), ...autres.filter(b => b.r !== a.r)].slice(0, 4);
  ecrire(url(a), {
    actif: a.r.id, titre: `${a.titre} | Royal Green Media`, desc: a.chapo,
    corps: `<article class="article"><header class="large"><div class="art-titre">${tag(a)}<h1>${e(a.titre)}</h1></div><div class="art-chapo"><p>${e(a.chapo)}</p><small>La rédaction, <time datetime="${a.date}">${date(a.date)}</time></small><button id="copier" type="button">Copier le lien</button></div></header>
<figure class="large">${img(a, { grand: true, alt: a.photo.legende, tot: true })}<figcaption>${e(a.photo.legende)}. Photo d’illustration${a.photo.auteur ? ` : ${e(a.photo.auteur)}` : ''}, ${a.photo.licence}</figcaption></figure>
<div class="large art-corps"><aside class="retenir"><h2>L’essentiel</h2><ul>${a.retenir.map(x => `<li>${e(x)}</li>`).join('')}</ul></aside><div class="texte">${a.texte.map(t => t.startsWith('## ') ? `<h2>${e(t.slice(3))}</h2>` : `<p>${e(t)}</p>`).join('')}</div></div></article>
<section class="large bloc"><header class="bloc-tete"><h2>À lire aussi</h2></header><div class="g4">${suite.map(b => carte(b, { chapo: false, rub: true })).join('')}</div></section>`,
    script: `const b=document.getElementById('copier');b.onclick=async()=>{try{await navigator.clipboard.writeText(location.href);b.textContent='Lien copié'}catch{b.textContent='Copie impossible'}setTimeout(()=>b.textContent='Copier le lien',2500)};`,
  });
}

ecrire('recherche.html', {
  titre: 'Recherche | Royal Green Media', desc: 'Rechercher un article.',
  corps: `<div class="large page-tete"><h1>Recherche</h1><p id="bilan" role="status">Saisissez un mot dans le champ de recherche en haut de la page.</p></div><div class="large g4 resultats">${articles.map(a => `<div hidden data-t="${e([a.titre, a.chapo, a.r.nom, ...a.texte].join(' ').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase())}">${carte(a, { h: 2, rub: true })}</div>`).join('')}</div>`,
  script: `const q=(new URLSearchParams(location.search).get('q')||'').trim();if(q){document.getElementById('q').value=q;const m=q.normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').replace(/'/g,'’').toLowerCase().split(/\\s+/);let n=0;document.querySelectorAll('[data-t]').forEach(d=>{d.hidden=!m.every(x=>d.dataset.t.includes(x));if(!d.hidden)n++});document.getElementById('bilan').textContent=n?n+(n>1?' articles':' article')+' pour « '+q+' »':'Aucun article pour « '+q+' ». Essayez un mot plus général.'}`,
});
ecrire('credits.html', {
  titre: 'Crédits photo | Royal Green Media', desc: 'Origine des photographies.',
  corps: `<div class="large page-tete"><h1>Crédits photo</h1><p>Photographies d’illustration, libres de droits ou du domaine public.</p></div><ul class="large credits">${articles.map(a => `<li><a href="${e(a.photo.source)}" rel="noopener">${e(a.photo.legende)}</a> ${a.photo.auteur ? e(a.photo.auteur) + ', ' : ''}${a.photo.licence}</li>`).join('')}</ul>`,
});
ecrire('404.html', {
  titre: 'Page introuvable | Royal Green Media', desc: 'Cette page n’existe pas.', base: '<base href="/">',
  corps: `<div class="large page-tete"><h1>Page introuvable</h1><p>Cette page n’existe pas ou a changé d’adresse. Voici de quoi lire.</p></div><div class="large g4">${articles.slice(0, 4).map(a => carte(a, { h: 2, rub: true, chapo: false })).join('')}</div>`,
});
console.log(`V2 : ${articles.length} articles, ${fs.readdirSync(OUT).filter(f => f.endsWith('.html')).length} pages dans site/public/`);
