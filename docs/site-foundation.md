# Site Foundation — Design & Implementation Contract (Issue #3)

Statut : Design Checkpoint #4 — Final Site Foundation Design, SF1–SF6, 28/28 décisions approuvées par le mainteneur lors des sessions des 14–15 décembre 2026 (America/Toronto). Conception terminée; implémentation à entreprendre après merge du checkpoint. Ce document consolide les décisions, pas une preuve d'implémentation. Aucun test runtime ni packaging effectué dans ce checkpoint. [Issue #3](https://github.com/justeverydaynormaldev/create-aem-site-template/issues/3).

Contrats parents : [Reference Project, D1–D5](reference-project.md), [ADR-0001](adr/0001-architecture.md), [ADR-0002, D6](adr/0002-offline-first-validation.md). Ce document spécialise ces orientations; ne pas dupliquer leur vision. Les exemples de sérialisation et les valeurs cibles ci-dessous ne constituent pas des propriétés Adobe vérifiées. En cas d'écart entre une proposition et le contrat natif, documenter l'écart, soumettre la décision au mainteneur et ne pas inventer de configuration.

## Decision log

| ID | Décision approuvée | État |
| --- | --- | --- |
| SF1.1 | Structural Foundation — 2 Template Types | Approved |
| SF1.2 | 6 Editable Templates — Opinionated Defaults, Flexible Authoring | Approved |
| SF1.3 | Template Anatomy — contrat structurel commun | Approved |
| SF2.1 | Component-centric & Context-aware policies | Approved |
| SF2.2 | Progressive Governance — 9 contextes et allowlists | Approved |
| SF2.3 | Intent-driven & Context-aware Style System | Approved |
| SF2.4 | Managed Evolution — adoption explicite | Approved |
| SF3.1 | Comprehensive & Versioned Core Catalog | Approved |
| SF3.2 | Native First, Progressive Enhancement | Approved |
| SF3.3 | Production-minded Defaults, Flexible Authoring | Approved |
| SF3.4 | Declarative Development Contract | Approved |
| SF4.1 | Language-first & Profile-driven Site Structure | Approved |
| SF4.2 | Shared XF Foundation, Contextual Templates | Approved |
| SF4.3 | Minimal Starter Website | Approved |
| SF4.4 | Responsibility-driven Asset Architecture | Approved |
| SF4.5 | Minimal Structured Content Foundation | Approved |
| SF4.6 | Native Error Content & Dual Showcase | Approved |
| SF5.1 | Tenant-local Foundation, Shared Runtime | Approved |
| SF5.2 | Identity-driven Native Provisioning | Approved |
| SF5.3 | Convention-driven Domain Mapping | Approved |
| SF5.4 | Platform-owned, Contract-driven Delivery | Approved |
| SF5.5 | Localization by Design, MSM by Choice | Approved |
| SF5.6 | Independent Lifecycle, Explicit Adoption | Approved |
| SF6.1 | Layered, Artifact-driven Validation | Approved |
| SF6.1a | Continuous Quality Feedback | Approved |
| SF6.2 | Evidence-driven Native Contract Validation | Approved |
| SF6.3 | Contract-driven Provisioning Simulation | Approved |
| SF6.4 | Evidence-driven Delivery & Progressive Quality Gates | Approved |

## Scope et contraintes

Reference Project sous `reference-project/` autonome, construit manuellement avant #8; aucune dépendance aux scripts parents. Module natif `site/`, définitions FileVault sous `site/src/main/content/`, aucun proxy, HTL, bundle OSGi ni composant custom, aucune écriture /apps ou /libs. Aucune dépendance de build au Standard Site Template; contrat Adobe uniquement. Scope dédié /conf/<site-id>, /content/<site-id>, /content/dam/<site-id> et /content/experience-fragments/<site-id> si requis. Aucun filtre global. Pas de generator, de déploiement ou de migration implicite. Les choix de build Maven/packaging seront finalisés dans #5. G4 est différé à #6 (bêta), et n'est pas un blocker des gates offline.

## SF1 — Template Foundation

### SF1.1 — Structural Foundation

Deux Template Types : `standard-page` (shell standard avec Header/Footer XF et zone éditable) et `freeform-page` (zone éditable sans chrome imposé). Un Template Type définit une structure; un Editable Template définit une intention. Le type est une copie initiale, pas un héritage dynamique. Les Template Authors peuvent créer et copier des templates nativement.

### SF1.2 — Editable Templates

| ID | Type | Structure | Initial content (modifiable) | Contexte de page (SF2.3) |
| --- | --- | --- | --- | --- |
| home-page | standard-page | Header/Main/Footer | Hero + zone de contenu | promotional |
| content-page | standard-page | Header/Main/Footer | Zone de contenu | default |
| article-page | standard-page | Header/Main/Footer | Breadcrumb, Title, contenu article | editorial |
| landing-page | freeform-page | Main | Hero, contenu, CTA | promotional |
| error-page | freeform-page | Main | Title, message, CTA, contenu | utility |
| blank-page | freeform-page | Main | Zone libre | default |

Les Hero/CTA sont des compositions de Core Components, pas de nouveaux resource types. Les composants initiaux peuvent être déplacés, remplacés ou supprimés. Aucun texte de marque ni texte traduit figé dans la structure. Header/footer XF natifs et localisables; leur résolution exacte et les templates XF seront vérifiés. Structure permanente distincte du contenu initial et des policies. Les structures d'erreur ne constituent pas un mécanisme HTTP.

### SF1.3 — Template Anatomy

| Node name | Resource type (préfixe core/wcm/components/) | Layout | État |
| --- | --- | --- | --- |
| root | container/v1/container | Simple | Locked |
| header | experiencefragment/v2/experiencefragment | — | Locked, standard uniquement |
| main | container/v1/container | Responsive Grid | Unlocked |
| footer | experiencefragment/v2/experiencefragment | — | Locked, standard uniquement |

Chemins relatifs stables sous `/conf/<site-id>/settings/wcm/{template-types,templates,policies}`. Chaque template possède .content.xml (identité, titre, description, statut, référence au type), structure/.content.xml, initial/.content.xml et policies/.content.xml. Vérifier le contrat exact des types et templates auprès d'Adobe. Le contrat sémantique vise header/main/footer (main seul pour freeform), sans prétendre au HTML exact ni aux wrappers; configurer les éléments HTML via mécanismes natifs uniquement. Theme découplé des noms de nœuds et chemins JCR; utilise sémantique/classes. Un changement incompatible du shell est un breaking change.

Responsive Grid : 12 colonnes; mobile <=767 px, tablet 768–1199 px, desktop >=1200 px. Breakpoints initiaux des types, configurables nativement; vérifier sérialisation AEM, inclusivité des seuils et cohérence CSS/Responsive Grid. Le thème reste mobile-first, avec adaptation intrinsèque et container queries si utiles; ne pas imposer un breakpoint universel aux composants.

## SF2 — Policy Foundation

### SF2.1 — Component-centric & Context-aware

Reuse by default, specialize when needed. Policies réutilisables entre templates, une baseline default par composant lorsque le contrat natif le permet, variantes contextuelles pour un besoin fonctionnel. Aucune extension dynamique de policies; les spécialisations sont des définitions indépendantes. Chaque site possède ses propres policies. Convention : `/conf/<site-id>/settings/wcm/policies/<resourceType>/<policy-id>`; Allowed Component Path natif `/libs/<resourceType>` à vérifier. Mappings natifs par template. Exemple Container : default, root, main, header, footer, article, error. Les policies spécialisées des panels appartiennent aux composants interactifs; Form possède sa policy native. Les variations purement visuelles relèvent en priorité du Style System. Les Template Authors peuvent réutiliser, copier ou créer des policies.

### SF2.2 — Progressive Governance

Neuf contextes : root (shell verrouillé), main (général), header/footer (XF), article, error, container (policy default), panel (Tabs/Accordion/Carousel), form (WCM Forms). Baseline ajustable par les Template Authors, pas de Context Engine. Allowed Components ne sont pas une frontière de sécurité; les permissions sont distinctes. Pas de garantie d'application récursive : les conteneurs enfants peuvent avoir d'autres policies. Pas d'enforcement custom; vérifier mappings imbriqués. Header/footer ont leurs propres templates/configurations XF.

Matrice approuvée (Y = autorisé directement par défaut, — = non autorisé par défaut; à vérifier sur les mécanismes natifs) :

| Component | Main | Header | Footer | Article | Error | Container | Panel |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Title | Y | Y | Y | Y | Y | Y | Y |
| Text | Y | Y | Y | Y | Y | Y | Y |
| Image | Y | Y | Y | Y | Y | Y | Y |
| Button | Y | Y | Y | Y | Y | Y | Y |
| Teaser | Y | — | — | Y | — | Y | Y |
| Separator | Y | Y | Y | Y | Y | Y | Y |
| Download | Y | — | Y | Y | — | Y | Y |
| Embed | Y | — | — | Y | — | Y | Y |
| PDF Viewer | Y | — | — | Y | — | Y | Y |
| Container | Y | Y | Y | Y | — | Y | Y |
| Accordion | Y | — | — | Y | — | Y | — |
| Tabs | Y | — | — | Y | — | Y | — |
| Carousel | Y | — | — | Y | — | Y | — |
| Experience Fragment | Y | — | — | Y | — | Y | Y |
| Content Fragment | Y | — | — | Y | — | Y | Y |
| Content Fragment List | Y | — | — | Y | — | Y | Y |
| List | Y | Y | Y | Y | Y | Y | Y |
| Navigation | Y | Y | Y | — | — | Y | — |
| Language Navigation | Y | Y | Y | — | — | Y | — |
| Breadcrumb | Y | Y | — | Y | — | Y | — |
| Table of Contents | Y | — | — | Y | — | Y | — |
| Form Container | Y | — | — | Y | — | Y | — |

Root : réservé à la composition structurelle native, pas d'insertion éditoriale libre. Form : Form Text, Form Options, Form Hidden, Form Button uniquement. Les trois composants interactifs partagent une allowlist conceptuelle, matérialisée dans leurs policies natives respectives; pas d'imbrication directe des composants interactifs. Page est un resource type structurel, non un composant à insérer. Une autorisation n'implique pas qu'un service externe soit configuré.

### SF2.3 — Intent-driven & Context-aware Style System

Trois dimensions : Page Context (Template Author), Section Context (Template ou Content Author), Component Intent (Content Author). La même sélection de Teaser Featured doit pouvoir produire un rendu distinct dans un contexte editorial/promotional sans modifier contenu ni cq:styleIds. Theme interprète contexte, espace, color scheme, états. D4 et Author Once, Render Everywhere préservés. Pas de styles par appareil, couleurs brutes, tailles de police, marges arbitraires ou arrondis. Width est une exception fonctionnelle de composition.

| Component | Group | Styles |
| --- | --- | --- |
| Page | Context | Default, Editorial, Promotional, Utility |
| Container | Context | Default, Highlight, Supporting |
| Container | Width | Default, Constrained, Full Width |
| Title | Emphasis | Default, Featured, Supporting |
| Text | Emphasis | Default, Lead, Supporting |
| Button | Intent | Primary, Secondary, Tertiary |
| Teaser | Emphasis | Default, Featured, Supporting |
| Image | Presentation | Default, Immersive |
| List | Presentation | Default, Featured |
| Separator | Emphasis | Default, Subtle, Strong |
| Accordion, Tabs, Carousel | Presentation | Default (aucune variation additionnelle) |

