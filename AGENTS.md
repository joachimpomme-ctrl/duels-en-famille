# Mash Potes : consignes pour les agents de code

Jeu web familial de 18 mini-jeux, à deux ou trois et jusqu’à quatre dans neuf jeux en jeu libre, sur un seul écran. En ligne : https://duels-en-famille.vercel.app/

Lis ce fichier, puis dans `README.md` les parties qui touchent à ta tâche, puis `tests/README.md`.

## Règles à ne jamais enfreindre

1. **Ne pousse rien sur `main`.** `main` part en production. Tu travailles sur la branche indiquée dans la demande et tu proposes une pull request. Tu ne fusionnes pas : c'est le propriétaire du dépôt qui décide.
2. **Le dépôt est public.** N'ajoute aucun prénom d'enfant, aucune photo, aucune donnée personnelle, aucune clé. Dans les tests et les exemples : « Joueur 1 », « Joueur 2 », « Joueur 3 ».
3. **Aucune dépendance dans le jeu**, aucun appel réseau externe, aucune police ou image externe. Seules les pistes locales de `musiques/` sont chargées à la demande par le jeu, avec un secours synthétisé. Le jeu doit marcher sans réseau.
4. **Ne touche pas aux autres jeux.** Si tu dois modifier le cœur commun, change le minimum et signale-le dans la pull request.
5. **Ne supprime pas et n'assouplis pas un test pour le faire passer.** Si un test doit changer parce que le comportement voulu change, explique pourquoi.
6. **Ne déclare vérifié que ce que tu as exécuté.** Le plaisir de jeu, la vraie manette et la lisibilité au vidéoprojecteur restent des hypothèses tant que la famille n'a pas joué.

## Pour qui, sur quoi

- Un adulte et trois enfants, en soirée, sur un canapé. Parties courtes.
- Mac branché à un vidéoprojecteur, navigateur Chrome. Aussi un Pixel 9a avec Chrome.
- Quatre manettes, dont deux SNES USB et une Bluetooth façon Switch.
- Une manette donne une croix, un bouton 1 et un bouton 2. N'utilise rien d'autre en jeu : ni stick analogique, ni gâchettes, ni souris.
- Tout se fait à la manette, menus compris. Jamais plus d'une personne au clavier.

## Ce qui compte, dans l'ordre

1. Le fun et la jouabilité. On comprend en dix secondes, on a envie d'une revanche.
2. La lisibilité depuis un canapé : gros personnages, contrastes francs, chacun retrouve le sien tout de suite.
3. Des graphismes et des sons soignés, au niveau des meilleurs jeux déjà présents.
4. Une identité propre. Évite ce qui se reconnaît comme fait par une IA : dégradés violets, cartes en verre dépoli, néons partout, emojis en guise de dessins, formes géométriques sans caractère. Pas de personnage ni de décor copié d'un jeu connu.

## Le code

- Le code du jeu est dans `index.html` (environ 7,71 Mo). Les musiques de partie sont dans `musiques/` (13,68 Mo au total). Certaines lignes contiennent des images ou des enregistrements volumineux en base64 : **n'affiche jamais le fichier entier**. Utilise `grep -n`, puis `sed -n 'début,finp' index.html | cut -c1-400`.
- Le fichier est découpé en blocs `<script>` indépendants, chacun dans sa fonction. Un bloc qui casse ne doit pas emporter les autres.
- JavaScript simple, canvas 2D. Textes affichés et commentaires en français, avec les accents. Pas de tiret cadratin.
- Les tests du dépôt vérifient aussi que les données déjà enregistrées dans le navigateur (`localStorage`, clés `duels_...` et `duels-famille-v2`) se chargent encore. Ne renomme pas ces clés.

### Repères

