# Vision produit

## Mission
Fournir `create-aem-site-template`, un NPM Project Initializer native-first, GitHub-powered et AI-ready permettant de créer des projets autonomes de Site Templates et Site Themes natifs AEM, standardisés, maintenables et prêts à personnaliser. Le produit principal est le projet généré; l'initializer constitue uniquement son mécanisme d'initialisation.

## Product Rebaseline — 19 décembre 2026

Orientation approuvée par le mainteneur : poursuivre le repository existant et préserver D1–D7 et SF1–SF6 jusqu'à réévaluation explicite. Préserver la valeur de l'existant, et non l'existant lui-même. Réutiliser ce qui est pertinent, refactorer ce qui est perfectible, simplifier ce qui est disproportionné, consolider les redondances et supprimer ce qui est obsolète ou dont la valeur n'est plus démontrée. Le refactoring fait partie de chaque increment; pas de Clean Slate ni de phase de nettoyage autonome. Préserver la couverture utile des comportements et les preuves pertinentes, pas un nombre de tests ou de fichiers.

Viser une solution cohérente, sans vestiges actifs de l'ancienne orientation : naming, fichiers, code, tests, documentation, CI, backlog et instructions agents. Aucun mécanisme de compatibilité pour un initializer jamais distribué, aucun couplage à des référentiels privés de méthodologie ou d'identité. Conserver l'historique légitime des décisions et apprentissages; toute réécriture pour nécessité de confidentialité reste soumise à audit et approbation spécifique.

Converger vers un premier parcours complet offline, puis élargir la couverture au scope approuvé avant exposition publique et validation runtime. La qualité du produit, la lisibilité du code, la documentation francophone accessible, l'intégrité intellectuelle, la confidentialité, la sécurité et la simplicité priment sur la sophistication. La publication publique doit refléter une posture humble et transparente, sans promesses non démontrées. Voir [Roadmap](roadmap.md).

## Principes non négociables

- Outcome-first, Core-first, Simplicity-first : partir du besoin et du plus petit increment cohérent, challenger la complexité et valider les résultats observables.
- Native First : AEMaaCS Sites Page Editor, Quick Site Creation, Core Components et Site Themes natifs; pas d'EDS ni de framework de substitution.
- Zero Custom Backend : pas de Java, Sling Models, servlet, HTL custom ni reconstruction DOM; références directes aux Core Components natifs et configuration native; aucun proxy spécifique au site, aucun package /apps.
- Independent by Design : aucune dépendance au Standard Site Template Adobe. Référence uniquement; conserver les notices si une réutilisation de code tiers est décidée.
- Standalone by Design : chaque projet possède son build, lockfiles, CI et documentation; aucun appel au générateur après création.
- Ready to Skin : Design System neutre, sémantique, contextuel, responsive et mobile-first; intention éditoriale stable, light/dark natif, aucun style device-specific requis. Variants avancés hors MVP.
- Provisioned, not imposed : Template Types, templates, policies et catalogue Core étendu; profils de contenu paramétrables, liberté de personnalisation après génération.
- Upgradable by Design : prévoir l'adoption non destructive des évolutions des définitions fournies; mécanismes d'upgrade à valider séparément.
- Convention over Configuration : contrat de mapping domaine/contenu et pages d'erreur propres au site; delivery platform générique à valider par POC.
- Opinionated & Parametric : génération déterministe à partir d'un Reference Project original et d'une configuration d'identité/structure; pas de générateur modulaire au MVP.
- GitHub Native First : Issues, Projects, Milestones, Actions, Releases, Dependabot, Rulesets et Copilot. Configuration as Code si supportée; API/CLI pour le reste.
- Quality by Default : build du projet généré, validation du package Adobe, tests structurels, accessibilité et runtime séparé.
- Offline-first, Contract-driven : tests locaux et reproductibles fondés sur les contrats Adobe et des fixtures traçables; aucun runtime AEM requis avant la première bêta. Validation runtime obligatoire avant la release stable, voir [D6](adr/0002-offline-first-validation.md).
- Always Current : surveiller contrats Adobe et dépendances déclarées, pas une baseline à synchroniser.
- AI-ready : Copilot facultatif; génération déterministe sans IA.

