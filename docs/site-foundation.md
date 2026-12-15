# Site Foundation — Design & Implementation Contract (Issue #3)

Statut : checkpoint de conception SF1–SF3, 11/11 décisions approuvées par le mainteneur lors de la session du 14 décembre 2026 (America/Toronto). SF4–SF6 restent à concevoir. Ce document consolide les décisions, pas une preuve d'implémentation. Aucun test runtime ni packaging effectué dans ce checkpoint. [Issue #3](https://github.com/justeverydaynormaldev/aem-site-template-archetype/issues/3).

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
| SF4 | Content Foundation | Upcoming |
| SF5 | Multi-tenant Foundation | Upcoming |
| SF6 | Offline Validation | Upcoming |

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

Readiness cible : 20 candidats out-of-the-box sous réserve du provisioning de leurs dépendances et preuves; 7 conditionnels (Embed, PDF Viewer et 5 WCM Forms). Ce n'est pas une mesure de fonctionnement. PDF Viewer ne possède pas nécessairement de Design Dialog (vérifier baseline), utiliser configuration native adaptée. Ne pas forcer une policy vide fictive pour chaque composant.

### SF3.4 — Declarative Development Contract

Quatre manifestes JSON autonomes sous reference-project/manifests/ et leurs JSON Schemas versionnés sous manifests/schemas/. Contrat déclaré = manifestes; implémentation = FileVault XML et thème. Vérifier la cohérence plutôt que générer systématiquement le XML via un DSL propriétaire. Pas de dépendance runtime.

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

## Reprise et limites

Prochaine décision : SF4 — Content Foundation (structure initiale et profils linguistiques, XF, contenu de démonstration, DAM, CF, erreurs). SF5 — Multi-tenant Foundation puis SF6 — Offline Validation. Ne pas considérer les profils linguistiques, MSM, delivery contract ou structure de contenu définitifs avant approbation SF4/SF5. Les validations L1–L3 et G1 seront détaillées dans SF6; #4, #5, #7, #8, #9 complètent les gates offline, #6 reste le runtime après bêta.

Points de contrôle avant implémentation : inspection du tag Core 2.33.0 (y compris CF, types natifs et clientlibs), propriétés natives et types JCR exacts, mappings de policies y compris XF/descendants, classes wrapper/landmarks, breakpoints et Responsive Grid, CAConfig et remapping, prérequis CF/PDF/Embed/Forms, droits des assets et fixtures. Aucun résultat de ces tests n'est revendiqué ici. Les références publiques sont regroupées dans le [Reference Project](reference-project.md) et [ADR-0002](adr/0002-offline-first-validation.md); les preuves précises devront être attachées aux contrats à l'implémentation.

## Workflow de conception

Ce fichier devient le checkpoint versionné des décisions détaillées de #3. Après chaque bloc SF approuvé, mettre à jour le même document via PR dédiée (ou PR de conception déjà ouverte), sans recopier le contrat parent. Conserver les décisions approuvées, hypothèses à vérifier, points ouverts et prochaine décision. Toute modification d'un choix déjà approuvé doit être explicite. Les PR de checkpoint ne ferment pas l'issue #3 : seule la livraison complète et validée selon son scope pourra la clôturer. Respecter la gouvernance repo : branche courte, CI foundation, revue, squash merge uniquement sur autorisation du mainteneur. Ne jamais confondre approbation de conception et autorisation de merge.
