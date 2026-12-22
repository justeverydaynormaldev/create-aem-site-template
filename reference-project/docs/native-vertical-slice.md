# Native Vertical Slice — Starter EN/FR

Batch A des issues #4/#5. Le Lab et le thème sont des sources de développement; le Lab n'est pas un rendu AEM. Aucun déploiement. Couverture initiale Page, Container, Title, Text, Image, Button, Teaser, Navigation et Language Navigation; 27 contrats et 17 Style IDs source restent disponibles. Les autres skins, cas conditionnels et Live Development natif D3 sont à compléter dans Batch B.

## Démarrage

Node 22.12+ (CI Node 22), npm 10.9.4 (version de référence verrouillée, le builder appelle npm install), Java 17, Maven 3.9; Chromium Playwright pour les tests browser.

```sh
npm ci
npm ci --prefix theme
npm run build:theme
npm run lab
```

Ouvrir http://127.0.0.1:4173. Choisir EN/FR, contexte et espace; la préférence de couleur du navigateur fixe Light/Dark. Modifier les tokens dans theme/src/tokens, relancer le build ou le watch du thème et recharger le Lab. Les mêmes CSS/JS sont consommés par le Lab et le ZIP Adobe. Le Lab sert aussi les images et polices compilées à nom simple sous dist/resources, sans accès à des chemins arbitraires. Les fixtures utilisent le Hero/les hooks du catalogue; leurs binaires de développement sont servis depuis `lab/fixtures/assets/`, indépendamment du DAM sélectionné, avec provenance et checksums dans `lab/fixtures/assets/README.md`. Aucune reproduction de Core JS.

```sh
npm run validate:site
npm test
npm --prefix theme run typecheck
npx playwright install chromium
npm run test:lab
npm run build
```

Le build natif de la référence (`contentMode=reference-source`) assemble dans un staging temporaire un profil borné sans mutation des sources. Par défaut, sans arguments, il conserve le ZIP attendu par la CI sous `dist/reference-site-0.1.0.zip` et son rapport `dist/package-report.json` (Starter EN/FR sans Showcase). La sélection approuvée se fait avec `npm run build -- [--language en|fr|en-fr] [--profile essential|starter] [--showcase]`; la Showcase est opt-in et réservée à Starter. Les neuf sélections admissibles sont trois choix de langue × Essential sans Showcase, trois × Starter sans Showcase et trois × Starter avec Showcase; les trois combinaisons Essential + Showcase sont refusées avant staging. Les options inconnues, valeurs invalides/dupliquées et paramètres manquants échouent également avant staging. Chaque ZIP non-default de la référence et son rapport sont isolés dans `dist/profiles/<profil>-<langue>[-showcase]/`, sans écraser l'artefact/rapport par défaut.

Le module local `scripts/profile-materialization.mjs` partage la matérialisation physique réelle entre le build et les validations sur copies externes. `tests/fixtures/profile-graph.mjs` reste un oracle indépendant comparé par digest, jamais le moteur; les censuses littérales et négatifs de `tests/site/profile-dependencies.test.mjs` demeurent dans la suite complète de la référence. Pour une copie déjà sélectionnée (`contentMode=distribution`), `npm run build` et le vérificateur prennent la sélection exacte du manifeste par défaut; une sélection explicite différente ou une expansion vers du contenu absent échoue avant staging. Le ZIP et son rapport se trouvent alors sous `dist/`. Le script appelle le vrai Adobe Template Builder, qui exécute npm install/build et Maven/FileVault; il vérifie filtres, metadata/openItem, inventaire exact d'archives, chemins/symlinks/duplicats, parité byte-for-byte du payload JCR et du filtre, allowlist Theme/dist/sources, hashes des sources, lockfiles, références de profil et absence de mutation de la source. Pour chaque ZIP, les sources du thème sont réinstallées et rebuildées dans un autre staging indépendant hors projet et comparées aux octets compilés; une personnalisation de token est recompilée dans cette copie. Aucun ZIP builder custom, ni distribution npm, ni preuve d'import ou de runtime AEM.

