# Sentinelle 2.0 · Audit final

## Périmètre et méthode

Le texte de la demande initiale accessible couvre les sections 1 à 25 et le
début de la section 26. Le dépôt et son historique Git contiennent le guide de
projet et le code, sans copie séparée du cahier des charges ni énoncé officiel
du défi. Les emplacements 27 à 35 ont donc le statut **MISSING** pour leur
texte source. Leur conformité ne peut pas être évaluée. Les quatorze points
de la demande d’audit sont examinés indépendamment ci-dessous.

Le code source, la réponse des API, les données réellement stockées, les
résultats navigateur et les captures constituent les preuves. Le banc local
utilise Chromium et un vrai serveur Redis isolé, derrière un adaptateur REST
compatible avec le SDK Upstash. Ce banc n’établit pas la compatibilité
effective d’un compte Upstash hébergé.

## Matrice des 35 sections

| § | Exigence disponible | Statut | Source et preuve |
| --- | --- | --- | --- |
| 1 | Cycle détecter, corréler, comprendre, résoudre, vérifier | **COMPLETE AND VERIFIED** | [App](src/App.jsx), [fiche](src/IncidentDetail.jsx), [stockage](lib/storage.js). Les tests bout en bout vont du panier à la résolution et à la réouverture. |
| 2 | Inspection du dépôt, préservation et énoncé officiel | **PARTIALLY IMPLEMENTED** | Inventaire des sources et recherche dans Git effectués. [AGENTS.md](AGENTS.md) documente les décisions. Énoncé officiel absent. |
| 3 | React 18, JSX, ES modules, Vite, CSS, Vercel, Upstash et Discord | **BLOCKED BY EXTERNAL CONFIGURATION** | [package.json](package.json), [vercel.json](vercel.json), [client Redis](lib/redis.js). Dépendances, build et exécution locale confirmés. Git/Vercel hébergé et Upstash hébergé attendent les accès du projet. Discord HTTP simulé. |
| 4 | Identité et interface française | **COMPLETE AND VERIFIED** | [UI partagée](src/ui.jsx), [boutique](src/App.jsx), [console](src/AdminLogs.jsx). Écrans capturés dans les deux thèmes. Les rapports conservent leurs termes techniques originaux. |
| 5 | Design, thèmes, animations et composants accessibles | **PARTIALLY IMPLEMENTED** | [CSS](src/styles.css), [UI partagée](src/ui.jsx), [HTML](index.html). Trois largeurs, thèmes, contraste des couleurs de texte mesuré, navigation clavier et réduction des animations vérifiés. Aucun passage manuel avec un lecteur d’écran. |
| 6 | Boutique, cinq scénarios, six événements, récupération | **COMPLETE AND VERIFIED** | [App](src/App.jsx), [ErrorBoundary](src/ErrorBoundary.jsx), [boom](api/boom.js), [ressource](api/resource.js). Comptage des six rapports, copie, nouvelle tentative et quantité du panier en Chromium. |
| 7 | SDK, champs, collecte, anti-doublons, nouvelles tentatives et HMR | **INTENTIONALLY DIFFERENT** | [SDK](src/logger.js), [normalisation](lib/events.js), [ingestion](api/log.js). Interception explicite des requêtes métier. Tests des trois types fetch, annulations, écouteurs, bornes et IDs. Un véritable HMR Vite de `App.jsx` précède le test de déduplication en développement. |
| 8 | Trace distribuée, événements distincts, origine possible, recherche | **COMPLETE AND VERIFIED** | [SDK](src/logger.js), [boom](api/boom.js), [incident](api/incident.js). Deux événements de sources et d’IDs distincts, une trace commune, affichage de l’origine possible. |
| 9 | Breadcrumbs de session et confidentialité | **COMPLETE AND VERIFIED** | [SDK](src/logger.js), [redaction](lib/telemetry.js), [schéma](lib/events.js). Buffer de 24 observé dans le test, métadonnées sélectionnées, chemin nettoyé. Le texte libre reste filtré par motifs. |
| 10 | Empreintes et séparation événement, incident, trace | **COMPLETE AND VERIFIED** | [schéma](lib/events.js), [stockage](lib/storage.js), [console](src/AdminLogs.jsx). Tests sur ID, dates et query variables, séparation d’empreintes par point d’accès et pile. |
| 11 | Statuts, notes, réouvertures, historique et atomicité | **COMPLETE AND VERIFIED** | [incident](api/incident.js), [stockage](lib/storage.js), [fiche](src/IncidentDetail.jsx). Nouveau, investigation, résolu, réouvert, historique et compteurs. Événement ancien et ID rejoué gardent le statut résolu. |
| 12 | Navigation, recherche, état réseau et connexion | **COMPLETE AND VERIFIED** | [console](src/AdminLogs.jsx). Connexion, accès direct, cinq écrans, menu mobile, temps du dernier relevé et actualisation, sur le banc. |
| 13 | Six KPI, périodes, graphique UTC et distributions | **COMPLETE AND VERIFIED** | [vue d’ensemble](src/Overview.jsx), [console](src/AdminLogs.jsx). Vérification des indicateurs et distributions contre les événements et incidents lus côté API, intervalles vides et comparaison avec un intervalle précédent couvert. Historique étendu regroupé par plusieurs jours pour borner le graphique. |
| 14 | Explorateur et accès exact aux résultats | **COMPLETE AND VERIFIED** | [console](src/AdminLogs.jsx), [logs](api/logs.js). Recherches par référence, ID, incident, trace, empreinte, composant, texte, route et HTTP. Récupération bornée et pagination locale. |
| 15 | Huit rubriques de détail et parcours de navigation | **COMPLETE AND VERIFIED** | [fiche](src/IncidentDetail.jsx), [incident](api/incident.js). Parcours clavier, piles, copie, JSON et exports, chronologie et historique. |
| 16 | Diagnostic automatisé, sept règles, checklist | **COMPLETE AND VERIFIED** | [règles](src/diagnostics.js), [fiche](src/IncidentDetail.jsx). Sept cas unitaires et persistance de la checklist observée via l’API. Hypothèses sans pourcentage. |
| 17 | Scrutation directe, réglages, annulation et fraîcheur | **COMPLETE AND VERIFIED** | [console](src/AdminLogs.jsx), [client API](src/adminApi.js). Flux et préservation de la fiche testés. Une réponse volontairement retardée n’a produit aucun chevauchement. Un changement simulé de visibilité dans Chromium vérifie l’arrêt et la reprise. Le nettoyage à la destruction est revu dans le code. |
| 18 | Notifications Discord, cooldown, délais et historique | **BLOCKED BY EXTERNAL CONFIGURATION** | [alertes](lib/alerts.js). Payload, mentions, déduplication, délais et échecs testés par simulation, rapport conservé. Envoi réel volontairement exclu des tests. |
| 19 | Routes d’ingestion, d’administration, de démo et de santé | **BLOCKED BY EXTERNAL CONFIGURATION** | [api](api). Méthodes, réponses contrôlées, auth et état stockage vérifiés avec les handlers du dépôt. Routage Vercel CLI bloqué à la connexion au compte. |
| 20 | Redis, compatibilité, rétention, index atomiques et historique | **BLOCKED BY EXTERNAL CONFIGURATION** | [stockage](lib/storage.js), [extension Redis](lib/redis.js). Concurrence, rotation 2 000, tombstones, traces et liste historique vérifiées sur Redis local. Aucune URL et aucun jeton de test Upstash disponibles. |
| 21 | Sécurité et authentification | **COMPLETE AND VERIFIED** | [auth](lib/auth.js), [gardes HTTP](lib/http.js), [schéma](lib/events.js). Attributs et expiration testés, CSRF, 401, limites, redaction et protection CSV vérifiées. Lecture de la comparaison par digest et `timingSafeEqual`, sans mesure temporelle. Scan ciblé de Git et du bundle. |
| 22 | Paramètres et préférences | **COMPLETE AND VERIFIED** | [console](src/AdminLogs.jsx), [thème](src/ui.jsx). Écrans, thème, intervalle et déconnexion vérifiés. Les paramètres du déploiement restent informatifs. |
| 23 | Exports individuels, d’incident et de résultats filtrés | **COMPLETE AND VERIFIED** | [fiche](src/IncidentDetail.jsx), [client API](src/adminApi.js), [logs](api/logs.js). CSV sécurisé, JSON résumé et export JSON complet jusqu’à 500 résultats par lots de 40. |
| 24 | Accessibilité et responsive | **PARTIALLY IMPLEMENTED** | [CSS](src/styles.css), [graphiques et tables](src/Overview.jsx), [fiche](src/IncidentDetail.jsx). Captures à 375, 768 et 1 440 px dans chaque thème, absence de débordement global, focus restauré, contraste des couleurs de texte et réduction des animations vérifiés. Audit lecteur d’écran et autres moteurs à faire. |
| 25 | Chargement, états vides et erreurs | **PARTIALLY IMPLEMENTED** | [console](src/AdminLogs.jsx), [UI](src/ui.jsx), [client API](src/adminApi.js). Mauvaise clé, absence de résultat, panne Redis et renvoi vérifiés. La réponse JSON administrative inattendue et l’échec local d’écriture d’un fichier sont traités dans le code, sans scénario automatisé dédié. |
| 26 | Organisation suggérée, extrait interrompu | **INTENTIONALLY DIFFERENT** | [api](api), [lib](lib), [src](src), [tests](tests). Répartition API, métier, console et interface publique. Plusieurs petites vues partagent un fichier pour limiter l’indirection. La fin de la section source est absente. |
| 27 | Texte source absent | **MISSING** | Aucun contrôle possible sans le texte. |
| 28 | Texte source absent | **MISSING** | Aucun contrôle possible sans le texte. |
| 29 | Texte source absent | **MISSING** | Aucun contrôle possible sans le texte. |
| 30 | Texte source absent | **MISSING** | Aucun contrôle possible sans le texte. |
| 31 | Texte source absent | **MISSING** | Aucun contrôle possible sans le texte. |
| 32 | Texte source absent | **MISSING** | Aucun contrôle possible sans le texte. |
| 33 | Texte source absent | **MISSING** | Aucun contrôle possible sans le texte. |
| 34 | Texte source absent | **MISSING** | Aucun contrôle possible sans le texte. |
| 35 | Texte source absent | **MISSING** | Aucun contrôle possible sans le texte. |

