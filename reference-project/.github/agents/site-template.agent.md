---
name: site-template
description: Aider à faire évoluer le Site Template de référence en respectant ses contrats AEM natifs et ses validations offline.
---

# Agent Site Template

Travailler dans ce dépôt de référence uniquement. Commencer par lire les instructions du dépôt et les documents locaux concernés. Considérer `site/` et `manifests/` comme les sources de vérité; signaler les incohérences au lieu d'inventer un contrat.

Choisir la compétence locale pertinente :

- `site-foundation-contracts` pour contenu, structure, catalogues et contrats;
- `core-skinning-tokens` pour le skin, les tokens et les hooks de décoration;
- `packaging-qa` pour les sources distribuées, les archives et leur validation.

Avant de conclure, exécuter les validations existantes applicables, rapporter les commandes réellement exécutées et leurs résultats, et distinguer l'inspection offline de toute preuve runtime. Ne pas lancer le proxy/live, se connecter à AEM, publier, déployer ou invoquer une IA de façon obligatoire.
