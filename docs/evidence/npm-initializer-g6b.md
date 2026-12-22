# G6-B — Identity & Standalone Project Contract

> Note d’acceptation locale. Les preuves exécutées, leurs commits et les limites non vérifiées sont distingués explicitement.

## Périmètre livré

G6-B remappe une copie isolée après sélection G6-A. Les identités template/tenant,
la metadata npm/POM/Theme, les quatre roots, les locators XML/JSON classifiés, les
slugs, le filtre FileVault, les lockfiles roots et les attentes build/report sont
traités sans remplacement global ni moteur JCR.

## Diagnostic du blocage initial

Une ébauche retirée réécrivait les clés `templateId` génériques. Cela pouvait
transformer `showcase.pages[].templateId` (`content-page`, `article-page`) en
identité template. Le remapping final corrige uniquement le locator
`manifests/site-foundation.json#/identity/templateId` et les références classifiées
par `buildReferenceInventory`.

## Preuves exécutées sur le head `ea71aedff036a57c0d00c95d27f8106907e45647`

- Changements fonctionnels : `6f3db6b` (`Harden identity remapping and preflight`).
  Le head `ea71aed` ajoute l’exécution des suites standalone dans le test alpha/bravo.
- Node `v22.23.5`; suite mainteneur par `node scripts/run-project-tests.mjs` :
  **451/451 PASS, 0 échec, 0 skip**, au head indiqué.
- Validation directe par `node scripts/validation/static.mjs`,
  `node scripts/validation/contracts.mjs`,
  `node scripts/validation/reference-inventory.mjs` et
  `node scripts/validation/provisioning-simulation.mjs` : L1, L2, inventaire et
  L3 PASS; source sans issue, 3 850 nodes, 5 binaires, 3 014 références;
  tenants simulés `alpha` et `bravo`.
- Tests identity ciblés :
  `node --test --test-name-pattern='identity remapping|XML locator|FR-only|distribution build selection|distribution openItem mismatch' tests/site/identity-remapping.test.mjs tests/site/profile-materialization.test.mjs`
  : **7/7 PASS, 0 skip**. Les deux projets matérialisés sont FR-only Essential
  avec `tenantId=alpha` et bilingue FR Starter avec `tenantId=bravo`; chacun passe
  `validateDistributionProject` (L1–L3) et le runner common + distribution
  (`node scripts/run-project-tests.mjs`, statut 0; 7 fichiers de tests retenus).
  Une paire L3 explicite contenant le tenant source est rejetée (INV-02).
- Les deux distributions vérifient les lockfiles : seules les métadonnées root
  changent; les entrées de dépendances restent identiques. Le test distinctif
  vérifie aussi les lockfiles de l’identité `corporate-starter/client-b`.
- Les régressions de fermeture couvrent le refus de la source et de son alias
  realpath avant écriture, le `contentMode`, les collisions physiques roots/slugs,
  cardinalité/chemins/digests binaires dans les deux sens, l’ordinal XML avec deux
  locators identiques en quotes mixtes, et les incohérences template/tenant avant
  staging. La source reste inchangée après refus.
- `.github/workflows/ci.yml` retrouve le nom d’artefact de `main`,
  `reference-site-native-slice`; le workflow produit conserve
  `aem-site-template-native-slice`.
- `npm ci` à la racine `reference-project` a installé 53 paquets avec Node
  `v22.23.5` / npm `10.9.9`; l’audit des dépendances verrouillées a rapporté
  zéro vulnérabilité. Cet audit ne valide pas la sécurité du CLI npm lui-même.

## Limites et éléments non revendiqués

Le npm `10.9.4` n’était pas disponible dans l’environnement; le npm `10.9.9`
disponible ne correspond pas à la baseline du dépôt (`10.9.4`). Aucun changement
de baseline n’a été fait.

Correction de l’évaluation advisory précédente : GitHub marque GHSA-3966-f6p6-2qr9
(CVE-2026-0775) comme **withdrawn** depuis le 6 février 2026, car il duplique
GHSA-34x7-hfp2-rc4v et précise que npm CLI n’est pas le produit affecté. La version
npm 10.9.4 a dans son lock upstream `tar` 6.2.1 et `pacote` 19.0.1. Cette version
de `tar` précède la correction 7.5.7 du problème distinct de hardlink, mais le
code `pacote` v19.0.1 utilisé par npm ignore les entrées dont le type finit par
`Link` lors de l’extraction. Cela limite l’applicabilité de ce chemin précis; ce
n’est pas une preuve d’absence de vulnérabilité pour tout npm ni pour les autres
usages ou advisories de `tar`. L’outil GitHub Advisory Database a encore retourné
l’advisory npm dupliqué comme vulnérabilité; la note suit l’état de la fiche
GitHub actuelle et conserve explicitement la réserve transitive `tar`.

Sans le npm exact demandé, les gates npm du profil externe — `test:profile-proof`,
`npm ci --prefix theme`, typecheck/build Theme, Lab, build natif Adobe, validateurs
FileVault, ZIP et vérification du rapport — ne sont pas revendiqués sur ce head.
Les tests Node directs et validateurs source restent exécutables sans changer de
baseline. Le test des neuf profils G6-A vérifie maintenant le préflight de
sélection et le fallback d’identité artifact avant remapping, mais ne remplace
pas l’exécution du profil externe complet.

Aucun résultat de build ou hash ZIP antérieur au head indiqué n’est présenté
comme preuve de ce head. Aucune CI GitHub post-head, runtime AEM, publication,
release, déploiement, merge ou reproductibilité binaire ZIP n’est revendiquée.
La CI mainteneur de la PR reste non approuvée; aucune approbation n’a été sollicitée.
