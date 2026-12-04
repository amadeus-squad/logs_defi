# Défi : un café, deux sucres, trois erreurs dans les logs

Vite + React (front + stockage `localStorage`) · fonctions serverless `api/` (optionnel pour `/api/boom` et alertes Discord).

## Déployer sur Vercel (sans base de données)
1. Pousser sur GitHub, puis Vercel → Add New Project → Import.
2. *(Optionnel)* Settings → Environment Variables : `DISCORD_WEBHOOK_URL` pour recevoir les alertes `ERROR`/`CRITICAL` sur Discord.
3. Déployer : aucune base de données ni variable Redis requise.

## Tester en local
`npm i` puis `npm run dev` (le stockage `localStorage` et `/admin` fonctionnent directement).  
Pour tester aussi `/api/boom` et `/api/log` en local : `npx vercel dev`.

## Démo
- `/` : trois boutons simulent erreur de rendu, erreur serveur 500 et promesse rejetée.
- `/admin` : affiche les logs enregistrés dans `localStorage` (design « catalogue d'incidents » : cartes + modale de détail, KPI, filtres et graphe par heure).
- `/admin?demo=1` : charge 72 erreurs fictives pour prévisualiser le dashboard.
