# Roadmap

Les Issues et Milestones GitHub constituent le backlog opérationnel; ce document décrit les jalons et leur séquencement. Product Rebaseline approuvée le 19 décembre 2026. Voir [Vision](vision.md), [D6 — Offline-first](adr/0002-offline-first-validation.md) et [D7 — NPM Project Initializer](adr/0003-npm-initializer.md).

| Jalon | Scope | Critère de sortie |
| --- | --- | --- |
| v0.0.1 — Repository Foundation | Vision, gouvernance, CI minimale, backlog | Configuration vérifiée, limites du plan documentées; acquis historiques préservés |
| Offline E2E (checkpoint interne) | Projet autonome généré, personnalisé, buildé et packagé | Scénario représentatif réussi, preuves reproductibles; aucun runtime AEM revendiqué |
| Public Readiness | Couverture offline du MVP, audit et expérience publique | G1/G2/G3/G5/G6 verts; revue et approbation explicite avant changement de visibilité |
| v0.1.0-beta.1 — Prototype bêta | Prototype validé offline, repository public après approbation | Prerelease GitHub autorisée distinctement, limites runtime explicites |
| v0.1.0 — Prototype stable | Runtime AEM, feedback bêta, corrections | G4 validé sur scope revendiqué, écarts bloquants résolus, régressions et approbation de release |
| Après MVP | Variants, thèmes mutualisés, extensions de distribution CLI, exploration Design-to-Theme / Figma | Décisions fondées sur besoins et POC; aucun impact sur les gates MVP |

Stable désigne le prototype fonctionnel dans son périmètre validé; ni Production-ready, ni certification Adobe, ni engagement de support. Ne pas annoncer comme démontrées les capacités conditionnelles.

## Convergence incrémentale

Les acquis techniques et décisions D1–D7/SF1–SF6 sont la base; refactorer et retirer les vestiges au fil des increments, sans protéger artificiellement les fichiers, tests ou mécanismes devenus inutiles. Toute modification de contrat approuvé requiert arbitrage explicite. Pas de nouveau backlog ni de phases artificielles.

| Ordre | Issues existantes | Résultat attendu |
| --- | --- | --- |
| Baseline Alignment | #20; évaluation proportionnée #51 | Vision, roadmap et backlog alignés; renommage effectué; finaliser l'alignement des références et l'acceptation. Aucun mode autonome activé implicitement. |
| Site Foundation Completion | #3 | Acceptation source-level approuvée le 19 décembre 2026 ([preuves](evidence/site-foundation-source-acceptance.md)); clôture effective après merge/CI du closeout et fermeture #3. G1 package-level reste à valider #5/#9. |
| Theme & Packaging Vertical Slice | #4 + #5 | [Plan approuvé](theme-packaging-implementation-plan.md) : skin et Lab représentatifs reliés tôt au build Adobe natif; couverture approuvée, accessibilité, responsive et Vite watch/build maintenus; activation Live Development natif différée selon D3 ADAPT (#82), avec gate sécurité préalable en #6; Reference Project validé offline; [Final Acceptance Review — ACCEPT](evidence/theme-packaging-batch-c-acceptance.md#final-acceptance-review--accept-21-décembre-2026) du 21 décembre 2026, clôture après vérification du closeout intégré. |
| Standalone Developer Experience | #7 | [Final Acceptance Review — ACCEPT](evidence/standalone-developer-experience-acceptance.md) du 21 décembre 2026 : Reference Project offline autonome, GitHub native tooling et Copilot facultatif (#87/#88). Clôture après vérification de l'intégration du closeout. Consommation effective du projet généré à valider dans #9; handoffs #6/#8/#9/#10 préservés. |
| NPM Initializer | #8 | [Final Acceptance Review — ACCEPT](evidence/npm-initializer-g6d.md) du 22 décembre 2026 : CLI déterministe autonome, modes interactif/non interactif communs, tarball local offline, neuf profils / trois rejets, deux projets remappés réellement générés et builds natifs représentatifs. G6-A à G6-D intégrés et validés; clôture après vérification du closeout. [Plan G6 approuvé](npm-initializer-implementation-plan.md); matrice L5 complète et consommation GitHub réelle réservées à #9. |
| Offline E2E Validation | #9 | Premier résultat fonctionnel et élargissement aux profils approuvés; réexécution des gates offline. |
| Public Readiness et bêta | #10 | Audit, approbations séparées, passage public vérifié avant runtime AEM, prerelease autorisée. |
| Runtime, feedback et stable | #6 puis #10 | Runtime autorisé, validation G4, corrections et release prototype stable après accord. |

