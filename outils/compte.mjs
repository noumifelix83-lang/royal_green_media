// Crée un compte de rédaction, ou lui donne un nouveau mot de passe s'il existe déjà :
//   npm run compte -- adresse@exemple.com "Prénom Nom"
// Le mot de passe est écrit dans ACCES-REDACTION.txt (jamais envoyé sur GitHub ni sur Vercel).
import fs from 'node:fs';
import { randomBytes, randomInt } from 'node:crypto';
import { supabase } from '../lib/stockage.js';

const [email, nom] = process.argv.slice(2);
if (!/^\S+@\S+\.\S+$/.test(email || '') || !nom) { console.error('Utilisation : npm run compte -- adresse@exemple.com "Prénom Nom"'); process.exit(1); }
const MOTS = 'arbre banane cacao canard carotte cerise chemin citron colline corail cuivre dune etoile falaise feuille fleuve foret fougere galet girafe goyave graine herbe ile jardin jasmin lagune lezard lune mangue maree melon miel mil nuage ocean olive orage orange palmier papaye pelican perle plage pluie poivre prairie racine riviere rocher rosee ruche sable safran savane sentier soleil source tamarin terre tigre tortue vallee vanille vent verger volcan zebre'.split(' ');
const motDePasse = [...Array(5)].map(() => MOTS[randomInt(MOTS.length)]).join('-') + '-' + randomInt(10, 100);

const { users } = await (await supabase('/auth/v1/admin/users?per_page=1000')).json();
const existant = users.find(u => u.email?.toLowerCase() === email.toLowerCase());
const corps = { email, password: motDePasse, email_confirm: true, user_metadata: { nom }, app_metadata: { role: 'redaction', session: randomBytes(8).toString('hex') } };
await supabase(`/auth/v1/admin/users${existant ? `/${existant.id}` : ''}`, { method: existant ? 'PUT' : 'POST', corps });
fs.appendFileSync('ACCES-REDACTION.txt', `${nom}\nE-mail : ${email}\nMot de passe : ${motDePasse}\n\n`);
console.log(`Compte ${existant ? 'mis à jour' : 'créé'}. Mot de passe dans ACCES-REDACTION.txt`);
