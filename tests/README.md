# Tests de Mash Potes

Ces tests ouvrent le jeu dans un Chrome sans écran et le font tourner tout seul.
Ils ne remplacent pas une vraie partie sur le Mac ou le téléphone : ils vérifient que rien ne casse.

## Installation (une fois)

```
cd tests
npm install
npx playwright install chromium
```

## Lancer

```
npm run rapide     # avant chaque mise en ligne, quelques minutes
npm run long       # après un gros changement dans un mini-jeu, 15 à 30 minutes
```

Le programme se termine sur « Tout passe » ou sur la liste des échecs.
`VERBEUX=1` affiche aussi chaque vérification réussie. `PARTIES=2,4` ne lance que ces parties. Pour le test long, `JEUX=golf,race` le limite à quelques jeux.
`CHROME=/chemin/vers/chrome` choisit le navigateur. `PLAYWRIGHT_PATH=/chemin/vers/playwright/index.mjs` sert si Playwright est installé ailleurs.

## L'application installable : `installable.mjs` (lot 46)

`npm run installable` (environ 1 minute). Le jeu est servi par un petit serveur web local, car un service worker ne marche pas en fichier local. 30 vérifications :
- le manifeste (nom, plein écran, paysage) et les trois icônes, lus sans erreur par Chrome ;
- Chrome juge le jeu installable (vérifié avec un profil normal, car Chrome n'installe rien en navigation privée) ;
- le service worker prend la main et garde une copie du jeu ;
- sans réseau, le jeu démarre, la signature et Funk Velours sont lus, puis une partie se lance ;
- une nouvelle version arrive dès le lancement suivant, et c'est elle qui démarre ensuite sans réseau.

Ce test tourne sur Chrome pour ordinateur. L'installation réelle sur le Pixel, l'icône, le plein écran et les manettes Bluetooth dans l'application installée restent à essayer sur le téléphone.

Les icônes sont dessinées par `outils/icone.py` (cairo) : `python3 outils/icone.py ../icones`.

## Le filet du ménage : `empreintes.mjs` (lot 44)

Il sert aux lots qui réorganisent le code sans rien changer au jeu. Il prouve que le jeu se comporte et se dessine exactement comme avant.

```
npm run empreintes            # compare à la référence, environ 8 minutes
npm run empreintes:ref        # enregistre la référence (seulement sur main, avant de toucher au code)
SCENES=race,sumo npm run empreintes    # seulement les scènes dont le nom contient un de ces mots
COUVERTURE=1 npm run empreintes        # écrit aussi la liste du code jamais exécuté
```

Comment ça marche :
- 77 parties jouées en accéléré : les 17 jeux en ordi contre ordi et avec une manette tenue au hasard, chaque variante (circuits, mondes de Roues libres, Volley, Sumo), chaque jeu à trois, les 5 mondes de la cuisine, les 4 mondes de Tours de garde (niveaux 1 et 5, 80 s de jeu pour voir les vagues). Plus 26 photos de menus (accueil, file, tournoi, onglets des réglages, écran de chaque jeu, pause, résultat).
- Le hasard est rejoué à partir d'une graine, l'heure et les minuteries sont virtuelles, chaque partie tourne dans une page neuve. Deux passages donnent exactement les mêmes empreintes.
- À trois instants de chaque partie : l'image exacte, une image grossière (cases de 8 px) et l'état complet du jeu. Toutes les secondes, une empreinte légère de l'état, pour dater une divergence.
- La référence est dans `empreintes/ref.json`, avec les vignettes dans `empreintes/ref/`. En cas de différence, les nouvelles vignettes vont dans `empreintes/sortie/` (non suivi par git).

Lire le résultat :
- « Rien n'a bougé » : le lot peut partir.
- « état différent », « la partie diverge » : le jeu ne se comporte plus pareil. À corriger, ou à expliquer si c'est voulu.
- « dessin différent » avec un état identique : seul le dessin a changé. Comparer les vignettes.
- Un changement qui tire le hasard dans un autre ordre fait diverger toute la partie : c'est voulu, le ménage ne doit pas changer l'ordre des calculs.

Ce que le filet ne couvre pas : le son (parties en silence), les vraies manettes, le tactile, la saisie des touches du clavier, les fins de carrière et de tournoi. Un lot qui touche à ces parties demande les tests rapides et un essai réel.

Vérifié au lot 44 : une vitesse de balle de Raquettes changée de 1 % est repérée (seul ce jeu diverge) ; une couleur de bandeau changée donne « dessin différent » avec un état identique ; une réécriture neutre et le retrait de l'ancienne remise à zéro de Raquettes ne bougent rien.

`JEU=/chemin/index.html` compare une autre copie du jeu (pour tester le filet lui-même).

## Ce que vérifie `rapide.mjs`

1. Les 16 jeux se lancent, la course dans ses deux affichages.
2. Une erreur en pleine partie (dessin, calcul, ordi, préparation) n'arrête plus le jeu : message, journal, relance possible. En tournoi le match est rejoué, puis change de jeu à la deuxième panne.
3. Un module qui casse au chargement n'emporte pas les autres. Si le cœur casse, l'écran de secours s'affiche.
4. Vingt-trois jeux de données enregistrées abîmées : le jeu démarre et un match va au bout.
5. Onze navigateurs incomplets (sans carte graphique, sans son, sans manettes, tactile...).
6. Entrées au hasard sur chaque jeu, version courte.
7. Course : les embranchements sont en place sur chaque circuit, on choisit son bras, les objets touchent sur les deux bras, cinq courses complètes vont au bout. Le choix du circuit en jeu libre : six boutons sur l'écran de la Course, le circuit choisi gardé pour toutes les courses du match et pour la revanche, « Au hasard » qui tourne comme avant, duels de tournoi inchangés. La Course à trois : le troisième joueur sur l'écran du jeu, le choix des trois karts, la grille à trois pilotes et trois karts de l'ordi, les quatre quarts d'écran avec et sans la carte graphique, le premier des trois à l'arrivée qui marque, l'égalité sur la ligne, la fin de match, le retour au duel et à l'ordi, un bruit de moteur par pilote, des entrées au hasard pour trois pilotes. Dans « course complète », le dernier kart de l'ordi est forcé à vouloir le premier embranchement : le test ne dépend plus d'un tirage au sort.
8. Cuisine : le bouton « Jouer ensemble », le choix des cuisiniers en solo et à deux, les règles (cuisson, brûlé, client qui part), deux services complets menés par les cuisiniers automatiques, les records, la pause, une panne en plein service, des records abîmés, le hot-dog fait pas à pas (gestes, refus expliqués, conseils), le bistrot (feu, extincteur, burger) et le restaurant (assiettes, évier), avec des services complets et des entrées au hasard dans chacun, puis le duel (deux cuisines en miroir, mêmes commandes, un plat servi vaut un point, matchs complets entre cuisiniers automatiques), la carrière (carte, niveau filtré, défis, sauvegarde, niveau suivant, mondes qui s'ouvrent, sauvegarde abîmée) les deux gestes (courir, lancer, rattraper, ramasser, servir en lançant) et la pizzeria (les états de la pizza, l'ordre libre des garnitures, les refus du four et du guichet, la cuisson, le feu, une garniture lancée sur une pâte, des services complets), puis le bateau pirate (les recettes, la houle qui fait glisser les cuisiniers et ce qui traîne au sol, l'arrêt au meuble, le cuisinier qui se tient en travaillant, l'absence de houle ailleurs, des services complets), et enfin le jeu à trois (la troisième entrée et son clavier, l'attribution des trois manettes, le choix du troisième cuisinier, la porte dans le comptoir, les seuils relevés, un service complet à trois, le record à part, le retour à deux) avec Boum à trois (le choix du troisième joueur, les quatre coins dégagés, le dernier debout qui marque, l'égalité, la fin de match, la revanche, le retour au duel, des entrées au hasard pour trois), Traînées à trois (le départ du troisième en haut, sa traînée à lui, un mort qui ne finit pas la manche et dont la traînée s'efface, le dernier en piste qui marque, l'égalité, le retour au duel, des entrées au hasard) et Sumo à trois (le choix des trois lutteurs, les collisions deux à deux, l'onde et le sel qui touchent les deux autres, un sorti qui ne finit pas la manche, le dernier dans l'anneau qui marque, l'égalité, la fin de match, le retour au duel, des entrées au hasard), puis Avions à trois (le choix des trois avions, les tirs et les missiles qui visent l'avion adverse le plus proche, le choc entre deux avions, un abattu qui ne finit pas la manche, le dernier en vol qui marque, l'égalité, la mort subite, la fin de match, le retour au duel, des entrées au hasard), enfin Mini-golf à trois (trois balles posées sur le terrain à tous les trous, la troisième entrée, les chocs, le gel qui fige les deux autres, le plus près au temps écoulé, le premier dans le trou, la fin de match, le retour au duel, des entrées au hasard) et Artillerie à trois (les huit terrains avec le troisième char au milieu, les tours dans l'ordre, le tir, un char détruit qui ne finit pas la manche et dont le tour saute, le dernier debout, l'égalité, la fin de match, le retour au duel, des entrées au hasard), et Avions : mission à trois (le choix des trois avions, les trois places de départ, une balle ennemie, un bonus et le retour au centre pour le troisième, le plus de points qui gagne la manche, l'égalité tranchée par le boss, la fin de match, le retour à deux, des entrées au hasard). Les menus à la manette, avec une manette simulée : l'accueil sans clavier (pas de cadre avant la première pression, la croix dans son sens, la répétition quand on la maintient, tous les boutons atteints sauf la croix qui retire un joueur, le clavier sans effet, un joueur coché, le son, un invité ajouté), le choix d'un jeu et de ses joueurs, le retour sur le jeu quitté, la pause, le tournoi lancé. Le service complet de la cuisine à trois se joue avec un hasard fixé (graine 5, changeable par GRAINE=n) : trois cuisiniers automatiques se gênent, et sans ça ils ne servaient rien de temps en temps.

Lot 23, dans la partie 8 : l'accueil en grille (une vignette par jeu, un seul écran en 1280 × 760, réglages et tournoi rangés sur leurs écrans), la file (ordre, présents, enregistrement, cadre de la manette qui suit le joueur déplacé), la file qui tourne après un match (le perdant au bout, le suivant qui entre, le gagnant qui garde son côté, la revanche, à trois, jamais contre l'ordi ni en tournoi), l'accueil sur un téléphone tenu droit. Dans la partie 3 : si le bloc du nouvel accueil casse, l'ancien accueil reste en place.

