# Démonstration de Sentinelle · 4 minutes

## Préparation

Ouvrir la boutique et la console dans deux onglets du même navigateur. Se
connecter dans la console, vérifier l’état du stockage et activer la
surveillance en direct. Utiliser une base dédiée au jury pour que les
occurrences et statuts des essais précédents restent identifiables. Lancer une
fois le parcours avant la présentation pour vérifier les accès.

## 0:00–0:35 · Une commande ordinaire

Laisser **Mode simulation** désactivé. Ajouter un sac et une gourde. Ouvrir
**Consulter mon panier**, augmenter une quantité, vérifier le total puis
valider la commande. Montrer la confirmation. Ajouter à nouveau un article
pour préparer le panier du scénario suivant.

## 0:35–1:15 · Détecter et récupérer

Activer **Mode simulation**, puis ouvrir **Consulter mon panier**. Le rendu du
panier échoue, tandis que le catalogue reste accessible. Attendre **Rapport
transmis**, copier la référence et cliquer sur **Réessayer**. Montrer que le
panier est de nouveau utilisable et qu’il contient toujours l’article.

## 1:15–2:00 · Comprendre

Dans la console, coller la référence dans la recherche globale. Ouvrir
l’occurrence exacte, marquée **Critique**. Afficher **Stack trace**, puis la
pile des composants React. Dans **Chronologie**, repérer l’ajout au panier,
l’ouverture et la récupération. Dans **Diagnostic**, lire la cause probable
et cocher la vérification des propriétés. Cliquer sur **Enquêter** avec une note.

## 2:00–2:45 · Corréler

Revenir à la boutique et cliquer sur **Valider ma commande** avec la simulation
active. Attendre le rapport navigateur, ouvrir sa référence dans la console
et afficher **Requêtes** puis **Chronologie**. Montrer les deux références
distinctes sous la même trace. L’exception serveur est une piste d’origine.
La réponse HTTP 500 côté navigateur est la conséquence observée.

## 2:45–4:00 · Résoudre et vérifier

Rouvrir l’incident du panier, saisir une note et cliquer sur **Marquer comme
résolu**. Expliquer qu’un changement de statut dans la console enregistre
l’état de l’enquête, tandis que la correction du code se fait séparément.

Revenir dans la boutique, ouvrir à nouveau **Consulter mon panier** avec la
simulation active et attendre la transmission. Revenir dans la console. Après
le prochain relevé, montrer le compteur d’événements, l’incident **Réouvert**
et son historique. Le nouvel événement porte sa propre référence et rejoint
le même incident.

Si la surveillance est en pause, utiliser **Actualiser**. Si un rapport ne se
transmet pas, montrer l’état réel et utiliser **Renvoyer le rapport** une fois
le stockage revenu.
