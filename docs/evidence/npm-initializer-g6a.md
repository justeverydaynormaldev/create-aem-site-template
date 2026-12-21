# NPM Initializer G6-A — preuves locales

Cette note consigne les vérifications G6-A séparément du [plan approuvé](../npm-initializer-implementation-plan.md).
Elle ne constitue pas une Final Acceptance Review, une approbation de merge,
une validation Adobe, ni une preuve d'import ou de runtime AEM.

## Vérifications observées

- Avec Node `v22.23.5` et npm `10.9.4`, la suite complète `npm test` en
  `reference-source` a réussi **443/443**, sans échec ni skip, après remédiation.
- Les tests ciblés de remédiation ont réussi **8/8** : archive, workflow,
  matrice de neuf profils, refus Essential + Showcase, incohérence `openItem`,
  booléen Showcase, alias symlink.
- Le workflow distribué est vérifié structurellement : il conserve G5
  (`validate:site`, `npm test`, Lab et build Adobe) et ne contient plus
  `test:profile-proof`, `test:profile-build` ni `profile-build.mjs`.
- Les tests communs applicables sont exécutés en modes référence/distribution :
  chemins/artifacts, allowlist Copilot/Theme, modèle DocView et archive
  FileVault. Les tests source-only restent explicitement applicables uniquement
  à `reference-source`; la suite distribution conserve L1/L2/inventaire/L3/census.
- Le parcours mainteneur/reférence `npm run test:profile-proof` sur une distribution Essential EN
  externe a réussi après remédiation : test de contrat distribution **1/1**,
  Lab **40/40**, validations L1/L2/inventaire/L3, FileVault **12 validateurs**,
  build Adobe et vérification du rapport. ZIP observé : 86 400 octets,
  SHA-256 `2960e314bffb31088b8d939d6c53a5bab5ee80badd174a045b6c6a3bd3332d95`;
  `lockfiles=unchanged`, `contentMode=distribution`, graph digest
  `f2992843b8937af38240783626c7c5cdfbca9347df61d97e028243fea86c9621`.
- Le build de référence Starter EN/FR et son vérificateur ont réussi sur le head
  remédié. ZIP observé : 108 187 octets, SHA-256
  `d3946a6377ec120b9f8bb62857b613f96032b6b59a7eee915c2a206d53380a09`;
  le rapport déclare `contentMode=reference-source`.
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
