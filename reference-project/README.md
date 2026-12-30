# Reference Site — Site Template

Site Template AEM natif et autonome. Le projet généré est destiné à être développé et packagé indépendamment de l'initializer qui l'a créé. **Le Lab est un aperçu offline de fixtures, pas un rendu ni une validation runtime AEM.** Le package est privé et non publiable; `0.1.0` est une identité de contrat pré-release, pas une release.

## Démarrage rapide — projet AEM

Prérequis : Node.js 22 (au moins 22.12), npm 10.9.4, Java 17 et Maven 3.9+. Les installations et le build ont besoin d'un accès aux registres npm et Maven. Depuis la racine du projet :

```bash
npm ci
npm ci --prefix theme
npm run validate:site
npm test
npm --prefix theme run typecheck
npm run build:theme
npm run build
node scripts/verify-package-report.mjs
```

Le build produit `dist/<templateId>-<version>.zip` et `dist/package-report.json`; le vérificateur contrôle le rapport, le hash et les métadonnées du package. Pour les tests navigateur du Lab, installer Chromium avec `npx playwright install chromium`. Sur Linux, des bibliothèques système peuvent être nécessaires; la CI Linux installe les dépendances avec `npx playwright install --with-deps chromium`. Les environnements non vérifiés, notamment WSL, ne sont pas certifiés ici. Le ZIP et son rapport sont des sorties locales; ces commandes ne lancent pas AEM, ne déploient et ne publient rien.

### Repères du projet

- `site/src/main/content/jcr_root/` : contenu JCR et structure source du Site Template natif.
- `manifests/` : contrats et sélections déclaratives du site.
- `theme/` : thème autonome; commencer le skinning dans `theme/src/tokens/_primitives.scss`.
- `lab/` : fixtures et serveur local d'aperçu offline.
- `scripts/` : validations, build du package et vérification du rapport.
- `tests/` : suites source, distribution et Lab.
- `.github/` : workflows et modèles GitHub livrés avec le projet. Pour les utiliser, placer le projet à la racine d'un dépôt GitHub et vérifier ses réglages; les fichiers imbriqués dans un autre dépôt ne créent pas de workflow actif.

Pour le contenu, commencer dans `site/src/main/content/jcr_root/` et les contrats correspondants dans `manifests/`. Pour l'apparence, éditer les tokens dans `theme/`. Ce projet généré est le produit consommable : une fois créé, il garde ses sources, ses dépendances verrouillées, ses validateurs et son package, sans dépendre du checkout parent ni de l'initializer. L'initializer est le générateur en amont, pas un outil requis pour le développement quotidien.

### Parcours de personnalisation du thème et Lab

Après les deux installations `npm ci`, compiler le thème, puis lancer le Lab dans le premier terminal :

```bash
npm run build:theme
npm run lab
```

Le serveur écoute par défaut sur `http://127.0.0.1:4173`. Dans un second terminal, démarrer la compilation surveillée :

```bash
npm --prefix theme run watch
```

Éditer `theme/src/tokens/_primitives.scss`, puis actualiser manuellement le navigateur. Choisir la langue et le contexte dans le Lab pour parcourir les fixtures; le contexte change les styles présentés, pas le contenu JCR. Il n'y a pas de promesse de rafraîchissement automatique du navigateur. Les rôles de couleur sont distincts : `--brand-accent: #315b4a` alimente l'accent du mode clair, tandis que `--brand-accent-light: #a9d1b8` est l'accent du mode sombre via les tokens sémantiques. Le mode sombre peut être prévisualisé avec la préférence de couleur sombre du navigateur/système; `#f2b36d` est une alternative d'accent pour ce mode. Après la personnalisation, arrêter le Lab manuel avant les tests navigateur, installer Chromium si nécessaire, puis reconstruire, valider et packager :

```bash
npm run build:theme
npm run validate:site
npm test
npm --prefix theme run typecheck
npm run test:lab
npm run build
node scripts/verify-package-report.mjs
```

`npm run test:lab` démarre son propre serveur sur le port 4173 et échoue si le Lab manuel y tourne déjà. Le Lab ne sert que des fixtures locales : aucun proxy, site live, déploiement ou runtime AEM n'est impliqué. Voir le [guide de build et Offline Lab](docs/native-vertical-slice.md) pour les limites et profils.

### GitHub et aide facultative

Une fois ce projet placé à la racine d'un dépôt GitHub, activer Actions et Dependabot selon les réglages et capacités de ce dépôt. La CI native valide les PR, les push sur `main` et les tags `v*` ; les tags lancent les mêmes contrôles et déposent le ZIP et le rapport comme artefacts CI pendant sept jours. Elle ne crée ni tag ni release, ne publie aucun package et ne déploie rien. Les formulaires d'issues, le modèle de PR et les catégories de notes de release sont fournis, mais ne configurent pas automatiquement les protections, permissions ou réglages du dépôt.

Les instructions Copilot, l'agent Site Template et ses skills dans `.github/` sont facultatifs. Les sources de vérité restent `site/` et `manifests/`; aucun outil IA n'est requis. Le Theme autonome contient ses propres instructions et compétences dans `theme/.github/`.

## Baseline source-level et validation détaillée

Les quatre commandes appelées par `npm run validate:site` sont `validate:site:static` (L1), `validate:site:contracts` (L2), `validate:site:inventory` (inventaire sémantique L2) et `validate:site:provisioning` (simulation L3 reference-profile). Les rapports JSON et codes de sortie signalent les écarts bloquants; `npm test` exécute aussi les fixtures positives/négatives des profils et du Delivery Contract. L'installation utilise le lockfile; les tests n'ont pas besoin d'AEM, de scripts du repository parent ni du Standard Site Template. La suite Foundation CI applique également ces validations.

- Six manifestes et six schemas draft-07; 3 Template Types, 9 Editable Templates, 29 policies, 890 mappings, 17 Style IDs et 27 Developer Contracts Core Components 2.33.0.
- 19 out-of-the-box candidates, 7 site-configured et 1 external-service; 20 `implemented` et 7 `specified` (PDF Viewer, TOC, cinq Forms), tous `experimental`. Les preuves L2 automatisées sont des snapshots source-level liés à la baseline et à la CI; elles ne remplacent pas les tests à réexécuter. Les preuves L6 restent non exécutées.
- Reference-source Starter EN/FR : 4 pages éditoriales, 2 erreurs 404, 6 XF masters, 5 originaux DAM, 4 CF et 1 modèle, plus 24 pages Showcase dans la source (exclues par défaut des distributions). Aucun formulaire/TOC/PDF Viewer actif sans prérequis.
- Quatre scopes FileVault tenant-local : `/conf/reference-site`, `/content/reference-site`, `/content/experience-fragments/reference-site`, `/content/dam/reference-site`. ACDL natif/tenant-root, aucun proxy, backend, HTL, code OSGi ou configuration réseau déployable.
- L3 simule Alpha/Bravo sur le graphe réel : 9 invariants PASS, INV-08 partiel dans le rapport autonome et complété par 21 tests dédiés profils (9 combinaisons supportées et 3 rejets fail-fast); 22 fixtures G1.14 et [Delivery Integration Guide](docs/delivery-integration-guide.md). Ces preuves ne génèrent ni ZIP, ni site ni infrastructure.

Le modèle DocView (`scripts/validation/repository-model.mjs`) préserve namespaces, types explicites, cardinalité, provenance, ordre inline et binaires JPEG/PNG/PDF dans le sous-ensemble supporté. Ajv valide les schemas, saxes parse XML. Types JCR implicites, node types, ordre inter-fichiers, import modes et assemblage natif restent à vérifier; aucun parseur JCR exhaustif. Ni G1 complet, ni résolution effective des policies, ACL, authoring/rendu, publication, HTTP ou G4 certifiés. Build FileVault et ZIP #5, runtime #6, générateur #8, matrice intégrée #9; thème/Lab #4. Aucune activation des POC optionnels.

