---
name: core-skinning
description: Adapter le style visuel des composants avec les hooks natifs présents dans le Theme.
---

1. Lire `README.md` et `.github/copilot-instructions.md`.
2. Identifier les classes/hooks déjà consommés par les composants Core dans `src/components/`.
3. Modifier les styles existants sans changer le markup, les comportements natifs, le JCR ou les Style IDs.
4. Lancer `npm run typecheck` et `npm run build`.
5. Documenter les limites : le build local et toute inspection offline ne valident pas un rendu runtime AEM.
