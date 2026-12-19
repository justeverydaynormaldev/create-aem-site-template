# ADR-0003 — D7 : NPM Project Initializer

Statut : orientation acceptée par le mainteneur le 2026-12-15; ADR intégré. Suivi : [#20](https://github.com/justeverydaynormaldev/create-aem-site-template/issues/20).

## Contexte
Le produit est le projet autonome de Site Template / Site Theme AEM, non le générateur. La conception D1–D6 et le Reference Project restent applicables. Le générateur n'étant pas encore implémenté, il est opportun d'aligner sa technologie avec l'écosystème Node.js/npm déjà utilisé par le produit cible. Le terme archetype décrivait le modèle de génération, pas une contrainte du contrat Adobe.

## Décision
- Adopter un NPM Project Initializer avec le nom cible `create-aem-site-template`, exécutable via `npm create aem-site-template@<version>` après distribution autorisée. Vérifier disponibilité et stratégie de nommage avant publication.
- Renommer le repository existant, sans le recréer; conserver historique, Issues, PR, milestones et Project.
- Génération déterministe à partir du Reference Project validé, sans IA, sans téléchargement ni fork du Standard Site Template. Mode non interactif reproductible et expérience interactive; validation, refus d'écrasement, provenance et autonomie du résultat.
- Aucun prérequis Maven/Java pour l'exécution de l'initializer lui-même. Le projet généré conserve `site/pom.xml`, FileVault et les builders Adobe lorsque requis; aucun changement de contrat Site Template, Theme, Front-End Pipeline ou Live Development.
- Conserver AEM Native First, GitHub Native First, AI-ready not AI-driven, l'ADR-0001 et D1–D6. D7 précise uniquement le mécanisme de génération et sa distribution. Aucun changement de périmètre Figma ou post-MVP.

## Alternatives
Maven Archetype : conventions de templating établies et familiarité AEM, mais ajoute Java/Maven au scaffolding d'un projet centré sur npm. Initializer npm : CLI plus flexible, distribution native et possibilité de réutiliser les outils Node.js; nécessite de définir et tester explicitement le contrat de génération, le packaging et la sécurité de l'exécutable.

## Conséquences et séquencement
La migration d'identité et l'inventaire des références sont suivis dans #20. Les fondations #3–#7 continuent sans attendre l'implémentation CLI. #8 implémente l'initializer après validation offline du Reference Project; #9 valide le tarball local, la CLI et les gates existants; #10 cadre publication npm distincte de release GitHub. #6 reste différée à la bêta et bloque la release stable pour le scope revendiqué. Aucun renommage, publication, déploiement ou changement de visibilité implicite par cet ADR.

## Clarification Product Rebaseline — 19 décembre 2026

D7 demeure applicable. Préserver la valeur du Reference Project et les contrats approuvés; refactorer/simplifier et supprimer les vestiges actifs de l'ancienne orientation plutôt que les conserver par principe. Le repository et l'historique légitime sont conservés; une éventuelle réécriture pour confidentialité exige un audit et une approbation distincte. #20 suit le renommage effectué après persistance de la baseline et l'alignement des références. Le parcours E2E commence par Starter EN/FR puis couvre les profils approuvés; aucun initializer prématuré. La publication du repository avant validation runtime suit le [Public Readiness Gate](../roadmap.md#public-readiness-gate--10); aucune publication npm/release/déploiement implicite. La version stable v0.1.0 reste un prototype. Voir [Vision](../vision.md) et [Roadmap](../roadmap.md).

Les choix JavaScript/TypeScript, version Node, librairies CLI, stratégie précise de templating et packaging sont à arbitrer dans #8. Le nom npm et le mode de distribution restent à vérifier; aucune disponibilité ni publication revendiquée.