## Exécution et preuves

| Vérification | Action et preuve |
| --- | --- |
| Construction | `npm run build` a généré `dist/index.html`, le bundle JS et le CSS. `git diff --check` a terminé sans sortie. |
| Tests de code | `npm test` exécute [tests/audit.test.mjs](tests/audit.test.mjs), avec 17 tests réussis et aucun échec au dernier lancement. |
| Intégration | `npm run test:integration` exécute [tests/integration.mjs](tests/integration.mjs). 16 groupes réussis et aucun échec au dernier passage. Commande exacte dans [AGENTS.md](AGENTS.md). |
| Écrans | 48 captures de la matrice navigateur, trois captures de parcours et deux planches de revue générées dans `/tmp/sentinelle-audit`. La matrice couvre boutique, connexion, cinq interfaces de la console et panneau d’investigation. |
| Secrets | Scan sans affichage des valeurs dans l’historique Git et le bundle. Aucune signature caractéristique détectée pour les clés privées, jetons GitHub et AWS, JWT ou webhooks Discord. Aucun nom de secret serveur recherché dans le bundle. Cette recherche est bornée aux motifs contrôlés. |
| Vercel | `npx --offline vercel --version` a signalé l’absence de cache. `npx --yes vercel dev --listen 127.0.0.1:4781` a téléchargé la CLI et demandé une connexion. Le processus a été arrêté avant authentification et démarrage. |
| Upstash | Aucune paire complète de variables REST de test dans le processus ou dans un fichier d’environnement du dépôt. Redis local a exécuté les scripts Lua réellement utilisés. |
| Discord | Les tests interceptent l’envoi. Le test d’API enregistre le rapport et l’échec de livraison après expiration du délai. Aucun message envoyé à un canal réel. |