## Historique des increments et preuves natives

Les sections ci-dessous conservent les preuves, résultats et limites tels que consignés à chaque batch. Les formulations « prochain batch », portées partielles et chiffres intermédiaires sont historiques; la baseline actuelle est celle décrite ci-dessus.

### Références de sérialisation

Contrats inspectés dans [Apache Jackrabbit FileVault, commit db9ad637](https://github.com/apache/jackrabbit-filevault/tree/db9ad637990df79324a27c4a48342a36e03271bc), `vault-core/src/main/java/org/apache/jackrabbit/vault/util/DocViewProperty2.java` (blob d800d7095dab43c8ad0684cbb5c62a5857054f71) et `PlatformNameFormat.java` (blob 7713cf384b07e1e82e5925d83c21fedbdd0d2322). Implémentation JS originale et fixtures synthétiques; aucune dépendance à ces sources lors des tests. Cette inspection n'est pas une équivalence démontrée avec toutes les versions FileVault.

## Vertical Slice A — périmètre

Deux types (`standard-page`, `experience-fragments-base`), trois templates (`home-page`, `experience-fragments-header`, `experience-fragments-footer`), quatre variations XF localisées et deux Home EN/FR. Les pages actuelles contiennent Title et Text; le squelette initial Home contient Teaser Featured et section Container, sans image ni lien fictif. Le shell standard utilise `root/header/main/footer`. Les allowlists de cet incrément sont volontairement partielles, à compléter en phases 04/05 selon SF2.2. Page policy promotional par classe native; ID numérique stable 100070001 alloué à Teaser Featured, non recyclable. La policy native XF Page est une dépendance plateforme, pas un 28e Core Component. Fingerprint SHA-256 de la représentation canonique du sous-arbre inline (propriétés triées, types, cardinalité, ordre enfants conservés). Pas de normalisation aveugle des références. Les valeurs de policy et les mappings descendants ne sont pas certifiés à l'exécution.

## Vertical Slice B — DAM et composition

Deux originaux JPEG grayscale, illustrations géométriques procédurales créées pour ce projet sans source tierce : images/shared/hero.jpg (2560×1440) et editorial.jpg (1600×1200), 23 396 octets au total. Aucun asset Adobe ou WKND réutilisé. Provenance, métadonnées et SHA-256 dans asset-catalog.json; vérification des droits avant publication publique. Les originaux sont stockés avec le modèle natif dam:Asset/jcr:content/renditions/original + original.dir/.content.xml observé au commit Adobe 2470e4fd (asset.jpg/.content.xml blob 2977b306 et original.dir blob 8f1b8c8f). Pas de renditions artificielles ni traitement AEM simulé. L1 vérifie les marqueurs JPEG, dimensions, taille, MIME, checksum et métadonnées; ce n'est pas un décodeur complet. Budget SF4.4 : 2 MB décimaux (2 000 000 bytes), hors renditions et CF. Logo/PDF restants en Phase 06. Hero Featured H1 avec CTA explicite vers la Home de l'autre langue (aucune page About créée prématurément); Title H2, Text et section Image + deux Teasers éditoriaux sans liens fictifs. Alt localisés. Image policy et Teaser image delegate : largeurs SF3.3, qualité 82, Web-Optimized Image Delivery, lazy loading natif, Dynamic Media off. Clientlib Image v3 déclaré en Page policies, aucune catégorie Data Layer additionnelle. Text policy RTE initiale, couverture partielle des intentions SF3.3. Les mappings/allowlists restent partiels; application effective des policies, image processing, renditions et rendu à vérifier en #6. RTE avancé et intégralité des styles/policies à compléter en phases 04/05.

## Phase 04 A — Template Expansion

Trois Template Types et neuf Editable Templates matérialisés. Standard Page conserve Header/Footer XF et Freeform Page n'impose aucun chrome. Le type XF générique est réutilisé pour le nouveau Content XF. Les squelettes initial content ne contiennent ni texte éditorial localisé, ni lien ou asset fictif. Article: Breadcrumb/Title/Text; Landing: Featured Teaser, Container et Button; Error: Title/Text/Button; Content et Blank libres. Page contexts editorial et utility et policies Container article/error introduits; Breadcrumb v3 policy startLevel 2, showHidden false, hideCurrent false. Button v2 n'a pas besoin d'une policy vide; styles en incrément C. Contrats natifs inspectés au tag Core 2.33.0 : Button README blob 85326b50e5d7d757145e4c3e01059d064f099ed0, Breadcrumb README blob f088281977fd19443a71940c9b8eab23933100b5. Les allowlists page/XF à la racine sont séparées; aucune page About/404 ni Shared XF n'est encore instanciée (Phase 06). Les contextes et mappings restent partiels; la matrice complète appartient à l'incrément B. Pas de preuve du Template Editor ni de résolution runtime.

## Phase 04 B — Authoring Governance

Les neuf contextes SF2.2 sont matérialisés : sept policies Container (root, main, header, footer, article, error, default), trois policies natives Accordion/Tabs/Carousel partageant l'allowlist Panel et une Form Container policy. Main et Container : 22 composants, Article : 20, Header/Footer : 10 chacun, Error : 6, Panel : 14, Form : 4. Root : Container/XF structurels, verrouillé. Page est structurel; les quatre champs de formulaire sont uniquement autorisés directement dans Form. Les composants conditionnels restent conditionnels. Accordion : heading h3, h2–h6 autorisés; singleExpansion relève de l'instance, pas de policy. Carousel : autoplay false, autopauseDisabled false. Form : aucune action ni service configuré. Aucun formulaire opérationnel provisionné.

Les mappings par resource type couvrent les policies actuellement matérialisées dans les contextes, avec un niveau de descendants explicite pour Container/Panel et les mappings nommés Hero/Section. Les policies futures et clientlibs site des familles seront intégrées en C/Phase 05; aucune policy vide inventée pour des composants sans contrat natif établi. Les allowlists natives ne garantissent ni résolution récursive à profondeur arbitraire ni enforcement de sécurité; vérifier Template Editor et composants directs en #6. Le pattern source est le Standard Site Template figé (home-page/policies/.content.xml blob ea4ad4c21d6c205df199a155a3b8e440b5c2d984). Aucun composant caché Panel Container ajouté au catalogue.

Sources Core 2.33.0 : [Panel Container descriptor](https://github.com/adobe/aem-core-wcm-components/blob/core.wcm.components.reactor-2.33.0/content/src/content/jcr_root/apps/core/wcm/components/panelcontainer/v1/panelcontainer/.content.xml) blob 3dcc8c6498fa365707f5c0e0cbc871eee366999f et design dialog blob 671ebdc33e485c406fa94feae91cb86e87c7dd72 (components); Accordion README 8ca8870081b2c43453a9eedd5cf19cbf1b68b3bd, Tabs bfe05c7bdd226807ee280b3fad6f0487b4b56e43, Carousel ea12ad1095807cde2c47dfe31a5e737388a35d09, Form Container c081e3581ac0461d79c7662ce7d567ee039a1a98. Les trois composants interactifs héritent du Panel Container natif; chemin candidat commons/editor/dialog/panelcontainer infructueux, remplacé par le chemin réel panelcontainer/v1/panelcontainer. Les contrats complets d'édition, clientlibs et fonctionnement restent Phase 05/#4/#6. Les fingerprints modifiés sont conservés dans le catalogue; la baseline pré-release précédente est dans l'historique Git. Aucun upgrade runtime implicite.

## Phase 04 C — Intent-driven & Context-aware Style System

17 intentions sélectionnables, huit familles, neuf groupes logiques. Page : quatre contextes (Default sans classe spécialisée; Editorial, Promotional, Utility via cq:styleDefaultClasses). Page contexts ne sont pas des sélections éditoriales et n'ont donc pas de Style ID artificiel. Container : deux groupes exclusifs Context et Width, combinables entre eux; six policies éditables partagent les mêmes IDs, root verrouillé sans style sélectionnable. Title/Text/Button/Teaser/Image/List/Separator : groupes SF2.3 et classes publiques. Accordion/Tabs/Carousel restent neutres, sans entrée Default artificielle. Default des autres composants = aucune sélection; Button non stylé doit être rendu avec l'intention Primary par le futur thème (#4), sans ajouter une classe Primary permanente qui entrerait en conflit avec Secondary/Tertiary. Aucun CSS livré ici. Pas de modification des sélections existantes; 100070001 reste Teaser Featured. Allocation explicite des autres IDs versionnée dans le registre et les tests, pas un calcul au build. componentId et group sont obligatoires dans le schema existant; les IDs restent des strings numériques comme dans le template de référence. Aucun nouveau manifeste. Les trois policies Button/List/Separator sont introduites pour leur Style System natif, contrats fonctionnels complémentaires en Phase 05. 24 policies et 685 références cq:policy au total dans les types/templates.

Sources : Standard Site Template commit 2470e4fd, policies blob 0c7d09d822b4b55a906dd13d1e8e4d8347558e71 (style IDs String, cq:styleGroups/cq:styles et classes Page). Core 2.33.0 design dialogs, tous avec styletab natif : Button db35416a92e2ab4ea1490fad7489ca25adefb2c9, List 6a6943c1ce8c2fb628291208c07866ca9e262516, Separator 7e6327ed6640d8e66f9b08d0028cb236ba62bb8c, Title 4e9d40963f2fa164ffd6bb458d465542e2631d22, Text b16d74581c9a3947050b40d3a7809d3637cecef9, Image 3b1558e048343cc9aabcc9a6052ec5e4a5635a7e, Teaser f5211e6cbc8f02a9cc33dd6ffcb03dc3f5a219f0, Container 12f785e3c575a04e9773a1338f065dbdd672ca3e. Le validateur source contrôle registre, types, groupes exclusifs, cohérence des policies et sélections compatibles par composant; il ne résout pas les policies effectives dans AEM. CSS et rendu #4, Style Selector, decoration wrapper et combinaison réelle #6. La règle de stabilité est spécifique à la baseline Reference Project; le mode customized devra distinguer les extensions locales lors de la généralisation des validateurs.

## Phase 05 A — Foundations Developer Contract

Page v3 et Container v1 disposent maintenant des champs détaillés SF3.4 : policyRefs, authoringContexts, theme (rootSelector, hooks, styles et limites), dependencies, configuration (mécanisme, valeur, scope, état, evidenceIds), prerequisites et evidenceRefs enrichies (niveau, méthode, tag, blob SHA, limites). Le schema reste compatible avec les 25 entrées à détailler; le validateur impose les champs pour les familles livrées. Page : `body` natif, pas de `.cmp-page` inventée; skip link `#main-content`, ACDL CAConfig, clientlib skip link native et Image v3 actuellement configurée. Container : `.cmp-container`, layout simple/responsiveGrid, backgrounds désactivés, ID/role, allowlists et styles. Les 12 colonnes sont une cible SF3.3, non une preuve de configuration JCR : aucun `columns` arbitraire ajouté; CSS #4 et runtime #6. La source HTL confirme role="main" et non un élément `<main>` systématique. Le catalogue ne prétend pas décrire tous les attributs Adobe, seulement le contrat supporté. Aucune modification des artefacts JCR dans ce batch; les preuves upstream sont au tag Core 2.33.0 et blobs enregistrés dans le catalogue. Les références d'exécution locales restent not-executed dans le manifeste jusqu'à consolidation des résultats CI; l'exécution CI est la preuve indépendante, pas un statut runtime. Les deux composants restent experimental/implemented, readiness 19/8 inchangée. Le contrôle strict des clientlibs Page sera étendu avec chaque famille; aucune bibliothèque Core recopiée ni injection custom. Les 25 autres entrées restent à détailler. L2 vérifie les champs, la parité des références, les preuves et les valeurs de configuration source. Pas de certification G1 ou runtime.

## Phase 05 B1 — Editorial primitives

Title v3, Text v2, Button v2 et Separator v1 : Developer Contracts détaillés, sources Core 2.33.0 avec blobs dans le catalogue. Title H2 par défaut, allowedTypes H1–H6, title/link natifs; catégorie title.v2.editor chargée par le dialogue, pas dans la Page Policy. Text : .cmp-text, .cmp-text__paragraph seulement pour le plain text; RTE sémantique, feature strings scalaires (format, links) conformes au dialogue et à la référence Adobe figée, H2–H6/p/blockquote, listes, subsuperscript, specialchars, table; styles arbitraires et justify désactivés, sourceedit absent. La disponibilité effective des boutons RTE et l'accessibilité des tableaux restent #6; aucun HTML source arbitraire ajouté. Button : ancre si lien valide, sinon button type=button, pas d'action implicite; Primary visuel par défaut à livrer en #4; icônes stylées par le thème. Separator : isDecorative false explicite dans la policy (default natif confirmé); instance opt-in, hr et ARIA natifs. Deux fingerprints modifiés; aucun nouveau Style ID, policy ou mapping. Les propriétés d'instance décrivent le contrat supporté, pas une permission de contenu arbitraire. L2 checks des valeurs et des sélections source; pas de runtime ni G1. 6/27 contrats détaillés. B2 Image/Teaser; B3 Download/Embed/PDF Viewer. Readiness 19/8 inchangée.

## Phase 05 B2 — Image & Teaser

Image v3 / Teaser v2 : Developer Contracts détaillés (8/27), preuves Core 2.33.0 figées dans le catalogue. Image v3 est le délégué du descripteur Teaser natif; pas de proxy ni clientlib Teaser site inventée. Le thème utilise le markup conditionnel image/lien/légende, Teaser contenu avant image, titre/lien/CTA et styles publics existants. Pas d'art direction responsive ni de sélecteurs non natifs garantis.

Policies Image/Teaser : mêmes largeurs en tableau de strings consommé par le modèle, JPEG quality Long 82, préférence Asset Delivery true, fallback Adaptive Image Servlet natif, Dynamic Media classique off et lazy loading activé. Asset Delivery est conditionnelle (service et asset éligibles, code hérité désactive la livraison si paramètre policyDelegatePath présent); la résolution effective du délégué, les URLs et renditions doivent être observées en #6. Remote assets/NextGenDynamicMediaConfig distinct de enableDmFeatures, opt-in plateforme; aucun service, OSGi ou référence distante provisionné. Crop : le descripteur v3 présente le drop target et reset imageCrop mais ne configure pas le plugin inline de v2; ne pas promettre son UI, vérifier v3 en #6. sizes dépend du layout #4; aucune valeur arbitraire. La catégorie site Image v3 est déjà dans les quatre Page policies, editor/design natifs seulement; XF autonome à valider en #6, ne pas présumer le contrat de la Page XF plateforme.

Deux corrections de policy : isDecorative false et altValueFromDAM false explicites (alt contextuel/localisé, héritage DAM opt-in), showTitleType true dans Teaser (condition native indispensable à l'override de titre H1 des Hero, H2 demeure le défaut). Le Hero Home/Landing initial content et Home EN/FR reçoit disableLazyLoading true ciblé, sans désactiver le lazy loading global; LCP à mesurer #6. Deux fingerprints seulement modifiés, aucun nouveau Style ID, policy ni mapping. CTA natifs, liens locaux existants et labels vérifiés; aucune prétention de rendu HTML ou d'accessibilité effective. L2 contrôle la parité des valeurs typées, la dépendance Image, les Hero, le statut remote/crop et la catégorie site. Données sources ≠ certification G1/runtime. B3 Download/Embed/PDF Viewer; readiness 19/8 inchangée.

## Phase 05 B3 — Download, Embed & PDF Viewer

Batch Content & Media complet au niveau Developer Contract (11/27). Contrats détaillés sur Core 2.33.0, preuves natives versionnées; les trois composants restent experimental, readiness 19/8 inchangée.

- **Download v2** : policy native download.default, allowUpload=false (restriction du dialogue, pas une ACL), titleType=h3 (default natif), displayFilename/displayFormat/displaySize=true si données disponibles. DAM tenant-local; title/description propres à l'instance ou hérités de l'asset, actionText, inline opt-in, attachment par défaut. Le modèle v1 partagé par v2 et DownloadServlet produisent des URLs coredownload; vérifier MIME, Content-Disposition, accès/Dispatcher et headers conditionnels en #6. Markup conditionnel (liens, dl, description); pas de hooks ACDL inventés. Aucun nouveau binaire ni document fictif, PDF neutre à provisionner en Phase 06.
- **Embed v2** : policy native embed.default restrictive, urlDisabled=true, embeddablesDisabled=true, htmlDisabled=true et allowedEmbeddables String[] vide. Le modèle partagé v1/v2 applique les flags uniquement si currentStyle est disponible; le datasource d'authoring lit la liste allowedEmbeddables mais le modèle de rendu ne la valide pas. Ne pas traiter une Content Policy comme une frontière de sécurité. Aucun Embed provisionné, provider, HTML libre, processor, embeddable custom, OSGi, assouplissement CSP ou intégration externe par défaut. Opt-in site après approbation sécurité/consentement, source HTTPS de confiance, vérification réelle #6.
- **PDF Viewer v1** : aucun Design Dialog dans le répertoire upstream figé; aucune policy fictive ni mapping. CAConfig native com.adobe.cq.wcm.core.components.internal.services.pdfviewer.PdfViewerCaConfig, clientId requis et reportSuiteId optionnel (vide par défaut). Emplacement tenant-local /conf/<tenant>/sling:configs, liaison sling:configRef existante à vérifier en #6. Aucun clientId, reportSuiteId, CAConfig PDF ni instance viewer provisionnés; activation différée. Modes FULL_WINDOW, SIZED_CONTAINER, IN_LINE et options natives par instance documentés. La catégorie locale core.wcm.components.pdfviewer.v1 est ajoutée aux quatre Page policies, pas d'insertion globale du SDK externe : le JS natif n'ajoute le script View SDK qu'en initialisant un viewer rendu; le HTL exige client ID et documentPath. SDK, réseau, enregistrement domaine, CSP/consentement, comportement réelle et accessibilité à vérifier #6; Download natif comme alternative éditoriale, aucune garantie de contrôle d'accès via les options showDownloadPdf/showPrintPdf. XF autonome et CSS SDK à vérifier #4/#6. Le contrat PDF reste specified (service non provisionné), sa clientlib locale est matérialisée.

Deux policies natives ajoutées (26 au total), 125 mappings contextuels (810 cq:policy au total), quatre fingerprints Page modifiés pour la catégorie PDF Viewer; autres 20 fingerprints existants vérifiés inchangés. Aucun changement des allowlists, aucun nouveau Style ID, manifeste, dépendance NPM ou runtime custom. L2 vérifie les types/valeurs, les modes restrictifs, la parité des mappings, l'absence d'instances Embed/PDF et CAConfig PDF, l'absence de file child direct pour Download et la présence de la clientlib locale. Fixtures de mutation synthétiques uniquement; preuve CI ≠ runtime/G1. Phase 05 C : Interactive (Accordion, Tabs, Carousel).

## Phase 05 C — Interactive

Accordion v1, Tabs v1, Carousel v1 : 14/27 Developer Contracts détaillés, readiness 19/8 inchangée. Tous héritent du Panel Container natif caché (pas de 28e composant). Les trois policies existantes conservent les 14 Allowed Components du contexte Panel; Main, Article et Container seulement autorisent ces composants. Aucun nouveau mapping/policy/Style ID. Les panels sont des ressources enfants directes, ordonnées, avec titre `cq:panelTitle` puis `jcr:title`. Les références de sélection source doivent cibler les noms d'enfants; aucun wrapper ou moteur custom.

- Accordion : heading H3, H2–H6 autorisés, `singleExpansion` false natif par défaut, `expandedItems` String[] (aucun ouvert sans sélection). Option single expansion par instance; la baseline rejette plusieurs sélections simultanées dans ce mode.
- Tabs : `activeItem` par instance, fallback sur le premier composant enfant reconnu par le runtime natif. Labels localisés, tablist/tab/tabpanel et gestion clavier/ARIA natifs.
- Carousel : même `activeItem`; autoplay et autopauseDisabled false explicitement en policy. Opt-in autoplay par instance, delay natif 5000 ms et controlsPrepended false (policy seulement); previous/next et play/pause conditionnels natifs. Label et options ARIA du dialogue natif; comportement, reduced motion, focus et accessibilité à vérifier #4/#6.

Les quatre Page policies incluent les catégories `core.wcm.components.accordion.v1`, `core.wcm.components.tabs.v1`, `core.wcm.components.carousel.v1` en plus d'Image et PDF Viewer. Accordion/Tabs déclarent une dépendance transitive `core.wcm.components.commons.site.container`; Carousel ne la déclare pas. Pas de duplication directe de la catégorie commune, pas d'editor clientlib en livraison. XF autonome, ordre réel, clientlib manager et intégration thème restent #4/#5/#6. Preuves source Core 2.33.0 et blobs dans le catalogue; quatre fingerprints Page modifiés, 22 inchangés. Validation L2 et fixtures de mutation synthétiques (policies, références, champs typés, allowlist, catégories); aucune certification runtime/G1, aucun Showcase provisionné avant Phase 06. Next : Phase 05 D — Reusable & Dynamic (Experience Fragment, Content Fragment, Content Fragment List, List).

## Phase 05 D — Reusable & Dynamic

18/27 Developer Contracts détaillés, Core Components 2.33.0. Experience Fragment v2, Content Fragment v1 (divergence v2 résolue par descriptor et model natifs), Content Fragment List v2, List v4. Readiness 19/8 inchangée. Aucun nouveau manifeste, policy, mapping ou Style ID; une seule policy List modifiée (fingerprint List; 25 inchangés). Aucun nouveau contenu livré en Phase 05 D : modèle content-item, 4 CF et leurs instances Showcase restent Phase 06/SF4.5. Les contrats sont en catalogue et les fixtures de références synthétiques isolées ne simulent pas un import FileVault ou DAM.

- XF : fragmentVariationPath vers variation web locale (page, pas /jcr:content); template localization/fallback natifs uniquement. Les masters Header/Footer existants EN/FR et leurs références de structure à la langue default sont conservés. Aucun algorithme de localisation ajouté; vérifier runtime #6. Ne pas styler les classes privées xf-*.
- CF : fragmentPath vers DAM tenant-local avec cq:model catalogué; variationName master par défaut, elementNames ordonnés; modes standard multi et singleText, grille interne dam/cfm/components/grid native. Le tag 2.33.0 contient aussi VCF (Visual Content Fragment) : HTL conditionnel et catégorie site core.wcm.components.contentfragment.v1 exécutant vcf.js (fetch externe). Hors baseline approuvée, aucun service/VCF template/activation/clientlib globale. Pas de policy fictive pour CF et CF List (leurs design dialogs ne justifient pas d'override ici).
- CF List : modèle/dossier DAM tenant-local explicites pour requête; natif sans parent cherche /content/dam, à éviter. elementNames/tagNames, orderBy propriété JCR exacte (`jcr:content/data/master/title` pour exemple SF4.5), sortOrder asc, max initial recommandé 12 par instance (défaut natif -1 = tous; pas de policy inventée). Réutilise le template CF v1, variation master, pas de clientlib site distincte; QueryBuilder natif, pas de moteur custom ni GraphQL.
- List : quatre modes children/static/search/tags autorisés (fixed = static), linkItems true dans policy explicitement; showDescription/showModificationDate false, displayItemAsTeaser false, date format natif yyyy-MM-dd. Max initial recommandé 10 par instance dynamique (0 natif = sans limite); v4 static multifield `static/item*/linkURL,linkTarget,linkText` ignore maxItems. Upstream supporte pages legacy, nouveau contenu baseline utilise le multifield v4. Featured reste intention visuelle indépendante de la délégation Teaser v2. Pas de clientlib site; catégories d'édition natives uniquement.

L2 contrôle les valeurs/flags, références et périmètre tenant-local, types, modes, absence de category CF/VCF globale, champs de modèle et sort natif dans un graphe synthétique. Les contrôles de source ne sont pas une ACL ni une preuve de requêtes, d'autorisation ou de performance. Le contenu et son modèle réel/fingerprint/Allowed Models, remapping et profils restent Phase 06/07; skin #4, package #5, runtime #6. Next : Phase 05 E — Navigation.

## Phase 05 E — Navigation

22/27 Developer Contracts détaillés, readiness 19/8 inchangée, Core Components 2.33.0. Trois nouvelles policies natives Navigation, Language Navigation et Table of Contents (29 total), 80 mappings contextuels (890 cq:policy total), aucune modification de la matrice Allowed Components ni nouveau Style ID. Quatre fingerprints Page changés pour CSS native Breadcrumb; les 22 autres vérifiés inchangés. Navigation et Language Navigation ne possèdent pas de catégorie site dédiée. Navigation v2 réutilise l'editor v1 (jQuery author uniquement, pas dans livraison). Breadcrumb v3 recommande la catégorie CSS de base `core.wcm.components.breadcrumb.v2` (descripteur et breadcrumb.less natifs vérifiés), incluse une fois dans chaque Page policy; ordre de skin à vérifier #4/#5/#6.

- Navigation : root explicite par instance sous la racine de langue, aucune root globale ou locale EN forcée en policy partagée; structureStart 1, structureDepth 2, collectAllPages false, disableShadowing false. PageFilter, redirect et localisation sont natifs; fallback éventuel vers root configurée à vérifier. Les quatre XF header/footer gardent leurs racines locales et reçoivent des labels d'accessibilité distincts EN/FR.
- Language Navigation : policy root tenant, depth 1 pour profil simple (MSM off), root remappable #7/#8. Switcher seulement si plusieurs langues en provisioning; les deux Header XF conservent leurs instances et reçoivent un label localisé. Le modèle tente un chemin relatif identique puis retombe sur la racine de la langue cible; slugs traduits et redirections des racines, hreflang et URLs publiques à vérifier #6, pas de moteur de traduction.
- Breadcrumb : policy existante inchangée, startLevel 2 (langue; 0=/content, 1=tenant), showHidden false, hideCurrent false, disableShadowing false. Une page courante hideInNav reste exclue selon PageFilter natif; liste ordonnée, microdata et aria-current natifs. Initial Article inchangé.
- TOC : décision F01, site-configured/experimental/specified; filtre natif `com.adobe.cq.wcm.core.components.internal.servlets.TableOfContentsFilter` requiert configuration OSGi et enabled=true via plateforme/full-stack pipeline; disabled par défaut, pas de configuration OSGi, filtre custom, catégorie JS site ou instance opérationnelle provisionnée. Class native `cmp-toc__content` après filtre, `cmp-toc__placeholder` avant. Filtre natif exclut headings correspondant ou descendants de classes `ignoreClasses`: `cmp-experiencefragment--header`, `cmp-experiencefragment--footer` (noms techniques XF actuels, si renommage adapter policy). Validation runtime de cette exclusion et des IDs/ancres multiples reste #6; aucun ACDL TOC garanti (getData retourne null).

**Nuance TOC / arbitrage d'implémentation :** le modèle et dialogue natifs ont H1–H6 par défaut. Les propriétés policy `restrictStartLevel`, `restrictStopLevel` verrouillent réellement les champs (aucun default-only natif). Proposition préservant SF3.3 flexible authoring : policy `norestriction` (liste et niveaux), H2–H3 prescrit explicitement comme preset des futurs exemples/Showcase conditionnels (Phase 06), pas de promesse de default global H2–H3 dans le dialogue. Approbation de cette tranche vaut approbation de ce compromis, sans modification de contrat normatif ni introduction de proxy.

Contrôles L2 : policies, mappings contextualisés, racines site-locales, champs natifs typés, labels de shell, CSS v2, absence TOC opérationnel et config F01. Aucune preuve de résolution effective, accessibilité, rewrite, indexation, filtre ou rendu AEM. Next : Phase 05 F — WCM Forms (5 composants conditionnels).

## Phase 05 F — WCM Forms (exit proposed)

27/27 Developer Contracts détaillés après ce batch; 19 out-of-the-box candidates, 7 site-configured (dont 5 Forms), 1 external-service. Tous restent experimental; aucune certification runtime. Core Components 2.33.0 : les cinq resource types v2 sont explicitement servis par leurs Sling Models sous `internal/models/v1/form` (les annotations couvrent v1 et v2). WCM Forms natifs, pas Adaptive Forms / AEM Forms add-on. Aucun nouveau manifeste, style ID, policy ou mapping : les 29 policies, 890 mappings et 17 styles sont inchangés.

- Form Container : policy native existante, quatre enfants Form Text/Options/Hidden/Button exclusivement. Hérite de ResponsiveGrid; columns est une option native de design, aucun override supplémentaire. Native HTL rend un **POST multipart/form-data** vers l'URL de page, avec `:formstart`, `_charset_` et redirect optionnel. L'absence d'actionType n'est ni une neutralisation de POST ni une frontière de sécurité. Actions natives possibles par site, pas de policy prétendant les désactiver. Aucun endpoint/action, workflow, stockage, données collectées ou instance Form dans la source (y compris templates/XF).
- Form Text : text, textarea, email, tel, date, time, number, password; labels, help, required/readonly et messages natifs (password n'autorise pas la collecte de credentials). `displayValidation` est un vrai boolean design, false par défaut upstream. Aucun override/policy vide; label inline natif conditionnel et JS natif de contrainte/required, distinct de la validation serveur. Opt-in site pourra choisir displayValidation.
- Form Options : checkbox, radio, drop-down, multi-drop-down; sources local (défaut), list, datasource; multifield local text/value et flags selected/disabled typés. Sources list/datasource seulement après validation site/plateforme. Aucun required inventé.
- Form Hidden : input[type="hidden"], pas de classe cmp-form-hidden. Valeur client-visible et modifiable, technique non sensible seulement; aucun secret, PII ou valeur d'autorisation.
- Form Button : type button/submit, défaut natif **submit**; label explicite, cohérence visuelle Button au thème #4, aucun nouveau Style ID. Fixture isolée type button exclusivement.

Native clientlibs : `core.wcm.components.form.container.v2` (transitive `granite.csrf.standalone`) et `core.wcm.components.form.text.v2` (text.js) à activer explicitement avec un site configuré; aucune activation directe globale dans les Page policies de référence, ni duplication CSRF. Ne prétend pas contrôler une inclusion indépendante de la plateforme. Les trois autres composants n'ont pas de catégorie site dédiée. Authoring géré nativement; pas de comportement custom.

L2 vérifie complétude exacte 27 et classification 19/8, exclusion de Quick Search, Content AI Search, Progress Bar et Social Media Sharing, hooks, types, allowlist, defaults, prérequis, absence de ressources Form et de catégories clientlibs directes. Fixture déclarative synthétique isolée sans rendu, POST ou collecte; ce n'est pas le Lab #4 ni un test de sécurité serveur. Toute activation réelle nécessite validation de permissions, CSRF, server-side validation, action, privacy/consent/retention, accessibilité et publication #6. Le skin et Lab restent #4; package #5. Aucune déclaration G1 globale : Phase 05 exit effective seulement après approbation/merge du batch et CI post-merge verte. Next : Phase 06 — Content Foundation (SF4).

## Phase 06 A — Starter Editorial & localized Experience Fragments (SF4.1–3)

Phase 05 closeout : #43 squash mergée, CI post-merge #82 passed (run 49712956482); 27 Developer Contracts détaillés, readiness 19/8 et lifecycle experimental inchangés. Phase 06 démarre.

Reference Project Starter bilingue, EN/FR (en-CA/fr-CA, default EN, MSM off). Racines tenant et langues restent des cq:Page valides avec redirections explicites vers langue et Home; Home distincte de racine. Aucun routing, traduction ou MSM custom. Quatre pages éditoriales et six XF (parents, hors variations) maintenant provisionnés en source :

| Langue | Home | About (content-page) | XF (master web) |
| --- | --- | --- | --- |
| EN | en/home | en/about | en/header, en/footer, en/shared/example |
| FR | fr/accueil | fr/a-propos | fr/header, fr/footer, fr/shared/example |

- Home : Featured Teaser H1, CTA local vers About (remplace l'ancien lien de démonstration cross-language; le sélecteur de langue reste dans Header), Title H2 + Text, section responsive avec les deux Teasers et l'Image illustrative déjà provisionnée. Alt contextuel localisé; réutilisation des deux JPEG existants.
- About : Breadcrumb niveau 2, Title H1, Text, référence native vers le master Shared XF de la même langue (pas de fallback présumé); structure standard Header/Main/Footer fournie uniquement par template. Titres et descriptions de page localisés (jcr:description : [head.html Page v3](https://github.com/adobe/aem-core-wcm-components/blob/core.wcm.components.reactor-2.33.0/content/src/content/jcr_root/apps/core/wcm/components/page/v3/page/head.html), blob 4d5613fe661134f3b0e2b944b48883ca4a42ee7e).
- Shared example : nom technique partagé entre langues, folder shared, parent XF natif, master web via experience-fragments-content, Title H2 et Text éditables, aucun chrome ou injection globale. Header localise maintenant aussi l'identité FR; Footer comporte un copyright générique éditable, sans fausse page légale. Références structurelles Header/Footer default EN existantes conservées; résolution linguistique effective #6.
- L2 contrôle les racines et redirections, inventaire nominal, composition, H1 source, CTA et XF explicites localisés, descriptions et copy distinctes, master/variation/template natifs, absence de chrome recopié et graphe des références XF (cycles et imbrication Header/Footer rejetés). Fixtures de mutation; aucune simulation du HTML rendu ni preuve HTTP, SEO, authoring, publication ou fallback linguistique. Validations runtime #6. Conditions de source du Starter, pas de support certifié du profil Essential ni de générateur #8.

Aucun changement à template initial/structure, policy, manifeste, asset binaire ou Style ID. Choix éditoriaux originaux neutres; conserver les deux images procédurales existantes en attendant revue droits de publication. Inventaire courant : 4/4 pages éditoriales, 6/6 XF, 2/5 originaux média, 0/2 pages 404, 0/4 CF et 0/1 CF Model. Next B — Asset Foundation (logo et PDF EN/FR, metadata/provenance, checksums, budget et 404 localisées dépendantes du logo; scinder si nécessaire). Puis C — Structured Content et D — AEM Component Showcase, dépendances de profils à arbitrer avant activation. Aucun support Essential + Showcase revendiqué.

## Phase 06 B — Asset Foundation & Native Error Content (SF4.4, SF4.6)

Batch A #44 mergé, CI post-merge #85 verte. La baseline Starter bilingue contient désormais les cinq originaux éditoriaux :

| ID / DAM relatif | Format | Profil | Localisation | Octets |
| --- | --- | --- | --- | ---: |
| brand/logo.png | PNG RGBA 512×512 | Essential, Starter | shared | 3 444 |
| images/shared/hero.jpg | JPEG 2560×1440 | Starter | shared | 15 106 |
| images/shared/editorial.jpg | JPEG 1600×1200 | Starter | shared | 8 290 |
| documents/en/sample.pdf | PDF balisé, 1 page | Starter | en | 2 606 |
| documents/fr/sample.pdf | PDF balisé, 1 page | Starter | fr | 2 630 |
| Total | | | | 32 076 |

Budget SF4.4 : 32 076 / 2 000 000 octets décimaux (originaux, hors renditions et CF). Logo abstrait original transparent, sans identité de marque; alt propre au contexte de chaque page. PDF originaux localisés, texte sélectionnable, H1/P/P dans le structure tree, langue `en-CA`/`fr-CA`, title et ToUnicode, pas d'action, formulaire ou ressource externe. Création déterministe des trois nouveaux binaires par script de maintenance `../scripts/create_reference_media.py` (non requis au build, pas une dépendance du projet autonome). Métadonnées DAM (dc:title/description/creator/rights, MIME/size, dc:language pour PDF, dimensions image) et checksum réel dans le catalogue. Aucun fichier de tiers incorporé; revue de droits avant distribution publique. Les PDFs utilisent une police standard PDF, sans police tierce embarquée. Revue assistive/PDF/UA et droits de publication restent à faire; ne pas présenter un PDF balisé comme certifié accessible.

`/en/errors/404` et `/fr/errors/404` utilisent `error-page` (freeform / Page Utility), sans Header/Footer. Parents techniques `errors` via blank-page, redirection native locale vers le contenu 404, aucune règle de routing custom. Parent et page finale masqués avec `hideInNav=true`, `cq:robotsTags=[noindex]`. Main Constrained (`100010003`), logo partagé avec alt local, Text Supporting (`100030002`) avec code 404, un H1, description et Button Primary (`100060001`) vers Home locale via `link`. Aucun Container imbriqué ni changement de Style ID/mapping/policy/template. Le rendu final et l'exclusion sitemap/navigation réels, traitement DAM, remapping, statut HTTP et comportement CDN/Dispatcher restent #6 et SF5; une page éditoriale 404 n'est pas un handler d'erreur HTTP.

L1 : signatures PNG/JPEG/PDF, dimensions cibles, RGBA, marqueurs de structure/page/langue PDF (fixtures non compressées, pas un parseur générique), profils et inventaire exact, SHA-256, MIME, métadonnées, budget, formes FileVault. L2 : anatomie freeform, masquage et noindex, CTA local, styles, alt, références et copy distincte. Fixtures positives/négatives (format, profil, langue, taille, missing media, redirection, template, logo, H1, CTA). Local : Python foundation 8/8, L1/L2 verts, tests Node 279/279, pypdf strict (deux PDF à une page, langue et texte extractible), PNG décodé RGBA 512×512 avec transparence. CI PR et post-merge à confirmer; aucune certification G1 globale ou runtime.

Inventaire : 4/4 éditoriales, 2/2 pages 404, 6/6 XF, 5/5 originaux, 0/4 CF, 0/1 modèle. Deux parents techniques masqués hors inventaire éditorial. Aucun service PDF Viewer activé (scope Showcase à venir). Next C — Structured Content, puis D — Showcase; dépendances Essential + Showcase à arbitrer. Profils générés #8, thème #4, package #5, runtime #6.

## Phase 06 C — Structured Content Foundation (SF4.5)

Batch B #45 squash mergé, CI post-merge #87 passed (run 49760226217). La Structured Content Foundation est matérialisée sans headless-first ni backend custom.

- Configuration native `/conf/reference-site/settings/dam/cfm/models` (cq:Page, comme sources Adobe), préservée pour Essential et Starter; binding DAM root `jcr:content/cq:conf` déjà site-local. Modèle `content-item` Starter, status enabled, editor/scaffolding natifs. Identité 0.1.0, experimental jusqu'aux preuves runtime, property names et ordre stables. Les conventions natives de scaffolding `/content/entities` sont des valeurs techniques de modèle, pas un scope de contenu ni une cible DAM provisionnée; voir evidence.
- Fields : title single-line requis/translatable; summary multi-line plain et body multi-line rich optionnels/translatable; image Content Reference optionnel non translatable, rootPath DAM tenant-local et validation image native; link single-line optionnel translatable pour les destinations localisées (donnée textuelle, pas garantie de CTA). Labels anglais. Aucune structure composite ou modèle imbriqué.
- Quatre dam:Asset structurés locaux, `fragments/{en,fr}/examples/{create,compose}` (Create/Créer, Compose/Composer), master et metadata, modèles référencés par cq:model, champs scalaires, content types text/plain et text/html, image JPEG existante partagée, lien vers page locale. Aucun média binaire ajouté ni UUID/timestamp/identité upstream imposé; UUID et état de repository à gérer nativement. L1 distingue strictement les CF structurés des cinq originaux du budget média, L2 vérifie leurs données.
- Allowed Models explicite sur chaque dossier `examples/jcr:content/policies/cfm` (policy-cfm-allowedModelsByPaths). Essential garde capability et root fragments, sans modèle, instances ou policies spécifiques aux exemples : sélection effective #8; fixture isolée Essential démontrant l'absence de référence pendante. Pas d'automatisation de profil anticipée.
- Content Model Catalog rempli (un modèle, cinq définitions de champs, references vers 4 CF et 2 dossiers, stratégie side-by-side-on-breaking); schema étendu pour references/compatibility. SHA-256 canonique du sous-arbre avec types/cardinalité/ordre préservés, normalisation limitée aux références cq:scaffolding et rootPath de l'identité tenant (voir fingerprint test d'identité). Pas de remapping L3 revendiqué.
- Tests CF individuel/CF List sur le graphe réel via fixtures d'instances `cf-example` / `cf-list-example` : create/master, multi, Title/Summary/Body; list content-item, parent locale, Title/Summary, ordre jcr:content/data/master/title asc, maxItems Long 12, pas de filtre tag. Les autres instances natives restent flexibles, sans VCF. Le contenu Home/About approuvé n'est pas modifié; ces scénarios nommés seront matérialisés avec le Showcase en Batch D.

Pas de changement templates, policies WCM, Style IDs, component catalog, assets média ou pages Starter. Les seules extensions aux resource types natifs concernent les emplacements du modèle CFM, aucun Granite UI autorisé dans les pages. Aucune requête/query, édition réelle, traduction, publication, usage GraphQL/endpoint ou rendu AEM exécuté. Vérifications #5 FileVault, #6 runtime (activation/éditeur, héritage Allowed Models, import avec mixins/UUID, variations, permissions, publication et rendu CF / CF List), Phase 07 L3 tenant remapping, #8 profils.

Inventaire Starter bilingue hors Showcase : 4/4 pages éditoriales, 2/2 erreurs, 6/6 XF, 5/5 originaux (32 076 octets), 4/4 CF, 1/1 modèle. Next D : AEM Component Showcase; arbitrer explicitement Essential + Showcase avant d'activer la combinaison (ne pas injecter silencieusement les fixtures Starter). Local : L1/L2 verts, 8/8 tests Python, 318/318 tests Node. CI PR et post-merge restent à confirmer; aucun déploiement ni certification G1 globale.

## Phase 06 D — AEM Component Showcase (SF4.6)

Le Reference Project livre un Showcase de développement/QA bilingue sous `/content/reference-site/{en,fr}/showcase` : index éditable, Foundations, Content & Media, Interactive, Reusable Content, Navigation, Forms, Compositions, Templates et trois exemples Article/Landing/Blank (12 pages par langue). Tous les titres et descriptions sont localisés; identifiants techniques et scénarios stables. Les neuf Editable Templates sont représentés par ces pages ou les Home/404 et XF natifs existants. Aucun changement à la baseline éditoriale, templates, policies, Style IDs, DAM ou composants.

- `component-catalog.json` : 54 IDs de scénarios, références vers pages/nœuds relatifs, mode native ou conditional et critères de vérification partagés avec le futur Offline Component Lab #4. 19 composants démontrés par instances natives, 8 conditionnels documentés par Text natif visible : Embed, PDF Viewer, Table of Contents (F01) et 5 WCM Forms. Aucun provider, SDK, client ID, filtre OSGi, formulaire/field natif actif, POST, workflow ni collecte. Les prérequis existants sont référencés, pas redéfinis. Le scénario Forms réutilise le contrat de fixture offline sans collecte de Phase 05 E; ce n'est pas un formulaire inerte garanti en runtime. La disponibilité des dialogues et le rendu conditionnel demandent opt-in explicite et validation #6.
- `site-foundation.json` : inventaire de pages, neuf exemples de templates, dix compositions transversales référençant les IDs des composants. Tous les styles approuvés sont démontrés; états defaults, styles, responsive, focus/clavier, contenu long/absent, instances multiples, états de panels, compositions et références CF/CF List. Critères de rendu, accessibilité ou comportement = scénarios à exécuter #4/#6, pas preuve de réussite.
- Pages masquées en navigation (`hideInNav=true`) et noindex (`cq:robotsTags=[noindex]`), liens explicites dans index et boutons de retour, aucune référence depuis contenu initial visible. Aucune donnée de réplication ni publication dans le source. **Non publié par défaut est une règle de distribution et d'exploitation, pas un ACL** : ne pas activer la branche; exclusion des packages par défaut #5, autorisations/activation/sitemap/navigation effectifs #6.
- **Décision du mainteneur (16 déc. 2026)** : Starter + Showcase uniquement au MVP. `includeShowcase=false` par défaut Essential et Starter. Le source de référence garde les fixtures (`showcase.contentMode=reference-source`); une distribution matérialisée utilise `contentMode=distribution` et n'a le sous-arbre que si Starter + includeShowcase=true. `showcaseSelection()` échoue avant lecture du payload si Essential + Showcase. Le générateur #8 doit appliquer ce contrat avant génération; il n'est pas implémenté ici. Matrice 9 combinaisons admises, 3 rejetées; fixtures ciblées de sélection, pas de génération réelle ou qualification de tous les profils.
- L1/L2 vérifient schémas/contrat de sélection, inventaire, masquage, noindex, anatomie, H1, allowlists d'enfants, liens tenant/locale, dépendances existantes, scenarios/catalogue/styles/templates, absence de réplication et intégrations non activées. Tests positifs/négatifs y compris sélection Starter avec/sans Showcase, unilingue sur graphe ciblé sans Language Navigation, et rejet fail-fast Essential + Showcase. L3 Phase 07; packaging #5, Lab #4, authoring/rendu/navigation/HTTP/sitemap/publication #6, génération réelle #8/#9. Aucune certification G1 globale ni changement de readiness 19/8.

Inventaire Starter hors Showcase inchangé et complet au niveau source : 4 pages éditoriales, 2 pages 404, 6 XF, 5 médias, 4 CF, 1 modèle. Showcase additionnel : 24 pages, 54 scénarios (46 natifs et 8 instructions conditionnelles), 10 compositions et 9 exemples de templates. Pas de septième manifeste.


## Phase 07 A — Tenant Identity & Semantic Reference Inventory (SF5.1–2, SF6.3)

Phase 06 officiellement clôturée (#48, CI post-merge #93). Identité `identity.templateId` distincte de `tenant.id` : les quatre roots dérivent uniquement du Tenant ID et tous les validateurs L1/L2 utilisent ce dernier. Les champs `tenant.idStrategy=explicit-tenant-id`, `configuration.strategy=tenant-root` / `inheritance=native`, `remapping.strategy=native-provisioning` / `crossTenantReferences=false` décrivent le contrat produit; ce ne sont pas des propriétés Adobe ni des preuves de comportement runtime. Aucun changement du payload.

```bash
npm run validate:site:inventory
npm run validate:site:inventory -- --details
node --test tests/site/reference-inventory.test.mjs
```

Le preflight est inclus dans `validate:site` (L1 + L2). Le rapport JSON détaille les cardinalités et erreurs bloquantes; `--details` ajoute les ressources et les locators ordonnés par emplacement. Chaque valeur classifiée porte une action `remap` ou `preserve`, un target local résolu le cas échéant, ainsi que la provenance et le type/cardinalité DocView des propriétés. L'inventaire comporte 3 850 nœuds, 5 binaires et 3 014 valeurs classifiées (305 remap, 2 709 preserve). Les 890 mappings relatifs `cq:policy` et 5 paths DAM relatifs sont conservés tout en résolvant leur cible sous les roots du tenant. Les 177 chemins natifs sont préservés dans leur contexte déclaré. Les textes, preuves et URLs externes ne font pas l'objet de substitution globale.

Le preflight refuse notamment un chemin absolu inconnu, une cible locale absente ou de type incompatible, une référence tenant étrangère, une cardinalité invalide, des références UUID non prises en charge et les href/src HTML internes détectés; ce n'est pas un parseur HTML exhaustif. Il ne simule pas de provisioning, ne modifie aucun nœud ni manifeste, ne certifie aucun invariant L3 et ne valide pas le wizard, les ACL ou la résolution effective AEM (#6). Prochain Batch B : simulation déterministe Alpha/Bravo, puis profils et Delivery Integration Guide; génération effective #8 et matrice #9.


## Phase 07 B — Deterministic Alpha/Bravo Provisioning Simulation (SF6.3)

Batch A mergé (#49, CI post-merge #95). L3 consomme le Normalized Repository Model et l'inventaire sémantique réels. Aucun initializer ni package, aucun changement DocView. Les deux instances clonées indépendamment ont le même profil EN/FR Starter (Showcase reference-source). Chaque instance possède ses 4 racines tenant, 3 850 nœuds, 5 binaires, six manifestes et 3 014 valeurs classifiées. Modèle combiné : 7 700 nœuds et 10 binaires. Les ancêtres organisationnels sont permis sans être générés.

```bash
npm run validate:site:provisioning
node --test tests/site/provisioning-simulation.test.mjs
```

La commande est obligatoire dans `npm run validate:site`, rapporte les digests SHA-256, inventaires, invariants et erreurs bloquantes. Oracle distinct, vérification de toutes les propriétés et des manifestes à l'aide des locators et reclassification des destinations : 305 remaps par tenant, 2 709 préservations, cibles, types/cardinalité/ordre, provenance, ressources natives et binaires. Détection de collisions (y compris existants), références résiduelles/cross-tenant et cycles XF. Mutation indépendante d'une policy, d'un binaire et d'un manifeste Alpha avec preuve d'immutabilité source/Bravo; rejeu avec ordre inversé. Fingerprints stables : normalisation ciblée du binding exact navigationRoot Language Navigation (un seul fingerprint pré-release ajusté, pas de changement de policy); modèle CF normalisé comme précédemment. Aucun mécanisme d'upgrade ou d'écriture JCR.

**Résultat L3 limité au Reference Project** : INV-01–07, INV-09–10 PASS; INV-08 partial-reference-profile. Les fixtures profils et Delivery Guide restent à compléter en Phase 07; génération réelle #8, matrice end-to-end #9, runtime #6. Cette preuve n'est pas une certification des ACL, de Quick Site Creation, du Sling Resolver/Dispatcher ou du provisioning natif.


## Phase 07 C — Supported Profile Dependency Validation (SF6.3)

Batch B mergé (#50, CI post-merge #97); migration #20 clôturée. La suite de dépendances réutilise le modèle normalisé, les six schemas, les validations d'assets, les mêmes contrats L2 (`validateContractGraph`), l'inventaire sémantique et le simulateur existant.

```bash
node --test tests/site/profile-dependencies.test.mjs
npm test
```

INV-08/G1.13 : 9 combinaisons admissibles EN/FR unilingues ou bilingue (Essential/Starter, Showcase réservé à Starter) avec inventaires attendus explicites, 3 rejets Essential + Showcase, 2 simulations Alpha/Bravo de profils représentatifs et 7 mutations négatives ciblées. Les fixtures normalisées modifient uniquement une copie de test du graphe réel; aucune génération ou écriture de fichiers de profil. Les capacités techniques (3 types, 9 templates, 27 composants, policies et styles) sont conservées; les références à des langues ou contenus absents, les bindings shell/default, les médias, modèles CF et Allowed Models sont vérifiés. La source reference-source reste inchangée.

Le rapport autonome `validate:site:provisioning` conserve volontairement `passed-reference-profile` / INV-08 `partial-reference-profile` : il ne teste que Batch B. Le résultat de Batch C se lit séparément dans les tests nommés INV-08, obligatoires dans la même Foundation CI. Ensemble, ils apportent les preuves source-level de cohérence des dépendances, sans revendiquer de distribution matérialisée, génération complète #8, validation de package #5, matrice E2E #9 ou runtime #6. Le Delivery Integration Guide (G1.14) est traité séparément en Batch D.


## Phase 07 D — Delivery Integration Guide (SF5.3/SF5.4, G1.14)

Le [Delivery Integration Guide](docs/delivery-integration-guide.md) décrit le contrat produit/plateforme : binding de domaines, URLs et mapping bidirectionnel, SEO, routes techniques, cache, sécurité, erreurs HTTP, onboarding et limites. Les conventions statiques de delivery sont déclarées dans `manifests/site-foundation.json` et validées par son schema; les hostnames et la configuration de delivery restent externes au produit.

`node --test tests/site/delivery-contract.test.mjs` (22 tests ciblés, inclus dans `npm test` et Foundation CI) réutilise les fixtures de profils et le simulateur L3 sur les artefacts réels : Alpha Starter EN/FR et Bravo Starter FR, sans Showcase. Les résultats littéraux attendus couvrent bindings/collisions, redirects, mappings et références, routes techniques explicites et DAM, refus cross-tenant, cache et 404 localisée. Les chemins techniques sont illustratifs; le harness est un oracle de test in-memory, pas un moteur de routing, de sécurité ou de génération de configuration. Les profils et les sources restent inchangés.

Aucun nouveau workflow, package, provisioner, runtime, backend ou payload AEM. L3 `passed-reference-profile` reste limité au rapport Batch B, complété par les suites de tests C et D. Validation réelle #6, assemblage #5, génération #8 et matrice #9 restent distincts; POC MSM/multi-market, vanity domain-scoped et delivery générique non certifiés. Aucun G1 global ni G4 certifié.
