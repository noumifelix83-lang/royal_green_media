// Fabrique les pages HTML du journal à partir des données.
import { rubriques } from './journal.js';

const DEMO = process.env.DEMO !== '0';
const e = s => String(s).replace(/ ([:;?!»])/g, ' $1').replace(/« /g, '« ').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const R = Object.fromEntries(rubriques.map(r => [r.id, r]));
const url = a => `/${a.slug}.html`;
const urlR = r => `/rubrique-${r.id}.html`;
const date = d => new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(d));
const simple = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/['’]/g, '’').toLowerCase();
const brut = a => a.texte.map(b => b.c.map(r => r.x).join('')).join(' ');

const img = (a, { grand = false, alt = '', tot = false } = {}) => (a.photo ? `<img src="/${a.photo.src}${grand ? '' : '-p'}.jpg" alt="${e(alt)}"${tot ? ' fetchpriority="high"' : ' loading="lazy"'}>` : '');
const tag = a => (R[a.rubrique] ? `<a class="tag" href="${urlR(R[a.rubrique])}">${e(R[a.rubrique].nom)}</a>` : '');
// La photo double le lien du titre : elle est retirée du parcours clavier
const vue = (a, o) => `<a class="vue" href="${url(a)}" tabindex="-1" aria-hidden="true">${img(a, o)}</a>`;
const titre = (a, h) => `<h${h}><a href="${url(a)}">${e(a.titre)}</a></h${h}>`;
const carte = (a, { h = 3, classe = '', chapo = true, rub = false, grand = false } = {}) => `<article class="carte ${classe}">${vue(a, { grand })}<div>${rub ? tag(a) : ''}${titre(a, h)}${chapo ? `<p>${e(a.chapo)}</p>` : ''}</div></article>`;
const entete = r => `<header class="bloc-tete"><h2><a href="${urlR(r)}">${e(r.nom)}</a></h2><p>${e(r.intro)}</p></header>`;

function corpsTexte(blocs) {
  const suite = c => c.map(r => {
    let s = e(r.x);
    if (r.i) s = `<em>${s}</em>`;
    if (r.g) s = `<strong>${s}</strong>`;
    return r.l ? `<a href="${e(r.l)}" rel="noopener">${s}</a>` : s;
  }).join('');
  let h = '', liste = false;
  for (const b of blocs) {
    if ((b.t === 'li') !== liste) { liste = !liste; h += liste ? '<ul>' : '</ul>'; }
    const [o, f] = { p: ['<p>', '</p>'], h2: ['<h2>', '</h2>'], li: ['<li>', '</li>'], citation: ['<blockquote><p>', '</p></blockquote>'] }[b.t];
    h += o + suite(b.c) + f;
  }
  return h + (liste ? '</ul>' : '');
}

const page = ({ titre: t, desc, corps, actif, image, origine = '', q = '', script = '' }) => `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
${DEMO ? '<meta name="robots" content="noindex,nofollow">' : ''}
<title>${e(t)}</title>
<meta name="description" content="${e(desc)}">
<meta property="og:site_name" content="Royal Green Media">
<meta property="og:title" content="${e(t)}">
<meta property="og:description" content="${e(desc)}">
${image && origine ? `<meta property="og:image" content="${e(`${origine}/${image}.jpg`)}"><meta name="twitter:card" content="summary_large_image">` : ''}
<meta name="theme-color" content="#04452A">
<link rel="icon" href="/assets/icone.svg" type="image/svg+xml">
<link rel="stylesheet" href="/assets/style.css">
<script>document.documentElement.className="js"</script>
</head>
<body>
<a class="saut" href="#contenu">Aller au contenu</a>
<div class="barre"><div class="large"><time id="jour"></time>${DEMO ? '<span>Démonstration<i> : articles d’exemple</i></span>' : ''}<a class="connexion" href="/redaction" rel="nofollow">Connexion</a></div></div>
<div class="entete"><header class="large tete"><a href="/"><img class="logo" src="/assets/bandeau-couleur.svg" alt="Royal Green Media, accueil"></a><button id="menu" type="button" aria-expanded="false" aria-controls="q-form rubriques">Menu</button>
<form id="q-form" action="/recherche.html" role="search"><label class="cache" for="q">Rechercher un article</label><input id="q" name="q" type="search" placeholder="Rechercher" value="${e(q)}" maxlength="100" required><button>Chercher</button></form></header>
<nav id="rubriques" aria-label="Rubriques"><ul class="large"><li><a href="/"${actif === 'une' ? ' aria-current="page"' : ''}>À la une</a></li>${rubriques.map(r => `<li><a href="${urlR(r)}"${actif === r.id ? ' aria-current="page"' : ''}>${e(r.nom)}</a></li>`).join('')}</ul></nav></div>
<main id="contenu">${corps}</main>
<footer><div class="large"><img src="/assets/bandeau-fond-sombre.svg" alt="Royal Green Media"><ul>${rubriques.map(r => `<li><a href="${urlR(r)}">${e(r.nom)}</a></li>`).join('')}<li><a href="/credits.html">Crédits photo</a></li><li><a href="/redaction" rel="nofollow">Connexion</a></li></ul></div></footer>
<script>document.getElementById('jour').textContent=new Intl.DateTimeFormat('fr-FR',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(new Date());{const n=document.querySelector('nav ul'),c=n.querySelector('[aria-current]');if(c)n.scrollLeft=c.offsetLeft-(n.clientWidth-c.offsetWidth)/2}{const m=document.getElementById('menu'),t=m.closest('.entete'),f=o=>{t.classList.toggle('ouvert',o);m.setAttribute('aria-expanded',o);m.textContent=o?'Fermer':'Menu'};m.onclick=()=>f(!t.classList.contains('ouvert'));document.addEventListener('keydown',e=>{if(e.key==='Escape'&&t.classList.contains('ouvert')){f(false);m.focus()}});document.addEventListener('click',e=>{if(!t.contains(e.target))f(false)});addEventListener('pageshow',e=>{if(e.persisted)f(false)})}${script}</script>
</body>
</html>`;

export const introuvable = () => page({ titre: 'Page introuvable | Royal Green Media', desc: 'Cette page n’existe pas.', corps: '<div class="large page-tete"><h1>Page introuvable</h1><p>Cette page n’existe pas ou a été retirée. Choisissez une rubrique ci-dessus ou lancez une recherche.</p></div>' });

export function creerRendu(journal, origine) {
  const articles = journal.articles.filter(a => a.statut === 'publie').sort((a, b) => new Date(b.publie) - new Date(a.publie));
  const parId = Object.fromEntries(articles.map(a => [a.id, a]));
  const encart = (classe, nom, fort, texte, id) => `<aside class="encart ${classe}"><h3>${nom}</h3><strong>${e(fort)}</strong><p>${e(texte)}</p>${parId[id] ? `<a href="${url(parId[id])}">Lire l’explication</a>` : ''}</aside>`;

  function accueil() {
    // Les trois articles choisis, complétés par les plus récents. Chaque article n'apparaît qu'une fois.
    const choisis = journal.mosaique.map(id => parId[id]).filter(Boolean);
    const [une, A, B] = [...choisis, ...articles.filter(a => !choisis.includes(a))];
    const de = id => articles.filter(a => a.rubrique === id && ![une, A, B].includes(a));
    const pave = (a, c) => `<div class="pave ${c}">${tag(a)}${titre(a, 2)}<p>${e(a.chapo)}</p></div>`;
    const bloc = (id, l, f) => (l.length ? `<section class="large bloc">${entete(R[id])}${f(l)}</section>` : '');
    const { chiffre, mot } = journal;
    const duo = ['climat', 'energie'].map(id => [id, de(id).slice(0, 2)]).filter(([, l]) => l.length);
    const dec = de('decryptages');
    const corps = !une ? '<div class="large page-tete"><h1>Bientôt en ligne</h1><p>Les premiers articles arrivent.</p></div>' : `<h1 class="cache">Royal Green Media, à la une</h1>
<section class="mosaique" aria-label="À la une"><article class="grande">${vue(une, { grand: true, tot: true })}<div>${tag(une)}${titre(une, 2)}<p>${e(une.chapo)}</p></div></article>
${A ? `<article class="duo">${vue(A, { tot: true })}${pave(A, 'vert')}</article>` : ''}${B ? `<article class="duo inverse">${vue(B, { tot: true })}${pave(B, 'nuit')}</article>` : ''}</section>
${bloc('finance', de('finance'), l => `<div class="g-finance">${carte(l[0], { classe: 'forte', grand: true })}${l[1] ? `<div class="pile">${l.slice(1, 3).map(a => carte(a, { classe: 'ligne', chapo: false })).join('')}</div>` : ''}${chiffre ? encart('clair', 'Le chiffre', chiffre.valeur, chiffre.texte, chiffre.article) : ''}</div>`)}
${duo.length ? `<div class="large deux">${duo.map(([id, l]) => `<section class="bloc">${entete(R[id])}<div class="g2">${l.map(a => carte(a)).join('')}</div></section>`).join('')}</div>` : ''}
${dec.length ? `<section class="bande">${vue(dec[0], { grand: true })}<div class="bande-texte">${entete(R.decryptages)}<article class="tete-d">${titre(dec[0], 3)}<p>${e(dec[0].chapo)}</p></article><div class="g2">${dec.slice(1, 3).map(a => carte(a, { classe: 'ligne', chapo: false })).join('')}</div></div></section>` : ''}
${bloc('entreprises', de('entreprises'), l => `<div class="g4">${l.slice(0, 3).map(a => carte(a)).join('')}${mot ? encart('mot', 'Le mot', mot.terme, mot.texte, mot.article) : ''}</div>`)}
${bloc('agriculture', de('agriculture'), l => `<div class="g2 larges">${l.slice(0, 2).map(a => carte(a, { classe: 'ligne grande-ligne' })).join('')}</div>`)}`;
    return page({ actif: 'une', origine, image: une?.photo?.src, titre: 'Royal Green Media | Le journal de l’économie verte', desc: 'Climat, énergie, finance verte, entreprises, agriculture : le journal en ligne de l’économie verte.', corps });
  }

  function rubrique(r) {
    const [p, ...l] = articles.filter(a => a.rubrique === r.id);
    return page({
      actif: r.id, origine, image: p?.photo?.src, titre: `${r.nom} | Royal Green Media`, desc: r.intro,
      corps: `<div class="large page-tete"><h1>${e(r.nom)}</h1><p>${e(r.intro)}</p></div><div class="large rub">${p ? `${carte(p, { h: 2, classe: 'tete-rub', grand: true })}<div class="g2 larges">${l.map(a => carte(a, { h: 2 })).join('')}</div>` : '<p>Aucun article dans cette rubrique pour le moment.</p>'}</div>`,
    });
  }

  function article(a) {
    const autres = articles.filter(b => b.id !== a.id);
    const suite = [...autres.filter(b => b.rubrique === a.rubrique), ...autres.filter(b => b.rubrique !== a.rubrique)].slice(0, 4);
    const p = a.photo;
    const credit = p && [p.source ? 'Photo d’illustration' + (p.auteur ? ` : ${e(p.auteur)}` : '') : p.auteur && `Photo : ${e(p.auteur)}`, e(p.licence || '')].filter(Boolean).join(', ');
    return page({
      actif: a.rubrique, origine, image: p?.src, titre: `${a.titre} | Royal Green Media`, desc: a.chapo,
      corps: `<article class="article"><header class="large"><div class="art-titre">${tag(a)}<h1>${e(a.titre)}</h1></div><div class="art-chapo"><p>${e(a.chapo)}</p><small>${e(a.signature)}, <time datetime="${e(a.publie)}">${date(a.publie)}</time></small><button id="copier" type="button">Copier le lien</button></div></header>
${p ? `<figure class="large">${img(a, { grand: true, alt: p.legende, tot: true })}<figcaption>${e(p.legende.replace(/\.$/, ''))}.${credit ? ` ${credit}` : ''}</figcaption></figure>` : ''}
<div class="large art-corps">${a.retenir.length ? `<aside class="retenir"><h2>L’essentiel</h2><ul>${a.retenir.map(x => `<li>${e(x)}</li>`).join('')}</ul></aside>` : '<div></div>'}<div class="texte">${corpsTexte(a.texte)}</div></div></article>
${suite.length ? `<section class="large bloc"><header class="bloc-tete"><h2>À lire aussi</h2></header><div class="g4">${suite.map(b => carte(b, { chapo: false, rub: true })).join('')}</div></section>` : ''}`,
      script: 'const b=document.getElementById("copier");b.onclick=async()=>{try{await navigator.clipboard.writeText(location.href);b.textContent="Lien copié"}catch{b.textContent="Copie impossible"}setTimeout(()=>b.textContent="Copier le lien",2500)};',
    });
  }

  function recherche(q) {
    q = q.trim().slice(0, 100);
    const mots = simple(q).split(/\s+/).filter(Boolean);
    const l = mots.length ? articles.filter(a => { const t = simple([a.titre, a.chapo, R[a.rubrique].nom, brut(a)].join(' ')); return mots.every(m => t.includes(m)); }) : [];
    const bilan = !mots.length ? 'Saisissez un mot dans le champ de recherche en haut de la page.' : l.length ? `${l.length} article${l.length > 1 ? 's' : ''} pour « ${q} »` : `Aucun article pour « ${q} ». Essayez un mot plus général.`;
    return page({ q, titre: 'Recherche | Royal Green Media', desc: 'Rechercher un article.', corps: `<div class="large page-tete"><h1>Recherche</h1><p>${e(bilan)}</p></div><div class="large g4 resultats">${l.slice(0, 60).map(a => carte(a, { h: 2, rub: true })).join('')}</div>` });
  }

  function credits() {
    const l = articles.filter(a => a.photo && (a.photo.source || a.photo.auteur));
    return page({ titre: 'Crédits photo | Royal Green Media', desc: 'Origine des photographies.', corps: `<div class="large page-tete"><h1>Crédits photo</h1><p>Origine des photographies publiées dans le journal.</p></div><ul class="large credits">${l.map(({ photo: p }) => `<li>${p.source ? `<a href="${e(p.source)}" rel="noopener">${e(p.legende)}</a>` : e(p.legende)} ${[p.auteur, p.licence].filter(Boolean).map(e).join(', ')}</li>`).join('')}</ul>` });
  }

  /** Page demandée (« index », « recherche », un slug…) ou null si elle n'existe pas. */
  function parNom(nom, q) {
    if (nom === 'index') return accueil();
    if (nom === 'recherche') return recherche(q);
    if (nom === 'credits') return credits();
    if (nom.startsWith('rubrique-')) { const r = R[nom.slice(9)]; return r ? rubrique(r) : null; }
    const a = articles.find(x => x.slug === nom);
    return a ? article(a) : null;
  }
  return { parNom, article };
}
