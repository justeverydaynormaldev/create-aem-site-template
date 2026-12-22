# Reference Project — Architecture cible du MVP

> Statut : orientations D1–D5 revues; D2–D5 acceptées par le mainteneur. PR #16 mergée, Issue #2 clôturée; D6 définit la stratégie de validation sans runtime avant la bêta. Ce document est un contrat de conception, pas une preuve de build, d'import AEM ou de compatibilité runtime. La première implémentation sera réalisée manuellement dans les Issues #3–#5 et #7, avant le générateur (#8); #6 est différée à la phase bêta.

## 1. Produit et périmètre

Le Reference Project est un vrai projet de Site Template, original, autonome, fonctionnel et prêt à personnaliser. L'initializer npm le générera ensuite en remplaçant uniquement les paramètres d'identité autorisés. Aucun clone, fork, pin, patch ou téléchargement du Standard Site Template. L'IA est facultative; elle ne participe ni à la génération déterministe ni au build.

Cible : AEMaaCS Sites traditionnel, Page Editor, Quick Site Creation et livraison Publish. Adobe recommande EDS pour les nouveaux projets dans sa documentation Front-End Pipeline; EDS est volontairement hors périmètre. AEM 6.5, Forms, commerce, recherche, variantes multiples et thèmes partagés sont hors MVP. Le contrat multi-tenant, les pages d'erreur site-locales, le provisioning paramétrable et l'évolutivité des définitions font partie de la conception; leur périmètre d'implémentation reste à arbitrer. Aucun backend custom, HTL custom, clientlib de thème spécifique, dépendance runtime au générateur ou réimplémentation des interactions Core.

## 2. Contrats Adobe vérifiés sur documentation et code public

| Contrat | Implication |
| --- | --- |
| Site Template Builder | Projet npm racine avec métadonnées name, version, title, description et autres champs documentés; module site/; previews/; files/ facultatif; theme/ facultatif chez Adobe mais présent dans notre MVP. |
| Build natif | Le builder officiel appelle le build de thème et Maven, produit site.zip, theme.zip, theme-sources.zip et package.json dans un ZIP versionné. Son alias -latest.zip n'est pas une release immuable. |
| Theme Builder | Le build frontend est libre de choisir ses outils; le contrat de sortie est dist/css/theme.css, dist/js/theme.js et dist/resources/ pour les assets. Les sources du thème sont un package npm autonome. |
| Live preview | Le proxy Adobe est une référence de contrat, pas une capacité activée dans le projet. Le watch/build Vite reste disponible; l'activation live est différée par décision de sécurité D3. |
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

Dans le repository de l'initializer, le projet source est sous reference-project/. Ce sous-répertoire est le futur input du générateur, mais ne doit contenir aucune dépendance aux scripts, workflows ou chemins parents. Ne pas y initialiser un Git imbriqué. Le tester également après copie dans un dossier externe au repo. Les dossiers files/, DAM et XF ne contiennent que les ressources réellement nécessaires; ne pas créer de nœud global ni de contenu vide inutile. Les previews doivent être originales, représentatives et identifiées comme telles; pas de screenshots fictifs prétendant montrer AEM.

## 4. Site Foundation — Issue #3 (revue D1)

> [Contrat détaillé et decision log SF1–SF6](site-foundation.md) : checkpoint des décisions d'implémentation approuvées dans #3, à compléter progressivement.

### Exigences exprimées par le mainteneur

Fournir des Editable Templates utiles, solides et flexibles, des Template Types robustes pour les Template Authors, des policies par défaut évolutives, un parcours d'adoption des nouvelles versions pour les sites existants, une structure initiale paramétrable (langues, langue par défaut, MSM), des pages d'erreur site-locales et une convention multi-tenant simplifiant la gestion domain/content mapping et limitant les configurations Dispatcher spécifiques. Le provisioning propose une structure sans la rendre obligatoire après création. Les choix détaillés ci-dessous sont des propositions à challenger, non des capacités démontrées.

### Template Foundation et Policy Foundation

- Proposer des Editable Templates (Content Page, Landing Page, Home Page, Article Page, Error Page, Blank Page à challenger) et un petit nombre de Template Types réellement distincts structurellement (shell standard, composition libre, éventuellement shell erreur). Permettre aux Template Authors de créer leurs propres templates et policies en utilisant les consoles natives; ACL tenant-locales et groupes appropriés à valider avec la plateforme.
- Template Type = copie initiale; pas d'héritage dynamique du type vers les templates. Structure de template et policies affectent potentiellement les pages existantes; initial content ne s'applique qu'aux nouvelles pages.
- Identifier explicitement les définitions fournies et celles maintenues par les clients; un client peut réutiliser ou copier une policy, mais une copie n'hérite pas automatiquement des mises à jour. Définir les identités, compatibilités, resource types et IDs de style stables. Ne jamais écraser une personnalisation locale.
- Header/footer XF natifs, localisables, sans texte de marque ni contenu traduit figé dans la structure du template. Vérifier les références et le remapping; permettre un shell sans chrome lorsque pertinent.
- Catalogue Core Components étendu (approche B validée en D2), référencé directement dans le contenu, les Template Types, Editable Templates et Content Policies. Aucun proxy spécifique au site, aucune définition de composant sous /apps, aucun déploiement full-stack préalable. Voir le catalogue et le contrat d'intégration D2 ci-dessous.
- Scopes FileVault dédiés et références cohérentes; vérifier création de deux sites isolés. Pas de racine globale /content, /conf, /apps ou /libs dans le ZIP.

