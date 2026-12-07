// Espace de rédaction. Aucun HTML n'est construit à partir des données : tout passe par el().
import { lireBlocs, afficherBlocs } from './texte.js';

const $ = (s, p = document) => p.querySelector(s);
const ecran = $('#ecran');
let etat = null; // données reçues du serveur
let quitter = null; // { modifie(), fermer() } de l'éditeur ouvert

function el(nom, attributs = {}, ...enfants) {
  const n = document.createElement(nom);
  for (const [k, v] of Object.entries(attributs)) {
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k in n && k !== 'list') n[k] = v;
    else if (v !== false && v != null) n.setAttribute(k, v === true ? '' : v);
  }
  n.append(...enfants.flat().filter(x => x != null && x !== false));
  return n;
}

let minuterie;
function annoncer(texte, probleme = false) {
  const a = $('#annonce');
  a.className = probleme ? 'probleme' : '';
  a.textContent = texte;
  clearTimeout(minuterie);
  minuterie = setTimeout(() => { a.textContent = ''; }, probleme ? 9000 : 4500);
}

// --- Serveur
async function appeler(action, donnees = {}) {
  let r;
  try { r = await fetch('/api/redaction', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...donnees }) }); }
  catch { throw Error('Pas de connexion internet. Votre texte est gardé sur cet appareil, réessayez dans un instant.'); }
  const d = await r.json().catch(() => ({}));
  if (r.status === 401) { await connexion(etat ? d.erreur : ''); return appeler(action, donnees); }
  if (!r.ok) throw Error(d.erreur || 'Le serveur n’a pas pu répondre. Réessayez dans un instant.');
  return d;
}

/** Désactive le bouton pendant l'action et affiche les erreurs. */
async function pendant(bouton, texte, fn) {
  const avant = bouton.textContent;
  bouton.disabled = true;
  bouton.textContent = texte;
  try { return await fn(); } catch (e) { annoncer(e.message, true); } finally { bouton.disabled = false; bouton.textContent = avant; }
}

let connexionEnCours;
function connexion(motif = '') {
  return (connexionEnCours ||= new Promise(fini => {
    const d = $('#d-connexion'), f = $('#f-connexion'), erreur = $('.erreur', f), p = $('#motif');
    p.textContent = motif; p.hidden = !motif; erreur.hidden = true;
    d.oncancel = ev => ev.preventDefault();
    f.onsubmit = async ev => {
      ev.preventDefault();
      erreur.hidden = true;
      const b = $('button', f);
      b.disabled = true;
      try {
        const r = await fetch('/api/redaction', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'connexion', email: f.email.value, motDePasse: f.motDePasse.value }) });
        if (!r.ok) throw Error((await r.json().catch(() => ({}))).erreur || 'Le serveur n’a pas pu répondre.');
        f.motDePasse.value = '';
        d.close();
        connexionEnCours = null;
        fini();
      } catch (e) { erreur.textContent = e instanceof TypeError ? 'Pas de connexion internet.' : e.message; erreur.hidden = false; } finally { b.disabled = false; }
    };
    d.showModal();
  }));
}
$('#voir-mdp').onchange = ev => { $('#f-connexion').motDePasse.type = ev.target.checked ? 'text' : 'password'; };

/** Question oui/non, ou saisie d'un texte si champ est donné. Renvoie true/false, ou la saisie/null. */
function demander(titre, texte, oui, champ, valeur = '') {
  return new Promise(fini => {
    const d = $('#d-question'), l = $('label', d), i = $('input', d);
    $('h2', d).textContent = titre; $('p', d).textContent = texte; $('.fort', d).textContent = oui;
    l.hidden = !champ; $('span', l).textContent = champ || ''; i.value = valeur;
    d.returnValue = 'non';
    d.onclose = () => fini(champ ? (d.returnValue === 'oui' ? i.value.trim() : null) : d.returnValue === 'oui');
    d.showModal();
  });
}

