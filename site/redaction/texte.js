// Passage entre le texte affiché dans l'éditeur (ou collé depuis Word) et sa forme enregistrée :
// une liste de blocs { t: 'p' | 'h2' | 'li' | 'citation', c: [{ x: texte, g: gras, i: italique, l: lien }] }
const BLOC = /^(P|DIV|H[1-6]|BLOCKQUOTE|UL|OL|LI|TABLE|THEAD|TBODY|TR|TD|TH|SECTION|ARTICLE|HEADER|FOOTER|MAIN|FIGURE|FIGCAPTION|PRE|HR|CENTER|DL|DT|DD)$/;
const IGNORE = /^(STYLE|SCRIPT|META|TITLE|LINK|TEMPLATE|IFRAME|OBJECT|SVG|IMG|BUTTON|INPUT|O:P)$/i;

export function lireBlocs(racine) {
  const blocs = [];
  let cours = null;
  const fermer = () => {
    if (cours) {
      const c = [];
      for (const r of cours.c) {
        const d = c.at(-1);
        if (d && d.g === r.g && d.i === r.i && d.l === r.l) d.x += r.x; else c.push({ ...r });
      }
      for (let i = 0; i < c.length; i++) c[i].x = (i && c[i - 1].x.endsWith(' ') ? c[i].x.trimStart() : c[i].x).replace(/ +/g, ' ');
      if (c.length) { c[0].x = c[0].x.trimStart(); c[c.length - 1].x = c.at(-1).x.trimEnd(); }
      const propre = c.filter(r => r.x);
      if (propre.some(r => r.x.trim())) blocs.push({ t: cours.t, c: propre });
    }
    cours = null;
  };
  const visiter = (n, o) => {
    if (n.nodeType === 3) {
      const x = n.data.replace(/[\s ]+/g, ' ');
      if (!cours) { if (!x.trim()) return; cours = { t: o.t, c: [] }; }
      const r = { x };
      if (o.g && o.t !== 'h2') r.g = 1;
      if (o.i) r.i = 1;
      if (o.l) r.l = o.l;
      cours.c.push(r);
      return;
    }
    if (n.nodeType !== 1 || IGNORE.test(n.tagName)) return;
    const nom = n.tagName.toUpperCase();
    if (nom === 'BR') { fermer(); return; }
    const s = n.style || {}, suite = { ...o };
    if (nom === 'B' || nom === 'STRONG') suite.g = true;
    if (nom === 'I' || nom === 'EM') suite.i = true;
    if (s.fontWeight) suite.g = s.fontWeight === 'bold' || Number(s.fontWeight) >= 600;
    if (s.fontStyle) suite.i = s.fontStyle === 'italic';
    if (nom === 'A' && /^(https?:|mailto:)/i.test(n.getAttribute('href') || '')) suite.l = n.getAttribute('href');
    const bloc = BLOC.test(nom);
    if (bloc) {
      fermer();
      if (/^H[1-6]$/.test(nom)) suite.t = 'h2';
      if (nom === 'LI') suite.t = 'li';
      if (nom === 'BLOCKQUOTE') suite.t = 'citation';
    }
    n.childNodes.forEach(e => visiter(e, suite));
    if (bloc) fermer();
  };
  racine.childNodes.forEach(n => visiter(n, { t: 'p', g: false, i: false }));
  fermer();
  return blocs;
}

export function afficherBlocs(blocs) {
  const sortie = [];
  for (const b of blocs) {
    const n = document.createElement({ p: 'p', h2: 'h2', li: 'li', citation: 'blockquote' }[b.t] || 'p');
    for (const r of b.c) {
      let x = document.createTextNode(r.x);
      for (const [oui, nom] of [[r.i, 'em'], [r.g, 'strong'], [r.l, 'a']]) if (oui) { const e = document.createElement(nom); if (nom === 'a') e.href = r.l; e.append(x); x = e; }
      n.append(x);
    }
    if (b.t === 'li') {
      if (sortie.at(-1)?.tagName !== 'UL') sortie.push(document.createElement('ul'));
      sortie.at(-1).append(n);
    } else sortie.push(n);
  }
  return sortie;
}
