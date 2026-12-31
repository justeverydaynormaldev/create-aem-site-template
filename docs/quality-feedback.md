# Qualité continue G7-C — préparation mainteneur

Ce chantier fournit un reporter hors ligne pour les constats explicitement admissibles selon SF6.1a. Il ne remplace aucun quality gate et ne contient aucun adaptateur d’écriture GitHub.

## Politique

La politique versionnée est `scripts/quality-feedback-policy.json`. Elle est vide en production : aucun diagnostic actuel n’est transformé en advisory. Une règle synthétique peut être utilisée uniquement dans les fixtures/tests et doit déclarer exactement `ruleId`, `severity`, `blocking: false`, `tracking: issue`, une ressource canonique et une nature de constat.

Les erreurs obligatoires, informations, états deferred/not-applicable, règles inconnues et limitations non qualifiées sont refusés par défaut. Un rapport valide vide est un no-op.

## Fingerprint et cycle de vie

Le fingerprint v1 est le SHA-256 du tuple canonique `ruleId`, `canonicalResource`, `findingKind`. Il exclut date, SHA, run ID, chemin temporaire et message volatile. Les issues déjà gérées sont identifiées uniquement par la section machine versionnée et la marque dédiée.

Le planner simulé peut produire `create`, `reuse/no-op`, `update` limité à la section machine, `resolution-candidate`, `reopen` après absence observée, ou `triage-human`. Il exige une identité bot explicite et une recherche exhaustive simulée ; il ne ferme, ne merge, n’assigne et ne priorise rien.

## CI hors ligne

La capture auxiliaire mainteneur intercepte les rapports JSON des quatre validateurs du même run dans `runner.temp`, sans modifier les validateurs distribués. Son échec est détecté par le job `quality-feedback-readonly`, distinct du gate `foundation`. Ce job utilise `contents: read`, exécute les tests offline et le dry-run obligatoire. Il n'exécute aucun appel GitHub du reporter ; les actions natives de téléchargement d'artefact et l'installation verrouillée utilisent le réseau de CI.

Le dry-run refuse les entrées non autoritatives et ne recherche pas d'issues réelles. En présence d'un finding éligible, il s'arrête faute d'inventaire d'issues vérifié ; seule la politique de test contient une telle règle. La pagination et les cycles de vie sont exercés avec des données simulées, pas avec l'API GitHub. Le futur job live devra sérialiser le groupe `quality-feedback-main` sans annuler une exécution active et vérifier la fraîcheur sur main : ces garanties ne sont pas démontrées en CI par ce job read-only.

## Limites

Activation effective, mutation live, Auto-add Project #1 et comportement GITHUB_TOKEN restent NOT VERIFIED. Ils exigent une décision distincte du TSO. Les rapports actuels contenant des erreurs obligatoires ne deviennent pas des advisory. Les fixtures, simulations et reporter restent hors du tarball, du projet généré et des ZIP AEM.
