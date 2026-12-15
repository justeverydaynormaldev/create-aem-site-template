# Vision produit

## Mission
Fournir un archetype native-first, GitHub-powered et AI-ready pour construire des AEM Site Templates autonomes, standardisés et maintenables.

## Principes non négociables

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

Génération depuis une URL, brief de design, vibe coding automatisé, framework central, matrix builder complexe, déploiement AEM automatique, publication npm, marketplace. Le POC Shared Site Theme de la Factory reste une recherche indépendante.

## Produit généré (cible à valider)

Structure native site/, theme/, package.json, configuration FileVault, README et scripts; outils de build officiels Adobe, architecture tokens/skin, tests, CI et configuration GitHub, instructions et skills Copilot spécifiques. Le projet compile dès génération, sans IA. Vite, Sass et TypeScript vanilla retenus sous réserve du contrat de build réel; langage du générateur et distribution restent ouverts jusqu'à validation du projet de référence.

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