// --- Liste des articles
const nomRubrique = id => etat.rubriques.find(r => r.id === id)?.nom;
const quand = d => new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long' }).format(new Date(d));
const remplacerArticle = a => { etat.articles = [a, ...etat.articles.filter(x => x.id !== a.id)]; };
let onglet = 'publie';

function ecranListe() {
  const noms = { publie: 'En ligne', brouillon: 'Brouillons', corbeille: 'Corbeille' };
  const de = s => etat.articles.filter(a => a.statut === s).sort((a, b) => new Date(s === 'publie' ? b.publie : b.modifie) - new Date(s === 'publie' ? a.publie : a.modifie));
  const agir = (a, statut, message) => async ev => {
    const r = await pendant(ev.currentTarget, 'Un instant…', () => appeler('statut', { id: a.id, statut }));
    if (r) { remplacerArticle(r.article); etat.mosaique = r.mosaique; annoncer(message); ecranListe(); }
  };
  const boutons = a => (a.statut === 'corbeille'
    ? [el('button', { onclick: agir(a, 'brouillon', 'Article remis dans les brouillons.') }, 'Récupérer'),
      el('button', { className: 'discret danger', onclick: async ev => {
        const b = ev.currentTarget;
        if (!await demander('Supprimer pour toujours ?', `« ${a.titre || 'Sans titre'} » ne pourra plus être récupéré.`, 'Supprimer')) return;
        if (await pendant(b, 'Un instant…', () => appeler('supprimer', { id: a.id }))) { etat.articles = etat.articles.filter(x => x !== a); annoncer('Article supprimé.'); ecranListe(); }
      } }, 'Supprimer')]
    : [el('a', { className: 'bouton', href: `#/article/${a.id}` }, 'Modifier'),
      a.statut === 'publie' && el('a', { className: 'bouton', href: `/${a.slug}.html`, target: '_blank', rel: 'noopener' }, 'Voir'),
      a.statut === 'brouillon' && el('button', { className: 'discret danger', onclick: agir(a, 'corbeille', 'Article mis à la corbeille.') }, 'Mettre à la corbeille')]);
  const liste = de(onglet);
  const vides = { publie: 'Aucun article en ligne pour le moment.', brouillon: 'Aucun brouillon. Un article commencé mais pas encore publié apparaît ici.', corbeille: 'La corbeille est vide.' };
  ecran.replaceChildren(
    el('div', { className: 'titre-page' }, el('h1', {}, etat.nom ? `Bonjour ${etat.nom}` : 'Articles'), el('a', { className: 'bouton fort', href: '#/nouveau' }, 'Écrire un article')),
    el('div', { className: 'onglets' }, Object.entries(noms).map(([s, n]) => el('button', { 'aria-pressed': String(s === onglet), onclick: () => { onglet = s; ecranListe(); } }, `${n} (${de(s).length})`))),
    liste.length ? el('ul', { className: 'lignes' }, liste.map(a => el('li', {},
      a.photo ? el('img', { src: `/${a.photo.src}-p.jpg`, alt: '', loading: 'lazy' }) : el('div', { className: 'sans-photo' }),
      el('div', {},
        el('h2', {}, a.statut === 'corbeille' ? a.titre || 'Sans titre' : el('a', { href: `#/article/${a.id}` }, a.titre || 'Sans titre')),
        el('p', {}, etat.mosaique[0] === a.id && a.statut === 'publie' && el('mark', {}, 'En grand à la une'), [nomRubrique(a.rubrique), a.statut === 'publie' ? `publié le ${quand(a.publie)}` : `modifié le ${quand(a.modifie)}`].filter(Boolean).join(', '))),
      el('div', { className: 'actions' }, boutons(a))))) : el('p', { className: 'vide' }, vides[onglet]));
}

