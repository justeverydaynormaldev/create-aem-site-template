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

## Références

- [Adobe Standard Site Template](https://github.com/adobe/aem-site-template-standard) : référence uniquement.
- [Adobe Site Template Builder](https://github.com/adobe/aem-site-template-builder) et [Site Theme Builder](https://github.com/adobe/aem-site-theme-builder).
- [Adobe Core Components](https://github.com/adobe/aem-core-wcm-components).