Lot 24, dans la partie 8 : les écrans de sélection rangés en deux colonnes sur un écran (image et règle, « qui joue » en une ligne, « à trois » en un bouton, « Changer » qui déplie les boutons d'origine, circuits, mondes et lieux en vignettes), une partie lancée depuis l'écran rangé, l'ancienne forme gardée sur un téléphone.

Lot 25, dans la partie 8 : la fin de match et la présentation d'un match agrandies avec l'écran, la pause rangée (trois gros boutons, deux petits, le dépannage replié), le bouton 2 de la manette qui revient en arrière (pause, file, réglages, écran de sélection), la carte des commandes montrée une fois par joueur et par jeu.

Lot 27, partie 9 : Roues libres. Les trois pistes (hauteurs finies, pas de marche à remonter, rails au-dessus du sol, bassins, arrivée). La conduite : rouler, décoller d'un tremplin, sauter, salto arrière et avant posés, chute et relevé, figure lâchée à temps ou tenue trop longtemps, bassin, rail. Les trois engins vraiment différents. Le barème. La fin de manche (bonus d'arrivée, figures qui l'emportent sur l'arrivée, égalité, délai après le premier arrivé, piste suivante, fin de match). Le choix de l'engin. Le jeu à trois. Trois ordis au bout des trois pistes aux trois niveaux, un match complet entre ordis, des entrées au hasard à trois. La vignette à l'accueil et les seize jeux sur un écran. Dans la partie 3 : si le bloc de Roues libres casse, seul ce jeu manque.

Lot 28, partie 9 : les réceptions (posé, rattrapé par un rebond à moitié prix, chute seulement à l'envers, pour les trois engins, l'engin qui se remet à plat tout seul), les pièces à chacun, l'aimant, les cinq caisses, l'éclair jamais pour celui qui est en tête, les points doublés, l'airbag au sol et sur l'eau, le trampoline, la roue arrière, la série, le coup de pouce au distancé. Dans ces tests, l'effet des caisses est fixé (`forceEffet`), pour que rien ne dépende d'un tirage au sort.

Lot 29, partie 9 : six mondes sains, le choix du monde (sept boutons, monde gardé pour tout le match et pour la revanche), le tirage sans répétition, la Course qui garde son titre et ses boutons, la pesanteur de la base lunaire, la vitesse des pistes enneigées, trois ordis au bout des six mondes. Les vignettes des mondes sont des images composées comme celle du jeu.

Lot 30, partie 9 : les objets (garder, tirer au bouton 2 au sol, missile, flaque, fausse caisse, les sauter, l'airbag qui pare, rien en l'air, rien sans cible, tirage selon la place), le looping, le canon sur la piste et sur la lune, la tyrolienne, les obstacles, un de chaque dans les six mondes, et les ordis qui passent tout et tirent des objets.

