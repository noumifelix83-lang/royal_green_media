// Prépare les fichiers fixes du journal dans site/public/ : styles, polices, logo, photos d'exemple, espace de rédaction.
// Les pages elles-mêmes sont fabriquées à la demande par api/page.js.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const D = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(D, 'public');
fs.rmSync(OUT, { recursive: true, force: true });
for (const d of ['assets', 'photos', 'redaction']) fs.cpSync(path.join(D, d), path.join(OUT, d), { recursive: true });
console.log('Fichiers fixes prêts dans site/public/');
