# Royal Green Media

Journal en ligne consacré à l'économie verte. La page d'accueil se lit comme un arbre, de la canopée aux racines.

## Générer le site

Il faut Node.js 18 ou plus récent. Aucune dépendance à installer.

```
node site/build.mjs
```

Les pages sont créées dans `site/public/`. Ouvrez `site/public/index.html` dans un navigateur.

## Organisation

- `logo/` : logo rond (`sceau`), logo horizontal (`bandeau`) et icône, en SVG et PNG
- `site/contenu/articles.json` : les articles
- `site/contenu/rubriques.json` : les six rubriques
- `site/assets/` : styles, polices et logos du site
- `site/build.mjs` : gabarits, illustrations et génération des pages

## Ajouter un article

Ajoutez un bloc dans `site/contenu/articles.json`, puis relancez la génération.

- `slug` : adresse de la page, unique, sans accents ni espaces
- `rubrique` : `canopee`, `energie`, `recoltes`, `pousses`, `seve` ou `racines`
- `une` : `true` pour l'article affiché en tête de l'accueil (un seul à la fois)
- `texte` : liste de paragraphes ; une ligne qui commence par `## ` devient un intertitre

L'accueil affiche les deux premiers articles de chaque rubrique, dans l'ordre du fichier.

## État du contenu

Les articles actuels sont des exemples. Ils doivent être relus et vérifiés, ou remplacés, avant la mise en ligne.
