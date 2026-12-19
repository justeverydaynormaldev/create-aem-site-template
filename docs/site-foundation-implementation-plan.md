# Site Foundation — Implementation Plan (Issue #3)

Statut : plan approuvé dans SF6.4 le 15 décembre 2026, versionné au Design Checkpoint #4. Exécution engagée après merge du checkpoint; les preuves et limitations des increments réalisés sont consignées ci-dessous. La Product Rebaseline du 19 décembre 2026 préserve SF1–SF6 et privilégie le refactoring incrémental ([Vision](vision.md), [Roadmap](roadmap.md)).

Source normative : [Site Foundation — 28 décisions SF1–SF6](site-foundation.md). Ce plan organise leur implémentation, sans remplacer les contrats ni inventer de décisions. Lire aussi [Reference Project](reference-project.md), [D6 — Offline-first](adr/0002-offline-first-validation.md), [D7 — NPM Initializer](adr/0003-npm-initializer.md) et les instructions Copilot du repo. [Issue #3](https://github.com/justeverydaynormaldev/create-aem-site-template/issues/3).

## Definition of Ready

- [x] D1–D7 et SF1–SF6 approuvés par le mainteneur.
- [x] Les 28 décisions sont consolidées dans la PR de checkpoint et le présent plan est versionné.
- [x] Checkpoint #4 mergé ([PR #24](https://github.com/justeverydaynormaldev/create-aem-site-template/pull/24)), CI PR et post-merge vertes.
- [x] Phase 01 reprise sur une branche dédiée à #3, après vérification du repo.

## Principes d'exécution

Reference Project autonome, manuellement construit avant #8; Native First, Core Components First, Zero Custom Backend, aucune dépendance de build au Standard Site Template. Pas d'écriture /apps ou /libs, aucun proxy, HTL, bundle OSGi ou composant custom. Aucun runtime AEM disponible avant bêta; ne pas inventer de preuve. Tests et preuves ajoutés avec chaque tranche. JavaScript/TypeScript, outils, versions et schémas exacts à établir au stade applicable. Code et identifiants en anglais; documentation et commentaires en français.

Chaque PR : scope précis, références SF/G1, artefacts réels, tests positifs/négatifs, commandes reproductibles, résultats/limites et suivi des écarts. Ne pas approuver ou merger automatiquement. Préserver le contrat approuvé; si découverte upstream incompatible, documenter preuve, impact, options et soumettre l'arbitrage au mainteneur avant modification du contrat. Pas de placeholder présenté comme implémenté.

## Séquence d'implémentation

| Phase | Livrable | Contrats | G1 principalement concernés | État |
| --- | --- | --- | --- | --- |
| 01 | Native Contract Discovery | SF1–SF5, SF6.2 | G1.05, .06, .08, .15 | Completed (exit approved; effective on merge #27) |
| 02 | Reference Project Skeleton | SF1, SF3.4, SF5.1, SF6.1–2 | G1.01–.04, .10 | Completed (exit approved; effective on merge #30) |
| 03 | First Vertical Slice | SF1–SF4, SF6.1–2 | G1.01–.10, .15 | Completed (exit approved; effective on merge #32) |
| 04 | Template & Policy Expansion | SF1, SF2 | G1.06–.08, .10 | Completed (exit approved; effective on merge #35) |
| 05 | Component Catalog Expansion | SF3 | G1.05–.08, .15 | Completed (exit approved, merged #43; CI #82 passed) |
| 06 | Content Foundation | SF4 | G1.09, .10, .13 | Completed (Exit Review approved, merged #48; CI #93 passed) |
| 07 | Multi-tenant & Provisioning Validation | SF5, SF6.3 | G1.03, .08, .11–.14 | Completed (Exit Review approved, Batches A–D merged/validated; effective after closeout merge and CI) |
| 08 | Site Foundation Acceptance | SF6.4 | G1.01–.15 (source-level) | Completed (Final Acceptance Review approved; effective after closeout merge/CI and #3 closure) |

Les références G1 ci-dessus indiquent les contributions, pas une certification complète au terme d'une phase isolée. Une phase peut nécessiter plusieurs PR. L'inventaire cible et les critères exacts sont définis dans le contrat normatif.

### 01 — Native Contract Discovery

Objectif : établir des preuves exploitables avant de généraliser la sérialisation.

- Inspecter la release/tag exact de Core Components 2.33.0, confirmer disponibilité du tag et version des resource types (27 candidats SF3.1, notamment divergence CF v1/v2); relever code source, dialogs/design dialogs, modèles, clientlibs et dépendances, hooks de markup.
- Examiner les contrats natifs FileVault/DocView, template types, editable templates (structure, initial, policies), allowlists, mappings et styles, contexte XF/CF, CAConfig et conventions de Quick Site Creation. Le Standard Site Template est une référence uniquement, jamais une baseline copiée ou une dépendance.
- Identifier les propriétés typées et mécanismes qui supportent réellement les defaults SF3.3, distinguer platform-provided, provisioned, site-configured et external-service. Inspecter Data Layer, PDF Viewer, Embed, WCM Forms et Image Delivery sans inventer de propriétés.
- Consigner sources versionnées (URL/ref/commit/path), méthode, conclusion, contradictions, statut et limites selon SF3.4/D6; noter les hypothèses runtime #6. Ne pas redistribuer des fichiers upstream ou assets sans droits.
- Commencer par les contrats nécessaires à la première tranche verticale, inventorier les 27 composants; compléter l'inspection détaillée par famille avant son implémentation en phase 05. Toute inconnue obligatoire pour une tranche bloque cette tranche, pas les investigations indépendantes.

Sortie : inventaire de preuves initiales traçables, baseline confirmée ou écart soumis au mainteneur, prérequis natifs de la phase 03 vérifiés au niveau source, liste des recherches complémentaires et points runtime. Aucun test Author/Publish revendiqué. PR de découverte documentaire/evidence; ne pas implémenter le générateur.

### 02 — Reference Project Skeleton

Objectif : établir un projet autonome et un socle de validation exécutable.

- Créer ou compléter reference-project/ et le module site/ avec les conventions FileVault vérifiées, quatre scopes tenant-local selon contenu livré, filtres stricts et structure source. Pas de filtre global ni backend.
- Initialiser les six manifestes et JSON Schemas selon SF3.4/SF4.4/SF4.5, avec identités, versions et références vérifiables; distinguer declared/specified vs implemented (orthographe finale à fixer au schema). Ne pas simuler une preuve par un checksum ou une donnée fictive.
- Choisir tooling minimal (Node.js, test runner, JSON Schema, XML/DocView, FileVault natif), dépendances versionnées et lockfile; amorcer modèle normalisé et commandes locales L1 selon SF6.1. Vérifier par fixtures négatives que le validateur échoue réellement.
- Préserver l'autonomie des futures sources générées; isoler toute logique mainteneur. Documenter commandes, prérequis et résultats. Ne pas anticiper le build Adobe de #5 ou le thème de #4.

Sortie : structure inspectable, schemas initiaux valides, L1 applicable exécutable et tests positifs/négatifs du socle; contrôles package-level explicitement différés #5.

### 03 — First Vertical Slice

Objectif : éprouver un parcours de bout en bout au niveau des sources avant expansion.

- Un Template Type, un Editable Template de type Home, une page, mappings/policies, structure et initial content; Page, Container, Title, Text, Image, Teaser et une référence DAM réelle avec provenance.
- Résoudre les dépendances réellement nécessaires : choisir une structure conforme au type approuvé (si shell standard, Header/Footer XF minimaux et références valides). Si une variante freeform est retenue pour la tranche, expliquer sa portée; ne pas introduire de Home Page non conforme au contrat ou de références cassées pour différer les XF.
- Déclarer les entrées correspondantes dans les manifestes, vérifier chemins, propriétés typées, resource types, mappings, allowlists et styles selon preuves de phase 01.
- Étendre l'index/graphe de références et les règles L2. Tests positifs/négatifs : policy, template ou asset manquant, style inconnu, scope interdit, ressource native admise. Validation locale sur les vrais artefacts.

Sortie : tranche cohérente L1/L2, diagnostics actionnables et résultats reproductibles. Le reste du catalogue et du contenu n'est pas encore livré. Documenter les ajustements légitimes d'implémentation; toute déviation architecturale requiert arbitrage.

### 04 — Template & Policy Expansion

Objectif : compléter SF1 et SF2.

- Compléter Template Types et Editable Templates approuvés (cible consolidée 3 types, 9 templates incluant XF), anatomie et contextes applicables, policies et mappings.
- Implémenter les neuf contextes, allowlists natives, Style System par intention/contexte, IDs stables, defaults vérifiés et fingerprints canoniques; gérer les définitions XF selon les mécanismes natifs confirmés.
- Tester parité policy-catalog/style-registry vs XML, références utilisées, absence de configuration globale, classifications d'ownership et invariants de compatibilité. Ne pas introduire de styles fictifs ou de policies vides sans mécanisme natif justifié.

Sortie : Template/Policy Foundation complète pour les contextes approuvés et validations L1/L2 de ce périmètre vertes. Dépendances encore à livrer en phase 05/06 explicitement suivies; pas de contrat obligatoire final laissé en échec.

### 05 — Component Catalog Expansion

Objectif : compléter SF3, par familles de composants.

- Inspecter/compléter preuves upstream avant chaque famille : Foundations, Content & Media, Interactive, Reusable & Dynamic, Navigation, WCM Forms. Les 27 candidats restent la cible approuvée; écart de baseline/version -> décision explicite.
- Intégrer resource types natifs directs, configurations/policies réellement applicables, prérequis, readiness et états de validation. Vérifier références du catalogue, propriétés et types, allowedComponentPath, CAConfig, clientlibs et contrats markup destinés à #4.
- Ne pas ajouter collecte WCM Forms, scripts tiers, credentials, API keys ou moteur de comportement custom. Les huit candidats conditionnels (F01, 19/8 à ce stade) restent explicitement dépendants de leur configuration/service; absence de preuve runtime n'est pas une certification.
- Tests L2, fixtures et evidence par contrat; vérifier les trois composants différés et le composant exclu conformément à SF3.1.

Sortie : 27 entrées intégrées conformément aux contrats et vérifiées offline pour le scope applicable; limites, conditions externes et preuves runtime à réaliser #6. Aucun changement automatique de baseline.

### 06 — Content Foundation

Objectif : compléter SF4 sur le Reference Project bilingue EN/FR (en-CA/fr-CA, default EN, MSM off).

- Livrer starter éditorial, racines langue valides, homepage distincte, XF localisés et Header/Footer, DAM assets neutres avec métadonnées/droits/checksums réels, modèle CF content-item et fragments locaux, pages 404 localisées.
- Livrer Showcase AEM source des scénarios approuvés, masqué de la navigation et non publié par défaut, indépendant du Lab offline #4. Préserver distinction Essential/Starter et includeShowcase optionnel exclu des distributions par défaut. Décision Batch D approuvée : Starter + Showcase uniquement au MVP; fail-fast Essential + Showcase, aucune extension implicite du profil Essential. Contrat source/distribution; packaging #5 et génération #8.
- Vérifier toutes références et dépendances, structure linguistique, modèles/instances CF, provenance et fingerprints des médias. Profil source Starter bilingue : 4 pages éditoriales, 2 pages 404, 6 XF, 5 médias, 4 CF, 1 modèle CF, hors racines et Showcase. Tests L1/L2 et fixtures ciblées de profils.

Sortie : inventaire cible SF4 réalisé, contenu cohérent et personnalisable, aucun asset sans provenance compatible, aucun lien local obligatoire cassé. HTTP 404 réel, authoring et publication restent #6.

#### Exit Review — Phase 06 (16 décembre 2026)

Périmètre : Reference Project source, contrat SF4.1–SF4.6 et critères de sortie Phase 06. Baseline revue : commit squash de #47 [`72404d519d0a41e507fd12d9d37e368ed5b89a27`](https://github.com/justeverydaynormaldev/create-aem-site-template/commit/72404d519d0a41e507fd12d9d37e368ed5b89a27), 234 blobs Git locaux identiques à la baseline GitHub. Revue de clôture proposée au mainteneur; aucune clôture effective avant approbation, merge et CI verte de la PR documentaire.

| Batch | PR | CI PR | CI post-merge |
| --- | --- | --- | --- |
| A — Starter Editorial & XF | [#44](https://github.com/justeverydaynormaldev/create-aem-site-template/pull/44) | [#84 PASS](https://github.com/justeverydaynormaldev/create-aem-site-template/actions/runs/49713407085) | [#85 PASS](https://github.com/justeverydaynormaldev/create-aem-site-template/actions/runs/49758246016) |
| B — Asset Foundation & Error Content | [#45](https://github.com/justeverydaynormaldev/create-aem-site-template/pull/45) | [#86 PASS](https://github.com/justeverydaynormaldev/create-aem-site-template/actions/runs/49759648265) | [#87 PASS](https://github.com/justeverydaynormaldev/create-aem-site-template/actions/runs/49760226217) |
| C — Structured Content | [#46](https://github.com/justeverydaynormaldev/create-aem-site-template/pull/46) | [#88 PASS](https://github.com/justeverydaynormaldev/create-aem-site-template/actions/runs/49761818443) | [#89 PASS](https://github.com/justeverydaynormaldev/create-aem-site-template/actions/runs/49762316728) |
| D — AEM Component Showcase | [#47](https://github.com/justeverydaynormaldev/create-aem-site-template/pull/47) | [#90 PASS](https://github.com/justeverydaynormaldev/create-aem-site-template/actions/runs/49763516726) | [#91 PASS](https://github.com/justeverydaynormaldev/create-aem-site-template/actions/runs/49764250788) |

Inventaire réel (census XML et binaires indépendant des manifestes, rapprochement des chemins et checksums) :

| Critère source | Cible | Observé | Statut |
| --- | ---: | ---: | --- |
| SF4.1–3 — Pages éditoriales, racines exclues | 4 | 4 (home/about, accueil/a-propos) | PASS |
| SF4.2 — XF master web, fragments distincts | 6 | 6 (Header/Footer/Shared, EN/FR) | PASS |
| SF4.4 — Originaux DAM | 5 | 5, SHA-256 conformes, 32 076 / 2 000 000 octets | PASS |
| SF4.5 — CF et modèle | 4 + 1 | 4 + content-item (5 champs) | PASS |
| SF4.6 — Erreurs éditoriales | 2 | 2, parents techniques distincts | PASS |
| SF4.6 — Showcase source | 27 composants, 9 templates | 24 pages masquées/noindex; 54 scénarios (46 natifs + 8 instructions conditionnelles), 10 compositions, 9 exemples templates | PASS source |
| SF4.6 — Profils | 9 admissibles, 3 rejetés | sélection source/distribution et fail-fast testés; Essential + Showcase rejeté | PASS ciblé |

Compléments : 5 pages techniques hors inventaire, 35 cq:Page du site au total; 3 Template Types, 9 Editable Templates, 27 Core Components (19 candidats / 7 site-configured / 1 external-service, experimental), 29 policies, 17 styles, six manifestes/schemas, quatre scopes tenant-local inchangés. Audit du modèle normalisé : 3 850 nœuds, zéro issue de parsing; 154 références explicites non vides des propriétés auditées (link/linkURL, XF, DAM, navigationRoot, CF/model/parentPath, cq:redirectTarget, cq:model, cq:parentPath, Allowed Models), aucune référence non résolue ni externe sur ces propriétés. Pas d'instance native active des 8 composants conditionnels, aucun état de réplication source sous /content. Ce census n'est pas un test de resolver, ACL ou absence de lien cassé en runtime.

Réexécution locale sur baseline identique : `python3 scripts/check_foundation.py` PASS; `python3 -m unittest discover -s tests` 8/8; `npm run validate:site` L1/L2 PASS, zéro issue bloquante; `npm test` 349/349 (+31 tests de D); `git diff --check` PASS. Evidence de sérialisation et limites : [README Reference Project](../reference-project/README.md), [native discovery](evidence/site-foundation-native-discovery.md), manifestes et tests versionnés. Données, références, identités et fingerprints apportent des preuves source G1.09 et G1.10; G1.13 reste à compléter en Phase 07/L3, même si les fixtures ciblées de sélection passent. G1 global non certifié.

Point de vigilance non bloquant : job Foundation CI limité à 5 min; #90 : 3 min 47 s (Node 3 min 36 s); #91 : 3 min 23 s (Node 3 min 10 s). Mesurer le coût des futurs tests L3 en Phase 07, conserver couverture et quality gates, ne pas modifier le timeout sans justification.

Décision recommandée : **GO Phase 07 après approbation et clôture de la Phase 06.** Aucun écart obligatoire source-level identifié au périmètre SF4. Les 8 conditions d'activation ne sont ni un échec ni un rendu certifié : mode conditionnel approuvé dans SF4.6; aucun service/POST/collecte ni instance active. La formulation SF4.3 est alignée sur la restriction Starter-only déjà approuvée, sans nouvelle décision de conception.

Handoffs conservés :
- Phase 07 / #3 : simulation L3, INV-01–10, isolation/remapping de deux tenants et cohérence des profils/Delivery Contract; Phase 08 / #3 : traçabilité G1.01–15 et DoD source-level.
- #4 : thème/skin, Lab offline et couverture des scénarios communs, rendu responsive, a11y.
- #5 : FileVault package, exclusion effective du Showcase par défaut; #8/#9 : initializer, sélection/génération effective et matrice E2E.
- #6 : Quick Site Creation, import/authoring, XF localization, DAM processing, CF model editor / query / render, PDF/Embed/TOC/Forms opt-in, HTTP 404 réel, sitemap, permissions et publication.
- #10 : revue de droits avant publication publique (originaux de projet avec provenance, revue de release encore pending; aucune certification PDF/UA), readiness bêta/stable. Aucun déploiement implicite.

**Closeout officiel Phase 06 (16 décembre 2026)** : approbation explicite du mainteneur, PR #48 squash mergée sur [eb8187b5da16](https://github.com/justeverydaynormaldev/create-aem-site-template/commit/eb8187b5da16c5d29c673c7cbd74445b1ae64b62), CI PR #92 et CI post-merge #93 PASS (run 49765987992). Checklist #3 mise à jour; GO Phase 07. Aucun changement aux limitations de l'Exit Review.

### 07 — Multi-tenant & Provisioning Validation

Objectif : compléter SF5 et L3 sur le modèle normalisé.

- Identité tenant/template, roots, configuration et remapping par sémantique native, versionnement/ownership/fingerprints; documenter lifecycle sans moteur d'upgrade.
- Construire simulateur déterministe in-memory Alpha + Bravo à partir des artefacts réels. INV-01–10 SF6.3, collisions, mutation indépendante, absence de références résiduelles/cross-tenant, préservation de la source et types JCR; fixtures positives et négatives avec oracle indépendant.
- Couvrir Reference Project et scénarios ciblés Unilingual FR/EN, Multilingual EN/FR, Essential/Starter, Showcase selon contrat; génération effective et matrice complète #8/#9. Aucun générateur dissimulé dans L3.
- Rédiger Delivery Integration Guide (nom/path concret à finaliser dans cette phase) : domain binding, mapping entrants/sortants, SEO, routing, cache, sécurité, erreurs HTTP, onboarding, limites et responsabilités plateforme; exemples et fixtures logiques SF5.3/4. Ne pas livrer de provisioner infrastructure.
- Documenter POC multi-market/MSM, vanity domain-scoped, delivery générique et migration comme distincts, non certifiés.

Sortie : L3 applicable vert, preuve de cohérence structurelle des deux tenants simulés et fixtures delivery, documentation d'intégration et limitations explicites. Aucun test ACL, Dispatcher, Sling Resolver ou Quick Site Creation réel.

#### Batch A — Tenant Identity & Semantic Reference Inventory (16 décembre 2026)

Source-level uniquement, SF5.1–2 / SF6.3 et préparation G1.03, .08, .11–.14. Extension du manifeste/schema existants (aucune migration d'artefacts), séparation explicite template/tenant et refactor des consommateurs L1/L2. Contrat de roots et réservations par segment exact. L'inventaire sémantique réutilise le Normalized Repository Model : ressources, locators JCR (propriété/index/type/cardinalité), locators JSON des six manifestes, cible résolue, provenance et décision remap/preserve. Pas de mutation, pas de remplacement textuel global.

Preflight obligatoire dans `npm run validate:site`, commande autonome `npm run validate:site:inventory`, détails avec `npm run validate:site:inventory -- --details`. Payload inchangé : 3 850 nœuds, 5 binaires; 3 014 valeurs classifiées, 305 à remapper (dont l'identité tenant) et 2 709 à préserver (dont 890 mappings policy relatifs et 5 paths DAM relatifs). Préservation contextuelle du scaffolding CFM, config de datatypes /mnt/overlay et template technique XF; contrôle des cibles obligatoires, types et frontières. Les textes éditoriaux et la provenance restent des littéraux, pas de remapping arbitraire ou prise en charge générique des liens HTML/UUID. Les tests ciblés couvrent notamment un Template ID distinct sans modification du payload, les cibles absentes, cross-tenant, préfixes voisins, réservations, types/cardinalité, URL externe et déterminisme sans mutation. Les cas de dossiers, collisions, cycles XF et remapping réellement simulés (INV-01–10) restent Batch B et profils/Delivery Guide restent à faire. Validation locale : foundation PASS, 8/8 Python, L1/L2 + inventaire PASS, 363/363 Node (+14), git diff --check PASS. Le preflight apporte des preuves partielles d'INV-04/.05/.06/.09/.10 sur la source seulement; aucun invariant L3 n'est déclaré passé.

**Batch A clôturé** : PR #49 squash mergée ([cdc7f47b2a2b](https://github.com/justeverydaynormaldev/create-aem-site-template/commit/cdc7f47b2a2beed223d095183ff7cac469068070)), CI PR #94 et post-merge #95 PASS (run 49768392412). Job Foundation #95 2 min 52 s; timeout 5 min conservé.

#### Batch B — Deterministic Alpha/Bravo Provisioning Simulation (16 décembre 2026)

Implémentation du simulateur L3 SF6.3 et vérificateur indépendant, sur les données réelles. Deux tenants EN/FR Starter (copie reference-source, non une sélection de profil) clonés in-memory : 3 850 nœuds, 5 binaires et 3 014 valeurs classifiées chacun, soit 7 700 nœuds et 10 binaires dans le modèle combiné. Les 305 valeurs à remapper de chaque tenant (identité, références/roots absolus) sont transformées via locators; 2 709 valeurs préservées, notamment les 890 mappings policy relatifs et cinq chemins DAM relatifs. Les six manifestes sont clonés; provenance source, types/cardinalités et ordre inline, octets, styles/dépendances natifs préservés. Aucun package/artefact généré, aucune écriture sur AEM.

Contrôles source/cible/combined via inventaire reclassifié et oracle indépendant (position des segments, valeurs attendues, census, fingerprints, octets et metadata); fail-fast scope occupé/identité dupliquée/réservée; références incohérentes, cycles XF, mutation baseline et altération binaire; probe indépendante Alpha sur policy/binaire/manifeste; rejeu avec ordre source/tenants inversé et digest SHA-256 stable. Fingerprint Language Navigation normalisé uniquement sur son binding natif exact navigationRoot propre au tenant; seule entrée pré-release du Policy Catalog modifiée, aucune modification DocView. Fingerprint CFM déjà normalisé conservé. L'historique demeure dans #49 et Git; lifecycle et adoption explicite SF2.4/SF5.6, aucun moteur d'upgrade.

Commandes : `npm run validate:site:provisioning` (incluse dans `validate:site`), `node --test tests/site/provisioning-simulation.test.mjs`; résultats L3 `passed-reference-profile` et zéro issue; INV-01 à .07, .09 et .10 PASS sur la simulation, INV-08 partial-reference-profile (dépendances existantes Starter EN/FR uniquement). Digest combiné SHA-256 `841b00c543dcc1eed212c5e057fc6a05789f978c0fcd6b2b01f836c60a1d9112`. Fixtures indépendantes avec chemins et comptes attendus (15 tests ciblés). Validation locale : foundation PASS, 8/8 Python, L1/L2/inventaire et L3 reference-profile PASS, 378/378 Node (+15; 36,8 s local), git diff --check PASS. La validation est obligatoire dans Foundation CI, label de l'étape précisé, job/check/timeout inchangés. Les profils supportés, logique delivery, runtime, assemblage, générateur et matrix E2E restent distincts; aucun G1 complet.

#### Batch C — Supported Profile Dependency Validation (19 décembre 2026)

Base de reprise : [`5c49141bbbb7`](https://github.com/justeverydaynormaldev/create-aem-site-template/commit/5c49141bbbb74988a918aa049aa0225c2af09cbf), [Foundation CI #104 PASS](https://github.com/justeverydaynormaldev/create-aem-site-template/actions/runs/50501392054), #20 clôturée. SF4.1–6, SF5.2, SF6.3 / G1.13. Extraction du contrôle L2 sur graphe normalisé (`validateContractGraph`), consommé sans changement de règles par la validation des fichiers et par les fixtures. Le moteur L3, le payload DocView, les six manifestes/schemas et le workflow CI sont inchangés.

La suite `tests/site/profile-dependencies.test.mjs` utilise le graphe des artefacts réels et des modifications bornées aux cas EN/FR approuvés (aucune sérialisation, API de génération, modification des sources ni dépendance supplémentaire). Oracle d'inventaire explicite indépendant des modifications de fixture. Les 9 combinaisons acceptées contrôlent les six schemas, validations L1 assets, L2 existantes et inventaire sémantique (références/locators), conservation des 3 types, 9 templates, 27 composants, 29 policies et 17 styles. Les 3 combinaisons Essential + Showcase sont rejetées avant clonage; le contrôle fail-fast sur fichiers de Batch D reste présent. Trois fixtures partielles antérieures sont remplacées par cette couverture de dépendances intégrée.

| Langues | Profil | Showcase | Pages éditoriales | 404 | XF masters | Médias | CF | Modèles | Pages Showcase |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| EN ou FR | Essential | non | 1 | 1 | 2 | 1 | 0 | 0 | 0 |
| EN/FR | Essential | non | 2 | 2 | 4 | 1 | 0 | 0 | 0 |
| EN ou FR | Starter | non | 2 | 1 | 3 | 4 | 2 | 1 | 0 |
| EN/FR | Starter | non | 4 | 2 | 6 | 5 | 4 | 1 | 0 |
| EN ou FR | Starter | oui | 2 | 1 | 3 | 4 | 2 | 1 | 12 |
| EN/FR | Starter | oui | 4 | 2 | 6 | 5 | 4 | 1 | 24 |

Checks sur le binding default language (dont les quatre shells standard FR), redirections, navigation, Home Essential sans CTA ni média d'exemple, DAM, CF et Allowed Models, branches absentes et fuite Showcase. Deux simulations représentatives supplémentaires (Essential FR sans Showcase, Starter EN avec Showcase) vérifient le graphe source et Alpha/Bravo avec les mêmes règles et oracles; source inchangée. Sept mutations négatives détectées : shell pointant vers une langue absente, lien About Essential, switcher unilingue, original PDF absent, Allowed Models résiduel, Showcase exclu mais présent, CF sélectionné absent.

La commande `node --test tests/site/profile-dependencies.test.mjs` (21 tests) fait partie de `npm test`, obligatoire dans Foundation CI. Cette suite constitue la preuve INV-08/G1.13 au niveau des fixtures source : ne pas requalifier le rapport JSON Batch B (`partial-reference-profile`, limité au payload intégral reference-source). Aucun changement de stratégie de sélection/distribution, aucun initializer. La génération effective reste #8, packaging sélectif #5, matrice E2E complète #9, provisioning et runtime #6.

Validation locale de la PR : Foundation PASS, Python 3/3, L1/L2/inventaire et L3 reference-profile PASS, 21/21 tests ciblés, 396/396 tests Node (+18 net, Node 24.24.0 / npm 11.21.3; CI utilise Node 22), git diff --check PASS. La review indépendante et Copilot ont relevé le même écart de couverture : les trois cas fail-fast utilisaient le même manifeste bilingue avant le rejet. Correctif ciblé [`838b27f58bb0`](https://github.com/justeverydaynormaldev/create-aem-site-template/commit/838b27f58bb0dbdf8a3414f8276b78e3dad79816) : appliquer la sélection linguistique avant `showcaseSelection`, toujours avant clonage du payload. Revalidation locale complète et [CI PR #106 PASS](https://github.com/justeverydaynormaldev/create-aem-site-template/actions/runs/50525510096); conversation résolue, aucun changement de règle L2.

**Batch C clôturé (19 décembre 2026)** : approbation du mainteneur, [PR #56](https://github.com/justeverydaynormaldev/create-aem-site-template/pull/56) squash mergée ([`e1a20584dd37`](https://github.com/justeverydaynormaldev/create-aem-site-template/commit/e1a20584dd3710a86afcb44c4c273387116cba5f)), CI PR #106 et [CI post-merge #107 PASS](https://github.com/justeverydaynormaldev/create-aem-site-template/actions/runs/50526311935) : Foundation, Python 3/3, L1–L3 reference-profile, 396/396 Node dont 21/21 INV-08. Arbre Git `d9cc495db2b9fe5b9498212c47bdc58c560fe307` identique au head approuvé et à l'arbre local; branche de travail supprimée. Preuves limitées au source-level. Le Delivery Integration Guide et ses fixtures SF5.3/4 (G1.14) restent à réaliser; Phase 07 et #3 restent ouvertes.

#### Batch D — Delivery Integration Guide (19 décembre 2026)

Base de reprise : [`6c754a8a5f63`](https://github.com/justeverydaynormaldev/create-aem-site-template/commit/6c754a8a5f63536f7098100935afe7a517d2ddb5), [Foundation CI #109 PASS](https://github.com/justeverydaynormaldev/create-aem-site-template/actions/runs/50527289643), closeout Batch C approuvé. SF5.3/SF5.4 / G1.14. Le [Delivery Integration Guide](../reference-project/docs/delivery-integration-guide.md) décrit les données/conventions, Domain Registry plateforme, mapping bidirectionnel, SEO, routing, cache/invalidation, sécurité, erreurs, onboarding et limites de responsabilité. Le bloc déclaratif `delivery` complète le manifeste/schema Site Foundation existant (aucun hostname, secret, paramètre opérationnel ou septième manifeste).

22 tests ciblés G1.14 (`node --test tests/site/delivery-contract.test.mjs`, inclus dans `npm test`) : réutilisation de la fixture de sélection Batch C et du simulateur L3 sur Alpha EN/FR et Bravo FR Starter sans Showcase; attentes littérales positives/négatives, validation du binding, collisions, normalisations, mapping entrant/sortant, références, routes techniques/DAM, isolation logique du cache et erreurs. Exception explicite pour la page éditoriale `errors/404`. La fixture n'émule ni un serveur ni un moteur de résolution ou de sécurité; aucun nouveau package, dépendance, workflow, payload, provisioner ou infrastructure. Le rapport `passed-reference-profile` / INV-08 `partial-reference-profile` conserve sa portée Batch B; les suites C/D apportent des preuves distinctes.

Travaux différés : POC MSM/multi-market, vanity domain-scoped, delivery générique et migration/rollback distincts; #5 package-level, #6 runtime (ACL, Quick Site Creation, publication, routing/SEO/cache réels, HTTP, sécurité), #8 génération effective, #9 matrice intégrée. Aucun G1 global ni G4 certifié.

Validation locale : Foundation PASS, Python 3/3, L1/L2/inventaire et L3 reference-profile PASS (zéro issue), 43/43 tests ciblés C/D, 418/418 Node (+22; 38,4 s local), `git diff --check` PASS.

**Batch D intégré et vérifié (19 décembre 2026)** : [PR #58](https://github.com/justeverydaynormaldev/create-aem-site-template/pull/58) squash mergée ([`49a9c48abeac`](https://github.com/justeverydaynormaldev/create-aem-site-template/commit/49a9c48abeacddd39ac63831be484d745d186377)); review Copilot favorable, aucun finding actionable ni conversation ouverte. [CI PR #110 PASS](https://github.com/justeverydaynormaldev/create-aem-site-template/actions/runs/50528959285), [CI post-merge #111 PASS](https://github.com/justeverydaynormaldev/create-aem-site-template/actions/runs/50529487971) : Foundation, Python 3/3, L1–L3 reference-profile sans issue, Node 418/418 dont 21/21 INV-08 et 22/22 G1.14, aucun skip/échec. Arbre Git `b750b751689147d62f63c7127ad80098b8be4657` identique au head revu et à l'arbre local; branche supprimée. La CI pré-merge s'est rapprochée du timeout 5 min (tests Node 243,1 s; post-merge 140,3 s), seuil inchangé.

#### Phase 07 Exit Review — closeout approuvé (19 décembre 2026)

Approbation explicite du mainteneur. Les quatre Batches A–D sont intégrés et vérifiés; leurs preuves satisfont les critères de sortie applicables à SF5/SF6.3 au niveau source-level. G1.03/.08 : validations L1/L2 et inventaire sémantique; G1.11/.12 : simulateur sur le vrai Reference Project, Alpha/Bravo indépendants, 3 850 nœuds et 5 binaires chacun (7 700/10 combinés), 3 014 valeurs classifiées par tenant dont 305 remappées et 2 709 préservées; neuf invariants L3 PASS, INV-08 partiel dans le rapport autonome par construction. Batch C complète INV-08/G1.13 via neuf combinaisons supportées et trois rejets fail-fast, 21 tests obligatoires. Batch D apporte G1.14 via 22 tests ciblés et le guide produit/plateforme, sans infrastructure ajoutée. Digest combiné L3 post-merge #111 : `2d3da45bce65784c95df10726265a3e5f08dae4c8669ece7821ed9f6aabc896c` (conventions déclaratives ajoutées, payload inchangé).

Bilan : 418/418 tests Node sur #111 (+69 nets depuis les 349 tests de sortie Phase 06), 3/3 Python, L1/L2/inventaire et L3 reference-profile sans issue. Aucun écart obligatoire identifié au périmètre Phase 07. Le rapport L3 ne certifie pas la génération ni le runtime; POC MSM/multi-market, vanity domain-scoped, delivery générique et migration restent distincts. G1 global non certifié, contrôles package-level #5, runtime #6, initializer #8 et matrice #9 différés. Aucun changement de gouvernance ou de quality gate.

Décision : **Phase 07 closeout approuvé, effectif après intégration vérifiée de cette PR documentaire**. La preuve du merge et de la CI de closeout est consignée dans #3; aucune autre PR de preuve nécessaire. Phase 08 reste Planned, non amorcée; #3 et sa Definition of Done restent ouvertes. Amorce de Phase 08 sur instruction distincte du mainteneur.

### 08 — Site Foundation Acceptance

Objectif : satisfaire la Definition of Done #3 et consolider G1 source-level.

- Réexécuter commandes locales L1–L3, fixtures positives/négatives, contrôles inventaire et parité manifestes/artefacts. Établir la traçabilité SF -> règle -> preuve -> G1.01–15. Toutes les vérifications obligatoires source-level doivent être exécutées et réussies.
- Revoir documentation développeur, autonomie du Reference Project, absence de custom backend, secrets et dépendances au repo parent. CI applicable verte, preuves et limites consignées. Advisory admissible suivi sans bypass (reporter #9, non implémenté ici).
- Répertorier précisément contrôles FileVault qui nécessitent assemblage (#5) et vérifications runtime (#6); aucune fausse validation G1 complète ni G4. Lier transferts aux issues concernées, conserver les preuves de source.
- Revue finale mainteneur et clôture #3 seulement après DoD satisfaite et accord explicite.

Sortie : Site Foundation source-level validée, prête à intégrer la Theme Foundation; G1 package-level à compléter #5 et integrated verification #9. Aucun déploiement/release implicite.

#### Phase 08 — Source-level Acceptance (19 décembre 2026)

Base de reprise : [`12c80aa10685`](https://github.com/justeverydaynormaldev/create-aem-site-template/commit/12c80aa10685c6c4ec0f11b42d416fdd1f6c5cbe), [CI post-merge #113 PASS](https://github.com/justeverydaynormaldev/create-aem-site-template/actions/runs/50534617055), Phase 07 clôturée (#59). [Dossier d'acceptation source-level](evidence/site-foundation-source-acceptance.md) : trace G1.01–15 → SF/artefacts/règles/tests/preuves, réexécutions reproductibles dont copie externe, intégrité du payload, limites, contrôles différés et handoffs explicites. Correction de l'accueil historique du Reference Project et consolidation des 27 preuves L2 dans le catalogue (snapshot; aucun changement de validation.state, readiness, lifecycle ou preuves L6). Aucun nouveau code, test, manifeste, workflow, dépendance ou build.

**Final Acceptance Review approuvée (19 décembre 2026)** : approbation explicite du mainteneur. [PR #60](https://github.com/justeverydaynormaldev/create-aem-site-template/pull/60) squash mergée ([`2ab311a6b309`](https://github.com/justeverydaynormaldev/create-aem-site-template/commit/2ab311a6b309ba2ed8b0316b9f241a1f5a48e484)), review Copilot favorable, aucune conversation ouverte; [CI pré-merge #114 PASS](https://github.com/justeverydaynormaldev/create-aem-site-template/actions/runs/50541154127), [CI post-merge #115 PASS](https://github.com/justeverydaynormaldev/create-aem-site-template/actions/runs/50541666341). L1/L2/inventaire et L3 reference-profile PASS, 418/418 Node, 3/3 Python, 15/15 critères G1 source-level traçables, 209/209 blobs de Reference Project vérifiés sur copie autonome. Arbre Git intégré `45f325cd93fc81a03797bbc4d70f18bd62cc92ec` égal au head revu et à l'arbre local, branche supprimée. Digest L3 `bab9277349a505074ae7fd49690a205e74ee1d31d6e53f9056294df2b71bf814`. Handoffs #5/#6/#8/#9 persistés dans leurs descriptions et vérifiés; issues ouvertes. Quatre critères DoD techniques cochés dans #3; le dernier (transferts et accord explicite) satisfait par les transferts vérifiés et la présente approbation. Aucun G1 complet ni G4 certifié.

**Décision de closeout :** les huit phases sont acceptées dans le périmètre Site Foundation source-level. La clôture devient effective après review, squash merge et CI post-merge verte de cette PR documentaire, puis checklist DoD et fermeture de #3. Les preuves finales d'intégration et de fermeture sont consignées dans #3; aucune PR supplémentaire de preuve. Theme Foundation et #5 non amorcées ici; aucune publication ou release.

## Handoffs et exclusions

| Issue | Responsabilité |
| --- | --- |
| #4 | Theme Foundation, Offline Lab, L4, G2; Live Development natif prévu par D3/D6 |
| #5 | Build Adobe natif, FileVault package-level pour G1, G3 et ZIP sélectif |
| #7 | Tooling GitHub/Copilot autonome, G5 |
| #20 | Migration identité NPM D7 clôturée le 19 décembre 2026; nommage/distribution npm, licence et droits aux gates #8/#9/#10, aucune publication implicite |
| #8 | Initializer déterministe, profils effectifs, G6 |
| #9 | E2E offline, matrice et réexécution des gates; SF6.1a Quality Issue Reporter uniquement mainteneur (voir suivi dans #9) |
| #6 | Runtime L6/G4 après accès bêta : import, provisioning, authoring, rendu, publication, thème, delivery et permissions selon scope revendiqué |
| #10 | Readiness bêta et stable; publication seulement avec approbation explicite |

Aucun runtime ni SDK exigé pour #3. Aucune automatisation migration/rollback, aucun provisioner infrastructure, aucun MSM engine, aucun générateur prématuré. Les contrôles différés sont attribués, pas assimilés à des succès.

## Suivi et gouvernance

Le plan est le suivi opérationnel versionné de #3. Mettre à jour les états Planned / In progress / Completed uniquement avec preuve (PR mergée, résultats, limites et point de reprise). Pas de création systématique de sous-issues. Ne pas dupliquer les décisions dans les PR ou commentaires : référencer ce plan et le contrat. Respecter branche courte, CI foundation, revue, conversations résolues et squash merge uniquement après autorisation du mainteneur. Aucun push direct main ni contournement CI.

**Point d'arrêt : Site Foundation Acceptance approuvée (source-level).** Clôture effective après intégration vérifiée et fermeture #3. Prochain chantier prévu par la roadmap : Theme & Packaging Vertical Slice (#4/#5), non amorcé et soumis à instruction distincte. Voir le [dossier d'acceptation source-level](evidence/site-foundation-source-acceptance.md) et #3 pour preuves et transferts. Aucun initializer, provisioner, runtime, ACL/HTTP réel ni G1 global certifié. #4/#5/#6/#8/#9/#10 conservent leurs responsabilités.