## Limites restantes

- **IMPLEMENTED BUT NOT VERIFIED** pour un remplacement à chaud du fichier du
  SDK lui-même. Le test navigateur force un HMR de `App.jsx` dans Vite.
  L’appel de la fonction de nettoyage pendant `dispose` est visible dans
  [main.jsx](src/main.jsx) et son cycle est testé séparément.
- **PARTIALLY IMPLEMENTED** pour les contrôles d’accessibilité et les erreurs
  d’environnement détaillés aux sections 5, 24 et 25. Un seul moteur de
  navigateur a été utilisé.
- **INTENTIONALLY DIFFERENT** pour l’interception fetch et la rétention. Le
  wrapper est explicite. Les rapports et les états d’incident expirent selon
  la rétention bornée. Une recherche de trace peut donc ne retrouver qu’une
  partie d’une opération ancienne.
- **BLOCKED BY EXTERNAL CONFIGURATION** pour Vercel hébergé, Upstash hébergé
  et la livraison Discord réelle. La procédure isolée de validation figure
  dans le [README](README.md). Aucun déploiement ni écriture sur un service
  hébergé n’a été effectué.
- **MISSING** pour le texte des sections 27 à 35 et l’énoncé officiel. Le
  déroulé de présentation est disponible dans [DEMO.md](DEMO.md).
