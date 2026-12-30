# Plan de validation E2E hors ligne — G7

**Statut du plan : APPROVED — 22 décembre 2026.** Cette approbation autorise la préparation séquencée de G7; elle ne vaut ni acceptation des résultats, ni autorisation de merge ou de clôture.

## Décisions et portée

- Plan G7 proposé dans [l’issue #9](https://github.com/justeverydaynormaldev/create-aem-site-template/issues/9#issuecomment-7965151695), approuvé par le TSO dans [la décision du 22 décembre](https://github.com/justeverydaynormaldev/create-aem-site-template/issues/9#issuecomment-7965543261).
- G7-A a fait l’objet d’une Exit Review dans [l’issue #101](https://github.com/justeverydaynormaldev/create-aem-site-template/issues/101#issuecomment-8208536400), puis d’une décision **ADAPT approuvée** qui autorise seulement les remédiations DX-01, DX-02, DX-03, DX-05 et DX-07 : [décision TSO](https://github.com/justeverydaynormaldev/create-aem-site-template/issues/101#issuecomment-8209028522). Le suivi de ces remédiations est [l’issue #106](https://github.com/justeverydaynormaldev/create-aem-site-template/issues/106).
- La séquence reste G7-A, puis G7-B, puis G7-C. G7-B et G7-C ne sont pas amorcés par ce plan ni par la remédiation G7-A.
- Les issues #6 (runtime AEM) et #10 (sécurité, audit et distribution) gardent leurs périmètres distincts. Pas de publication npm, release, tag, déploiement AEM, changement de visibilité/protection, ni création de dépôt distant sans accord explicite séparé.

## G7-A — parcours consommateur représentatif

Depuis un tarball local épinglé, générer hors du dépôt parent un projet Starter bilingue EN/FR, sans Showcase, avec langue par défaut française, identité template et tenant différentes, puis vérifier l’indépendance du projet généré. Suivre son README et ses commandes réelles : installations verrouillées, validations, tests applicables, build Theme, Lab/watch, personnalisation de tokens et package natif avec rapport vérifié. Comparer replay, chemins, octets et modes avec les mécanismes existants; ne pas promettre une identité binaire des archives ou ZIP.

Les preuves doivent réutiliser `initializer/scripts/g6d-acceptance.mjs`, `reference-project/tests/profile-build.mjs`, les tests existants et Foundation CI. Inclure la provenance, les locks inchangés après génération/build, le rapport natif et ses 12 validateurs FileVault. Le Lab et les fixtures servent uniquement aux vérifications offline; ils ne prouvent ni rendu ni comportement runtime AEM. Recueillir également un retour humain sur la découvrabilité et la clarté du parcours avant l’acceptation.

Un éventuel dépôt GitHub consommateur et ses vérifications natives nécessitent un accord distinct; aucun dépôt distant n’est créé dans ce plan.

## G7-B — matrice de profils et preuves intégrées (en attente)

Après G7-A, étendre les harness existants à neuf générations depuis tarball : EN, FR et EN/FR pour Essential, Starter et Starter avec Showcase, plus trois rejets Essential avec Showcase avant écriture. Pour chaque génération, relever le graphe sélectionné, l’identité/langue/slugs et scopes, L1/L2/inventaire/L3, tests applicables, validations navigateur offline, Theme typecheck/build, package natif/rapport, parité d’archive, locks, autonomie du Theme et provenance. Les non-applicables sont explicités; une validation manquante ne devient pas un succès.

Conserver les tests négatifs et contrats existants. Réutiliser Foundation CI sans nouveau workflow, changement de timeout, sharding ou relâchement de gate; toute évolution de configuration nécessiterait une décision distincte.

## G7-C — reporter de qualité SF6.1a (en attente)

Un éventuel reporter est réservé au dépôt mainteneur et aux constats explicitement admissibles (règle/sévérité, `blocking: false`, suivi par issue). Les erreurs obligatoires, règles différées/non applicables, informations et constats inconnus sont exclus; aucun gate ni code de sortie n’est affaibli. Toute implémentation future devra s’exécuter séparément sur une branche de confiance, avec permissions minimales `issues: write`, sans écriture depuis une PR non fiable. Rapports validés/nettoyés, fingerprint stable, sérialisation des exécutions concurrentes, déduplication et actualisation seulement si utile; signaler une résolution candidate et définir explicitement la réapparition, sans fermeture automatique. Les erreurs du reporter restent visibles séparément et ne masquent pas les résultats de validation. Tester permissions, données invalides, absence de spam et exclusion du tarball/package AEM; préserver le triage et la décision humains.

## Handoffs et limites conservés

- **DX-04 — maturité visuelle :** handoff au Product Reassessment post-v0.1.0. Le Lab offline ne remplace pas l’évaluation d’un Starter représentatif; aucun redesign visuel ni copie de références Adobe n’est inclus ici.
- **DX-06 — contrat SF6.2 et contenu éditorial personnalisé :** handoff au Product Reassessment post-v0.1.0. Ne pas assouplir les contrats existants ni prétendre que la personnalisation éditoriale générale est validée.
- L’approbation du plan et les simulations source-level ne certifient pas le runtime AEM, l’authoring, le déploiement ou la publication. Les références Adobe servent à vérifier les contrats retenus; le CI ne dépend pas de leur disponibilité.
- La validation finale G7 exige le parcours représentatif, les neuf générations et trois rejets de G7-B, les preuves intégrées G1/G2/G3/G5/G6, la consommation GitHub native autorisée séparément, la vérification du reporter et du replay, ainsi que la CI avant/après intégration. Tout gate obligatoire manquant ou échec empêche l’acceptation. Une revue indépendante et la décision du TSO précèdent toute intégration ou clôture de #9; aucune intégration n’est autorisée par ce document.
