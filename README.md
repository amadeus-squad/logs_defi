# Défi : un café, deux sucres, trois erreurs dans les logs

Vite + React (front) · fonctions serverless `api/` · Upstash Redis (stockage).

## Déployer
1. Pousser sur GitHub, puis Vercel → Add New Project → Import.
2. Onglet Storage/Marketplace → Upstash Redis (plan gratuit) → Connect.
3. Settings → Environment Variables : `ADMIN_KEY` (mot de passe), `DISCORD_WEBHOOK_URL` (optionnel).
4. Redéployer.

## Tester en local
`npm i` puis `npx vercel dev` (les fonctions /api ne tournent pas avec `npm run dev`).

## Démo
- `/` : trois boutons simulent erreur de rendu, erreur serveur 500 et promesse rejetée.
- `/admin` : mot de passe, filtres, regroupement, graphe par heure, détail et export.
