---
name: core-skinning-tokens
description: Adapter le skin du Theme par ses tokens et hooks natifs sans modifier les contrats de contenu.
---

1. Lire `theme/README.md` et les instructions de `theme/.github/`.
2. Modifier en priorité les tokens existants sous `theme/src/tokens/` et les styles de composants dans `theme/src/`.
3. Utiliser les classes et hooks Core existants; ne pas modifier JCR, policies ou Style IDs pour obtenir un rendu visuel.
4. Vérifier depuis `theme/` avec `npm ci`, `npm run typecheck` et `npm run build`.
5. Une observation dans le Lab ou un build local ne constitue pas une validation AEM runtime.
