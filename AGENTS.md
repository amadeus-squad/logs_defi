# Sentinelle — Guide du projet

## Refonte visuelle de Sillage et Sentinelle

La refonte part du commit `21333c9` sur la branche `sentinelle-2-audit`.
Le dépôt avait été rouvert sur `main`. Le guide historique non suivi a été
sauvegardé avant le retour sur la branche d’audit, dont le guide reprend
le texte historique et l’audit.

1. Installer Motion pour l’animation, Lucide pour les pictogrammes,
   Manrope et Bricolage Grotesque via Fontsource pour les polices locales,
   et Playwright en dépendance de développement. Les versions figurent
   dans [package.json](package.json) et [package-lock.json](package-lock.json).
2. Transformer [la boutique](src/App.jsx) avec un paysage en pleine largeur,
   un catalogue photographique, une barre de simulation et un accès
   direct au panier. Les mêmes actions déclenchent les scénarios existants.
3. Générer les images via l’outil intégré ImageGen, puis encoder les
   fichiers au format WebP dans [public/sillage](public/sillage). Le paysage
   a deux tailles pour l’affichage responsive. Le triptyque produit a été
   recadré en trois fiches indépendantes.
4. Revoir [la console](src/AdminLogs.jsx), [la vue d’ensemble](src/Overview.jsx)
   et [la fiche](src/IncidentDetail.jsx). La navigation emploie un jeu
   d’icônes commun. Le graphique affiche une échelle d’occurrences. La
   répartition par gravité est placée à côté sur les écrans assez larges.
   Le panneau d’investigation conserve le focus natif.
5. Centraliser les transitions dans [src/ui.jsx](src/ui.jsx).
   Motion anime l’entrée de la boutique, le panier, les retours d’action,
   les vues et le panneau. Les personnes qui préfèrent limiter les
   mouvements accèdent directement à l’état final. Le point d’entrée
   [src/main.jsx](src/main.jsx) charge la route et les fonctionnalités
   d’animation de façon différée. Les règles de mise en page et de thèmes
   restent dans [src/styles.css](src/styles.css).
6. Servir les images et polices dans le banc
   [d’intégration](tests/integration.mjs), vérifier le chargement réel
   du visuel et actualiser les commandes Playwright dans [README.md](README.md).
   Les API continuent de fournir les mêmes données et commandes.

### Vérification de la refonte

- `npm run build`, `npm test` et les contrôles de diff Git ont réussi.
  La suite unitaire compte 17 tests. Le banc Chromium et Redis compte
  16 groupes réussis, dont les scénarios de déclenchement et récupération.
- Vérification visuelle à 375, 768 et 1 440 px en clair et sombre.
  La matrice Playwright est enregistrée dans `/tmp/sentinelle-refonte`.
- L’aperçu local tourne sur `http://127.0.0.1:5174`. Le Redis de
  démonstration a été sauvegardé avant le redémarrage. Santé, connexion à
  la console, affichage des images WebP et présence des 17 événements de
  démonstration ont été confirmés.

### Prompts ImageGen

- [Paysage](public/sillage/alpine-trail.webp) · “Use case: photorealistic-natural. Asset: 2:1 landscape hero photograph for Sillage outdoor equipment catalogue. French Alps in soft early morning, alpine meadow and ancient stony walking trail winding toward a blue jagged limestone range, cool fog in valleys, dark textured pine and rock near left edge providing quiet dark readable area for overlaid white title. A small solo hiker with vivid orange backpack seen from behind at lower right third, distant and naturally scaled. Contemporary French outdoor editorial, realistic film grain, deep spruce greens and slate blues, warm touch of sunlight on far ridges. No text, no graphics, no marks, no borders. True photography, crisp landscape.”
- [Sac](public/sillage/bag.webp), [gourde](public/sillage/bottle.webp) et [lanterne](public/sillage/lamp.webp) · “Use case: product-mockup. Asset: product photography for Sillage outdoor catalogue, a single extra-wide 3:1 landscape triptych containing exactly three equally wide adjacent image zones, seam positions exactly at 1/3 and 2/3. Product in each center, no element crosses seams. Left zone: dark olive 24L technical hiking backpack standing upright on a light pale sage studio backdrop. Middle zone: unbranded clay-orange stainless steel 750ml travel bottle with black cap on a pale warm sand studio backdrop. Right zone: charcoal-blue compact camping lantern with a warm translucent center, slim carrying handle, on pale cool blue studio backdrop. Same eye-level, sculptural soft natural lighting with faint shadows, physically realistic high-end commercial outdoor product photography. Generous margins around objects inside their zone. No logos, text, frames, or props. Make sharply defined silhouettes useful as three separate shelf thumbnails.”

## Audit final et préparation du jury