### Component Catalog — revue D2

**Décision : approche B (Comprehensive Core Catalog) et références directes aux Core Components natifs.** Le catalogue n'installe pas de composants : il configure l'utilisation de composants déjà disponibles dans AEMaaCS. Ne pas confondre le Proxy Component Pattern recommandé pour les projets applicatifs AEM avec Quick Site Creation. La référence Adobe utilise directement `core/wcm/components/page/v3/page` comme resource type de page, des chemins `/libs/core/wcm/components/...` dans les Allowed Components et des policies organisées par resource type natif. Son filtre FileVault ne couvre que /conf, /content, DAM et XF. Sur AEMaaCS, /apps est une zone de code immutable déployée séparément. Le MVP ne suppose aucun mécanisme de création de proxies locaux via Quick Site Creation; aucune dépendance à des proxies préinstallés.

Exemple de convention (versions illustratives observées dans la référence Adobe, à confirmer sur le runtime cible) :

```xml
sling:resourceType="core/wcm/components/teaser/v2/teaser"
```

Allowed Component : `/libs/core/wcm/components/teaser/v2/teaser`. Policy sous `/conf/<tenant>/settings/wcm/policies/core/wcm/components/teaser/v2/teaser/<policy-id>` et mapping natif depuis le template. Vérifier le resource type exact, le chemin réellement exposé, les délégations, les clientlibs natives requises (sans dupliquer les comportements JS) et le mapping d'assets. Les versions illustratives ne constituent pas un pin définitif. Ne jamais écrire dans /libs.

| Famille | Catalogue cible |
| --- | --- |
| Foundations | Page, Container |
| Content & Media | Title, Text, Image, Button, Teaser, Separator, Download, Embed, PDF Viewer |
| Interactive | Accordion, Tabs, Carousel |
| Reusable & Dynamic Content | Experience Fragment, Content Fragment, Content Fragment List, List |
| Navigation | Navigation, Language Navigation, Breadcrumb, Table of Contents |
| WCM Forms | Form Container, Form Text, Form Options, Form Hidden, Form Button |
| Différés | Quick Search, Content AI Search, Progress Bar |
| Exclus | Social Media Sharing (déprécié) |

Cible de couverture, pas une liste de composants certifiés disponibles dans tous les environnements. Vérifier disponibilité et prérequis réels, notamment modèles Content Fragment, sécurité des embeds et actions Forms. Les WCM Forms ne supposent pas AEM Forms; ne pas activer d'action de soumission non configurée. Les composants de navigation sont principalement utilisés par les templates et XF; les policies déterminent les Allowed Components selon le contexte. Les Template Authors peuvent adapter ces policies. Ne pas restreindre globalement le catalogue par des groupes de proxies inexistants.

Proposer un manifeste de développement (id logique stable, catégorie, resourceType natif versionné, allowedComponentPath, policy paths, clientlib categories, skin/selectors, état de validation et lifecycle). Aucun resourceSuperType custom, aucune dépendance runtime à ce manifeste. Vérifier la cohérence des références dans le JCR; chaque entrée devient Active uniquement après validation authoring, policy, style system si applicable, markup, skin neutre, responsive, light/dark, accessibilité et Author/Publish. Prévoir une Component Showcase facultative, non publique par défaut. Distinguer Experimental, Active, Deprecated, Retired; ne retirer qu'après audit d'usage.

**Impact lifecycle :** le resourceType versionné est porté par le contenu et les définitions qui l'utilisent. Une mise à jour majeure ne peut pas être centralisée via le supertype d'un proxy. Maintenir la compatibilité des versions existantes; une migration explicite peut devoir modifier les resource types, allowed components, mappings de policy, asset mappings, clientlibs, markup/skin et propriétés JCR, après inventaire et dry-run. Ne jamais effectuer un search/replace aveugle. Un nouveau ZIP n'upgrade pas les sites existants. Le manifeste est un contrat de compatibilité, pas une couche d'indirection.

