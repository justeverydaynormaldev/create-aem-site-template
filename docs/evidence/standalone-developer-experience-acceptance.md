# Standalone Developer Experience — Final Acceptance Review — ACCEPT

21 décembre 2026 · Issue #7 · G5 · TSO : ACCEPT

## Décision et périmètre

Le TSO accepte le résultat et les réserves/handoffs de la [Final Acceptance Review](https://github.com/justeverydaynormaldev/create-aem-site-template/issues/7#issuecomment-7921629652). Le Reference Project est prêt offline pour la Developer Experience autonome : outillage GitHub natif, CI, Dependabot, Issue Forms, PR template, release notes et documentation; instructions Copilot, agents et skills locaux facultatifs. Aucun workflow central, dépendance IA au build, publication, déploiement ou changement de gouvernance.

Cette acceptation porte sur le Reference Project existant, pas sur le produit généré qui reste à construire (#8). La consommation effective du tooling dans un repository généré reste une preuve G5 E2E obligatoire en #9; G4 et les conditions de stable ne sont pas réputés satisfaits.

## Livrables et preuves

| Work item | Intégration | Validation |
| --- | --- | --- |
| [#87 — Autonomous GitHub Tooling](https://github.com/justeverydaynormaldev/create-aem-site-template/issues/87) | [PR #89](https://github.com/justeverydaynormaldev/create-aem-site-template/pull/89), `6c46e21697d5455ea4c410b04c58089d9f9b8c0d` | CI #184 puis [#185](https://github.com/justeverydaynormaldev/create-aem-site-template/actions/runs/50848965033) PASS |
| [#88 — AI-ready Developer Experience](https://github.com/justeverydaynormaldev/create-aem-site-template/issues/88) | [PR #90](https://github.com/justeverydaynormaldev/create-aem-site-template/pull/90), `1fc6fd33e9835f36bfe265d09e888626dc65d5a3` | [CI #188](https://github.com/justeverydaynormaldev/create-aem-site-template/actions/runs/50856591143) puis [#189](https://github.com/justeverydaynormaldev/create-aem-site-template/actions/runs/50861662142) PASS |

Baseline technique acceptée : `1fc6fd33e9835f36bfe265d09e888626dc65d5a3`, tree `4323405a853983978168f312e0cad4cb69fbcf97` identique au head final et au checkout CI pré-merge. CI #189 : 20 étapes réussies, 3 tests Python, 437/437 tests Site Template, 37/37 tests Offline Lab, 12 validateurs FileVault, L1/L2 PASS, L3 simulation PASS. Build Adobe natif, parités des archives et filtres, 21 sources Theme (17 baseline + 4 fichiers AI explicitement allowlistés dans theme-sources.zip), rebuild autonome et personnalisation des tokens PASS. Manifestes, lockfiles, contrats, skin, catalogues et quality gates du mainteneur conservés.

Artefact CI 17464217219 : SHA-256 du ZIP Actions `18d5b5d6c2a07dee2337f245ee5b4e668238e3d166c2a9dc8c930a5399ac52da`; ZIP natif SHA-256 `21da7e5823a0652d36f918df3fbd0e9b20646f1cbad380771548764a47fc31fa`, provenance git-verified. Les deux digests désignent des objets différents; aucune reproductibilité binaire revendiquée.

## Validation indépendante et limites acceptées

Deux work items bornés délégués à GitHub Copilot Coding Agent, prise en charge et livrables confirmés. Revue indépendante : diff, YAML et commandes, tests ciblés et logs CI, intégrité pré/post-merge, remediation D3 (préservation des faits et réserves dans le README Theme), test de non-régression positif/négatif en copie isolée (Node 24; CI normative Node 22). Le blocage initial G5-B non démontré a été résolu par reprise sans contournement, et les auto-clôtures ont été corrigées avant DoD post-merge. #87/#88 sont clôturées après leur CI respective.

La copie externe G5-A a été testée par Copilot mais pas rejouée indépendamment en intégralité. L'invocation effective des agents/skills distribués n'a pas été testée; le ZIP n'a pas été téléchargé directement pour une seconde inspection indépendante (les contrôles CI établissent son contenu/parité). Aucun runner GitHub du projet généré, comportement runtime AEM ni usage réel des mécanismes distribués n'est revendiqué.

## Réserves et handoffs préservés

- #8 : initializer déterministe; préserver/copier les fichiers de tooling locaux, remapping identité et qualification path/glob avec identité variable. Aucun développement #8 amorcé.
- #9 : validation E2E en repository généré propre, consommation GitHub native effective (CI/config/Dependabot/forms), profils, build autonome, personnalisation, packaging, G5/G6 et gates existants. Pas de réduction du scope.
- #6 : G4 runtime, qualification sécurité préalable au proxy/live (D3 ADAPT : Site Theme Builder 6.0.1, risques TLS désactivé, binding loopback non explicite et transfert des requêtes non substituées; non testés par exposition réseau). Build/watch Vite offline uniquement; pas d'activation proxy/live; import, Author/Publish et round-trip sur environnement autorisé. G4 reste bloquant pour la stable.
- #10 : Public Readiness, licence, sécurité, trois advisories modérées héritées, release/distribution sur approbation explicite. Aucun changement de visibilité, publication, release, déploiement AEM.

Les issues #4/#5 et #87/#88 sont clôturées. #7 sera clôturée après intégration et vérification CI du closeout documentaire. #8/#9/#10/#6 restent ouvertes; aucune nouvelle initiative n'est lancée.
