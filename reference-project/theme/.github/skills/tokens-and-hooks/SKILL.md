---
name: tokens-and-hooks
description: Personnaliser les tokens de marque et les contextes de style du Theme autonome.
---

1. Lire `README.md` et `.github/copilot-instructions.md`.
2. Utiliser les tokens primitifs dans `src/tokens/_primitives.scss`, les rôles dans `_semantic.scss` et les contextes dans `_context.scss`.
3. Préférer un ajustement de token ou de règle existante à une nouvelle abstraction; préserver les hooks Core.
4. Vérifier avec `npm run typecheck` et `npm run build`; confirmer les sorties dans `dist/`.
5. Ne pas présenter une compilation ou une simulation comme test AEM runtime; le proxy/live n'est pas disponible.
