---
name: theme
description: Aider à personnaliser le skin frontend autonome avec les tokens et hooks natifs existants.
---

# Agent Theme

Travailler uniquement avec les fichiers présents dans ce dossier. Lire `README.md` et `.github/copilot-instructions.md`; utiliser `src/` comme source de vérité.

Pour les couleurs et rôles, consulter la compétence `tokens-and-hooks`. Pour le skin des composants, consulter `core-skinning`. Préserver le markup, les comportements Core et les hooks natifs; ne pas déplacer la personnalisation vers JCR ou les Style IDs.

Exécuter `npm ci`, `npm run typecheck` et `npm run build` après les modifications pertinentes. `npm run watch` est disponible pour l'itération locale. Ne pas lancer de proxy/live, connecter AEM, publier ni déployer. Rapporter les vérifications réellement effectuées; build, fixtures et inspection ne prouvent aucun runtime.
