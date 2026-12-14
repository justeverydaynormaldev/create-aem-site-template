# Reference Project — Architecture cible du MVP

> Statut : proposition soumise à revue (Issue #2). Ce document est un contrat de conception, pas une preuve de build, d'import AEM ou de compatibilité runtime. La première implémentation sera réalisée manuellement dans les Issues #3 à #7, avant le générateur (#8).

## 1. Produit et périmètre

Le Reference Project est un vrai projet de Site Template, original, autonome, fonctionnel et prêt à personnaliser. L'archetype le générera ensuite en remplaçant uniquement les paramètres d'identité autorisés. Aucun clone, fork, pin, patch ou téléchargement du Standard Site Template. L'IA est facultative; elle ne participe ni à la génération déterministe ni au build.

Cible : AEMaaCS Sites traditionnel, Page Editor, Quick Site Creation et livraison Publish. Adobe recommande EDS pour les nouveaux projets dans sa documentation Front-End Pipeline; EDS est volontairement hors périmètre. AEM 6.5, Forms, commerce, recherche, mécanismes multi-tenant, variantes multiples et thèmes partagés sont également hors MVP. Aucun backend custom, HTL custom, clientlib de thème spécifique, dépendance runtime au générateur ou réimplémentation des interactions Core.

## 2. Contrats Adobe vérifiés sur documentation et code public

| Contrat | Implication |
| --- | --- |
| Site Template Builder | Projet npm racine avec métadonnées name, version, title, description et autres champs documentés; module site/; previews/; files/ facultatif; theme/ facultatif chez Adobe mais présent dans notre MVP. |
| Build natif | Le builder officiel appelle le build de thème et Maven, produit site.zip, theme.zip, theme-sources.zip et package.json dans un ZIP versionné. Son alias -latest.zip n'est pas une release immuable. |
| Theme Builder | Le build frontend est libre de choisir ses outils; le contrat de sortie est dist/css/theme.css, dist/js/theme.js et dist/resources/ pour les assets. Les sources du thème sont un package npm autonome. |
| Live preview | Le proxy officiel remplace les ressources de thème d'un site AEM par les ressources locales; le watcher de compilation reste à configurer dans le projet. |
| Front-End Pipeline | Exécute npm run build et livre dist/; l'identité du package frontend est distincte du nom de l'artefact Site Template. |
| Core Components | Préserver le markup, les comportements JS, les versions de resource types, les content policies et le Style System. Tester le contrat réellement rendu. |

Les chemins ci-dessous sont notre design proposé. Les noms de propriétés, structures internes de provisioning, remapping et versions de composants doivent être prouvés dans #3/#6. Le code de la référence Adobe sert à comprendre ces contrats, pas à être copié. Le build officiel observé utilise aussi des répertoires files/ et previews/; les prévoir et vérifier le comportement exact de la version installée.

## 3. Structure cible du projet généré

```text
my-site-template/
├── .github/
│   ├── ISSUE_TEMPLATE/
│   ├── workflows/ci.yml
│   ├── workflows/release.yml
│   ├── agents/
│   ├── skills/
│   ├── copilot-instructions.md
│   ├── dependabot.yml
│   ├── pull_request_template.md
│   └── release.yml
├── docs/
│   ├── architecture.md
│   ├── component-catalog.md
│   ├── design-tokens.md
│   └── runtime-validation.md
├── files/
├── previews/
├── site/
│   ├── pom.xml
│   └── src/main/content/
│       ├── META-INF/vault/filter.xml
│       └── jcr_root/
│           ├── conf/<template-id>/
│           ├── content/<template-id>/
│           ├── content/dam/<template-id>/
│           └── content/experience-fragments/<template-id>/
├── theme/
│   ├── .github/
│   │   ├── copilot-instructions.md
│   │   ├── agents/
│   │   └── skills/
│   ├── src/
│   │   ├── tokens/
│   │   │   ├── primitives.css
│   │   │   ├── semantic.css
│   │   │   └── components.css
│   │   ├── foundations/
│   │   ├── components/
│   │   ├── resources/
│   │   ├── theme.scss
│   │   └── theme.ts
│   ├── scripts/
│   ├── tests/
│   ├── .env.example
│   ├── .gitignore
│   ├── package.json
│   ├── package-lock.json
│   └── README.md
├── scripts/
├── tests/
├── .editorconfig
├── .gitignore
├── package.json
├── package-lock.json
└── README.md
```

Dans le repository de l'archetype, placer ce projet sous reference-project/ (proposition). Ce sous-répertoire est le futur input du générateur, mais ne doit contenir aucune dépendance aux scripts, workflows ou chemins parents. Ne pas y initialiser un Git imbriqué. Le tester également après copie dans un dossier externe au repo. Les dossiers files/, DAM et XF ne contiennent que les ressources réellement nécessaires; ne pas créer de nœud global ni de contenu vide inutile. Les previews doivent être originales, représentatives et identifiées comme telles; pas de screenshots fictifs prétendant montrer AEM.

## 4. Site Foundation — Issue #3

- Un template éditable polyvalent (Content Page), un template type si nécessaire selon le contrat AEM, une page d'accueil neutre et une page de référence des composants, pour tester le rendu réel. Pas de contenu marketing de démonstration imposé.
- Header/footer basés sur des Experience Fragments et composants natifs si le provisioning et les références sont validés; aucune navigation custom. Ne pas les rendre nécessaires au premier import si le runtime ne les supporte pas.
- Une langue initiale configurable au futur scaffolding (proposition : en pour la référence). Structure de langue extensible, pas de duplication systématique ni de mécanisme MSM imposé au MVP.
- Catalogue initial proposé : Page et Container comme fondations; Title, Text, Image, Button, Teaser, Separator; Accordion, Tabs, Carousel; Experience Fragment et Navigation/Language Navigation si nécessaires au shell. Le catalogue élargi (Download, Embed, PDF Viewer, Content Fragment, List, etc.) sera priorisé selon les besoins. Pas d'obligation de supporter un composant non testé.
- Utiliser des proxies déclaratifs sans overrides si leur emplacement site-local et leur remapping Quick Site Creation sont confirmés. Ne pas ajouter de package /apps ou dépendre d'un déploiement full-stack. Si le modèle natif ne le permet pas, documenter l'alternative native et soumettre la décision avant tout changement de scope.
- Policies par composant et allowed components explicites; Styles authorables uniquement pour des variantes de présentation utiles et stables, pas pour changer le thème du site. Préserver IDs de styles et noms de classes après mise à jour.
- Scopes FileVault dédiés au template, jamais /conf, /content, /apps ou /libs en racine globale. Vérifier type de package, modes de filtre, paths et références (cq:conf, cq:template, cq:policy, DAM, XF, resource types, allowed templates) et remapping après création de deux sites distincts.
- Inventorier chaque composant avec resource type exact, version, policy, sélecteurs, dépendances natives et état de validation. Les versions exactes seront choisies à partir du runtime cible; aucune valeur non vérifiée dans le contrat.

## 5. Theme Foundation — Issue #4

Une seule identité neutre, responsive, accessible, prête à skinner. Pas de branding ni de variants multiples au MVP.

| Niveau | Responsabilité |
| --- | --- |
| Primitives | Palette brute, familles de polices, échelles d'espacement, tailles, rayons et dimensions. |
| Semantic | Surfaces, textes, action, focus, bordure, typographie et layout; les consommateurs ne connaissent pas les couleurs brutes. |
| Component | Tokens spécifiques uniquement quand un composant exige une décision distincte; fallback sur les semantic tokens. |
| Foundations | Reset ciblé, typographie, focus, layout responsive, styles de base. Pas de reset destructif pour l'authoring. |
| Components | Un dossier par Core Component supporté; CSS sur le markup natif, sans reconstruction du DOM ni duplication du JS Core. |

Convention de tokens proposée : --color-surface, --color-text, --space-*, --font-*, --radius-*, --button-*; sémantique stable, nommage anglais. Les valeurs et le catalogue exacts relèvent de #4; pas de schéma de tokens artificiellement volumineux. CSS custom properties pour les valeurs runtime; Sass pour modules et composition au build, pas pour résoudre des tokens dynamiques en constantes.

Light par défaut; dark via @media (prefers-color-scheme: dark), color-scheme cohérent, overrides sémantiques centralisés. Pas de JS pour détecter le mode, pas de toggle custom. Tester les contrastes, focus, zoom, reduced motion et états interactifs dans les deux schemes. Utiliser les classes et comportements AEM/Core existants; conserver le layout responsive natif, vérifier les grilles AEM et breakpoints avant d'ajouter des règles.

Entrypoints theme.scss et theme.ts. TypeScript vanilla uniquement pour des comportements frontend indispensables; une sortie JS existe même si le besoin initial est minimal. Pas de React, Vue, Tailwind ou runtime de framework. Pas d'assets dist hors contrat ni de dépendance à des CDN tiers pour le design neutre; polices système par défaut.

## 6. Tooling proposé — à valider par le build réel

| Outil | Décision proposée |
| --- | --- |
| Node.js | 22, ligne supportée dans la documentation Cloud Manager consultée; déclarer et aligner CI/pipeline. |
| npm | Lockfiles racine et theme séparés; npm ci pour installation contrôlée; pas de workspaces nécessitant le parent. |
| Java / Maven | Java 17 et Maven 3.9 comme cible de développement; compatibilité du plugin à tester, versions épinglées au build. |
| Adobe Site Template Builder | Dépendance dev racine, version publiée et épinglée après vérification; ne pas réimplémenter le ZIP natif. |
| FileVault Maven Plugin | Build content-package, versions compatibles avec le builder et validations natives; aucun profil de déploiement par défaut. |
| Adobe Site Theme Builder | Dépendance dev dans theme/ pour proxy et live preview. |
| CSS / JS build | Proposition : Dart Sass (modules SCSS) + esbuild (bundle TypeScript/JS); script Node minimal pour nettoyage, build et copie d'assets avec chemins stables; comparer à Parcel si la gestion des assets ou watch le justifie. |
| Lint / format | ESLint pour JS/TS, Stylelint pour CSS/SCSS, Prettier et EditorConfig; configuration minimale, pas de doublons de règles. |
| Tests | Node test runner pour les scripts/contrats; tests AEM et accessibilité séparés. Playwright/axe à introduire lorsque le scénario runtime ou une fixture représentative le justifie. |

Pourquoi Sass + esbuild : deux sorties explicitement maîtrisées sans bundler framework, pas de dépendance à un plugin de renommage Adobe Standard. Ce choix est une hypothèse d'implémentation, pas un benchmark. Valider le graph d'assets (URLs relatives depuis dist/css et dist/js, éventuels imports), sourcemaps sans données sensibles et mode watch avant de confirmer. Si la simplicité n'est pas au rendez-vous, retenir un bundler alternatif qui respecte le même contrat.

Les versions exactes des dépendances seront fixées dans #3/#4/#5, avec lockfiles réels et vérification de vulnérabilités. Le builder officiel observé peut installer des dépendances du thème lui-même : vérifier qu'il ne modifie pas les manifestes/lockfiles lors du packaging et échouer en CI en cas de drift. Pas de téléchargement de la référence Adobe.

## 7. Developer Experience

Commandes cibles (non implémentées) :

```bash
# À la racine du projet généré
npm ci
npm ci --prefix theme
npm run lint
npm test
npm run validate
npm run build

# Thème autonome, y compris après Download Theme Sources
cd theme
npm ci
npm run lint
npm test
npm run build
npm run live
```

Le build racine appelle le builder officiel, valide l'artefact et conserve un ZIP versionné unique de référence pour distribution; l'alias latest reste local. Le build theme ne dépend que de theme/. Le live utilise le proxy Adobe et un watcher de compilation; configuration .env locale basée sur .env.example (AEM_URL, AEM_SITE, AEM_PROXY_PORT selon documentation). Aucun credential dans Git, aucun environnement de production par défaut, aucune commande de publication implicite.

Les sources du thème téléchargées via le Site Panel doivent conserver le README, scripts, lockfile et tooling Copilot embarqués. La CI ne suppose pas que les fichiers cachés survivent au round-trip AEM; le vérifier réellement. Le nom NPM effectif du thème après provisioning et téléchargement est à relever; ne pas présumer qu'il est conservé. La sélection de version du thème et les changements de prefixPath restent natifs. Aucune association partagée forcée.

## 8. Identity et lifecycle

| Identité | Rôle |
| --- | --- |
| templateId | Identifiant stable et unique du Site Template, du package racine et des chemins sources de provisioning. |
| title / description | Métadonnées affichées dans AEM, sans effet sur les resource types. |
| templateVersion | SemVer de l'artefact de provisioning. |
| themePackageName | Identité du package frontend; valeur effective après création à vérifier. |
| themeVersion | Version des sources frontend; distincte du hash/version déployé par Cloud Manager. |
| locale | Langue initiale configurable, choix à valider au moment de générer. |

Le futur générateur doit remplacer uniquement ces paramètres et les références qui en dépendent, avec règles de validation, pas de search/replace global aveugle. Ne pas transformer les assets binaires. Refuser un répertoire non vide, chemins dangereux et collisions d'identité. Le mécanisme CLI et le nom npm final restent hors #2.

Trois cycles indépendants : archetype → projet Site Template → site provisionné / thème autonome. Une nouvelle version de ZIP ne migre pas un site existant. Une version de thème compatible ne doit pas modifier les pages, templates et policies. Les changements incompatibles de contrat nécessitent une migration explicite. Pas de promesse de mutualisation des thèmes ni de rollback tant que #6/#11 ne l'ont pas démontrée.

## 9. GitHub Native First — Issue #7

Le projet généré possède sa propre CI (PR/push main, lint, tests, build natif, contrôle du ZIP, upload artifact), Dependabot pour les manifestes npm racine/theme, Maven site et GitHub Actions, Issue Forms, PR Template, notes automatiques, workflow de release déclenché explicitement par tag et validant les artefacts. Permissions minimales, Actions épinglées, pas de secrets ni de déploiement. Aucune publication automatique sur npm ou AEM. La distribution effective et la licence relèvent de #10.

Settings, Rulesets, Projects et sécurité : documentation/CLI facultative et explicitement déclenchée, jamais de mutation de compte lors du scaffolding. Vérifier le plan et ne pas revendiquer un contrôle indisponible. Les workflows ne référencent pas le repository de l'archetype.

Le projet embarque des instructions Copilot, un agent Site Template et des skills ciblées (Site Foundation, Core skinning, tokens, packaging/QA). Le thème autonome embarque un agent Theme et les compétences frontend utiles. Pas de duplication des consignes; spécialiser selon le contexte, pas de droits de déploiement.

## 10. Quality Gates et Definition of Done

| Gate | Preuve attendue |
| --- | --- |
| G1 — Site | XML lisible, scopes dédiés, références cohérentes, catalogue versionné, absence de backend custom. |
| G2 — Theme | Build autonome avec lockfile intact, CSS/JS/ressources présents, URLs résolues, lint/tests, light/dark, aucun framework. |
| G3 — Package | Build Adobe officiel, métadonnées/identités cohérentes, archives imbriquées valides, pas de secrets ni chemins dangereux, sources autonomes, SHA-256 et provenance du commit. |
| G4 — Runtime | Sandbox AEM autorisé : import, création de deux sites distincts, édition des composants, publication, CSS/JS/assets, rendu responsive et a11y, download theme sources, build autonome, déploiement frontend et rollback natif si accessible. |
| G5 — Tooling | CI et artefacts du projet généré, config GitHub consommée nativement, docs d'utilisation; tester les instructions Copilot sans rendre l'IA obligatoire. |
| G6 — Generator | Après validation du reference-project, génération déterministe, paramètres valides, projet autonome en dossier externe, aucun accès réseau au Standard Site Template. |

Séparer les statuts offline et runtime. Une CI verte ne prouve pas G4. Consigner AEM/SDK/Core versions, résultats, limites et captures; pas de mise en production. L'absence d'un sandbox est un blocker de validation runtime, pas une raison d'inventer les résultats. Pas de release MVP présentée comme opérationnelle avant les gates nécessaires.

## 11. Décisions à revoir

- Composition exacte du catalogue de composants, structure de langue et header/footer : #3.
- Versions de resource types et mécanisme de proxies site-local : #3/#6.
- Token contract et choix définitif du bundler : #4/#5.
- Java/Maven/npm versions exactes et packaging sans drift : #5.
- Handoff autonome, workflows et release policy : #7/#10.
- Paramètres et distribution du générateur : #8/#10.
- Shared Themes et variants multiples : #11, recherche indépendante.

## Références officielles consultées

- [Site Template Builder](https://github.com/adobe/aem-site-template-builder) et [implémentation du packaging](https://github.com/adobe/aem-site-template-builder/blob/main/lib/modules/packageSiteTemplate.js).
- [Site Theme Builder](https://github.com/adobe/aem-site-theme-builder).
- [Site Templates](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/sites/administering/site-creation/site-templates).
- [Front-End Pipeline : contrat et Node.js supporté](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/implementing/developing/developing-with-front-end-pipelines).
- [Site Panel](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/sites/administering/site-creation/site-rail).
- [Core Components : guidelines](https://experienceleague.adobe.com/en/docs/experience-manager-core-components/using/developing/guidelines).
- [Adobe Standard Site Template](https://github.com/adobe/aem-site-template-standard) : référence consultée pour le module Maven et les scopes FileVault, jamais une dépendance.