`npm test` choisit explicitement les tests applicables au `contentMode`: la référence exécute toute la suite `tests/site/*.test.mjs`; une distribution exécute `tests/distribution/*.test.mjs`, avec L1/L2/inventaire/L3, census littéral, profil et manifeste. Le runner annonce la suite de référence comme N/A sur un arbre sélectionné, car ses nœuds ont été physiquement retirés; il ne la saute pas silencieusement. Les validations générées restent locales et autonomes. La CI vérifie en plus un projet Essential EN isolé, incluant son build Adobe et son Lab.

FileVault 1.4.0 valide avec le CND AEM 2026.06.0 de biz.netcentric.aem (dépendance de plugin uniquement, approche documentée par Adobe AEM Project Archetype); ce snapshot n'est pas le registre exact du runtime cible. Les quatre racines organisationnelles déclarées comme validRoots sont les parents natifs, pas des nouveaux filtres. La vérification inspecte les archives locales produites, allowlist explicite par fichier des sources du Theme, parité des fichiers JCR/binaires, filtre, metadata, scope et exclusion Showcase/Lab/secrets. Pas d'import réel.

## Limites

Le JS est un point d'entrée sans comportement custom. La fixture Hero utilise une copie locale de développement de l'original DAM (`lab/fixtures/assets/hero.jpg`); les PDF de démonstration ont aussi des copies locales. Leurs SHA-256 et chemins sources sont consignés dans `lab/fixtures/assets/README.md`. Le serveur Lab ne lit plus ces binaires depuis `site/jcr_root`; Essential peut donc les exclure du payload AEM sans perdre les scénarios Lab. Les copies restent hors des archives Adobe; aucune ressource de thème autonome supplémentaire n'est nécessaire à cette tranche. Les cas complets de responsive, accessibilité, interactions Core, sources/authoring et Live Development restent à qualifier dans le scope approuvé. G1 package-level intégral/G2/G3 complets restent ouverts; G4 #6, G5 #7, G6 #8/#9. La reproductibilité binaire de l'archive n'est pas revendiquée. Les assets et fixtures ne constituent pas un site AEM rendu; pas de promesse de compatibilité runtime.

## Pilote Batch B — Core Download

Le skin neutre de `.cmp-download*` réutilise les tokens, couleurs, rayons et états de focus du thème. Il compose les propriétés native en grille adaptative, enveloppe les textes longs et laisse l'action comme lien natif avec état `hover` et `:focus-visible`. Aucun Style ID n'est ajouté à la policy `download.default`.

Le Lab contient des fixtures EN/FR complètes, partielles et minimales. Elles sont des simulations HTML originales fondées sur les hooks HTL Core Download v2 2.33.0; les liens de simulation pointent vers les copies locales `lab/fixtures/assets/download-{en,fr}.pdf` (provenance/checksums documentés), et non vers une ressource de DAM active. Cette couverture ne reproduit pas le DownloadServlet, les headers HTTP, les permissions ou l'authoring AEM et ne constitue pas une preuve runtime.

Les hooks sont vérifiés sans ajout d'attribut semantique inventé : `.cmp-download__title`, `.cmp-download__title-link`, `.cmp-download__description`, `.cmp-download__properties`, les trois `.cmp-download__property--*`, `.cmp-download__property-label`, `.cmp-download__property-content`, `.cmp-download__action` et `.cmp-download__action-text`. Le HTL upstream crée le titre, la description et les propriétés de façon conditionnelle, puis l'action si URL et libellé sont présents. Il n'ajoute pas d'attribut HTML `download` sur le lien. Le fixture minimal ne doit donc pas être interprété comme un filename AEM absent : il représente uniquement une présentation locale sans propriétés ni action.

## Pilote Batch B — Core Separator v1

