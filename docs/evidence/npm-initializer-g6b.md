# G6-B — Identity & Standalone Project Contract

> Note d’acceptation locale. Ce document distingue les preuves exécutées des validations non réalisées.

## Périmètre livré

G6-B remappe une copie isolée après sélection G6-A. Les identités template/tenant,
la metadata npm/POM/Theme, les quatre roots, les locators XML/JSON classifiés, les
slugs, le filtre FileVault, les lockfiles roots et les attentes build/report sont
traités sans remplacement global ni moteur JCR.

## Diagnostic du blocage initial

Une ébauche retirée réécrivait les clés `templateId` génériques. Cela pouvait
transformer `showcase.pages[].templateId` (`content-page`, `article-page`) en
identité template. Le remmapping final corrige uniquement le locator
`manifests/site-foundation.json#/identity/templateId` et les références classifiées
par `buildReferenceInventory`.

## Preuves ciblées

- Tests identity/provenance : ciblés et exécutés localement.
- Suite mainteneur complète : 448/448 PASS sur le head de remediation.
- 23 tests G6-A/L3 ciblés : exécutés localement avant le lot de review.
- Distribution FR-only Essential et bilingue FR Starter : nouveaux tests ciblés.
- Build externe non-default : Template `corporate-starter`, tenant `client-b`,
  npm scoped `@example/corporate-starter`, version `2.3.4`, groupId Maven
  `local.corporate-starter`, FR default, slugs `depart/bienvenue`.
- FR-only Essential réel : `essential-fr-template`, tenant
  `essential-fr-client`, ZIP `53da153c5982a9977b0ad9242577b84067f1060bf93e11d8d5f019f14924e2a2`,
  22/22 tests distribution.
- Bilingue FR Starter réel : `bilingual-fr-template`, tenant
  `bilingual-fr-client`, ZIP   `ac1ee71886c7963d1656774226106b16f79a76b21bc61c9a1ab9dcb240c056ec`,
  22/22 tests distribution.
- Adobe builder, Theme, 12 validateurs FileVault, ZIP et vérificateur : PASS localement.
- Provenance externe : `declared-not-verified`; aucun SHA du checkout parent.
- Node local observé : `v24.22.1`, npm `11.19.1`, Java `17.0.21.1`,
  Maven `3.10.2`, builder Adobe `2.3.2`, FileVault `1.4.0`.

## Limitations

Aucune preuve runtime AEM, CI post-merge, release, publication npm, tarball,
déploiement ou reproductibilité binaire ZIP n’est revendiquée. La matrice
complète G6-B doit rester validée sur le head final et sur CI après approbation
humaine. Le workflow mainteneur n’est pas déclenché automatiquement.