Preuves consultées : [page racine Adobe](https://github.com/adobe/aem-site-template-standard/blob/main/site/src/main/content/jcr_root/content/aem-site-template-standard/.content.xml), [policies Adobe](https://github.com/adobe/aem-site-template-standard/blob/main/site/src/main/content/jcr_root/conf/aem-site-template-standard/settings/wcm/policies/.content.xml), [filtre FileVault Adobe](https://github.com/adobe/aem-site-template-standard/blob/main/site/src/main/content/META-INF/vault/filter.xml), [Using Core Components (proxy pattern)](https://experienceleague.adobe.com/en/docs/experience-manager-core-components/using/get-started/using), [séparation code/contenu AEMaaCS](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/implementing/developing/aem-project-content-package-structure). Le Standard Site Template demeure une référence uniquement; aucun code importé. La compatibilité de notre implémentation reste à démontrer dans #3–#6.

### Lifecycle Management — exigence d'architecture, implémentation à planifier

Le ZIP Quick Site Creation est un artefact de provisioning, pas un updater de sites existants. Séparer la release de Site Foundation, le cycle de vie des définitions gérées, les customisations locales et la release du thème.

Proposition : identités stables, versionnement indépendant des définitions si nécessaire, manifeste des définitions livrées (identité, version, chemins relatifs, empreinte, compatibilité). Pour une évolution compatible, adoption explicite après analyse; pour un breaking change, installer côte à côte et migrer les usages sur demande. Les versions ne sont pas systématiquement dupliquées à chaque patch. Les anciennes versions restent disponibles tant qu'utilisées. Les templates clients restent autonomes.

Prévoir un workflow distinct d'upgrade de Site Foundation : inventaire des usages et personnalisations, comparaison baseline précédente / état local / cible, rapport de compatibilité et dry-run, installation ciblée, migration sélective des cq:template et policy mappings seulement si compatible (vérifier aussi resource types, structure de composants, responsive layout et style IDs), test Author/Publish et stratégie de retour arrière. Restaurer les références seules ne suffit pas si la migration change le contenu. Pas de suppression de définitions utilisées, pas de modification globale ni d'installation silencieuse. Explorer les capacités natives de packaging et un outillage externe autorisé avant tout backend custom. Ce workflow et sa distribution restent à spécifier et valider; aucune API d'upgrade natif n'est présumée.

### Content Foundation — paramétrage au build du Site Template

Structure initiale configurable dans le futur générateur, sans UI custom Quick Site Creation ni dépendance aux noms de pages au runtime (sauf contrat de routing explicite).

Profils proposés :
- Unilingue : une racine de langue, même convention interne qu'un site multilingue.
- Multilingue : langues/locale et langue par défaut paramétrables, branches éditoriales indépendantes, sans MSM obligatoire.
- MSM : language masters séparés des branches de marché publiables, marchés et langues configurables; création des Live Copies via workflow natif, à tester. Les traductions et les relations MSM sont des concepts distincts. Ne pas fabriquer des relations de Live Copy en XML sans preuve.

Exemples conceptuels :
```text
/content/<tenant>/fr/...
/content/<tenant>/en/...
/content/<tenant>/language-masters/{fr,en}/...
/content/<tenant>/ca/{fr,en}/...
```

Le profil MSM est une alternative au profil simple, pas une obligation d'avoir simultanément ces chemins. Home, erreurs, navigation et XF localisés; showcase facultative/non publique. Ne pas imposer une arborescence éditoriale en dehors des points d'ancrage nécessaires. Vérifier langue par défaut dans la liste, unicité des locales, routes, noms réservés et remapping lors de la création réelle du site. Les profils sont des options de génération, pas des options présumées du wizard Adobe.

### Multi-tenant Foundation — contrat entre Site et Delivery Platform

Objectif : zéro règle Dispatcher custom par tenant dans le chemin standard, **pas zéro configuration de domaine**. Séparer l'enregistrement DNS/TLS/domaine CDN, le binding domaine → tenant/branche publique, le mapping Sling entrant et sortant, le cache et le routing Dispatcher/CDN. Un ZIP Site Template ne configure pas à lui seul ces couches de plateforme.

Proposition de convention : tenantId stable, racine publique explicite sous /content/<tenant>, racines de langue et home définies, slug d'accueil configurable, branches internes non exposées. Une configuration/registry déclarative par domaine ou alias indique la cible et la langue par défaut; pas de vhost, farm ou rewrite bespoke par site lorsque la plateforme générique le permet. Le hostname n'est pas nécessairement le tenantId. Refuser hôtes inconnus, éviter le mapping de Host non validé vers des chemins JCR, isoler cache par tenant/racine, ne pas exposer language-masters, erreurs internes ou contenu d'autres sites. Vérifier canonical host, redirects, query strings, assets, vanity URLs, sitemap et liens sortants. DNS/certificat/CDN et éventuelles exigences vhost restent des responsabilités de plateforme. Étudier Sling Mapping natif, Dispatcher générique et transformations CDN supportées, sans présumer qu'un seul vhost/farm convient à toutes les topologies. Le Site Template peut produire une fiche de contrat/données de provisioning; le mécanisme d'application est hors de son build natif.

Erreurs : fournir Error Page template et contenu 404 localisé par site (403/500/503 selon besoin et capacité). Distinguer page authorable et mécanisme de résolution d'erreur de la plateforme. Préserver le statut HTTP, pas de redirect 302 vers une page 200; éviter boucles, dépendance au Publish en panne et exposition d'erreurs techniques. Fallback générique pour domaine inconnu ou backend indisponible. AEM, Dispatcher et CDN peuvent produire des erreurs à des niveaux différents; les 5xx CDN exigent un mécanisme distinct. Valider deux domaines/tenants, erreurs localisées et isolation cache. Aucun error handler custom inclus dans le ZIP; toute évolution de plateforme doit faire l'objet d'une décision séparée.

### Validation et découpage

Distinguer le Reference Project initial (fondations et conventions), la génération paramétrable (Issue #8) et les capacités d'upgrade/routing à valider en POC. Ne pas réduire les exigences à un seul template ou un site monolingue figé, mais ne pas promettre l'automatisation complète avant les POC. Définir le scope MVP précis avec le mainteneur; proposer des Issues dédiées au lifecycle et au delivery contract sans changer silencieusement les contraintes Zero Custom Backend et Standalone.

## 5. Theme Foundation — Issue #4 (D4 accepté)

**Approche B : Neutral Design System.** Skin neutre, complet, responsive et accessible pour le catalogue supporté. La flexibilité du designer et la simplicité de l'authoring priment sur les variantes graphiques prédéfinies. Contrat sémantique et contextuel : même configuration de composant, représentations différentes selon le contexte. Une seule identité de départ; multi-thèmes hors MVP.

### Séparation des responsabilités

- Content Author : contenu, intention éditoriale, options fonctionnelles; sélectionner un style stable (ex. Featured, Supporting), sans reproduire les choix graphiques.
- Template Author : composition, contexte de page, policies, styles autorisés et défauts; les templates clients réutilisent le contrat.
- Designer : représentation selon marque, contexte de page, section, intention, état et espace disponible.
- Frontend Developer : markup Core natif, Style System, CSS custom properties, Sass, sélecteurs et container queries si utiles. Aucun HTML custom, reconstruction DOM ou backend requis.

### Context-aware design contract

Représentation = identité de marque + contexte de page + contexte de section (si pertinent) + intention de composant + état/espace disponible + color scheme. Ne pas exposer le produit cartésien de ces dimensions à l'auteur. Exemple : Page Policy définissant une classe de contexte `.page-context--promotional` ou `.page-context--editorial`, style de Teaser `.teaser--featured` identique dans les deux cas. Ne pas coupler les sélecteurs au chemin JCR ou au nom du template. Vérifier la présence réelle des classes de page et de wrapper en Author et Publish. Core Page supporte le Style System et la référence Adobe utilise cq:styleDefaultClasses sur ses Page Policies.

```css
:root {
  --type-heading-featured: var(--type-heading);
}
.page-context--promotional {
  --type-heading-featured: var(--type-display);
}
.teaser--featured .cmp-teaser__title {
  font-size: var(--type-heading-featured);
}
```

Exemple conceptuel non testé; le contexte éditorial peut conserver le fallback ou redéfinir le rôle. CSS contextuelle explicite pour layout/composition lorsque les tokens ne suffisent pas. Ne pas changer l'ordre de lecture/focus ni masquer du contenu essentiel pour obtenir un layout. Tester XF réutilisés, composants imbriqués, fallbacks et héritage des variables; éviter les résolutions prématurées. Préférer des sélecteurs peu spécifiques et ne pas multiplier les styles AEM par contexte.

### Tokens, naming et cascade

- Brand/primitives : valeurs brutes de palette, typographie, espacement, formes, remplaçables.
- Semantic : rôles stables (surface, texte, action, focus, emphasis, hiérarchie).
- Context : redéfinir les rôles selon la page/section sans créer un style par contexte.
- Component : tokens spécifiques uniquement si utiles; fallback sur rôles sémantiques.
- Foundations : reset ciblé, typographie, layout, accessibilité.
- Components : skinning natif, intentions, états, responsive.

Nommer les styles publics selon leur intention (Featured, Supporting, Primary Action), plutôt que leur représentation (Image Left, Blue Background, Large Font, Rounded). Les primitives peuvent décrire des valeurs brutes; un token technique de propriété (radius, gap, title-size) est acceptable si sa responsabilité est stable. Ne pas utiliser une valeur brute comme contrat éditorial. Contextes nommés selon le rôle de la page. Labels author-friendly localisables; préserver IDs AEM, classes publiques et sens des styles. Ne pas confondre intention de design et sémantique HTML. Variantes combinables seulement si orthogonales et utiles. Exposer les options graphiques uniquement si un besoin éditorial réel le justifie.

Organiser brand/tokens/foundations/layout/components/overrides, frontières et nomenclature exactes à définir en #4. CSS custom properties au runtime, Sass pour composition. Cascade layers proposées (reset, tokens, foundations, layout, components, utilities, overrides); vérifier la priorité des styles natifs non layerés. Liberté de modifier chaque couche au-delà des tokens. Pas de framework CSS/JS, de dépendance centrale ni de CDN tiers pour le design neutre. Light par défaut, dark via prefers-color-scheme et color-scheme; contrastes, focus, zoom, reduced motion dans les deux schemes. Entrypoints theme.scss et theme.ts; JS vanilla uniquement pour besoins non couverts par Core.

### Responsive by Design — Mobile-first by Default

**Author Once, Render Everywhere.** Une seule configuration éditoriale, un seul contenu, une seule intention sémantique par composant, indépendamment du viewport. Le designer et le frontend developer définissent l'adaptation responsive; le Content Author ne choisit pas de variantes Mobile/Tablet/Desktop pour reproduire le design. Ne pas provisionner de styles device-specific (Hide on Mobile, Desktop Layout, Mobile Image Position, etc.) ni de champs ou copies de contenu par breakpoint. Les styles d'intention restent identiques sur tous les écrans.

- Mobile-first : styles de base pour les espaces contraints, enrichissement progressif lorsque l'espace disponible le permet. Breakpoints dictés par le contenu et les besoins du design, non par des modèles d'appareils.
- Préférer les layouts intrinsèques (flex/grid, minmax, dimensions fluides, clamp lorsque pertinent), les container queries pour la composition locale d'un composant et les media queries pour les changements réellement globaux (structure de page, navigation, préférences). Tester la compatibilité navigateur et prévoir un fallback utilisable.
- Centraliser et documenter les breakpoints de layout utiles; ne pas imposer un breakpoint universel à chaque composant. Les tokens de taille et d'espacement peuvent varier avec le contexte et l'espace disponible sans changer le contrat d'authoring. Ne pas supposer que les CSS custom properties sont directement utilisables dans les conditions de media/container queries.
- Préserver le layout responsive natif AEM, les interactions Core et le mode Layout de l'éditeur. Distinguer la composition éditoriale exceptionnelle (capacités natives de placement/largeur si requises) du skinning responsive automatique. Configurer templates/policies pour éviter que les ajustements par breakpoint soient nécessaires en routine; ne pas supprimer arbitrairement les capacités natives d'authoring. Valider la coexistence des grilles/breakpoints AEM et du CSS du thème.
- Conserver le sens, les actions essentielles, l'ordre de lecture et de focus; éviter le contenu dupliqué pour chaque écran, les changements de visibilité qui suppriment une information essentielle et les réordonnancements visuels incohérents. Exploiter les capacités natives de livraison responsive des images Core, avec policies adaptées et validation des renditions; ne pas réimplémenter le mécanisme.
- Tester la même configuration de composant à plusieurs largeurs de viewport **et de conteneur** (y compris colonnes étroites sur desktop), avec contenus longs, zoom/reflow, clavier, orientations et Light/Dark. Contrôler l'absence de débordements non nécessaires, la lisibilité et l'accès aux actions. Valider en Author et Publish; aucun réglage supplémentaire par appareil requis pour le scénario standard.

Exemple : un Teaser Featured peut passer automatiquement d'une composition empilée à une composition côte à côte, ou conserver la composition empilée dans une colonne étroite sur desktop. Son intention, ses propriétés JCR et son cq:styleIds ne changent pas. Les contextes promotionnel/éditorial restent indépendants de la largeur. Ce comportement est un critère d'acceptation, pas une réalisation déjà testée.

### Critères d'acceptation

Le premier increment #4/#5 relie un skin et un Lab représentatifs au build/packaging natif pour tester tôt le contrat d'intégration. Étendre ensuite à toutes les capacités et critères approuvés; ce checkpoint n'est pas une réduction du MVP.

- Même configuration de composant à toutes les largeurs pertinentes de viewport et de conteneur; adaptation mobile-first sans styles ni contenu spécifiques à un appareil configurés par l'auteur.
- Même configuration Teaser Featured dans les contextes promotionnel et éditorial : rendu distinct sans modification de propriétés, cq:styleIds ou références.
- Template client réutilisant un contexte existant ou aucun contexte spécialisé : fallback cohérent.
- Changements de palette, typographie, layout et skinning sans modification du contenu ou des policies si le contrat est préservé. Changements incompatibles versionnés et migrés explicitement.
- Component Showcase couvrant plusieurs contextes, états, espaces et schemes; validation Author/Publish, a11y, Core JS et XF.
- Documenter API publique tokens/classes/IDs/contextes, détails internes, combinaisons supportées, fallbacks et limites du markup. Aucun catalogue certifié avant validation.

Références : [AEM Style System](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/sites/authoring/page-editor/style-system), [Core Page Component](https://experienceleague.adobe.com/en/docs/experience-manager-core-components/using/wcm-components/page), [Style System Best Practices](https://experienceleague.adobe.com/en/docs/experience-manager-learn/sites/developing/style-organization-style-system-understand-article), [policies de la référence Adobe](https://github.com/adobe/aem-site-template-standard/blob/main/site/src/main/content/jcr_root/conf/aem-site-template-standard/settings/wcm/policies/.content.xml). Exemples et naming illustratifs, à valider en #3/#4/#6.

## 6. Frontend Tooling — D3 accepté, validation build requise

| Outil | Décision proposée |
| --- | --- |
| Node.js | 22, ligne supportée dans la documentation Cloud Manager consultée; déclarer et aligner CI/pipeline. |
| npm | Lockfiles racine et theme séparés; npm ci pour installation contrôlée; pas de workspaces nécessitant le parent. |
| Java / Maven | Java 17 et Maven 3.9 comme cible de développement; compatibilité du plugin à tester, versions épinglées au build. |
| Adobe Site Template Builder | Dépendance dev racine, version publiée et épinglée après vérification; ne pas réimplémenter le ZIP natif. |
| FileVault Maven Plugin | Build content-package, versions compatibles avec le builder et validations natives; aucun profil de déploiement par défaut. |
| Adobe Site Theme Builder | Dépendance dev épinglée à 6.0.1; sa CLI proxy/live n'est pas activée en raison de la décision D3 ADAPT. |
| CSS / JS build | Vite + Dart Sass, TypeScript vanilla, modules ES en source; sortie JavaScript classique IIFE proposée, à confirmer selon le chargement natif Adobe. |
| Lint / format | ESLint, Stylelint, Prettier, EditorConfig, tsc --noEmit; contrat de support navigateurs explicite (Browserslist proposé, à relier effectivement aux outils de build concernés). |
| Tests | Vitest pour les tests unitaires frontend; Node test runner possible pour les scripts/contrats. Playwright et axe-core à introduire avec des scénarios représentatifs; tests AEM séparés. |

D3 retient Vite à la place de la proposition initiale esbuild + Sass afin de réduire l'orchestration custom. Opinionated by Default, Replaceable by Design : le contrat npm et dist reste indépendant du bundler. Les sorties dist/css/theme.css, dist/js/theme.js, dist/resources/, le build et le watch Vite sont conservés. Le TSO a approuvé la disposition ADAPT le 21 décembre 2026 dans [#82](https://github.com/justeverydaynormaldev/create-aem-site-template/issues/82) : l'activation de la CLI proxy/live Adobe n'est pas livrée. L'inspection des sources Site Theme Builder 6.0.1 a relevé TLS désactivé, absence de binding loopback explicite et transfert des requêtes non substituées; ces risques source-level n'ont pas été testés par exposition réseau. Ne pas lancer le proxy ni le remplacer par un proxy custom. Avant toute connexion AEM, #6 exige une solution approuvée qui démontre loopback (proxy et BrowserSync/UI), TLS, traitement des requêtes/credentials, configuration et arrêt propre, puis qualifie substitution, reload et round-trip sur environnement autorisé. Aucune preuve de ces comportements n'est revendiquée.

Les versions exactes des dépendances seront fixées dans #3/#4/#5, avec lockfiles réels et vérification de vulnérabilités. Le builder officiel observé peut installer des dépendances du thème lui-même : vérifier qu'il ne modifie pas les manifestes/lockfiles lors du packaging et échouer en CI en cas de drift. Pas de téléchargement de la référence Adobe.

## 7. Developer Experience

D3 conserve le build/watch Vite et le développement offline sur fixtures avec un build commun. La commande `npm run live` et l'orchestration Adobe ne sont pas livrées. La configuration `.env.example` reste un exemple, sans activation live ni credential. L'activation sécurisée, la substitution des ressources locales, le rechargement et le round-trip Download Theme Sources sont différés à #6. Le Lab ne remplace pas le proxy Adobe. Les binaires nécessaires aux fixtures du Lab résident comme copies de développement dans `reference-project/lab/fixtures/assets/`, avec provenance et SHA-256 documentés; le Lab n'en dépend donc pas dans le payload DAM du profil Starter et ces copies ne sont pas incluses dans les archives Adobe.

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
npm run watch
```

Le build racine appelle le builder officiel, valide l'artefact et conserve un ZIP versionné unique de référence pour distribution; l'alias latest reste local. Le build/watch du thème ne dépend que de theme/. L'activation du proxy Adobe et toute orchestration live restent différées conformément à la décision D3 ADAPT; `.env.example` ne prouve ni disponibilité ni sécurité d'une connexion. Une éventuelle activation exige le gate de sécurité et la qualification runtime #6. Les commandes lint, format, test, validate et clean restent des orientations produit, pas des capacités présumées implémentées. Aucun credential dans Git, aucun environnement de production par défaut, aucune commande de publication implicite.

Les sources du thème téléchargées via le Site Panel doivent conserver le README, scripts, lockfile et tooling Copilot embarqués. La CI ne suppose pas que les fichiers cachés survivent au round-trip AEM; le vérifier réellement. Le nom NPM effectif du thème après provisioning et téléchargement est à relever; ne pas présumer qu'il est conservé. La sélection de version du thème et les changements de prefixPath restent natifs. Aucune association partagée forcée.

## 8. Identity, lifecycle et Generation Contract — D5 accepté

### Trois niveaux indépendants

| Niveau | Responsabilité |
| --- | --- |
| NPM Project Initializer | Génération déterministe d'un projet à partir d'une référence versionnée et de paramètres déclaratifs. |
| Site Template Project | Projet autonome : templates, policies, catalogue natif, thème, build et tooling librement modifiables. |
| AEM Site | Provisioning natif via Quick Site Creation, identité du site, contenu, domaine et exploitation. |

Ne pas confondre l'identifiant source du Site Template avec le nom de chaque site créé à partir du ZIP. Le wizard natif reste responsable de l'identité du site provisionné. Les informations de binding domaine/contenu relèvent du contrat de delivery platform, pas du CLI de génération.

### Approche B — Opinionated & Parametric

D5 : approche B confirmée par le mainteneur. Paramétrer l'identité du projet, les profils de structure et les options éditoriales initiales. Standardiser les décisions D1–D4, tout en laissant le projet généré librement modifiable. Pas de sélection du bundler, catalogue de composants ou matrice de fonctionnalités au scaffolding MVP. Ne pas introduire de runtime de configuration dans AEM.

Exemple de configuration déclarative YAML (proposition de contrat, non implémentée) :

```yaml
template:
  id: corporate-site-template
  title: Corporate Site Template
  description: A flexible corporate website foundation
  version: 0.1.0

theme:
  name: corporate-site-theme
  version: 0.1.0

content:
  profile: multilingual
  defaultLocale: fr
  locales: [fr, en]
  homepage:
    fr: accueil
    en: home
  showcase: true

project:
  documentationLanguage: fr
```

| Paramètre | Rôle |
| --- | --- |
| template.id | Identifiant stable du Site Template et de ses chemins source; nom npm dérivé/validé selon les contraintes réelles. |
| template.title / description | Métadonnées affichées dans AEM, sans impact sur les resource types. |
| template.version | SemVer de l'artefact de provisioning. |
| theme.name / version | Identité et version du package frontend; comportement après provisioning et Download Theme Sources à vérifier. |
| content.profile | unilingual, multilingual ou msm (support MSM conditionnel au POC natif). |
| content.locales / defaultLocale | Langues uniques et langue par défaut appartenant à la liste. |
| content.homepage | Slugs initiaux par langue, validés et sans collision. |
| content.markets | Marchés, langues et langue par défaut par marché; seulement pour le profil MSM. |
| content.showcase | Inclure la Component Showcase facultative, non publique par défaut. |
| project.documentationLanguage | Langue de documentation parmi les traductions effectivement maintenues; pas de traduction automatique. Français par défaut. |

Dériver les valeurs quand elles sont déterminables sans ambiguïté; fournir des defaults documentés. JSON Schema versionné, validation de structure et validation sémantique (identifiants compatibles JCR/npm, SemVer, slugs, langues, marchés, collisions et chemins réservés). Échouer clairement pour un profil non supporté; ne pas simuler MSM avec des relations non validées. Les profils unilingual et multilingual sont la cible initiale; le profil MSM et le niveau d'automatisation sont soumis à la preuve runtime. Paramètres exacts, règles de nommage et defaults détaillés à stabiliser en #8, après le Reference Project.

### Interface CLI proposée

```bash
create-aem-site-template init
create-aem-site-template validate --config site-template.yml
create-aem-site-template generate --config site-template.yml --output ./corporate-site-template
```

Exemples indicatifs, non implémentés; interface et flags à arbitrer dans #8. D7 cible `npm create aem-site-template@<version>` après distribution autorisée, avec validation préalable du tarball local. Le mode interactif et le mode déclaratif utilisent le même schéma et le même moteur; la validation ne génère ni ne modifie de projet. Le mode déclaratif fonctionne sans interaction. Le langage, la distribution et les versions précises du CLI restent à décider en #8/#10. Aucune publication implicite.

### Deterministic Generation

Reference Project versionné + configuration normalisée + version du générateur = mêmes fichiers sources, indépendamment du dossier de destination. Copier les sources originales, transformer uniquement les champs et références identifiés de manière structurée (XML/JSON/chemins, templates textuels maîtrisés), produire et valider les profils de contenu; ne pas effectuer de remplacement global aveugle. Préserver les binaires, lockfiles cohérents et autonomie de theme/. Ne pas copier node_modules, dist, caches, secrets ni Git metadata. Éviter les timestamps, IDs aléatoires et chemins absolus dans les sources. Cette garantie porte sur les fichiers générés, non sur les ZIP Adobe dont la reproductibilité binaire doit être testée séparément. Tester en dossier externe, comparer les arbres et empreintes, vérifier l'échec sur destination non vide, chemins dangereux et liens symboliques sortants. Aucune IA, téléchargement de la référence Adobe, résolution arbitraire de dernières versions, création distante GitHub, déploiement ou écrasement implicites.

### Provenance et adoption future

Proposer un fichier de métadonnées de provenance (chemin et format à arbitrer dans #8, sans vestige de naming ancien) avec nom/version de l'initializer, version du schéma de configuration, versions initiales Site Foundation et Theme Foundation. Ajouter une référence immuable/empreinte du Reference Project si nécessaire pour comparer les baselines. Aucune donnée secrète ni dépendance runtime; la provenance décrit l'origine, pas l'état courant des définitions personnalisées. Aucun mécanisme d'auto-update central. Les améliorations futures peuvent être adoptées explicitement via le Lifecycle Management, avec audit des usages et modifications locales.

Trois cycles indépendants : initializer → projet Site Template → site provisionné / thème autonome. Une nouvelle version de ZIP ne migre pas un site existant. Une version de thème compatible ne doit pas modifier les pages, templates et policies. Les changements incompatibles nécessitent une migration explicite. Pas de promesse de mutualisation des thèmes ni de rollback tant que #6/#11 ne l'ont pas démontrée.

## 9. GitHub Native First — Issue #7

Le projet généré possède sa propre CI (PR/push main, lint, tests, build natif, contrôle du ZIP, upload artifact), Dependabot pour les manifestes npm racine/theme, Maven site et GitHub Actions, Issue Forms, PR Template, notes automatiques, workflow de release déclenché explicitement par tag et validant les artefacts. Permissions minimales, Actions épinglées, pas de secrets ni de déploiement. Aucune publication automatique sur npm ou AEM. La distribution effective et la licence relèvent de #10.

Settings, Rulesets, Projects et sécurité : documentation/CLI facultative et explicitement déclenchée, jamais de mutation de compte lors du scaffolding. Vérifier le plan et ne pas revendiquer un contrôle indisponible. Les workflows ne référencent pas le repository de l'initializer.

Le projet embarque des instructions Copilot, un agent Site Template et des skills ciblées (Site Foundation, Core skinning, tokens, packaging/QA). Le thème autonome embarque un agent Theme et les compétences frontend utiles. Pas de duplication des consignes; spécialiser selon le contexte, pas de droits de déploiement.

## 10. Quality Gates et Definition of Done — D6

Voir [ADR-0002](adr/0002-offline-first-validation.md) : développement offline-first, sources publiques AEM Component Library et WKND, fixtures locales traçables, validation runtime après première bêta.

| Gate | Preuve attendue |
| --- | --- |
| G1 — Site | XML et FileVault validés, scopes dédiés, références cohérentes, catalogue versionné, simulation de remapping de deux sites, absence de backend custom. |
| G2 — Theme | Build autonome avec lockfile intact, CSS/JS/ressources présents, URLs résolues, lint/tests, fixtures locales versionnées, browser tests responsive/contextes/light-dark et accessibilité, aucun framework. |
| G3 — Package | Build Adobe officiel, métadonnées/identités cohérentes, archives imbriquées valides, pas de secrets ni chemins dangereux, sources autonomes, SHA-256 et provenance du commit. |
| G4 — Runtime | Sandbox AEM autorisé : import, création de deux sites distincts, édition des composants, publication, CSS/JS/assets, rendu responsive et a11y, download theme sources, build autonome, déploiement frontend et rollback natif si accessible. |
| G5 — Tooling | CI et artefacts du projet généré, config GitHub consommée nativement, docs d'utilisation; tester les instructions Copilot sans rendre l'IA obligatoire. |
| G6 — Generator | Après validation offline du reference-project, génération déterministe, paramètres valides, projet autonome en dossier externe, aucun accès réseau au Standard Site Template. |

G1/G2/G3/G5/G6 bloquent la première bêta; G4 est différé jusqu'à l'accès AEM après publication explicitement autorisée de la bêta et bloque la release stable du prototype (non Production-ready). Une CI verte ne prouve pas G4. Consigner versions, provenance, résultats, limites et hypothèses. Ne pas bloquer #3–#9 pour absence de runtime; ne pas prétendre au support runtime avant preuve. Les écarts bêta peuvent être structurants. Les checks live des sites publics ne bloquent pas le CI.

## 11. Décisions d'implémentation et validations restantes

- Catalogue, Template Types, Editable Templates, policies, header/footer et profils de structure : #3/#8; stratégie d'upgrade et contrat multi-tenant à découper en chantiers dédiés.
- Versions de resource types natifs, disponibilité, policies et mapping sans proxy : #3/#6.
- D4 accepté : Neutral Design System et contrat sémantique/contextuel; nomenclature exacte, intégration des contextes et validation du build Vite : #3/#4/#5/#6.
- Java/Maven/npm versions exactes et packaging sans drift : #5.
- Handoff autonome, workflows et release policy : #7/#10.
- D5 accepté : approche Opinionated & Parametric; schéma, moteur CLI, distributions, defaults détaillés et profils effectivement supportés à valider en #8/#10.
- Shared Themes et variants multiples : #11, recherche indépendante.

## Références officielles consultées

- [Site Template Builder](https://github.com/adobe/aem-site-template-builder) et [implémentation du packaging](https://github.com/adobe/aem-site-template-builder/blob/main/lib/modules/packageSiteTemplate.js).
- [Site Theme Builder](https://github.com/adobe/aem-site-theme-builder).
- [Site Templates](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/sites/administering/site-creation/site-templates).
- [Front-End Pipeline : contrat et Node.js supporté](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/implementing/developing/developing-with-front-end-pipelines).
- [Site Panel](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/sites/administering/site-creation/site-rail).
- [Core Components : guidelines](https://experienceleague.adobe.com/en/docs/experience-manager-core-components/using/developing/guidelines).
- [Adobe Standard Site Template](https://github.com/adobe/aem-site-template-standard) : référence consultée pour le module Maven et les scopes FileVault, jamais une dépendance.

### Références complémentaires — Site Foundation D1

- [Editable Templates et Template Types](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/implementing/developing/full-stack/components-templates/templates).
- [MSM Best Practices](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/sites/administering/reusing-content/msm/best-practices).
- [Dispatcher avec plusieurs domaines](https://experienceleague.adobe.com/en/docs/experience-manager-dispatcher/using/configuring/dispatcher-domains).
- [Custom Domain Names](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/implementing/using-cloud-manager/custom-domain-names/introduction).
- [Custom Error Pages](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/implementing/developing/full-stack/custom-error-page).
- [CDN traffic configuration](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/implementing/content-delivery/cdn-configuring-traffic).