// --- Photo : réduite sur l'appareil avant l'envoi
async function reduire(fichier) {
  const url = URL.createObjectURL(fichier), i = new Image();
  try { i.src = url; await i.decode(); } catch { URL.revokeObjectURL(url); throw Error('Cette photo n’est pas lisible. Choisissez une image JPG ou PNG.'); }
  const faire = async max => {
    const k = Math.min(1, max / i.naturalWidth), c = el('canvas', { width: Math.round(i.naturalWidth * k), height: Math.round(i.naturalHeight * k) }), x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height);
    const b = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.82));
    if (!b) throw Error('Cette photo est trop grande pour cet appareil. Essayez une autre photo.');
    return new Promise((ok, non) => { const l = new FileReader(); l.onload = () => ok(l.result.split(',')[1]); l.onerror = non; l.readAsDataURL(b); });
  };
  const petite = i.naturalWidth < 900;
  const r = { grand: await faire(1600), petit: await faire(760), petite };
  URL.revokeObjectURL(url);
  return r;
}

// --- Éditeur
const cle = id => `rgm-texte-${id}`;
const gardeLocal = { lire: id => { try { return JSON.parse(localStorage.getItem(cle(id))); } catch { return null; } }, ecrire: (id, v) => { try { localStorage.setItem(cle(id), JSON.stringify(v)); } catch { /* stockage plein ou interdit */ } }, effacer: id => { try { localStorage.removeItem(cle(id)); } catch { /* idem */ } } };

