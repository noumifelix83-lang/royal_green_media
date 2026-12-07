// Prépare les fichiers fixes du journal dans site/public/ : styles, polices, photos d'exemple, espace de rédaction.
// Les pages elles-mêmes sont fabriquées à la demande par api/page.js.
// Ce script vide le dossier : le lancer avant site/build.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const D = path.dirname(fileURLToPath(import.meta.url));
const V1 = path.join(D, '../site');
const OUT = path.join(V1, 'public');
fs.rmSync(OUT, { recursive: true, force: true });
for (const d of ['assets', 'photos', 'redaction']) fs.cpSync(path.join(D, d), path.join(OUT, d), { recursive: true });
for (const f of ['bandeau-couleur.svg', 'bandeau-fond-sombre.svg', 'icone.svg', 'polices/montserrat-latin-700-normal.woff2', 'polices/source-serif-4-latin-400-normal.woff2']) fs.copyFileSync(path.join(V1, 'assets', f), path.join(OUT, 'assets', f));
console.log('V2 : fichiers fixes prêts dans site/public/');