Le skin neutre ajoute les variantes default (trait solide d'un pixel), subtle (trait discontinu, token `--muted`) et strong (trait solide de trois pixels, token `--ink`). Les fixtures EN/FR couvrent les classes et hooks existants, avec un Separator meaningful et un Separator decorative portant les mêmes styles subtils. La distinction suit le HTL Core 2.33.0 : `role="none"` et `aria-hidden="true"` seulement pour l'instance décorative; le style visuel ne détermine pas `isDecorative`.

Les tests Offline Lab vérifient la sémantique HTML observable, les trois variantes en light/dark, les viewports 320/360/1200px et les contextes editorial/promotional. Ces essais utilisent des fixtures originales et le CSS compilé partagé; ils ne constituent pas une preuve de rendu, d'authoring ou d'accessibilité runtime AEM. Aucune source JCR, policy, identité de composant, style ID ni dépendance n'est modifiée.

### Résultats de validation locale — 20 décembre 2026

| Gate | Résultat observé |
|---|---|
| `npm run validate:site` | L1, L2 et L3 réussis; L3 reste une simulation du profil de référence, avec INV-08 partiel et les limites signalées par le validateur. |
| `npm test` | 418 tests Node réussis. |
| `npm run build:theme` et `npm --prefix theme run typecheck` | Build Theme et typecheck réussis. |
| `npx playwright test tests/lab/slice.spec.mjs --grep='Core Separator'` | 4 tests réussis : EN/FR, clair/sombre. |
| `npm run test:lab` | 17 tests réussis, Separator et régressions Lab inclus. |
| `GITHUB_SHA=$(git rev-parse HEAD) npm run build` | Packaging Adobe natif réussi; FileVault a validé le package. 118 fichiers site, 2 fichiers dist Theme et 17 sources Theme; Lab exclu du payload, dist vérifié, rebuild autonome et personnalisation de token réussis; lockfiles inchangés. Rapport du commit `54a971be26bc9081c5fe636e4ab04ea8c3c505a9`, ZIP local `sha256:de0dc3b77b176d689a8e5acd282901f4c98488b5d2496fc756d6fda3f3a429a1`. |

Cette exécution locale utilisait Node 24.22.1 et npm 11.19.1, au lieu de npm 10.x déclaré par le projet; npm a signalé trois avis modérés dans les dépendances existantes, sans changement de dépendance ni de lockfile. Maven a aussi signalé l'indisponibilité réseau des métadonnées Apache Nexus; la construction FileVault s'est néanmoins terminée avec `BUILD SUCCESS`. Ces validations restent hors runtime AEM; la reproductibilité binaire du ZIP n'est pas revendiquée.

## Batch B.1 — Breadcrumb et Table of Contents : résultats locaux

Work item GitHub [#70](https://github.com/justeverydaynormaldev/create-aem-site-template/issues/70), sous #4/#5; aucune formulation de clôture automatique n'est ajoutée ici.

Base vérifiée : main `408e5abbc2efb9214b705d4840d5e39fff8208c0` (après Batch B Separator). Aucun SHA de head final n'est indiqué. Lors de ces validations locales, les changements n'étaient pas commités. En particulier, le rapport de packaging local final contient `"commit": null` (`GITHUB_SHA` retiré volontairement); le ZIP n'est donc pas attribué à un SHA source immuable.

Environnement réellement utilisé :

| Outil | Version observée | Déclaration/usage |
|---|---:|---|
| Node.js | `v22.23.5` | La version `v24.22.1` initiale a été évitée via `/opt/hostedtoolcache/node/22.23.5/x64/bin`; conforme à Node 22 et au minimum `>=22.12.0`. |
| npm | `10.9.4` | Utilisé via `npx npm@10.9.4`; conforme à `npm 10.x` et à `packageManager: npm@10.9.4`. Le npm présent avec Node 22 est `10.9.9`. |
| Python | `3.12.3` | Gates Foundation racine. |
| Java / Maven | `17.0.21.1` / `3.10.2` | Build FileVault local; aucun runtime AEM. |
| Vite / TypeScript | `7.3.8` / `5.9.3` | Build Theme et typecheck issus des lockfiles existants. |
| Playwright / axe-core | `1.66.1` / `4.14.1` | Versions des dépendances lockées. Chromium Playwright `161.0.8219.4` (build `1260`), installé avec `playwright install chromium`. |

Pour les commandes npm ci-dessous, le préfixe réellement utilisé est `PATH=/opt/hostedtoolcache/node/22.23.5/x64/bin:$PATH npx --yes npm@10.9.4`; pour le packaging, le même préfixe suit `env -u GITHUB_SHA`.

| Commande réellement exécutée | Résultat |
|---|---|
| `python3 scripts/check_foundation.py` | PASS — fichiers de gouvernance et Ruleset cible valides. |
| `python3 -m unittest discover -s tests` | PASS — 3 tests. |
| `npx --yes npm@10.9.4 ci --prefix reference-project` et `npx --yes npm@10.9.4 ci --prefix reference-project/theme` | PASS — installations depuis les lockfiles, aucun lockfile modifié. |
| `npx --yes npm@10.9.4 --prefix reference-project run validate:site` | PASS L1 statique, L2 contrats/inventaire et L3 `passed-reference-profile`; INV-08 reste partiel selon le contrat existant. |
| `npx --yes npm@10.9.4 --prefix reference-project test` | PASS — 418/418 tests, zéro échec/skip. |
| `npx --yes npm@10.9.4 --prefix reference-project/theme run typecheck` | PASS. |
| `npx --yes npm@10.9.4 --prefix reference-project/theme run build` | PASS — `dist/css/theme.css` 6.33 kB; `dist/js/theme.js` 0.03 kB. |
| `npx --yes npm@10.9.4 exec --prefix reference-project -- playwright install chromium` | PASS — Chromium Playwright installé localement; rien n'est ajouté au dépôt. |
| `npx --yes npm@10.9.4 --prefix reference-project run test:lab` | PASS — 21/21 tests Playwright/axe, dont les assertions B.1; EN/FR, light/dark, trois contextes et largeurs 320/360/1200px. Le premier lancement sans navigateur installé a échoué avant exécution; après installation du navigateur requis, la suite entière passe. |
| `env -u GITHUB_SHA npx --yes npm@10.9.4 --prefix reference-project run build` | PASS — builder Adobe 2.3.2, Theme Builder 6.0.1, FileVault 1.4.0; package natif construit et validé par les 12 validateurs FileVault. Maven signale l'indisponibilité DNS de métadonnées Apache Nexus, sans empêcher `BUILD SUCCESS`. |
| `node reference-project/scripts/verify-package-report.mjs` | PASS — dist Lab/ZIP/rapport en parité exacte. Package local Starter EN/FR sans Showcase : 118 fichiers site, 2 fichiers compilés Theme, 17 sources Theme; Lab absent du payload. Rebuild autonome des sources extraites, personnalisation de token et lockfiles inchangés : PASS. ZIP `reference-site-0.1.0.zip`, 103498 octets, SHA-256 `ca2af2075e417631c742909fb20074ace54ec5fc9dd9fed4000d80156d3902c8`; reproductibilité binaire non revendiquée. |
| `npx --yes npm@10.9.4 --prefix reference-project audit --json` et même commande sous `theme` | Résultat diagnostic : 3 moderate, 0 high/critical dans chaque arbre; code de sortie `1` dû aux avis. Chaîne observée et déjà documentée comme héritée : builders Adobe → `shelljs@0.8.5` → `glob@7.2.3` (`GHSA-c6wh-w8c3-cv3g`); `fixAvailable=false`. Aucun package ou lockfile changé, donc aucun risque introduit par dépendance de ce lot; les avis ne sont pas corrigés ici. |
| `git diff --check` | PASS — aucune erreur whitespace. |

Contrôle manuel temporaire du Lab (sans serveur persistant) : lancement par `LAB_PORT=4188 PATH=/opt/hostedtoolcache/node/22.23.5/x64/bin:$PATH node reference-project/lab/server.mjs`, visite de `http://127.0.0.1:4188/`, puis arrêt du serveur après inspection. À 1440px, le document interne mesurait 1408px et `scrollWidth` était aussi 1408px; la hiérarchie Breadcrumb et les deux listes TOC étaient visibles. En sélectionnant manuellement Français, Éditorial et l'espace 360px : l'iframe et le document interne mesuraient 360px, `scrollWidth` restait 360px, Breadcrumb et TOC avaient chacun une largeur/scrollWidth de 312px et les niveaux Breadcrumb longs revenaient à la ligne. Les ancres des deux listes statiques résolvaient chacune vers un titre existant; la sortie unordered utilisait `ul` imbriqués, la sortie numbered `ol` imbriqués; le placeholder natif ne contenait aucune liste. Une capture locale temporaire a confirmé visuellement le wrapping et les deux styles de liste; elle n'est pas un artefact AEM et n'est pas ajoutée au ZIP.

Le rapport `package-report.json` a été vérifié avec `commit: null`; il prouve uniquement la construction locale sur l'arbre de travail et les contrôles exécutés, pas une provenance commitée. La génération npm n'a pas été modifiée ni exécutée; aucun projet généré séparé n'est validé. Le ZIP et les sources sont ceux du Reference Project et de son build Adobe natif, pas un déploiement. Aucune configuration F01 n'est activée : les listes TOC sont des exemples HTML figés avec l'hypothèse de policy `includeClasses` alternative documentée dans [la provenance des fixtures](../lab/fixtures/README.md), et non la policy `table-of-contents.default`. Aucun test de filtre Servlet, de résolution réelle des IDs, d'authoring, ACDL, policy effective, import AEM ou runtime n'a eu lieu. Couverture complète G2, G1/G3 de Batch C, G4 runtime et autres composants de Batch B restent hors preuve de ce lot.

## Batch B.2 — Accordion, Tabs et Carousel

Work item [#72](https://github.com/justeverydaynormaldev/create-aem-site-template/issues/72), sous #4/#5. Le skin neutre réutilise les tokens existants dans `_content.scss`, déjà importé et inclus à l’allowlist Theme. Les fixtures EN/FR représentent les états natifs sans moteur interactif; leurs sources, relations HTL/ARIA, feuilles CSS/JS Core 2.33.0 et limites offline sont consignées dans [la provenance des fixtures](../lab/fixtures/README.md). Aucun Style ID, JCR, policy, clientlib ou dépendance n’est ajouté ou modifié. Le Carousel imbriqué indirectement reste une limite native acceptée conditionnellement par le TSO : ne pas revendiquer son support; la vérification runtime est transférée à #6.

Les contrôles Playwright/axe du Lab portent sur les états statiques, l’unicité/liens d’ID, la visibilité, le focus clavier observable sur contrôles visibles, axe/contraste, styles compilés en présence de déclarations CSS Core ajoutées après eux, EN/FR, light/dark, réduction de mouvement et largeurs 320/360/1200px dans les contextes existants. Aucun test ne simule l’activation ou les transitions d’Accordion/Tabs/Carousel. Le Lab ne charge pas les clientlibs Core : activation clavier, changement de panneau/slide, deep links, autoplay/pause, authoring/RTE, ACDL, XF, ordre runtime des clientlibs et delivery restent différés à #6. Aucun test offline ne constitue une preuve de runtime AEM.

### Résultats locaux — 20 décembre 2026

Environnement : Node.js `v22.23.5`, npm `10.9.9` (dans la plage déclarée npm 10.x; `npm@10.9.4` disponible mais les commandes ci-dessous ont utilisé le binaire `10.9.9`), Java `17.0.21.1`, Maven `3.10.2`, Playwright `1.66.1`, axe-core `4.14.1`, Chromium `161.0.8219.4` (build Playwright `1260`). Aucun package ni lockfile n’a été modifié.

| Commande exécutée | Résultat observé |
|---|---|
| `python3 scripts/check_foundation.py && python3 -m unittest discover -s tests` | PASS — Foundation valide, 3 tests Python. |
| `npm --prefix reference-project run validate:site` | PASS — L1 statique, L2 contrats/inventaire et L3 `passed-reference-profile`; INV-08 reste partiel selon le validateur existant. |
| `npm --prefix reference-project test` | PASS — 418/418 tests Node, zéro échec/skip. |
| `npm --prefix reference-project/theme run typecheck` | PASS. |
| `npm --prefix reference-project run build:theme` | PASS — Vite `7.3.8`; CSS `8.93 kB`, JS `0.03 kB`. |
| `npm --prefix reference-project run test:lab -- --grep='Core Accordion, Tabs et Carousel hors ligne'` | PASS — 4 tests B.2, EN/FR et light/dark. |
| `npm --prefix reference-project run test:lab` | PASS — 25/25 tests Playwright/axe, anciens cas et B.2 inclus. |
| `GITHUB_SHA=$(git rev-parse HEAD) npx --yes npm@10.9.4 --prefix reference-project run build` | PASS au SHA source `c380e92916e8548911cc00a5e8e05f4e08e09fa6` — builder Adobe `2.3.2`, Theme Builder `6.0.1`, FileVault `1.4.0`; les 12 validateurs FileVault ont été activés et `BUILD SUCCESS`. Maven n’a pas résolu les métadonnées `apache.nexus.staging` (DNS), sans bloquer la construction. |
| `node reference-project/scripts/verify-package-report.mjs` | PASS — parité Lab/ZIP/rapport; Lab exclu du payload. Rapport : 118 fichiers site, 2 fichiers Theme compilés et 17 sources Theme; rebuild standalone et personnalisation de token réussis; lockfiles inchangés. ZIP `reference-site-0.1.0.zip`, 104456 octets, SHA-256 `87def5835aa98ab1b6d31d2f7932b1d9c5c31429101eba14c9bb2e7f4f6da03f`; reproductibilité binaire non revendiquée. |
| `npm audit --json` dans `reference-project` et `reference-project/theme` | 3 advisories moderate, 0 high/critical dans chaque arbre (code 1 dû aux avis). Même chaîne héritée builders Adobe → `shelljs@0.8.5` → `glob@7.2.3`, `GHSA-c6wh-w8c3-cv3g`; aucune dépendance ajoutée ou mise à jour. |

Les premières tentatives du build/test Lab n’ont pas atteint leurs assertions, faute des exécutables locaux `vite`/`playwright` et du navigateur headless Playwright. `npm ci` depuis les lockfiles, le build Theme et `playwright install chromium` ont rétabli l’environnement; les commandes finales ci-dessus passent. Aucun projet généré séparé, runtime AEM ou test G4/#6 n’a été exécuté. Le CI #144 PASS concernait uniquement le commit `Initial plan`, pas ce livrable; le statut CI du head final est rapporté séparément après son déclenchement.

## Batch B.3 — List, XF et fragments de contenu

Work item [#76](https://github.com/justeverydaynormaldev/create-aem-site-template/issues/76), sous #4/#5. Le skin utilise `_content.scss` et les tokens existants; XF réutilise le skin de ses enfants et CF List celui des articles CF. La [provenance des fixtures](../lab/fixtures/README.md) détaille les HTL Core 2.33.0, les scénarios statiques et leurs limites. Aucun contrat, JCR, policy, Style ID, clientlib ou dépendance n'a été changé. La limite Carousel acceptée en B.2 demeure.

### Résultats locaux — 20 décembre 2026

Code testé : `40321446b5c92d22ac626f1b347f4e75e9694c8e` (le présent ajout documentaire est postérieur). Node `22.23.5`, npm `10.9.9`, Python `3.12.3`, Java `17.0.21.1`, Maven `3.10.2`, Vite `7.3.8`, TypeScript `5.9.3`, Playwright `1.66.1`, axe-core `4.14.1`, Chromium `161.0.8219.4` (build Playwright `1260`). Les commandes npm ont utilisé le Node 22 de `/opt/hostedtoolcache/node/22.23.5/x64/bin`.

| Commande | Résultat observé |
|---|---|
| `python3 scripts/check_foundation.py` et `python3 -m unittest discover -s tests` | PASS, 3 tests Python. |
| `npm --prefix reference-project run validate:site` | PASS L1–L3; INV-08 reste partiel sur le profil de référence. |
| `npm --prefix reference-project test` | PASS, 418/418 tests Node, aucun échec ni skip. |
| `npm --prefix reference-project/theme run typecheck` et `npm --prefix reference-project run build:theme` | PASS; CSS 10,09 kB, JS 0,03 kB. |
| `npm --prefix reference-project run test:lab` | PASS, 29 tests Playwright/axe; EN/FR, light/dark, trois contextes et 320/360/1200px. |
| `GITHUB_SHA=$(git rev-parse HEAD) npm --prefix reference-project run build` puis `node reference-project/scripts/verify-package-report.mjs` | PASS sur le SHA indiqué : FileVault `BUILD SUCCESS`, parité dist/ZIP/rapport, Lab exclu, rebuild autonome et personnalisation de token réussis; lockfiles inchangés. ZIP 104805 octets, SHA-256 `6d10b1466c0ac553821b59517a96252bad736dd4eead85b7d4eecea6b2ce892e`; 118 fichiers site, 2 fichiers Theme compilés et 17 sources Theme. Reproductibilité binaire non revendiquée. Maven signale une résolution DNS impossible pour les métadonnées Apache Nexus sans bloquer le build. |

La première tentative ciblée Lab n'a pas démarré Chromium avant son installation. Une exécution complète a ensuite perdu son serveur à cause d'une intervention concurrente et échoué sur une connexion refusée; la relance complète sans concurrence passe. Une inspection manuelle de la fixture française a également vérifié la structure accessible; aucune opération AEM n'a été effectuée. Les `npm ci` depuis les lockfiles ont signalé les trois avis modérés hérités déjà documentés, sans changement de dépendance. Le runtime AEM, les requêtes et la résolution de contenu restent différés à #6; aucune simulation n'est une preuve runtime.

### Remediation de fidélité List v4

Après review indépendante, les fixtures séparèrent les instances selon les options de date et de description : `#list-default` représente les deux options activées sur tous ses items, `#list-default-minimal` les représente toutes deux désactivées. La deuxième liste contient aussi un item au titre non cliquable pour conserver le cas de lien natif invalide. Cette structure évite de mélanger des flags d'instance entre items. Les tests vérifient les invariants dans chaque instance. Les assertions historiques du Hero ciblent explicitement `.teaser--featured .cmp-teaser`, indépendamment de l'ordre DOM.

Remediation validée sur le head `6f6b94062daa564228a2f22b30ce2d5bacf80458` : Node `22.23.5`, npm `10.9.9`, Playwright `1.66.1`, axe-core `4.14.1`, Chromium `161.0.8219.4`; `validate:site`, 418 tests Node, 29 tests Lab, typecheck Theme et package Adobe passent. Package `reference-site-0.1.0.zip`, 104804 octets, SHA-256 `80db3468a3b3885c0253170172cc283f7ac4869a9e03fc9846be87a481a09fbd`; rebuild autonome, personnalisation de token, parité dist/ZIP/rapport et lockfiles inchangés passent. Aucun runtime AEM exécuté.

## Batch B.5 — formulaires hors ligne

Work item [#80](https://github.com/justeverydaynormaldev/create-aem-site-template/issues/80), sous #4/#5 : les cinq contrats Form Container, Text, Options, Hidden et Button rejoignent les 22 contrats déjà illustrés, soit 27/27 couverts par skin ou hooks offline. Cette couverture ne change pas leur statut `site-configured` ni ne constitue une qualification runtime. Le skin utilise les tokens et `_content.scss` existants; aucun Style ID, policy, contenu JCR, clientlib ou service n'est ajouté. Le harnais non-form EN/FR, ses écarts délibérés du HTL réel et les prérequis de sécurité et d'accessibilité sont détaillés dans [la provenance](../lab/fixtures/README.md). Aucun JS de validation ou soumission ni formulaire opérationnel n'est livré dans le Lab; #6 reste nécessaire.

Preuves locales : baseline `44919b306b47527019eee0c27cc8512a039b3e76`; Node `22.23.5`, npm `10.9.9`, Java `17.0.21`, Maven `3.10.2`, Playwright `1.66.1`, axe-core `4.14.1`, Chromium `158.0.8127.0`. Les lockfiles restent inchangés; les installations signalent trois advisories moderate hérités.

| Commande | Résultat observé |
| --- | --- |
| `python3 scripts/check_foundation.py` et `python3 -m unittest discover -s tests` | PASS, trois tests Foundation. |
| Depuis `reference-project` : `npm run validate:site` et `npm test` | L1–L3 PASS dans les limites du profil de référence; 418 tests Node PASS. |
| `npm --prefix theme run typecheck`, `npm run build:theme` | PASS. |
| `CHROMIUM_PATH=/usr/bin/chromium npm run test:lab` | 37 tests PASS, dont les 33 préexistants. Quatre tests ciblés renforcés rejoués ensuite par `npx playwright test tests/lab/forms.spec.mjs` : PASS. EN/FR, light/dark, trois contextes, 320/360/1200 px, axe et interactions statiques; pas de test du JS Core ni de validation réelle. Une assertion intermédiaire comparait à tort un bouton secondaire transparent; corrigée puis rejouée. Une tentative simultanée a échoué car le port Lab était occupé. |
| `GITHUB_SHA=$(git rev-parse HEAD) npm run build` puis `node scripts/verify-package-report.mjs` | PASS sur `c5e55ed8fd198857e5de1523ba13fc7068ec3571` : builder Adobe 2.3.2, Theme Builder 6.0.1, FileVault 1.4.0, parité dist/ZIP/rapport, Lab exclu, rebuild autonome et personnalisation de token; 118 fichiers site, 2 fichiers Theme compilés et 17 sources. ZIP local de 105492 octets, SHA-256 `b832c8426097fce33877b8aba94df29378782396ead4c4da50a5dd42cf61ee98`; reproductibilité binaire non revendiquée. Maven signale une résolution DNS impossible pour des métadonnées Apache Nexus sans empêcher le build. Le commit suivant ne modifie que les tests. |

La CI du head de PR exige une approbation mainteneur; ne pas assimiler les résultats locaux ou le run « Initial plan » à cette preuve. Aucun import, rendu, authoring, validation serveur ou test runtime AEM n'a été exécuté.

## Batch B.4 — preuves locales Embed et PDF Viewer

Validation du code et des fixtures au commit `b59cf49b54887ac058091b62a5e116b683eca45a`; le commit documentaire ultérieur ne modifie pas le payload testé. Node `22.23.5`, npm `10.9.9`, Python `3.12.3`, Java `17.0.21.1`, Maven `3.10.2`, Playwright `1.66.1`, axe-core `4.14.1`, Chromium système `158.0.8127.0` (`CHROMIUM_PATH=/usr/bin/chromium`). Aucun changement de dépendance ni de lockfile.

| Commande depuis la racine, sauf mention contraire | Résultat local |
|---|---|
| `python3 scripts/check_foundation.py` et `python3 -m unittest discover -s tests` | PASS, 3 tests. |
| `npm --prefix reference-project run validate:site` | PASS L1–L3; INV-08 reste partiel sur le profil de référence. |
| `npm --prefix reference-project test` | PASS, 418 tests. |
| `npm --prefix reference-project/theme run typecheck` et `npm --prefix reference-project/theme run build` | PASS. |
| Depuis `reference-project` : `CHROMIUM_PATH=/usr/bin/chromium npm run test:lab -- --grep 'Embed et PDF Viewer'`, puis `CHROMIUM_PATH=/usr/bin/chromium npm run test:lab` | PASS, 4 tests ciblés puis 33 tests Lab; axe et absence de requête externe vérifiés dans les fixtures concernées. Inspection manuelle FR : seules les ressources locales ont été demandées. |
| Depuis `reference-project` : `GITHUB_SHA=$(git rev-parse HEAD) npm run build` puis `node scripts/verify-package-report.mjs` | PASS : builder Adobe 2.3.2, Theme Builder 6.0.1, FileVault 1.4.0 et ses 12 validateurs; parité dist/ZIP/rapport, Lab exclu, rebuild autonome et personnalisation de token. 118 fichiers site, 2 fichiers Theme compilés et 17 sources Theme. ZIP 104925 octets, SHA-256 `d3ae566b5fda0031c8002adeb5248d7f129dbe51795c195dcfaf6b4e85c1da6d`; reproductibilité binaire non revendiquée. Maven signale une résolution DNS impossible pour des métadonnées Apache Nexus sans empêcher `BUILD SUCCESS`. |

Les deux `npm ci` dans les répertoires du projet et du thème signalent chacun les 3 advisories moderate hérités déjà documentés; aucun changement de dépendance. Un premier `npm ci` lancé par erreur à la racine a échoué faute de lockfile, sans modification; les installations correctes ont ensuite réussi. Les preuves locales ne remplacent pas la CI du head courant, dont l'approbation humaine est requise. Aucune opération AEM, aucun SDK ni service externe n'ont été exécutés; les limites des fixtures et les responsabilités sont détaillées dans [leur provenance](../lab/fixtures/README.md).