function ecranEditeur(id) {
  let a = id ? etat.articles.find(x => x.id === id && x.statut !== 'corbeille') : null;
  if (id && !a) { location.hash = '#/'; return; }
  const idLocal = id || 'nouveau';
  const depart = a || { titre: '', chapo: '', rubrique: '', signature: etat.nom || 'La rédaction', retenir: [], texte: [], photo: null };
  let photo = depart.photo;
  const enLigne = a?.statut === 'publie';

  const zone = (props) => el('textarea', { rows: 1, ...props });
  const titre = zone({ className: 'grand-titre', placeholder: 'Le titre de l’article', maxLength: 160, value: depart.titre });
  const chapo = zone({ className: 'resume', placeholder: 'Deux phrases qui donnent envie de lire', maxLength: 400, value: depart.chapo });
  for (const t of [titre, chapo]) t.addEventListener('keydown', ev => { if (ev.key === 'Enter') ev.preventDefault(); });
  const radios = etat.rubriques.map(r => el('input', { type: 'radio', name: 'rubrique', value: r.id, checked: r.id === depart.rubrique }));
  const signature = el('input', { type: 'text', maxLength: 80, value: depart.signature });
  const retenir = [0, 1, 2].map(i => zone({ maxLength: 200, value: depart.retenir[i] || '', placeholder: ['Une idée importante', 'Une deuxième, si vous voulez', 'Une troisième'][i], 'aria-label': `Idée ${i + 1}` }));
  const une = el('input', { type: 'checkbox', checked: Boolean(a && enLigne && etat.mosaique[0] === a.id) });

  // Photo
  const legende = el('input', { type: 'text', maxLength: 300, value: photo?.legende || '', placeholder: 'Exemple : Une agricultrice dans son champ' });
  const auteur = el('input', { type: 'text', maxLength: 120, value: photo?.auteur || '', placeholder: 'Nom du photographe' });
  const fichier = el('input', { type: 'file', accept: 'image/*', hidden: true, onchange: () => { if (fichier.files[0]) envoyer(fichier.files[0]); fichier.value = ''; } });
  const cadre = el('div', {});
  async function envoyer(f) {
    const b = $('button', cadre);
    await pendant(b, 'Envoi de la photo…', async () => {
      const { grand, petit, petite } = await reduire(f);
      const { src } = await appeler('photo', { grand, petit });
      photo = { src };
      legende.value = ''; auteur.value = '';
      montrerPhoto(); noter();
      if (petite) annoncer('Photo ajoutée, mais elle est petite et risque d’être floue en grand.', true); else annoncer('Photo ajoutée. Décrivez-la en quelques mots.');
      legende.focus();
    });
  }
  function montrerPhoto() {
    const choisir = t => el('button', { type: 'button', onclick: () => fichier.click() }, t);
    cadre.replaceChildren(photo
      ? el('div', { className: 'photo-choisie' }, el('img', { src: `/${photo.src}.jpg`, alt: 'Photo de l’article' }), choisir('Changer de photo'),
        el('div', { className: 'photo-infos' }, el('label', {}, 'Que voit-on sur la photo ?', legende), el('label', {}, 'Photo prise par', auteur)))
      : el('div', { className: 'depot', ondragover: ev => { ev.preventDefault(); ev.currentTarget.classList.add('survol'); }, ondragleave: ev => ev.currentTarget.classList.remove('survol'), ondrop: ev => { ev.preventDefault(); ev.currentTarget.classList.remove('survol'); if (ev.dataTransfer.files[0]) envoyer(ev.dataTransfer.files[0]); } },
        choisir('Choisir une photo'), el('p', { className: 'aide' }, 'Prenez de préférence une photo en largeur, que vous avez le droit d’utiliser.')));
  }

  // Texte
  const texte = el('div', { className: 'texte-zone', contentEditable: 'true', role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Texte de l’article', 'data-vide': 'Écrivez ici, ou collez un texte venant de Word.' });
  const remplir = blocs => { texte.replaceChildren(...afficherBlocs(blocs)); if (!texte.firstChild) texte.append(el('p', {}, el('br'))); };
  const commande = (c, v) => { texte.focus(); document.execCommand(c, false, v); noter(); };
  const dans = nom => { const n = getSelection().anchorNode; return n && texte.contains(n) ? (n.nodeType === 1 ? n : n.parentElement).closest(nom) : null; };
  const basculer = nom => () => { texte.focus(); if (dans('ul')) document.execCommand('insertUnorderedList'); commande('formatBlock', dans(nom) ? 'p' : nom); };
  async function lien() {
    const s = getSelection();
    if (!s.rangeCount || !texte.contains(s.anchorNode) || (s.isCollapsed && !dans('a'))) { annoncer('Sélectionnez d’abord les mots qui doivent porter le lien.', true); return; }
    const plage = s.getRangeAt(0).cloneRange(), existant = dans('a');
    if (existant && s.isCollapsed) plage.selectNodeContents(existant);
    let u = await demander('Ajouter un lien', 'Collez l’adresse de la page. Laissez vide pour retirer le lien.', 'Valider', 'Adresse', existant?.href || '');
    if (u === null) return;
    texte.focus(); s.removeAllRanges(); s.addRange(plage);
    if (!u) { commande('unlink'); return; }
    if (!/^(https?:|mailto:)/i.test(u)) u = (/^\S+@\S+$/.test(u) ? 'mailto:' : 'https://') + u;
    if (!URL.canParse(u)) { annoncer('Cette adresse n’est pas valide.', true); return; }
    commande('createLink', u);
  }
  const outil = (nom, fn) => el('button', { type: 'button', onmousedown: ev => ev.preventDefault(), onclick: fn }, nom);
  const outils = el('div', { className: 'outils', role: 'toolbar', 'aria-label': 'Mise en forme' }, outil('Intertitre', basculer('h2')), outil('Gras', () => commande('bold')), outil('Italique', () => commande('italic')), outil('Liste', () => commande('insertUnorderedList')), outil('Citation', basculer('blockquote')), outil('Lien', lien), outil('Annuler', () => commande('undo')));
  texte.addEventListener('paste', ev => {
    ev.preventDefault();
    const h = ev.clipboardData.getData('text/html'), brut = ev.clipboardData.getData('text/plain');
    const blocs = h ? lireBlocs(new DOMParser().parseFromString(h, 'text/html').body) : brut.split(/\r?\n+/).filter(x => x.trim()).map(x => ({ t: 'p', c: [{ x }] }));
    if (!blocs.length) return;
    // Un simple bout de phrase se colle dans la ligne en cours ; un texte complet garde ses paragraphes
    if (blocs.length === 1 && blocs[0].t === 'p') document.execCommand('insertText', false, blocs[0].c.map(r => r.x).join(''));
    else { const t = el('div', {}); t.append(...afficherBlocs(blocs)); document.execCommand('insertHTML', false, t.innerHTML); }
    noter();
  });
  texte.addEventListener('drop', ev => ev.preventDefault());
  document.execCommand('defaultParagraphSeparator', false, 'p');

  // Contenu actuel, garde sur l'appareil, liste de ce qui manque
  const lire = () => ({
    titre: titre.value.trim(), chapo: chapo.value.trim(), rubrique: radios.find(r => r.checked)?.value || '', signature: signature.value.trim(), retenir: retenir.map(r => r.value.trim()).filter(Boolean), texte: lireBlocs(texte),
    photo: photo && { ...photo, legende: legende.value.trim(), auteur: auteur.value.trim() },
  });
  const manques = el('ul', { className: 'manques' });
  function verifier(v = lire()) {
    const l = [['Titre', v.titre, titre], ['Résumé', v.chapo, chapo], ['Rubrique', v.rubrique, radios[0]], ['Photo', v.photo, cadre], ['Description de la photo', v.photo?.legende, photo ? legende : cadre], ['Texte', v.texte.length, texte]];
    manques.replaceChildren(...l.map(([n, ok]) => el('li', { className: ok ? 'fait' : '' }, n, el('span', { className: 'cache' }, ok ? ' : fait' : ' : à faire'))));
    texte.classList.toggle('est-vide', !v.texte.length && texte.children.length <= 1 && !texte.querySelector('ul,h2,blockquote'));
    return l.filter(([, ok]) => !ok);
  }
  let reference, attente;
  const modifie = () => JSON.stringify(lire()) !== reference;
  const garder = () => { const v = lire(); verifier(v); if (JSON.stringify(v) !== reference) gardeLocal.ecrire(idLocal, { version: a?.version || 0, article: v }); else gardeLocal.effacer(idLocal); };
  function noter() { clearTimeout(attente); attente = setTimeout(garder, 400); }

  // Enregistrer, publier, aperçu
  async function enregistrer(bouton, publier) {
    const v = lire();
    if (publier) {
      const m = verifier(v);
      if (m.length) {
        annoncer(`Il manque encore : ${m.map(x => x[0].toLowerCase()).join(', ')}.`, true);
        const cible = m[0][2]; cible.scrollIntoView({ block: 'center' }); (cible.matches('div:not([contenteditable])') ? $('button', cible) : cible)?.focus({ preventScroll: true });
        return;
      }
      if (!enLigne && !await demander('Mettre cet article en ligne ?', 'Il sera visible par tout le monde. Vous pourrez encore le modifier ou le retirer.', 'Mettre en ligne')) return;
    }
    const r = await pendant(bouton, publier ? 'Mise en ligne…' : 'Enregistrement…', () => appeler('enregistrer', { id: a?.id, version: a?.version, article: v, publier, une: une.checked }));
    if (!r) return;
    clearTimeout(attente);
    gardeLocal.effacer(idLocal);
    const nouveau = !a;
    a = r.article;
    remplacerArticle(a); etat.mosaique = r.mosaique;
    reference = JSON.stringify(lire());
    if (publier) { fermer(); ecranReussite(a, enLigne, r.immediat); } else {
      annoncer('Brouillon enregistré.');
      if (nouveau) { fermer(); history.replaceState(null, '', `#/article/${a.id}`); ecranEditeur(a.id); }
    }
  }
  async function apercu(ev) {
    const r = await pendant(ev.currentTarget, 'Préparation…', () => appeler('apercu', { id: a?.id, publie: a?.publie, article: lire() }));
    if (!r) return;
    const d = $('#d-apercu');
    $('iframe', d).srcdoc = r.html;
    $('button', d).onclick = () => d.close();
    d.onclose = () => { $('iframe', d).srcdoc = ''; };
    d.showModal();
  }
  async function retirer(ev) {
    const b = ev.currentTarget;
    if (!await demander('Retirer cet article du site ?', 'Les lecteurs ne le verront plus. Il sera gardé dans vos brouillons, dans sa dernière version enregistrée.', 'Retirer du site')) return;
    const r = await pendant(b, 'Un instant…', () => appeler('statut', { id: a.id, statut: 'brouillon' }));
    if (r) { remplacerArticle(r.article); etat.mosaique = r.mosaique; clearTimeout(attente); gardeLocal.effacer(idLocal); fermer(); onglet = 'brouillon'; annoncer('Article retiré du site. Il est dans vos brouillons.'); location.hash = '#/'; }
  }
  const fermer = () => { quitter = null; };

  const champ = (nom, aide, ...c) => el('div', { className: 'champ' }, el('label', {}, nom, ...c), aide && el('p', { className: 'aide' }, aide));
  const formulaire = el('div', { oninput: noter },
    champ('Titre', null, titre), champ('Résumé', null, chapo),
    el('fieldset', {}, el('legend', {}, 'Rubrique'), el('div', { className: 'choix' }, etat.rubriques.map((r, i) => el('label', {}, radios[i], el('span', {}, r.nom))))),
    el('fieldset', {}, el('legend', {}, 'Photo'), fichier, cadre),
    el('fieldset', {}, el('legend', {}, 'Texte de l’article'), outils, texte),
    el('fieldset', { className: 'essentiel' }, el('legend', {}, 'L’essentiel (facultatif)'), el('p', { className: 'aide' }, 'Les idées à retenir, affichées dans un encadré à côté du texte.'), retenir),
    champ('Signature', null, signature));
  const bEnregistrer = !enLigne && el('button', { type: 'button', onclick: ev => enregistrer(ev.currentTarget, false) }, 'Enregistrer le brouillon');
  const panneau = el('aside', { className: 'panneau' },
    el('h2', {}, enLigne ? 'Article en ligne' : 'Avant de publier'), manques,
    el('label', { className: 'coche' }, une, 'Afficher en grand à la une'),
    el('button', { type: 'button', className: 'fort', onclick: ev => enregistrer(ev.currentTarget, true) }, enLigne ? 'Mettre à jour l’article' : 'Mettre en ligne'),
    bEnregistrer, el('button', { type: 'button', onclick: apercu }, 'Voir un aperçu'),
    enLigne && el('button', { type: 'button', className: 'discret danger', onclick: retirer }, 'Retirer du site'));

  montrerPhoto();
  remplir(depart.texte);
  ecran.replaceChildren(el('a', { className: 'retour', href: '#/' }, 'Retour aux articles'), el('div', { className: 'editeur' }, formulaire, panneau));
  reference = JSON.stringify(lire());
  verifier();

  const garde = gardeLocal.lire(idLocal);
  if (garde?.article && JSON.stringify(garde.article) !== reference) {
    const bandeau = el('div', { className: 'reprise' }, el('strong', {}, 'Un texte non enregistré a été retrouvé sur cet appareil.'), el('div', { className: 'boutons' },
      el('button', { type: 'button', className: 'fort', onclick: () => {
        const v = garde.article;
        titre.value = v.titre; chapo.value = v.chapo; signature.value = v.signature; radios.forEach(r => { r.checked = r.value === v.rubrique; }); retenir.forEach((r, i) => { r.value = v.retenir[i] || ''; });
        photo = v.photo; legende.value = photo?.legende || ''; auteur.value = photo?.auteur || '';
        montrerPhoto(); remplir(v.texte); bandeau.remove(); garder(); ajuster();
      } }, 'Reprendre ce texte'),
      el('button', { type: 'button', onclick: () => { gardeLocal.effacer(idLocal); bandeau.remove(); } }, 'L’effacer')));
    $('.editeur').before(bandeau);
  }
  quitter = { modifie, garder: () => { clearTimeout(attente); if (modifie()) garder(); } };
  if (!id) titre.focus();
}

function ecranReussite(a, misAJour, immediat) {
  const lien = `${location.origin}/${a.slug}.html`;
  const copier = el('button', { onclick: async () => { try { await navigator.clipboard.writeText(lien); annoncer('Lien copié. Collez-le dans WhatsApp ou Facebook.'); } catch { annoncer(`Copiez ce lien : ${lien}`, true); } } }, 'Copier le lien');
  ecran.replaceChildren(el('div', { className: 'reussite' }, el('h1', { tabIndex: -1 }, misAJour ? 'L’article est à jour' : 'L’article est en ligne'),
    el('p', {}, immediat ? `« ${a.titre} » est visible dès maintenant.` : `« ${a.titre} » est enregistré. L’affichage peut demander quelques heures pour se mettre à jour.`),
    el('div', { className: 'boutons' }, el('a', { className: 'bouton fort', href: lien, target: '_blank', rel: 'noopener' }, 'Voir l’article'), copier, el('a', { className: 'bouton', href: '#/' }, 'Retour aux articles'))));
  history.replaceState(null, '', '#/fait');
  onglet = 'publie';
  scrollTo(0, 0);
  $('h1', ecran).focus();
}

// --- Le chiffre et le mot
function ecranAccueil() {
  const c = etat.chiffre || {}, m = etat.mot || {}, publies = etat.articles.filter(a => a.statut === 'publie');
  const choix = v => { const s = el('select', {}, el('option', { value: '' }, 'Aucun article'), publies.map(a => el('option', { value: a.id }, a.titre))); s.value = publies.some(a => a.id === v) ? v : ''; return s; };
  const i = (value, maxLength) => el('input', { type: 'text', value: value || '', maxLength, required: true }), t = (value, maxLength) => el('textarea', { rows: 3, value: value || '', maxLength, required: true });
  const x = { cv: i(c.valeur, 24), ct: t(c.texte, 180), ca: choix(c.article), mt: i(m.terme, 30), mx: t(m.texte, 220), ma: choix(m.article) };
  ecran.replaceChildren(el('h1', {}, 'Le chiffre et le mot'), el('p', { className: 'aide' }, 'Deux petits encadrés de la page d’accueil. Changez-les aussi souvent que vous voulez.'),
    el('form', { onsubmit: async ev => {
      ev.preventDefault();
      const r = await pendant(ev.submitter, 'Enregistrement…', () => appeler('encarts', { chiffre: { valeur: x.cv.value, texte: x.ct.value, article: x.ca.value }, mot: { terme: x.mt.value, texte: x.mx.value, article: x.ma.value } }));
      if (r) { etat.chiffre = r.chiffre; etat.mot = r.mot; annoncer('La page d’accueil est à jour.'); }
    } }, el('div', { className: 'reglages' },
      el('div', {}, el('h2', {}, 'Le chiffre'), el('label', {}, 'Chiffre', x.cv), el('label', {}, 'Explication', x.ct), el('label', {}, 'Article à lire', x.ca)),
      el('div', {}, el('h2', {}, 'Le mot'), el('label', {}, 'Mot', x.mt), el('label', {}, 'Définition', x.mx), el('label', {}, 'Article à lire', x.ma))),
    el('button', { className: 'fort' }, 'Enregistrer')));
}

// --- Compte
function ecranCompte() {
  const p = (nom, autocomplete) => el('input', { type: 'password', name: nom, autocomplete, required: true, minLength: nom === 'nouveau' ? 12 : 1 });
  const ancien = p('ancien', 'current-password'), nouveau = p('nouveau', 'new-password');
  ecran.replaceChildren(el('h1', {}, 'Mon compte'), el('p', { className: 'aide' }, `Connecté avec ${etat.email}`),
    el('form', { className: 'compte', onsubmit: async ev => {
      ev.preventDefault();
      const f = ev.currentTarget;
      if (await pendant(ev.submitter, 'Un instant…', () => appeler('motdepasse', { ancien: ancien.value, nouveau: nouveau.value }))) { f.reset(); annoncer('Mot de passe changé.'); }
    } }, el('h2', {}, 'Changer de mot de passe'), el('label', {}, 'Mot de passe actuel', ancien), el('label', {}, 'Nouveau mot de passe', nouveau), el('p', { className: 'aide' }, '12 caractères au moins. Plusieurs mots séparés par des tirets sont faciles à retenir.'),
    el('label', { className: 'coche' }, el('input', { type: 'checkbox', onchange: ev => { ancien.type = nouveau.type = ev.target.checked ? 'text' : 'password'; } }), 'Afficher les mots de passe'), el('button', { className: 'fort' }, 'Changer le mot de passe')),
    el('div', { className: 'compte' }, el('h2', {}, 'Quitter'), el('button', { onclick: async ev => { if (await pendant(ev.currentTarget, 'Un instant…', () => appeler('deconnexion'))) { location.hash = '#/'; location.reload(); } } }, 'Se déconnecter')));
}

// Agrandit les champs avec le texte dans les navigateurs qui ne savent pas le faire seuls
function ajuster(t) {
  if (CSS.supports('field-sizing', 'content')) return;
  for (const x of t ? [t] : document.querySelectorAll('main textarea')) { x.style.height = 'auto'; x.style.height = `${x.scrollHeight + 4}px`; }
}
addEventListener('input', ev => { if (ev.target.matches('textarea')) ajuster(ev.target); });
addEventListener('resize', () => ajuster());

// --- Navigation
let adresse = location.hash;
async function naviguer() {
  if (location.hash === adresse && ecran.dataset.pret) return;
  if (quitter) {
    quitter.garder();
    if (quitter.modifie()) {
      const voulue = location.hash;
      history.replaceState(null, '', adresse || '#/');
      if (!await demander('Quitter sans enregistrer ?', 'Votre texte restera sur cet appareil, mais il n’est pas enregistré dans le journal.', 'Quitter')) return;
      history.replaceState(null, '', voulue || '#/');
    }
    quitter = null;
  }
  adresse = location.hash;
  setTimeout(ajuster, 0);
  ecran.dataset.pret = '1';
  const [, page = '', id] = adresse.split('/');
  for (const l of document.querySelectorAll('.haut nav a')) l.toggleAttribute('aria-current', l.hash === `#/${['accueil', 'compte'].includes(page) ? page : ''}`);
  ({ nouveau: () => ecranEditeur(), article: () => ecranEditeur(id), accueil: ecranAccueil, compte: ecranCompte }[page] || ecranListe)();
  scrollTo(0, 0);
}
addEventListener('hashchange', naviguer);
addEventListener('beforeunload', ev => { if (quitter) { quitter.garder(); if (quitter.modifie()) ev.preventDefault(); } });

async function demarrer() {
  ecran.replaceChildren(el('p', { className: 'vide' }, 'Chargement…'));
  try { etat = await appeler('etat'); } catch (e) { ecran.replaceChildren(el('p', { className: 'vide' }, e.message), el('button', { onclick: demarrer }, 'Réessayer')); return; }
  $('#haut').hidden = false;
  naviguer();
}
demarrer();
