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

## Preuves

- Changements d’identité/remapping : `6f3db6b` (`Harden identity remapping and preflight`),
  suites standalone alpha/bravo : `ea71aed`, compatibilité G6-A restaurée :
  `e5e34c2c99d709f8969a3b8fa7204a6e9f735e08`.
- Node `v22.23.5`; suite mainteneur par `node scripts/run-project-tests.mjs` :
  **451/451 PASS, 0 échec, 0 skip** sur le head antérieur
  `01c02fd44d178630934e19011f927e0d7803cc37`; cette suite n’a pas été répétée
  après la correction de compatibilité G6-A.
- Validation directe par `node scripts/validation/static.mjs`,
  `node scripts/validation/contracts.mjs`,
  `node scripts/validation/reference-inventory.mjs` et
  `node scripts/validation/provisioning-simulation.mjs` : L1, L2, inventaire et
  L3 PASS; source sans issue, 3 850 nodes, 5 binaires, 3 014 références;
  tenants simulés `alpha` et `bravo`, au head `01c02fd44d178630934e19011f927e0d7803cc37`.
- Tests identity ciblés :
  `node --test --test-name-pattern='identity remapping|XML locator|FR-only|distribution build selection|distribution openItem mismatch' tests/site/identity-remapping.test.mjs tests/site/profile-materialization.test.mjs`
  : **7/7 PASS, 0 skip** sur le head `01c02fd44d178630934e19011f927e0d7803cc37`.
  Les deux projets matérialisés sont FR-only Essential
  avec `tenantId=alpha` et bilingue FR Starter avec `tenantId=bravo`; chacun passe
  `validateDistributionProject` (L1–L3) et le runner common + distribution
  (`node scripts/run-project-tests.mjs`, statut 0; 7 fichiers de tests retenus).
  Une paire L3 explicite contenant le tenant source est rejetée (INV-02).
- Les deux distributions vérifient les lockfiles : seules les métadonnées root
  changent; les entrées de dépendances restent identiques. Le test distinctif
  vérifie aussi les lockfiles de l’identité `corporate-starter/client-b`.
- Compatibilité G6-A sur le head `e5e34c2c99d709f8969a3b8fa7204a6e9f735e08` :
  vérification directe Node de neuf configurations de sélection synthétiques,
  identité de package absente, résolution de profil et fallback du nom d’artefact :
  PASS; champs partiels et identités différentes : rejetés. Les assertions ont
  également été ajoutées au test des neuf profils matériellement sélectionnés.
  Le lancement de ce test s’est arrêté au chargement du module (`saxes` absent de
  `reference-project/node_modules`); il n’est donc pas compté comme exécuté.
- Les régressions de fermeture couvrent le refus de la source et de son alias
  realpath avant écriture, le `contentMode`, les collisions physiques roots/slugs,
  cardinalité/chemins/digests binaires dans les deux sens, l’ordinal XML avec deux
  locators identiques en quotes mixtes, et les incohérences template/tenant avant
  staging. La source reste inchangée après refus.
- `.github/workflows/ci.yml` retrouve le nom d’artefact de `main`,
  `reference-site-native-slice`; le workflow produit conserve
  `aem-site-template-native-slice`.
- Sur une exécution antérieure, `npm ci` à la racine `reference-project` a
  installé 53 paquets avec Node `v22.23.5` / npm `10.9.9`; l’audit des dépendances
  verrouillées a rapporté zéro vulnérabilité. Ce résultat ne valide ni la
  baseline npm 10.9.4, ni le head courant, ni la sécurité générale du CLI npm.

## Limites et sécurité de l’outillage

Correction de l’évaluation advisory précédente : GitHub marque
GHSA-3966-f6p6-2qr9 (CVE-2026-0775) comme **withdrawn** depuis le 6 février 2026,
car il duplique GHSA-34x7-hfp2-rc4v et précise que npm CLI n’est pas le produit
affecté. Ne pas classer npm 10.9.4 ou npm 10.9.9 comme affecté par cette fiche
retirée.

Une réserve transitive distincte subsiste : le lock upstream de npm 10.9.4 fixe
`tar` 6.2.1 et `pacote` 19.0.1. `tar` 6.2.1 est antérieur au correctif 7.5.7 de
GHSA-34x7-hfp2-rc4v (hardlink path traversal). Le code `pacote` v19.0.1 ignore
les entrées d’archive dont le type finit par `Link` lors de cette extraction,
ce qui réduit l’applicabilité de ce scénario précis au flux d’extraction npm;
cela ne démontre pas l’absence de risque pour les autres usages/advisories de
`tar`, ni pour npm dans son ensemble. Cette réserve transitive/outillage reste
distincte d’un advisory actif portant directement sur le CLI npm.

L’environnement ne fournit pas le npm baseline exact `10.9.4`; npm `10.9.9` ne
doit pas le remplacer. Les dépendances Node locales sont absentes (`saxes` manquant).
Conformément à la limite d’exécution, aucun `npm ci` ni gate npm n’a été relancé.
Les gates npm non exécutés sur le nouveau head comprennent `test:profile-proof`,
les installations root/Theme, `validate:site`, les suites npm, typecheck/build
Theme, Lab, build natif Adobe, validateurs FileVault, ZIP et vérification report.
L’assertion G6-A de neuf profils reste en attente d’exécution dans un environnement
approuvé Node 22/npm 10.9.4; les assertions Node sans dépendances ont passé.

Aucun résultat de build ou hash ZIP antérieur au head indiqué n’est présenté
comme preuve de ce head. Aucune CI GitHub post-head, runtime AEM, publication,
release, déploiement, merge ou reproductibilité binaire ZIP n’est revendiquée.
La CI mainteneur de la PR reste non approuvée; aucune approbation n’a été sollicitée.
