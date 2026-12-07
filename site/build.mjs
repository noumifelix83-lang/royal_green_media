// Version 1, conservée en archive dans public/v1/. À lancer après site-v2/build.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const D = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(D, 'public/v1');
// Version de démonstration par défaut. Mettre DEMO=0 pour la vraie mise en ligne.
const DEMO = process.env.DEMO !== '0';
const lire = f => fs.readFileSync(path.join(D, f), 'utf8');
const rubriques = JSON.parse(lire('contenu/rubriques.json'));
const articles = JSON.parse(lire('contenu/articles.json'));
const symbole = lire('main.symbol.svg');

// Échappe le HTML et pose les espaces insécables de la typographie française
const e = s => String(s).replace(/ ([:;?!»])/g, ' $1').replace(/« /g, '« ').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const R = Object.fromEntries(rubriques.map(r => [r.id, r]));
for (const a of articles) if (!R[a.rubrique]) throw Error(`Rubrique inconnue « ${a.rubrique} » dans ${a.slug}`);
const url = a => `article-${a.slug}.html`;
const urlR = r => `rubrique-${r.id}.html`;
const minutes = a => Math.max(1, Math.round([a.chapo, ...a.texte].join(' ').split(/\s+/).length / 200));
const date = d => new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(d));

// --- Illustrations : ce que portent les mains, dans le repère du logo
const feuille = (x, y, a, k = 1) => `<path transform="translate(${x} ${y}) rotate(${a}) scale(${k})" d="M0 0C-62-40-66-120 0-190C66-120 62-40 0 0Z"/>`;
const porte = {
  canopee: `<path d="M468 400h24v170h-24z"/><circle cx="480" cy="300" r="86"/><circle cx="395" cy="350" r="70"/><circle cx="565" cy="350" r="70"/><circle cx="440" cy="405" r="62"/><circle cx="520" cy="405" r="62"/>`,
  energie: `<circle cx="480" cy="388" r="84"/>` + Array.from({ length: 12 }, (_, i) => `<rect x="470" y="${i % 2 ? 238 : 220}" width="20" height="${i % 2 ? 42 : 60}" rx="10" transform="rotate(${i * 30} 480 388)"/>`).join(''),
  recoltes: `<path d="M474 300h12v270h-12z"/>` + feuille(480, 318, 0, .55) + [0, 1, 2, 3].map(i => feuille(474, 372 + i * 50, -42, .5) + feuille(486, 372 + i * 50, 42, .5)).join(''),
  pousses: `<path d="M472 390h16v180h-16z"/>` + feuille(478, 440, -48, 1.05) + feuille(482, 410, 44, 1.2),
  seve: `<path fill-rule="evenodd" d="M480 214C530 290 608 352 608 436A128 128 0 0 1 352 436C352 352 430 290 480 214ZM420 450v50h28v-50ZM466 415v85h28v-85ZM512 375v125h28v-125Z"/>`,
  racines: `<circle cx="480" cy="408" r="148"/>` + feuille(480, 270, -38, .42) + feuille(480, 270, 38, .42) + `<path class="creux" d="M480 262V556M480 330C440 350 410 370 392 420M480 330C520 350 550 370 568 420M480 400C450 420 430 450 424 500M480 400C510 420 530 450 536 500"/>`,
};
const embleme = id => `<svg class="embleme" viewBox="236 196 488 504" aria-hidden="true"><path class="filet" d="${id === 'canopee' ? '' : 'M480 196V240'}${['canopee', 'seve'].includes(id) ? '' : 'M480 240V560'}M480 560V700"/><g class="objet">${porte[id]}</g><g class="mains"><use href="#main"/><use href="#main" transform="translate(960 0) scale(-1 1)"/></g></svg>`;
const arbre = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-5-60H5V0H-5Z"/><circle cy="-92" r="36"/><circle cx="-26" cy="-70" r="26"/><circle cx="26" cy="-70" r="26"/></g>`;
const eolienne = (x, y, k, a) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-3-190H3L6 0H-6Z"/>${[0, 120, 240].map(q => `<path transform="translate(0 -190) rotate(${q + a})" d="M-4 0C-12-30-6-70 0-100C4-70 6-30 4 0Z"/>`).join('')}</g>`;
const sillons = [-260, -40, 150, 320, 480, 650, 840, 1060].map((x, i) => `<path d="M${330 + i * 36} 436Q${(330 + i * 36 + x) / 2} 500 ${x} 660"/>`).join('');
const paysage = `<svg class="paysage" viewBox="0 0 900 640" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Illustration : des champs cultivés, des arbres et des éoliennes sous un grand soleil"><path fill="#DCEFD8" d="M0 0H900V640H0Z"/><circle cx="610" cy="235" r="150" fill="#fff"/><path fill="#A5D9A6" d="M0 330C160 230 300 250 450 310S760 250 900 290V640H0Z"/><g fill="#046738">${eolienne(190, 300, .88, 15)}${eolienne(300, 290, .62, 50)}</g><path fill="#39B449" d="M0 400C200 320 380 350 540 380S800 340 900 350V640H0Z"/><g fill="#04452A">${arbre(700, 372, 1.25)}${arbre(780, 362, .95)}${arbre(632, 380, .8)}</g><path fill="#046738" d="M0 470C260 390 600 400 900 450V640H0Z"/><g fill="none" stroke="#6CCB76" stroke-width="7" stroke-linecap="round">${sillons}</g></svg>`;

