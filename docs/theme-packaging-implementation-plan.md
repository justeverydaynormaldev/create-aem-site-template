# Theme & Packaging — Implementation Plan

Design & Execution Plan Review approuvée par le mainteneur le 19 décembre 2026. Issues [#4](https://github.com/justeverydaynormaldev/create-aem-site-template/issues/4) et [#5](https://github.com/justeverydaynormaldev/create-aem-site-template/issues/5); [roadmap](roadmap.md), [D3/D4/D6](reference-project.md), [acceptation source-level](evidence/site-foundation-source-acceptance.md). Baseline `bb8de0b5b94a`, Foundation CI #117 PASS; 27 contrats Core, 17 Style IDs, 418 tests Node. Aucun changement de D1–D7/SF1–SF6.

## Architecture

- Neutral Design System : primitives, rôles sémantiques, contextes, foundations/layout, skin des hooks Core et styles existants, overrides. CSS custom properties, Sass, Vite, TS vanilla uniquement pour besoin réel; mobile-first, container queries avec fallback, light/dark natifs, aucun framework, CDN ni backend. Ne pas modifier la configuration JCR pour personnaliser un skin.
- Theme autonome (lockfile, npm scripts, dist/css/theme.css, dist/js/theme.js, dist/resources/). Node 22; Java 17/Maven 3.9 cible; versions publiées à confirmer et épingler. Live Development D3 : proxy/live Adobe et Vite watch, build commun, configuration locale; connexion réelle #6.
- Lab au niveau du Reference Project, fixtures HTML originales et tracées aux scénarios/hook existants Core 2.33.0, même dist; assertions de contexte, viewport/conteneur, états, accessibilité. Pas d'émulateur ou nouveau catalogue ni réimplémentation Core JS. Lab exclu des archives Adobe; les sources extraites du thème restent autonomes.
- Packaging natif : dépendance officielle Site Template Builder, FileVault Maven content-package, métadonnées, sélection de payload dans un staging temporaire borné si nécessaire (Starter sans Showcase par défaut; opt-in Starter uniquement, Essential + Showcase rejeté). Pas de ZIP builder maison ni initializer anticipé; réutiliser contrats de sélection et fixtures de profil comme oracle. Contrôler npm install interne du builder et exclusions .gitignore; aucun secret/cache/Lab dans payload.
- Références normatives : [Template Builder](https://github.com/adobe/aem-site-template-builder), [Theme Builder](https://github.com/adobe/aem-site-theme-builder), [FileVault validation](https://jackrabbit.apache.org/filevault/validation.html), [Front-End Pipeline](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/implementing/developing/developing-with-front-end-pipelines). Standard Site Template référence seulement; pas de dépendance ou copie.

## Batches et checkpoints

| Batch | Résultat | Quality gates |
| --- | --- | --- |
| A — Native Vertical Slice | Première tranche du skin (Page, Container, Title, Text, Image, Button, Teaser, Navigation, Language Navigation), pages Starter EN/FR, Teaser Featured identique en contextes promotionnel/éditorial/default, Lab, build et premier ZIP Adobe sur Site Foundation complète sans Showcase par défaut; extraction/rebuild autonome des sources. | L1–L3 sans régression, L4 représentatif avec Playwright/axe, L5 FileVault/ZIP natif, dist et ressources, lockfiles, séparation Lab/payload, provenance; changement de tokens observable. **Vertical Slice Review** humaine. |
| B — Theme Coverage & Developer Experience | Couvrir 27 contrats/17 Style IDs (préserver prérequis conditionnels), contexts, states, responsive, accessibilité; documentation tokens/classes, Live Development natif hors AEM (watch/proxy/config/erreurs). | G2/L4 couverture approuvée; tests ciblés et CI; G4 différé. |
| C — Packaging & Integrated Acceptance | G1 package-level complet, G3, profils supportés/sélection Showcase, vérification sources extraites et copie externe, preuves et handoffs. | G1/G2/G3 applicables; CI et parité Git; **Final Acceptance Review** avant clôture #4/#5. |

Le premier ZIP conserve les capacités Site Foundation; le skin initial est représentatif, pas une réduction du scope MVP. #7 reste tooling autonome complet (G5), #8 initializer (G6), #9 matrice intégrée et reporter mainteneur-only, #6 runtime G4 après Public Readiness #10. Aucune publication npm, release ou opération AEM. G1 complet non certifié à la première slice. Les checks live publics ne bloquent pas CI. Pas de nouvelle issue.

## Autonomie et contrôles

Branches courtes, PR liées à #4/#5 sans mot-clé de clôture, review, CI pré/post-merge et squash merge conditionnel explicitement autorisé pour Batch A seulement; vérifier head/tree intégré, suppression de branche, arrêter sur finding bloquant, divergence de contrat/risque significatif ou gate rouge. Aucun push direct ni modification de gouvernance. Préserver les validations source; adapter l'allowlist du module site au seul POM légitime, pas au backend. FileVault natif sans désactivation générale; vérifier types, filtres, modes, metadata, ordre, dépendances, quatre scopes et assets applicables. Dist stable, accessibilité/absence d'overflow, assets résolus, mêmes tokens Lab/package; inspection des archives, lockfile intact, empreinte SHA-256 et provenance. L6/authoring/proxy réel non démontrés.

Point d'arrêt : **Vertical Slice Review**, sans clôturer #4/#5 ni amorcer B. Les preuves d'exécution seront consignées après validation réelle.
