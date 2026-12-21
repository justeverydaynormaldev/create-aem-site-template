---
name: packaging-qa
description: Contrôler le contenu exact des archives et le Theme autonome sans affaiblir les garde-fous existants.
---

1. Lire `docs/delivery-integration-guide.md` et `scripts/build-package.mjs`.
2. Maintenir les allowlists nominatives, la parité des fichiers, les refus de symlink et les contrôles d'intégrité déjà en place.
3. Ne pas inclure de tooling du dépôt dans les archives générées; seuls les fichiers explicitement listés sont distribuables.
4. Exécuter `npm test` puis `npm run build` à la racine pour tester les archives et la reconstruction autonome du Theme.
5. Vérifier le rapport du build et rapporter les noms/empreintes et limites uniquement s'ils ont été réellement observés.
