const rules = [
  {
    label: "Base de données", test: (e) => e.metadata.kind === "DatabaseError" || e.component === "db",
    cause: "La fonction a rencontré un échec lors de l’accès à sa base de données.",
    steps: ["Vérifier la disponibilité de Redis ou de la base.", "Contrôler la configuration de connexion et les identifiants côté serveur.", "Examiner les délais d’attente et les quotas du service.", "Comparer les rapports de la même trace."],
    fix: "Rétablir la connexion ou corriger la configuration, puis rejouer l’opération.",
  },
  {
    label: "HTTP 500", test: (e) => e.httpStatus >= 500,
    cause: "L’application a reçu une réponse d’échec du serveur. L’exception d’origine reste à confirmer.",
    steps: ["Ouvrir les journaux du serveur.", "Chercher les événements serveur associés à la trace.", "Contrôler les variables d’environnement et la connexion à la base.", "Examiner la gestion des exceptions de la fonction."],
    fix: "Corriger l’exception à l’origine de la réponse et vérifier le parcours complet.",
  },
  {
    label: "HTTP 404", test: (e) => e.httpStatus === 404,
    cause: "La route ou la ressource demandée est indisponible.",
    steps: ["Vérifier la route demandée.", "Contrôler la configuration du point d’accès.", "Valider l’identifiant de la ressource.", "Vérifier les réécritures du déploiement."],
    fix: "Rétablir le lien ou prévoir un parcours de remplacement pour une ressource archivée.",
  },
  {
    label: "Erreur réseau", test: (e) => e.metadata.kind === "NetworkError" || /échec réseau|réseau injoignable/i.test(e.message),
    cause: "La requête a échoué avant la réception d’une réponse HTTP.",
    steps: ["Vérifier la connectivité et la disponibilité du point d’accès.", "Examiner l’onglet Réseau du navigateur.", "Contrôler CORS si l’appel traverse une origine.", "Distinguer annulations, délais d’attente et pannes réseau."],
    fix: "Rétablir l’accès réseau et prévoir une nouvelle tentative pour une opération réessayable.",
  },
  {
    label: "Promesse rejetée", test: (e) => e.metadata.kind === "UnhandledRejection" || e.component === "promise",
    cause: "Une opération asynchrone a rejeté sa promesse sans gestionnaire d’erreur.",
    steps: ["Identifier l’opération asynchrone dans la pile.", "Vérifier l’utilisation de await.", "Examiner la propagation et les gestionnaires catch.", "Tester l’interface pendant un rejet."],
    fix: "Ajouter une gestion explicite du rejet et un état de récupération.",
  },
  {
    label: "TypeError", test: (e) => e.metadata.kind === "TypeError" || /cannot read|undefined|null/i.test(e.message),
    cause: "Le composant a pu lire une propriété sur une valeur absente ou d’un type inattendu.",
    steps: ["Vérifier les propriétés transmises au composant.", "Comparer les données reçues avec le contrat de l’API.", "Examiner l’état initial et les données durant le chargement.", "Tester le rendu lorsque la valeur manque."],
    fix: "Valider les données avant le rendu et prévoir un affichage conditionnel.",
  },
  {
    label: "ReferenceError", test: (e) => e.metadata.kind === "ReferenceError" || /ReferenceError|is not defined/i.test(e.message),
    cause: "Le code fait appel à une variable qui pourrait être absente de la portée courante.",
    steps: ["Vérifier les déclarations de variables.", "Contrôler les imports.", "Examiner la portée d’exécution.", "Vérifier l’ordre d’initialisation."],
    fix: "Déclarer ou importer la référence dans la portée où elle est utilisée.",
  },
];
const fallback = {
  label: "Erreur applicative", cause: "Les champs disponibles ne permettent pas d’identifier une cause précise.",
  steps: ["Rejouer l’opération dans un environnement de test.", "Examiner la pile et les actions précédentes.", "Comparer les événements de la trace."],
  fix: "Vérifier la cause sur un cas reproductible avant de modifier le code.",
};

export function diagnose(event) {
  const rule = rules.find((item) => item.test(event));
  return {
    ...(rule || fallback), uncertainty: rule ? "Hypothèse déduite des champs observés" : "Informations insuffisantes",
    evidence: [event.message, event.metadata.kind, event.metadata.endpoint, event.httpStatus && `HTTP ${event.httpStatus}`,
      event.traceId && `Trace ${event.traceId}`].filter(Boolean),
  };
}
