# Qualité continue G7-C — préparation mainteneur

Ce chantier fournit un reporter hors ligne pour les constats explicitement admissibles selon SF6.1a. Il ne remplace aucun quality gate et ne contient aucun adaptateur d’écriture GitHub.

## Politique

La politique versionnée est `scripts/quality-feedback-policy.json`. Elle est vide en production : aucun diagnostic actuel n’est transformé en advisory. Une règle synthétique peut être utilisée uniquement dans les fixtures/tests et doit déclarer exactement `ruleId`, `severity`, `blocking: false`, `tracking: issue`, une ressource canonique et une nature de constat.

Les erreurs obligatoires, informations, états deferred/not-applicable, règles inconnues et limitations non qualifiées sont refusés par défaut. Un rapport valide vide est un no-op.

## Fingerprint et cycle de vie

Le fingerprint v1 est le SHA-256 du tuple canonique `ruleId`, `canonicalResource`, `findingKind`. Il exclut date, SHA, run ID, chemin temporaire et message volatile. Les issues déjà gérées sont identifiées uniquement par la section machine versionnée et la marque dédiée.

Le planner peut produire `create`, `reuse/no-op`, `update` limité à la section machine, `resolution-candidate`, `reopen` après absence observée, ou `triage-human`. Il ne ferme, ne merge, n’assigne et ne priorise rien.

## CI hors ligne

Le job `quality-feedback-readonly` utilise `contents: read`, capture les quatre diagnostics du même run dans `runner.temp`, exécute les tests offline et le dry-run obligatoire. Aucun `GITHUB_TOKEN`, `issues: write`, `pull_request_target`, `workflow_run` ou appel réseau n’est utilisé. La sérialisation future proposée utilise le groupe stable `quality-feedback-main`, sans annulation d’un run en cours.

## Limites

Activation effective, mutation live, Auto-add Project #1 et comportement GITHUB_TOKEN restent NOT VERIFIED. Ils exigent une décision distincte du TSO. Les rapports actuels contenant des erreurs obligatoires ne deviennent pas des advisory. Les fixtures, simulations et reporter restent hors du tarball, du projet généré et des ZIP AEM.
