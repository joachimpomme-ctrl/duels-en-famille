# Mash Potes

Anciennement « Duels en famille » : le dépôt, l'adresse Vercel et les clés de stockage du navigateur gardent l'ancien nom.

Mini-jeux à deux ou trois manettes, en jeu libre ou en tournoi. Un seul fichier, `index.html`, sans dépendance.

## Robustesse

- Une erreur dans un mini-jeu arrête le match et rend la main au joueur, au lieu de figer le jeu. Elle est notée dans le journal des erreurs, accessible en bas de l'accueil.
- Le code est découpé en blocs indépendants : un module qui casse au chargement n'emporte pas les autres.
- Les données enregistrées dans le navigateur sont vérifiées au chargement.
- Le numéro de version s'affiche en bas de l'accueil. Il se règle dans la constante `VERSION`, au début du premier bloc de script.

## Tests

Voir `tests/README.md`. À lancer avant chaque mise en ligne : `cd tests && npm run rapide`.

## Sauvegardes

Les branches `sauvegarde-...` figent le jeu à une date donnée.