Autres composants : skin neutre, pas de variantes artificielles. Classes publiques `<component>--<intent>`, ex. teaser--featured, title--featured, text--lead, button--primary, container--constrained, container--full-width. Contextes `page-context--editorial`, `page-context--promotional`, `page-context--utility`, `section-context--highlight`, `section-context--supporting`. Default sans classe spécialisée lorsque pertinent. Page context via Page Policy (vérifier cq:styleDefaultClasses). Style System sur decoration wrapper natif, sans modifier le HTL; vérifier présence réelle en Author/Publish. Ex. `.teaser--featured .cmp-teaser__title`. Groupes exclusifs par dimension, combinables entre dimensions orthogonales (Container Context + Width). Vérifier comportement natif des groupes.

Style IDs numériques déterministes et stables, conservés dans le registre; aucun aléatoire au build, aucun recyclage, même ID pour une même intention dans des policies compatibles d'un composant. Ex. 100070001 illustratif pour Featured, non encore alloué. Les labels sont modifiables/localisables, classes et sens constituent une API versionnée; implémentation CSS évolutive. Valider les types JCR et correspondances cq:styleIds / cq:styleId / cq:styleClasses. #3 valide XML/IDs/mappings, #4 valide CSS et contextes, #6 valide le Style Selector réel.

### SF2.4 — Managed Evolution

Provisioned, not centrally managed. Un ZIP n'upgrade pas les sites existants. États d'ownership : Foundation Policy (baseline intacte), Customized Foundation Policy (baseline modifiée), Local Policy (créée/copied localement, exclue des mises à jour de foundation). Classification par outillage futur, pas de type AEM custom; permissions natives intactes.

Versions indépendantes Site Foundation / Policy Definition / Theme Foundation. Patch pour correction de label, minor pour ajout de style optionnel/Allowed Component (compatibilité à vérifier), changement de default potentiellement breaking; suppression d'Allowed Component, Style ID utilisé, policy utilisée ou changement majeur de resource type = candidats breaking. Conserver le chemin de policy compatible; si incompatible, coexistence default et default-v2, suffixe indépendant de la version Core. Adoption et mapping explicites, jamais de remplacement automatique. Pas de suppression de définition utilisée.

Fingerprints SHA-256 déterministes sur représentation canonique : préserver types, ordre sémantique, références et valeurs; normaliser uniquement formatage et identifiants tenant dont l'équivalence est démontrée. Conserver les baselines historiques. États Experimental, Active, Deprecated, Retired (retiré des nouvelles distributions, pas suppression dans AEM). Active exige les preuves runtime pertinentes.

Future upgrade : Discover → Compare (baseline/local/target) → Assess → Dry Run → Approve → Apply → Validate → Record. Three-way comparison : préserver modifications locales non contradictoires, proposer adoption des changements cibles compatibles, résolution manuelle des conflits; ne pas supposer qu'une absence de conflit de propriété garantit compatibilité fonctionnelle. Backup et rollback des définitions, mappings et contenu modifié. #3 : identités, versionnement, manifestes, fingerprints, états, contrat et validations offline. Inventaire runtime, merge engine, CLI/dashboard, migration et rollback différés à un chantier dédié proposé, pas encore créé.

## SF3 — Component Catalog

### SF3.1 — Comprehensive & Versioned Core Catalog

Baseline offline retenue : Adobe Core Components 2.33.0, référence publique observable dans AEM Component Library (observation D6 du 14 décembre 2026); pas une installation ni un verrou de version AEMaaCS. Les versions individuelles et la version de la release Adobe sont distinctes de la version Site Foundation. Les resource types ci-dessous sont les candidats approuvés à inspecter dans le tag exact avant implémentation. Aucune certification runtime.

| Family | Component | Resource type suffix (core/wcm/components/) |
| --- | --- | --- |
| Foundations | Page | page/v3/page |
| Foundations | Container | container/v1/container |
| Content & Media | Title | title/v3/title |
| Content & Media | Text | text/v2/text |
| Content & Media | Image | image/v3/image |
| Content & Media | Button | button/v2/button |
| Content & Media | Teaser | teaser/v2/teaser |
| Content & Media | Separator | separator/v1/separator |
| Content & Media | Download | download/v2/download |
| Content & Media | Embed | embed/v2/embed |
| Content & Media | PDF Viewer | pdfviewer/v1/pdfviewer |
| Interactive | Accordion | accordion/v1/accordion |
| Interactive | Tabs | tabs/v1/tabs |
| Interactive | Carousel | carousel/v1/carousel |
| Reusable & Dynamic | Experience Fragment | experiencefragment/v2/experiencefragment |
| Reusable & Dynamic | Content Fragment | contentfragment/v1/contentfragment |
| Reusable & Dynamic | Content Fragment List | contentfragmentlist/v2/contentfragmentlist |
| Reusable & Dynamic | List | list/v4/list |
| Navigation | Navigation | navigation/v2/navigation |
| Navigation | Language Navigation | languagenavigation/v2/languagenavigation |
| Navigation | Breadcrumb | breadcrumb/v3/breadcrumb |
| Navigation | Table of Contents | tableofcontents/v1/tableofcontents |
| WCM Forms | Form Container | form/container/v2/container |
| WCM Forms | Form Text | form/text/v2/text |
| WCM Forms | Form Options | form/options/v2/options |
| WCM Forms | Form Hidden | form/hidden/v2/hidden |
| WCM Forms | Form Button | form/button/v2/button |

