# Jump Star Quiz — nouvelle édition

Cette édition ajoute le français et l’anglais, trois paliers experts, l’Ascension et les gestes de Guess Up. Hoshi reprend la forme 2D pêche et étoile visible dans les trois captures fournies. Les anciennes illustrations de Guess Up et du salon privé sont réutilisées depuis `public/art/modes.png`.

## Contenu et règles

Le catalogue local contient 218 questions distinctes. Les 36 ajouts sont répartis également entre Hyper difficile, Ultra et Chaotic. Ils adaptent les manches anime et Marvel du document fourni, `ANIME CULTURE QUIZ.MD`. Les formulations sont réécrites, les noms corrigés et les questions qui nécessitent une image absente sont écartées. Le document contient aussi des opinions et des réponses ambiguës, qui ne constituent pas des réponses de quiz.

Les nouveaux paliers valent respectivement 350, 500 et 700 points de base. Les bonus de rapidité et de série gardent les mêmes règles. Le joueur choisit explicitement le niveau expert. Le mode Chill reste progressif parmi Facile, Moyen et Difficile.

L’univers et le mode sont deux choix distincts. Les univers sont Anime & manga, Jeux vidéo, Cinéma & séries et Comics & pop. Les modes proposent solo, duel simulé, salon avec de vrais invités, face-à-face sur un écran et Guess Up. Les paliers experts du document sont disponibles dans Anime & manga et Comics & pop. Aucun palier vide n’est lancé dans un autre univers.

Les salons experts filtrés proposent six questions. Les salons mixtes proposent jusqu’à dix questions. Le nombre de questions reçu du serveur détermine le déroulement et le résultat de chaque joueur.

## Français et anglais

Le sélecteur de l’en-tête et les réglages changent la langue. Le choix est enregistré dans le profil du navigateur. Les questions, les quatre choix et les explications du catalogue local disposent de textes anglais. Les identifiants et l’ordre des choix restent stables. Changer de langue conserve donc les erreurs à revoir, les points et les réponses attendues. Les messages écrits par les joueurs conservent leur langue.

Les traductions sont stockées dans `src/i18n/`. Les données et les règles restent indépendantes de la langue. Les noms propres peuvent naturellement rester identiques dans les deux langues.

## Ascension et réactions

L’Ascension propose trois étapes de trois questions, de difficulté croissante. Le joueur dispose de trois vies. Chaque erreur coûte une vie. Un point de passage permet de continuer ou de terminer après une étape. Les bonnes réponses attribuent les mêmes 10 XP par carte et par jour que les autres activités sans chrono. Une manche ne retire jamais les XP déjà obtenus.

Hoshi salue le joueur, réagit à un geste d’accueil, réfléchit pendant les questions, célèbre une bonne réponse et change d’expression après une erreur. Les réactions se rejouent à chaque question. Les effets visuels respectent la réduction des animations. Le score affiche séparément base, rapidité et série.

## Guess Up avec inclinaison

Active l’inclinaison depuis la configuration du jeu. Tiens l’écran droit, face aux amis. Oriente l’écran vers le sol pour valider et vers le ciel pour passer. Reviens droit entre deux cartes. Le moteur exige 250 ms en position neutre, un angle de 40 degrés et un délai entre deux actions. Les gestes fonctionnent dans les axes portrait et paysage. Les boutons restent disponibles.

Le navigateur doit autoriser les capteurs. Certains navigateurs demandent une permission après une interaction et exigent HTTPS. La version LAN servie en HTTP peut donc proposer uniquement les boutons sur certains téléphones. L’absence de permission ou de données de capteur affiche un état de repli. Le timer est mis en pause quand l’onglet est masqué.

La validation automatisée utilise des événements de capteur injectés dans Chromium. Elle couvre les deux sens, la réinitialisation en position droite, les cartes successives, l’absence de capteur et le mode paysage. Une vérification physique sur iPhone et Android reste à effectuer.

## Serveur et export

Le serveur privé inclus propose les nouveaux niveaux, le choix d’univers et le calcul des points. Deux navigateurs indépendants peuvent créer un salon, se préparer, répondre et comparer leurs résultats. Les identités et scores invités disparaissent à l’arrêt.

Les fonctions Supabase sont adaptées pour les nouveaux niveaux et sujets. Les migrations `20261230160000_expert_difficulty.sql` puis `20261230161000_expert_questions.sql` étendent le schéma et ajoutent les 36 questions. La seconde migration est générée par `scripts/generate-expert-seed.mjs`. Ces migrations ne sont pas appliquées à un projet distant pendant ce travail. La compatibilité avec le schéma réel doit être vérifiée avant cette application.

## Vérification reproductible

- `npm test` vérifie les règles, les cartes bilingues, l’Ascension, les gestes et les salons experts.
- `npm run typecheck` vérifie les interfaces TypeScript.
- `npm run build:local` construit le dossier web et le fichier HTML autonome.
- `node scripts/check-next-edition.mjs` vérifie les langues, les préférences, les réactions et les parcours sur trois largeurs, les gestes et l’Ascension.
- `npm run check:web -- --file` vérifie les anciens parcours dans le fichier autonome.
- `npm run check:online` vérifie les comptes et contrats Supabase via la passerelle locale.
- `npm run export:web` exporte le Studio avec Expo.

Les captures de cette édition portent le préfixe `vnext-` dans `docs/screenshots/`.
