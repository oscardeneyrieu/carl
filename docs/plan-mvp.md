# Carl — plan du MVP (à reprendre dans une nouvelle session)

## État au 2026-12-10 — MVP terminé (étapes 0 à 5)

Dépôt public https://github.com/oscardeneyrieu/carl, branche `main`. Journal des étapes : `.claude/checkpoints.log`.

| Étape | État | Commit |
|---|---|---|
| 0. Direction visuelle « Relevé », tokens, composants, galerie | fait | `c194bdd` |
| 1. Base SQLite + Drizzle, import de texte, questions, lecture | fait | `48f8837` |
| 2. Répétition espacée, Révision du jour, rappels, Réglages | fait | `ea69492` |
| 3. Import PDF / PowerPoint, analyse du document, encadrés de questions, curseurs des rappels | fait | `741c708` |
| Retours après essai sur téléphone : palette B, barre flottante, glissement entre sections, fiche de taille fixe, rappels dans Réviser | fait | `61d56b6` |
| 4. Graphe d'accueil « synapses » (Skia + d3-force), page sujet, « Réviser ce sujet » | fait | voir `.claude/checkpoints.log` |
| 5. Polish : noms de sujets sans chevauchement, verrou du graphe, bibliothèque de test étendue, audit design system | fait | voir `.claude/checkpoints.log` |

État vérifié au dernier commit : `tsc` et `expo lint` propres, tous les tests Jest passent, couverture des lignes ≈ 93 %.

### Ce que fait l'étape 4 (pour reprendre)