27 inclus, 3 différés (Quick Search : stratégie multi-tenant; Content AI Search : prérequis Content AI; Progress Bar : cas d'usage), 1 exclu (Social Media Sharing : déprécié). Attention : divergence documentaire Content Fragment v1/v2 signalée; v1 provisoire, inspecter upstream. Ne pas déduire l'existence de chemins /libs ou l'authoring direct uniquement d'une liste de versions. Vérifier resource type, allowedComponentPath, policy path, markup/sélecteurs, contrats des propriétés, JS/clientlibs et migration majeure explicite. Available (runtime), Included (scope), Allowed (contexte) et Supported (preuves) sont indépendants. Validation par composant : Specified → Implemented → Offline Validated → Runtime Validated; lifecycle Active séparé, conditionné aux preuves runtime. #6 valide la disponibilité réelle.

### SF3.2 — Native First, Progressive Enhancement

Zero Custom Backend != Zero Runtime Dependencies. Adobe fournit markup, Sling Models, dialogs, clientlibs et comportements; AEM fournit services; Theme fournit CSS/tokens et progressive enhancement ciblé, JS vanilla idempotent, instances multiples, non intrusif. Aucun nouveau moteur Accordion/Tabs/Carousel, pas de jQuery introduit par la foundation, pas de bundling Core JS en production, pas d'URL /etc.clientlibs hardcodée dans le thème. Inventorier catégories et dépendances transitives depuis la release de référence; ne pas dériver d'une version de composant. Page Policies et inclusions natives pour Core, Site Theme Builder/Front-End Pipeline pour thème. Ordre cible : CSS natif puis thème, scripts selon contrats de chargement natifs; vérifier ordre réel et absence de double chargement. Authoring clientlibs gérées par AEM.

Native Context-Aware Configurations sous /conf/<site-id>/sling:configs : Data Layer activée; HTML Page Items non provisionnée sans besoin; PDF Viewer configuré explicitement si nécessaire. Noms qualifiés Adobe à confirmer; aucun schéma custom OSGi. Vérifier binding sling:configRef et remapping. Adobe Client Data Layer activé par défaut (window.adobeDataLayer, événements natifs cmp:loaded/cmp:click/cmp:show/cmp:hide selon couverture réelle). Analytics-ready, not Analytics-dependent : aucun consumer, tag manager, tracking tiers, identifiant marketing. Consentement et confidentialité à gérer par le site.

Web-Optimized Image Delivery privilégiée, fallback Adaptive Image Servlet, capacités natives de renditions et lazy loading. Aucune réimplémentation de livraison.

| Dépendance | Cible |
| --- | --- |
| XF | Templates/variations et header/footer localisables |
| CF/CF List | Modèle neutre et fragments d'exemple |
| Navigation | Points d'ancrage site-local, structure linguistique |
| PDF Viewer | Adobe Document Services, prérequis documentés |
| Embed | Intégrations externes opt-in, defaults restrictifs |
| WCM Forms | Action/service explicites, aucune collecte provisionnée |
| Image/Download | Assets DAM originaux/neutres |

Classification des dépendances : platform-provided, provisioned, site-configured, external-service (peuvent coexister). Aucun credential, API key, endpoint de soumission, script marketing, stockage de données personnelles configuré, HTML libre Embed ou assouplissement CSP/Dispatcher par défaut. Ne pas supposer une policy de sécurité inexistante. Lab offline (#4) : fixtures HTML locales et JS upstream versionné uniquement si licence/provenance/dépendances vérifiées; même thème compilé; pas de faux moteur ni services AEM simulés présentés comme réels. Interactions non reproduisibles explicitement non validées.

### SF3.3 — Production-minded Defaults, Flexible Authoring

Configuration via le mécanisme natif approprié : Content Policy, Initial Content, CAConfig, runtime default, Theme ou documentation. Les valeurs suivantes sont des intentions approuvées; chaque propriété JCR doit être vérifiée dans le dialog/design dialog/code upstream. Ne pas inventer de propriété ni masquer par CSS ce qui doit être désactivé nativement.

| Component | Defaults cibles |
| --- | --- |
| Page | SEO natif, clientlibs, contexte policy, ACDL; aucun domaine/canonical imposé ni marketing |
| Container | Shell Simple, main grid 12 colonnes; styles contexte/largeur; backgrounds libres image/couleur désactivés |
| Title | H2 initial; H1–H6 selon contexte; Featured/Supporting |
| Text | RTE sémantique, Lead/Supporting |
| Image | Web-optimized, lazy loading, alt/decorative, DAM, crop; remote assets opt-in |
| Button | Primary initial; Secondary/Tertiary; liens et icônes natives si configurées |
| Teaser | Image, titre, description, liens, CTA; H2 initial; Featured/Supporting |
| Separator | Default/Subtle/Strong |
| Download | DAM; nom, format, taille lorsque disponibles |
| Embed | HTML libre désactivé; services externes opt-in |
| PDF Viewer | PDF DAM, configuration Adobe Document Services requise |
| Accordion | Plusieurs panels ouverts permis; single expansion configurable |
| Tabs | Premier panneau actif par défaut sans sélection; panel allowlist |
| Carousel | Autoplay off; contrôles natifs; premier slide initial |
| Experience Fragment | Sélection variation XF; résolution localisée header/footer |
| Content Fragment | Modèles/fragments structurés, exemple neutre |
| Content Fragment List | Modèle/chemin/tags selon capacités; max initial recommandé 12 |
| List | Children, Fixed, Search, Tags; liens activés; max initial recommandé 10 |
| Navigation | Racine de langue, profondeur 2, racine non affichée |
| Language Navigation | Racine site et profondeur adaptée au profil linguistique |
| Breadcrumb | Site-local, page courante visible, pages masquées exclues |
| Table of Contents | H2–H3 par défaut, exclusion chrome si natif possible |
| Form Container | Quatre enfants WCM Form seulement; aucune collecte initiale |
| Form Text | Types, labels, validation et messages natifs |
| Form Options | Checkbox, radio, select natifs |
| Form Hidden | Valeurs techniques non sensibles |
| Form Button | Bouton/soumission native; skin cohérent Button |

RTE : H2–H6, paragraphes, gras, italique, superscript/subscript, liens, listes ordonnées/non ordonnées, citations, caractères spéciaux, tableaux avec exigences a11y. Pas de font family/size, couleurs, inline styles arbitraires ni source HTML editing. Hiérarchie éditoriale distincte de la taille visuelle. Vérifier plugins effectivement supportés.

Images : largeurs 320, 480, 640, 960, 1280, 1600, 1920, 2560 px; JPEG quality 82 % pour le mécanisme applicable; alt/decorative, sélection DAM et crop natifs. Hero/LCP : ajustement natif ciblé si disponible, pas de désactivation globale du lazy loading.

Modèle CF d'exemple `content-item` : title (single line text), summary (multi-line text), body (multi-line text), image (content reference), link (single line text). Démonstration minimale des deux composants, non modèle universel. Provisioning réel à détailler SF4. Aucun navigation root global /content. Vérifier localisation et niveau breadcrumb/TOC. WCM Forms : actions natives potentiellement disponibles (Post Form Data, Mail, Store Content); ne pas présumer qu'une policy les désactive toutes. Aucun formulaire opérationnel initial; fixture offline sans collecte. Les sites configurent explicitement les services.

Readiness cible révisée (F01, approuvé le 15 décembre 2026) : 19 candidats out-of-the-box sous réserve du provisioning de leurs dépendances et preuves; 8 conditionnels (Embed, PDF Viewer, Table of Contents et 5 WCM Forms). Table of Contents v1 reste inclus dans les 27 composants; readiness site-configured, dépendance native plateforme : activation de TableOfContentsFilter via configuration OSGi et Full-stack Pipeline par la plateforme AEMaaCS. Aucun filtre custom ni configuration OSGi embarquée; documenter le prérequis et vérifier le fonctionnement réel dans #6. [Preuve F01](evidence/site-foundation-native-discovery.md#finding-f01--table-of-contents--prérequis-plateforme-non-anticipé). Classification 19/8 provisoire selon découvertes ultérieures. Ce n'est pas une mesure de fonctionnement. PDF Viewer ne possède pas nécessairement de Design Dialog (vérifier baseline), utiliser configuration native adaptée. Ne pas forcer une policy vide fictive pour chaque composant.

### SF3.4 — Declarative Development Contract

Quatre manifestes JSON initiaux (étendus à six par SF4.4–SF4.5) sous reference-project/manifests/ et leurs JSON Schemas versionnés sous manifests/schemas/. Contrat déclaré = manifestes; implémentation = FileVault XML et thème. Vérifier la cohérence plutôt que générer systématiquement le XML via un DSL propriétaire. Pas de dépendance runtime.

| Fichier | Responsabilité |
| --- | --- |
| site-foundation.json | Identité, version, templates, contrats globaux |
| component-catalog.json | Composants, contrats natifs, dépendances, compatibilité |
| policy-catalog.json | Identités, chemins relatifs, versions, fingerprints, références de styles |
| style-registry.json | Style IDs, labels, classes publiques, intentions |

Références logiques entre manifestes plutôt que duplication. Champs par composant : identity (id, title, category, contractVersion), native (resourceType, allowedComponentPath, componentVersion, coreComponentsBaseline), policy refs, authoring contexts, theme (rootSelector, styleRefs, contextAware), dependencies, configuration (defaults + mécanisme), readiness (profile et vérification), lifecycle, validation (state, evidenceRefs). Champs facultatifs selon applicabilité. Exemple Teaser : id teaser, resource type core/wcm/components/teaser/v2/teaser, policy teaser.default, contextes main/article/container/panel, rootSelector .cmp-teaser, styles teaser.featured et teaser.supporting, readiness out-of-the-box candidate non vérifiée, experimental, specified. Nomenclature exacte des champs et valeur de contractVersion initiale à finaliser dans les schémas, sans contredire ce contrat.

API publique : IDs logiques des composants/policies/styles, classes publiques, noms de contextes, resource types supportés. Détails internes libres : Sass, tokens privés, fonctions JS, tests et tooling. Markup/sélecteurs/hooks Adobe = dépendances externes surveillées, pas contrôlées. Migration explicite pour breaking changes (resource type, propriétés/types JCR, policy identity, styles, classes, markup, hooks, nouveaux prérequis obligatoires). Versions indépendantes et preuves par scope.

Lifecycle : experimental, active, deprecated, retired. Validation : specified, implemented, offline-validated, runtime-validated (orthographe exacte à fixer au schema). Readiness : out-of-the-box candidate, site-configured, external-service (documenter plusieurs prérequis si nécessaire). Active exige preuves runtime sur le périmètre revendiqué; une dépendance externe ne rend pas le support impossible. Retired n'implique pas effacement du contenu existant. Offline validated ≠ certification runtime.

Evidence : id, componentId/contract, niveau L1–L6, méthode, source upstream (URL/tag/commit/fichiers), référence du test/artefact, résultat passed/failed/not-executed/not-applicable, limitations. Une déclaration JSON ne suffit pas comme preuve; résultats indépendamment vérifiables. Exemple teaser.native-resource-type, L2, upstream-contract-inspection, release 2.33.0, not-executed avant vérification. D6 pour la provenance/licence des fixtures.

Validations : schema, identities uniques/stables, resource type upstream, références policies, registre styles, contextes/Allowed Components, dépendances, FileVault, theme contract (#4), evidence. Regrouper dans peu de validateurs autonomes; outils natifs en priorité. AI-ready : agents peuvent lire contrats et preuves pour skinning, ajout de composant, drift upstream, migration; aucun recours obligatoire à l'IA. Docs dérivées des manifestes (catalogue, styles, policies, compatibilité, validation, prérequis) progressivement #7; ADR et guides manuels.

## SF4 — Content Foundation

### SF4.1 — Language-first & Profile-driven Site Structure

Deux profils MVP et un profil expérimental : Unilingual (une racine de langue), Multilingual (branches indépendantes, sans MSM obligatoire), Multi-market/MSM (language masters séparés des branches marché/langue, Live Copies à créer via mécanismes natifs, POC/runtime #6, non bloquant pour la bêta). Même convention linguistique pour un site unilingue et multilingue. Ne pas fabriquer de relations MSM dans les XML; traduction et rollout sont distincts.

Reference Project : Multilingual, EN/FR, locale en-CA/fr-CA, langue par défaut en, MSM off. Home Page distincte de la racine linguistique; slug home/accueil. Les racines de langue sont des pages AEM valides, non de simples dossiers; la racine du tenant est un point d'ancrage. Slugs éditoriaux localisables (about/a-propos). La résolution des chemins différents par Language Navigation est un scénario à vérifier, non une capacité garantie; aucun moteur custom. Ne pas dépendre des noms de pages au runtime hors routing explicite.

```text
/content/<site-id>/
  en/
    home
    about
    errors/404
  fr/
    accueil
    a-propos
    errors/404
```

Profil MSM conceptuel : /content/<site-id>/language-masters/{en,fr}, /ca/{en,fr}, /us/en, /fr/fr. Ne pas livrer simultanément profil simple et MSM par défaut. Le générateur #8 paramètre profile, tenant ID, language ID, locale, default language, home slug et market ID si applicable; validation de l'unicité des locales, appartenance de la langue par défaut, noms réservés et chemins. Le hostname n'est pas un tenant ID. Pas de custom wizard Quick Site Creation.

JCR indépendant des URLs publiques. Cible indicative : /fr/accueil → /fr/, /en/home → /en/, /fr/services → /fr/services.html. Domaines, redirections, mappings entrants/sortants, résolution des racines et statut HTTP à finaliser SF5, pas de routing custom dans #3. Navigation root = racine linguistique (ou marché/langue), Language Navigation root = tenant, depth 1 pour profils simples, 2 candidat MSM (à vérifier, y compris exclusion des masters); Language Navigation initiale uniquement pour plusieurs langues. Les slugs traduits et fallbacks sont des scénarios #6.

### SF4.2 — Shared XF Foundation, Contextual Templates

Extension explicite de SF1 : un Template Type XF générique `experience-fragments-base` avec conteneur éditable sans chrome; trois Editable Templates `experience-fragments-header`, `experience-fragments-footer`, `experience-fragments-content`. Total 3 Template Types (2 Pages + 1 XF), 9 Editable Templates (6 Pages + 3 XF). Respecter conventions de resource type, nommage et Allowed Templates natives; vérifier leur sérialisation. Réutiliser les policies container.header, container.footer, container.default respectivement et les contextes SF2; pas de duplication arbitraire.

Header : identité via Image liée ou Title, Navigation, Language Navigation pour profils multilingues, Container; Button facultatif autorisé mais non provisionné par défaut. Menu mobile relève du thème #4, pas de nouveau Core Component. Footer : identité, Text, Navigation/List/Text, copyright, Container; description et liens légaux facultatifs, jamais de fausses pages légales ni liens invalides. Generic Content XF : compositions libres (banner, information, contact, section réutilisable), pas un template par composition.

```text
/content/experience-fragments/<site-id>/
  en/
    header/master
    footer/master
    shared/example/master
  fr/
    header/master
    footer/master
    shared/example/master
```

Identifiants techniques stables entre langues, titres et contenu localisés. Starter : 3 fragments par langue (Header, Footer, Shared Content Example), Essential : 2 (Header/Footer). Le shared example n'est pas injecté globalement. Les Page Templates standard référencent Header/Footer de la langue par défaut; résolution XF native selon structure correspondante et référence depuis template, avec ordre documenté language root, blueprint, live copy, configured XF. Vérifier présence et localisation réelle; fallback vers une autre langue non souhaité. Ne pas présumer la même résolution pour une référence XF éditoriale dans une page. Les références éditoriales sont explicites. Header/Footer verrouillés dans Page Template mais contenu modifiable dans console XF. Rôles conceptuels Template Author, XF Author, Page Author, permissions natives sans rôle custom.

Pas de Header/Footer imbriqués dans d'autres fragments structurels; aucune référence circulaire dans le contenu provisionné. Les allowlists ne garantissent pas l'absence de cycles en runtime; restrictions éventuelles à justifier, pas d'enforcement custom. Theme context-aware pour fragments intégrés, fallback visuel cohérent en édition XF autonome. Target/Social/omnichannel hors MVP, pas de désactivation artificielle des fonctions natives. #3 vérifie templates, mappings, Allowed Templates, références localisées, cycles et isolation; #4 skin/responsive/contextes; #6 wizard, fallback, publication et dépendances.

### SF4.3 — Minimal Starter Website

Deux profils de contenu indépendants du profil linguistique : Essential (racines, Home, Header/Footer, 404 par langue), Starter (Essential + About, exemples éditoriaux, Shared XF). Même capacité technique : 3 types, 9 templates, catalogue 27, mêmes policies et thème. Starter est la baseline Reference Project. Paramétrage #8, pas de wizard custom. Ne conserver aucune référence à un contenu absent de la distribution. Les modèles CF et assets d'exemple suivent SF4.4–SF4.5; le Showcase est une option indépendante du profil linguistique, réservée à Starter au MVP (SF4.6).

| Page | EN | FR | Template | Profil |
| --- | --- | --- | --- | --- |
| Home | home | accueil | home-page | Essential/Starter |
| About | about | a-propos | content-page | Starter |
| Error | errors/404 | errors/404 | error-page | Essential/Starter |

Home Starter : Hero = Featured Teaser (H1, image, description, CTA vers page existante), introduction Title H2 + Text, section Responsive Container + 2 Teasers. Header/Footer XF structurels. About : Breadcrumb (configurer site-local, vérifier chemin), Title H1, Text, Shared Content XF localisé, même shell standard. Contenu indicatif original/neutre en EN/FR, pas de vocation sectorielle ni identité de marque imposée. Essential : Home simplifiée, aucune référence About ou asset d'exemple absent. Article/Landing/Blank disponibles via templates, démontrés via Showcase plutôt qu'instanciés dans le site initial.

Template Initial Content = squelette copié sur nouvelles pages (Home Featured Teaser + composition; Content libre; Article Breadcrumb/Title; Landing Featured Teaser/Button; Error Title/Text/Button; Blank vide). Aucun lien fictif, texte localisé ni asset arbitraire imposé dans le squelette. Provisioned Content = pages réellement éditées/localisées, toutes modifiables ou supprimables avec ajustement des références. Pas de dépendance du thème aux pages de démo. Site name paramétrable, aucun Lorem Ipsum, hiérarchie headings/alt/liens accessibles, références résolubles, aucun lien externe arbitraire, tracking tiers, collecte ou faux document légal, métadonnées SEO pertinentes sans garantie d'indexation. #3 valide structure et liens; #4 composition visuelle; #8 profils; #6 création/édition/publication.

### SF4.4 — Responsibility-driven Asset Architecture

DAM = contenu éditorial (logo modifiable par auteur, photos, illustrations, documents, CF); Theme Resources = design system (fonts, UI icons, patterns, textures, illustrations d'interface), lifecycle Git/build/Front-End Pipeline. Ne pas coder de chemin DAM tenant dans le thème; utiliser conventions du build. System font stack privilégiée pour le thème neutre, choix final #4. Organisation thème indicative src/resources/{fonts,icons,patterns,illustrations}, dist/{css,js,resources}; détails build #4.

DAM tenant-local : /content/dam/<site-id>/brand, images/{shared,en,fr}, documents/{shared,en,fr}, fragments/{en,fr}; créer uniquement les dossiers nécessaires. Structure selon nature des assets, pas une copie de l'arbre de pages. Share by default, localize when necessary : un binaire pour photos/logo/illustrations neutres, versions locales pour infographies textuelles, PDF et CF. shared signifie intra-tenant uniquement. Alt text selon langue/contexte, pas seulement metadata DAM. Kebab-case, extensions minuscules pour assets distribués; pas d'enforcement custom.

| Binaire | Format/dimensions cibles | Profil |
| --- | --- | --- |
| brand/logo.png | PNG transparent 512×512 | Essential/Starter |
| images/shared/hero.jpg | JPEG 2560×1440 | Starter |
| images/shared/editorial.jpg | JPEG 1600×1200 | Starter |
| documents/en/sample.pdf | PDF accessible 1 page | Starter EN |
| documents/fr/sample.pdf | PDF accessible 1 page | Starter FR |

5 binaires Starter bilingue, 4 unilingue, 1 Essential. Budget média initial max 2 Mo, hors renditions et CF (quality gate produit, unité exacte à préciser en implémentation). Originaux neutres redistribuables. Metadata minimales dc:title, dc:description, dc:creator, dc:rights, MIME réel, langue si pertinente. Vérifier propriétés/types natifs, aucun Metadata Schema custom imposé.

Provisionner originaux et metadata nécessaires; vérifier si renditions minimales requises. Pas de génération de toutes les largeurs responsive dans le package. Le traitement automatique à l'import Quick Site Creation n'est pas garanti; Reprocess Assets natif si nécessaire, vérifier #6. Asset Microservices et Web-Optimized Image Delivery/Adaptive Image Servlet natifs; aucun custom workflow/Asset Compute Worker. Remapping des références DAM dans pages/XF/CF attendu selon contrat Adobe, simulation deux tenants #3 et vérification runtime #6. Dossiers ne constituent pas ACL; permissions et delivery plateforme. Aucune dépendance cross-tenant par défaut, partage organisationnel possible hors baseline.

Extension SF3.4 : `asset-catalog.json` + schema, id, path relatif DAM, category, profiles, localization, MIME, dimensions, provenance/origin/distributionStatus, checksum SHA-256 du vrai binaire. Pas de checksum fictif. Droits vérifiés avant bêta publique; aucun asset WKND/Adobe Stock/AEM Component Library sans droits explicites. #3 scope, fichiers, MIME, dimensions, taille, metadata, provenance, checksums, remapping; #4 rendu et ressources thème; #5 packaging; #6 processing/publication; #8 sélection de profil.

### SF4.5 — Minimal Structured Content Foundation

Structured Content-ready, not Headless-first. Un modèle générique `content-item` illustratif, pas un modèle métier universel; aucun champ composite ou modèle imbriqué. Modèle tenant-local sous /conf/<site-id>/settings/dam/cfm/models/content-item. Activer capacité modèles CF pour les deux profils, configuration/binding DAM site-local, Allowed Models natifs explicites dans Starter, pas de dépendance globale. Essential ne livre ni modèle d'exemple ni instance; permettre création de modèles locaux, adapter Allowed Models sans référence absente. Permissions natives distinctes.

| Field | Type | Required | Localization |
| --- | --- | --- | --- |
| title | Single line text | Oui | Translatable |
| summary | Multi-line text, plain text | Non | Translatable |
| body | Multi-line text, rich text | Non | Translatable |
| image | Content reference | Non | Partagée par défaut, DAM local |
| link | Single line text | Non | Selon destination, URL/référence valide |

Property Names stables, labels modèle EN, valeurs localisées. Vérifier contraintes/types/flags réellement disponibles. Le champ link n'est pas un CTA natif garanti. Pas de CSS dépendant des champs du modèle, ni JS qui transforme le CF en Card; skin du markup natif.

Starter : 2 fragments par langue, `/content/dam/<site-id>/fragments/{en,fr}/examples/{create,compose}`, 4 instances pour Reference Project. Contenu original Create/Créer et Compose/Composer, réutilisation éventuelle des assets SF4.4. Un modèle partagé entre langues, identifiants techniques CF identiques, instances distinctes; workflows de traduction natifs, pas de résolution automatique présumée. Références de page et parent path explicitement localisés.

CF individuel : create, variation Master, Title/Summary/Body, rendu natif Default. CF List : modèle content-item, dossier examples de la langue, Title/Summary, tri title ascendant, max 12, aucun filtre tag initial. Vérifier propriétés de sélection/tri, modèle et resource type dans baseline. Aucun QueryBuilder/Sling Model/endpoint/JS fetch custom. Les deux composants restent dans le catalogue des deux profils.

Managed Evolution des modèles : labels et ajout optionnel généralement compatibles; default et champ devenu obligatoire à analyser; renommage Property Name, type changé, champ utilisé supprimé ou modèle référencé supprimé = candidats breaking. Conserver identité compatible, side-by-side content-item-v2 si incompatible, adoption explicite et migration future; pas de migration automatique #3. Extension SF3.4 : `content-model-catalog.json` + schema, id, contractVersion, path, profiles, lifecycle, fields (id/type/required/translatable), fingerprint canonique, références et compatibilité. Aucune dépendance runtime des manifestes. Pas de provisioning GraphQL endpoint/persisted queries/API custom/SPA; schémas natifs AEM éventuels préservés. #3 valide modèle/instances/types/Allowed Models/références/scope/remapping; #4 skin; #6 création/édition CF, requêtes réelles et publication; #8 profils.

### SF4.6 — Native Error Content & Dual Showcase

404 éditoriale par langue dans les deux profils, `errors/404` sous racine de langue, template error-page (freeform), Page Context Utility, aucun Header/Footer XF. Composition Image logo DAM, Text Supporting code erreur, Title H1, Text description, Button Primary vers Home localisée, layout Container Constrained si compatible avec la policy Error approuvée. Pas de nouveau composant. Vérifier application du layout sans autoriser un Container imbriqué interdit SF2.2 (utiliser main structurel si possible). Hide in Navigation, robots noindex, exclusion sitemap attendue : mécanismes natifs exacts à vérifier, y compris dossiers parents/navigation/listes. 403 gestion plateforme, 500/503/maintenance fallback indépendant d'AEM différés.

Contenu éditorial ≠ statut HTTP. Requête inexistante doit conserver HTTP 404 dans l'architecture de delivery cible, non Soft 404; accès direct à la page 404 peut renvoyer 200. Sélection tenant/langue, cache, statut, routing et fallback sont responsabilités Delivery Platform; SF5 définit contrat, #6 vérifie avec delivery configurée. Aucun Dispatcher config ou Error Handler custom #3. Ne pas prétendre qu'une 404 éditoriale configure le CDN.

Dual Showcase : AEM Component Showcase = contenu natif éditable pour dialogs, templates, policies et rendu réel; Offline Component Lab #4 = fixtures HTML versionnées, même thème compilé, interactions natives si reproductibles/licenciées, accessibilité/responsive/régressions. Pas d'équivalence runtime revendiquée. Identifiants de scénarios communs et contrats existants. Organisation conceptuelle showcase/{index,foundations,content-media,interactive,reusable-content,navigation,forms,compositions,templates}. Scope 27 composants, 9 Editable Templates, scénarios conditionnels (PDF/Embed/Forms). Couvrir configuration/defaults, styles déclarés, contextes, viewport/conteneurs, accessibilité, clavier/focus, interactions, instances multiples, contenu long/absent/états vides, selon risques; pas de produit cartésien exhaustif. Compositions : Hero, Grid, Editorial Section, FAQ, Tabs, Gallery, CF/CF List, Download/PDF, XF, WCM Forms sans collecte. Aucun composite custom.

Scénarios référencés depuis component-catalog.json (ex. teaser.default, teaser.featured, teaser.supporting, teaser.without-image, teaser.long-content, teaser.multiple-instances, teaser.context-variations); transversaux depuis site-foundation.json. Aucun septième manifeste. Déclaration ≠ preuve. Inclure Showcase dans projet source Reference Project mais exclu par défaut des distributions Essential et Starter; option indépendante includeShowcase (false par défaut) pour Development/QA. Le Lab reste dans les sources dev, jamais distribué dans Site Template. Showcase masqué navigation, non publié par défaut; noindex/masquage ≠ contrôle d'accès. Vérifier packaging sélectif #5, automatisation #8. **Décision d’implémentation Phase 06 D — approuvée par le mainteneur le 16 décembre 2026 : Starter + Showcase uniquement pour le MVP.** Essential + includeShowcase=true est rejeté explicitement (fail-fast avant sélection/génération du payload); Essential reste inchangé. includeShowcase=false par défaut pour les deux profils. Le Reference Project conserve ses fixtures source (contentMode=reference-source, Starter, includeShowcase=false) indépendamment de la valeur par défaut de distribution. Une distribution sélectionnée (contentMode=distribution) contient le sous-arbre Showcase uniquement si Starter + includeShowcase=true. Ne pas inclure silencieusement des fixtures Starter dans Essential. Le contrat de sélection et ses validations sont livrés #3; exclusion effective du package #5 et sélection par initializer #8. Les 8 composants conditionnels possèdent des instructions authorables et des références vers leurs prérequis; aucune instance active Embed/PDF Viewer/TOC/WCM Forms avant opt-in, pas de collecte ni d’activation implicite. Les 19 autres sont représentés par des instances natives. Déclaration de scénario != preuve runtime. #3 structure Showcase et scénarios; #4 Lab/skin; #6 authoring/rendu/HTTP.

### Inventaire consolidé — Reference Project

Starter bilingue hors Showcase additionnel et racines techniques : 3 Template Types, 9 Editable Templates, 27 Core Components, 4 pages éditoriales, 2 pages 404, 6 XF (fragments, hors variations), 5 binaires médias, 4 CF, 1 CF Model, 2 langues, 6 manifestes JSON (+ schemas). Showcase source vise 27 composants. Ce sont des objectifs de conception, non des artefacts déjà implémentés ou certifiés.

## SF5 — Multi-tenant Foundation

### SF5.1 — Tenant-local Foundation, Shared Runtime

Tenant = unité autonome de provisioning, configuration, contenu et évolution; peut couvrir plusieurs langues, marchés et domaines. Une Site Foundation et un Site Theme par tenant dans le MVP. Identité indépendante du hostname, marque et locale. Runtime Author/Publish, Core Components, services natifs et infrastructure partagés; définitions, contenus, assets, configurations, thème et lifecycle propres au tenant. Frontière structurelle : /conf/<tenant-id>, /content/<tenant-id>, /content/dam/<tenant-id>, /content/experience-fragments/<tenant-id> selon contenu livré. Aucun conteneur global supplémentaire ni écriture /apps ou /libs.

Isolation structurelle, référentielle et de lifecycle = Site Foundation; accès = administration AEM; delivery = Delivery Platform. Tenant-local by default : aucune référence inter-tenant provisionnée, sauf dépendances natives identifiées (Core resource types, services et ressources techniques nécessaires); aucune dépendance organisationnelle globale implicite. Partage volontaire après création possible sous gouvernance locale, pas d'enforcement custom. Modifier une policy Alpha ne doit pas modifier Bravo. Nouvelle release du template sans effet automatique sur les tenants existants (SF2.4).

Les chemins ne sont pas des ACL ni une frontière physique de sécurité. Rôles conceptuels : Platform Administrator transversal; Tenant Administrator, Template Author, Page Author, XF Author, Asset Author et Publisher avec permissions effectives selon responsabilité. Documenter groupes/ACL natifs; aucun provisioning automatique d'utilisateurs/groupes/ACL. Runtime, disponibilité, mises à jour Adobe et ressources de calcul restent partagés. Shared Site Themes et fondations mutualisées hors MVP, non requis.

#3 : scopes disjoints, références locales, simulation de deux sites et indépendance structurelle des définitions; #6 : création réelle de deux sites, modification indépendante des policies, permissions effectives, isolation thème et delivery. Un test structurel ne certifie ni accès ni cache.

### SF5.2 — Identity-driven Native Provisioning

Template identity is not tenant identity. Distinguer Template ID (produit distribué), Template Version (ZIP), Tenant ID (identité technique stable du site créé), Site Title (modifiable) et Theme Package Name (identité frontend distincte; alpha-theme illustratif, pas propriété Adobe garantie). Domaine = binding de delivery. Identifiants template/tenant lowercase kebab-case, premier caractère lettre, caractères a-z/0-9/tiret, regex `^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$`. Tenant ID unique dans l'environnement cible, stable pendant lifecycle normal. Réserver notamment dam, experience-fragments, global et cq:tags (ce dernier déjà exclu par regex); vérifier collisions et noms réservés natifs à l'implémentation. Convention produit, non restriction JCR native.

Tenant-root Configuration, Native Inheritance : /conf/<tenant-id> lié depuis le contenu. Distinguer cq:conf (AEM) et sling:configRef (Sling CAConfig), non interchangeables. Cible illustrative : deux références vers /conf/<tenant-id> si nécessaires, sur jcr:content racine; emplacement, types, nécessité, héritage et remapping à vérifier par consommateur. Configurations natives uniquement : WCM templates/policies, DAM/CF Models, Site Theme/Core Page, Adobe Client Data Layer et PDF Viewer selon prérequis, propriétés/structure de localisation. Aucun TenantConfig custom ni Sling Model/service Java. Tenant = niveau principal; market/language extensions possibles; pas d'override page provisionné; global = fallback natif uniquement, sans dépendance préinstallée.

Deux transformations : #8 NPM Initializer substitue déterministement les identités autorisées du Reference Project vers projet Site Template généré, hors AEM; Quick Site Creation instancie le ZIP et doit remapper l'identité source vers tenant au provisioning (#6). Cible : quatre racines corporate-starter deviennent alpha ou bravo. Remapper cq:conf, sling:configRef, cq:template, cq:allowedTemplates, mappings de policy tenant-specific, XF, DAM, CF et modèles, racines navigation et liens internes. Préserver resource types natifs, Style IDs, URLs externes et textes éditoriaux; transformation structure-aware par chemins/propriétés identifiés, jamais search-and-replace global. Ne pas inventer API/propriété Adobe. Vérifier collisions, références source résiduelles (hors provenance légitime), bindings thème et résolution CAConfig. Aucun wizard custom. En cas d'écart natif, documenter et arbitrer, pas de backend custom préventif.

Contrat déclaratif source (Phase 07 A) dans site-foundation.json et son schema v1, toujours pré-release : identity.templateId/contractVersion identifient le template, tenant.id identifie l'instance représentée dans le payload. tenant.idStrategy=explicit-tenant-id est une convention produit/simulation (pas un champ Adobe ni une garantie de dérivation à partir du nom dans le wizard). tenant.configRoot/contentRoot/damRoot/xfRoot dérivent strictement de tenant.id selon SF5.1; configuration.strategy=tenant-root/inheritance=native, remapping.strategy=native-provisioning/crossTenantReferences=false sont des intentions vérifiables au niveau source. Aucun septième manifeste ni consommation runtime. Le Reference Project conserve les quatre racines reference-site; l'égalité initiale templateId/tenant.id n'est pas une contrainte. #3 identités/références/simulation deux tenants; #8 substitution réelle; #6 provisioning natif, collisions, remapping et CAConfig.

Inventaire sémantique source avant toute simulation : un locator par nœud/propriété/index multivalué ou pointeur dans les manifestes; chemin source, provenance, valeur, action remap/preserve, cible locale résolue si applicable, type DocView/cardinalité pour les propriétés. Les chemins absolus tenant-local doivent cibler le scope sémantique attendu et une ressource existante; les mappings cq:policy et chemins relatifs des assets restent relatifs, avec résolution tenant-local explicite. Préserver les chemins techniques natifs identifiés dans leur contexte (CFM, parent XF, composants permis), sans exemption globale /libs ou /content/entities. Les URLs HTTP(S) externes utilisées dans les propriétés de lien, les identifiants natifs et styles restent littéraux; le texte éditorial et la provenance ne sont pas des chaînes à substituer. Les nouvelles propriétés de chemin absolu non classifiées, références JCR typées non prises en charge et attributs href/src HTML internes détectés sont bloquants jusqu'à extension explicite du contrat. Le preflight n'est ni parseur HTML complet, ni résolveur UUID, ni moteur de provisioning. L3 doit consommer ces locators, vérifier les références et invariants après transformation avec oracle indépendant.

### SF5.3 — Convention-driven Domain Mapping

Domain-driven routing, Repository-independent URLs, Convention-driven delivery. Zero Tenant-specific Routing Code = objectif, pas Zero Domain Configuration. Binding explicite hostname canonique/aliases -> tenantId, publicRoot, defaultLanguage, languages/home slugs (marché SF5.5). Domain Registry logique maintenu par Delivery Platform, ni format Adobe ni service runtime du Site Template. Plusieurs domaines peuvent viser un tenant ou des branches distinctes. Host inconnu refusé; jamais construire de chemin JCR depuis Host non validé. Données et conventions dans site-foundation.json; format de consommation plateforme non imposé.

Convention profils simples : HTTPS, hostname canonique, premier segment langue même unilingue, homepage à la racine de langue avec slash final, pages .html, slugs lowercase kebab-case localisables, tenantId et /content absents des URLs publiques de pages. Home éditoriale distincte de racine linguistique (SF4.1). Exemple Alpha EN/FR : / -> 302 /en/ (default configurable, pas de cookie/géo/Accept-Language); /fr -> 301 /fr/; /fr/ -> rewrite interne /content/alpha/fr/accueil.html; /fr/accueil.html -> 301 /fr/ (requête publique originale, pas de boucle sur rewrite); /en/ -> /content/alpha/en/home.html; /en/home.html -> 301 /en/; /fr/services.html -> /content/alpha/fr/services.html. Bravo FR uniquement : même convention, default fr. Alias -> domaine canonique; préserver query strings selon routing/sécurité. Normalisations permanentes 301, racine 302 par choix produit; non garanties sans configuration plateforme.

Bidirectional mapping : résolution entrante et reverse mapping sortant via mécanismes natifs Sling/Dispatcher/CDN. Navigation, Breadcrumb, Language Navigation, Button, Teaser, Rich Text et List produisent URLs publiques; canonical, sitemap et hreflang absolus HTTPS (hreflang seulement pour correspondances réelles). Vérifier contexte requête et génération hors requête (sitemap), aliases et slugs traduits. Aucun rewrite de liens JS ni Sitemap Generator/Externalizer custom. /sitemap.xml par domaine, /robots.txt plateforme; assets DAM tenant-local autorisés selon filtres, /etc.clientlibs et ressources thème natives séparées; pas de masquage systématique DAM. /conf, /apps, /libs directs et contenu d'autres tenants non exposés; routes internes/techniques allowlistées.

Vanity URLs author-managed, sans préfixe linguistique possible, résolution tenant-aware, collisions routes publiques/techniques détectées, comportement de redirection configuré préservé. Même /promo sur Alpha/Bravo vers pages distinctes = exigence POC domain-scoped, non garantie par support natif vanity. Aucun code custom de résolution #3; documenter écart et arbitrer avant de revendiquer support. Pipeline logique : trusted domain binding -> classification page/vanity/asset/technique -> résolution/filtrage tenant-aware -> Publish.

#3 : fixtures déterministes URL -> JCR et JCR -> URL, bindings, normalisation, collisions, requêtes cross-tenant, simulation uniquement. #6 routing réel, aliases, SEO, accès, cache/invalidation; POC distinct vanity domain-scoped et configuration générique. POC non revendiqués ne bloquent pas bêta.

### SF5.4 — Platform-owned, Contract-driven Delivery

Site Template provides the content; Delivery Platform provides the delivery. Lifecycles distincts. Architecture de référence adaptable : client -> CDN client optionnel -> CDN Adobe -> Apache/Dispatcher -> AEM Publish. DNS/TLS/domaines = Platform Administration; WAF/traffic filters, redirects domaine et fallback infrastructure = CDN; validation hostname CDN/Apache; tenant resolution et rewrites homepage Apache; filtres/cache filesystem/invalidation Dispatcher; resource resolution et reverse mapping Sling; rendu Core/Theme et SEO Publish; 404 locale Apache/Publish. Répartition privilégiée, non prescription absolue/configuration certifiée. Éviter règles concurrentes.

Generic configuration (routing, filtres, cache, errors, normalisation, routes techniques) + tenant-specific data (Domain Registry SF5.3). Source logique commune CDN/Dispatcher/Sling; application manuelle ou générée par outillage plateforme externe. Zero Tenant-specific Code n'interdit pas fichiers générés par tenant si Adobe les exige. Ne pas imposer une seule vhost/farm. Pas de provisioner, IaC ni générateur CDN/Dispatcher dans Site Template. Plateforme existante avec configuration spécifique acceptable si respecte contrat.

Cache : privilégier chemins Dispatcher alignés repository après rewrite (/content/alpha/fr/services.html distinct de /content/bravo/fr/services.html); vérifier cohérence rewrite/cache/invalidation. CDN et Dispatcher distinguent les réponses de tenants différents; si domaines partagent racine mais rendus/SEO différents, isolation supplémentaire ou non-cache nécessaire. Pas de cache partagé de réponses authentifiées/personnalisées par défaut. HTML/sitemap TTL modéré; CSS/JS/assets versionnés TTL élevé; redirects permanents contrôlés, temporaires/404 faible ou nul, 5xx aucun cache durable. Valeurs numériques TTL = plateforme; coordonner headers CDN/règles Dispatcher. Publication/dépublication natives; limiter invalidations collatérales, considérer dépendances XF/CF/assets, distinguer invalidation Dispatcher et purge/expiration CDN; pas de visibilité immédiate garantie.

Content Errors vs Infrastructure Errors : 404 SF4.6, domaine/langue reconnue (default sinon), conserver URL et statut HTTP 404, pas de soft 404/redirection vers 200; accès direct page éditoriale distinct. Premier POC Apache ErrorDocument/DispatcherPassError, résolution dynamique tenant/langue à démontrer; éviter boucles, fallback générique si hôte inconnu, 404 manquante ou origine indisponible selon cause. 400 validation, 403 sécurité, 429 rate limiting, 500 erreur plateforme, 502/503/504 fallback infrastructure, conserver statut réel. Fallback autonome de l'origine AEM et de ses assets; page générique plateforme initialement, personnalisation domaine ultérieure. Config Pipeline CDN et hébergement autonome à étudier; aucun Error Handler custom ZIP.

Deny by default, explicitly allowed delivery : allowlist hostname, routes/ressources/méthodes/selectors/extensions/suffixes nécessaires, refuser accès cross-tenant, /conf, /apps et /libs directs, contenu non public et forwarding non fiable; préserver accès internes publication/invalidation. CDN client optionnel : coordonner Host, X-Forwarded-Host et validation de provenance X-AEM-Edge-Key selon contrat Adobe; aucun secret/certificat/credential dans template. Observabilité logs natifs : hostname/tenant, path, statut, HIT/MISS/bypass, latence, corrélation requêtes et traffic filter result selon disponibilité; aucun service custom.

Onboarding : Create Site (Site Administrator) -> Customize & Publish (Site Team) -> Register Domain Binding, DNS/TLS, Apply Delivery Configuration (Platform Team) -> Validate Delivery (Platform/Site Team) -> Go Live (Site Owner, approbation explicite). Pas une commande initializer.

MVP : foundation tenant-local, conventions, 404 locales, Delivery Integration Guide, exemples bindings, fixtures routing/isolation. Implémentation Dispatcher générique = POC distinct; provisioner automatisé/IaC/générateur CDN hors MVP. #3 structure, bindings, simulations/collisions; #6 routing, sécurité, cache/invalidation, 404/status, SEO, observabilité; infrastructure fallback et CDN client selon environnement/POC. Validation réelle du scope revendiqué requise pour stable, pas première bêta.

### SF5.5 — Localization by Design, MSM by Choice

Tenant (isolation/lifecycle), market (contexte d'affaires), language (contenu) et locale (conventions régionales) distincts. Conserver SF4.1 : Unilingual et Multilingual (branches indépendantes) profils MVP; Reference Project EN/FR, en-CA/fr-CA, défaut en, MSM off. Multi-market/MSM expérimental, language-masters séparés branches publiques marché/langue, MSM optionnel. Translation = traduction entre langues/Language Copies; MSM = réutilisation/synchronisation de même langue/Live Copies. Aucun rollout interlangue/inter-tenant provisionné.

Templates, policies, modèles CF et Site Theme partagés dans tenant; pages, header/footer XF, 404 localisés; XF/CF éditoriaux selon besoin; assets partagés par défaut (SF4.2–SF4.5). Contexte linguistique natif, Navigation/Language Navigation/XF natifs; slugs traduits autorisés, équivalence réelle à vérifier. Explicit Localization, No Silent Cross-language Fallback : page équivalente absente -> racine linguistique si approprié; header/footer absent = écart; asset partagé si prévu; 404 langue reconnue sinon default. Si fallback natif différent, constater/arbitrer, pas de moteur custom préventif.

Multi-market : A, domaine par marché privilégié (alpha.ca/fr/ -> /content/alpha/ca/fr/accueil; alpha.us/en/ -> /content/alpha/us/en/home); B, domaine commun avec préfixe marché (alpha.com/ca/fr/) = extension possible. Les deux expérimentales, sans changement convention language-first profils simples. language-masters exclus routing, sitemaps et navigation publics; isolation à valider delivery.

Controlled Inheritance, Local Ownership : rollout explicite par défaut, overrides locaux, Deep Live Copies privilégiées pour branches cohérentes, éviter Nested Live Copies, aucun Custom Rollout Action ni publication automatique provisionnée. Blueprint/Live Copy via mécanismes natifs, jamais fabriquer relations MSM en XML sans preuve. POC : création native, conservation overrides, remapping, XF/localisation, navigation marchés, exclusion masters. Automated Translation/custom rollout hors MVP; compatibilité native Translation à valider; POC MSM non bloquant bêta.

Extension conceptuelle site-foundation.json : localization.profile, languages/home, defaultLanguage profil simple; expérimental defaultMarket, markets (languages, defaultLanguage, locales), msm.enabled/strategy=language-masters/rollout=explicit. Aucun septième manifeste ni création de relations MSM par manifeste. Seuls Unilingual et Multilingual à implémenter/valider intégralement #8; multi-market/MSM POC/#6.

### SF5.6 — Independent Lifecycle, Explicit Adoption

Provision once, evolve independently, adopt explicitly. Lifecycles indépendants initializer npm, Site Template ZIP, Site Foundation, Theme (Front-End Pipeline), contenu éditorial, runtime Adobe, Delivery Platform. Nouvelle release initializer sans impact direct projets générés; nouveau ZIP sans upgrade automatique tenants. Runtime évolue sous contrôle Adobe, adoption majeure resource types distincte. Always Current != Automatically Migrated.

Étendre SF2.4 aux Template Types, Editable Templates, policies, configurations natives et CF Models : Foundation (baseline intacte), Customized Foundation (modifiée), Local (créée/copied localement, exclue updates foundation). Classification logique, aucun type AEM custom. Starter content (pages, XF, CF éditoriaux, logos, assets, 404) appartient au tenant dès création : pas de managed content, aucun écrasement automatique. Versions indépendantes Site Template, Site Foundation, Theme Foundation, Policy Definition, Content Model, resource type Adobe; release assemble versions compatibles. Patch label, minor ajout optionnel sous réserve, default potentiellement breaking, suppression Style ID utilisé/structure incompatible/version majeure resource type à analyser. Évaluer impact sur contenu réel : structure Editable Template affecte pages existantes, initial content non rétroactif.

Trois stratégies : compatible update (identité/chemin conservé, adoption explicite); side-by-side breaking (default + default-v2, adoption progressive); local fork autonome (toujours valider runtime). Pas de copie à chaque release ni suppression de définition utilisée. Conserver états SF3.4, fingerprints canoniques SHA-256 SF2.4, baselines historiques et preuves; normaliser uniquement différences d'identité dont équivalence démontrée. Baseline = dernière version adoptée connue, Local = état actuel, Target = version candidate. Three-way comparison : préserver changements locaux non contradictoires, arbitrer conflits; absence de conflit de propriété ne garantit pas compatibilité fonctionnelle. Baseline/provenance inconnue = exclure updates automatiques; Local=Target = déjà aligné à vérifier, pas adoption implicite.

Migration Core directe sans proxy : analyser resource types, propriétés/structures JCR, Allowed Components, policy mappings, styles, markup/hooks, thème et fixtures/régressions. Thème indépendant mais compatible : contrat de version Site Foundation et component contract (ex. siteFoundation >=1.2.0 <3.0.0, componentContract 1.x, illustratif) dans tooling/CI, non interprété nativement par Front-End Pipeline. Support simultané anciens/nouveaux si nécessaire : Expand (thème compatible V1+V2) -> Migrate -> Contract (retrait après audit). Format ranges à finaliser schemas #3/#4.

Tenant lifecycle : Provision -> Configure -> Customize -> Operate -> Assess -> Evolve -> Decommission. Renommage/archivage/suppression hors automatisation initializer. Workflow futur SF2.4 : Discover -> Compare -> Assess -> Dry Run -> Approve -> Apply -> Validate -> Record. Inventaire usages/dépendances, impact/conflits, approbation tenant, changements ciblés, validation Author/Publish/thème/delivery et baseline adoptée. Upgrade Tool indépendant de l'initializer. Backup/rollback adaptés : définitions/mappings, modèles et données CF affectées, migration inverse/restauration contenu, redéploiement thème compatible, rollback delivery plateforme. Rollback code != rollback contenu, pas de garantie atomique. Aucun upgrade engine, rollback automatique ou migration effective dans MVP.

MVP : identités, versions, fingerprints, baselines historiques versionnées, contrats compatibilité, documentation et validations offline, six manifestes existants. Futur chantier : inventaire JCR, drift detection, three-way merge engine, migrations/rollback automatisés, health report/dashboard ou CLI compagnon (format non tranché). Health report cible : aligné/customized/conflits/inconnus, versions disponibles, compatibilité theme/Core, deprecated definitions et breaking changes, basé sur inventaire réel et preuves. Aucun dashboard/runtime ajouté. #3/#4/#5/#7/#9 contrats offline applicables; #6 contrats natifs scope revendiqué; upgrade/migration réelle à cadrer séparément.

## SF6 — Offline Validation

### SF6.1 — Layered, Artifact-driven Validation

Spécialiser D6, sans le remplacer : L1 Static Validation, L2 Contract Testing, L3 Simulated Provisioning pour #3; L4 Browser (#4), L5 End-to-end Build (#5/#8/#9), L6 AEM Integration (#6). Validate the actual artifacts, not just the declared intentions : les six manifestes et leurs schemas expriment les contrats, les fichiers FileVault XML et assets constituent l'implémentation. Valider les deux et leur cohérence. Aucun émulateur AEM. Native Validators First : outils standards pour les formats et contrats techniques, règles spécifiques uniquement pour nos conventions.

Tooling candidat Node.js (aligné D7 mais indépendant de l'initializer), Node.js Test Runner, Ajv, parser XML tel que fast-xml-parser ou équivalent, validateurs natifs Apache Jackrabbit FileVault, Node Crypto SHA-256 et File System API. JavaScript ou TypeScript, versions et dépendances exactes à choisir à l'implémentation; ne pas réimplémenter FileVault. Structure candidate autonome sous reference-project/ : manifests/schemas/, site/, theme/ (#4), scripts/validation/{static,contracts,provisioning,reporting}/ et tests/{site,fixtures,theme}/. Regrouper dans peu de validateurs réutilisables. Aucun import obligatoire du repo parent, aucun service IA, SDK ou runtime AEM requis. Les validateurs utiles sont distribués dans les sources des projets générés, pas dans le payload AEM runtime.

Interface candidate : npm run validate:site (L1–L3), validate:site:static, validate:site:contracts, validate:site:provisioning, npm test, validate (validation globale à terme). Même commandes et règles localement et en CI; pas de logique de validation exclusivement dans GitHub Actions. Dépendances officielles installables avec lockfiles; exécution sur fixtures locales versionnées et déterministes, indépendante de WKND/AEM Component Library et de chemins absolus. Provenance/licences selon D6.

Diagnostics actionnables avec ruleId stable (ex. SF-L2-POLICY-001), niveau, statut, sévérité, références de décisions, source (fichier/ressource), attendu/observé, message et lien preuve. Sortie console lisible et rapport JSON machine-readable, artefact généré (pas de septième manifeste), utilisable par CI et Copilot sans rendre l'IA obligatoire. Rapports distinguant passed, failed, not-executed, not-applicable et validations explicitement deferred, avec raison/stage. Sévérité et blocking/tracking distincts (SF6.1a) : erreur de contrat obligatoire bloquante; warning advisory non bloquant; info diagnostique. Un test obligatoire au stage courant échoué, absent ou non exécuté ne peut être reclassifié pour obtenir une CI verte. Deferred uniquement si attribution explicite à un stage ultérieur; G4 reste différé, jamais considéré vert. Les rapports doivent exposer les limites et l'état de validation SF3.4.

Tester les validateurs par fixtures positives et négatives indépendantes : XML malformé, schema invalide, policy inexistante, Style ID inconnu, filtre global, référence cross-tenant, asset manquant, référence source résiduelle, référence externe légitime. Une règle doit démontrer qu'elle détecte l'écart qu'elle prétend couvrir. Tests incrémentaux avec les fonctionnalités; aucune preuve revendiquée par la seule déclaration d'une règle.

### SF6.1a — Continuous Quality Feedback

Non-blocking does not mean ignored. Les findings advisory explicitement admissibles alimentent le backlog du repository mainteneur, sans modifier les Quality Gates ni introduire d'automatisation GitHub dans les projets générés. Les rapports de validation demeurent autonomes et distribuables; le Quality Issue Reporter est repository-only. Suivi d'implémentation approuvé dans [#9](https://github.com/justeverydaynormaldev/create-aem-site-template/issues/9#issuecomment-7735735779). Applicable à terme à L1–L6, pas seulement #3.

Politique déclarative par règle : ruleId, severity, blocking=false, tracking=issue pour finding admissible (noms de champs à formaliser). Advisory test failure, dérive de compatibilité significative, nouvelle capacité/version upstream à investiguer, dépréciation ou amélioration de couverture optionnelle peuvent être suivis. Erreur obligatoire = bloque, pas de conversion en dette; recommandations mineures, info, deferred et not-applicable ne créent pas d'issue. La disponibilité d'une nouvelle baseline upstream n'implique ni upgrade ni changement automatique de contrat; incompatibilité avec baseline revendiquée obligatoire = bloquante.

Job reporter distinct des validations, sur main de confiance avec permissions minimales issues: write et GITHUB_TOKEN; aucune création directe depuis PR non fiables. Pas de service externe ni IA. Consommer uniquement rapports de confiance, vérifier schéma et assainir données (pas de secrets, credentials, données personnelles ni contenu non fiable exécuté). Fingerprint déterministe ruleId + ressource + nature du finding, indépendant du commit/date; déduplication et contrôle de concurrence. Nouveau finding -> créer issue actionnable; finding connu -> réutiliser, actualiser preuves seulement si changement significatif; résolution candidate -> signaler, pas de fermeture automatique en v1; réapparition -> politique explicite de réouverture/suivi. Labels de triage (ex. automated, quality, compatibility, needs-triage), contrat impacté, contexte, lien CI/rapport, critères d'acceptation; priorisation humaine. Vérifier Project #1 Auto-add pour les issues bot, ne pas présumer son déclenchement.

#9 : tester création, réutilisation, réapparition, absence de spam, permissions, concurrence, échec du reporter visible sans masquer le résultat original, exclusion du reporter/payload d'automatisation du projet généré et absence d'effet sur les gates. Aucun reporter implémenté dans #3; #3 produit les diagnostics et contrats de rapports qui le rendront possible. Aucun changement automatique de baseline, fermeture, merge ou déploiement.

### SF6.2 — Evidence-driven Native Contract Validation

Technical Validity, Internal Consistency, Native Compatibility. Représentation statique commune Normalized Repository Model : chemin dérivé du fichier et de la structure DocView, nodes, namespaces, propriétés typées/multivaluées, références, ordre significatif et provenance fichier. Préserver la sémantique FileVault (encodage des noms, types et valeurs, propriétés multivaluées), utiliser outils natifs pour ce qu'ils couvrent; ne pas supposer qu'un parser XML générique interprète tout DocView. Index des ressources et graphe des références sémantiques réutilisables L1/L2/L3; pas de JCR embarqué ni Sling Resolver.

L1 : XML/JSON/YAML selon artefacts, schemas, DocView, types JCR avec définitions disponibles, filtres/include/exclude, métadonnées, doublons, racines et ressources réellement livrées, identités uniques/stables et noms réservés, fichiers requis, assets et fingerprints, absence de backend custom. Scopes autorisés uniquement /conf/<site-id>, /content/<site-id>, /content/dam/<site-id>, /content/experience-fragments/<site-id> selon profil; vérifier frontières de segments et ressources réelles, pas seulement filter.xml. Aucun filtre global, /apps, /libs ni /conf/global écrits. Tests natifs nécessitant package assemblé à compléter #5 (SF6.4).

L2 : inspecter les 27 Core Components du catalogue SF3.1 contre la baseline candidate 2.33.0 (tag/release exact à vérifier); resource type, version individuelle, allowedComponentPath, propriétés JCR (noms/types/valeurs), dialogs/design dialogs, policies/mappings, catégories clientlibs/dépendances transitives, CAConfig et consommateurs, markup/sélecteurs/hooks pour #4. Valider strictement les propriétés dont dépend le contrat produit; absence d'une propriété dans un dialog ne prouve pas invalidité (consommation Sling Model, héritage, service). Vérifier code upstream et conventions natives avant de déclarer une propriété valide; ne pas inventer une propriété pour satisfaire une intention. Aucune mise à jour automatique de baseline.

Reference Integrity : classifier chaque référence identifiée par sémantique, pas toute chaîne ressemblant à un chemin. Ressource/configuration locale obligatoire -> cible présente et compatible (page, XF variation, DAM, CF/model, template/policy/style); resource type natif -> preuve upstream; service platform-provided/site-configured/external-service -> contrat et prérequis documentés; URL externe -> format/politique sans test réseau obligatoire; référence cross-tenant -> refus dans baseline; dépendance inconnue -> analyse, bloque si obligatoire non vérifiée. Aucune obligation de copier les ressources Adobe dans le package. Zero Custom Backend != Zero Runtime Dependencies.

Familles de règles : SF1 types/templates/structure/initial content/mappings; SF2 contextes/allowlists/policies/styles/defaults/fingerprints; SF3 catalogue/propriétés/dépendances; SF4 langues/XF/DAM/CF/404/profils/Showcase; SF5 scopes/identité/CAConfig/isolation/conventions delivery. Cross-manifest consistency des six fichiers : site-foundation.json, component-catalog.json, policy-catalog.json, style-registry.json, asset-catalog.json, content-model-catalog.json (IDs et références logiques, unicité, versions, dépendances, profil et parité avec XML/assets). Les classes publiques et le contrat thème sont vérifiés avec #4. Aucune duplication de registre de preuves.

Evidence-driven : contrat officiel versionné et code upstream correspondant, Standard Site Template en référence uniquement, Component Library et WKND comme observations, hypothèses explicitement identifiées. D6 pour licences et provenance. Associer preuves aux entrées et résultats SF3.4 : source URL/tag/commit/fichier, méthode, version, état, scénario, artefact et limites; tag exact 2.33.0 à vérifier, ne pas déclarer inspection passée avant exécution. Offline Evidence (baseline et fixtures versionnées) séparée d'Online Discovery (check opt-in/manuel ou non bloquant, repo mainteneur, dérive/nouvelles versions/dépréciations -> SF6.1a si admissible). Aucun accès live aux sites publics bloquant; aucun renouvellement automatique des snapshots.

Deux modes conceptuels : Reference Project (contrat structurel + inventaire exact du starter et defaults approuvés) et projet personnalisé (contrats applicables et cohérence, pas obligation de conserver starter/defaults). Autoriser ajout de templates/policies locales, suppression de contenu d'exemple sans dépendance résiduelle; ne pas confondre customization légitime et drift contraire à un contrat obligatoire. Validate the contract, not conformity to the original starter. Conserver ownership/fingerprints SF2.4/SF5.6.

L1/L2 valident les conditions nécessaires, pas suffisantes : disponibilité réelle des resource types/services, application effective des policies, résolution CAConfig, authoring/dialogs, rendu HTL réel et publication restent #6. Les fixtures markup et browser tests #4 ne constituent pas des preuves de rendu AEM réel. Les écarts natifs obligatoires bloquent au stage applicable; les POC différés explicitement documentés.

### SF6.3 — Contract-driven Provisioning Simulation

Simulate the expected outcome, not the AEM provisioning engine. L3 réutilise le Normalized Repository Model des artefacts réels, clone indépendamment la source et transforme l'identité selon SF5.2. Construire Alpha et Bravo dans un modèle combiné avec racines organisationnelles communes autorisées mais scopes gérés disjoints; vérifier collisions, références et indépendance. Modèle in-memory, aucune écriture AEM, aucun package migration. Ce n'est ni Quick Site Creation, ni le générateur #8, ni un émulateur JCR/Sling/MSM/Dispatcher.

Remapping par frontières exactes de segments (/content/alpha ne correspond pas à /content/alpha-legacy) et sémantique des propriétés natives identifiées : chemins locaux des quatre racines, cq:template, cq:conf, sling:configRef, cq:allowedTemplates selon structure, XF/DAM/CF/model, navigation, liens internes et policy mappings. Préserver types et multivaluées, resource types Core, Style IDs, CSS classes, textes éditoriaux, URLs externes et provenance légitime. Aucun search-and-replace global. Vérifier identité source attendue vs cible, absence de références source remappables résiduelles et collisions avec ressources existantes/réservées. Modifier une policy Alpha dans le modèle ne doit changer ni Bravo ni baseline; ce test ne certifie pas l'effet AEM réel.

Implémentation Phase 07 B : simulation déterministe des deux copies intégrales du Reference Project (multilingual Starter, contenu Showcase présent comme reference-source; pas de sélection de profil). Le manifeste de chaque tenant et ses cinq catalogues sont clonés, les binaires copiés octet pour octet et les locators de l'inventaire SF5.2 appliqués. Les racines organisationnelles /conf, /content, /content/dam et /content/experience-fragments sont des ancêtres partagés permis, pas des ressources custom à créer; les scopes tenant gérés sont disjoints, un scope préexistant ou une collision de ressource est bloquant. Le vérificateur indépendant reclassifie chaque graphe cible, vérifie tous les locators et valeurs (y compris les littéraux), les types/ordinalités, les cibles locales, les binaires réels, les cycles XF et l'union des ressources; il compare le résultat à un oracle par position de segment, distinct de la fonction de transformation. Mutation de policy, manifeste et binaire Alpha suivie de restauration, sans modification de Bravo ni de la source; rejeu en ordre inverse et empreintes canoniques SHA-256. Aucune référence JCR UUID ni transformation HTML générale.

Pour SF2.4/SF5.6, le fingerprint de la policy native Language Navigation normalise uniquement la valeur exacte de navigationRoot pointant vers la racine de son propre tenant (au chemin de policy identifié); valeur étrangère, autre chemin et toute autre modification restent distincts. Baseline de fingerprint pré-release recalculée pour cette seule entrée (historique Git conservé). Le fingerprint CF Model conserve sa normalisation ciblée précédente. Cela ne modifie pas le payload natif ni n'implémente un moteur d'upgrade.

Le rapport L3 B distingue les neuf invariants exécutés sur la source réelle et INV-08 partiel sur le profil référence. La matrice/fixtures ciblées des profils supportés et le Delivery Integration Guide restent des critères distincts, non satisfaits par cette simulation. Aucun runtime certifié.

Invariants stables (identifiants candidats) :

| ID | Invariant |
| --- | --- |
| INV-01 | Source inchangée après simulation |
| INV-02 | Identités tenant uniques |
| INV-03 | Scopes gérés distincts |
| INV-04 | Références locales obligatoires résolues |
| INV-05 | Aucune référence cross-tenant provisionnée |
| INV-06 | Dépendances natives préservées |
| INV-07 | Aucune référence source remappable résiduelle |
| INV-08 | Aucune dépendance absente des profils supportés |
| INV-09 | Types JCR préservés |
| INV-10 | Résultats déterministes |

Fixtures positives/négatives avec résultats attendus définis indépendamment de l'algorithme : Alpha+Bravo, duplicate Alpha, tenant réservé dam, références source/tenant inexistant/cross-tenant, asset obligatoire absent, cycle de références XF provisionnés, mutation source/Bravo, référence native et URL externe légitimes. Détecter et diagnostiquer; jamais corriger silencieusement les artefacts source. Collision/remapping incomplet/dépendance obligatoire/mutation de baseline/profil MVP incohérent = bloquant. Scénarios expérimentaux ou couverture optionnelle -> SF6.1a seulement si admissibles.

Matrice MVP : Unilingual FR, Unilingual EN, Multilingual EN/FR x Essential/Starter x includeShowcase false/true = 12 combinaisons conceptuelles; 9 valides (6 sans Showcase et 3 Starter + Showcase) et 3 Essential + Showcase rejetées fail-fast (SF4.6). Aucun élargissement implicite de la baseline Essential. #3 : vrai Reference Project bilingue et fixtures ciblées représentatives des autres profils, sans implémenter l'initializer. #8 : génération effective des profils supportés; #9 : matrice complète génération/build/validation; #6 : provisioning réel de profils représentatifs. Multi-market/MSM expérimental non bloquant bêta.

Delivery Contract fixtures SF5.3/SF5.4 : domaine reconnu/alias/inconnu, racine default, langue, normalisation de homepage, mapping entrant/sortant, chemins cross-tenant interdits, collisions logiques (dont cache keys attendues), routes techniques et références. Exemples Alpha EN/FR, Bravo FR; résultats attendus indépendants du simulateur. Pas de preuve CDN, Dispatcher, Sling, cache/invalidation, statuts HTTP, vanity domain-scoped ni enforcement ACL. #6 valide Quick Site Creation, remapping effectif, permissions, indépendance fonctionnelle des définitions, binding thème et delivery; aucune certification de ces capacités par L3.

### SF6.4 — Evidence-driven Delivery & Progressive Quality Gates

Designed != Implemented != Offline Validated != Runtime Certified. Definition of Ready : vision et D1–D7 approuvés, SF1–SF6 (28 décisions) consolidés, Design Checkpoint #4 mergé, plan d'implémentation versionné; ne pas réouvrir les décisions approuvées sans arbitrage. [Plan d'implémentation](site-foundation-implementation-plan.md) = séquence opérationnelle; ce document demeure la source normative des décisions. Aucune implémentation avant approbation/merge du checkpoint.

G1 — Site Foundation : critères stables ci-dessous. Associer chaque critère obligatoire à des règles/tests exécutables et preuves traçables. L1/L2/L3 source-level #3, package-level #5 pour les contrôles FileVault nécessitant l'assemblage et parité source/payload, integrated verification #9 sur Reference Project et projets générés. #3 clôturable après réussite de son périmètre source-level et transfert explicite des contrôles ultérieurs; ne pas annoncer G1 intégralement validé avant package-level réussi. #9 réexécute les gates intégrés. G1/G2/G3/G5/G6 bloquent bêta; G4/L6 #6 différé et bloquant stable sur scope revendiqué. G2 #4, G3 #5, G5 #7, G6 #8; #20 migration identité npm selon D7, avant #8. Pas de déploiement implicite.

| ID | Critère G1 | Niveau |
| --- | --- | --- |
| G1.01 | Syntaxe et structure des artefacts valides | L1 |
| G1.02 | Six manifestes conformes à leurs schemas | L1 |
| G1.03 | Scopes FileVault dédiés et cohérents | L1 |
| G1.04 | Aucun backend custom | L1 |
| G1.05 | Catalogue Core Components versionné et vérifié | L2 |
| G1.06 | Templates et policies cohérents | L2 |
| G1.07 | Style IDs et références valides | L2 |
| G1.08 | Configurations natives documentées et vérifiées | L2 |
| G1.09 | Intégrité du contenu, des XF, CF et assets | L2 |
| G1.10 | Identités, versions et fingerprints cohérents | L2 |
| G1.11 | Simulation de deux tenants indépendants | L3 |
| G1.12 | Remapping attendu sans références résiduelles | L3 |
| G1.13 | Cohérence des profils MVP | L3 |
| G1.14 | Fixtures du Delivery Contract valides | L3 |
| G1.15 | Preuves traçables et résultats reproductibles | L1–L3 |

Évaluation par stage : échec obligatoire ou preuve obligatoire au stage courant absente/non exécutée = failed. Advisory admissible peut alimenter backlog sans contourner gate (SF6.1a/#9). Deferred explicite avec justification et issue de destination, pas de faux passed. Source checks passed distinct de G1 passed; G4 deferred distinct de G1. Pas de pourcentage de réussite substitué aux critères obligatoires. Traçabilité décision -> contrat -> artefact réel -> ruleId/test -> preuve/CI -> critère G1, via manifestes/rapports existants; ex. SF2.3 -> Style IDs -> style-registry.json + policies -> SF-L2-STYLE-001 (illustratif) -> résultat -> G1.07. Aucun septième manifeste.

Definition of Done #3 :
- Implementation : Reference Project autonome; Template Types/Editable Templates; policies/Style System; 27 Core Components intégrés selon contrats; Content Foundation et Showcase AEM; Multi-tenant Foundation et Delivery Integration Guide; six manifestes/schemas cohérents; aucun proxy/HTL/bundle/backend custom.
- Validation : L1 source-level, L2 et L3 réussis, fixtures positives/négatives exécutées, preuves upstream traçables, aucun échec obligatoire ouvert, limites et validations différées identifiées. Inventaire cible SF4 consolidé inchangé : 3 types, 9 templates, 27 composants, 4 pages éditoriales, 2 pages 404, 6 XF, 5 médias, 4 CF, 1 modèle CF, 2 langues, 6 manifestes, 4 scopes, hors Showcase additionnel et racines techniques.
- Delivery & Governance : documentation développeur, validation locale reproductible, CI applicable verte, aucune dépendance au futur initializer, contrôles package-level transférés #5 et runtime #6, approbation explicite du mainteneur. #3 reste ouverte jusqu'à satisfaction de cette DoD. Aucun POC hors MVP imposé.

Implémentation incrémentale Vertical-slice First en huit phases : 01 Native Contract Discovery; 02 Reference Project Skeleton; 03 First Vertical Slice (un type, un template, policies, une page, Page/Container/Title/Text/Image/Teaser, référence DAM; dépendances réellement requises résolues); 04 Template & Policy Expansion; 05 Component Catalog Expansion; 06 Content Foundation; 07 Multi-tenant & Provisioning Validation; 08 Site Foundation Acceptance. Tests ajoutés avec chaque tranche, pas à la fin. Détails et critères de sortie dans le plan versionné. Issue #3 = unité de livraison, PR courtes et ciblées vers main, pas de création systématique de sous-issues; créer issue additionnelle seulement si lifecycle distinct justifié. Toute déviation de contrat est documentée et soumise au mainteneur. CI, revue et squash merge uniquement après autorisation explicite. Aucune implémentation ou preuve d'exécution dans ce checkpoint.

## Reprise et limites

Point de reprise historique au merge du checkpoint #4 : Phase 01 — Native Contract Discovery; SF1–SF6 alors approuvés. Pour l'état d'implémentation courant et les preuves, consulter le [plan versionné](site-foundation-implementation-plan.md). Les profils simples demeurent la baseline MVP; multi-market/MSM, vanity domain-scoped, delivery générique et outillage de migration restent des POC/chantiers distincts. G1 source-level relève de #3, package-level de #5 et integrated verification de #9; #4, #5, #7, #8, #9 complètent les gates offline, #6 reste le runtime après bêta. SF6.1a est planifiée dans #9 (reporter exclusivement mainteneur).

Points de contrôle avant implémentation : inspection du tag Core 2.33.0 (y compris CF, types natifs et clientlibs), propriétés natives et types JCR exacts, mappings de policies y compris XF/descendants, classes wrapper/landmarks, breakpoints et Responsive Grid, CAConfig et remapping, prérequis CF/PDF/Embed/Forms, droits des assets et fixtures. Aucun résultat de ces tests n'est revendiqué ici. Les références publiques sont regroupées dans le [Reference Project](reference-project.md) et [ADR-0002](adr/0002-offline-first-validation.md); les preuves précises devront être attachées aux contrats à l'implémentation.

## Workflow de conception

Ce fichier devient le checkpoint versionné des décisions détaillées de #3. Après chaque bloc SF approuvé, mettre à jour le même document via PR dédiée (ou PR de conception déjà ouverte), sans recopier le contrat parent. Conserver les décisions approuvées, hypothèses à vérifier, points ouverts et prochaine décision. Toute modification d'un choix déjà approuvé doit être explicite. Les PR de checkpoint ne ferment pas l'issue #3 : seule la livraison complète et validée selon son scope pourra la clôturer. Respecter la gouvernance repo : branche courte, CI foundation, revue, squash merge uniquement sur autorisation du mainteneur. Ne jamais confondre approbation de conception et autorisation de merge.