// --- Gabarits
const page = ({ titre, desc, corps, actif, base = '' }) => `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">${base}${DEMO ? '<meta name="robots" content="noindex,nofollow">' : ''}
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${e(titre)}</title>
<meta name="description" content="${e(desc)}">
<meta property="og:title" content="${e(titre)}">
<meta property="og:description" content="${e(desc)}">
<meta name="theme-color" content="#046738">
<link rel="icon" href="assets/icone.svg" type="image/svg+xml">
<link rel="stylesheet" href="assets/style.css">
</head>
<body>
<a class="saut" href="#contenu">Aller au contenu</a>
<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${symbole}</defs></svg>
${DEMO ? '<p class="demo">Version de démonstration : les articles sont des exemples.</p>' : ''}
<header class="tete">
<div class="large tete-haut"><a href="index.html"><img class="logo" src="assets/bandeau-couleur.svg" alt="Royal Green Media, accueil"></a><a class="apropos" href="a-propos.html">Le journal</a></div>
<nav aria-label="Rubriques"><ul class="large">${rubriques.map(r => `<li><a href="${urlR(r)}"${actif === r.id ? ' aria-current="page"' : ''}><b>${e(r.nom)}</b><span>${e(r.sujet)}</span></a></li>`).join('')}</ul></nav>
</header>
<main id="contenu">${corps}</main>
<footer><div class="large pied"><img src="assets/bandeau-fond-sombre.svg" alt="Royal Green Media"><ul>${rubriques.map(r => `<li><a href="${urlR(r)}">${e(r.nom)}</a></li>`).join('')}<li><a href="a-propos.html">Le journal</a></li></ul></div></footer>
</body>
</html>`;
const carte = (a, h = 3) => `<article class="carte"><h${h}><a href="${url(a)}">${e(a.titre)}</a></h${h}><p>${e(a.chapo)}</p></article>`;
const ouverture = (id, contenu, classe = '') => `<header class="ouverture ${classe} s-${id}"><div class="large"><div>${contenu}</div>${embleme(id)}</div></header>`;

// --- Pages
fs.rmSync(OUT, { recursive: true, force: true });
fs.cpSync(path.join(D, 'assets'), path.join(OUT, 'assets'), { recursive: true });
const ecrire = (f, options) => fs.writeFileSync(path.join(OUT, f), page(options));