Lot 31, partie 10 : le choix de la variante du Volley (gardée pour tout le match, ou au hasard tous les deux points, au hasard en tournoi), le ballon bombe (mèche qui brûle après le service, point pour l'autre côté), les cinq bulles et leurs effets (prises par le joueur ou par le ballon, gardées d'un point à l'autre), les trois pièges (filet qui bouge, trampolines, glace), les ordis dans chaque variante. `VOLV`, `VOLT`, `VOLB` et `VOLD` fixent la variante, le piège, la bulle et la place des trampolines.

Lot 32, partie 11 : le choix de la variante du Sumo (gardée, ou au hasard à chaque manche, au hasard en tournoi), la glace (départ plus lent, glissade plus longue), le taureau (avertissement, chemin, charge, choc, garde, retour), l'ordi qui s'écarte, les ordis dans chaque variante à deux et à trois. `SUMV` fixe la variante.

Lot 33, partie 12 : l'option « Chars par joueur » (trois boutons, choix retenu), les chars posés sur les huit terrains à deux et à trois, l'ordre des tours (équipes, puis char suivant), un char détruit sauté, la dernière équipe debout, la manette de l'équipe qui joue, les munitions communes, la réparation, la montée des eaux, le cadrage, les ordis en équipes, les entrées au hasard à trois avec trois chars. `ARTN` fixe le nombre de chars ; la partie 8 le met à 1 pour garder ses tests du lot 20.

Lot 34, partie 13 : Tours de garde. Les cinq cartes (emplacements hors du chemin, dans l'écran, assez espacés ; chemins qui finissent au château ; vagues valides ; le dragon seulement à la dernière vague du niveau 5), la vignette et l'absence du tournoi, l'écran de choix (à un, deux, trois, avec l'ordi, niveaux fermés), construire, améliorer, vendre, l'or commun, pas assez d'or, chaque tour (canon au sol, glace, éclair en chaîne, archers sur les volants), le héros (coup, morsure, à terre, retour, sacs d'or), l'appel de vague (maintenu, pas un simple appui), le feu du dragon, la défaite, les étoiles gardées et le niveau suivant, les monstres plus solides à plusieurs, l'ordi coéquipier, un niveau joué en entier par l'ordi, le dessin de chaque niveau, les sauvegardes abîmées.

Lot 35, partie 13 : les deux mondes (cartes, mare, boss à la toute fin, habillage complet), le jardin ouvert d'emblée, le nom des tours du jardin, la chenille qui devient papillon (pas si elle passe), la sauterelle qui bondit, la reine qui pond, le goûter mangé ou sauvé, les étoiles du jardin, le dessin des cinq niveaux du jardin avec chaque insecte.

Lots 36 et 37, partie 13 : les quatre mondes (cartes, criques, boss à la toute fin), l'espace et l'île ouverts d'emblée, leurs tours (laser, arbalète), la gelée qui se coupe en deux, le bouclier (prend les coups, se perce, revient après 2 s de calme), le vaisseau mère qui lâche des aliens, le fantôme (flèches à 40 %, anguille entière), le pistolet du capitaine, la base envahie, le trésor volé ou sauvé, le dessin des vingt niveaux avec chaque monstre.

Lot 38, partie 14 : le clavier. Touches d'origine, la place pilotée (sans manette, toutes manettes, place fixe, à trois, contre l'ordi, commandes tactiles), le réglage au vrai clavier (changer, déplacer, Échap, touche réservée, case vidée, place choisie), l'effet en jeu, la relecture de l'enregistrement, le retour à l'origine, la file de l'accueil, trois réglages abîmés. La partie 3 (à trois) vérifie maintenant le clavier donné au troisième joueur.

Lot 39, partie 15 : le téléphone (Pixel 7 émulé). Hauteur visible (`dvh`) pour le jeu et les commandes, le match en plein écran, jeu et commandes dans l'écran en portrait, en paysage et avec la barre d'adresse, le bouton « Jouer en plein écran », la sortie de l'appli (pause, touches relâchées, écran recalé au retour, Reprendre remet le plein écran), le plein écran perdu en match, la sortie exprès respectée. Sur ordinateur : onglet caché = pause, pause recalée avec la fenêtre. L'émulateur ne reproduit pas la barre d'adresse qui se cache : la vérification `dvh` couvre ce point. `open()` accepte maintenant `appareil` (réglages Playwright d'un téléphone).

Lot 40, partie 13 : la partie longue de Tours de garde. Les vagues des 20 niveaux (deux fois plus, solidité croissante, boss en dernier, début identique, monstres et chemins valables), le choix à l'écran et sa sauvegarde, la solidité appliquée aux monstres, les étoiles à part et l'ouverture du niveau suivant, le retour à la partie normale. Deux sauvegardes abîmées de plus (`l` et `lg`).

Lot 49, partie 13 : Tours de garde sous pression. Cinq mondes dont la chambre (entrées au bord, doudou libre, meubles dans la grille, vagues et plan de l'ordi valables), des saboteurs dès le deuxième niveau ; construire là où se tient le héros (refusé sur le chemin, dans l'eau, la rivière, contre le château ou une tour) ; le saboteur qui abîme une tour et la réparation ; le meneur (colère qui monte, qui baisse, plafond, fuites comptées) ; les spécialités (tireur d'élite, blizzard, gel total, pas assez d'or) ; le pouvoir d'équipe (charge, lancement pendant une vague, frappe, monstres figés, appel de vague entre deux) ; le labyrinthe (cubes, trajet rallongé, passage jamais fermé, tour sur un cube, vente, jouet qui contourne le mur, avion qui passe au-dessus) ; l'ordi seul gagne le premier niveau de la chambre ; le dessin de chaque niveau de la chambre et des saboteurs.

### Lot 55, partie 20

Lancer `PARTIES=20 npm run rapide` pour les trois régressions.

1. Fin de Boum à trois en jeu libre, score 0, 1, 3. Lire le palmarès enregistré et vérifier les trois participations, le vainqueur et le jeu gagné.
2. Confirmer les joueurs un par un et laisser passer le délai après chaque appui. La carte reste ouverte jusqu’au dernier, en duel et à trois.
3. Vérifier la fiche sans manette, les messages d’attente à deux et à trois, puis connecter deux manettes simulées et retrouver la carte des commandes.

Les scénarios existants qui passent automatiquement la carte confirment désormais aussi la troisième place. Les simulations en temps réel à plusieurs fournissent les manettes manquantes en complément du clavier. Le test de connexion démarre avec zéro manette et pilote lui-même les branchements.

### Lot 56, partie 11

Lancer `PARTIES=11 npm run rapide`. Le test dessine aussi le choix des lutteurs avant de démarrer la manche. Trois contrôles complètent les tests des variantes.

1. Comparer un impact, une parade au bon moment et une garde de fer. Vérifier le sens du recul, le type d’effet, le texte du renvoi et l’absence de pause.
2. Vérifier la prise de 300 ms et la direction du lancer à trois.
3. Vérifier le premier départ sans point à trois, la célébration du dernier en piste, la durée de pause et la remise à zéro des effets.

Pour les essais prolongés, lancer `JEUX=sumo npm run long`. La partie des changements de jeu parcourt toujours le catalogue entier.

### Lot 57, partie 7

Trois vérifications supplémentaires couvrent le nom du troisième pilote après une fusée, la réaction au freinage avec remise à zéro des effets et l’affichage du résultat. Deux arrivées décalées de 170 unités doivent donner une demi-longueur de kart à deux comme à trois. Un passage simultané doit afficher l’égalité. Les scores et les durées de pause sont contrôlés.

Pour les essais prolongés, lancer `JEUX=race npm run long`. La partie des changements de jeu parcourt tout le catalogue. La sélection de l’affichage accéléré peut conduire au rendu classique si WebGL est indisponible. Pour confirmer l’affichage accéléré, vérifier aussi `GX.ok` et les appels de dessin après une image de Course.

### Lot 58, partie 21

`PARTIES=21 npm run rapide` vérifie Combat. Deux scénarios reproduisent les appuis perdus pendant l’arrêt sur impact, le deuxième poing et l’uppercut avec bas relâché avant la reprise. La suite couvre aussi la durée de conservation, la remise à zéro, l’ordi, les deux boutons de part et d’autre des 75 ms et à la reprise, la garde, la projection, les six super coups, le point de K.-O. et l’égalité au temps.

