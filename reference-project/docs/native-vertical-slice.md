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

Ouvrir http://127.0.0.1:4173. Choisir EN/FR, contexte et espace; la préférence de couleur du navigateur fixe Light/Dark. Modifier les tokens dans theme/src/tokens, relancer le build ou le watch du thème et recharger le Lab. Les mêmes CSS/JS sont consommés par le Lab et le ZIP Adobe. Le Lab sert aussi les images et polices compilées à nom simple sous dist/resources, sans accès à des chemins arbitraires. Les fixtures utilisent le Hero/les hooks du catalogue; voir lab/fixtures/README.md. Aucune reproduction de Core JS.

```sh
npm run validate:site
npm test
npm --prefix theme run typecheck
npx playwright install chromium
npm run test:lab
npm run build
```

Le build natif assemble dans un répertoire temporaire une sélection bornée à Starter EN/FR sans Showcase (source inchangée), valide la sélection contre l'oracle de profils existant, puis appelle le vrai Adobe Template Builder, qui exécute npm install/build et mvn clean install. Résultat : dist/reference-site-0.1.0.zip et package-report.json (SHA-256, liste et empreintes de tous les fichiers Theme compilés, provenance CI, limites). La CI appelle node scripts/verify-package-report.mjs pour vérifier l’ensemble du dist testé par le Lab et l’empreinte du ZIP. Le ZIP contient site.zip, theme.zip, theme-sources.zip, package.json. Le staging est supprimé; les sources du thème sont réinstallées et rebuildées dans un autre répertoire temporaire indépendant, en dehors du projet et comparées aux octets compilés; une personnalisation de token est recompilée dans cette copie. Le build refuse toute option de profil hors de cette tranche; généralisation #5 Batch C/#8/#9. Aucun ZIP builder custom, ni distribution npm.

FileVault 1.4.0 valide avec le CND AEM 2026.06.0 de biz.netcentric.aem (dépendance de plugin uniquement, approche documentée par Adobe AEM Project Archetype); ce snapshot n'est pas le registre exact du runtime cible. Les quatre racines organisationnelles déclarées comme validRoots sont les parents natifs, pas des nouveaux filtres. La vérification inspecte les archives locales produites, allowlist explicite par fichier des sources du Theme, parité des fichiers JCR/binaires, filtre, metadata, scope et exclusion Showcase/Lab/secrets. Pas d'import réel.

## Limites

Le JS est un point d'entrée sans comportement custom, la fixture Hero charge un original DAM local; aucune ressource de thème autonome supplémentaire n'est nécessaire à cette tranche. Les cas complets de responsive, accessibilité, interactions Core, sources/authoring et Live Development restent à qualifier dans le scope approuvé. G1 package-level intégral/G2/G3 complets restent ouverts; G4 #6, G5 #7, G6 #8/#9. La reproductibilité binaire de l'archive n'est pas revendiquée. Les assets et fixtures ne constituent pas un site AEM rendu; pas de promesse de compatibilité runtime.

## Pilote Batch B — Core Download

Le skin neutre de `.cmp-download*` réutilise les tokens, couleurs, rayons et états de focus du thème. Il compose les propriétés native en grille adaptative, enveloppe les textes longs et laisse l'action comme lien natif avec état `hover` et `:focus-visible`. Aucun Style ID n'est ajouté à la policy `download.default`.

Le Lab contient des fixtures EN/FR complètes, partielles et minimales. Elles sont des simulations HTML originales fondées sur les hooks HTL Core Download v2 2.33.0; les liens pointent vers des PDF locaux nommés `download.local-pdf`. Cette couverture ne reproduit pas le DownloadServlet, les headers HTTP, les permissions ou l'authoring AEM et ne constitue pas une preuve runtime.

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
