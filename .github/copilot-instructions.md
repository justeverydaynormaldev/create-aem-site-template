# Instructions Copilot — NPM Project Initializer

Lire README, docs/vision.md, ADR, checklist et Issue active. AEM Native First, Core Components First, Zero Custom Backend, GitHub Native First. Standard Site Template = référence, aucune dépendance ni fork. Génération déterministe; projet généré autonome. Préserver la séparation generator / generated project / runtime. Ne pas inventer de source Adobe, tests, résultats AEM ou fonctionnalités GitHub. Documenter les hypothèses et limites. Ne pas contourner la CI, merger, créer de release, publier ou déployer sans autorisation. Utiliser les mécanismes natifs avant un script custom. Code et identifiants en anglais; documentation et commentaires en français. Ne pas introduire l'initializer avant validation offline du projet de référence. Lire la Product Rebaseline dans docs/vision.md et docs/roadmap.md : réutiliser, refactorer, simplifier ou supprimer selon la valeur; préserver les contrats approuvés et la couverture pertinente, pas les vestiges ni le nombre de tests. Le parcours E2E représentatif ne réduit pas le scope MVP. La stable v0.1.0 est un prototype validé dans son périmètre, pas Production-ready. Préserver la confidentialité; aucune exposition publique, release GitHub, distribution npm ou opération AEM sans accord distinct. Ne pas activer un mode autonome par défaut. Lire docs/adr/0002-offline-first-validation.md : aucun runtime AEM avant la bêta, ne pas bloquer le générateur pour G4. Fixtures locales traçables et licenciées; AEM Component Library et WKND références uniquement. Ne pas rendre le CI dépendant de leur disponibilité. Ne jamais déclarer une simulation comme preuve runtime.

## Gouvernance GitHub actuelle

Le dépôt privé ne peut pas appliquer actuellement de Ruleset : `Protect main`
est une convention volontaire, pas une protection technique. Respecter ses
contraintes : PR vers `main`, check `foundation` vert, branche à jour,
conversations résolues, squash uniquement, aucun bypass, push direct ni force
push. Aucune approbation GitHub n'est requise pour le mainteneur solo;
l'autorisation du mainteneur et les décisions TSO restent distinctes.
L'approbation manuelle des workflows Copilot reste applicable. Conserver
`github/main-ruleset.json` comme configuration versionnée pour une activation
future autorisée et supportée.