Pour les essais prolongés, lancer `JEUX=fight npm run long`. La partie des changements de jeu conserve le catalogue entier.

### Lot 59, partie 22

`PARTIES=22 npm run rapide` vérifie Boum à deux et à trois. Treize contrôles couvrent l’origine des flammes du troisième joueur, le délai et le compteur de chaîne, l’alerte sur une bombe immobile, les obstacles, une bombe en mouvement, la combustion des caisses et la sortie des bonus, le bouclier, le point de manche et l’égalité. Le dernier contrôle vérifie les erreurs de page et le journal.

Pour le contrôle visuel, comparer une pose de bombe au chantier, un bouclier sur la banquise et trois explosions successives à l’usine. Vérifier à trois que le portrait du joueur 3 reste lisible, puis essayer une bombe poussée et son arrêt avec le bouton 2.

### Lot 60, partie 23

`PARTIES=9,23 npm run rapide` couvre les règles de Roues libres et les indications à l’écran. La partie 23 contrôle la fenêtre de relâchement, les points d’une figure tenue et d’une figure lâchée, les cas où le signal doit rester absent, la durée de vie des traînées et l’absence de modification des pilotes pendant le dessin dans les six mondes.

Pour un essai à trois, reprendre le premier tremplin du skatepark avec les trois engins, puis tester le canon sur la base lunaire. Vérifier depuis le canapé que chacun suit son pilote et distingue le gain de la figure. Pour les essais prolongés, lancer `JEUX=ride npm run long`.

### Lot 61, partie 24

`PARTIES=24 npm run rapide` lance les 20 contrôles du duel d’avions. Ils couvrent les trois modèles, les commandes des moteurs, la consommation, les traînées, le ciblage d’un missile à trois, la perte et la reprise du guidage, le bouclier, un piton, la foudre, les éliminations et la remise à zéro.

`JEUX=plane npm run long` vérifie les parties prolongées. Pour le contrôle visuel, croiser trois avions du même modèle, puis vérifier la lisibilité du demi-tour sur la tranche et celle du cercle de foudre. À la manette, vérifier aussi le niveau sonore du moteur en postcombustion avec la musique et la distinction entre alerte et perte de guidage.

### Lot 62, partie 25

`PARTIES=25 npm run rapide` lance les 20 contrôles de la mission. Ils couvrent l’arrivée du boss, ses quatre attaques, le nombre de tirs en furie, les mines, les traînées, le score plancher, le retour du troisième pilote, la destruction du boss et les fins de manche. La partie 24 inclut aussi le rendu du canyon sans obstacles, comme dans la partie 8 qui isole les tirs à trois.

`JEUX=raid npm run long` vérifie les parties prolongées. Au vidéoprojecteur, essayer trois appareils identiques, suivre une mine au milieu des tirs et comparer les alertes sonores des quatre attaques avec la musique. Mettre en pause à la première explosion, puis reprendre pour vérifier le déroulement de la fin de manche.

### Lot 63, partie 26

`PARTIES=26 npm run rapide` lance les 19 contrôles des préavis et pouvoirs de Tours de garde. Les cinq boss, le changement de cible, les saboteurs, le maintien des deux boutons par J3, l’impact dans les cinq mondes, le bilan et la réinitialisation sont couverts. La partie 13 conserve les tests de progression, de combat et de construction.

`JEUX=td npm run long` vérifie les parties prolongées. Au vidéoprojecteur, essayer trois héros groupés, deux menus voisins et une attaque de boss pendant un pouvoir collectif. Vérifier la lisibilité des insignes, le niveau des bruitages avec la musique et la distinction entre alerte et panne.

### Lot 64, partie 27

`PARTIES=27 npm run rapide` lance 10 contrôles sur Artillerie. À deux puis à trois, l’ordi doit retenir un tir qui croiserait un équipier et tirer dès que la voie est libre. Le test vérifie la puissance au lâcher, y compris le dernier pas de charge. Il fait aussi rebondir la balise sur une tourelle, vérifie le passage au joueur suivant, puis contrôle une téléportation sur sol libre et le journal.

`PARTIES=12,27 npm run rapide` ajoute les contrôles historiques en équipes. `JEUX=artil npm run long` vérifie les parties prolongées et la mémoire. En famille, essayer les neuf chars sur les forteresses, la visée sur une pente et une grappe à contre-jour. Vérifier de loin la jauge de charge, les repères hors écran et le volume du sifflement pendant un raid.

### Lot 65, partie 28

`PARTIES=28 npm run rapide` lance 32 contrôles des coupes à trois, du palmarès, des cartes interrompues et de la rotation d’Artillerie.

- À trois, quatre et sept inscrits, vérifier le calendrier, chaque place, le filtrage des jeux, la sauvegarde et la reprise, le journal, les séries, les titres et les distinctions. Vérifier aussi les seuils des deux formats de coupe.
- Quitter une carte sans confirmer, en interrompre une autre après deux validations, puis vérifier que tous doivent confirmer à la reprise et que la revanche est directe. Le scénario du lot 25 simule désormais les appuis avant de vérifier la mémorisation.
- Après un abandon, sur quatre manches puis une revanche, vérifier la zone de départ de chaque équipe, les identités et les stocks partagés pour un, deux et trois chars par joueur.

À essayer sur le canapé avec deux manettes et le clavier, puis trois manettes. Vérifier que chacun repère ses chars à chaque changement de côté.

### Lot 66, Cuisine en équipe et en duel

Depuis `tests` :

```
PARTIES=8 npm run rapide
node cuisine-revue.mjs /tmp/cuisine-apres
JEUX=cuisine,cuisined npm run long
npm run rapide
```

Le nouveau script vérifie les quatre modes (solo, duo, trio, duel), trois captures par mode à 10, 20 et 40 secondes, un dessin sans mutation d'état ni tirage de hasard supplémentaire hors tremblement d'écran, et les erreurs de page. En carrière à trois, il force six tickets dont un servi et un parti, vérifie les insignes, le temps restant, les deux mentions et la séparation des tickets et des défis. Il contrôle aussi la création des sons de commande et de cuisson et son absence en mode muet. Au total, 29 contrôles ; les PNG restent hors du dépôt.

Pour reproduire la comparaison du lot 66, depuis `tests` :

```
git show a3c3fb79aa6f9f00e90225fbcb43672d8fae9ea1:index.html > /tmp/cuisine-reference.html
JEU=/tmp/cuisine-reference.html node cuisine-revue.mjs /tmp/cuisine-avant --reference
node cuisine-revue.mjs /tmp/cuisine-apres
cmp /tmp/cuisine-avant/etats.json /tmp/cuisine-apres/etats.json
```

La référence ne teste pas les nouveaux éléments visuels : elle rejoue exactement les mêmes scénarios pour comparer les états seconde par seconde (160 empreintes). À la livraison du lot, les états sont identiques. Les scènes sont en silence ; le contrôle audio vérifie les appels sans écoute. À vérifier en famille : recettes lisibles au vidéoprojecteur, joueurs identifiables dans une bousculade, équilibre des volumes avec la musique, commandes et alertes à trois.