## Hors scope initial

Génération depuis une URL, brief de design, vibe coding automatisé, framework central, matrix builder complexe, déploiement AEM automatique, publication npm, marketplace. Shared Site Themes, Theme Variants avancés, moteur automatisé d'upgrade/migration et orchestration de type Site Factory restent hors MVP. Les POC MSM, routing et migration demeurent conditionnels, non certifiés.

## Produit généré (cible à valider)

Structure native site/, theme/, package.json, configuration FileVault, README et scripts; outils de build officiels Adobe, architecture tokens/skin, tests, CI et configuration GitHub, instructions et skills Copilot spécifiques. Le projet compile dès génération, sans IA. Vite, Sass et TypeScript vanilla retenus sous réserve du contrat de build réel; langage et détails CLI restent à arbitrer après validation du projet de référence, dans #8; distribution soumise à autorisation distincte.

## Maturité du prototype

`v0.1.0-beta.1` : prototype validé offline, G1/G2/G3/G5/G6 requis; G4 différé. `v0.1.0` : prototype fonctionnel stable dans le périmètre effectivement validé sur runtime AEM, après G4 et correction des écarts bloquants. « Stable » ne signifie ni Production-ready, ni certification Adobe, ni engagement de support. Le caractère de prototype doit être visible dans les contenus publics et notes de release.

## Extension de vision — Design-to-Theme (post-MVP)

Explorer un projet compagnon autonome (nom et distribution à déterminer) dédié à l'intégration Figma des AEM Core Components. Il doit pouvoir être utilisé indépendamment de l'initializer, y compris dans un Site Theme AEM existant compatible. L'initializer pourra proposer son intégration optionnelle lors de la création du projet; le projet généré pourra l'utiliser localement sans dépendre de l'initializer ni d'un orchestrateur central.

- **Shared Design Contract** : contrat machine-readable et versionné, commun au Design Kit Figma et au Site Theme, définissant foundations, tokens, anatomie des composants natifs, variants, états, mappings et contraintes. Distinguer le contrat des valeurs de design propres à chaque site; gouvernance et packaging du contrat à arbitrer.
- **Figma Design Kit Generator** : initialiser un document Figma conforme au contrat, avec composants, variables, variants et identifiants techniques stables. L'intégration peut fournir un plugin ou un kit importable; la création automatique d'un fichier distant n'est pas présupposée.
- **Figma-to-Theme Compiler** : exporter les décisions graphiques en un Design Manifest normalisé et versionné dans Git, valider le contrat, compiler de manière déterministe en tokens, CSS et assets compatibles avec le Site Theme natif. Séparer les sources générées des overrides manuels; signaler explicitement les transformations non supportées ou nécessitant une modification de configuration AEM.
- **Autonomie** : intégration optionnelle, dépendances de développement versionnées et lockées; build natif et déploiement indépendants de Figma, de ses credentials, de l'initializer et de l'IA. Pas de runtime additionnel en production. Le compilateur s'appuie sur les structures natives des Core Components et ne génère ni backend ni contenu AEM.

Cette capacité vise l'évolution continue du design d'un site dont la structure est connue, pas la génération de sites depuis des maquettes arbitraires. Elle ne réintroduit pas AEM Site Factory. Elle n'étend pas le scope du MVP ni les critères de sortie de la bêta ou de la release stable. La faisabilité sera démontrée par POC, d'abord offline sur des manifests et fixtures HTML, puis avec Figma et le runtime AEM; les limitations d'API/licence, de responsive, de variants et de fidélité visuelle restent à valider. Aucun repository compagnon, package, publication ni calendrier n'est engagé à ce stade.

## Références

- [Adobe Standard Site Template](https://github.com/adobe/aem-site-template-standard) : référence uniquement.
- [Adobe Site Template Builder](https://github.com/adobe/aem-site-template-builder) et [Site Theme Builder](https://github.com/adobe/aem-site-theme-builder).
- [Adobe Core Components](https://github.com/adobe/aem-core-wcm-components).