Le tableau de conformité, les références de code et les limites de
vérification figurent dans [AUDIT.md](AUDIT.md). Le déroulé français de quatre
minutes figure dans [DEMO.md](DEMO.md). La demande d’origine visible s’arrête
au début de la liste de fichiers de la section 26. Le texte des sections
27 à 35 et l’énoncé officiel sont à fournir pour compléter la comparaison.

### Étapes et corrections de l’audit

1. Inventorier le code avec `rg --files --hidden`, consulter les handlers,
   le SDK, l’authentification, les scripts Redis, les composants, les styles
   et les configurations. Rechercher l’énoncé et les sections manquantes dans
   le dépôt et dans `git log --all`. Conserver les modifications existantes.
2. Exécuter les handlers avec Chromium et un Redis local éphémère, sans
   persistance. Le banc fait passer le SDK Upstash par un adaptateur REST
   local. Les contrôles de panne coupent uniquement cet adaptateur.
3. Renforcer le nettoyage des URL, des en-têtes cités et de la télémétrie
   textuelle dans [lib/telemetry.js](lib/telemetry.js), [lib/events.js](lib/events.js)
   et [src/logger.js](src/logger.js). La fermeture des écouteurs est
   idempotente même après réinstallation. [src/ErrorBoundary.jsx](src/ErrorBoundary.jsx)
   signale au SDK le rendu déjà capturé pour dédupliquer le rejeu React en
   développement. [lib/http.js](lib/http.js) contrôle
   la longueur avant lecture du corps et garde l’erreur de décodage dans le
   traitement JSON.
4. Ajouter **Exporter les rapports complets** dans [src/AdminLogs.jsx](src/AdminLogs.jsx).
   Les [routes des événements](api/logs.js) et le [stockage](lib/storage.js)
   vérifient l’accès, limitent les lots à 40 et signalent une éviction plutôt
   que de produire un fichier incomplet. L’interface accepte 500 résultats
   au maximum pour cet export. Les exports CSV et JSON résumés sont conservés.
5. Examiner les captures claires et sombres à 375, 768 et 1 440 px. Dans
   [src/Overview.jsx](src/Overview.jsx) et [src/styles.css](src/styles.css),
   les tableaux gardent les références sur une ligne et exposent un cadre
   navigable au clavier. Les distributions tronquées indiquent leur portée.
   Les contrôles de période et de filtrage ont des noms accessibles stables.
   Dans [src/IncidentDetail.jsx](src/IncidentDetail.jsx), les onglets occupent
   plusieurs lignes sur petit écran et les dates exposent leur valeur ISO.
6. Ajouter les commandes de test dans [package.json](package.json), les
   tests ciblés dans [tests/audit.test.mjs](tests/audit.test.mjs) et le banc
   navigateur dans [tests/integration.mjs](tests/integration.mjs). Examiner
   la sortie du build et l’historique Git par motifs de secrets, en affichant
   uniquement le nombre de correspondances.
7. Compléter le [README](README.md) avec l’architecture, les variables, la
   sécurité, les commandes et les limites. Rédiger le parcours du jury et la
   matrice de preuve.

### Commandes exécutées

- `npm test` · 17 tests réussis, aucun échec.
- `npm run build` · build Vite réussi. `git diff --check` · aucun défaut de diff.
- `npx --offline vercel --version` · CLI absente du cache. `npx --yes vercel dev --listen 127.0.0.1:4781` · CLI téléchargée, demande de connexion, arrêt volontaire avant authentification.
- `npm run test:integration` · suite d’intégration exécutée avec les binaires
  locaux et les variables suivantes.

```sh
env SENTINELLE_PLAYWRIGHT=/home/kremps/.cache/ms-playwright-go/1.57.0/package/index.mjs \
  SENTINELLE_CHROMIUM=/home/kremps/.cache/ms-playwright/chromium-1228/chrome-linux64/chrome \
  SENTINELLE_REDIS=/tmp/sentinelle-redis/usr/bin/redis-server \
  LD_LIBRARY_PATH=/tmp/sentinelle-redis/usr/lib/x86_64-linux-gnu npm run test:integration
```

### Résultats et limites

- Dernier passage complet de `npm run test:integration` · 16 groupes
  réussis, aucun échec. Le tableau de bord a été confronté aux valeurs Redis.
  Le test de la scrutation a bloqué une réponse au-delà d’un intervalle,
  puis a basculé la visibilité du document. Aucun chevauchement n’a été
  observé. Chromium a confirmé la reprise à la réapparition de l’onglet.
- Au cours des passages intermédiaires, un test de contraste a exposé un
  défaut de lecture des couleurs CSS à trois chiffres dans la fixture.
  Les contrôles de période et de filtrage avaient également des libellés
  ambigus dans l’arbre d’accessibilité. Enfin, le test Vite a observé trois
  rapports pour un crash du panier en développement. Après la correction
  de la déduplication et un nouveau HMR de `App.jsx`, le même crash a produit
  un seul rapport `Panier`.
