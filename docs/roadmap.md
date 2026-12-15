# Roadmap

Les Issues et Milestones GitHub sont le backlog opérationnel; ce document décrit les jalons. Voir [D6 — Offline-first](adr/0002-offline-first-validation.md) et [D7 — NPM Project Initializer](adr/0003-npm-initializer.md).

| Jalon | Scope | Critère de sortie |
| --- | --- | --- |
| v0.0.1 — Repository Foundation | Vision, gouvernance, CI minimale, backlog | Configuration vérifiée, limites du plan documentées |
| v0.1.0-beta.1 — Beta (cible de prerelease) | Reference Project, tooling, initializer npm et validation offline | G1/G2/G3/G5/G6 verts; audit licence, historique, secrets et redistribution; hypothèses runtime documentées; approbation explicite de visibilité publique et release |
| v0.1.0 — MVP stable | Runtime AEM, feedback bêta, corrections | G4 validé pour le scope revendiqué, écarts bloquants résolus, régressions et approbation de release |
| Après MVP | Variants, thèmes mutualisés, extensions de distribution CLI, exploration Design-to-Theme / Figma | Décisions fondées sur les besoins et POC; aucun impact sur les gates MVP |

Ordre : fondations GitHub (#1) → conception (#2) → Site Foundation (#3) → Theme Foundation (#4) → build/packaging (#5) → tooling autonome (#7) → générateur (#8) → CI end-to-end (#9) → revue readiness et bêta (#10) → validation runtime (#6) → feedback/corrections → release stable (#10).

Le pivot d'identité et de technologie de génération est suivi dans [#20](https://github.com/justeverydaynormaldev/aem-site-template-archetype/issues/20), en parallèle des fondations #3–#7 et avant l'implémentation de #8. La commande npm cible et le packaging local de l'initializer font partie du MVP; la publication au registre reste soumise à une décision et une autorisation explicites, distinctes de la release GitHub.

Les tests offline sont intégrés au fil de l'implémentation. #6 n'est pas un prérequis de #8. Les POC migration, routing et MSM conservent leur statut non démontré. Le milestone GitHub v0.1.0 reste le jalon global jusqu'à éventuelle séparation native de la bêta; aucune date ni release implicite.

Extension post-MVP : explorer le projet compagnon autonome [Design-to-Theme](vision.md#extension-de-vision--design-to-theme-post-mvp). Séquence indicative : contrat commun et fixtures → compilateur déterministe offline → générateur de Design Kit et export Figma → validation visuelle et runtime → intégration optionnelle à l'initializer et au projet généré. Aucun milestone, date, dépendance MVP ou création de repository n'est implicitement autorisé.
