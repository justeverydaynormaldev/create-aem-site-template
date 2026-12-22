# NPM Initializer G6-A — preuves locales

Cette note consigne les vérifications G6-A séparément du [plan approuvé](../npm-initializer-implementation-plan.md).
Elle ne constitue pas une Final Acceptance Review, une approbation de merge,
une validation Adobe, ni une preuve d'import ou de runtime AEM.

## Vérifications observées

Sur le code `c750e0426717de03312098660d072049650769ae`, avec Node
`v22.23.5` et `NODE_DISABLE_COMPILE_CACHE=1` :

- Depuis `reference-project`, `npx --yes npm@10.9.4 test` : **443/443**,
  aucun skip. Une première exécution a échoué à 442/443 : un commit de
  progression pendant le test avait rendu le `GITHUB_SHA` hérité incohérent
  avec le checkout. Le test ciblé puis la suite entière ont été relancés sur
  une révision stable, sans cette variable périmée.
- `npx --yes npm@10.9.4 run test:profile-proof` : copie hors repository dans
  un dossier temporaire, matérialisation réelle Essential EN, refus d'expansion
  avant staging, puis `npm ci`, `npm ci --prefix theme`, `npm run validate:site`,
  `npm test`, `npm --prefix theme run typecheck`, `npm run build:theme`,
  `npm run test:lab`, `npm run build` et
  `node scripts/verify-package-report.mjs`. La copie est supprimée en fin de
  parcours; sans `GITHUB_SHA`, le rapport externe indique une provenance
  `none`, sans Git.
- Le `npm test` externe exécute **21/21** tests dans six fichiers, sans skip :
  chemins/artifacts **2/2**, Copilot/Theme **1/1**, modèle DocView **14/14**,
  archive **2/2**, frontière workflow **1/1** et contrat distribution **1/1**.
  La note précédente attribuait à tort les trois premières suites à la
  distribution sur `7db8817` : elles étaient alors sous `tests/site` et ne
  s'exécutaient pas dans ce mode. Elles sont maintenant dans `tests/common`
  sans modification de contenu. Les tests `tests/site` restants portent sur
  la référence complète; la distribution conserve L1/L2/inventaire/L3/census.
- Lab externe **40/40**, typecheck, validations L1/L2/inventaire/L3 simulé,
  build Adobe, **12 validateurs** FileVault et vérificateur du rapport réussis.
  ZIP `reference-site-0.1.0.zip` : 86 398 octets, SHA-256
  `89fa0f0cff5ced354ee294185f9b15ba9801a092c190281e235e90e1d4f2cb32`;
  `lockfiles=unchanged`, `contentMode=distribution`, graph digest
  `f2992843b8937af38240783626c7c5cdfbca9347df61d97e028243fea86c9621`.
- Sur la référence : `npm --prefix theme run typecheck`, `npm run build:theme`,
  `npx --yes npm@10.9.4 run test:lab` (**40/40**), puis
  `npx --yes npm@10.9.4 run build` et
  `GITHUB_WORKSPACE="$PWD" node scripts/verify-package-report.mjs` réussis.
  Le typecheck et le build Theme utilisaient npm `10.9.9`; le build natif
  a été relancé sans `GITHUB_SHA`.
  Starter EN/FR, sans Showcase : ZIP de 108 184 octets, SHA-256
  `3c25209dfeae9fdf7d380e176eb9fca748adbdb611de9de13635a2a88f62b441`,
  `contentMode=reference-source`, provenance Git vérifiée `c750e04`,
  **12 validateurs** FileVault et `lockfiles=unchanged`.
- À la racine, `python3 scripts/check_foundation.py` et
  `python3 -m unittest discover -s tests` ont réussi, **3/3** tests Python.
- La CI Foundation #194 était verte sur `7db8817`, avant cette correction.
  La CI #195 sur `c750e04` indique `action_required`; elle nécessite
  l'approbation native. Le head documentaire final doit aussi être vérifié.
- Lockfiles inchangés lors des builds observés :
  `package-lock.json` SHA-256
  `ca2de2d27c941bbeb1e12e46302f5e8f6529756b53c9c06d012802a9839be0c4`;
  `theme/package-lock.json` SHA-256
  `8ca6bbd63ff682b0181dcaedc7ff1421fc61ce1dcfd74644195925ad18dddd03`.
- Versions de packaging observées : Adobe Site Template Builder `2.3.2`,
  Theme Builder `6.0.1`, Java `17.0.21.1`, Maven `3.10.2`, FileVault `1.4.0`.
  FileVault a terminé avec `BUILD SUCCESS` et ses validateurs.

## Portée et limites

Les builds utilisent le Site Template Builder Adobe natif et FileVault; ils ne
prouvent ni import, ni authoring, ni exécution runtime AEM. Le Lab est local,
avec assets de développement documentés hors du payload. Le ZIP n'est pas
revendiqué bit-à-bit reproductible. La consommation réelle de la CI GitHub
du projet distribué n'a pas été exécutée. G6-B/C/D et l'Issue #9 ne sont pas
commencées.