- Les captures sont dans `/tmp/sentinelle-audit`. Les 48 images de la
  matrice couvrent les deux thèmes et les trois largeurs pour huit surfaces.
  Trois autres captures suivent le parcours, plus deux planches de revue.
- Vérifications externes effectuées en local avec Chromium et Redis. Discord
  utilise des réponses simulées. Les environnements Vercel et Upstash hébergés
  et la livraison réelle demandent les accès et la configuration de test.
- La rétention retire l’état et l’historique d’un incident moderne avec sa
  dernière occurrence. Les anciennes données Redis restent intactes. La
  scrutation et l’instrumentation explicite sont les choix conservés.

### Démarrage et présentation

1. Exécuter `npm ci`, copier `.env.example` vers `.env.local` et fournir une
   paire REST Upstash de test, `ADMIN_KEY` et `SESSION_SECRET`.
2. Exécuter `npx vercel dev` après connexion au compte et sélection du projet.
   Consulter `/api/health`, ouvrir `/` et charger directement `/admin`.
3. Suivre [DEMO.md](DEMO.md). Effectuer une commande normale, isoler le crash
   du panier, copier la référence, investiguer, corréler le HTTP 500,
   résoudre puis provoquer une nouvelle occurrence pour vérifier la
   réouverture et le tableau de bord.

## Transformation Sentinelle 2.0

Le parcours relie la boutique Sillage sur `/` à la console Sentinelle sur
`/admin`. Un événement décrit une occurrence, un incident regroupe les
occurrences de même empreinte et une trace relie les événements d’une
opération. Le dépôt contenait la démo initiale et le guide conservé plus
bas. Aucun cahier des charges officiel distinct n’a été trouvé dans le dépôt.

### Journal des changements par fichier

| Fichier | Changements |
| --- | --- |
| [src/App.jsx](src/App.jsx) | Boutique Sillage, catalogue et illustrations légères, panier avec quantités et totaux, profil invité, confirmation de commande et rafraîchissement du catalogue. Le mode simulation déclenche les trois scénarios initiaux, un rejet de transport simulé et une réponse HTTP 404 signalée au niveau avertissement. Chaque parcours propose un rétablissement adapté. |
| [src/ErrorBoundary.jsx](src/ErrorBoundary.jsx) | Isole l’erreur de rendu du panier, collecte séparément la pile JavaScript et la pile React, puis remonte le panier avec ses quantités conservées. |
| [src/logger.js](src/logger.js) | SDK navigateur avec UUID sécurisés, trace, identifiant temporaire de session, 24 breadcrumbs bornés, gestionnaires globaux idempotents, nettoyage Vite, déduplication locale et reprise exponentielle. `monitoredFetch()` instrumente explicitement les appels de l’application et préserve le résultat natif. Le transport de collecte reste indépendant. |
| [src/ui.jsx](src/ui.jsx) | Identités visuelles, gravités et statuts localisés, choix de thème partagé et composant de récupération. La référence est provisoire pendant l’envoi. La copie est disponible après confirmation du serveur. |
| [src/main.jsx](src/main.jsx), [index.html](index.html) | Sélection exacte de la route d’administration, nettoyage des écouteurs lors du remplacement Vite, thème initial et identité Sentinelle. |
| [src/styles.css](src/styles.css) | Styles clairs et sombres, illustrations locales en CSS, console responsive, états de focus, transitions brèves, garde-fou pour les préférences de mouvement et tables à défilement horizontal. |
| [src/AdminLogs.jsx](src/AdminLogs.jsx) | Authentification par session, navigation entre les cinq vues, recherche globale, filtres, pagination locale, export, état réseau et réglages. Scrutation réglable, cinq secondes par défaut, suspendue en arrière-plan. Les filtres et le panneau restent ouverts lors des mises à jour. La console distingue le réseau hors ligne, la pause et le dernier état confirmé du stockage. |
| [src/Overview.jsx](src/Overview.jsx) | Six indicateurs réels, comparaison de périodes quand la couverture est suffisante, histogramme UTC avec intervalles vides et navigation au clavier, distributions et tableaux des incidents et événements critiques. L’historique étendu peut regrouper plusieurs journées par barre. |
| [src/IncidentDetail.jsx](src/IncidentDetail.jsx) | Panneau modal d’investigation avec focus natif, huit rubriques, sélection d’occurrence, chronologie, requêtes corrélées, copie et export, transitions, notes, historique et checklist persistée. |
| [src/diagnostics.js](src/diagnostics.js), [src/adminApi.js](src/adminApi.js) | Diagnostic par règles pour TypeError, ReferenceError, HTTP 500 et 404, réseau, rejet de promesse et base de données. Client API avec délai d’attente, retours utilisateur, téléchargements et protection contre les formules CSV. |
| [api/log.js](api/log.js), [api/boom.js](api/boom.js), [api/resource.js](api/resource.js) | Ingestion JSON validée, bornée et limitée en débit. La simulation serveur exige une trace et renvoie une réponse contrôlée. L’API de ressource renvoie le HTTP 404 de démonstration. |
| [api/logs.js](api/logs.js), [api/incidents.js](api/incidents.js), [api/incident.js](api/incident.js) | Routes protégées pour les événements paginés, l’index de référence, l’instantané de l’observatoire, l’occurrence complète, la trace et les mutations vérifiées. |
| [api/auth/login.js](api/auth/login.js), [api/auth/logout.js](api/auth/logout.js), [api/auth/session.js](api/auth/session.js), [api/health.js](api/health.js) | Ouverture, révocation et vérification de session, état de disponibilité de l’application et du stockage. |
| [lib/events.js](lib/events.js), [lib/telemetry.js](lib/telemetry.js) | Schéma d’événement, validation, nettoyage, origine imposée par le serveur, métadonnées autorisées, horodatage d’ingestion et empreinte déterministe. Version commune et retrait des origines et chemins privés dans les emplacements de code des piles. |
| [lib/redis.js](lib/redis.js), [lib/storage.js](lib/storage.js) | Remplacent l’ancien module interne `api/_redis.js`. Client Redis partagé et scripts atomiques pour insertion, idempotence, allocation des références, rétention, réouverture et historique. Les rapports complets, les résumés et l’état d’incident sont stockés séparément. |
| [lib/http.js](lib/http.js), [lib/auth.js](lib/auth.js), [lib/alerts.js](lib/alerts.js) | Contrôles HTTP, protection des mutations, limitation de débit, comparaison en temps constant et sessions signées de huit heures. Alertes Discord optionnelles avec priorité, cooldown Redis, délai d’attente, mentions désactivées et résultats de livraison bornés. |
| [.env.example](.env.example), [.gitignore](.gitignore), [README.md](README.md) | Variables d’exemple, fichiers d’environnement réels ignorés, démarrage, déploiement, parcours de démonstration et exploitation. |
| [package.json](package.json), [package-lock.json](package-lock.json) | Identité du paquet `sentinelle`, version 2.0.0 et mêmes dépendances verrouillées. |
| [AGENTS.md](AGENTS.md) | Journal, décisions techniques et vérifications. |

