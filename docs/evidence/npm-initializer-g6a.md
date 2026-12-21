# NPM Initializer G6-A — preuves locales

Cette note consigne les vérifications G6-A séparément du [plan approuvé](../npm-initializer-implementation-plan.md).
Elle ne constitue pas une Final Acceptance Review, une approbation de merge,
une validation Adobe, ni une preuve d'import ou de runtime AEM.

## Vérifications observées

- Avec Node `v22.23.5` et npm `10.9.4`, la suite complète `npm test` en
  `reference-source` a réussi **440/440**, sans échec ni skip, avant l'ajout
  final du test de préflight décrit ci-dessous.
- Après le durcissement du préflight distribution, `node --test
  tests/site/profile-materialization.test.mjs` a réussi **4/4** (0 skip).
  Le test d'intégration construit deux projets externes malformés et confirme
  que `TMPDIR` reste vide lorsque `siteTemplate.openItem` ne correspond pas ou
  lorsque `includeShowcase` n'est pas booléen. La matrice de neuf profils est
  comparée à l'oracle indépendant. Une nouvelle suite source complète n'a pas
  été terminée après ce dernier changement.
- Le parcours `npm run test:profile-build` sur une distribution Essential EN
  externe a réussi avant le durcissement final du préflight : test de contrat
  distribution **1/1**, Lab **40/40**, validations L1/L2/inventaire/L3,
  FileVault **12 validateurs**, build Adobe et vérification du rapport.
  ZIP observé : 86 397 octets, SHA-256
  `39c66a9e66c4a25d5fc53c3437bfebed989c2b06586cf2e898fadb96eab4ce2b`.
  Ce parcours n'a pas été relancé après le durcissement final.
- Le build de référence Starter EN/FR et son vérificateur ont réussi avant le
  durcissement final. ZIP observé : 108 184 octets, SHA-256
  `a58980296e7bb8f49767c8010435c5ce6721aec5189d7354d102960537c96445`;
  le rapport déclarait `contentMode=reference-source`.
- Lockfiles inchangés lors des builds observés :
  `package-lock.json` SHA-256
  `ca2de2d27c941bbeb1e12e46302f5e8f6529756b53c9c06d012802a9839be0c4`;
  `theme/package-lock.json` SHA-256
  `8ca6bbd63ff682b0181dcaedc7ff1421fc61ce1dcfd74644195925ad18dddd03`.
- Versions de packaging observées : Adobe Site Template Builder `2.3.2`,
  Theme Builder `6.0.1`, Java `17.0.21.1`, Maven `3.10.2`, FileVault `1.4.0`.
  Maven n'a pas pu résoudre des métadonnées distantes Apache Nexus (DNS);
  FileVault a néanmoins terminé avec `BUILD SUCCESS` et ses validateurs.

## Portée et limites

Les builds utilisent le Site Template Builder Adobe natif et FileVault; ils ne
prouvent ni import, ni authoring, ni exécution runtime AEM. Le Lab est local,
avec assets de développement documentés hors du payload. Le ZIP n'est pas
revendiqué bit-à-bit reproductible. La CI GitHub n'a pas été exécutée ou
approuvée dans cette tranche. G6-B/C/D et l'Issue #9 ne sont pas commencées.