| Nom | Rôle |
|---|---|
| `W`, `H`, `PY`, `PH` | Écran logique de 960 × 540. Les 50 premiers pixels sont pour le bandeau des scores, le jeu se dessine sous `PY`. |
| `GAMES.<clé>` | Déclaration d'un jeu : `name`, `rule`, `keys`, `to`, `trois`, `n3`, `reset(m)`, `update(m,dt)`, `draw(m)`, `bot(m,i)`. |
| `M` | Le match en cours : `M.a`, `M.b`, `M.c` (troisième joueur ou `null`), `M.d` (quatrième joueur ou `null`), `M.score`, `M.S` (état du jeu). |
| `inp[i]` | Entrées du joueur `i` : `up`, `down`, `left`, `right`, `x` (bouton 1), `b` (bouton 2). `inp[i].p` : la même chose, vraie seulement à l'instant de l'appui. |
| `point(i,false,msg)`, `drawRound()` | Donner la manche au joueur `i`, ou la rejouer. `to` est le nombre de manches à gagner. |
| `nm(id)`, `COL` | Nom d'un joueur, couleurs des trois joueurs. `COULEURS` ajoute le vert du quatrième. |
| `cfg.cpu` | Niveau de l'ordi : 0 facile, 1 moyen, 2 fort. |
| `AID(i)` | Aide accordée à un joueur dans les réglages, à prendre en compte dans les duels. |
| `layer`, `rr`, `disc`, `text`, `shade`, `ptDraw`, `shk` | Outils de dessin. Un décor fixe se dessine une seule fois dans `layer`. |
| `tone`, `fnoise`, `SFX`, `SONGS` | `FUNK` pilote l'accueil. `DISQUES` et `MIX` pilotent les musiques des parties. Les bruitages sont dans `bruits81` et leurs niveaux dans `REGLAGES` du bloc SON 2. Garder le secours synthétisé et vérifier le cache avec `npm run installable`. |
| `VERSION` | Numéro affiché en bas de l'accueil, avec la date réelle du jour. |
| `DEFG`, `cfg.games` | Jeux cochés par défaut pour les tournois. |
| `ORDRE`, `ETIQ`, `VIG` (bloc `<!--ACCUEIL0-->`) | Accueil : ordre des vignettes, étiquettes, images. Il existe un autre `VIG` dans le premier bloc : ce n'est pas le même. |

Le meilleur modèle à lire pour un nouveau jeu est Barbouille, entre `<!--BARB0-->` et `<!--BARB1-->`. Reprends sa structure, pas son dessin ni son gameplay.

### Pièges connus

- `update` reçoit un `dt` variable, parfois nul. Rien ne doit dépendre du nombre d'images par seconde, et un grand pas de temps ne doit pas faire traverser un mur.
- `reset` est rappelé à chaque manche : remets tout l'état à zéro.
- Des fonctions centrales (`startMatch`, `endMatch`, `showIntro`) sont enveloppées plusieurs fois. Ne les enveloppe pas une fois de plus si tu peux l'éviter.
- Un jeu qui déclare `trois` peut être tiré dans la coupe à trois. `quatre` et `n4` sont réservés au jeu libre et utilisés par Course, Roues libres, Boum, Artillerie, Tours de garde, Cuisine, Barbouille, Sumo et Avions : mission.
- Les réglages de gameplay vont en constantes commentées, en tête du bloc du jeu.

## Tests

Installation, une fois, avec le réseau :

```
cd tests
npm install
npx playwright install --with-deps chromium
```

Ensuite, toujours depuis `tests` :

```
PARTIES=1,16 npm run rapide   # seulement certaines parties, pendant le travail
npm run rapide                # tout, 15 à 45 minutes, une seule fois, avant de livrer
JEUX=barb npm run long        # test long limité à un jeu
node vignettes.mjs barb 6     # fabrique la vignette d'accueil d'un jeu
```

- Le résultat attendu est « Tout passe ». Référence au lot 89 : 1 151 vérifications.
- Volley (partie 10) et Barbouille (partie 16) échouent parfois par hasard, entre ordis. Relance la partie seule avant de conclure, et signale-le.
- Un nouveau jeu apporte sa propre partie dans `tests/rapide.mjs` et s'ajoute aux listes de jeux de `rapide.mjs` et `long.mjs`.
- `npm run empreintes` sert aux lots de ménage du code, pas aux nouveaux jeux.
- Regarde ton travail : prends des captures en cours de partie, à deux et à trois, aussi à quatre pour les jeux compatibles, et corrige ce qui est laid ou illisible.

## Livraison

- Mets à jour `VERSION`, `README.md` et `tests/README.md`.
- Ouvre une pull request vers `main`, sans la fusionner. Elle contient : ce qui a été fait, les réglages faciles à bouger, le résultat exact des tests, ce qui a été touché dans le cœur, ce qui reste une hypothèse, et ce que tu n'as pas fait par rapport à la demande.