### Lot 67, partie 29

Depuis `tests`, lancer `PARTIES=29 npm run rapide` pour les 10 contrôles de l’accueil illustré. Les parties 8 et 9 continuent de vérifier la navigation à la manette, les retours, la rotation de la file et les titres des 18 vignettes.

- Vérifier les 18 couples vignette et affiche avec la réduction des animations. Le cadre, le nom et le format du jeu doivent rester synchronisés.
- Vérifier la file à quatre, le tirage sans manette puis avec deux manettes et un clavier, le survol, « Choisir », le retour à la bonne vignette et les dimensions à 1280 × 720, 915 × 412 et 412 × 915.
- Lancer `npm run installable` pour le démarrage sans réseau et le renouvellement du cache.

Sur le matériel de la famille, essayer une sélection rapide depuis le canapé. Vérifier la lecture des titres, la distinction entre la couleur d’une place et le numéro d’une manette, puis ouvrir le troisième jeu avec le bouton principal. Sur téléphone, tester les deux orientations, y compris avec un tournoi en cours.

### Lot 68, partie 30

Depuis `tests`, lancer `PARTIES=30 npm run rapide` pour les 9 vérifications des fiches.

- À 1280 × 720, parcourir les 18 jeux, vérifier que les affiches suivent le choix, que les captures de jeu et les options tiennent dans l’écran et que les portraits sont présents. Vérifier le passage à trois quand il existe.
- Déplier les règles longues, vérifier la position du bouton de départ, replier et revenir à la vignette du jeu. Dans Course, choisir un circuit puis remplacer un joueur par l’ordinateur et vérifier le circuit retenu.
- Vérifier le haut de la fiche, le dépliage des règles et le retour en simulation tactile à 412 × 915 et 915 × 412.

Au vidéoprojecteur, essayer les circuits de Course, un monde de Cuisine et les commandes de Combat. Vérifier que le cadre de la manette se distingue du choix validé, en particulier quand les deux sont sur des variantes différentes. Sur téléphone, tester aussi la rotation pendant le choix.

### Lot 69, partie 31

Depuis `tests`, lancer `PARTIES=28,31 npm run rapide` pour la coupe à trois et les résultats.

- Les 20 contrôles de la partie 31 couvrent le résultat en duel et en trio, les mascottes, le passage de manette, les boutons 1 et 2, le débranchement, la file, la revanche et le cumul après remplacement manuel.
- Les essais collectifs passent par Barbouille, Cuisine et Tours de garde. Les essais en tournoi vérifient le départ direct, le classement sans égalité, les deux types de départage en duel, le rechargement et le podium.
- Dans la partie 8, le contrôle du lot 25 mesure la largeur du résultat et la visibilité du bouton principal. Il vérifie la mascotte et les libellés. L’introduction conserve le contrôle de la classe `c25`.
- Dans la partie 28, chacun des trois inscrits gagne une fois avec le même total de points. Le test exige maintenant un quatrième match, recharge le tournoi avant ce départage, vérifie le journal et le palmarès des quatre matchs et compare le podium au vainqueur réel.
- À essayer au vidéoprojecteur avec les manettes physiques. Vérifier la lisibilité du passage à trois, alterner rotation et revanche, puis débrancher et rebrancher une manette sur le résultat. Sur téléphone, pivoter entre le résultat et la revanche.

### Lot 70, partie 32

Depuis `tests`, lancer `PARTIES=32 npm run rapide` pour les 19 contrôles des menus et des mascottes.

- Charger douze anciens profils, décoder les dessins et les comparer après changement d’ordre, absence, renommage, homonymie, sauvegarde et rechargement. Vérifier la réparation d’un numéro invalide et d’un doublon.
- Vérifier les quatre onglets de réglages, l’accueil, la fiche à trois, les portraits réellement dessinés sur la carte des commandes, la pause, le dépannage, le résultat et la rotation des joueurs.
- Modifier la sélection du tournoi, comparer les portraits de la présentation aux participants et ceux du podium au classement. Contrôler les largeurs de la file, des réglages et du tournoi en portrait et paysage.
- Au vidéoprojecteur, essayer la rotation avec trois manettes, puis avec deux manettes et le clavier. Vérifier que chacun reconnaît sa mascotte après une permutation et que la mise en évidence des commandes reste visible depuis le canapé.

### Lot 71, partie 33

Depuis `tests`, lancer `PARTIES=13,26,30,33 npm run rapide`. La partie 13 sélectionne explicitement Découverte et Tranquille pour conserver les contrôles du format court et les valeurs de PV historiques. Elle vérifie aussi le nouveau libellé de la partie de 12 à 16 vagues.

Les 17 contrôles de la partie 33 couvrent les valeurs par défaut, le choix à la croix, le rechargement, les anciennes étoiles et les niveaux ouverts, les PV, les vagues des 25 cartes, les doubles départs et leurs exclusions. Ils testent aussi le moment du premier achat, le budget partagé, la limite de deux légendes, la revente et les quatre effets.

Pour comparer les parties de durée normale à une version précédente, depuis `tests` dans une copie avec l’historique du lot 70, lancer les commandes suivantes.

```sh
git show 668feaa:index.html > /tmp/td70.html
JEU=/tmp/td70.html DEFIS=-1 node mesure-td.mjs > /tmp/avant.csv
node mesure-td.mjs > /tmp/apres.csv
```

Le script lance une partie par niveau et par effectif (1, 2, 3 héros), sans dessin, avec le même générateur de nombres pseudo-aléatoires réinitialisé par carte et effectif. Les héros utilisent l’ordi moyen à 60 pas par seconde. Le temps simulé comprend la préparation et les intervalles entre vagues. Les défaites comptent pour zéro vie. L’or est celui de l’équipe à la fin, sans revente. Les lignes CSV portent les codes -1 pour la référence, 0 pour Tranquille, 1 pour Costaud et 2 pour Infernal. Un seul essai par configuration ne permet pas d’estimer les chances de victoire d’une famille.

Pour étudier les achats, ajouter `TOURS=3` aux deux commandes Node. Après la troisième construction, le test cesse de proposer de nouveaux emplacements à l’ordi dans les quatre mondes libres. Il ne change ni l’or, ni les prix, ni les ordres déjà engagés. La chambre conserve son propre plan. Garder ces résultats à part.

Sur le matériel de la famille, essayer Les deux portes à trois en Costaud. Vérifier si tout le monde voit les deux entrées à temps, si la première défaite donne envie d’essayer un autre placement et si la légende arrive assez tôt pour servir.

### Lot 72, partie 34

Depuis `tests`, lancer `PARTIES=13,26,30,33,34 npm run rapide`. La partie 34 ajoute 38 vérifications sur les véritables vagues finales. Elle contrôle l’ouverture du raccourci, les commandes pendant et après l’arrivée, le seuil de PV, les thèmes, les deux phases et le nombre de cibles. Elle teste les attaques avec et sans intervention, la vente d’une tour visée, la fuite, la mort, la célébration, le retour en campagne, les anciens niveaux gagnés et la persistance des records.

```sh
node mesure-boss.mjs > /tmp/defis.csv
CAMPAGNE=1 node mesure-boss.mjs > /tmp/campagne.csv
```

