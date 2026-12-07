# Royal Green Media

Journal en ligne consacré à l'économie verte, avec un espace de rédaction intégré à l'adresse `/redaction`.

## Essayer sur son ordinateur

Il faut Node.js 22 ou plus récent.

```
npm install
npm run local
```

- Journal : http://localhost:3000
- Rédaction : http://localhost:3000/redaction (essai@exemple.test, mot de passe `essai-local-123`)

En local, les données vont dans `.donnees-locales/`, jamais dans la base en ligne.

## Organisation

- `api/` : pages du journal, photos et actions de la rédaction (fonctions Vercel)
- `lib/` : articles, connexion, accès à Supabase et fabrication des pages
- `site/redaction/` : écrans de l'espace de rédaction
- `site/assets/` et `site/photos/` : styles, polices et photos d'exemple
- `site/contenu.json` : rubriques et réglages de départ
- `supabase/schema.sql` : tables et stockage des photos
- `logo/` : logo en SVG et PNG

## Mise en ligne

1. Relier une base Supabase au projet Vercel, qui fournit `SUPABASE_URL`, la clé secrète et `POSTGRES_URL_NON_POOLING`.
2. Ajouter `SESSION_SECRET` dans Vercel : au moins 32 caractères au hasard.
3. `vercel env pull .env.local`, puis `npm run base` pour créer les tables et ajouter les articles d'exemple.
4. `vercel deploy --prod`

Le site affiche « Démonstration » et demande aux moteurs de recherche de ne pas le référencer tant que `DEMO` ne vaut pas `0` dans Vercel.

## Comptes de la rédaction

```
npm run compte -- adresse@exemple.com "Prénom Nom"
```

La commande crée le compte, ou remplace le mot de passe s'il existe déjà. Le mot de passe est écrit dans `ACCES-REDACTION.txt`, qui reste sur l'ordinateur. Pour retirer un accès, supprimer l'utilisateur dans Supabase (Authentication > Users).
