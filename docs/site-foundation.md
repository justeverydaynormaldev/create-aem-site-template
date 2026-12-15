# Site Foundation — Design & Implementation Contract (Issue #3)

Statut : checkpoint de conception SF1–SF4, 17/17 décisions approuvées par le mainteneur lors de la session du 14 décembre 2026 (America/Toronto). SF5–SF6 restent à concevoir. Ce document consolide les décisions, pas une preuve d'implémentation. Aucun test runtime ni packaging effectué dans ce checkpoint. [Issue #3](https://github.com/justeverydaynormaldev/aem-site-template-archetype/issues/3).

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

Deux profils de contenu indépendants du profil linguistique : Essential (racines, Home, Header/Footer, 404 par langue), Starter (Essential + About, exemples éditoriaux, Shared XF). Même capacité technique : 3 types, 9 templates, catalogue 27, mêmes policies et thème. Starter est la baseline Reference Project. Paramétrage #8, pas de wizard custom. Ne conserver aucune référence à un contenu absent de la distribution. Les modèles CF et assets d'exemple suivent SF4.4–SF4.5; le Showcase est un axe indépendant (SF4.6).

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

Scénarios référencés depuis component-catalog.json (ex. teaser.default, teaser.featured, teaser.supporting, teaser.without-image, teaser.long-content, teaser.multiple-instances, teaser.context-variations); transversaux depuis site-foundation.json. Aucun septième manifeste. Déclaration ≠ preuve. Inclure Showcase dans projet source Reference Project mais exclu par défaut des distributions Essential et Starter; option indépendante includeShowcase (false par défaut) pour Development/QA. Le Lab reste dans les sources dev, jamais distribué dans Site Template. Showcase masqué navigation, non publié par défaut; noindex/masquage ≠ contrôle d'accès. Vérifier packaging sélectif #5, automatisation #8. Si Essential + Showcase, résoudre explicitement les dépendances des scénarios (assets, modèle/CF, XF d'exemple) via sélection de fixtures ou profils compatibles; ne jamais générer de référence cassée. Ce point d'intégration reste à trancher à l'implémentation, pas de modification implicite de la baseline Essential. #3 structure Showcase et scénarios; #4 Lab/skin; #6 authoring/rendu/HTTP.

### Inventaire consolidé — Reference Project

Starter bilingue hors Showcase additionnel et racines techniques : 3 Template Types, 9 Editable Templates, 27 Core Components, 4 pages éditoriales, 2 pages 404, 6 XF (fragments, hors variations), 5 binaires médias, 4 CF, 1 CF Model, 2 langues, 6 manifestes JSON (+ schemas). Showcase source vise 27 composants. Ce sont des objectifs de conception, non des artefacts déjà implémentés ou certifiés.

## Reprise et limites

Prochaine décision : SF5 — Multi-tenant Foundation puis SF6 — Offline Validation. Les profils linguistiques simples et la structure de contenu sont approuvés dans SF4; MSM reste expérimental et le delivery contract doit être précisé dans SF5. Les validations L1–L3 et G1 seront détaillées dans SF6; #4, #5, #7, #8, #9 complètent les gates offline, #6 reste le runtime après bêta.

Points de contrôle avant implémentation : inspection du tag Core 2.33.0 (y compris CF, types natifs et clientlibs), propriétés natives et types JCR exacts, mappings de policies y compris XF/descendants, classes wrapper/landmarks, breakpoints et Responsive Grid, CAConfig et remapping, prérequis CF/PDF/Embed/Forms, droits des assets et fixtures. Aucun résultat de ces tests n'est revendiqué ici. Les références publiques sont regroupées dans le [Reference Project](reference-project.md) et [ADR-0002](adr/0002-offline-first-validation.md); les preuves précises devront être attachées aux contrats à l'implémentation.

## Workflow de conception

Ce fichier devient le checkpoint versionné des décisions détaillées de #3. Après chaque bloc SF approuvé, mettre à jour le même document via PR dédiée (ou PR de conception déjà ouverte), sans recopier le contrat parent. Conserver les décisions approuvées, hypothèses à vérifier, points ouverts et prochaine décision. Toute modification d'un choix déjà approuvé doit être explicite. Les PR de checkpoint ne ferment pas l'issue #3 : seule la livraison complète et validée selon son scope pourra la clôturer. Respecter la gouvernance repo : branche courte, CI foundation, revue, squash merge uniquement sur autorisation du mainteneur. Ne jamais confondre approbation de conception et autorisation de merge.