Chaque commande simule cinq essais par boss, difficulté et effectif avec l’ordi moyen. `ESSAIS=1` limite la série à 18 parties. Le test utilise un générateur réinitialisé par monde, effectif et essai, sans injecter de construction, d’or ni de dégâts. Il part du début du défi ou du niveau 5 en durée Normale. À 60 pas par seconde, il mesure le temps du combat depuis la fin de l’arrivée jusqu’à la mort, la fuite ou la perte de la base. La durée totale inclut toute la préparation et la présentation, sans la carte des commandes ni le bilan. Elle diffère donc du record. Un champ de combat vide indique que l’ordi n’a pas atteint le boss. Une fuite en campagne coûte les vies prévues et ne détermine pas à elle seule le résultat du niveau.

À tester au vidéoprojecteur avec des manettes réelles. Repérer une cible en bordure, vérifier la lecture du compte à rebours à trois mètres et passer l’arrivée avec les deux boutons tenus. Les simulations ne mesurent ni la lisibilité à distance, ni les réactions de la famille.

### Lot 73, parties 34 et 35

La partie 34 vérifiait que les trois autres boss n’avaient pas encore de présentation ni de raccourci. Ils en ont depuis le lot 73. Le contrôle lance toujours leur dernière vague de campagne et confirme maintenant leur arrivée et l’ouverture de la fiche de défi. Les autres contrôles du dragon et de la reine sont conservés.

La partie 35 ajoute 65 vérifications. Elle couvre les vrais départs de la dernière vague des trois mondes, la portée des gestes à un, deux et trois héros, les deux phases, la musique, la vente d’une tour visée, la construction sur un nuage, les contre-attaques réussies et manquées, la mort et la conservation des records séparés des étoiles. Les contrôles ciblés se lancent depuis ce dossier.

```sh
PARTIES=34,35 npm run rapide
MONDES=2,3,4 node mesure-boss.mjs > /tmp/defis73.csv
SANS_RIPOSTE=1 MONDES=2,3,4 node mesure-boss.mjs > /tmp/sans-riposte73.csv
```

En contre-épreuve, `SANS_RIPOSTE=1` garde uniquement Costaud et retire le bouton 1 au héros assigné à une cible pendant son alerte. Il se déplace toujours et peut manquer aussi une frappe ordinaire.

Sans `MONDES`, le script du lot 72 mesure désormais les cinq mondes. Le filtre accepte leurs indices de 0 à 4, dans l’ordre de la fiche. Pour reproduire seulement le lot 72, utiliser `MONDES=0,1`. Le nombre de héros et la difficulté sont croisés pour chaque boss. L’ordi moyen connaît les coordonnées exactes des cibles et le moment précis du signal du capitaine. Vérifier en famille la perception du signal, le passage de relais sur un rayon et le nombre de coups restants sur les nuages.

### Lot 74, partie 36

`PARTIES=10,36 npm run rapide` vérifie les variantes de Volley puis les gestes. La partie 36 distingue la frappe placée, le smash et le simple rebond. Elle vérifie qu’un plongeon sans contact ne donne pas de sauvetage, que plusieurs dessins ne déplacent ni les joueurs ni la balle, que les points au sol ou sur explosion sont attribués au bon côté et que les effets disparaissent au point suivant.

### Lot 74, partie 37

`PARTIES=10,36,37 npm run rapide` couvre les deux jeux. La partie 37 vérifie les délais des deux boutons, les renvois à gauche et à droite, la pleine charge, la dépense et la conservation de l’énergie, le point, un geste armé trop tôt et le dessin sur les quatre courts de Raquettes.

Pour comparer les données de jeu avec le lot 73, depuis `tests` :

```sh
git show 105fa0d:index.html > /tmp/avant74.html
node compare-sports.mjs /tmp/avant74.html
```

Deux pages rejouent les mêmes 84 échanges à 60 pas par seconde, sans dessin ni son, avec les trois niveaux d’ordinateur et des tirages reproductibles. Chaque essai s’arrête au premier point ou après 30 secondes. Le script compare à chaque pas les positions et vitesses de la balle et des joueurs, les compteurs d’actions, le score et les principaux délais. Il couvre les quatre courts de Raquettes et les quatre terrains de Volley dans chaque variante, avec les trois pièges séparément. Ces essais ne mesurent ni la fluidité réelle ni la prise en main.

### Lot 75, partie 38

`PARTIES=38 VERBEUX=1 npm run rapide` rejoue les arrivées à égalité et les doubles éclats sur les quatre cartes de Chasse aux étoiles, en inversant les places. Les 29 vérifications couvrent aussi l’avantage réel de distance ou de temps, le blocage de la prise pendant le vol, la deuxième égalité, les bords, l’étoile mobile, les protections, le boss, les recharges et le retour au camp.

`JEUX=stars PARTIES=1,3 npm run long` limite les essais prolongés aux entrées aléatoires et à la mémoire de ce duel.

`node duels-etoiles.mjs` balaie les quatre cartes sur une grille de 20 pixels, selon trois axes d’approche. Pour chaque configuration dégagée, le script vérifie que le rebond reste sur le terrain, hors des obstacles et de l’eau, et aboutit au même endroit quand les joueurs échangent leurs places. Il fait ensuite jouer 24 matchs à l’ordinateur à 60 pas par seconde, sans dessin ni son, avec un plafond de cinq minutes par match. La médiane donne un repère de simulation.

### Lot 76, partie 39

`PARTIES=39 VERBEUX=1 npm run rapide` lance les 33 contrôles ciblés de Traînées. Les scénarios couvrent le saut avec virage, turbo ou ralentissement, la réception, les cinq arènes, les causes de sortie, les trois bonus, le bouclier, la fermeture et la suite de la manche à trois.

Pour comparer les matchs avec le lot 75, depuis `tests` :

```sh
git show f6e1e1d:index.html > /tmp/avant76.html
node compare-trainees.mjs /tmp/avant76.html
```

Deux pages rejouent douze matchs à 60 pas par seconde, avec deux puis trois motos et les trois niveaux d’ordinateur. Les tirages sont reproductibles. Chaque pas compare les positions, les directions, les sauts, les boucliers, les éliminations et les scores. Le dessin est échantillonné tous les 120 pas et à chaque choc, dans les deux pages, car il participe à l’effacement des traînées. Ce test ne mesure ni les performances du vidéoprojecteur ni le temps de réaction des joueurs.

### Lot 77, partie 40

`PARTIES=40 npm run rapide` vérifie les deux boutons, la charge de trois joueurs en parallèle, les repères indépendants et leur remise à zéro, les rebonds et l’interruption d’une charge. La partie couvre aussi le sable, l’eau et le retour, le tremplin, le trou frôlé, le point, l’égalité et le rendu des 22 trous à deux et à trois.

Pour comparer avec le lot 76, depuis `tests` dans une copie contenant le commit de référence, lancez les commandes suivantes.

```sh
git show dd67f1d:index.html > /tmp/avant77.html
node compare-golf.mjs /tmp/avant77.html
```

Le script rejoue les mêmes séries à 60 pas par seconde sur les deux versions, son coupé. Il vérifie à chaque pas les positions, vitesses, angles, charges, états des balles, coups et scores, puis les statistiques de fin de manche. Il s’arrête à la première différence. Ces 44 parties reproductibles couvrent les commandes simulées. La précision ressentie à la manette et la lisibilité à distance restent à évaluer en famille.