Le pivot #20 conserve le repository, l'historique légitime, les Issues, PR, milestones et Project. Renommage du repository existant effectué après persistance de la baseline; finaliser l'alignement des références actives et vérifier la CI avant acceptation de #20. L'évaluation #51 vise à réduire la friction de delivery par un mode AUTONOMOUS_PHASE borné, review, CI et Exit Review, avec fallback manuel. Aucune modification de gouvernance ni orchestration centralisée sans décision distincte; ne pas en faire un prérequis technique du runtime ou du produit.

### Premier scénario Offline E2E

Lancer le package npm local issu de `npm pack` avec une identité valide et le profil Starter bilingue EN/FR de référence; générer dans un dossier externe; modifier les tokens et observer le Lab; installer les dépendances, exécuter les tests, builder via les outils Adobe et obtenir le ZIP Site Template validé ainsi que les sources du thème autonomes. Rejouer en environnement propre et comparer les fichiers sources et résultats (la reproductibilité binaire du ZIP reste à démontrer séparément). Refuser les paramètres invalides et l'écrasement; vérifier absence de dépendance au repo parent. Ce checkpoint ne réduit pas le scope approuvé : élargir aux profils supportés, couvrir les gates G1/G2/G3/G5/G6 avant la bêta. Aucun check live public bloquant ni preuve de runtime implicite.

## Public Readiness Gate — #10

Avant exposition publique : vérifier qualité et cohérence du produit et des documents (README utile, démarrage reproductible, limites explicites, documentation francophone adaptée à l'audience), inventaire des vestiges actifs et suppression justifiée. Auditer le contenu courant et l'historique, branches/tags, Issues/PR/commentaires, logs Actions et artefacts; confidentialité des informations personnelles/professionnelles et des référentiels privés; secrets et permissions. Décider licence et contrôler droits/notices des dépendances, assets, fixtures et contenu distribué. Si un risque d'exposition subsiste, suspendre; traiter les secrets, et ne réécrire l'historique que si nécessaire après approbation explicite et plan de vérification. Aucun nettoyage cosmétique destructif de l'historique.

Review humaine et autorisation explicite distincte du passage public, puis vérifier visibilité, protections et Rulesets effectivement enforced, CI/reviews, sécurité, permissions, Project et intégrations selon capacités réelles. Le repository public ne doit pas dépendre de référentiels privés. Le passage public précède #6; aucune release GitHub, publication npm ou opération AEM n'est autorisée implicitement. Le choix de licence, le nom npm disponible, la distribution et l'accès AEM restent à confirmer.

## Limites et backlog

G4 n'est pas un prérequis de #8; G1 source-level n'est pas G1 complet. Les POC migration, routing et MSM restent non démontrés. Le milestone GitHub v0.1.0 reste le jalon global jusqu'à décision sur une séparation native; aucune date ni release implicite.

Extension post-MVP : explorer le projet compagnon autonome [Design-to-Theme](vision.md#extension-de-vision--design-to-theme-post-mvp). Séquence indicative : contrat commun et fixtures → compilateur déterministe offline → générateur de Design Kit et export Figma → validation visuelle et runtime → intégration optionnelle à l'initializer et au projet généré. Aucun milestone, date, dépendance MVP ou création de repository n'est implicitement autorisé.
