# Roadmap

Les Issues et Milestones GitHub sont le backlog opérationnel; ce document décrit les jalons. Voir [D6 — Offline-first](adr/0002-offline-first-validation.md).

| Jalon | Scope | Critère de sortie |
| --- | --- | --- |
| v0.0.1 — Repository Foundation | Vision, gouvernance, CI minimale, backlog | Configuration vérifiée, limites du plan documentées |
| v0.1.0-beta.1 — Beta (cible de prerelease) | Reference Project, tooling, générateur, validation offline | G1/G2/G3/G5/G6 verts; audit licence, historique, secrets et redistribution; hypothèses runtime documentées; approbation explicite de visibilité publique et release |
| v0.1.0 — MVP stable | Runtime AEM, feedback bêta, corrections | G4 validé pour le scope revendiqué, écarts bloquants résolus, régressions et approbation de release |
| Après MVP | Variants, thèmes mutualisés, distribution CLI | Décisions fondées sur les besoins et POC |

Ordre : fondations GitHub (#1) → conception (#2) → Site Foundation (#3) → Theme Foundation (#4) → build/packaging (#5) → tooling autonome (#7) → générateur (#8) → CI end-to-end (#9) → revue readiness et bêta (#10) → validation runtime (#6) → feedback/corrections → release stable (#10).

Les tests offline sont intégrés au fil de l'implémentation. #6 n'est pas un prérequis de #8. Les POC migration, routing et MSM conservent leur statut non démontré. Le milestone GitHub v0.1.0 reste le jalon global jusqu'à éventuelle séparation native de la bêta; aucune date ni release implicite.
