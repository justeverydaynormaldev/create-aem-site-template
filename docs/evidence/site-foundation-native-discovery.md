# Native Contract Discovery — Phase 01 / Evidence batch A

Observation : 15 décembre 2026. Statut : In progress, première tranche de découverte #3. Contrats : SF1–SF5, SF6.2; contribution G1.05, G1.06, G1.08, G1.15. [Plan](../site-foundation-implementation-plan.md) · [Contrat normatif](../site-foundation.md). Aucune implémentation de la Site Foundation, aucun test runtime ni validation G1 revendiqués.

## Méthode et niveau de preuve

Lecture effective des fichiers upstream via GitHub Contents API et documentation publique officielle. Les SHA ci-dessous sont des **Git blob SHA**, pas des commit SHA, ni des fingerprints SHA-256 de nos futures définitions. Les liens Core sont au tag exact; le Standard Site Template est observé sur main avec blob SHA de chaque fichier (ref mobile; figer un commit de référence et relire si nécessaire avant implémentation). Aucun code ou asset upstream copié dans ce repo. Preuve L2 limitée à la présence et aux faits observés; pas de statut Offline Validated du composant complet.

## E01 — Baseline Core Components

[Reactor POM 2.33.0](https://github.com/adobe/aem-core-wcm-components/blob/core.wcm.components.reactor-2.33.0/pom.xml), blob 6e90d1239b92d54097bb5dc7593685c5038f6155 : version 2.33.0 et SCM tag core.wcm.components.reactor-2.33.0 confirmés. Ce tag est lisible; aucune installation ni version effective AEMaaCS déduite.

### Inventaire SF3.1 — 27/27 descripteurs lus

Méthode : lecture .content.xml du composant au tag ci-dessus; chemin relatif sous content/src/content/jcr_root/apps/core/wcm/components/. Le chemin de distribution dans les sources Core sous apps n'est pas une instruction d'installer/écrire apps sur AEMaaCS. Les 27 descripteurs déclarent cq:Component et groupe caché .core-wcm (22) ou .core-wcm-form (5). Resource type logique = core/wcm/components/ + suffixe. État de chaque contrôle de présence : passed (lecture source uniquement). Propriétés complètes, comportement d'authoring, policies, clientlibs, markup et runtime restent à vérifier.

| Resource type suffix | Source | Blob SHA |
| --- | --- | --- |
| page/v3/page | [descriptor](https://github.com/adobe/aem-core-wcm-components/blob/core.wcm.components.reactor-2.33.0/content/src/content/jcr_root/apps/core/wcm/components/page/v3/page/.content.xml) | `359e776513abe3f80ad7e00d369fe87f3f8fc935` |
| container/v1/container | [descriptor](https://github.com/adobe/aem-core-wcm-components/blob/core.wcm.components.reactor-2.33.0/content/src/content/jcr_root/apps/core/wcm/components/container/v1/container/.content.xml) | `6cde454bd641249df28377459f0eb974356fc779` |
| title/v3/title | [descriptor](https://github.com/adobe/aem-core-wcm-components/blob/core.wcm.components.reactor-2.33.0/content/src/content/jcr_root/apps/core/wcm/components/title/v3/title/.content.xml) | `5b4d7204926b34a26d2af67129fe1727f52891e8` |
| text/v2/text | [descriptor](https://github.com/adobe/aem-core-wcm-components/blob/core.wcm.components.reactor-2.33.0/content/src/content/jcr_root/apps/core/wcm/components/text/v2/text/.content.xml) | `f573cfc3ec2e7aa5f4e36301ca71c4185ee6753d` |
| image/v3/image | [descriptor](https://github.com/adobe/aem-core-wcm-components/blob/core.wcm.components.reactor-2.33.0/content/src/content/jcr_root/apps/core/wcm/components/image/v3/image/.content.xml) | `606e88820477ae3dd051b691f1ccff2cd36c35e4` |
| button/v2/button | [descriptor](https://github.com/adobe/aem-core-wcm-components/blob/core.wcm.components.reactor-2.33.0/content/src/content/jcr_root/apps/core/wcm/components/button/v2/button/.content.xml) | `0a7ba39d9151591575ab55741b3b50b532cd9c22` |
| teaser/v2/teaser | [descriptor](https://github.com/adobe/aem-core-wcm-components/blob/core.wcm.components.reactor-2.33.0/content/src/content/jcr_root/apps/core/wcm/components/teaser/v2/teaser/.content.xml) | `b7eca7b5c629963e6ab455c4239cae38c87a5822` |
| separator/v1/separator | [descriptor](https://github.com/adobe/aem-core-wcm-components/blob/core.wcm.components.reactor-2.33.0/content/src/content/jcr_root/apps/core/wcm/components/separator/v1/separator/.content.xml) | `7fc21cd4d1aee299822dc1bc831aa1778783e3fe` |
| download/v2/download | [descriptor](https://github.com/adobe/aem-core-wcm-components/blob/core.wcm.components.reactor-2.33.0/content/src/content/jcr_root/apps/core/wcm/components/download/v2/download/.content.xml) | `59f924a717d90ded74705853ab7f50e6429f7774` |
| embed/v2/embed | [descriptor](https://github.com/adobe/aem-core-wcm-components/blob/core.wcm.components.reactor-2.33.0/content/src/content/jcr_root/apps/core/wcm/components/embed/v2/embed/.content.xml) | `7d995f1b1728ff58c3b9a902f4b51e7fc34be98f` |
| pdfviewer/v1/pdfviewer | [descriptor](https://github.com/adobe/aem-core-wcm-components/blob/core.wcm.components.reactor-2.33.0/content/src/content/jcr_root/apps/core/wcm/components/pdfviewer/v1/pdfviewer/.content.xml) | `c3a9a0329d9e74ccc793bb7e7521d799a57bf2d6` |
| accordion/v1/accordion | [descriptor](https://github.com/adobe/aem-core-wcm-components/blob/core.wcm.components.reactor-2.33.0/content/src/content/jcr_root/apps/core/wcm/components/accordion/v1/accordion/.content.xml) | `7582cf879d80d7861510722a467b98400de3a676` |
| tabs/v1/tabs | [descriptor](https://github.com/adobe/aem-core-wcm-components/blob/core.wcm.components.reactor-2.33.0/content/src/content/jcr_root/apps/core/wcm/components/tabs/v1/tabs/.content.xml) | `92da00f7ca46cf917130680d734587230df15085` |
| carousel/v1/carousel | [descriptor](https://github.com/adobe/aem-core-wcm-components/blob/core.wcm.components.reactor-2.33.0/content/src/content/jcr_root/apps/core/wcm/components/carousel/v1/carousel/.content.xml) | `883a6293530383094b7af56b75a34fc903fffe86` |
| experiencefragment/v2/experiencefragment | [descriptor](https://github.com/adobe/aem-core-wcm-components/blob/core.wcm.components.reactor-2.33.0/content/src/content/jcr_root/apps/core/wcm/components/experiencefragment/v2/experiencefragment/.content.xml) | `387f5eceb05a1d87f81ce587f0a1d5faba3fd25b` |
| contentfragment/v1/contentfragment | [descriptor](https://github.com/adobe/aem-core-wcm-components/blob/core.wcm.components.reactor-2.33.0/content/src/content/jcr_root/apps/core/wcm/components/contentfragment/v1/contentfragment/.content.xml) | `6e473d00a9e8e6596d0189fe4f5b9b600dc3a7dc` |
| contentfragmentlist/v2/contentfragmentlist | [descriptor](https://github.com/adobe/aem-core-wcm-components/blob/core.wcm.components.reactor-2.33.0/content/src/content/jcr_root/apps/core/wcm/components/contentfragmentlist/v2/contentfragmentlist/.content.xml) | `9016e220ab38728b30b6c46f63fe2b946b8d2f94` |
| list/v4/list | [descriptor](https://github.com/adobe/aem-core-wcm-components/blob/core.wcm.components.reactor-2.33.0/content/src/content/jcr_root/apps/core/wcm/components/list/v4/list/.content.xml) | `47d8c669df50816b84b1f6f974657370194d91ad` |
| navigation/v2/navigation | [descriptor](https://github.com/adobe/aem-core-wcm-components/blob/core.wcm.components.reactor-2.33.0/content/src/content/jcr_root/apps/core/wcm/components/navigation/v2/navigation/.content.xml) | `8b852a4e86d6df05ed42fe3ad1319dabd7b1b45c` |
| languagenavigation/v2/languagenavigation | [descriptor](https://github.com/adobe/aem-core-wcm-components/blob/core.wcm.components.reactor-2.33.0/content/src/content/jcr_root/apps/core/wcm/components/languagenavigation/v2/languagenavigation/.content.xml) | `ddfde2c79c21e51c53108aeca56cbb48335f6420` |
| breadcrumb/v3/breadcrumb | [descriptor](https://github.com/adobe/aem-core-wcm-components/blob/core.wcm.components.reactor-2.33.0/content/src/content/jcr_root/apps/core/wcm/components/breadcrumb/v3/breadcrumb/.content.xml) | `c8f15fef14fb8b60596fe40fd91aa66657ccc925` |
| tableofcontents/v1/tableofcontents | [descriptor](https://github.com/adobe/aem-core-wcm-components/blob/core.wcm.components.reactor-2.33.0/content/src/content/jcr_root/apps/core/wcm/components/tableofcontents/v1/tableofcontents/.content.xml) | `dce02c1c9e85cf94677b6f683a61281d3513fefe` |
| form/container/v2/container | [descriptor](https://github.com/adobe/aem-core-wcm-components/blob/core.wcm.components.reactor-2.33.0/content/src/content/jcr_root/apps/core/wcm/components/form/container/v2/container/.content.xml) | `9bd0069ff2ae6660868e2e9739ebbd71d28729b6` |
| form/text/v2/text | [descriptor](https://github.com/adobe/aem-core-wcm-components/blob/core.wcm.components.reactor-2.33.0/content/src/content/jcr_root/apps/core/wcm/components/form/text/v2/text/.content.xml) | `e144955de3d12741d2371589102b821383ea61fa` |
| form/options/v2/options | [descriptor](https://github.com/adobe/aem-core-wcm-components/blob/core.wcm.components.reactor-2.33.0/content/src/content/jcr_root/apps/core/wcm/components/form/options/v2/options/.content.xml) | `468c1d04bfca2fded1b6be6bc14d423e92e00706` |
| form/hidden/v2/hidden | [descriptor](https://github.com/adobe/aem-core-wcm-components/blob/core.wcm.components.reactor-2.33.0/content/src/content/jcr_root/apps/core/wcm/components/form/hidden/v2/hidden/.content.xml) | `bebc98ab5a9a854416898c3281d252a715a901b8` |
| form/button/v2/button | [descriptor](https://github.com/adobe/aem-core-wcm-components/blob/core.wcm.components.reactor-2.33.0/content/src/content/jcr_root/apps/core/wcm/components/form/button/v2/button/.content.xml) | `adb663302d21b374013391c3c81147569ab73e2f` |

E01-CF : contentfragment/v1/contentfragment existe; lecture du chemin contentfragment/v2/contentfragment/.content.xml au même tag a renvoyé HTTP 404. Cela tranche la divergence SF3.1 au niveau des descripteurs observés en faveur de v1 (ne pas généraliser à d'autres releases). Standard Site Template allowlist référence également CF v1. Aucun changement de baseline nécessaire.

## E02 — Quick Site Creation et direct Core references

Documentation générale [Using Core Components](https://experienceleague.adobe.com/en/docs/experience-manager-core-components/using/get-started/using) : Adobe déconseille les références directes dans le modèle général de développement; groupes cachés et proxy pattern. AEMaaCS fournit les Core Components sous /libs. Mais le Standard Site Template constitue un contre-exemple concret dans le contexte Quick Site Creation : son package ne cible que quatre racines de contenu/configuration, ses templates utilisent les resource types directs, ses policies autorisent explicitement des chemins /libs. Notre hypothèse Zero Proxy reste cohérente avec ce modèle natif, sans prétendre que tous les scénarios authoring fonctionnent. Les références /libs en lecture/allowlist ne sont pas des écritures /libs.

| Fichier observé dans Standard Site Template | Blob SHA | Fait observé |
| --- | --- | --- |
| [site/pom.xml](https://github.com/adobe/aem-site-template-standard/blob/main/site/pom.xml) | `6d2911a0355331dcbdc9fb3cb98bb25bcee57eb0` | Content package Maven, configuration native; versions de plugins à choisir #5. |
| [content/META-INF/vault/filter.xml](https://github.com/adobe/aem-site-template-standard/blob/main/site/src/main/content/META-INF/vault/filter.xml) | `c2f826aaaabbba4bd877e5dc9474f14412c147d4` | Quatre scopes dédiés, mode merge observé; choix du mode d'import et garanties à vérifier, pas de copie automatique. |
| [jcr_root/content/aem-site-template-standard/.content.xml](https://github.com/adobe/aem-site-template-standard/blob/main/site/src/main/content/jcr_root/content/aem-site-template-standard/.content.xml) | `e17afe8f09ae7e125b34892ba27b154400712e51` | cq:conf et sling:configRef sur jcr:content; cq:allowedTemplates (regex), cq:template et Page v3 directs; redirect interne illustratif distinct du contrat public SF5.3. |
| [jcr_root/conf/aem-site-template-standard/.content.xml](https://github.com/adobe/aem-site-template-standard/blob/main/site/src/main/content/jcr_root/conf/aem-site-template-standard/.content.xml) | `c079c59dfd4106e071cc3ce4e6e61d7ec6ddbfa6` | Racine conf sling:Folder. |
| [wcm/template-types/page/.content.xml](https://github.com/adobe/aem-site-template-standard/blob/main/site/src/main/content/jcr_root/conf/aem-site-template-standard/settings/wcm/template-types/page/.content.xml) | `db0d9ec06af3bdca2d5189a44f7a602b1c6c450d` | Type cq:Template et cq:PageContent. |
| [wcm/templates/home-page/.content.xml](https://github.com/adobe/aem-site-template-standard/blob/main/site/src/main/content/jcr_root/conf/aem-site-template-standard/settings/wcm/templates/home-page/.content.xml) | `8803a3d1770a5fc20813568109971201012f9b69` | cq:templateType, status enabled. |
| [templates/home-page/structure/.content.xml](https://github.com/adobe/aem-site-template-standard/blob/main/site/src/main/content/jcr_root/conf/aem-site-template-standard/settings/wcm/templates/home-page/structure/.content.xml) | `fc8db1b174a9f6d602b414d22b8ce72769988de7` | Page v3, Container v1 simple et responsiveGrid, XF v2, Teaser v2 directs, editable Boolean, breakpoints et fragmentVariationPath. |
| [templates/home-page/initial/.content.xml](https://github.com/adobe/aem-site-template-standard/blob/main/site/src/main/content/jcr_root/conf/aem-site-template-standard/settings/wcm/templates/home-page/initial/.content.xml) | `674370e2f0ac32212a1778df1a9a1f0a65c57589` | Initial content, hiérarchie Page/Container/Teaser directs. |
| [templates/home-page/policies/.content.xml](https://github.com/adobe/aem-site-template-standard/blob/main/site/src/main/content/jcr_root/conf/aem-site-template-standard/settings/wcm/templates/home-page/policies/.content.xml) | `ea4ad4c21d6c205df199a155a3b8e440b5c2d984` | cq:policy relatif à policies; mapping par structure et sous-arbre de resource types; distinguer mapping/mappings. |
| [settings/wcm/policies/.content.xml](https://github.com/adobe/aem-site-template-standard/blob/main/site/src/main/content/jcr_root/conf/aem-site-template-standard/settings/wcm/policies/.content.xml) | `0c7d09d822b4b55a906dd13d1e8e4d8347558e71` | Allowlists components avec chemins absolus /libs/core/wcm/components/...; policies par resource type, clientlibs de page, styles cq:styleGroups/cq:styles/cq:styleId/cq:styleClasses. |

Conséquences : conserver SF1/SF2/SF5.1/SF5.2; privilégier allowedComponentPath absolu /libs/core/wcm/components/... distinct du resource type relatif, vérifier chaque version en L2 et authoring direct en L6. Les deux références de configuration sur jcr:content sont observées dans le template Adobe, mais héritage et remapping effectifs restent L6. Le template Adobe contient des ACL sérialisées et des choix de policy/version spécifiques : ne pas les copier ni modifier nos décisions. Inspecter les mappings de descendants et XF ainsi que l'ensemble des filtres/import mode avant réalisation. Pas de conclusion de compatibilité runtime fondée sur une lecture de sources.

## E03 — Première tranche verticale : premières propriétés natives

Lecture de dialogs/design dialogs au tag Core confirmé. Les propriétés listées correspondent aux noms de champs déclarés (préfixe ./ omis), pas encore à des types/valeurs/defaults ou à une preuve de consommation effective par le modèle. Vérifier types, valeurs, modèles et templates HTL avant sérialisation.

| Fichier source | Blob SHA | Propriétés observées |
| --- | --- | --- |
| [page/v3/page/_cq_design_dialog/.content.xml](https://github.com/adobe/aem-core-wcm-components/blob/core.wcm.components.reactor-2.33.0/content/src/content/jcr_root/apps/core/wcm/components/page/v3/page/_cq_design_dialog/.content.xml) | `5dc5564551b34ab834504434bfbaeda007d1f9e7` | clientlibs, clientlibsJsHead, clientlibsAsync, appResourcesClientlib, mainContentSelector, renderAlternateLanguageLinks |
| [container/v1/container/_cq_design_dialog/.content.xml](https://github.com/adobe/aem-core-wcm-components/blob/core.wcm.components.reactor-2.33.0/content/src/content/jcr_root/apps/core/wcm/components/container/v1/container/_cq_design_dialog/.content.xml) | `12f785e3c575a04e9773a1338f065dbdd672ca3e` | layout, layoutDisabled, backgroundImageEnabled, backgroundColorEnabled, backgroundColorSwatchesOnly, allowedColorSwatches |
| [title/v3/title/_cq_dialog/.content.xml](https://github.com/adobe/aem-core-wcm-components/blob/core.wcm.components.reactor-2.33.0/content/src/content/jcr_root/apps/core/wcm/components/title/v3/title/_cq_dialog/.content.xml) | `52fbd5254694ea32b5b70f21ba861bb5ead29c62` | jcr:title, type, id; inclusion du dialogue de lien natif |
| [text/v2/text/_cq_dialog/.content.xml](https://github.com/adobe/aem-core-wcm-components/blob/core.wcm.components.reactor-2.33.0/content/src/content/jcr_root/apps/core/wcm/components/text/v2/text/_cq_dialog/.content.xml) | `a36c669ea93078ebbddd9de679fc534a9a495fbd` | text, id; contrat RTE détaillé à vérifier |
| [image/v3/image/_cq_design_dialog/.content.xml](https://github.com/adobe/aem-core-wcm-components/blob/core.wcm.components.reactor-2.33.0/content/src/content/jcr_root/apps/core/wcm/components/image/v3/image/_cq_design_dialog/.content.xml) | `3b1558e048343cc9aabcc9a6052ec5e4a5635a7e` | enableDmFeatures, enableAssetDelivery, disableLazyLoading, isDecorative, altValueFromDAM, titleValueFromDAM, displayPopupTitle, resizeWidth, allowedRenditionWidths, sizes, jpegQuality |
| [teaser/v2/teaser/_cq_design_dialog/.content.xml](https://github.com/adobe/aem-core-wcm-components/blob/core.wcm.components.reactor-2.33.0/content/src/content/jcr_root/apps/core/wcm/components/teaser/v2/teaser/_cq_design_dialog/.content.xml) | `f5211e6cbc8f02a9cc33dd6ffcb03dc3f5a219f0` | allowedHeadingElements, titleType, actionsDisabled, pretitleHidden, titleHidden, showTitleType, descriptionHidden |

Teaser v2 descriptor : imageDelegate vers Image v3; Page v3 hérite du Basic Page natif, Container v1 du Responsive Grid. Ces dépendances sont natives; ne pas déduire automatiquement les catégories clientlibs du numéro de version.

## E04 — FileVault / Editable Templates

Documentation officielle consultée :
- [FileVault DocView](https://jackrabbit.apache.org/filevault/docview.html) : sérialisation de types, multivaluées, encoding et références binaires; conserver sémantique, pas seulement parser XML.
- [FileVault Validation](https://jackrabbit.apache.org/filevault/validation.html) : framework natif, contrôles de node types et autres validations de package; disponibilité des CND et contrôles source/package à vérifier selon version sélectionnée #5.
- [Editable Templates AEMaaCS](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/implementing/developing/full-stack/components-templates/templates) : contrat structure/initial content/policies/template types; observations E02 concordantes.
- [Site Templates](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/sites/administering/site-creation/site-templates) : mécanisme natif distinct du build #8.

Conclusion limitée : les mécanismes nécessaires sont documentés; le modèle normalisé et les validateurs ne sont pas implémentés.

## Finding F01 — Table of Contents : prérequis plateforme non anticipé

[README Table of Contents v1 au tag 2.33.0](https://github.com/adobe/aem-core-wcm-components/blob/core.wcm.components.reactor-2.33.0/content/src/content/jcr_root/apps/core/wcm/components/tableofcontents/v1/tableofcontents/README.md), blob 0950defa6e1db865d08781db91e381992d4efac0, et [Using Core Components](https://experienceleague.adobe.com/en/docs/experience-manager-core-components/using/get-started/using) : le filtre natif TableOfContentsFilter doit être activé par configuration OSGi; non activé par défaut AEMaaCS, configuration via full-stack pipeline. L'existence du descripteur ne suffit donc pas à la readiness out-of-the-box.

Impact : SF3.1 conserve TOC dans les 27 candidats, mais SF3.3 (20 candidats out-of-the-box / 7 conditionnels) doit être réévaluée pour ce composant. Proposition à arbitrer : TOC = site-configured/platform dependency, support conditionnel (19/8 si aucune autre découverte), documenter activation native par plateforme et preuve #6; aucune configuration OSGi ni filtre custom embarqués. Ne pas modifier SF3.3, les compteurs ni le catalogue sans décision du mainteneur. Finding obligatoire à résoudre avant revendication de readiness TOC, n'empêche pas les investigations indépendantes de la tranche verticale.

## Reste à faire — Phase 01

- Figer la provenance Standard Site Template sur commit et approfondir les mappings (descendants/contextes/XF), types et conventions de scopes; inspecter les contrats exacts de la première tranche et ses dépendances XF.
- Vérifier types, valeurs et consommation des propriétés des six composants de la tranche (dialogs, design dialogs, modèles, HTL, clientlibs), RTE, image, responsive grid et Style System.
- Examiner CAConfig/ACDL, Image Delivery, PDF Viewer, Embed, WCM Forms, CF, XF et provisioning natif. Documenter prérequis, contradictions et classifications; compléter par famille avant phase 05.
- Soumettre F01 au mainteneur, conserver #6 pour vérification AEM réelle. Aucun passage Phase 02 avant critères de sortie Phase 01 satisfaits et PR(s) revues.

Point de reprise : Phase 01, batch B — contrats détaillés de la première Vertical Slice et arbitrage F01. 27/27 descripteurs présents ne signifie pas 27/27 composants certifiés.