- **Idée directrice (validée)** : le graphe évoque des synapses. Un document est un neurone (rond violet d'autant plus plein que ses questions sont maîtrisées, noyau brun, épines tout autour, anneau vert acide s'il a des questions à réviser). Chaque sujet est un amas dans une membrane floue, ses neurones reliés à son noyau par des dendrites courbes. Les sujets liés sont reliés de noyau à noyau par un axone. Des influx parcourent les axones (violet) et les dendrites des documents à réviser (vert) ; ils s'arrêtent avec « Réduire les animations ».
- **Données** : `getTopicGraph` et `getTopicDetail` dans `src/db/repositories/graph.ts`. Une question est « maîtrisée » dès son premier palier réussi (`MASTERED_STEP = 2`, 7 jours). `listDocuments` et `listDueQuestions` acceptent `{ topicId }`.
- **Disposition** : `src/lib/graph-layout.ts`, pur et déterministe (d3-force à graine fixe, rappel horizontal plus fort pour un réseau en hauteur, puis écartement en bloc des membranes qui se chevauchent). Cadrage et zoom : `src/lib/graph-viewport.ts` (worklets).
- **Rendu** : `src/features/home/`. `synapse-graph.tsx` (gestes : deux doigts pour zoomer, un pour déplacer, double appui ou bouton « Recentrer »), `graph-canvas-skia.tsx` (dessin ; le thème n'entre pas dans le Canvas, les couleurs passent en props), `graph-labels.tsx` (noms des sujets au-dessus des membranes, titres et zones à toucher en vraies vues, taille de texte fixe ; les titres apparaissent en zoomant). Sur le web, `graph-canvas.web.tsx` charge CanvasKit depuis jsDelivr (version de `canvaskit-wasm`).
- **Barre de menu (après l'étape 4)** : cinq onglets, l'Accueil au centre : Apprendre, Réviser, Accueil, Importer, Réglages (`src/app/(tabs)/_layout.tsx`, route initiale par `unstable_settings`). Les Réglages ont quitté l'en-tête du graphe, le bouton « + Importer » flottant aussi (l'onglet Importer est à côté).
- **Verrou du graphe** : bouton cadenas en bas à droite du graphe. Déverrouillé (par défaut), le graphe prend le doigt ; verrouillé, il ne bouge plus (les neurones restent cliquables) et on glisse d'une section à l'autre. État dans `src/features/home/graph-lock.tsx`, gardé par le navigateur d'onglets ; sans graphe (réseau vide), le glissement reste toujours possible.
- **Documents de test** : Réglages › « Ajouter des documents de test » charge 30 documents dans 11 sujets reliés (sciences et sciences humaines), à divers stades (`src/db/demo-library.ts` ; contenu dans `demo-library-data.ts` et `demo-library-extra.ts`). Un nouvel appui ajoute seulement ceux qui manquent.
- **Page sujet** : `/topic/[id]` ; « Réviser ce sujet » ouvre `/topic/review/[id]` (l'écran Réviser avec `topicId`).
- **Galerie** : un graphe d'exemple (quatre sujets) pour juger le rendu sans rien importer. Le lien vers la galerie est passé dans les Réglages.
- **Tests** : le dessin Skia est simulé dans les tests d'écran ; `jest.setup.ts` charge le setup de gesture-handler et donne un support vide à Worklets.

### Ce que fait l'étape 5 (polish)

- **Noms de sujets** : `src/lib/label-collision.ts` calcule pour chaque nom l'échelle à partir de laquelle il ne recouvre plus un sujet plus gros (priorité au nombre de documents, puis au plus ancien). En vue d'ensemble, les noms qui se chevaucheraient sont masqués et apparaissent en fondu en zoomant ; ils ne sont jamais à moitié transparents. Chaque nom reste dans l'écran tout en touchant son amas.
- **Verrou** : retour haptique et annonce au lecteur d'écran à chaque changement.
- **Design system** : audit sans couleur en dur ; la taille de l'intertitre Markdown passe dans `typeScale.readingHeading`. Tous les écrans ont leur état vide.
- **Captures** : `docs/captures/etape-5/`.

### Pistes après le MVP


- Vérifier au doigt, sur Android et iOS, les gestes du graphe et le glissement entre sections une fois le graphe verrouillé (les glissements simulés du navigateur ne déclenchent pas les gestes).
- Sur un très grand réseau, les noms masqués ne se lisent qu'en zoomant : envisager une liste des sujets.

### Façon de travailler (rappel)

- **Par étape** : /plan, attendre l'OK, coder, /react-review (react-reviewer + typescript-reviewer), verification-loop PASS, /checkpoint (commit + ligne dans `.claude/checkpoints.log`), push sur `main` sans PR, puis un compte rendu en français avec des captures dans `docs/captures/<étape>/` envoyées à l'utilisateur.
- **Commit** : `git -c user.email=250573739+oscardeneyrieu@users.noreply.github.com -c user.name=Oscar commit …`. Pas de ligne d'attribution, jamais de force-push, jamais de `.env` ni de clé (dépôt public).
- **Choix non précisé** : prendre l'option la plus simple et le dire. Ne pas utiliser /orch-build-mvp ni /gan-build.
- **Comptes et clés** : ne jamais saisir de mot de passe ni de clé pour l'utilisateur. Demander avant toute installation globale, tout téléchargement, tout déploiement ou toute publication.

### Pièges connus

- **Windows** : les scripts `.ps1` sont bloqués, utiliser `npm.cmd` et `npx.cmd`. Prettier n'a pas de config dans le projet : `--single-quote --print-width 120`.
- **Rendu serveur web (`web.output: server`)** : après l'ajout d'un fichier, une route web peut répondre 500 « Requiring unknown module ». Il faut redémarrer le serveur web, puis réchauffer les routes avec `curl`. Ce problème ne touche pas l'app sur le téléphone.
- **Captures** : Chrome headless piloté en CDP (Node 22, WebSocket global) sur la version web. Écran 390×844, échelle 2, `prefers-color-scheme: light`. Navigation par URL et clics sur le texte des boutons. Lancer un serveur web séparé (`npx.cmd expo start --web --port 8082`) pour ne pas couper le tunnel du téléphone sur le port 8081.
- **Tunnel vers le téléphone** : voir `docs/utiliser-sans-ordinateur.md`. Avec le SDK 58, il faut un compte Expo, ou ngrok installé localement avec `--no-save`.
- **Import sur le téléphone** : il faut un `.env` créé par l'utilisateur à partir de `.env.example`. À la dernière session, il n'existait pas encore.

## État au 2026-12-08 (démarrage, pour mémoire)

- Dossier `C:\Users\OSCAR\Desktop\Claude\Carl` : vide à part `.claude/rules/ecc/` et ce fichier. Pas encore de dépôt git.
- Plugins installés (scope utilisateur) : `ecc@ecc` 2.2.3 (hooks en mode minimal), `expo@claude-plugins-official` 1.13.9 (skills expo-design-system, expo-native-ui, expo-animation, expo-router, expo-overview, eas-hosting… + serveur MCP Expo `https://mcp.expo.dev/mcp`), `frontend-design@claude-plugins-official` 1.1.1.
- Règles ECC copiées dans le projet : `.claude/rules/ecc/{common,typescript,react-native}`.
- Vérifié : dernière SDK Expo stable = **58** (`expo@58.1.1`). Modèles Claude confirmés : `claude-sonnet-5-5` (découpage + questions), `claude-haiku-5-5` (détection du sujet). Sonnet 5.5 refuse `tool_choice` forcé → sorties structurées (`messages.parse` + zod / `output_config.format`).
- Plan **validé** par l'utilisateur le 2026-12-08, avec les ajouts ci-dessous.

## Ajouts validés (2026-12-08)

- **Import de texte brut, y compris très long** : en plus du PDF et du .pptx, l'import accepte du texte collé de n'importe quelle longueur (une grosse page, un document entier). Pas de limite dure : le texte est découpé en morceaux côté app et envoyé à `/api/generate` morceau par morceau, avec la progression « morceau 3/8 ». Option la plus simple ajoutée : les fichiers `.txt` et `.md` passent aussi par le sélecteur de fichiers (lus tels quels, sans extraction serveur).
- **Navigation en sections (barre d'onglets en bas, 4 onglets)** : Accueil (icône maison : graphe des conglomérats), Apprendre (documents à lire et à continuer, partie par partie), Réviser (révision du jour), Importer (PDF, PowerPoint, texte). Les Réglages passent dans un bouton engrenage en haut de l'Accueil (depuis : cinquième onglet, l'Accueil au centre de la barre). Remplace « Graphe · Réviser · Réglages ».
- **Accessibilité des questions** : la zone des boutons est fixe en bas de l'écran, à la même hauteur pour chaque question. « Voir la réponse » occupe exactement la place des deux boutons « Je ne savais pas » (gauche) et « Je savais » (droite), qui ont la même hauteur et la même largeur. Le pouce ne bouge jamais, même mécanique en Apprendre et en Réviser. Chaque bouton porte un texte et une icône, jamais la couleur seule.
- **Design** : la première proposition (crème + orange, « graphite et surligneur ») est refusée : trop générique, lue comme du terracotta, pas assez de caractère. Le fond crème du cahier des charges n'est plus une contrainte. Nouvelle proposition : trois directions contrastées à comparer (docs/directions.html).
- **Palette imposée (2026-12-08), remplace toutes les couleurs précédentes** : uniquement brun `#2C1511`, rose `#F3E5E2`, cyan `#5BC0D2`, plus des transparences de ces trois couleurs pour les surfaces, traits et textes secondaires. Contrastes : brun/rose 14:1, cyan/brun 8,1:1, cyan/rose 1,7:1. Règle : le cyan n'est jamais du texte sur le rose ; c'est une surface pleine avec texte brun (et trait brun en mode clair), réservée à l'action (à réviser, « Je savais », section active). Les sujets du graphe se distinguent par un motif (plein, hachuré, pointillé) et leur nom, pas par une teinte. La structure (Minéral, Relevé ou Affiche) reste à choisir.
- **Couleurs (historique)** : pas de terracotta. Mode sombre en gris anthracite (validé). Orange vif comme couleur d'accent et de contraste, associé à un vert (ou une couleur complémentaire) pour la maîtrise et la réussite.

## Ajouts validés (2026-12-09), réalisés à l'étape 3

- **Questions dans le fil du texte** : la lecture est un seul défilement. Chaque partie se termine par un encadré « 3 questions sur cette partie », qui s'ouvre au toucher. La fiche question s'affiche dans l'encadré, et la barre de réponse reste fixée en bas de l'écran. Une fois l'encadré fait, il se replie (« 3 questions faites ») et la partie suivante apparaît. On reprend à la première partie non lue. L'appui long (modifier, supprimer) est conservé.
- **Questions pensées sur le document entier** : `/api/analyze` lit tout le texte (600 000 caractères au plus) avant les questions.
  - Haiku propose le titre, le sujet et les sujets liés, à partir du début du texte.
  - Sonnet repère au plus 30 « notions socles » : des termes que la suite du document réutilise comme acquis.
  - Ces notions sont envoyées avec chaque morceau à `/api/generate`, pour que les questions les ancrent.
  - Le coût d'un import est environ multiplié par 2.
- **Rappels réglés en fin de lecture**, par document, avec trois curseurs à crans :
  - **Questions par séance** : 3 / 5 / 10 / 20 / Toutes (par défaut, Toutes).
  - **Fréquence** : ×0,5 / ×0,75 / ×1 / ×1,5 / ×2 sur les intervalles (par défaut, ×1). Une phrase en direct décrit le rythme : « demain, puis 7 j, 1 mois… ».
  - **Récurrence** : jusqu'à 1 mois / 3 mois / 6 mois / 1 an, ou Toujours, une fois par an (par défaut, 1 an).

  L'écran se rouvre depuis le document. Tant que les rappels ne sont pas en place, les questions du document ne sont pas révisées. Les réponses de la première lecture ne changent pas le calendrier.
- **Import** : on choisit d'abord la source (PDF, PowerPoint, texte), puis la granularité. La progression passe par « Lecture du fichier », « Analyse du document », puis « Morceau 3/8 ». À la fin, on confirme le titre, le sujet (existant ou nouveau) et les sujets liés, qui deviennent des liens entre sujets.
- **PowerPoint lu avec JSZip** (XML des diapositives et des notes) au lieu d'`officeparser` : plus léger, sans dépendance Node lourde dans le bundle serveur. PDF lu avec `unpdf`. Un PDF scanné (presque pas de texte par page) est refusé avec un message clair. Taille limite : 20 Mo.
- **Utiliser l'app loin du PC** : voir `docs/utiliser-sans-ordinateur.md`.
  - Tunnel `npm run start:tunnel` : lien `exp://` ou QR code, le PC reste allumé.
  - Ou serveur sur EAS Hosting et app sur EAS Update : le PC peut être éteint.

## Ajouts validés (2026-12-09, après essai sur téléphone)

- **Deux couleurs en plus (proposition B)** : violet électrique `#8C6CFF` (onglet actif, fiches question, progression, losanges des écrans vides) et vert acide `#C6F432` (ce qui attend : « à réviser », « à régler »). Toujours en surface pleine avec texte brun, jamais en texte sur le rose. Brun, rose et cyan restent ; le cyan reste l'action (« Je savais »).
- **Barre de menu détachée** : une pastille brune flottante, à coins arrondis et ombrée, un peu au-dessus du bas de l'écran ; icônes de 26 pt ; la section active est sur une pastille violette qui glisse d'un onglet à l'autre. Remplace les onglets natifs.
- **Changer de section en glissant** à gauche ou à droite ; la page suit le doigt, résiste aux bords, et un geste rapide suffit. Toucher un onglet fait glisser la page jusqu'à la section. Les écrans de détail (lecture, rappels) s'ouvrent par-dessus : le glissement n'y joue pas.
- **Fiche question entière, de taille fixe** : la place de la réponse est réservée dès le recto (« Réponse cachée »), si bien que la fiche ne grandit pas en se retournant. Dans la lecture, l'encadré ouvert est ramené en entier au-dessus des boutons, à l'ouverture et à chaque question.
- **Rappels dans Réviser** : Réviser liste « Rappels à mettre en place » (documents lus) puis « Rappels en cours » (Modifier). Apprendre ne montre plus que l'avancement de lecture (« 2/5 lues », « Lu ») ; la fin de lecture renvoie vers Réviser.
- **Réaction au toucher** : chaque bouton s'enfonce (0,95) et vibre légèrement à l'appui ; chaque ligne de cours s'éclaire avec un liseré violet et vibre. Les boutons de réponse gardent leur seule vibration.

## Arborescence (réelle, au 2026-12-09, après l'étape 4)

```
src/
  app/                         routes Expo Router uniquement (fines, elles montent un écran de features/)
    _layout.tsx                polices, thème, base SQLite, rappels, pile racine
    (tabs)/_layout.tsx         SwipeTabs : Accueil · Apprendre · Réviser · Importer (glissement + barre flottante)
    (tabs)/(home)/ learn/ review/ import/   une pile par section
    document/[id].tsx          lecture en un seul fil + encadrés de questions
    reminders/[id].tsx         réglage des rappels d'un document (ouvert depuis Réviser)
    topic/[id].tsx · topic/review/[id].tsx   page sujet, « Réviser ce sujet »
    question/[id].tsx          modifier une question (modale)
    settings.tsx · gallery.tsx
    api/extract+api.ts · api/analyze+api.ts · api/generate+api.ts
  components/
    ui/                        Button, QuestionCard, AnswerBar, ProgressBar, ListItem, EmptyState, StepSlider, TopicChip…
    navigation/                swipe-tabs, floating-tab-bar, swipe-math, tab-placeholders, tab-stack
    reading/                   rendu Markdown de la lecture
  features/                    écrans et hooks par domaine : home (graphe), topic, learn, reading, review, reminders, import, settings, gallery
  db/                          schema.ts (Drizzle), migrations/, seed.ts, repositories/, use-focused-query
  lib/                         scheduler (TDD), graph-layout, graph-viewport, time, reminders, chunk-text, granularity, api…
  server/                      routes API : Anthropic (clé côté serveur), unpdf, JSZip, zod, auth APP_TOKEN
  theme/                       palette, couleurs sémantiques clair/sombre, typo, espacements, formes, mouvement, motifs de sujets
```

## Étapes (chacune : /plan → code → /react-review → verification-loop PASS → /checkpoint → arrêt pour validation)

0. ✅ Direction visuelle (palette hex, polices, ambiance) → **attendre l'OK** → tokens + 7 composants + écran galerie.
1. ✅ Projet, SQLite + Drizzle (migrations), seed sans clé API, import texte collé → découpage → questions → lecture.
2. ✅ `lib/scheduler.ts` en TDD, Révision du jour, notifications locales quotidiennes + bouton de test.
3. ✅ Import PDF / .pptx (refus propre des PDF scannés), détection + confirmation du sujet, granularité. Agent security-reviewer sur les routes API. Avec les ajouts du 2026-12-09 : analyse du document entier, encadrés de questions dans le texte, curseurs des rappels.
4. ✅ Graphe d'accueil « synapses » Skia + d3-force : amas par sujet, zoom et déplacement, badge « N à réviser », bouton « + Importer », page sujet et « Réviser ce sujet ».
5. ✅ Polish : noms de sujets sans chevauchement et dans l’écran, verrou du graphe (haptique, annonce), bibliothèque de test de 30 documents, audit design system, mode clair et sombre vérifiés.

Fin : README, `git init`, `gh repo view carl` puis `gh repo create carl` si besoin, **demander la visibilité (privé par défaut)** avant le push. Ne jamais commiter `.env` ni de clé.

## Choix par défaut (les plus simples)

- Longs documents : l'app découpe le texte et appelle `/api/generate` morceau par morceau, progression « morceau 3/8 ». Pas de streaming serveur.
- `APP_TOKEN` dans `.env` (serveur) et `EXPO_PUBLIC_APP_TOKEN` (app) : simple barrière, lisible dans l'app, suffisant pour un prototype perso.
- En dev, le téléphone appelle les routes API servies par le PC via `expo start` (même Wi-Fi).

## Risques

| Risque | Niveau | Parade |
|---|---|---|
| Téléphone qui n'atteint pas les routes API du PC (pare-feu Windows, Wi-Fi) | Moyen | Règle pare-feu documentée, `--tunnel`, ou EAS Hosting |
| `officeparser` / `unpdf` mal empaquetés par Metro côté serveur | Moyen | Repli : XML du .pptx via JSZip |
| Glissement entre sections contre gestes du graphe (Accueil) | Moyen | Désactiver le glissement quand l'Accueil est actif (option d'écran lue par SwipeTabs) |
| Notifications dans Expo Go | Faible | Locales OK ; permission Android 13 |
| Migrations Drizzle (import des `.sql`) | Faible | Plugin babel inline-import + extension Metro |
| Captures d'écran | Moyen | Via la version web quand possible, sinon test Expo Go |

## Cahier des charges de l'utilisateur (à suivre à la lettre)

Tu es un développeur mobile senior et un designer produit exigeant. Construis le MVP d'une application mobile perso d'apprentissage à long terme. Réponds et commente en français.

### Contexte
L'app transforme des documents que j'importe (PDF, PowerPoint, texte collé) en connaissances que je retiens sur des années. Elle découpe chaque document en parties courtes, génère des questions ouvertes après chaque partie, puis me les repose selon un calendrier de répétition espacée. L'accueil est un graphe : chaque document est un nœud, et les documents d'un même sujet forment un conglomérat (un amas de nœuds). Les conglomérats proches sont reliés entre eux.
Utilisateur unique : moi. Prototype à tester sur mon téléphone pendant quelques semaines.

### Outils
Les plugins Expo, frontend-design et Everything Claude Code (ecc) sont installés, ainsi que les règles ECC common, typescript et react-native.
- Design mobile : skills expo-design-system, expo-native-ui, expo-animation, expo-router, frontend-design. Serveur MCP Expo pour la doc à jour.
- Méthode (ECC) : /plan au début de chaque étape, skill react-native-patterns tout le long, tdd-workflow pour lib/scheduler.ts, skill accessibility écran par écran, agent security-reviewer sur les API routes, /react-review puis verification-loop et /checkpoint à la fin de chaque étape, /build-fix si le build casse, skill design-system en mode audit à l'étape polish.
- N'utilise pas /orch-build-mvp ni /gan-build sur ce projet.
Vérifie la dernière version stable du SDK Expo avant de créer le projet.

### Stack
- Expo (dernière SDK stable) + React Native + Expo Router + TypeScript strict
- Données locales : expo-sqlite + Drizzle ORM (migrations incluses)
- Rappels : expo-notifications en notifications LOCALES programmées (pas de push serveur)
- Fichiers : expo-document-picker (PDF, .pptx)
- Graphe : @shopify/react-native-skia pour le rendu + d3-force pour la disposition, pinch-to-zoom et pan avec react-native-gesture-handler
- Animations : react-native-reanimated, react-native-gesture-handler, expo-haptics
- Polices : expo-font + @expo-google-fonts
- Backend minimal : Expo Router API routes (dossier app/api) qui extrait le texte (unpdf pour PDF, officeparser pour .pptx) et appelle l'API Claude avec le SDK @anthropic-ai/sdk. La clé ANTHROPIC_API_KEY reste côté serveur, jamais dans l'app. Protège les routes par un jeton simple (APP_TOKEN dans .env et dans la config de l'app).
- [HYPOTHÈSE] Modèles : claude-sonnet-5-5 pour découper et générer les questions, claude-haiku-5-5 pour détecter le sujet. Vérifie les identifiants actuels dans la doc Anthropic et mets-les en config.
- [HYPOTHÈSE] Test sur téléphone via Expo Go. Si une lib l'exige, passe à un development build et explique-moi comment.

### Design (priorité dès le départ)
Le design n'est pas une couche finale : il est posé AVANT le premier écran fonctionnel.
- Ambiance [HYPOTHÈSE] : « calme, studieux, chaleureux ». Fond papier crème en mode clair, gris anthracite profond en mode sombre, une couleur d'accent unique et vive pour les actions et la progression. Mode clair et sombre dès le début.
- Typographie : une police serif très lisible pour la lecture des parties (ex. Literata ou Source Serif), une sans-serif nette pour l'interface (ex. Inter). Taille de lecture confortable (17-18 pt), interligne généreux.
- Design system dans un dossier dédié (theme/ + components/ui/) : tokens de couleurs sémantiques, échelle d'espacements, rayons, ombres, typographie. Aucune couleur ou taille en dur dans les écrans.
- Composants de base à créer en premier : Button, QuestionCard (recto question / verso réponse, retournement animé), ProgressBar, ScreenHeader, ListItem, EmptyState, TopicChip.
- Interactions : retournement de carte fluide, haptique légère sur « Je savais » / « Je ne savais pas », transitions natives entre écrans, zones tactiles d'au moins 44 pt.
- Respecte les conventions natives iOS et Android (navigation, gestes retour, safe areas), et l'accessibilité (contraste AA, tailles de texte dynamiques, labels lecteur d'écran).
- Avant de coder, propose-moi la direction visuelle : palette (valeurs hex), polices, et un écran « galerie » qui montre tous les composants. J'attends ton OK avant de continuer.

### Modèle de données (SQLite local)
- Topic (conglomérat) : id, name, color, createdAt
- TopicLink : topicAId, topicBId (sujets reliés)
- Document (nœud) : id, topicId, title, sourceType (pdf | pptx | text), granularity (1 | 2 | 3), createdAt
- Section : id, documentId, order, title, content (markdown)
- Question : id, sectionId, prompt, answer, createdAt
- ReviewState : questionId, step (0 à 6), dueAt, lastReviewedAt, lapses
- ReviewLog : id, questionId, result (known | unknown), reviewedAt
- Settings : reminderTime, defaultGranularity, theme

### Granularité des questions (seuil réglable)
Choisie à l'import (valeur par défaut dans Réglages), avec un sélecteur à 3 crans et une phrase d'explication :
- 1 Essentiel : 2 questions par partie, seulement les idées centrales
- 2 Standard : 3 à 4 questions, idées centrales + mécanismes importants
- 3 Expert : 5 à 7 questions, y compris chiffres clés, définitions précises et nuances
Le niveau est passé au prompt de génération.

### Répétition espacée
Intervalles par étape : [1, 7, 30, 90, 180, 365] jours.
- Après la première lecture d'une partie : chaque question passe à l'étape 1, dueAt = maintenant + 1 jour.
- En révision, « Je savais » : step + 1, dueAt = maintenant + intervalle du nouveau step. Après le palier 365 jours réussi : question « acquise », plus de rappel.
- « Je ne savais pas » : step = 1, dueAt = maintenant + 1 jour, lapses + 1.
- Logique dans un module pur (lib/scheduler.ts) avec tests unitaires (Jest), remplaçable plus tard par un algorithme adaptatif type FSRS.
- Notifications : chaque jour à reminderTime [HYPOTHÈSE : 8h00], une notification locale « 12 questions à réviser aujourd'hui » si au moins une est due. Reprogrammer à chaque ouverture de l'app et après chaque session.

### Pipeline IA à l'import (côté API routes)
1. Extraire le texte brut. Refuser proprement un PDF scanné sans texte (message clair).
2. Détection du sujet : envoyer le début du texte + la liste de mes sujets existants. Réponse JSON : { topicName, isExistingTopic, relatedTopics[] }. Je confirme ou modifie le sujet proposé.
3. Découpage par sens : parties de 300 à 500 mots, coupées aux titres et fins de paragraphes, jamais au milieu d'une phrase. Chaque partie a un titre court.
4. Questions selon la granularité. Règles imposées au modèle :
   - questions ouvertes sur ce qui est important à retenir
   - une question = une seule idée
   - interdit : « que dit la partie X », questions oui/non, détails anecdotiques
   - réponse courte (1 à 3 phrases) compréhensible sans relire le texte
   - même langue que le document
5. Sorties JSON structurées validées avec zod, gestion des erreurs, traitement par morceaux pour les longs documents avec progression affichée dans l'app.
6. L'app enregistre le résultat en SQLite local.

### Écrans
1. Accueil : graphe plein écran. Nœuds = documents, regroupés en conglomérats colorés par sujet avec le nom du sujet au centre. Taille du nœud = nombre de questions, intensité = part de questions maîtrisées. Tap sur un nœud = document, tap sur le nom d'un conglomérat = page sujet. En haut : badge « N à réviser » ; bouton flottant « + Importer ».
2. Import : PDF / PowerPoint / Texte (collé, de n'importe quelle longueur, ou fichier .txt / .md), sélecteur de granularité, écran de progression, puis confirmation du sujet.
3. Page sujet : documents du conglomérat, progression, bouton « Réviser ce sujet ».
4. Lecture : une partie à la fois, typographie de lecture soignée. Puis les questions en cartes : question → tap « Voir la réponse » (retournement) → « Je savais » / « Je ne savais pas ». Je peux modifier ou supprimer une question (appui long).
5. Révision du jour : questions dues mélangées, même mécanique, barre de progression. Écran de fin : X sues, Y à revoir, prochaine révision le ...
6. Réglages : heure du rappel, granularité par défaut, thème clair/sombre/système, bouton « Tester la notification ».
Navigation : barre de menu flottante en bas (Accueil, Apprendre, Réviser, Importer), sections changées en glissant ; Réglages depuis l'Accueil. Voir « Ajouts validés ».

### Hors périmètre (ne pas construire)
Sujet du moment (recherche web IA), social et partage, comptes et synchro, paiement, publication sur les stores. Garde le code propre pour les ajouter ensuite.

### Façon de travailler
- Commence par /plan : plan court (arborescence + étapes + risques) et attends mon OK.
- Avance par étapes. Après chacune : /react-review, verification-loop (doit être PASS), /checkpoint, puis arrête-toi avec : ce qui marche, comment le tester sur mon téléphone (commandes exactes), une capture d'écran si possible, ce qui reste.
- Ajoute un seed avec un petit texte d'exemple et des questions pré-écrites pour tester sans clé API.
- Écris un README : installation, variables d'env, lancement sur téléphone, déploiement des API routes (EAS Hosting ou Railway).
- Ne mets jamais de clé API dans l'app. Si un choix n'est pas précisé ici, prends l'option la plus simple et dis-le-moi.

Terminé = étapes 0 à 5 validées une à une, puis code poussé sur le dépôt GitHub `carl` (visibilité confirmée avant le push, privé par défaut).

## Environnement

Windows 11, PowerShell 5.1 (scripts .ps1 bloqués : utiliser `npm.cmd` / `npx.cmd`), Node v26.13.1, npm 11.20.0. Ne pas vérifier `gh auth status` avant le moment du push.
