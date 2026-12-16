# Site Foundation — Implementation Plan (Issue #3)

Statut : plan approuvé dans SF6.4 le 15 décembre 2026, versionné au Design Checkpoint #4. Exécution après merge du checkpoint. Aucun livrable technique ni résultat de test n'est revendiqué à ce stade.

Source normative : [Site Foundation — 28 décisions SF1–SF6](site-foundation.md). Ce plan organise leur implémentation, sans remplacer les contrats ni inventer de décisions. Lire aussi [Reference Project](reference-project.md), [D6 — Offline-first](adr/0002-offline-first-validation.md), [D7 — NPM Initializer](adr/0003-npm-initializer.md) et les instructions Copilot du repo. [Issue #3](https://github.com/justeverydaynormaldev/aem-site-template-archetype/issues/3).

## Definition of Ready

- [x] D1–D7 et SF1–SF6 approuvés par le mainteneur.
- [x] Les 28 décisions sont consolidées dans la PR de checkpoint et le présent plan est versionné.
- [x] Checkpoint #4 mergé ([PR #24](https://github.com/justeverydaynormaldev/aem-site-template-archetype/pull/24)), CI PR et post-merge vertes.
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
| 06 | Content Foundation | SF4 | G1.09, .10, .13 | In progress |
| 07 | Multi-tenant & Provisioning Validation | SF5, SF6.3 | G1.03, .08, .11–.14 | Planned |
| 08 | Site Foundation Acceptance | SF6.4 | G1.01–.15 (source-level) | Planned |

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

### 07 — Multi-tenant & Provisioning Validation

Objectif : compléter SF5 et L3 sur le modèle normalisé.

- Identité tenant/template, roots, configuration et remapping par sémantique native, versionnement/ownership/fingerprints; documenter lifecycle sans moteur d'upgrade.
- Construire simulateur déterministe in-memory Alpha + Bravo à partir des artefacts réels. INV-01–10 SF6.3, collisions, mutation indépendante, absence de références résiduelles/cross-tenant, préservation de la source et types JCR; fixtures positives et négatives avec oracle indépendant.
- Couvrir Reference Project et scénarios ciblés Unilingual FR/EN, Multilingual EN/FR, Essential/Starter, Showcase selon contrat; génération effective et matrice complète #8/#9. Aucun générateur dissimulé dans L3.
- Rédiger Delivery Integration Guide (nom/path concret à finaliser dans cette phase) : domain binding, mapping entrants/sortants, SEO, routing, cache, sécurité, erreurs HTTP, onboarding, limites et responsabilités plateforme; exemples et fixtures logiques SF5.3/4. Ne pas livrer de provisioner infrastructure.
- Documenter POC multi-market/MSM, vanity domain-scoped, delivery générique et migration comme distincts, non certifiés.

Sortie : L3 applicable vert, preuve de cohérence structurelle des deux tenants simulés et fixtures delivery, documentation d'intégration et limitations explicites. Aucun test ACL, Dispatcher, Sling Resolver ou Quick Site Creation réel.

### 08 — Site Foundation Acceptance

Objectif : satisfaire la Definition of Done #3 et consolider G1 source-level.

- Réexécuter commandes locales L1–L3, fixtures positives/négatives, contrôles inventaire et parité manifestes/artefacts. Établir la traçabilité SF -> règle -> preuve -> G1.01–15. Toutes les vérifications obligatoires source-level doivent être exécutées et réussies.
- Revoir documentation développeur, autonomie du Reference Project, absence de custom backend, secrets et dépendances au repo parent. CI applicable verte, preuves et limites consignées. Advisory admissible suivi sans bypass (reporter #9, non implémenté ici).
- Répertorier précisément contrôles FileVault qui nécessitent assemblage (#5) et vérifications runtime (#6); aucune fausse validation G1 complète ni G4. Lier transferts aux issues concernées, conserver les preuves de source.
- Revue finale mainteneur et clôture #3 seulement après DoD satisfaite et accord explicite.

Sortie : Site Foundation source-level validée, prête à intégrer la Theme Foundation; G1 package-level à compléter #5 et integrated verification #9. Aucun déploiement/release implicite.

## Handoffs et exclusions

| Issue | Responsabilité |
| --- | --- |
| #4 | Theme Foundation, Offline Lab, L4, G2; Live Development natif prévu par D3/D6 |
| #5 | Build Adobe natif, FileVault package-level pour G1, G3 et ZIP sélectif |
| #7 | Tooling GitHub/Copilot autonome, G5 |
| #20 | Migration identité NPM D7, avant #8, sans renommage non autorisé |
| #8 | Initializer déterministe, profils effectifs, G6 |
| #9 | E2E offline, matrice et réexécution des gates; SF6.1a Quality Issue Reporter uniquement mainteneur (voir suivi dans #9) |
| #6 | Runtime L6/G4 après accès bêta : import, provisioning, authoring, rendu, publication, thème, delivery et permissions selon scope revendiqué |
| #10 | Readiness bêta et stable; publication seulement avec approbation explicite |

Aucun runtime ni SDK exigé pour #3. Aucune automatisation migration/rollback, aucun provisioner infrastructure, aucun MSM engine, aucun générateur prématuré. Les contrôles différés sont attribués, pas assimilés à des succès.

## Suivi et gouvernance

Le plan est le suivi opérationnel versionné de #3. Mettre à jour les états Planned / In progress / Completed uniquement avec preuve (PR mergée, résultats, limites et point de reprise). Pas de création systématique de sous-issues. Ne pas dupliquer les décisions dans les PR ou commentaires : référencer ce plan et le contrat. Respecter branche courte, CI foundation, revue, conversations résolues et squash merge uniquement après autorisation du mainteneur. Aucun push direct main ni contournement CI.

**Point de reprise : Phase 06 — Content Foundation, Exit Review, après merge D et CI post-merge verte.** #46 mergée, CI post-merge #89 passed (run 49762316728). Batch C a livré le modèle content-item et les 4 CF localisés. Batch D propose le Showcase source bilingue (24 pages, 54 scénarios : 46 natifs + 8 instructions conditionnelles; 19/8 readiness, 9 exemples de templates, 10 compositions, styles approuvés démontrés). Décision approuvée le 16 décembre 2026 : Starter + Showcase uniquement, Essential + Showcase rejeté fail-fast; source/distribution distincts, includeShowcase=false par défaut. L1/L2 PASS, 349/349 tests Node (+31), 8/8 tests Python, aucun changement de baseline éditoriale ni template/policy/Style ID. Inventaire Starter hors Showcase complet. Après D mergé et CI verte : vérifier sortie de Phase 06 et persister clôture avant Phase 07 (Multi-tenant & Provisioning Validation / L3). Exclusion package #5, Lab #4, runtime #6 et génération #8/#9 restent différés. G1 global non certifié.