### Décisions techniques

- Les noms de clé modernes commencent par `sentinelle:{observatoire}:`. Redis
  garde 2 000 rapports modernes au maximum. La console complète sa fenêtre
  avec les rapports historiques de `logs`, lus sans migration ni suppression.
  L’état d’un incident moderne est évincé avec sa dernière occurrence. Une
  trace est résolue dans la fenêtre conservée. Les scripts Lua mettent à jour
  références, rétention et état d’incident ensemble. [Upstash EVAL](https://upstash.com/docs/redis/sdks/ts/commands/scripts/eval)
- Les événements en attente conservent leur UUID aux nouvelles tentatives.
  Les marqueurs d’idempotence expirent après 30 minutes et les rapports
  navigateur de plus de 15 minutes sont refusés. En cas de collision à
  l’insertion, le serveur alloue une autre référence avant de confirmer le
  stockage. Une réouverture automatique requiert un événement inédit avec
  un horodatage postérieur à la résolution.
- Le tableau de bord exploite des résumés dans un instantané borné. La fiche
  charge le rapport complet de l’occurrence choisie et les événements associés
  à sa trace. Les exports filtrés CSV et JSON résumés portent sur les
  résumés. L’export individuel et l’export filtré complet contiennent les
  rapports nettoyés.
- La simulation réseau utilise un transport local qui rejette volontairement
  la requête. Réessayer une opération de démonstration exécute son parcours
  normal. Le cookie d’administration requiert HTTPS sur Vercel. La limite
  de débit est globale et par adresse fournie par la plateforme, ou par
  l’adresse directe en local. [En-têtes de requête Vercel](https://vercel.com/docs/headers/request-headers)

### Vérification

- Le banc d’intégration utilise Chromium, Redis local éphémère et un adaptateur
  HTTP pour le SDK Upstash. Il couvre les cinq scénarios et leurs six rapports,
  la référence exacte, la trace 500, l’authentification, la checklist, la
  résolution, la réouverture, la surveillance en direct, les filtres, le
  changement de thème, l’export et la navigation mobile. Les tests Redis
  couvrent l’insertion concurrente, la collision de référence, la rotation,
  la suppression des index et la conservation de la liste historique.
- Une réponse Discord simulée vérifie le cooldown, les mentions désactivées,
  le lien d’investigation et la persistance d’un échec de livraison. La livraison
  vers un webhook réel reste à vérifier avec les variables de déploiement.
- `npm run build` et `git diff --check` vérifient le build et le diff. Les
  environnements hébergés Vercel et Upstash demandent les variables de
  déploiement du [README](README.md).

## Guide historique de Logs Défi

La section suivante conserve la revue du projet avant la transformation.

## The main idea

Logs Défi is a small error-reporting demo. The public page intentionally causes three failures so you can see how a React app and a server report them. A browser collector sends reports to a Vercel function, Upstash Redis keeps the latest reports, and an administrator can search and inspect them. Severe reports may also trigger a Discord alert.

A **log entry** is one report about one occurrence. An **error group** is a view that combines several stored entries with the same component and message. An **error reference** such as `ERR-abc123` helps someone find an individual occurrence. The reference can appear before storage succeeds.

```text
Browser render error, rejected promise, or failed fetch
  -> log() -> POST /api/log -> saveLog() -> Redis list "logs"

Server error demo
  -> /api/boom -> saveLog() -> same Redis list

Administrator
  -> /admin -> GET /api/logs with x-admin-key -> filtered view of that list

Optional Discord notification
  -> saveLog() after Redis write and trim, for ERROR and CRITICAL
```

**Architecture verdict.** React, Vite, a few serverless functions, and a bounded Redis list fit the demo. Each piece has a visible role, and 2,000 recent records are enough to explore the examples. For operational monitoring, first make the collection reliable and protect the data. Consider an indexed store or a managed error tracker when you need durable history, server-side search, or automatic error grouping across releases.

## Start reading here

| File | Responsibility | Choice |
| --- | --- | --- |
| [index.html](index.html) and [src/main.jsx](src/main.jsx) | The HTML defines the French document and `#root`. The JS installs reporting before mounting React with `createRoot`, then chooses the page from the pathname. | **Keep for two pages.** The current `startsWith("/admin")` also matches paths such as `/administrator`. Match the exact admin path and optional trailing slash if these are the only routes. Introduce a router once navigation needs justify it. |
| [src/App.jsx](src/App.jsx) and [src/ErrorBoundary.jsx](src/ErrorBoundary.jsx) | The public screen defines the three demonstrations. The boundary isolates the broken cart. | **Keep for the demo.** The failure generators are teaching code. The boundary pattern is also useful in a real React UI. |
| [src/logger.js](src/logger.js) | Captures browser failures and sends a standard report. | **Keep centralized reporting.** Fix the global fetch wrapper and strengthen the report contract. |
| [api/log.js](api/log.js), [api/boom.js](api/boom.js), [api/logs.js](api/logs.js) | These are the ingest, demo failure, and admin read handlers, respectively. | **Keep the three responsibilities.** Tighten validation and gate the failure generator when deploying publicly. |
| [api/_redis.js](api/_redis.js) | Creates the SDK client and handles normalization, retention, and optional alerts. | **Keep shared persistence.** Validate centrally and give storage and alerting independent failure handling as reliability needs grow. |
| [src/AdminLogs.jsx](src/AdminLogs.jsx) | Fetches the admin snapshot and renders filters, groups, a chart, and an example report. | **Keep simple client-side analysis at this size.** Address errors, grouping, and accessibility first. |
| [src/styles.css](src/styles.css) | Shared layout, dark mode through CSS variables, severity colors, table scrolling, and the flexbox chart. | **Keep plain CSS.** Fix the chart's available bar height and make the interactive table usable with a keyboard. |
| [vite.config.js](vite.config.js), [vercel.json](vercel.json), and [package.json](package.json) | `defineConfig()` and `react()` configure Vite and JSX. Vercel rewrites non-API application paths to `index.html`. npm scripts start Vite, build the frontend, or preview that build. | **Keep.** The rewrite supports loading `/admin` directly. Use Vercel's dev environment to exercise the API too. |
| [package-lock.json](package-lock.json), [.gitignore](.gitignore), and [README.md](README.md) | The lockfile pins installed dependencies. Ignore rules exclude installed packages, builds, Vercel metadata, and `.env*` files. The README gives the deployment steps. | **Keep.** Use `npm ci` to install from the lockfile and keep server credentials in environment variables. |

## Follow the three failures

| Button | What the code does | What you should expect in the admin view when storage succeeds |
| --- | --- | --- |
| **Planter le panier (rendu)** | Its click callback calls `setCrash(true)`. On the next render, `Panier()` reads `article.prix` while `article` is undefined. The boundary renders a fallback, logs the error, and supplies the displayed reference. | A `CRITICAL / panier` entry. In React development builds, a caught render error can also reach the window error listener. |
| **Erreur serveur (HTTP 500)** | The click callback calls the wrapped `fetch("/api/boom")`. The server simulates an exception, tries to store its stack, then returns HTTP 500. The browser receives a response with `ok === false` and reports it separately. | Normally a `CRITICAL / db` server entry and an `ERROR / api` browser entry. They get separate IDs. The browser's `requestId` is local to its report, so there is no direct link between the entries. |
| **Promesse rejetée** | The click callback creates a rejected promise and deliberately leaves it unhandled. The browser fires `unhandledrejection` and the listener extracts the reason and stack where available. | An `ERROR / promise` entry. |

An HTTP 500 is a received response, so native `fetch()` resolves and the wrapper inspects `res.ok`. A transport failure rejects the fetch promise, so the wrapper enters its `catch`. If the caller also leaves that rejection unhandled, both the wrapper and the global promise listener can report it. [Fetch Standard](https://fetch.spec.whatwg.org/#fetch-method), [React error boundary behavior](https://react.dev/reference/react/Component#componentdidcatch)

## Browser functions

### Public page and error boundary

| Function or callback | What it does and why | Judgment |
| --- | --- | --- |
| `App()` | Composes the public examples and links to the admin screen. Each button demonstrates a distinct failure path. | **Keep.** A small function component is enough. The server demo click can handle a rejected fetch explicitly if the demonstration needs to isolate HTTP errors from network failures. |
| `Panier()` and the `setCrash(true)` callback | Use local state to make the error happen during rendering. This places it inside the boundary's scope. | **Keep for teaching.** In a real cart, validate missing data or render an appropriate empty state. |
| `ErrorBoundary.getDerivedStateFromError()` | Returns `{ hasError: true }` so the next render takes the fallback path. The method performs only a state calculation. | **Keep.** This is the built-in React mechanism for choosing this fallback. |
| `ErrorBoundary.componentDidCatch(error, info)` | Calls `log()` at `CRITICAL` with the JS stack and React component stack, then saves the generated ID in state. | **Keep the lifecycle split.** Normalize thrown values before reading `message` and `stack`. If persistence matters to support, distinguish a generated reference from a confirmed report. |
| `ErrorBoundary.render()` and the retry callback | Render children while healthy, or show a fallback with the reference and a retry button. Retry clears boundary state and remounts the failed children, so the demo cart's local state starts clean. | **Keep the local fallback and retry.** Render the reference only once available. In a real feature, persistent bad data can immediately fail again, so recovery may also require resetting data or refetching it. |

The boundary protects the cart subtree. Errors from event handlers and asynchronous work need their own handling, which is why the demo has global listeners as well. [React error boundaries](https://react.dev/reference/react/Component#catching-rendering-errors-with-an-error-boundary)

### Browser collector

| Function or callback | What it does and why | Judgment |
| --- | --- | --- |
| `window.fetch.bind(window)` at module load | Keeps a callable copy of the original fetch before instrumentation. `log()` uses this copy so posting a report bypasses the wrapper. | **Keep the separate transport.** This prevents the collector from reporting its own delivery failures recursively. The module currently assumes a browser environment at import time. |
| `newId()` | Takes up to six hex characters from `Math.random()`. The same generator supplies event IDs and the wrapper's local request IDs. | **Replace for reliable lookup.** Short random IDs can collide as volume grows. Use a strong unique event ID such as `crypto.randomUUID()`, with a deliberate short reference format if needed. Preserve compatibility with stored short IDs and review the server's 20-character `requestId` limit before introducing longer correlation IDs. |
| `log(level, component, message, extra)` | Builds an entry with an ID, ISO timestamp, pathname, version, user agent, and extra fields. Sends JSON asynchronously with `keepalive` and returns the entry immediately. | **Keep one entry builder and a fast return for the demo.** Allowlist extra fields because the trailing spread can overwrite core values. Bound and redact data before transmission. Report delivery is best effort, and the current code silently ignores rejected fetches and HTTP failures from the collector. |
| `installHandlers()` | Registers listeners for browser `error` and `unhandledrejection`, then replaces `window.fetch`. The listeners label errors `global` and `promise`, respectively. | **Keep global listeners for last-resort reporting.** Make installation idempotent or return a cleanup function. Repeated calls currently register more listeners. Normalize non-Error values and decide whether handled or already-reported failures should be suppressed. |
| Async `window.fetch` wrapper | Runs native fetch, logs non-OK responses at `ERROR`, and reports rejections at `CRITICAL` before rethrowing. The relative prefix check also skips HTTP errors from `/api/logs`. | **Fix.** A `URL` object lacks `.url`, so a valid non-OK response can hit `undefined.startsWith()` and become a rejection. Absolute and relative URLs also behave differently under the prefix check. Prefer an explicit wrapper for application API calls, or normalize supported input forms and match the exact collector route. Treat expected statuses and aborted requests appropriately, and preserve the caller's original response or error. |

`keepalive` lets an eligible browser request continue when the page closes, subject to browser limits. The Fetch standard caps the total in-flight keepalive request bodies in a fetch group at 64 KiB. It is a reasonable delivery aid for small reports. Add bounded retries and deduplication only if the project needs stronger delivery. [Fetch Standard](https://fetch.spec.whatwg.org/#http-network-or-cache-fetch)

## Server functions and stored data

The module-level `new Redis(...)` uses `KV_REST_API_URL` and `KV_REST_API_TOKEN` when set and falls back independently to `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`. A shared REST client fits the serverless deployment. Use one matching URL and token pair. The app also reads `ADMIN_KEY` for admin access and optional `DISCORD_WEBHOOK_URL` for alerts. All are server-side values.

| Function | Current behavior | Judgment |
| --- | --- | --- |
| [`api/log.js` handler](api/log.js) | Accepts POST, returns 405 for other methods, and passes `req.body \|\| {}` to `saveLog()`. Returns `200 { ok: true }` after it completes or logs a server error and returns `500 { ok: false }`. | **Improve at the API boundary.** Validate the JSON object and its size. Return a 4xx for invalid input and reserve 5xx for server failures. Add rate limits because browser reports are accepted without authentication. |
| [`api/boom.js` handler](api/boom.js) | Throws and catches a simulated database error. Attempts to save a `CRITICAL` entry with `source: "serveur"`, ignores save failure, then returns HTTP 500 with the simulation message. The code checks no HTTP method. | **Keep only as a demo.** Restrict it to a demo environment or protect access, and use a method appropriate for an action that writes logs. In a real endpoint, record the internal stack server-side and return a safe error with a shared reference. |
| [`api/logs.js` handler](api/logs.js) | Requires `ADMIN_KEY` and an exact `x-admin-key` match. Reads indexes 0 through 1999 with `lrange()` and returns a JSON array in insertion order, newest first. | **Fine for a private demo.** Add a GET guard, structured handling for Redis failure, and a no-store policy for sensitive responses. For a deployed multi-user console, use individual sign-in and server-enforced authorization. |
| [`saveLog(e)`](api/_redis.js) normalization | Constructs a new object with known field names, supplies defaults, bounds several text fields, and checks the severity allowlist. | **Keep the centralized shape.** Apply type and length checks to every field, including `id`, `ts`, `source`, and `status`. Set source from the server entry point and record a server ingestion timestamp alongside any client event time. Browser reports are untrusted telemetry. |
| `saveLog(e)` with `lpush()` and `ltrim()` | Prepends to the `logs` list and then trims it to indexes 0–1999. Retention is based on write order and entry count. | **Keep the list for recent history.** Combine push and trim in a Redis transaction for a single isolated operation. With separate awaits, an insert can succeed while trim fails and the endpoint reports a failure after committing the entry. Use a namespaced key if environments share Redis, and design idempotency if clients retry. [Upstash transactions](https://upstash.com/docs/redis/sdks/ts/pipelining/pipeline-transaction) |
| `saveLog(e)` with Discord `fetch()` | Sends severity, component, message, reference, and timestamp for each qualifying entry after storage. It awaits the webhook, swallows a rejected promise, ignores HTTP status, and finally returns the stored entry. | **Fine for a small demo alert.** In real use, redact content, disable untrusted mentions, limit alert volume, and track delivery failures with a timeout and an HTTP status check. Use a separate delivery mechanism when alert latency should be independent of ingest latency. |

| Field | Meaning in the current code |
| --- | --- |
| `id` | Browser-generated if supplied, otherwise generated by `saveLog()`. The UI adds the `ERR-` prefix when displaying it. |
| `ts` | A caller-supplied timestamp or a server ISO timestamp if missing. Filters and the chart depend on its validity. |
| `level` | One of `INFO`, `WARNING`, `ERROR`, or `CRITICAL`. Unknown values default to `ERROR`. |
| `component`, `message`, `stack` | Where the failure happened, its summary, and debugging context. The server caps them at 50, 500, and 3,000 JavaScript string code units. |
| `route`, `version`, `userAgent` | Browser context, capped at 200, 20, and 300 code units. The browser and server demo currently hardcode version `1.0.0` separately. |
| `requestId`, `status`, `source` | Optional request ID capped at 20 code units, optional HTTP status, and origin label. The default source is `client`. The simulated server path supplies `serveur`. |

The path field on a browser report identifies the page displaying the app. For fetch errors, the message contains the requested URL, which can include sensitive query values. A single build-time release identifier, a sanitized API path, and a server-issued correlation ID would make reports safer and easier to connect.

## Admin functions

| Function or calculation | What it does | Judgment |
| --- | --- | --- |
| `AdminLogs()` and its `useState()` calls | Keep the entered key, fetched records, messages, filter values, and selected group in local React state. The initial period is 24 hours. | **Keep local state.** Use a lazy initializer for the session storage read. Track the selected group's stable identity and derive its current data so it stays in sync after refreshes and filtering. Split the page into smaller components if these responsibilities grow. |
| `load()` | Fetches `/api/logs` with the entered key, labels any HTTP failure as a wrong password, stores the key in `sessionStorage` after a successful HTTP status, and sets the array after parsing JSON. | **Fix.** Distinguish 401, server failure, invalid JSON, network failure, and a successful empty result. A rejected request can leave the loading message visible. Guard against overlapping loads. The demonstration's tab-scoped key is readable by same-origin scripts, so use a server-managed session for real admin access. |
| `filtered` callback with `useMemo()` and `filter()` | Applies period, severity, and component filters together. Search removes a leading `ERR-` and does a case-insensitive substring match against the serialized entry. | **Keep filtering in the browser at this size.** Distinguish exact reference lookup from free-text search and search a deliberate set of fields. Include `INFO` as an option. Pass a clock value as a dependency if the time window should advance while the page stays open. The current memo uses the time when it recalculates. |
| `groups` callback with `forEach()`, `Object.values()`, and `sort()` | Combines filtered entries by `component` and `message`, counts occurrences, tracks first and last timestamp strings, retains each occurrence, and sorts by decreasing count. The first encountered entry supplies the displayed severity and example. | **Keep grouping, improve identity.** The delimiter in the composite key can occur in field values. Use a structured key and stable group identity for row keys and selection. Compare parsed timestamps, and decide whether different severities belong together or how mixed groups should be labeled. |
| `parHeure` callback and the `Math.max()` scale | Counts filtered records by the first 13 characters of `ts`, sorts buckets, and scales the tallest bar to 100 percent. The floor of one avoids division by zero. | **Keep the simple histogram.** Convert valid times to a UTC hour before bucketing, leave room for labels in the bar layout, and include the date for multi-day views. Add explicit zero-count buckets if the chart should convey elapsed time across gaps. |
| `components` calculation using `map()` and `Set` | Builds unique component choices from the whole loaded snapshot, independent of active filters. | **Keep.** This makes it possible to change filters without losing available component names. Sort the choices if the list grows. |
| `heure(ts)` | Uses `toLocaleString("fr-FR")` to display the date and time in French, using the viewer's local timezone. | **Keep localized formatting.** Label the timezone or use UTC consistently if readers will compare these times with the UTC chart. |
| Input and select `onChange` callbacks and render `map()` callbacks | Read each input's current value and render options, chart bars, rows, and reference labels from the calculated data. | **Keep small callbacks inline.** Add accessible labels and show a distinct message for an empty result. A memoized callback is unnecessary for these simple native controls. |
| Row selection and detail rendering | The row click stores the group. The panel looks up a static hint in `CAUSES`, shows up to 10 references, and displays the first occurrence as JSON. | **Keep the drill-down.** Expose a keyboard-accessible button, let users inspect individual occurrences, and present the static hint as a suggested investigation. The existing `db` hint is shown even when the issue was simulated. |
| Clipboard button callback | Serializes the first occurrence with indentation and passes it to `navigator.clipboard.writeText()`. | **Keep JSON copy for support.** Await the operation, report success or failure, and redact sensitive fields before making the report easy to share. |

`useMemo()` reuses the filter, grouping, and chart calculations across renders when their dependencies stay the same. Each is a straightforward scan of the loaded array, with sorting for the groups and hour buckets. At 2,000 entries, prioritize correct filters and clear code. Large histories call for server-side pagination and aggregation. [React useMemo](https://react.dev/reference/react/useMemo)

## Run and verify

1. Install the locked dependencies with `npm ci`. Supply the server environment variables described above. Use a test Redis database for the three deliberate failures.
2. Run `npx vercel dev` for the frontend and `/api/*` routes. `npm run dev` starts the Vite frontend only. Use `npm run build` to check the production frontend build. [Vercel CLI dev reference](https://vercel.com/docs/cli/dev)
3. Open `/`, try the three buttons, and use **Réessayer** after the cart failure. Then open `/admin`, load the logs with the configured key, and search for the cart reference.
4. Check the server and browser reports from the HTTP 500 example, the promise report, and the table, chart, detail, and copy controls. Redis retention is the latest 2,000 inserted entries, so the admin period filters can only search within that snapshot.

The code review was supplemented by local Node checks with stubbed browser fetch and Redis. Those checks confirmed the main logger and API paths, the fetch wrapper's URL-object issue, and the list size limit. Live Vercel, Redis, Discord, and browser UI behavior were outside those checks.

## What to keep and what to improve first

1. **Keep** the three failure examples, the error boundary, the separate log transport, the shared persistence function, and the simple admin console. They make the whole reporting path easy to follow.
2. **Improve collection first.** Validate incoming events, protect the ingest and demo endpoints, redact report content, and make report delivery failures visible without creating reporting loops.
3. **Improve diagnosis next.** Fix fetch input handling, preserve a common request reference across browser and server, and use validated timestamps and unique IDs.
4. **Improve the console as it grows.** Distinguish fetch errors, stabilize grouping and selection, make the report view keyboard-accessible, and move queries to the server when the bounded snapshot stops meeting the project's needs.
