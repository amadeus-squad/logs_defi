# Sentinelle — Observatoire des erreurs

**Chaque erreur raconte une histoire. Sentinelle vous aide à la comprendre.**

Sentinelle relie une boutique de démonstration à une console d’investigation. Le
projet utilise React 18, Vite, les fonctions Vercel et Upstash Redis.

## Lancer le projet

1. Installez les dépendances avec `npm ci`.
2. Copiez `.env.example` dans `.env.local` et renseignez l’URL et le jeton REST d’une base de test, une clé administrateur et un secret de session aléatoire indépendant. Vercel accepte aussi la paire `KV_REST_API_URL` et `KV_REST_API_TOKEN`.
3. Lancez `npx vercel dev` pour servir le site et les fonctions. `npm run dev` sert uniquement le frontend. `npm run build` construit le frontend.
4. Sur Vercel, renseignez les mêmes variables dans la configuration du projet. Les cookies nécessitent HTTPS sur les déploiements de production et de prévisualisation.
5. Facultatif. Configurez `DISCORD_WEBHOOK_URL`, `DISCORD_LEVELS`, `ALERT_THRESHOLD` et `PUBLIC_APP_URL` côté serveur.

## Parcours de démonstration

1. Sur `/`, ajoutez un article et activez **Mode simulation**.
2. Consultez le panier, copiez la référence après confirmation de livraison et réessayez pour récupérer le panier.
3. Validez la commande. Les événements navigateur et serveur partagent une trace et conservent leurs références distinctes.
4. Actualisez les produits, chargez le profil et consultez la ressource indisponible pour voir respectivement un rejet de promesse, une panne réseau simulée et un avertissement HTTP 404.
5. Connectez-vous à `/admin` et recherchez la référence du panier. Explorez sa pile React, cochez les étapes du diagnostic et résolvez l’incident avec une note. Provoquez à nouveau la même erreur après la résolution et vérifiez la réouverture dans l’historique.
6. Recherchez la trace HTTP 500 pour comparer l’exception serveur à la réponse observée dans le navigateur.

## Exploitation

L’observatoire lit jusqu’à 2 000 événements récents. Les incidents modernes
conservent leur état tant qu’au moins une occurrence est présente. Les anciens
rapports dans la liste Redis `logs` sont lus à la demande et la liste reste
intacte. Les compteurs visibles dans les tableaux reflètent la sélection.
La fiche d’un incident moderne présente aussi son compteur cumulé tant que
l’incident reste dans la rétention.

`DEMO_MODE=false` désactive l’exception serveur de démonstration. Les événements
publics sont des données non authentifiées et leur source est fixée côté serveur.
Le service de santé expose uniquement l’état de l’application et du stockage.
Les limites de débit utilisent les adresses fournies par la plateforme sur
Vercel et l’adresse de la connexion directe en développement.

## Architecture et vocabulaire

```text
Boutique React ── SDK navigateur et breadcrumbs ── POST /api/log ──┐
                                                                 ├── Redis Upstash
GET /api/boom ── exception simulée et même identifiant de trace ────┘       │
                                                                     │
Console React /admin ── cookie de session ── fonctions Vercel ─────────┘
                                         └── alertes Discord facultatives
```

Un **événement** est un rapport pour une occurrence et possède une référence
`ERR-…`. Un **incident** regroupe les occurrences d’une même empreinte et
porte l’état de l’enquête. Une **trace** relie des événements d’une même
opération. Les **breadcrumbs** décrivent les actions récentes et fournissent
le contexte attaché au rapport. Une trace donne une piste à confirmer.

### Environnement

| Variable | Utilité |
| --- | --- |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | URL et jeton REST d’une même base. La paire `KV_REST_API_URL` et `KV_REST_API_TOKEN` complète a priorité si présente. |
| `ADMIN_KEY` | Clé requise pour ouvrir une session d’administration. |
| `SESSION_SECRET` | Secret de signature indépendant recommandé. Si absent, la signature utilise la clé administrateur. |
| `DEMO_MODE` | `false` désactive l’exception serveur. La valeur par défaut permet la présentation. |
| `DISCORD_WEBHOOK_URL`, `DISCORD_LEVELS` | Webhook facultatif et niveaux envoyés, par défaut `ERROR,CRITICAL`. |
| `ALERT_THRESHOLD`, `PUBLIC_APP_URL` | Seuil facultatif de récurrence, par défaut 10, et origine HTTPS de confiance pour les liens d’investigation. |

Dans Vercel, importer le dépôt avec le preset **Vite**, commande
`npm run build` et répertoire de sortie `dist`. Définir les variables
dans l’environnement du projet, puis vérifier `/api/health`, `/` et
l’accès direct à `/admin`. La session expire après huit heures. Le cookie
est HttpOnly, SameSite Strict et Secure sur les déploiements HTTPS.

### Vérifications locales

```sh
npm ci
npm test
npm run build
git diff --check
npx vercel dev
```

Le test d’intégration reproductible utilise Node 22 ou ultérieur,
`redis-server` sur le PATH et un Chromium compatible Playwright. Le binaire
Redis démarre sur un port local réservé pour le test, sans persistance.
Installer Playwright dans un dossier temporaire maintient le lockfile de
l’application intact.

```sh
test_deps="$(mktemp -d)"
npm install --prefix "$test_deps" playwright
"$test_deps/node_modules/.bin/playwright" install chromium
SENTINELLE_PLAYWRIGHT="$test_deps/node_modules/playwright/index.mjs" npm run test:integration
```

`SENTINELLE_REDIS` et `SENTINELLE_CHROMIUM` peuvent désigner des binaires
existants. `SENTINELLE_SCREENSHOTS` choisit le dossier des captures. Le banc
exécute le SDK Upstash contre un adaptateur REST local relié à un vrai Redis.
La vérification du service Upstash hébergé se fait séparément, avec une base
de test et `npx vercel dev`. Exécuter le parcours dans [DEMO.md](DEMO.md).

Pour vérifier la livraison Discord réelle, renseigner un webhook d’un canal
de test autorisé, provoquer un nouvel événement critique, puis vérifier le
message dans le canal et le statut **Transmise** dans **Alertes**.

### Confidentialité et limites

- Le navigateur collecte au maximum 24 actions nommées par l’application.
  Les données de formulaires, cookies et corps de requêtes ne font pas partie
  du modèle. Les chemins sont nettoyés avant envoi et le serveur filtre à
  nouveau les données. Le masquage de texte libre reste fondé sur des motifs
  connus. Garder les données sensibles hors des messages d’erreur.
- Les requêtes choisies de la boutique passent par `monitoredFetch()`.
  L’authentification, la santé, la lecture de la console et la collecte utilisent
  leurs transports directs. Les nouvelles requêtes métier à instrumenter
  doivent appeler explicitement ce wrapper.
- La console interroge le serveur périodiquement. Les traces sont recherchées
  dans la fenêtre conservée. L’état et l’historique d’un incident moderne
  quittent le stockage avec sa dernière occurrence.
- Les exports CSV et JSON résumés suivent les filtres. L’export JSON complet
  accepte jusqu’à 500 résultats, récupérés par lots de 40. En cas d’éviction
  pendant l’export, actualiser les résultats et relancer.

Les vérifications du dépôt et les limites du contrôle sont détaillées dans
[AUDIT.md](AUDIT.md).
