# Jump Star Quiz · Arcade

[**Jeu autonome / Play offline**](https://github.com/David-Thecoder/Otaku-S/raw/refs/heads/main/Jump-Star-Quiz.html) · [**Édition réseau / Party ZIP**](https://github.com/David-Thecoder/Otaku-S/raw/refs/heads/main/Jump-Star-Quiz-Arcade.zip) · [**Gameplay · 9:16**](https://github.com/David-Thecoder/Otaku-S/raw/refs/heads/main/docs/Star-Break-Preview.webm)

Télécharge le HTML et ouvre-le dans Chrome ou Edge. Pour une partie sur plusieurs appareils, extrais le ZIP et lance **Soirée réseau.cmd** sur le PC hôte avec Node.js 24. Invite tes amis avec le lien ou le code du salon.

Download and open the HTML for offline play. For a private match, extract the ZIP on the host, install Node.js 24 and run `npm run party`. The launcher prints the address for other devices on the same network. For source builds run `npm ci`, `npm run build:local`, then `npm run play`.

**Star Break** · Joue en solo ou de 2 à 6 sur un écran. Encaisse tes points après une bonne réponse ou risque le double, jusqu’à 3 200. Après un duel en salon, retrouve ton avatar sur le podium, rejoue la course aux points et enregistre ta carte de résultat.

[Arcade rules, install and checks](docs/ARCADE.md) · [Previous edition](docs/NEXT-EDITION.md) · [Animated icon credits](THIRD-PARTY-NOTICES.txt)

![Jump Star Quiz](docs/arcade/home.png)

![The game menu on a phone](docs/arcade/phone.png) ![Result card](docs/arcade/win.png)

## Édition précédente


Le français et l’anglais sont disponibles dans l’en-tête et les réglages. Le catalogue compte 218 questions, dont 36 adaptations du document fourni pour Hyper difficile, Ultra et Chaotic. Hoshi retrouve sa forme 2D. L’Ascension ajoute trois étapes et trois vies. Guess Up propose l’inclinaison du téléphone et un affichage paysage compact. [Détails et limites de vérification](docs/NEXT-EDITION.md).

## Jouer maintenant

Ouvre **Jump-Star-Quiz.html** dans ton navigateur. Le jeu, les illustrations, les polices et les deux morceaux instrumentaux sont intégrés. Aucun compte requis. La première interaction lance la musique. Le bouton en forme de notes la coupe. Tu peux ajuster séparément le volume et les effets dans les réglages.

Pour commencer, choisis **Premiers pas** ou **Comment jouer ?**. Utilise le tactile, la souris ou les touches A à D et 1 à 4. Après une réponse, Entrée permet de continuer. Échap ouvre la confirmation de sortie.

| Envie | Où aller |
| --- | --- |
| Découvrir tranquillement | Quiz solo → Chill → univers au choix. Cinq questions sans chrono, puis un bilan dépliable. |
| Revoir des erreurs | Seconde chance après une manche ou depuis Quiz solo. Les réponses corrigées quittent la liste. |
| Battre un record | Otaku Rush. Dix questions communes par date locale, 30 secondes par question. La première partie terminée rapporte les récompenses. Les suivantes améliorent le record. |
| Jouer un événement | Festival de la semaine sur l’accueil ou dans le Village. Sept questions, 30 gemmes dès cinq bonnes réponses, une attribution par semaine. |
| Jouer sur un téléphone | Entre amis → Un écran pour deux manches équilibrées. Guess Up pour faire deviner des cartes en équipe. |
| Affronter des adversaires simulés | Duel depuis l’accueil local. La Ligue des étoiles reste sur ton appareil. |
| Personnaliser son profil | Touche l’avatar pour changer de look ou les gemmes pour choisir un cadre. Les cadres sont cosmétiques. |

## Jouer sur plusieurs appareils

Sur un Wi-Fi privé de confiance, lance **Soirée réseau.cmd** depuis ce dossier sous Windows ou exécute `npm run party` avec Node 24. Ouvre la même adresse réseau affichée sur chaque appareil. Chaque joueur choisit **Entre amis → En réseau** et un pseudo. L’hôte crée un salon et partage les six caractères. Une fois les 2 à 8 joueurs prêts, l’hôte lance la partie. Ferme la fenêtre du serveur après la soirée. Les salons invités et leurs scores disparaissent à l’arrêt.

Pour jouer sur le seul ordinateur hôte, `npm run play` sert le jeu sur [localhost](http://127.0.0.1:8080/). Le mode réseau utilise HTTP et des sessions temporaires. Ne l’expose pas sur Internet. La version Supabase destinée aux comptes distants reste distincte et nécessite sa propre configuration.

## Architecture et vérification

- Le Studio web est la version complète de cette édition. Le shell Expo natif est conservé. La progression locale dépend du navigateur, du profil et de l’adresse utilisés. Le Village indique que ses conversations sont simulées.
- Le catalogue contient 218 questions distinctes après dédoublonnage. Les règles de sélection, d’équilibrage, de révision et de récompense sont dans `src/features/arcade/`. Les préférences et l’historique sont conservés dans le profil existant. La réussite récente et les thèmes choisis déterminent la difficulté du mode Chill. Les questions inédites et une ancienne erreur ont priorité. Chaque question réussie en mode sans chrono rapporte 10 XP une fois par jour.
- `src/studio/ArcadeFlow.tsx` utilise le même contrôleur et la même grille de réponses que les duels. Un face-à-face compare deux séries de cinq questions de mêmes thèmes et difficultés sans modifier les statistiques personnelles.
- `scripts/serve-local.mjs` sert le bundle et active les invités. `POST /api/guest` délivre une identité temporaire. Les requêtes suivantes utilisent les routes de salon et de quiz `/functions/v1/`. Le serveur arbitre les réponses, le temps et le classement. Les routes de test et d’authentification par mot de passe sont désactivées dans ce mode.
- `public/audio/` contient les versions compressées des morceaux originaux créés avec Sound. `src/studio/Soundtrack.tsx` change d’ambiance selon le mode et met en pause la piste quand l’onglet est masqué. `src/lib/feedback.ts` déclenche les sons courts. Les compositions et illustrations sont originales.

```bash
npm ci
npm test
npm run typecheck
npm run build:local
npm run check:arcade
node scripts/check-next-edition.mjs
npm run check:web -- --file
npm run check:online
npm run export:web
```

Les parcours de navigateur utilisent Playwright avec Chromium. La variable `JSQ_CHROME` permet de choisir un exécutable déjà installé. Le test en ligne utilise une passerelle locale compatible avec les contrats Supabase. Il ne déploie aucune ressource distante.

## Notes techniques historiques — Studio Audit V2

Les notes qui suivent documentent la version antérieure. Pour les commandes, l’accueil, les sons et les modes de jeu actuels, utilise les sections ci-dessus.

Prototype Expo/React Native connecté à Supabase. Variables requises : `EXPO_PUBLIC_SUPABASE_URL` et `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.

## Sécurité et temps

- La session Auth mobile persiste via AsyncStorage ; l’auto-refresh suit l’état actif de l’application.
- Le timer client est visuel. Le bonus rapidité officiel provient du temps serveur et seulement d’une bonne réponse.
- Le timeout est confirmé et enregistré côté serveur.
- `inactive` produit un événement d’observation ; seul `background` compte comme strike Fair Play.
- Le client n’écrit directement ni score, ni rang, ni badge, ni abonnement premium.

## Salons privés

- Création et partage d’un code de six caractères.
- Deux à huit joueurs, capacité verrouillée atomiquement en base.
- Liste des participants et statut du salon actualisés par Postgres Changes, filtrés au `room_id`.
- Seul l’hôte lance la partie.
- Chaque joueur reçoit une session individuelle avec les mêmes dix questions : scoring et Fair Play restent individuels.
- Les scores mondiaux passent par `get-leaderboard`. Les scores d’un salon sont lisibles seulement par ses participants.

Edge Functions incluses : `create-room`, `join-room`, `get-room`, `start-room-quiz`, `record-fair-play-event`.

La V2 ajoute `set-room-ready`, un départ synchronisé, des états de reconnexion visibles, un lifecycle terminé/revanche plus clair et un système de tokens enrichi. Lire `STUDIO_AUDIT_V2.md` pour l’audit complet et les risques restants.

Le lot suivant ajoute la migration `supabase/migrations/20261218090000_engagement_v3.sql` : colonnes de série sur `profiles`, RPC `apply_daily_streak(uuid)` / `touch_daily_streak()`, tables `community_messages` et `community_reactions` avec RLS et publication Realtime. `finish-quiz-session` appelle `apply_daily_streak` uniquement pour les scores officiels et tolère une migration non encore appliquée. Aucune table de score, de réponse ou de quiz n’est modifiée.

Appliquer la migration `supabase/migrations/*_private_rooms_v1.sql` avant de déployer les fonctions.

## Design

Les tokens orange/bleu/sombre sont dans `src/design/tokens.ts`. `PrivateRoomScreen` utilise une animation d’entrée native courte et respecte la réduction du bruit visuel : une action dominante par état.

## Studio web (couche motion)

- **Version du premier essai restaurée** (22/12/2026, à la demande) : le Studio DOM enveloppe l’app web par défaut. `App.tsx` monte `<Studio>` autour du contenu React Native quand `Platform.OS === 'web'` ; le natif garde le shell React Native et sa barre d’onglets.
- `src/studio/Studio.tsx` : shell DOM `.jsq` (header, navigation Accueil / Classement / Village / Quêtes, série, gemmes, avatar-niveau, réglages), bandeau d’accueil **Hoshi** (mascotte 3D + humeur selon la série), lobby `OTAKU RUSH` (cover, compte à rebours minuit, défi du jour, cadeau quotidien), modes de jeu (Quiz solo avec modale Facile 100 / Moyen 150 / Difficile 250, Guess Up, Salon privé), quêtes du jour, semaine de série, pied de page avec emblème étoile Three.js et barre XP. Modales `<dialog>` natives (Échap, clic backdrop, focus), GSAP + ScrollTrigger pour la parallaxe de la cover et les révélations au scroll, Framer Motion pour les micro-interactions et `MotionConfig reducedMotion`. Sous `prefers-reduced-motion` ou réglage « Réduire les animations », aucune animation ni révélation masquée (la mascotte 3D est rendue en image fixe).
- `src/studio/HoshiStage.tsx` + `src/studio/Hoshi.tsx` : mascotte **Hoshi** originale (aucun asset sous licence). `HoshiStage.tsx` est le portage TypeScript du `HeroScene.tsx` Three.js de la V3 (planète pêche, étoile dorée extrudée, anneaux or/cyan, yeux/reflets/joues, bouche, mains, cinq éclats violets, 110 particules, cinq lumières) avec humeurs `chill` / `happy` / `hype` / `fire` / `sad` / `thinking` et réactions rejouées via `reactKey` : `hype`/`fire` = saut + tour complet + burst d’anneaux/éclats/particules, `happy` = petits sauts, `sad` = tremblement + moue + regard baissé, `thinking` = inclinaison de tête et regard de côté, `chill` = léger hochement. Inclinaison au pointeur, pause hors écran/onglet caché, rendu figé si animations réduites (aucune animation de réaction), repli DOM/CSS `Hoshi.tsx` si WebGL2 ou Three.js est indisponible (`data-renderer="dom"` sinon `webgl`). Elle apparaît dans le bandeau d’accueil (192 px bureau, 128 px mobile, humeur selon la série) et comme coach dans la note du quiz (`Play.tsx`).
- `src/studio/Play.tsx` : interface de quiz web rendue par `QuizScreen` sur web (branche `Platform.OS === 'web'`), avec grille A–D, chrono, raccourcis clavier (A–D / 1–4, Échap pour quitter), note de feedback persistante sous les options avec Hoshi (`.jsq-note.waiting` + `thinking` pendant la question, `.win` + `hype` sur bonne réponse, `.miss` + `sad` sur mauvaise réponse ou timeout, `thinking` dans la modale de sortie), débrief, live region `.jsq-sr`, combo, étincelles Framer Motion, focus automatique sur « Question suivante » et modale de confirmation de sortie.
- `src/studio/Star.tsx` + `src/studio/studio.css` : emblème étoile Three.js du pied de page (aucun asset sous licence) et styles du Studio, y compris la scène Hoshi et son repli.
- `npm run build:local` (esbuild, `scripts/build-local.mjs`) produit `web-local/` (servable par `node scripts/serve-local.mjs` sur `http://127.0.0.1:8080/`) **et** `Jump-Star-Quiz.html`, édition portable autonome (JS, CSS, police Ionicons et art embarqués, CSP par hash SHA-256, aucune ressource distante) ouvrable par double-clic ou via `Lancer-Jump-Star.cmd`. Shims web : `scripts/entry-local.jsx`, `icons-local.jsx`, `haptics-local.js`, `browser-native.js`.
- `npm run export:web` produit l’export Expo web (`dist/index.html`) avec le Studio monté par défaut ; Three.js est importé statiquement pour être inliné dans le bundle unique Expo (le chunk dynamique séparé serait bloqué par CORS en `file://`) ; `scripts/relocate-web-export.mjs` réécrit `/_expo/`, `/assets/` et `/art/` en chemins relatifs pour que `dist/index.html` fonctionne aussi en `file://`.
- Accessibilité : labels explicites sur les boutons à icône (noms accessibles propres), icônes décoratives masquées dans le bundle local, `<dialog>` natif, cibles ≥ 44 px dans le Studio (≥ 48 dp dans l’app native), réduction des animations respectée.
- Limites honnêtes : le Studio est une démo locale (état du moteur de rétention dans `AsyncStorage`, **aucune** écriture de score/rang officiel, aucune donnée envoyée à Supabase) ; en mode démo sans Supabase, Village, salons et classement sont simulés ; le son est synthétisé ; les tables `community_messages`/`community_reactions` et `apply_daily_streak` sont prêtes côté migration `supabase/migrations/20261218090000_engagement_v3.sql`.
- La version reconstruite précédente du Studio (couche opt-in `?studio=1`, `StudioApp.tsx`, `StudioRewardModal.tsx`, `HeroScene.tsx`) est archivée dans `archive/studio-v3/` avec ses captures ; sa scène de mascotte `HeroScene.tsx` a été portée dans `HoshiStage.tsx`, et ses améliorations non conflictuelles (level-up `RewardModal`, migration, contenu, tests) restent actives.

## Duel en ligne — célébration de victoire avec avatar

- **Parcours** (`src/studio/DuelFlow.tsx`, route `duel` du Studio) : bannière « Duel en ligne » sur l’accueil → appariement scénarisé (2,6 s, instantané si animations réduites) → écran VS (toi + 3 rivaux, niveau des questions Facile 100 / Moyen 150 / Difficile 250) → 10 questions dans `Play.tsx` avec tableau de bord en direct (`liveDuelHud`, 4 lignes, badge « Simulation ») → **cérémonie plein écran** (`VictoryCeremony.tsx`, `ceremony.css`). Revanche = même effectif, nouveau seed, retour à l’écran VS ; Accueil revient au Studio ; Classement ouvre le classement hebdomadaire.
- **Moteur** (`src/features/duel/engine.ts`, pur, sans import runtime) : mêmes règles de score que le serveur (100/150/250, bonus de rapidité seulement si correct, bonus de série 3 → +50 / 5 → +100), rivaux simulés déterministes (seed) pilotés par `RIVAL_TUNING` — Facile `accuracy -0.21, timeFactor 1.22`, Moyen `-0.13 / 1.12`, Difficile `-0.02 / 1.00` : les rivaux utilisent exactement le même barème, seules leur précision et leur consommation du chrono changent. Équilibrage mesuré sur 300 seeds (précision type 0,80 / 0,65 / 0,50 ; vitesse 0,60) : victoire **80 % / 38 % / 5 %**, podium **100 % / 88 % / 42 %** — Facile = chill, Difficile = défi. Test dédié « difficulty brackets are honest » (13 tests duel/avatar/ligue au total).
- **Avatar original** (`DuelAvatar.tsx` vectoriel inline, `AvatarStudio.tsx`) : 6 groupes — coiffure, couleur de cheveux, teint, couleur des yeux, accessoire, tenue — aucun asset ni personnage tiers. Persisté dans `RetentionState.avatar` (schéma de rétention v4, clé de stockage inchangée `jsq:retention:v3:<playerId>`, `sanitizeAvatar` / `defaultAvatarFor`). Modale « Mon avatar » du Studio (`.jsq-avatar` du header) et éditeur intégré à la cérémonie (Échap ferme, Tab reste piégé dans la modale, focus rendu à « Modifier mon avatar »).
- **Cérémonie** (`VictoryCeremony.tsx`) : 3 issues — `victory` (pose victoire, « VICTOIRE ! »), `podium` (2e/3e, pose célébration, « PODIUM ! »), `defeat` (4e, pose revanche, « REVANCHE ! ») — splash animé lettre par lettre, rayons, confettis, avatar héros, plaque nom/score, 4 stats, fait marquant, butin (XP, gemmes, série, Ligue), Ligue des étoiles, badges/objectifs, classement des 4 joueurs, citation du rival, actions Revanche (CTA) / Partager / Classement / Mon avatar / Accueil / Rejouer l’intro. Titre focalisé (`.jsq-cer-title`), annonce `aria-live`, `data-demo="true"`, `data-outcome`, `data-rank`, `data-reduce-motion`.
- **Réduction du mouvement** : `prefers-reduced-motion` ou réglage « Réduire les animations » → appariement instantané, cérémonie `.still` statique (0 particule, aucune animation) qui conserve toutes les informations et actions.
- **Honnêteté** : « Simulation locale · rivaux simulés » reste lisible à toutes les largeurs (bannière, appariement, VS, HUD, cérémonie, pied de page « Aucun score officiel n’est modifié »). La cérémonie enregistre l’XP/la série via `completeQuiz(..., { silent: true })` (une fois par duel) et la Ligue des étoiles dans `jsq:duel:ladder:v1:<playerId>` (victoire +30, 2e +18, 3e +12, 4e −12 avec protection de palier, bonus de victoire consécutive max +6 ; paliers Bronze 0, Argent 120, Or 300, Platine 560, Diamant 900). Aucune écriture de score/rang officiel ; les salons en ligne réels restent arbitrés côté serveur.
- **Couverture `check:web`** : éditeur d’avatar (modification + sauvegarde), « Trouver un duel », écran VS (4 cartes, mention rivaux simulés), HUD 4 lignes, 10 réponses, cérémonie (victoire à 1366 et 390 ; défaite à 320 en mouvement réduit : `.still`, 0 particule, focus sur le titre, aucun débordement horizontal), Ligue persistée, reprise de l’intro, partage, revanche avec les mêmes rivaux, retour à l’accueil.

## Vérification

```bash
npm install
npm test                       # 53 tests : contrats serveur, contenu démo, deck rush, duel/avatar/ligue, équilibrage
npm run typecheck
npm run build:local            # web-local/ + Jump-Star-Quiz.html portable
node scripts/serve-local.mjs   # http://127.0.0.1:8080/ (autre terminal)
npm run check:web              # Playwright : 1366, 390 et 320 (reduced motion), Hoshi 3D + duel + cérémonie
npm run check:web -- --file    # même parcours sur Jump-Star-Quiz.html en file://
npm run export:web             # export Expo web dans dist/ (Studio monté par défaut)
```

Captures du duel : `docs/screenshots/49-…` et `50-…` (export Expo web : VS et victoire), `51-…` à `60-…` (Studio : appariement, VS, avatar, victoire bureau/mobile, bas de cérémonie, podium, défaite petit écran en mouvement réduit, HUD de quiz).

Expo SDK 53 est conservé pour ce lot. La migration SDK 56 doit rester un chantier séparé avant bêta, avec tests réels iOS et Android.