const une = articles.find(a => a.une) || articles[0];
const strate = r => `<section class="strate s-${r.id}" aria-labelledby="t-${r.id}"><div class="large strate-grille"><div class="tige">${embleme(r.id)}</div><div class="strate-texte"><header><h2 id="t-${r.id}"><a href="${urlR(r)}">${e(r.nom)}</a></h2><p>${e(r.intro)}</p></header><div class="cartes">${articles.filter(a => a.rubrique === r.id && a !== une).slice(0, 2).map(a => carte(a)).join('')}</div></div></div></section>`;
ecrire('index.html', {
  titre: 'Royal Green Media | Bâtir le monde sur l’économie verte',
  desc: 'Le journal en ligne de l’économie verte : climat, énergie, finance, entreprises, agriculture.',
  corps: `<h1 class="cache">Royal Green Media, le journal de l’économie verte</h1><section class="une"><div class="une-texte"><a class="rubrique" href="${urlR(R[une.rubrique])}">${e(R[une.rubrique].nom)}</a><h2><a href="${url(une)}">${e(une.titre)}</a></h2><p>${e(une.chapo)}</p></div>${paysage}</section>${rubriques.map(strate).join('')}`,
});

for (const r of rubriques) ecrire(urlR(r), {
  titre: `${r.nom} : ${r.sujet} | Royal Green Media`, desc: r.intro, actif: r.id,
  corps: ouverture(r.id, `<h1>${e(r.nom)}</h1><p>${e(r.intro)}</p>`) + `<div class="large liste">${articles.filter(a => a.rubrique === r.id).map(a => carte(a, 2)).join('')}</div>`,
});

for (const a of articles) {
  const r = R[a.rubrique], autres = articles.filter(b => b !== a);
  const suite = [...autres.filter(b => b.rubrique === r.id), ...autres.filter(b => b.rubrique !== r.id)].slice(0, 3);
  ecrire(url(a), {
    titre: `${a.titre} | Royal Green Media`, desc: a.chapo, actif: r.id,
    corps: `<article>${ouverture(r.id, `<a class="rubrique" href="${urlR(r)}">${e(r.nom)}</a><h1>${e(a.titre)}</h1><p>${e(a.chapo)}</p><small>La rédaction, <time datetime="${a.date}">${date(a.date)}</time>, ${minutes(a)} min de lecture</small>`, 'article-tete')}<div class="large article-corps"><aside><h2>À retenir</h2><ul>${a.retenir.map(x => `<li>${e(x)}</li>`).join('')}</ul></aside><div class="texte">${a.texte.map(t => t.startsWith('## ') ? `<h2>${e(t.slice(3))}</h2>` : `<p>${e(t)}</p>`).join('')}</div></div></article><section class="suite"><div class="large"><h2>Continuer la lecture</h2><div class="cartes trois">${suite.map(b => carte(b)).join('')}</div></div></section>`,
  });
}

ecrire('a-propos.html', {
  titre: 'Le journal | Royal Green Media', desc: 'Pourquoi Royal Green Media, et comment lire ses six rubriques.',
  corps: ouverture('canopee', `<h1>Un journal qui se lit comme un arbre</h1><p>Royal Green Media raconte l’économie verte de la canopée, où se prennent les décisions, jusqu’aux racines, où pousse tout le reste.</p>`) + `<div class="large liste">${rubriques.map(r => `<article class="carte"><h2><a href="${urlR(r)}">${e(r.nom)}</a></h2><p>${e(r.intro)}</p></article>`).join('')}</div>`,
});
ecrire('404.html', {
  titre: 'Page introuvable | Royal Green Media', desc: 'Cette page n’existe pas.', base: '<base href="/v1/">',
  corps: ouverture('pousses', `<h1>Rien n’a poussé ici</h1><p>Cette page n’existe pas ou a changé d’adresse. <a class="lien" href="index.html">Revenir à l’accueil</a></p>`),
});
console.log(`${articles.length} articles, ${fs.readdirSync(OUT).filter(f => f.endsWith('.html')).length} pages dans site/public/v1/`);
