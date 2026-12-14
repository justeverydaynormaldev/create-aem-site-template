# Instructions Copilot — Archetype

Lire README, docs/vision.md, ADR, checklist et Issue active. AEM Native First, Core Components First, Zero Custom Backend, GitHub Native First. Standard Site Template = référence, aucune dépendance ni fork. Génération déterministe; projet généré autonome. Préserver la séparation generator / generated project / runtime. Ne pas inventer de source Adobe, tests, résultats AEM ou fonctionnalités GitHub. Documenter les hypothèses et limites. Ne pas contourner la CI, merger, créer de release, publier ou déployer sans autorisation. Utiliser les mécanismes natifs avant un script custom. Code et identifiants en anglais; documentation et commentaires en français. À la phase 0, ne pas introduire le générateur avant validation du projet de référence.

## Gouvernance sans Ruleset enforced

Le plan actuel ne permet pas d'appliquer les Rulesets sur ce repository privé. Respecter volontairement les mêmes contraintes : branche courte liée à une Issue, PR vers main, CI foundation vert, conversations résolues et squash merge uniquement après autorisation du mainteneur. Aucun push direct sur main ni force push. Ne pas présenter cette convention comme une protection technique. Conserver github/main-ruleset.json pour activation future.