### Lot 78, partie 41

Depuis `tests`, lancer les commandes suivantes.

- `PARTIES=41 npm run rapide` vérifie le catalogue, les choix de tournoi, la reprise d’une ancienne soirée et les compteurs séparés au palmarès. La partie 41 vérifie aussi la rotation des murs, le trio et le premier virage.
- `node grimpe.mjs` contrôle les trajets avec et sans raccourcis dans la salle à 30, 60 et 120 images par seconde, les contacts, l’appui anticipé, la caméra, l’attente sans pénalité et les égalités. Le balayage des trois murs vérifie les sorties possibles sur un cycle des rails et la stabilité des cibles pendant 150 ms après relâchement.
- La partie 41 exécute aussi `grimpe-pouvoirs.mjs`. Elle vérifie les prises mobiles, les pièges, les pouvoirs, l’esquive, la protection, le jeu sans contact et le retour du rang 33 au sol avec reprise à deux et à trois.
- `node grimpe-manettes.mjs` contrôle la visée et les deux boutons avec deux puis trois manettes simulées, avec un saut au-dessus du premier vide de chaque mur.
- `node grimpe-solo.mjs` contrôle le changement d’adversaire et 162 courses de l’ordi. Six graines par difficulté, par cadence et par mur, avec l’autre joueur au départ.
- `node mesure-grimpe.mjs` joue 36 manches à deux puis 36 à trois, réparties sur les trois murs. Le script compte les manches avec chute, les chutes au sol, les glissades et les égalités. Il mesure la durée moyenne en secondes et la part du temps en écran divisé. On peut lui passer en argument le chemin d’un ancien prototype pour comparaison. Les stratégies ont changé depuis le premier mur.
- `JEUX=grimpe npm run long` vérifie les entrées aléatoires, les changements de jeu et la mémoire. L’ordi de Grimpe Patate ! occupe la deuxième place en duel. Le test exige cinq fins de match pendant la seconde série.

Ces simulations ne mesurent ni le plaisir de jouer ni le confort à la manette.

### Lot 79, partie 42

`PARTIES=42 VERBEUX=1 npm run rapide` lance 13 vérifications audio. Le test lit les données intégrées et observe les départs et arrêts des sources Web Audio. Il rend le raccord de boucle sur les deux canaux. Il contrôle aussi le volume, la sourdine, la pause, la reprise après un match, les changements rapides de piste et le secours sans décodeur. `npm run installable` vérifie le chargement de la signature et du morceau quand le réseau est coupé.

À l'écoute, laisser le menu ouvert plus de trois minutes. Vérifier que les clics restent audibles, que la signature ne revient pas et que le niveau laisse de la place aux conversations. Lancer un match, puis revenir à l'accueil.

### Lot 80, partie 43

`PARTIES=42,43 npm run rapide` effectue 45 vérifications. La partie 43 contrôle la correspondance entre le catalogue et les fichiers Opus, leurs empreintes, le lecteur, le retour au thème d'accueil et le secours sans requête en fichier local.

`npm run installable` vérifie aussi la lecture sur un serveur local. Il contrôle le chargement à la demande, le changement de piste, la pause, la balle de match, le signal de résultat et la mise à jour isolée du cache. Après rechargement sans réseau, il vérifie qu'un titre entendu est disponible et qu'un titre manquant ne renvoie pas de HTML. Enfin, des états de match simulés sollicitent les 27 pistes stéréo, la seconde phase de chacun des cinq boss et le secours en cas de réponse HTML.

Sur le matériel de jeu, vérifier les niveaux après plusieurs matchs, surtout pendant les annonces, et écouter deux tours de boucle sur les parties longues.

### Lot 81, partie 44

`PARTIES=44 VERBEUX=1 npm run rapide` lance 20 contrôles. Ils rendent les 23 effets brefs dans Web Audio, observent les attaques et les variations de hauteur, puis vérifient les deux boucles de moteur. Les scénarios couvrent trois pilotes, le retour à deux, la pause, la destruction d'un avion, les volumes, la sourdine et l'absence de décodeur. `npm run installable` vérifie les impacts et le public après rechargement hors ligne.

Sur le matériel de jeu, écouter une course à trois, comparer manchettes et smashs au volley et enchaîner des frappes dans Combat. Vérifier que les moteurs laissent entendre la musique et que les signaux de jeu restent nets à bas volume.

### Lot 82, partie 45

`PARTIES=7,45 npm run rapide` couvre les cinq circuits. La partie 45 ajoute 18 vérifications sur les objets éjectés, les canons, les contacts, le répit après un tir, les bords, le plafond de vitesse, les dérapages et les loopings. Les scénarios à deux et trois pilotes vérifient le turbo obtenu au sommet et son absence après un appui trop tôt.

Depuis `tests`, pour rejouer la mesure avant et après le lot 82, utiliser un fichier temporaire.

```sh
avant="$(mktemp -d)/avant.html"
git show 436f886:index.html > "$avant"
node mesure-course.mjs "$avant" ../index.html
```

Sans argument, `node mesure-course.mjs` mesure la version courante. Sur chaque circuit, le pilote simulé fait neuf premiers tours à 60 pas par seconde, dont trois par kart. Il suit les courbes et dérape, sans tirer ni tenter de figure. Les cinq rivaux jouent normalement. La durée inclut la grille de départ. Le temps sous 50 % de la vitesse de référence et le nombre de têtes-à-queue commencent au passage de la ligne. Les mêmes graines sont utilisées, mais les trajectoires des adversaires et les rencontres peuvent changer.

À essayer sur le canapé, surtout à trois. Repérer le kart dans le peloton, contre-braquer en dérapage, éviter un tir et tenter une figure en haut des deux loopings.

### Lot 83, partie 46

`PARTIES=46 npm run rapide` lance 28 vérifications. Quatre manettes simulées avec des indices discontinus, quatre choix de kart, quatre validations, deux adversaires, pause, moteurs, reconnexion, clavier, score, palmarès, revanche, entrée d’une cinquième personne et retour aux autres formats. Les tests de conduite distinguent ligne droite, courbe, recharge, turbo bleu ou doré et réception avec ou sans figure.

Depuis `tests`, pour mesurer la part du premier tour passée en turbo avant et après le lot 83, lancer

```sh
avant="$(mktemp -d)/avant.html"
git show 8958a99:index.html > "$avant"
node mesure-turbo.mjs "$avant" ../index.html
```

Le script simule 45 premiers tours par profil et par version, soit neuf par circuit, avec les trois karts et les mêmes graines. Le profil simple tourne seulement. Le deuxième dérape en courbe. Le troisième tente aussi le départ canon, les figures et les objets. Le dernier reprend un dérapage dès qu’il a relâché au bleu. Le pourcentage compte les pas de simulation où le turbo est actif pendant le tour, hors grille de départ. Le temps affiché comprend le départ. Ces robots ne reproduisent pas une famille.

Sur le Mac, vérifier la reconnaissance des quatre manettes, les virages à quatre, les indications dans les loopings et la lisibilité de chaque coin d’écran en projection.

### Lot 84, partie 47

Depuis `tests`, lancer `PARTIES=47 npm run rapide`. Deux pilotes simulés conduisent la Comète sur deux tours à 60 pas par seconde. Chaque couple pilote et difficulté joue six courses par circuit, soit 30 départs avec les graines 1000 à 1029. Le peloton et ses objets restent en jeu.

- Le premier pilote corrige son cap et dérape dans les virages, sans départ canon, figure ni usage d’objet. Il doit gagner 20, 13 et 9 courses à trois victoires près, avec un total strictement décroissant.
- Le second laisse toutes les commandes au repos. L’accélération est automatique. Il doit perdre les 30 courses de chaque difficulté, sans égalité.
- Pour chaque difficulté face au premier pilote, le coefficient de vitesse de l’adversaire doit rester fixe pendant chaque course. On attend au moins 30 dérapages chargés suivis d’une poussée sur les 30 courses.
- Pour chacun des huit embranchements, on chronomètre séparément les deux voies sans trafic, de 100 tronçons avant la séparation à 64 après la jonction. Le pilote vise les flèches. Il démarre avec 0, 5 ou 10 pièces, sans puis avec tentative de figure. L’écart absolu entre les deux moyennes doit rester sous 0,40 s.

Pour comparer le lot 83 au code courant puis essayer d’autres départs sans appliquer les seuils de la première série, toujours depuis `tests` dans une copie Git du dépôt :

```sh
avant="$(mktemp -d)/index.html"
git show 0968484:index.html > "$avant"
node mesure-ordi.mjs "$avant" ../index.html
GRAINE=2000 node mesure-ordi.mjs
```

Dans la sortie, `parCircuit` suit l’ordre des circuits dans le jeu. `turbo` donne le pourcentage du temps de l’adversaire sous turbo, départ compris. Les résultats mesurent ces pilotes sur ces départs. Ils ne prédisent pas le taux de victoire d’une famille.

## Captures des fiches de jeu

Depuis le lot 67, les illustrations de l’accueil sont distinctes des captures de cette table. La grille utilise aussi ces captures comme solution de repli pour un jeu sans affiche.

`node vignettes.mjs <jeu> [secondes]` fait tourner un jeu tout seul et en tire l'image 640 × 360 de sa vignette. La ligne affichée se colle dans la table `VIG` du bloc « lot 23 » de `index.html`. Un jeu sans vignette s'affiche quand même, avec son initiale. La vignette de Roues libres est une image composée à la main (un vélo en plein saut, cadré serré), pas une capture de ce script : à cette taille, deux bandeaux entiers sont illisibles.

## Ce que vérifie `long.mjs`

1. Entrées au hasard sur de longues durées, trois modes, plusieurs tirages.
2. 160 changements de jeu brutaux avec pauses et recommencements.
3. Mémoire : pas de fuite au fil des parties.

## Fichiers

- `installable.mjs` : l'application installable (lot 46). `outils/icone.py` : dessin des icônes.

- `empreintes.mjs`, `empreintes-page.js` : le filet du ménage (lot 44). `empreintes/` : la référence.

- `lib.mjs` : lancement du navigateur, ouverture du jeu, compteur de réussites.
- `harness.js` : outils injectés dans la page (parties en accéléré, entrées au hasard, comptage des surfaces de dessin).

Le dossier `tests` n'est pas mis en ligne (voir `.vercelignore`).

### Lot 85, partie 48

Lancer `PARTIES=48 npm run rapide`. Dans Boum, deux manches à deux puis à quatre parcourent chacune 15 secondes à 30 pas par seconde. Chaque pas met à jour et dessine le jeu. Le test vérifie l’ouverture de la trappe et la sortie effective d’un méchant. Quatre manettes simulées passent par la fiche et les confirmations. Vérifier les départs et la fermeture de Boum, les huit terrains et les deux formats d’Artillerie, les constructions simultanées et le dragon, les cuisines et les sauvegardes. La partie 46 utilise Sumo comme jeu incompatible à quatre depuis que Boum accepte J4.

Sur le canapé, tester le passage de la file à la fiche, le clavier de secours, les quatre menus de construction, une revanche en équipes et les passages dans les cuisines. Vérifier la lisibilité et la difficulté en famille.

### Lot 85, partie 49

`PARTIES=45,49 npm run rapide` contrôle les deux loopings. La partie 49 suit la position projetée de la route sous J4 et devant lui, de l’approche à la sortie. Le fond de son quart d’écran doit passer à l’envers au sommet sans retourner les trois autres vues.

Vérifier sur Fête foraine et Canyon de nuit, en affichage classique et carte graphique. Garder les yeux sur le kart, changer de ligne, dépasser un adversaire puis appuyer sur le bouton 2 dans la zone dorée. La caméra suit les roues sans coupure, la consigne reste à l’endroit et le turbo arrive en sortie.

### Lot 87, partie 50

`PARTIES=9,23,50 npm run rapide` couvre Roues libres à deux, trois et quatre. La partie 50 passe par la fiche avec quatre manettes simulées. Elle contrôle le choix partagé, la correction du choix, la carte des commandes, le saut de J4 et les six mondes. Elle suit le cadrage à chaque pas et dessine régulièrement la course. Elle vérifie aussi les arrivées serrées, le cas d’égalité parfaite, le missile de J4, les points de figures, les bonus, la victoire au total, le palmarès et la revanche.

Sur le vidéoprojecteur, vérifier la hauteur des pilotes, l’anticipation des obstacles sous turbo et la distinction entre la place sur la piste et le classement aux points.

## Lot 88 · Barbouille et Sumo à quatre

`PARTIES=11,16,51 npm run rapide` couvre les deux jeux. La partie 51 (`quatre88.mjs`) simule quatre manettes depuis la fiche. Elle vérifie l’attente de J4, son aide, le palmarès, le cumul et la revanche. Dans Sumo elle couvre le choix du lutteur, les trois variantes, la saisie, le ricochet avec et sans garde et les sorties simultanées. Dans Barbouille elle contrôle le ballon, les alliés et la boucle en équipe, les trois étapes des robots et l’équité des huit dessins. Le contrôle des étiquettes de l’accueil attend désormais « 2 à 4 joueurs » pour ces deux jeux et garde Traînées comme témoin à deux ou trois. La partie 46 utilise aussi Traînées pour vérifier qu’un jeu limité à trois refuse J4, puisque Sumo accepte désormais quatre joueurs.

## Lot 89 · Avions en mission et choix des lutteurs

- `PARTIES=1,11,51 npm run rapide` couvre le correctif Sumo. La partie 11 lit les pixels au centre des trois cartes à deux, trois et quatre joueurs et vérifie les quatre couleurs des liserés. Une ombre seule ne suffit pas.
- `PARTIES=24,25,52 npm run rapide` couvre les avions. La partie 25 choisit explicitement le détroit pour mesurer le Kraken. Les autres chefs ont leurs propres salves. La partie 52 passe par la fiche, le choix des avions et la carte des commandes avec quatre manettes simulées, vérifie le retour de J4, le palmarès et la revanche, puis teste les quatre destinations à deux, trois et quatre. Elle vérifie aussi la rotation, les effets de terrain et la limite à trois en tournoi.
